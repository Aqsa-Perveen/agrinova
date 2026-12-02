"""Phase 2 - make synthetic rows for the crops Kaggle does not have.

Kaggle has no wheat, sugarcane, potato or vegetables, so this script writes
100 rows per crop from the ranges in config/agronomy_ranges.csv. Every row is
labelled source = synthetic, because these rows come from our own assumptions,
not from field data.

What it does:
  1. reads config/agronomy_ranges.csv (no numbers are hard-coded here)
  2. draws ph, temperature, rainfall and humidity from a normal distribution
     centred in each range, with standard deviation = range width / 4, then
     clips to the range widened by 10% on each side so ranges overlap a little
  3. draws N, P, K around the centres (std 15 / 12 / 12), never below 0
  4. prints any synthetic crop whose temperature and rainfall sit in a region
     no real (Kaggle) crop occupies
  5. saves data/processed/synthetic.csv and data/processed/train_all.csv

Run from the ml/ folder, after 01_prepare_real.py:
    python scripts/02_make_synthetic.py
"""

import math
import sys
from pathlib import Path

import numpy as np
import pandas as pd

ML_DIR = Path(__file__).resolve().parents[1]
RANGES_PATH = ML_DIR / "config" / "agronomy_ranges.csv"
REAL_PATH = ML_DIR / "data" / "processed" / "real_clean.csv"
SYNTH_PATH = ML_DIR / "data" / "processed" / "synthetic.csv"
COMBINED_PATH = ML_DIR / "data" / "processed" / "train_all.csv"

SEED = 42
ROWS_PER_CROP = 100
WIDEN = 0.10  # allow 10% past each end of the range, so crops overlap

# How wide the nutrient scatter is around each centre (kg/ha).
NUTRIENT_STD = {"nitrogen": 15.0, "phosphorus": 12.0, "potassium": 12.0}

RANGE_COLUMNS = [
    "crop",
    "ph_min",
    "ph_max",
    "temp_min",
    "temp_max",
    "rain_mm_month_min",
    "rain_mm_month_max",
    "humidity_min",
    "humidity_max",
    "n_center",
    "p_center",
    "k_center",
]


def load_ranges(path):
    """Read the agronomy table, or stop with a clear message."""
    if not path.exists():
        sys.exit(f"\nRange file not found: {path}\n")
    table = pd.read_csv(path)
    missing = [column for column in RANGE_COLUMNS if column not in table.columns]
    if missing:
        sys.exit(f"\n{path.name} is missing columns: {missing}\n")
    if table.empty:
        sys.exit(f"\n{path.name} has no rows.\n")
    return table


def draw_range(rng, low, high):
    """Draw values inside one range, a bit past both ends."""
    width = float(high) - float(low)
    centre = (float(low) + float(high)) / 2.0
    spread = width / 4.0
    values = rng.normal(centre, spread, ROWS_PER_CROP)
    return np.clip(values, float(low) - WIDEN * width, float(high) + WIDEN * width)


def draw_nutrient(rng, centre, std):
    """Draw a nutrient around its centre; nutrients cannot be negative."""
    values = rng.normal(float(centre), std, ROWS_PER_CROP)
    return np.clip(values, 0, None).round().astype(int)


def make_crop_rows(rng, row):
    """Build the 100 synthetic rows for one crop."""
    return pd.DataFrame(
        {
            "nitrogen": draw_nutrient(rng, row["n_center"], NUTRIENT_STD["nitrogen"]),
            "phosphorus": draw_nutrient(rng, row["p_center"], NUTRIENT_STD["phosphorus"]),
            "potassium": draw_nutrient(rng, row["k_center"], NUTRIENT_STD["potassium"]),
            "temperature": draw_range(rng, row["temp_min"], row["temp_max"]).round(2),
            "humidity": draw_range(rng, row["humidity_min"], row["humidity_max"]).round(2),
            "ph": draw_range(rng, row["ph_min"], row["ph_max"]).round(2),
            "rainfall": draw_range(
                rng, row["rain_mm_month_min"], row["rain_mm_month_max"]
            ).round(2),
            "crop": row["crop"],
            "source": "synthetic",
        }
    )


def check_overlap(synthetic, real):
    """Report synthetic crops whose climate no real crop covers."""
    print("\n--- Do the synthetic crops sit where real crops live? ---")
    print(
        "Comparing each synthetic crop's median temperature and rainfall with the\n"
        "range every real crop covers in this dataset."
    )

    real_ranges = {}
    for crop, part in real.groupby("crop"):
        real_ranges[crop] = {
            "temp": (part["temperature"].min(), part["temperature"].max()),
            "rain": (part["rainfall"].min(), part["rainfall"].max()),
        }

    temp_scale = real["temperature"].std() or 1.0
    rain_scale = real["rainfall"].std() or 1.0

    for crop, part in synthetic.groupby("crop"):
        temp = part["temperature"].median()
        rain = part["rainfall"].median()

        covering = [
            name
            for name, span in real_ranges.items()
            if span["temp"][0] <= temp <= span["temp"][1]
            and span["rain"][0] <= rain <= span["rain"][1]
        ]

        if covering:
            print(
                f"{crop:11s} temp {temp:5.1f} C, rain {rain:6.1f} mm -> "
                f"inside the range of: {', '.join(covering)}"
            )
            continue

        # Nothing covers this point, so measure how far the closest real crop is.
        closest_crop, closest_span, closest_distance = None, None, float("inf")
        for name, span in real_ranges.items():
            temp_middle = (span["temp"][0] + span["temp"][1]) / 2.0
            rain_middle = (span["rain"][0] + span["rain"][1]) / 2.0
            distance = math.sqrt(
                ((temp - temp_middle) / temp_scale) ** 2
                + ((rain - rain_middle) / rain_scale) ** 2
            )
            if distance < closest_distance:
                closest_crop, closest_span, closest_distance = name, span, distance

        print(
            f"{crop:11s} temp {temp:5.1f} C, rain {rain:6.1f} mm -> "
            f"NO real crop covers this point (nearest: {closest_crop}, "
            f"temp {closest_span['temp'][0]:.1f}-{closest_span['temp'][1]:.1f} C, "
            f"rain {closest_span['rain'][0]:.1f}-{closest_span['rain'][1]:.1f} mm, "
            f"distance {closest_distance:.2f} spreads)"
        )


def print_counts(real, synthetic):
    """Show real and synthetic row counts per crop side by side."""
    real_counts = real["crop"].value_counts()
    synth_counts = synthetic["crop"].value_counts()

    print("\n--- Class counts (real vs synthetic) ---")
    print(f"{'crop':12s} {'kaggle':>7s} {'synthetic':>10s}  source")
    for crop in sorted(set(real_counts.index) | set(synth_counts.index)):
        real_rows = int(real_counts.get(crop, 0))
        synth_rows = int(synth_counts.get(crop, 0))
        if real_rows and synth_rows:
            source = "kaggle + synthetic"
        elif real_rows:
            source = "kaggle"
        else:
            source = "synthetic only"
        print(f"{crop:12s} {real_rows:7d} {synth_rows:10d}  {source}")

    print(
        f"\nTotals: {len(real)} kaggle rows + {len(synthetic)} synthetic rows "
        f"= {len(real) + len(synthetic)} rows for training"
    )
    print(
        "Wheat, sugarcane, potato and vegetables have no real rows at all, so any\n"
        "score on those crops reflects these assumptions, not field trials."
    )


def main():
    ranges = load_ranges(RANGES_PATH)

    if not REAL_PATH.exists():
        sys.exit(
            f"\n{REAL_PATH} not found.\n"
            "Run scripts/01_prepare_real.py first, so the real rows exist.\n"
        )
    real = pd.read_csv(REAL_PATH)

    # One random generator for the whole file, seeded so a re-run gives the same rows.
    rng = np.random.default_rng(SEED)

    synthetic_parts = []
    for _, row in ranges.iterrows():
        synthetic_parts.append(make_crop_rows(rng, row))
    synthetic = pd.concat(synthetic_parts, ignore_index=True)

    SYNTH_PATH.parent.mkdir(parents=True, exist_ok=True)
    synthetic.to_csv(SYNTH_PATH, index=False)
    combined = pd.concat([real, synthetic], ignore_index=True)
    combined.to_csv(COMBINED_PATH, index=False)

    print(f"Read {len(ranges)} crops from {RANGES_PATH.name}")
    print(f"Seed: {SEED}, {ROWS_PER_CROP} rows per crop")
    if (synthetic["source"] != "synthetic").any():
        sys.exit("\nSomething went wrong: a synthetic row is not labelled synthetic.\n")
    if len(synthetic) != len(ranges) * ROWS_PER_CROP:
        sys.exit("\nSomething went wrong: the synthetic row count is not 100 per crop.\n")

    print_counts(real, synthetic)
    check_overlap(synthetic, real)

    print("\n--- Checkpoint ---")
    print(f"Saved {len(synthetic)} synthetic rows to {SYNTH_PATH}")
    print(f"Saved {len(combined)} rows to {COMBINED_PATH}")
    print(
        "\nNote: rainfall is treated as mm per month. The Kaggle page only says\n"
        "'rainfall in mm', so this unit is an assumption, not a verified fact."
    )


if __name__ == "__main__":
    main()
