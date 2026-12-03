"""AgriNova crop recommendation service (Phase 5).

A small local-only web service around the two models saved in Phase 4. It reads
``models/metadata.json`` and both joblib files once at startup, then answers
prediction requests. It has no CORS and no authentication: it is meant to be
reached by our own Express backend on localhost.

Run it from the ``ml/`` folder::

    uvicorn service.main:app --host 127.0.0.1 --port 8000

Swagger UI is then at http://127.0.0.1:8000/docs
"""

from __future__ import annotations

import json
import logging
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, Literal

import joblib
import pandas as pd
from fastapi import FastAPI, HTTPException, Request
from pydantic import BaseModel, Field

logger = logging.getLogger("agrinova.service")

# ---------------------------------------------------------------------------
# Files and fixed rules
# ---------------------------------------------------------------------------

ML_DIR = Path(__file__).resolve().parent.parent
MODELS_DIR = ML_DIR / "models"
METADATA_PATH = MODELS_DIR / "metadata.json"

# The four soil fields are all-or-nothing: all four use the full model, none of
# them use the weather-only model, anything in between is a 422.
SOIL_FIELDS: tuple[str, ...] = ("nitrogen", "phosphorus", "potassium", "ph")

# Values with these names may also appear in a request (and in ``factors``).
INPUT_FIELDS: tuple[str, ...] = (
    "nitrogen",
    "phosphorus",
    "potassium",
    "temperature",
    "humidity",
    "ph",
    "rainfall",
)

# Physical limits. Outside these the request is refused with 422.
HARD_LIMITS: dict[str, tuple[float, float]] = {
    "nitrogen": (0.0, 300.0),
    "phosphorus": (0.0, 300.0),
    "potassium": (0.0, 300.0),
    "ph": (3.0, 10.0),
    "temperature": (-5.0, 50.0),
    "humidity": (0.0, 100.0),
    "rainfall": (0.0, 600.0),
}

FIELD_LABELS: dict[str, str] = {
    "nitrogen": "Nitrogen",
    "phosphorus": "Phosphorus",
    "potassium": "Potassium",
    "temperature": "Temperature",
    "humidity": "Humidity",
    "ph": "pH",
    "rainfall": "Rainfall",
}

ALGORITHM_NAMES: dict[str, str] = {
    "logistic_regression": "LogisticRegression",
    "random_forest": "RandomForest",
}

# ---------------------------------------------------------------------------
# Request / response contract
# ---------------------------------------------------------------------------


class PredictRequest(BaseModel):
    """One set of field values, using the same names as the AgriNova form.

    ``rainfall`` is millimetres per month during the growing season, not a
    seasonal total. The four soil fields must be given together or left out
    together. ``district`` is optional and only written to the log.
    """

    nitrogen: float | None = Field(
        default=None, description="Soil nitrogen (kg/ha), 0 to 300."
    )
    phosphorus: float | None = Field(
        default=None, description="Soil phosphorus (kg/ha), 0 to 300."
    )
    potassium: float | None = Field(
        default=None, description="Soil potassium (kg/ha), 0 to 300."
    )
    ph: float | None = Field(default=None, description="Soil pH, 3 to 10.")
    temperature: float = Field(description="Average temperature in °C, -5 to 50.")
    humidity: float = Field(description="Relative humidity in %, 0 to 100.")
    rainfall: float = Field(
        description="Average rainfall in mm per month, 0 to 600."
    )
    district: str | None = Field(
        default=None, description="Optional; only used for logging."
    )


class CropPrediction(BaseModel):
    crop: str = Field(description="The model's crop name, for example 'wheat'.")
    appCrop: str = Field(description="The crop category the app already uses.")
    probability: float = Field(
        description=(
            "The model's predicted class probability for this crop. It is not "
            "the probability that the crop will succeed in the field."
        )
    )


class Factor(BaseModel):
    label: str
    value: float
    typicalRange: list[float] = Field(
        description="10th and 90th percentile of this crop in the training data."
    )
    inRange: bool


class Engine(BaseModel):
    isTrainedModel: Literal[True] = True
    name: str
    version: str
    trainedOn: dict[str, int]


class PredictResponse(BaseModel):
    recommended: CropPrediction
    alternatives: list[CropPrediction]
    confidence: Literal["high", "medium", "low"]
    modelUsed: Literal["full", "weather_only"]
    factors: list[Factor]
    engine: Engine
    notes: list[str]
    inputWarnings: list[str]


# ---------------------------------------------------------------------------
# Startup: load metadata and both models once
# ---------------------------------------------------------------------------


def _load_artifacts() -> dict[str, Any]:
    if not METADATA_PATH.exists():
        raise RuntimeError(
            f"{METADATA_PATH} is missing. Run scripts/04_save_model.py first "
            "(it needs the Phase 3 metrics.json)."
        )

    metadata = json.loads(METADATA_PATH.read_text(encoding="utf-8"))
    models: dict[str, Any] = {}
    for key in ("full", "weather_only"):
        info = metadata["models"][key]
        model_path = MODELS_DIR / info["modelFile"]
        if not model_path.exists():
            raise RuntimeError(
                f"Model file {model_path} is missing. Run scripts/04_save_model.py."
            )
        models[key] = joblib.load(model_path)
        logger.info("loaded %s (%s)", model_path.name, info["algorithm"])

    logger.info(
        "metadata %s, trained %s, classes %d",
        metadata["modelVersion"],
        metadata["trainedAt"],
        len(metadata["classes"]),
    )
    return {"metadata": metadata, "models": models}


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.artifacts = _load_artifacts()
    yield
    app.state.artifacts = None


app = FastAPI(
    title="AgriNova crop recommendation",
    version="1.0.0",
    description=(
        "Local prediction service for the AgriNova crop model. Rainfall is "
        "millimetres per month. The probability returned is the model's class "
        "probability, not a guarantee that the crop will do well."
    ),
    lifespan=lifespan,
)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _check_ranges(payload: PredictRequest) -> list[str]:
    """Refuse physically impossible values, warn about unusual but possible ones."""
    for name, (low, high) in HARD_LIMITS.items():
        value = getattr(payload, name)
        if value is None:
            continue
        if not low <= value <= high:
            raise HTTPException(
                status_code=422,
                detail=(
                    f"{FIELD_LABELS[name]} must be between {low:g} and {high:g}"
                    f"{' %' if name == 'humidity' else ''}; got {value:g}."
                ),
            )
    return []


def _choose_model(payload: PredictRequest) -> tuple[str, pd.DataFrame]:
    """Pick the full or weather-only model and build its one-row input frame."""
    given = [name for name in SOIL_FIELDS if getattr(payload, name) is not None]
    if given and len(given) != len(SOIL_FIELDS):
        missing = [name for name in SOIL_FIELDS if name not in given]
        raise HTTPException(
            status_code=422,
            detail=(
                "Send all four soil values (nitrogen, phosphorus, potassium, ph) "
                "or none of them. Missing: " + ", ".join(missing) + "."
            ),
        )

    model_key = "full" if given else "weather_only"
    artifacts = app.state.artifacts
    features = artifacts["metadata"]["models"][model_key]["features"]
    # The models were fitted on a DataFrame, so keep the column names; a plain
    # list would make scikit-learn warn about missing feature names.
    row = pd.DataFrame(
        [{name: float(getattr(payload, name)) for name in features}],
        columns=features,
    )
    return model_key, row


def _top_crops(model: Any, row: pd.DataFrame, metadata: dict[str, Any], count: int = 3):
    probabilities = model.predict_proba(row)[0]
    order = probabilities.argsort()[::-1][:count]
    crop_map = metadata["cropMap"]
    ranked = []
    for index in order:
        crop = str(model.classes_[index])
        ranked.append(
            CropPrediction(
                crop=crop,
                appCrop=crop_map[crop]["appCrop"],
                probability=round(float(probabilities[index]), 4),
            )
        )
    return ranked


def _confidence(probability: float, thresholds: dict[str, Any]) -> str:
    if probability >= thresholds["high"]:
        return "high"
    if probability >= thresholds["medium"]:
        return "medium"
    return "low"


def _factors(
    payload: PredictRequest, crop: str, metadata: dict[str, Any]
) -> tuple[list[Factor], list[str]]:
    """Compare each supplied value with that crop's 10th-90th percentile range."""
    crop_range = metadata["percentiles"][crop]
    factors: list[Factor] = []
    warnings: list[str] = []
    for name in INPUT_FIELDS:
        value = getattr(payload, name)
        if value is None:
            continue
        low = float(crop_range[name]["p10"])
        high = float(crop_range[name]["p90"])
        in_range = low <= value <= high
        factors.append(
            Factor(
                label=FIELD_LABELS[name],
                value=value,
                typicalRange=[low, high],
                inRange=in_range,
            )
        )
        if not in_range:
            warnings.append(
                f"{FIELD_LABELS[name]} {value:g} is outside the usual range for "
                f"{crop} ({low:g} to {high:g})."
            )
    return factors, warnings


def _notes(
    payload: PredictRequest,
    model_key: str,
    crop: str,
    metadata: dict[str, Any],
) -> list[str]:
    notes: list[str] = []
    if crop in metadata["syntheticCrops"]:
        notes.append(
            f"{crop.capitalize()} is trained only on synthetic rows, so its "
            "real-world performance is unknown."
        )
    if model_key == "weather_only":
        notes.append(
            "No soil values were sent, so the weather-only model was used; it is "
            "less accurate than the full model."
        )
    if not metadata["data"]["rainfallUnitVerified"]:
        notes.append(
            "Rainfall is treated as mm per month during the growing season; this "
            "unit is an assumption and has not been confirmed by the data source."
        )
    notes.append(
        "The probability is the model's predicted class probability for this "
        "crop, not a promise that the crop will succeed."
    )
    return notes


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------


@app.get("/health", summary="Liveness check")
def health(request: Request) -> dict[str, str]:
    metadata = request.app.state.artifacts["metadata"]
    return {"status": "ok", "modelVersion": metadata["modelVersion"]}


@app.get("/model-info", summary="What the model was trained on and how it scored")
def model_info(request: Request) -> dict[str, Any]:
    metadata = request.app.state.artifacts["metadata"]
    # The percentile tables are large and only needed inside /predict.
    return {key: value for key, value in metadata.items() if key != "percentiles"}


@app.post("/predict", response_model=PredictResponse, summary="Top-3 crops")
def predict(payload: PredictRequest, request: Request) -> PredictResponse:
    _check_ranges(payload)
    model_key, row = _choose_model(payload)

    artifacts = request.app.state.artifacts
    metadata: dict[str, Any] = artifacts["metadata"]
    model = artifacts["models"][model_key]
    model_meta = metadata["models"][model_key]

    ranked = _top_crops(model, row, metadata)
    recommended = ranked[0]
    factors, input_warnings = _factors(payload, recommended.crop, metadata)

    if payload.district:
        logger.info("prediction request from district %s", payload.district)

    return PredictResponse(
        recommended=recommended,
        alternatives=ranked[1:],
        confidence=_confidence(recommended.probability, model_meta["confidenceThresholds"]),
        modelUsed=model_key,
        factors=factors,
        engine=Engine(
            name=ALGORITHM_NAMES[model_meta["algorithm"]],
            version=metadata["modelVersion"],
            trainedOn={
                "kaggle": model_meta["trainedOn"]["kaggle"],
                "synthetic": model_meta["trainedOn"]["synthetic"],
            },
        ),
        notes=_notes(payload, model_key, recommended.crop, metadata),
        inputWarnings=input_warnings,
    )
