"""Phase 4 - save the final crop models and write the model card.

Phase 3 chose one algorithm per model by cross-validation and measured it once
on 300 held-out rows. Here we do not re-decide anything: we take the algorithm
Phase 3 picked, refit it on 100% of the rows, and save it.

The scores written into metadata.json and MODEL_CARD.md are still the Phase 3
test scores, because they come from rows the model had never seen. The saved
model itself has now seen all of them, so it cannot be scored on them again.

Outputs (in models/):
  crop_model_full.joblib       soil + weather model
  crop_model_weather.joblib    temperature, humidity, rainfall only
  metadata.json                everything the API needs to explain a prediction
  MODEL_CARD.md                one-page honest description for humans

Run from the ml/ folder, after 03_train_evaluate.py:
    python scripts/04_save_model.py
"""

import json
import platform
import sys
from datetime import date
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.calibration import CalibratedClassifierCV
from sklearn.ensemble import HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

ML_DIR = Path(__file__).resolve().parents[1]
DATA_PATH = ML_DIR / "data" / "processed" / "train_all.csv"
METRICS_PATH = ML_DIR / "reports" / "metrics.json"
CROP_MAP_PATH = ML_DIR / "config" / "crop_map.json"
MODELS_DIR = ML_DIR / "models"
METADATA_PATH = MODELS_DIR / "metadata.json"
CARD_PATH = MODELS_DIR / "MODEL_CARD.md"

SEED = 42
MODEL_VERSION = "1.0.0"
SOURCE_CROPS = ["kaggle", "synthetic"]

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

MODEL_FILES = {
    "full": "crop_model_full.joblib",
    "weather_only": "crop_model_weather.joblib",
}


def load_data():
    """Read the merged table and drop duplicates, exactly as Phase 3 did."""
    if not DATA_PATH.exists():
        sys.exit(
            f"\n{DATA_PATH} not found.\n"
            "Run scripts/01_prepare_real.py and scripts/02_make_synthetic.py first.\n"
        )

    data = pd.read_csv(DATA_PATH)
    before = len(data)
    data = data.drop_duplicates(subset=FULL_FEATURES + ["crop"]).reset_index(drop=True)
    removed = before - len(data)

    unknown_sources = set(data["source"]) - set(SOURCE_CROPS)
    if unknown_sources:
        sys.exit(f"\nUnexpected source values: {sorted(unknown_sources)}\n")

    print(f"Loaded {before} rows, removed {removed} duplicates, {len(data)} rows left")
    print("Rows per source:", data["source"].value_counts().to_dict())
    return data


def load_metrics():
    """Read the Phase 3 report; the final model must not invent new scores."""
    if not METRICS_PATH.exists():
        sys.exit(
            f"\n{METRICS_PATH} not found.\n"
            "Run scripts/03_train_evaluate.py first: the saved model reuses its "
            "measured scores and chosen algorithms.\n"
        )
    with open(METRICS_PATH, encoding="utf-8") as handle:
        return json.load(handle)


def build_model(algorithm, calibrated):
    """Rebuild the exact estimator Phase 3 chose (and refit, if it asked for it)."""
    if algorithm == "logistic_regression":
        base = Pipeline(
            [
                ("scale", StandardScaler()),
                ("model", LogisticRegression(max_iter=2000, random_state=SEED)),
            ]
        )
    elif algorithm == "random_forest":
        base = RandomForestClassifier(n_estimators=300, random_state=SEED, n_jobs=-1)
    elif algorithm == "hist_gradient_boosting":
        base = HistGradientBoostingClassifier(random_state=SEED)
    else:
        sys.exit(f"\nUnknown algorithm in metrics.json: {algorithm}\n")

    if calibrated:
        return CalibratedClassifierCV(base, method="sigmoid", cv=5)
    return base


def percentile_table(data, classes):
    """For each crop, the 10th and 90th percentile of every input.

    The API uses these to say "your value is outside the range usually seen for
    this crop". They describe the training rows, not a recommendation.
    """
    table = {}
    for crop in classes:
        rows = data[data["crop"] == crop]
        table[crop] = {
            feature: {
                "p10": round(float(np.percentile(rows[feature], 10)), 2),
                "p90": round(float(np.percentile(rows[feature], 90)), 2),
            }
            for feature in FULL_FEATURES
        }
    return table


def headline_metrics(phase3_model):
    """Copy the Phase 3 test scores into a small, API-friendly shape."""
    test = phase3_model["test"]
    all_crops = test["all_crops"]
    return {
        "evaluatedOn": "300 held-out rows from Phase 3 (not seen while fitting)",
        "split": "80/20 stratified, seed 42, duplicates removed first",
        "accuracy": round(float(all_crops["accuracy"]), 4),
        "macroF1": round(float(all_crops["macro_f1"]), 4),
        "top3Accuracy": round(float(all_crops["top3_accuracy"]), 4),
        "kaggleCropsOnly": {
            "rows": int(test["kaggle_crops_only"]["rows"]),
            "accuracy": round(float(test["kaggle_crops_only"]["accuracy"]), 4),
            "macroF1": round(float(test["kaggle_crops_only"]["macro_f1"]), 4),
        },
        "syntheticCropsOnly": {
            "rows": int(test["synthetic_crops_only"]["rows"]),
            "accuracy": round(float(test["synthetic_crops_only"]["accuracy"]), 4),
            "macroF1": round(float(test["synthetic_crops_only"]["macro_f1"]), 4),
        },
    }


def check_model(model, features, classes, label):
    """Small honesty checks before we hand the file over."""
    example = pd.DataFrame(
        [
            {
                "nitrogen": 90,
                "phosphorus": 42,
                "potassium": 43,
                "temperature": 21,
                "humidity": 82,
                "ph": 6.5,
                "rainfall": 203,
            }
        ]
    )
    probabilities = model.predict_proba(example[features])[0]
    total = float(probabilities.sum())
    order = np.argsort(probabilities)[::-1][:3]
    top3 = [(classes[index], round(float(probabilities[index]), 3)) for index in order]

    print(f"  {label}: probability sum {total:.6f}, top-3 for a rice-like row {top3}")
    if abs(total - 1.0) > 1e-6:
        sys.exit(f"\n{label} probabilities do not sum to 1 ({total}).\n")
    return top3


def build_card(info, card_path):
    """Write MODEL_CARD.md from the numbers we just saved (no hand-typed scores)."""
    counts = info["data"]["rowsPerCrop"]
    full = info["models"]["full"]
    weather = info["models"]["weather_only"]
    kaggle_crops = [c for c in info["classes"] if info["cropMap"][c]["source"] == "kaggle"]
    synthetic_crops = [
        c for c in info["classes"] if info["cropMap"][c]["source"] == "synthetic"
    ]
    full_m = full["headlineMetrics"]
    weather_m = weather["headlineMetrics"]

    def pct(value):
        return f"{value * 100:.1f}%"

    crop_rows = "\n".join(
        f"| {crop} | {info['cropMap'][crop]['appCrop']} | "
        f"{info['cropMap'][crop]['source']} | {counts[crop]} |"
        for crop in info["classes"]
    )

    lines = []
    lines.append("# Model card — AgriNova crop recommendation")
    lines.append("")
    lines.append(
        f"Version {info['modelVersion']} · trained {info['trainedAt']} · "
        "two scikit-learn models, one for soil plus weather and one for weather only."
    )
    lines.append("")
    lines.append("## What it is for")
    lines.append("")
    lines.append(
        "Given a field's soil and weather numbers, it ranks the crops that fit "
        "those numbers best and returns the top three with probabilities. It is a "
        "suggestion for a farmer or an advisor to think about, not an order and not "
        "a promise of a good harvest."
    )
    lines.append("")
    lines.append("## Data it learned from")
    lines.append("")
    lines.append(
        f"**{info['data']['rows']} rows** of {len(info['classes'])} crops, "
        f"{info['data']['kaggleRows']} from Kaggle and "
        f"{info['data']['syntheticRows']} generated by our own script."
    )
    lines.append("")
    lines.append(
        "- **Kaggle rows** come from the public *Crop Recommendation Dataset* "
        "(2,200 rows, 22 crops). It is a small, clean teaching dataset, and no row "
        "comes from a Pakistani farm. Only the 11 crops the app has a category for "
        "are kept."
    )
    lines.append(
        "- **Synthetic rows** cover the four crops the app needs but the dataset "
        "lacks: " + ", ".join(synthetic_crops) + ". They were drawn from our own "
        "agronomy ranges in `config/agronomy_ranges.csv` (pH, temperature and "
        "N-P-K from the app's knowledge table, rainfall converted to mm per month, "
        "humidity assumed)."
    )
    lines.append(
        "- Every row is labelled `kaggle` or `synthetic`, so the two can always be "
        "scored separately."
    )
    lines.append("")
    lines.append("## Crops it can return")
    lines.append("")
    lines.append("| Model crop | App crop | Where the rows came from | Rows |")
    lines.append("| --- | --- | --- | --- |")
    lines.append(crop_rows)
    lines.append("")
    lines.append("## Inputs")
    lines.append("")
    lines.append(
        "Full model, in this order: " + ", ".join(f"`{f}`" for f in full["features"]) + "."
    )
    lines.append(
        "Weather-only model: " + ", ".join(f"`{f}`" for f in weather["features"]) + "."
    )
    lines.append("")
    lines.append(
        "Rainfall is **millimetres per month** during the growing season, not a "
        "seasonal total. This matters: the app's older advisor used seasonal totals."
    )
    lines.append("")
    lines.append("## How well it did")
    lines.append("")
    lines.append(
        "These are the Phase 3 scores on 300 rows the model never saw. The saved "
        "files were then refit on all rows, so these numbers describe the method, "
        "not a fresh test of the exact saved file."
    )
    lines.append("")
    lines.append("| Group | Full model accuracy | Weather-only accuracy |")
    lines.append("| --- | --- | --- |")
    lines.append(
        f"| All 15 crops | {pct(full_m['accuracy'])} | {pct(weather_m['accuracy'])} |"
    )
    lines.append(
        "| Kaggle crops only | "
        f"{pct(full_m['kaggleCropsOnly']['accuracy'])} "
        f"({full_m['kaggleCropsOnly']['rows']} rows) | "
        f"{pct(weather_m['kaggleCropsOnly']['accuracy'])} "
        f"({weather_m['kaggleCropsOnly']['rows']} rows) |"
    )
    lines.append(
        "| Synthetic crops only | "
        f"{pct(full_m['syntheticCropsOnly']['accuracy'])} "
        f"({full_m['syntheticCropsOnly']['rows']} rows) | "
        f"{pct(weather_m['syntheticCropsOnly']['accuracy'])} "
        f"({weather_m['syntheticCropsOnly']['rows']} rows) |"
    )
    lines.append(
        f"| Top-3 (real crop is in the three shown) | {pct(full_m['top3Accuracy'])} | "
        f"{pct(weather_m['top3Accuracy'])} |"
    )
    lines.append("")
    lines.append(
        "Accuracy counts the single best crop; top-3 counts the real crop being "
        "anywhere in the three the app shows."
    )
    lines.append("")
    lines.append(
        "The high figures are expected on this dataset: each Kaggle crop sits in a "
        "fairly separate climate block, and those rows were themselves generated "
        "from crop profiles. They are an upper bound on this data, **not** a "
        "forecast of field accuracy."
    )
    lines.append("")
    lines.append(
        "Confidence labels are cut at "
        f"{full['confidenceThresholds']['high']:.2f} (high) and "
        f"{full['confidenceThresholds']['medium']:.2f} (medium) for the full model, "
        f"and {weather['confidenceThresholds']['high']:.2f} / "
        f"{weather['confidenceThresholds']['medium']:.2f} for the weather-only model. "
        "Those cut-offs were searched on the Phase 3 test rows, and on that test set "
        "the high label was right far more often than the medium one."
    )
    lines.append("")
    lines.append(
        "The probability is the model's **class probability** — which crop fits the "
        "numbers best — not the chance that the crop will succeed."
    )
    lines.append("")
    lines.append("## Limitations")
    lines.append("")
    lines.append(
        "- Wheat, sugarcane, potato and vegetables were trained on **synthetic data "
        "we generated ourselves**. Their results reflect our assumptions about "
        "ranges, not field trials, and real-world accuracy for these four crops is "
        "unknown."
    )
    lines.append(
        "- The model has **not been tested on real Pakistani farm records**. No "
        "farmer has checked its output, and no Pakistani soil or weather data is in "
        "the training table."
    )
    lines.append(
        "- It **ignores market price, disease, water availability, local soil "
        "surveys and the farmer's equipment**. Two fields it treats as identical may "
        "differ in every one of those."
    )
    lines.append(
        "- Its inputs must be honest numbers. Wrong or missing soil values (guessed "
        "N-P-K, for example) give confident but meaningless suggestions."
    )
    lines.append(
        "- The output is a **decision-support suggestion, not a guarantee** of "
        "yield, profit or success."
    )
    lines.append("")
    lines.append("## How it should be used")
    lines.append("")
    lines.append(
        "Show the top three crops with their probabilities and the confidence "
        "label, keep the existing \"your value vs typical range\" breakdown (the "
        "ranges are in `metadata.json`), and always mark wheat, sugarcane, potato "
        "and vegetables as based on synthetic data. Use it to start a conversation "
        "with a farmer, not to replace an agronomist."
    )
    lines.append("")
    lines.append("## When to retrain")
    lines.append("")
    lines.append(
        "Retrain when any of these happens: real Pakistani farm records become "
        "available; the agronomy ranges in `config/agronomy_ranges.csv` are "
        "corrected against PARC or Punjab Agriculture Department sources; a new "
        "crop is added to the app; or the service has been running long enough that "
        "the inputs have drifted. To retrain, re-run phases 1 to 4 in order, bump "
        "`modelVersion`, re-run the Phase 3 evaluation, and re-check the confidence "
        "cut-offs instead of copying the old ones."
    )
    lines.append("")
    lines.append("## Files")
    lines.append("")
    lines.append(f"- `{MODEL_FILES['full']}` — full model ({full['algorithm']}).")
    lines.append(
        f"- `{MODEL_FILES['weather_only']}` — weather-only model ({weather['algorithm']})."
    )
    lines.append("- `metadata.json` — features, classes, crop map, metrics, thresholds, per-crop ranges.")
    lines.append("")
    lines.append(
        f"Libraries: scikit-learn {info['libraries']['scikit-learn']}, "
        f"pandas {info['libraries']['pandas']}, numpy {info['libraries']['numpy']}, "
        f"joblib {info['libraries']['joblib']}; Python {info['python']}, seed {info['seed']}."
    )
    lines.append("")

    card_path.write_text("\n".join(lines), encoding="utf-8")


def main():
    data = load_data()
    metrics = load_metrics()
    crop_map = json.loads(CROP_MAP_PATH.read_text(encoding="utf-8"))["crops"]

    classes = list(metrics["classes"])
    missing = sorted(set(classes) - set(crop_map))
    if missing:
        sys.exit(f"\nThese crops are missing from config/crop_map.json: {missing}\n")
    extra = sorted(set(data["crop"]) - set(classes))
    if extra:
        sys.exit(f"\nThe training table has crops Phase 3 did not know: {extra}\n")

    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    today = date.today().isoformat()

    rows_per_crop = {
        crop: int(count)
        for crop, count in data["crop"].value_counts().sort_index().items()
    }
    rows_per_source = {source: int(count) for source, count in data["source"].value_counts().items()}

    info = {
        "modelVersion": MODEL_VERSION,
        "trainedAt": today,
        "refitOnAllData": True,
        "seed": SEED,
        "python": platform.python_version(),
        "libraries": {
            "scikit-learn": sklearn.__version__,
            "pandas": pd.__version__,
            "numpy": np.__version__,
            "joblib": joblib.__version__,
        },
        "classes": classes,
        "features": {"full": FULL_FEATURES, "weather_only": WEATHER_FEATURES},
        "cropMap": {crop: crop_map[crop] for crop in classes},
        "syntheticCrops": [
            crop for crop in classes if crop_map[crop]["source"] == "synthetic"
        ],
        "data": {
            "rows": int(len(data)),
            "kaggleRows": rows_per_source.get("kaggle", 0),
            "syntheticRows": rows_per_source.get("synthetic", 0),
            "rowsPerCrop": rows_per_crop,
            "duplicatesRemoved": int(metrics["data"]["duplicates_removed"]),
            "rainfallUnit": "mm per month during the growing season",
            "rainfallUnitVerified": False,
            "rainfallUnitNote": (
                "The Kaggle page describes rainfall in mm but does not say whether it "
                "is monthly or seasonal. Phase 1's ranges (about 20 to 300) match "
                "mm per month, so the model treats it as mm per month. This is an "
                "assumption, not a confirmed fact."
            ),
        },
        "models": {},
        "percentiles": percentile_table(data, classes),
        "percentileNote": (
            "Per crop and per input: the 10th and 90th percentile across every "
            "training row of that crop, Kaggle and synthetic together. Used for "
            "range warnings, not as an ideal target."
        ),
    }

    for name, features in (("full", FULL_FEATURES), ("weather_only", WEATHER_FEATURES)):
        phase3 = metrics["models"][name]
        algorithm = phase3["algorithm"]
        calibrated = bool(phase3["calibration"]["calibrated"])
        print(f"\n=== {name} model: refitting {algorithm} on all {len(data)} rows ===")

        model = build_model(algorithm, calibrated)
        model.fit(data[features], data["crop"])
        top3 = check_model(model, features, classes, name)

        model_path = MODELS_DIR / MODEL_FILES[name]
        joblib.dump(model, model_path, compress=3)  # compress: the forest is big
        size_kb = model_path.stat().st_size / 1024
        print(f"  saved {model_path.name} ({size_kb:.0f} KB)")

        thresholds = phase3["confidence_thresholds"]
        info["models"][name] = {
            "algorithm": algorithm,
            "calibrated": calibrated,
            "features": features,
            "modelFile": MODEL_FILES[name],
            "trainedOn": {
                "kaggle": rows_per_source.get("kaggle", 0),
                "synthetic": rows_per_source.get("synthetic", 0),
                "total": int(len(data)),
            },
            "headlineMetrics": headline_metrics(phase3),
            "confidenceThresholds": {
                "high": round(float(thresholds["high_at_or_above"]), 2),
                "medium": round(float(thresholds["medium_at_or_above"]), 2),
                "chosenFromTestSet": True,
            },
            "sanityCheck": {
                "riceLikeRowTop3": [{"crop": crop, "probability": p} for crop, p in top3],
            },
        }

    METADATA_PATH.write_text(
        json.dumps(info, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )
    build_card(info, CARD_PATH)

    print(f"\nSaved {METADATA_PATH.name} and {CARD_PATH.name} in models/")
    print(
        f"Final models: full = {info['models']['full']['algorithm']}, "
        f"weather-only = {info['models']['weather_only']['algorithm']}"
    )
    print("Refit on all rows; reported scores stay the Phase 3 test scores.")


if __name__ == "__main__":
    main()
