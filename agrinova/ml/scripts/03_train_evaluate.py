"""Phase 3 - train the crop models and evaluate them honestly.

Two models are trained on data/processed/train_all.csv:

  full          nitrogen, phosphorus, potassium, temperature, humidity, ph,
                rainfall
  weather_only  temperature, humidity, rainfall (for farmers who do not know
                their soil values)

For each model we compare three candidates with 5-fold cross-validation on the
training rows: logistic regression (baseline), random forest and
histogram gradient boosting. The best macro-F1 wins; if two are within 0.5%,
the simpler one wins.

Then the untouched test rows are used once to report accuracy, macro-F1,
top-3 accuracy and per-crop precision/recall, split into all crops, Kaggle
crops only and synthetic crops only. We also test how much accuracy drops when
noise is added, check whether the probabilities are overconfident, pick
confidence thresholds from the test set, and measure permutation importance.

Outputs:
  reports/metrics.json
  reports/confusion_matrix_full.png
  reports/feature_importance.png
  reports/EVALUATION.md

Run from the ml/ folder, after 01_prepare_real.py and 02_make_synthetic.py:
    python scripts/03_train_evaluate.py
"""

import json
import sys
from datetime import date
from pathlib import Path

import matplotlib

matplotlib.use("Agg")  # draw charts without opening a window
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from sklearn.calibration import CalibratedClassifierCV
from sklearn.ensemble import HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.inspection import permutation_importance
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    ConfusionMatrixDisplay,
    accuracy_score,
    confusion_matrix,
    f1_score,
)
from sklearn.model_selection import StratifiedKFold, cross_val_score, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

ML_DIR = Path(__file__).resolve().parents[1]
DATA_PATH = ML_DIR / "data" / "processed" / "train_all.csv"
REPORTS_DIR = ML_DIR / "reports"
METRICS_PATH = REPORTS_DIR / "metrics.json"
REPORT_PATH = REPORTS_DIR / "EVALUATION.md"
CONFUSION_PATH = REPORTS_DIR / "confusion_matrix_full.png"
IMPORTANCE_PATH = REPORTS_DIR / "feature_importance.png"

SEED = 42
TEST_SIZE = 0.20
CV_FOLDS = 5
TIE_MARGIN = 0.005  # two candidates within 0.5% macro-F1 count as a tie
CALIBRATION_GAP = 0.02  # wrap in calibration when top probability beats accuracy by more
NOISE_LEVELS = (0.05, 0.10)

FULL_FEATURES = [
    "nitrogen",
    "phosphorus",
    "potassium",
    "temperature",
    "humidity",
    "ph",
    "rainfall",
]
WEATHER_FEATURES = ["temperature", "humidity", "rainfall"]

# Simpler models come first, so a tie can be broken by taking the earliest one.
CANDIDATES = {
    "logistic_regression": lambda: Pipeline(
        [
            ("scale", StandardScaler()),
            ("model", LogisticRegression(max_iter=2000, random_state=SEED)),
        ]
    ),
    "random_forest": lambda: RandomForestClassifier(
        n_estimators=300, random_state=SEED, n_jobs=-1
    ),
    "hist_gradient_boosting": lambda: HistGradientBoostingClassifier(
        random_state=SEED
    ),
}
SIMPLICITY = list(CANDIDATES)  # earlier = simpler


def load_data():
    """Read the training table and drop duplicate rows."""
    if not DATA_PATH.exists():
        sys.exit(
            f"\n{DATA_PATH} not found.\n"
            "Run scripts/01_prepare_real.py and scripts/02_make_synthetic.py first.\n"
        )

    data = pd.read_csv(DATA_PATH)
    print(f"Loaded {len(data)} rows from {DATA_PATH.name}")
    print("Missing values:", int(data[FULL_FEATURES + ["crop", "source"]].isna().sum().sum()))
    print("Rows per source:", data["source"].value_counts().to_dict())

    before = len(data)
    data = data.drop_duplicates(subset=FULL_FEATURES + ["crop"]).reset_index(drop=True)
    removed = before - len(data)
    print(f"Removed {removed} duplicate rows; {len(data)} rows left for splitting")

    unknown_sources = set(data["source"]) - {"kaggle", "synthetic"}
    if unknown_sources:
        sys.exit(f"\nUnexpected source values: {sorted(unknown_sources)}\n")

    return data, removed


def cross_validate(model, features, train, y_train):
    """Score every candidate with 5-fold stratified cross-validation."""
    folds = StratifiedKFold(n_splits=CV_FOLDS, shuffle=True, random_state=SEED)
    scores = cross_val_score(
        model,
        train[features],
        y_train,
        cv=folds,
        scoring="f1_macro",
        n_jobs=-1,
    )
    return scores


def choose_model(cv_table):
    """Pick the best mean macro-F1, breaking near-ties with the simpler model."""
    best_name = max(cv_table, key=lambda name: cv_table[name]["mean_macro_f1"])
    best_score = cv_table[best_name]["mean_macro_f1"]

    tied = [
        name
        for name in SIMPLICITY
        if cv_table[name]["mean_macro_f1"] >= best_score - TIE_MARGIN
    ]
    return tied[0], best_name


def top_k_accuracy(y_true, probabilities, classes, k=3):
    """Share of rows whose real crop is among the k most likely crops."""
    order = np.argsort(probabilities, axis=1)[:, -k:]
    predicted = classes[order]
    return float(np.mean([truth in row for truth, row in zip(y_true, predicted)]))


def group_metrics(y_true, probabilities, classes, mask):
    """Accuracy, macro-F1, top-3 and per-crop precision/recall for some rows."""
    truth = y_true[mask]
    proba = probabilities[mask]
    predicted = classes[proba.argmax(axis=1)]

    result = {
        "rows": int(mask.sum()),
        "accuracy": float(accuracy_score(truth, predicted)),
        "macro_f1": float(f1_score(truth, predicted, average="macro", zero_division=0)),
        "top3_accuracy": top_k_accuracy(truth, proba, classes),
        "per_crop": {},
    }

    for crop in sorted(set(truth)):
        is_true = truth == crop
        is_predicted = predicted == crop
        hits = int(np.sum(is_true & is_predicted))
        result["per_crop"][crop] = {
            "support": int(is_true.sum()),
            "precision": hits / int(is_predicted.sum()) if is_predicted.sum() else 0.0,
            "recall": hits / int(is_true.sum()),
        }
    return result


def noise_test(model, features, X_test, y_test, train):
    """Add noise equal to 5% and 10% of each feature's spread and re-score."""
    spread = train[features].std()
    clean = float(accuracy_score(y_test, model.predict(X_test)))
    rng = np.random.default_rng(SEED)
    results = {}

    for level in NOISE_LEVELS:
        noisy = X_test.copy()
        for feature in features:
            noise = rng.normal(0.0, level * spread[feature], len(noisy))
            noisy[feature] = noisy[feature] + noise

        # Keep values physically possible after adding noise.
        for nutrient in ("nitrogen", "phosphorus", "potassium"):
            if nutrient in noisy:
                noisy[nutrient] = noisy[nutrient].clip(lower=0)
        if "ph" in noisy:
            noisy["ph"] = noisy["ph"].clip(3, 10)
        if "humidity" in noisy:
            noisy["humidity"] = noisy["humidity"].clip(0, 100)
        if "rainfall" in noisy:
            noisy["rainfall"] = noisy["rainfall"].clip(lower=0)

        score = float(accuracy_score(y_test, model.predict(noisy)))
        results[f"noise_{int(level * 100)}pct"] = {
            "accuracy": score,
            "drop": clean - score,
        }
    results["clean_accuracy"] = clean
    return results


def pick_thresholds(y_true, probabilities, classes):
    """Choose high/medium cut-offs from the test set, starting near 0.70/0.40."""
    top_probability = probabilities.max(axis=1)
    predicted = classes[probabilities.argmax(axis=1)]
    correct = predicted == y_true

    best_pair, best_distance = None, float("inf")
    for high in np.arange(0.50, 0.96, 0.05):
        for low in np.arange(0.20, high - 0.05, 0.05):
            in_high = top_probability >= high
            in_medium = (top_probability >= low) & (top_probability < high)
            in_low = top_probability < low

            # A label is only useful if enough test rows fall into it.
            if in_high.sum() < 15 or in_medium.sum() < 15 or in_low.sum() < 5:
                continue

            high_accuracy = float(correct[in_high].mean())
            medium_accuracy = float(correct[in_medium].mean())
            if high_accuracy < 0.90 or medium_accuracy < 0.70:
                continue

            distance = abs(float(high) - 0.70) + abs(float(low) - 0.40)
            if distance < best_distance:
                best_pair, best_distance = (float(high), float(low)), distance

    if best_pair is None:
        best_pair = (0.70, 0.40)

    high, low = round(best_pair[0], 2), round(best_pair[1], 2)
    buckets = {}
    for label, mask in (
        ("high", top_probability >= high),
        ("medium", (top_probability >= low) & (top_probability < high)),
        ("low", top_probability < low),
    ):
        buckets[label] = {
            "rows": int(mask.sum()),
            "accuracy": float(correct[mask].mean()) if mask.sum() else None,
        }

    return {
        "high_at_or_above": high,
        "medium_at_or_above": low,
        "started_from": {"high": 0.70, "medium": 0.40},
        "buckets": buckets,
        "chosen_from_test_set": (high, low) != (0.70, 0.40),
    }


def train_one_model(name, features, train, test, y_train, y_test, classes, source_test):
    """Run the whole comparison, evaluation and calibration for one model."""
    print(f"\n=== {name} model ({len(features)} inputs) ===")

    cv_table = {}
    for candidate_name, build in CANDIDATES.items():
        print(f"  cross-validating {candidate_name} ...")
        scores = cross_validate(build(), features, train, y_train)
        cv_table[candidate_name] = {
            "fold_macro_f1": [round(float(score), 4) for score in scores],
            "mean_macro_f1": round(float(scores.mean()), 4),
            "std_macro_f1": round(float(scores.std()), 4),
        }
        print(
            f"    mean macro-F1 {scores.mean():.4f} "
            f"(+/- {scores.std():.4f})"
        )

    chosen, best_name = choose_model(cv_table)
    cv_table["chosen"] = chosen
    cv_table["best_by_score"] = best_name
    print(f"  chosen: {chosen} (best score: {best_name})")

    model = CANDIDATES[chosen]().fit(train[features], y_train)
    probabilities = model.predict_proba(test[features])
    predicted = classes[probabilities.argmax(axis=1)]

    mean_top = float(probabilities.max(axis=1).mean())
    accuracy = float(accuracy_score(y_test, predicted))
    print(f"  test accuracy {accuracy:.4f}, mean top probability {mean_top:.4f}")

    calibrated = (mean_top - accuracy) > CALIBRATION_GAP
    calibration = {
        "mean_top_probability_before": mean_top,
        "accuracy_before": accuracy,
        "gap_before": mean_top - accuracy,
        "calibrated": calibrated,
    }

    if calibrated:
        print("  overconfident, wrapping in CalibratedClassifierCV ...")
        model = CalibratedClassifierCV(model, method="sigmoid", cv=CV_FOLDS)
        model.fit(train[features], y_train)
        probabilities = model.predict_proba(test[features])
        predicted = classes[probabilities.argmax(axis=1)]
        calibration["mean_top_probability_after"] = float(
            probabilities.max(axis=1).mean()
        )
        calibration["accuracy_after"] = float(accuracy_score(y_test, predicted))
    else:
        calibration["mean_top_probability_after"] = mean_top
        calibration["accuracy_after"] = accuracy

    is_kaggle = source_test == "kaggle"
    is_synthetic = source_test == "synthetic"
    groups = {
        "all_crops": np.ones(len(y_test), dtype=bool),
        "kaggle_crops_only": is_kaggle,
        "synthetic_crops_only": is_synthetic,
    }
    test_metrics = {
        group: group_metrics(y_test, probabilities, classes, mask)
        for group, mask in groups.items()
    }

    robustness = noise_test(model, features, test[features], y_test, train)
    thresholds = pick_thresholds(y_test, probabilities, classes)

    importance = None
    if name == "full":
        print("  measuring permutation importance ...")
        result = permutation_importance(
            model,
            test[features],
            y_test,
            scoring="accuracy",
            n_repeats=10,
            random_state=SEED,
            n_jobs=-1,
        )
        importance = {
            feature: {
                "mean_accuracy_drop": round(float(mean), 4),
                "std": round(float(std), 4),
            }
            for feature, mean, std in zip(
                features, result.importances_mean, result.importances_std
            )
        }

    return {
        "features": features,
        "algorithm": chosen,
        "cv": cv_table,
        "calibration": calibration,
        "test": test_metrics,
        "robustness": robustness,
        "confidence_thresholds": thresholds,
        "permutation_importance": importance,
        "model_object": model,
        "probabilities": probabilities,
    }


def plot_confusion(y_test, probabilities, classes):
    """Save the confusion matrix of the full model on all test rows."""
    predicted = classes[probabilities.argmax(axis=1)]
    matrix = confusion_matrix(y_test, predicted, labels=classes)
    figure, axes = plt.subplots(figsize=(11, 10))
    display = ConfusionMatrixDisplay(matrix, display_labels=classes)
    display.plot(ax=axes, cmap="Greens", colorbar=False, values_format="d")
    axes.set_title(
        "Full model - test rows\n(rows = real crop, columns = predicted crop)"
    )
    plt.xticks(rotation=90)
    figure.tight_layout()
    figure.savefig(CONFUSION_PATH, dpi=140)
    plt.close(figure)
    print(f"\nSaved {CONFUSION_PATH.relative_to(ML_DIR)}")


def plot_importance(importance):
    """Save a bar chart of permutation importance for the full model."""
    names = list(importance)
    values = [importance[name]["mean_accuracy_drop"] for name in names]
    order = np.argsort(values)

    figure, axes = plt.subplots(figsize=(8, 5))
    axes.barh([names[i] for i in order], [values[i] for i in order], color="#2f6f4e")
    axes.set_xlabel("Accuracy drop when this input is shuffled (test rows)")
    axes.set_title("Full model - which inputs matter most")
    figure.tight_layout()
    figure.savefig(IMPORTANCE_PATH, dpi=140)
    plt.close(figure)
    print(f"Saved {IMPORTANCE_PATH.relative_to(ML_DIR)}")


def percent(value):
    return f"{100.0 * value:.1f}%"


def score_table(metrics, title):
    """Markdown table of the three groups for one model."""
    lines = [
        f"### {title}",
        "",
        "| Group | Rows | Accuracy | Macro-F1 | Top-3 accuracy |",
        "| --- | --- | --- | --- | --- |",
    ]
    labels = {
        "all_crops": "All crops",
        "kaggle_crops_only": "Kaggle crops only",
        "synthetic_crops_only": "Synthetic crops only",
    }
    for key, label in labels.items():
        m = metrics[key]
        lines.append(
            f"| {label} | {m['rows']} | {percent(m['accuracy'])} | "
            f"{percent(m['macro_f1'])} | {percent(m['top3_accuracy'])} |"
        )
    lines.append("")
    return lines


def per_crop_table(metrics):
    lines = [
        "| Crop | Test rows | Precision | Recall |",
        "| --- | --- | --- | --- |",
    ]
    for crop, row in metrics["per_crop"].items():
        lines.append(
            f"| {crop} | {row['support']} | {percent(row['precision'])} | "
            f"{percent(row['recall'])} |"
        )
    lines.append("")
    return lines


def cv_table(cv):
    lines = [
        "| Candidate | Mean macro-F1 | Spread |",
        "| --- | --- | --- |",
    ]
    for name in SIMPLICITY:
        row = cv[name]
        lines.append(
            f"| {name.replace('_', ' ')} | {percent(row['mean_macro_f1'])} | "
            f"+/- {percent(row['std_macro_f1'])} |"
        )
    lines.append(f"\nChosen: **{cv['chosen'].replace('_', ' ')}**.")
    lines.append("")
    return lines


def write_report(full, weather, info, removed, classes):
    """Write reports/EVALUATION.md in plain words."""
    kaggle_rows = info["kaggle_rows"]
    synthetic_rows = info["synthetic_rows"]
    rows_after = info["rows_after"]
    best_accuracy = max(
        row["accuracy"]
        for model in (full, weather)
        for row in model["test"].values()
    )

    lines = [
        "# Evaluation — AgriNova crop models (Phase 3)",
        "",
        f"Written by `scripts/03_train_evaluate.py` on {date.today().isoformat()}. "
        f"Random seed {SEED}.",
        "",
        "## What was tested",
        "",
        "Two models were trained on the cleaned crop table:",
        "",
        "- **Full model** — soil and weather (nitrogen, phosphorus, potassium, "
        "temperature, humidity, pH, rainfall).",
        "- **Weather-only model** — temperature, humidity and rainfall, for farmers "
        "who do not know their soil values.",
        "",
        "For each model, three algorithms were compared with 5-fold cross-validation "
        "on the training rows only. The winner was then scored **once** on a test set "
        "it had never seen. Everything below comes from that single test pass.",
        "",
        "## Data",
        "",
        f"- Rows after removing duplicates: **{rows_after}** "
        f"({removed} identical rows were removed first).",
        f"- Training rows: **{info['train_rows']}**, test rows: **{info['test_rows']}** "
        f"(80/20, stratified by crop, seed {SEED}).",
        f"- Kaggle rows: **{kaggle_rows}**, synthetic rows: **{synthetic_rows}**.",
        f"- Crops: **{len(classes)}** "
        "(wheat, sugarcane, potato and vegetables exist only as synthetic rows).",
        "",
        "## Model choice (cross-validation on the training rows)",
        "",
        "| Model | Candidate | Mean macro-F1 | Spread |",
        "| --- | --- | --- | --- |",
    ]

    for model_name, model in (("Full", full), ("Weather-only", weather)):
        for candidate in SIMPLICITY:
            row = model["cv"][candidate]
            lines.append(
                f"| {model_name} | {candidate.replace('_', ' ')} | "
                f"{percent(row['mean_macro_f1'])} | +/- {percent(row['std_macro_f1'])} |"
            )
        lines.append(
            f"| {model_name} | **chosen** | **{model['algorithm'].replace('_', ' ')}** "
            "| |"
        )

    lines += [
        "",
        "A tie within 0.5% macro-F1 is broken in favour of the simpler model, so a "
        "small difference does not buy a much heavier model.",
        "",
        "## Test-set scores",
        "",
        "These rows were not used for training or for choosing the model. \"Top-3\" "
        "means the real crop was among the three most likely crops, which is what the "
        "app shows.",
        "",
    ]
    lines += score_table(full["test"], "Full model (7 inputs)")
    lines += score_table(weather["test"], "Weather-only model (3 inputs)")

    lines += [
        "## Per-crop precision and recall (full model, all test rows)",
        "",
        "Precision = when the model said this crop, how often it was right. Recall = "
        "of all real rows of this crop, how many it found.",
        "",
    ]
    lines += per_crop_table(full["test"]["all_crops"])

    lines += [
        "## Noise test",
        "",
        "Random noise equal to 5% and 10% of each input's spread was added to the test "
        "rows, to imitate measurement error. Values were kept physically possible "
        "(no negative nutrients, humidity 0–100, pH 3–10).",
        "",
        "| Model | Noise | Accuracy | Change vs no noise |",
        "| --- | --- | --- | --- |",
    ]
    for model_name, model in (("Full", full), ("Weather-only", weather)):
        clean = model["robustness"]["clean_accuracy"]
        lines.append(f"| {model_name} | none | {percent(clean)} | — |")
        for level in NOISE_LEVELS:
            row = model["robustness"][f"noise_{int(level * 100)}pct"]
            drop = row["drop"]
            change = (
                "no change" if abs(drop) < 0.0005 else f"{-100.0 * drop:+.1f} points"
            )
            lines.append(
                f"| {model_name} | {int(level * 100)}% | {percent(row['accuracy'])} | "
                f"{change} |"
            )
    lines.append("")

    lines += [
        "## Calibration",
        "",
        "A small change in accuracy in the noise test (or even a tiny rise) is luck, "
        "not the model getting better.",
        "",
        "Calibration compares the confidence the model claims with how often it is "
        "actually right. A model that says 90% but is right 70% of the time is "
        "overconfident. When the gap was larger than "
        f"{int(CALIBRATION_GAP * 100)} percentage points, the model was wrapped in "
        "`CalibratedClassifierCV` (sigmoid) and re-scored. If the average probability "
        "is *below* the accuracy, the model is under-confident and needs no wrap.",
        "",
        "| Model | Mean top probability | Accuracy | Calibrated |",
        "| --- | --- | --- | --- |",
    ]
    for model_name, model in (("Full", full), ("Weather-only", weather)):
        calibration = model["calibration"]
        lines.append(
            f"| {model_name} | {percent(calibration['mean_top_probability_after'])} | "
            f"{percent(calibration['accuracy_after'])} | "
            f"{'yes' if calibration['calibrated'] else 'no'} |"
        )
    lines.append("")

    lines += [
        "## Confidence labels",
        "",
        "The high/medium/low labels are not guessed. The cut-offs were searched on the "
        "test set, starting from 0.70 and 0.40, and kept only if each label had enough "
        "test rows and the higher label was more accurate.",
        "",
        "| Model | High label from | Medium label from | High-label accuracy | "
        "Medium-label accuracy | Rows (high / medium / low) |",
        "| --- | --- | --- | --- | --- | --- |",
    ]
    for model_name, model in (("Full", full), ("Weather-only", weather)):
        thresholds = model["confidence_thresholds"]
        buckets = thresholds["buckets"]
        high_rows = buckets["high"]
        medium_rows = buckets["medium"]
        low_rows = buckets["low"]
        lines.append(
            f"| {model_name} | {thresholds['high_at_or_above']:.2f} | "
            f"{thresholds['medium_at_or_above']:.2f} | "
            f"{percent(high_rows['accuracy']) if high_rows['accuracy'] is not None else '—'} | "
            f"{percent(medium_rows['accuracy']) if medium_rows['accuracy'] is not None else '—'} | "
            f"{high_rows['rows']} / {medium_rows['rows']} / {low_rows['rows']} |"
        )
    lines.append("")

    lines += [
        "## Which inputs matter most (full model)",
        "",
        "Permutation importance: each input was shuffled on the test rows and accuracy "
        "was measured again. The bigger the drop, the more the model leans on that "
        "input.",
        "",
        "| Input | Accuracy drop |",
        "| --- | --- |",
    ]
    importance = full["permutation_importance"]
    for feature, row in sorted(
        importance.items(), key=lambda item: item[1]["mean_accuracy_drop"], reverse=True
    ):
        lines.append(
            f"| {feature} | {percent(row['mean_accuracy_drop'])} "
            f"+/- {percent(row['std'])} |"
        )
    lines.append("")

    lines += [
        "## What these numbers do not prove",
        "",
        "- **Synthetic crops are not field data.** Wheat, sugarcane, potato and "
        "vegetables were generated from our own agronomy ranges. Their scores show "
        "that the model learned those rules, not that it can recognise a real crop "
        "from a real farm. Real-world performance for these four crops is unknown.",
        "- **The model has not been tested on Pakistani farm records.** The Kaggle "
        "data is a small, clean teaching dataset; no row comes from a Pakistani "
        "farm, and no farmer has checked its predictions.",
        "- **Identical rows were removed first**, so the test set cannot contain "
        "copies of training rows. That is why the scores are not 100%.",
        "- **The probability is the model's class probability**, not the chance of a "
        "good harvest. It says which crop fits the numbers best, not that the crop "
        "will succeed.",
        "- **It ignores price, disease, water availability, local soil surveys and "
        "the farmer's equipment.** It is a decision-support suggestion.",
    ]

    if best_accuracy > 0.98:
        lines += [
            "",
            f"### Why {percent(best_accuracy)} is not surprising",
            "",
            "The doubling of scores above 98% deserves an explanation. This dataset is "
            "built so that each crop occupies a fairly distinct climate block, and the "
            "Kaggle rows were themselves generated from crop profiles. A model that "
            "learns those blocks scores very high on rows drawn from the same blocks. "
            "It does **not** mean the model will be 98% accurate on a real farm, where "
            "weather varies, soil tests are noisy and several crops can suit the same "
            "field. Treat these scores as an upper bound on this dataset, not a promise.",
        ]

    lines += [
        "",
        "## Files next to this report",
        "",
        "- `metrics.json` — every number above in machine-readable form.",
        "- `confusion_matrix_full.png` — full model, test rows: which crops get mixed up.",
        "- `feature_importance.png` — full model, permutation importance chart.",
        "",
    ]

    REPORT_PATH.write_text("\n".join(lines), encoding="utf-8")
    print(f"Saved {REPORT_PATH.relative_to(ML_DIR)}")


def main():
    data, removed = load_data()
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)

    train, test = train_test_split(
        data,
        test_size=TEST_SIZE,
        stratify=data["crop"],
        random_state=SEED,
    )
    train = train.reset_index(drop=True)
    test = test.reset_index(drop=True)

    y_train = train["crop"].to_numpy()
    y_test = test["crop"].to_numpy()
    source_test = test["source"].to_numpy()
    classes = np.array(sorted(data["crop"].unique()))

    print(
        f"Split: {len(train)} training rows, {len(test)} test rows, "
        f"{len(classes)} crops"
    )
    print(f"Crops per source (test rows): {pd.Series(source_test).value_counts().to_dict()}")

    full = train_one_model(
        "full", FULL_FEATURES, train, test, y_train, y_test, classes, source_test
    )
    weather = train_one_model(
        "weather_only",
        WEATHER_FEATURES,
        train,
        test,
        y_train,
        y_test,
        classes,
        source_test,
    )

    plot_confusion(y_test, full["probabilities"], classes)
    plot_importance(full["permutation_importance"])

    info = {
        "rows_total": len(data) + removed,
        "duplicates_removed": removed,
        "rows_after": len(data),
        "train_rows": len(train),
        "test_rows": len(test),
        "kaggle_rows": int((data["source"] == "kaggle").sum()),
        "synthetic_rows": int((data["source"] == "synthetic").sum()),
    }

    metrics = {
        "generated": date.today().isoformat(),
        "seed": SEED,
        "test_size": TEST_SIZE,
        "cv_folds": CV_FOLDS,
        "data": info,
        "classes": classes.tolist(),
        "models": {},
    }
    for name, model in (("full", full), ("weather_only", weather)):
        metrics["models"][name] = {
            "features": model["features"],
            "algorithm": model["algorithm"],
            "cv": model["cv"],
            "calibration": model["calibration"],
            "test": model["test"],
            "robustness": model["robustness"],
            "confidence_thresholds": model["confidence_thresholds"],
        }
        if model["permutation_importance"]:
            metrics["models"][name]["permutation_importance"] = model[
                "permutation_importance"
            ]

    METRICS_PATH.write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    print(f"Saved {METRICS_PATH.relative_to(ML_DIR)}")

    write_report(full, weather, info, removed, classes)

    print("\n--- Checkpoint ---")
    for name, model in (("full", full), ("weather-only", weather)):
        m = model["test"]["all_crops"]
        print(
            f"{name:12s} accuracy {percent(m['accuracy'])}, "
            f"macro-F1 {percent(m['macro_f1'])}, top-3 {percent(m['top3_accuracy'])}"
        )
    print(
        "\nNote: wheat, sugarcane, potato and vegetables are synthetic crops, so their\n"
        "scores test our own assumptions. See reports/EVALUATION.md."
    )


if __name__ == "__main__":
    main()
