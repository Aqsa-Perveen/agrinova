"""Phase 1 - clean the real Kaggle crop dataset.

What it does:
  1. loads data/raw/Crop_recommendation.csv
  2. checks the shape and columns the plan expects and reports any difference
  3. renames the columns to the names the AgriNova form uses
  4. keeps only the crops listed in config/crop_map.json (source = kaggle)
  5. saves data/processed/real_clean.csv
  6. prints per-crop min / median / max for every feature, with a rainfall check

Run from the ml/ folder:
    python scripts/01_prepare_real.py

You can also pass another CSV path:
    python scripts/01_prepare_real.py path/to/Crop_recommendation.csv
"""

import json
import sys
from pathlib import Path

import pandas as pd

ML_DIR = Path(__file__).resolve().parents[1]
DEFAULT_RAW_PATH = ML_DIR / "data" / "raw" / "Crop_recommendation.csv"
OUT_PATH = ML_DIR / "data" / "processed" / "real_clean.csv"
CROP_MAP_PATH = ML_DIR / "config" / "crop_map.json"

# Column names as they come from Kaggle, and the names the app uses.
RAW_COLUMNS = ["N", "P", "K", "temperature", "humidity", "ph", "rainfall", "label"]
APP_COLUMNS = [
    "nitrogen",
    "phosphorus",
    "potassium",
    "temperature",
    "humidity",
    "ph",
    "rainfall",
    "crop",
]
FEATURES = APP_COLUMNS[:-1]

# What the plan says this dataset contains. Used only for reporting differences.
EXPECTED_ROWS = 2200
EXPECTED_CROPS = 22
EXPECTED_ROWS_PER_CROP = 100


def load_raw(path):
    """Read the CSV, or stop with a clear message if it is missing."""
    if not path.exists():
        sys.exit(
            f"\nRaw file not found: {path}\n"
            "Download 'Crop_recommendation.csv' from the Kaggle 'Crop Recommendation\n"
            "Dataset' page (free account) and save it exactly there. Then run again.\n"
        )
    try:
        return pd.read_csv(path)
    except Exception as error:
        sys.exit(f"\nCould not read {path}: {error}\n")


def check_columns(df):
    """Compare real columns with the expected ones and stop on a mismatch."""
    actual = [str(c).strip() for c in df.columns]
    df.columns = actual
    missing = [c for c in RAW_COLUMNS if c not in actual]
    extra = [c for c in actual if c not in RAW_COLUMNS]

    print(f"Columns found: {actual}")
    if missing:
        print(f"REPORT: missing expected columns: {missing}")
    if extra:
        print(f"REPORT: unexpected extra columns: {extra}")
    if missing:
        sys.exit(
            "\nThe file does not look like the expected Kaggle dataset. "
            "Fix the column names or use the correct CSV.\n"
        )


def report_overview(df):
    """Print shape, dtypes, missing values, duplicates and per-crop counts."""
    print("\n--- Raw data overview ---")
    print(
        f"Shape: {df.shape[0]} rows x {df.shape[1]} columns "
        f"(plan expects {EXPECTED_ROWS} x {len(RAW_COLUMNS)})"
    )
    if df.shape[0] != EXPECTED_ROWS:
        print(f"REPORT: row count differs from the plan ({EXPECTED_ROWS}).")

    print("\nColumn dtypes:")
    print(df.dtypes.to_string())

    print("\nMissing values per column:")
    print(df.isna().sum().to_string())

    print(f"\nDuplicate rows: {int(df.duplicated().sum())}")

    crop_count = df["label"].nunique()
    print(f"\nCrops: {crop_count} (plan expects {EXPECTED_CROPS})")
    if crop_count != EXPECTED_CROPS:
        print("REPORT: crop count differs from the plan.")

    counts = df["label"].value_counts().sort_index()
    print("\nRows per crop:")
    print(counts.to_string())

    uneven = counts[counts != EXPECTED_ROWS_PER_CROP]
    if len(uneven) > 0:
        print(f"\nREPORT: crops without {EXPECTED_ROWS_PER_CROP} rows:")
        print(uneven.to_string())


def load_kaggle_crops(path):
    """Read crop_map.json and return {kaggle crop: app crop}."""
    with open(path, encoding="utf-8") as handle:
        data = json.load(handle)

    mapping = {}
    for crop, info in data["crops"].items():
        if info["source"] == "kaggle":
            mapping[crop] = info["appCrop"]
    return mapping


def rename_columns(df):
    """Rename the raw columns to the app's names."""
    return df.rename(columns=dict(zip(RAW_COLUMNS, APP_COLUMNS)))


def keep_mapped_crops(df, mapping):
    """Drop crops the app cannot show yet, and report what was dropped."""
    found = set(df["crop"].unique())
    missing_from_data = sorted(set(mapping) - found)
    dropped = sorted(found - set(mapping))

    print("\n--- Crop filter ---")
    print(f"Keeping {len(mapping)} model crops that map to an app crop.")
    if dropped:
        print("Dropped Kaggle crops (no app category yet): " + ", ".join(dropped))
        counts = df[df["crop"].isin(dropped)]["crop"].value_counts().sort_index()
        print(counts.to_string())
    if missing_from_data:
        print("REPORT: mapped crops not present in the file: " + ", ".join(missing_from_data))

    return df[df["crop"].isin(mapping)].copy()


def print_feature_ranges(df):
    """Print min, median and max of every feature for every crop."""
    rows = []
    for crop in sorted(df["crop"].unique()):
        part = df[df["crop"] == crop]
        for feature in FEATURES:
            rows.append(
                {
                    "crop": crop,
                    "feature": feature,
                    "min": part[feature].min(),
                    "median": part[feature].median(),
                    "max": part[feature].max(),
                }
            )

    table = pd.DataFrame(rows)
    print("\n--- Min / median / max per crop (after cleaning) ---")
    print(table.to_string(index=False, float_format=lambda value: f"{value:.2f}"))
    return table


def report_rainfall(df):
    """Print the rainfall spread and say honestly what the unit evidence is."""
    rain = df["rainfall"]
    print("\n--- Rainfall unit check ---")
    print(
        f"Rainfall overall: min {rain.min():.1f}, median {rain.median():.1f}, "
        f"max {rain.max():.1f} (units as given in the file)"
    )
    print(
        "The Kaggle dataset page only says 'rainfall - rainfall in mm'. It does not say\n"
        "whether that is per month, per season or per year, so the unit is NOT verified.\n"
        "The values (about 20 to 300) look like an average monthly figure for a growing\n"
        "season, not a seasonal or yearly total, which is why Phase 2 will treat them as\n"
        "mm per month. This is an assumption, not a confirmed fact."
    )


def main():
    raw_path = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_RAW_PATH

    df = load_raw(raw_path)
    check_columns(df)
    report_overview(df)

    mapping = load_kaggle_crops(CROP_MAP_PATH)
    df = rename_columns(df)
    df = keep_mapped_crops(df, mapping)

    df["source"] = "kaggle"

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(OUT_PATH, index=False)

    print("\n--- Checkpoint ---")
    print(f"Saved {len(df)} rows to {OUT_PATH}")
    print("\nRows per crop kept:")
    print(df["crop"].value_counts().sort_index().to_string())
    print("\nApp crop totals:")
    df["appCrop"] = df["crop"].map(mapping)
    print(df["appCrop"].value_counts().sort_index().to_string())

    print_feature_ranges(df)
    report_rainfall(df)

    print("\nDone. Phase 1 output: data/processed/real_clean.csv")


if __name__ == "__main__":
    main()
