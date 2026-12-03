"""Phase 6 data tests: is the training table complete and honest?

These read ``data/processed/train_all.csv``, which scripts 01 and 02 build.
On a fresh clone the file does not exist yet, so the whole module is skipped
with a message telling you which scripts to run.
"""

import json
from pathlib import Path

import pandas as pd
import pytest

ML_DIR = Path(__file__).resolve().parents[1]
TRAIN_ALL = ML_DIR / "data" / "processed" / "train_all.csv"
CROP_MAP = ML_DIR / "config" / "crop_map.json"

if not TRAIN_ALL.exists():
    pytest.skip(
        f"{TRAIN_ALL} is missing. Run scripts/01_prepare_real.py and "
        "scripts/02_make_synthetic.py first.",
        allow_module_level=True,
    )

# The names the AgriNova form and the service both use.
EXPECTED_COLUMNS = [
    "nitrogen",
    "phosphorus",
    "potassium",
    "temperature",
    "humidity",
    "ph",
    "rainfall",
    "crop",
    "source",
]

ALLOWED_SOURCES = {"kaggle", "synthetic"}
MIN_ROWS_PER_CROP = 90


@pytest.fixture(scope="module")
def table() -> pd.DataFrame:
    return pd.read_csv(TRAIN_ALL)


@pytest.fixture(scope="module")
def crop_sources() -> dict[str, str]:
    """Which crop is supposed to come from Kaggle and which from our ranges."""
    config = json.loads(CROP_MAP.read_text(encoding="utf-8"))
    return {crop: info["source"] for crop, info in config["crops"].items()}


def test_columns_use_the_app_names(table):
    assert list(table.columns) == EXPECTED_COLUMNS


def test_no_missing_values(table):
    missing = table.isna().sum()
    missing = missing[missing > 0]
    assert missing.empty, f"columns with missing values: {missing.to_dict()}"


def test_every_row_has_a_known_source(table):
    found = set(table["source"].unique())
    assert found <= ALLOWED_SOURCES, f"unexpected source values: {found - ALLOWED_SOURCES}"


def test_every_crop_has_at_least_90_rows(table):
    counts = table["crop"].value_counts()
    thin = counts[counts < MIN_ROWS_PER_CROP]
    assert thin.empty, (
        f"crops with fewer than {MIN_ROWS_PER_CROP} rows: {thin.to_dict()}"
    )


def test_each_crop_uses_the_source_named_in_the_config(table, crop_sources):
    """Kaggle crops must be real rows; the four extra crops must be synthetic."""
    for crop, part in table.groupby("crop"):
        expected = crop_sources.get(crop)
        if expected is None:
            pytest.fail(f"crop {crop!r} is not in config/crop_map.json")
        found = set(part["source"].unique())
        assert found == {expected}, (
            f"{crop}: config says {expected!r}, but rows are labelled {sorted(found)}"
        )


def test_only_the_four_synthetic_crops_have_synthetic_rows(table, crop_sources):
    synthetic_crops = {
        crop for crop, source in crop_sources.items() if source == "synthetic"
    }
    rows = set(table.loc[table["source"] == "synthetic", "crop"].unique())
    assert rows == synthetic_crops, (
        f"expected synthetic rows only for {sorted(synthetic_crops)}, got {sorted(rows)}"
    )


def test_row_count_is_100_per_crop(table):
    """100 rows per crop is what scripts 01 and 02 promise."""
    counts = table["crop"].value_counts()
    wrong = counts[counts != 100]
    assert wrong.empty, f"crops without exactly 100 rows: {wrong.to_dict()}"
