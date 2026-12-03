"""Phase 6 model tests: do the two saved models still answer correctly?

The rice and wheat examples come from ML_PLAN.md Phase 6: both crops are
Kaggle crops, so these checks only use real rows.
"""

import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import pytest

ML_DIR = Path(__file__).resolve().parents[1]
MODELS_DIR = ML_DIR / "models"
METADATA_PATH = MODELS_DIR / "metadata.json"
MODEL_KEYS = ("full", "weather_only")

if not METADATA_PATH.exists():
    pytest.skip(
        f"{METADATA_PATH} is missing. Run scripts/04_save_model.py first.",
        allow_module_level=True,
    )

_metadata = json.loads(METADATA_PATH.read_text(encoding="utf-8"))
for _key in MODEL_KEYS:
    _path = MODELS_DIR / _metadata["models"][_key]["modelFile"]
    if not _path.exists():
        pytest.skip(f"{_path} is missing. Run scripts/04_save_model.py.", allow_module_level=True)

# A typical rain-fed rice field.
RICE_EXAMPLE = {
    "nitrogen": 90,
    "phosphorus": 42,
    "potassium": 43,
    "temperature": 21,
    "humidity": 82,
    "ph": 6.5,
    "rainfall": 203,
}

# A typical wheat field.
WHEAT_EXAMPLE = {
    "nitrogen": 80,
    "phosphorus": 60,
    "potassium": 40,
    "temperature": 18,
    "humidity": 55,
    "ph": 7.0,
    "rainfall": 100,
}


@pytest.fixture(scope="module")
def metadata() -> dict:
    return json.loads(METADATA_PATH.read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def models(metadata) -> dict:
    return {
        key: joblib.load(MODELS_DIR / metadata["models"][key]["modelFile"])
        for key in MODEL_KEYS
    }


def as_frame(metadata, key, values) -> pd.DataFrame:
    """One row using the named columns the model was fitted on."""
    features = metadata["models"][key]["features"]
    return pd.DataFrame([{name: values[name] for name in features}], columns=features)


def top_crops(metadata, model, row, count=3) -> list[str]:
    probabilities = model.predict_proba(row)[0]
    order = probabilities.argsort()[::-1][:count]
    return [str(model.classes_[index]) for index in order]


@pytest.mark.parametrize("key", MODEL_KEYS)
def test_both_models_load_and_have_15_crops(metadata, models, key):
    classes = list(models[key].classes_)
    assert len(classes) == 15
    assert set(classes) == set(metadata["classes"])
    assert set(classes) == set(metadata["cropMap"])


@pytest.mark.parametrize("key", MODEL_KEYS)
def test_probabilities_sum_to_one(metadata, models, key):
    row = as_frame(metadata, key, RICE_EXAMPLE)
    probabilities = models[key].predict_proba(row)
    assert probabilities.shape == (1, 15)
    assert np.all(probabilities >= 0)
    assert probabilities[0].sum() == pytest.approx(1.0, abs=1e-6)


def test_rice_example_returns_rice_in_the_top_three(metadata, models):
    row = as_frame(metadata, "full", RICE_EXAMPLE)
    assert "rice" in top_crops(metadata, models["full"], row)


def test_wheat_example_returns_wheat_in_the_top_three(metadata, models):
    row = as_frame(metadata, "full", WHEAT_EXAMPLE)
    assert "wheat" in top_crops(metadata, models["full"], row)


def test_weather_only_model_uses_three_features(metadata, models):
    assert metadata["models"]["weather_only"]["features"] == [
        "temperature",
        "humidity",
        "rainfall",
    ]
    row = as_frame(metadata, "weather_only", RICE_EXAMPLE)
    assert row.shape == (1, 3)
    assert models["weather_only"].predict_proba(row)[0].sum() == pytest.approx(
        1.0, abs=1e-6
    )
