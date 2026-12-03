"""Phase 6 API tests: the five behaviours ML_PLAN.md asks for.

Runs the real FastAPI app in-process with ``TestClient``; no network port is
opened and no server has to be started.
"""

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

ML_DIR = Path(__file__).resolve().parents[1]

if not (ML_DIR / "models" / "metadata.json").exists():
    pytest.skip(
        "models/metadata.json is missing. Run scripts/04_save_model.py first.",
        allow_module_level=True,
    )

from service.main import app  # noqa: E402  (needs the skip check above first)

FULL_EXAMPLE = {
    "nitrogen": 90,
    "phosphorus": 42,
    "potassium": 43,
    "temperature": 20.9,
    "humidity": 82,
    "ph": 6.5,
    "rainfall": 202,
}

WHEAT_EXAMPLE = {
    "nitrogen": 80,
    "phosphorus": 60,
    "potassium": 40,
    "temperature": 18,
    "humidity": 55,
    "ph": 7.0,
    "rainfall": 100,
}

WEATHER_ONLY_EXAMPLE = {"temperature": 25, "humidity": 70, "rainfall": 120}


@pytest.fixture(scope="module")
def client():
    # The context manager runs startup, which loads metadata and both models.
    with TestClient(app) as test_client:
        yield test_client


def test_health_returns_200(client):
    response = client.get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["modelVersion"]


def test_valid_predict_has_the_documented_shape(client):
    response = client.post("/predict", json=FULL_EXAMPLE)
    assert response.status_code == 200
    body = response.json()

    assert set(body) == {
        "recommended",
        "alternatives",
        "confidence",
        "modelUsed",
        "factors",
        "engine",
        "notes",
        "inputWarnings",
    }

    assert body["modelUsed"] == "full"
    assert body["confidence"] in {"high", "medium", "low"}

    crops = [body["recommended"]] + body["alternatives"]
    assert len(crops) == 3
    assert len({item["crop"] for item in crops}) == 3
    probabilities = [item["probability"] for item in crops]
    assert probabilities == sorted(probabilities, reverse=True)
    assert all(0 <= value <= 1 for value in probabilities)
    for item in crops:
        assert set(item) == {"crop", "appCrop", "probability"}
        assert item["appCrop"]

    # Seven inputs were sent, so seven factors come back.
    assert len(body["factors"]) == 7
    for factor in body["factors"]:
        assert set(factor) == {"label", "value", "typicalRange", "inRange"}
        assert len(factor["typicalRange"]) == 2

    engine = body["engine"]
    assert engine["isTrainedModel"] is True
    assert engine["name"]
    assert engine["version"]
    assert set(engine["trainedOn"]) == {"kaggle", "synthetic"}

    assert isinstance(body["notes"], list) and body["notes"]
    assert isinstance(body["inputWarnings"], list)


@pytest.mark.parametrize("payload", [FULL_EXAMPLE, WHEAT_EXAMPLE])
def test_rice_and_wheat_examples_get_an_answer(client, payload):
    response = client.post("/predict", json=payload)
    assert response.status_code == 200
    body = response.json()
    expected = "rice" if payload is FULL_EXAMPLE else "wheat"
    names = [body["recommended"]] + body["alternatives"]
    assert expected in [item["crop"] for item in names]


def test_partial_soil_set_returns_422(client):
    payload = {"nitrogen": 90, "temperature": 21, "humidity": 82, "rainfall": 203}
    response = client.post("/predict", json=payload)
    assert response.status_code == 422
    assert "Missing:" in response.json()["detail"]
    assert "phosphorus" in response.json()["detail"]


def test_out_of_range_value_returns_422(client):
    payload = dict(FULL_EXAMPLE, ph=12)
    response = client.post("/predict", json=payload)
    assert response.status_code == 422
    assert "pH" in response.json()["detail"]
    assert "3" in response.json()["detail"] and "10" in response.json()["detail"]


def test_impossible_humidity_returns_422(client):
    payload = dict(WEATHER_ONLY_EXAMPLE, humidity=140)
    response = client.post("/predict", json=payload)
    assert response.status_code == 422
    assert "Humidity" in response.json()["detail"]


def test_request_without_soil_uses_weather_only(client):
    response = client.post("/predict", json=WEATHER_ONLY_EXAMPLE)
    assert response.status_code == 200
    body = response.json()
    assert body["modelUsed"] == "weather_only"
    assert len(body["factors"]) == 3
    assert body["engine"]["name"] == "RandomForest"
    assert any("weather-only" in note for note in body["notes"])


def test_missing_weather_value_returns_422(client):
    payload = {"temperature": 25, "humidity": 70}
    response = client.post("/predict", json=payload)
    assert response.status_code == 422


def test_model_info_reports_the_same_version_as_health(client):
    health = client.get("/health").json()
    info = client.get("/model-info").json()
    assert info["modelVersion"] == health["modelVersion"]
    assert "percentiles" not in info
    assert len(info["classes"]) == 15
