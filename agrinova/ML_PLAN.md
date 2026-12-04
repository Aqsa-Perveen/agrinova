# AgriNova — AI Crop Recommendation (ML Plan for Freebuff)

Nov 30, 2026 · @rose

Khulasa aur freebuff ko dene wala prompt.

Yeh document freebuff ko dene ke liye hai: AgriNova ki crop recommendation ko rule-based se asli ML model banana (Python, scikit-learn), jo FastAPI service ke zariye chalega. Kaam 7 phases (0 se 6) mein hai, aur freebuff har phase ke baad ruk kar tumhein result dikhayega.

Frontend aur Stage 2 backend is task mein nahi chhuye jayenge.

**Tumhare 2 kaam:**

1. Kaggle se dataset khud download karna (free account chahiye) aur `ml/data/raw/` mein rakhna.
2. Har phase ka output check karna, aur kuch samajh na aaye to mujhe dikhana.

Is document ko Markdown mein export karke project folder mein `ML_PLAN.md` naam se rakho, phir freebuff mein yeh prompt paste karo:

```
Read ML_PLAN.md fully. Then do Phase 0 only.

When the phase is finished, stop. Show me what you created, give me the exact
commands to run, explain each command in one simple sentence, and wait for me
to say "next" before you start the next phase.

Do not change anything outside the new ml/ folder.
```

---

## Rules for freebuff (read first)

AgriNova is a farm-to-market platform for Pakistani farmers with a finished frontend demo (vanilla JS, Vite, Tailwind 4). Its crop advisor is currently a rule-based engine in `src/services/recommendationService.js`. This task builds a real machine-learning replacement as a separate Python project.

- **Scope:** work only inside a new `ml/` folder at the project root. Do not edit `src/`, `public/`, `package.json` or any frontend file. Do not build the Express/MySQL backend; that is Stage 2.
- **Machine:** Windows 11, PowerShell, 8 GB RAM, no GPU, no Docker. Python 3.12.
- **Beginner owner:** simple code, short comments, small functions, no clever tricks. Before running any terminal command, explain it in one plain sentence.
- **One phase at a time:** finish a phase, show the result, stop, and wait for "next".
- **Honesty:** never claim an accuracy that was not measured. Report real-data crops and synthetic-data crops separately. If a score is above 98%, say so and explain why it is probably inflated.
- **No silent invention:** every row carries `source = kaggle` or `synthetic`.
- **Reproducible:** random seed 42, pinned library versions in `requirements.txt`, every script safe to re-run.
- **No secrets:** no API keys are needed in this task.
- **When something fails:** show the error and the fix you tried. Do not skip the step.

---

## Phase 0: Setup and folder structure

**Goal:** an empty but working Python project in `ml/` where `python -c "import sklearn, pandas; print('ok')"` prints `ok`.

Create this structure:

```
ml/
  README.md                 how to re-run everything, max 15 lines
  requirements.txt          pinned versions
  config/
    crop_map.json           fine-grained crop -> app crop (Phase 1)
    agronomy_ranges.csv     ranges for synthetic crops (Phase 2)
  data/
    raw/                    Kaggle CSV goes here (owner downloads it)
    processed/
  scripts/
    01_prepare_real.py
    02_make_synthetic.py
    03_train_evaluate.py
    04_save_model.py
  models/                   saved model files and model card
  reports/                  metrics, charts, EVALUATION.md
  service/
    main.py                 FastAPI app (Phase 5)
  tests/
```

`requirements.txt` must contain: pandas, numpy, scikit-learn, joblib, matplotlib, fastapi, uvicorn, pydantic, pytest, httpx. Use the current stable version of each and pin it with `==`. Do not add xgboost; scikit-learn's own models are enough.

**Commands the owner will run (PowerShell, from the project root):**

1. `cd ml` — go into the new folder.
2. `python -m venv .venv` — make a private Python environment so packages do not mix with other projects.
3. `.venv\Scripts\Activate.ps1` — switch it on. If Windows blocks this, run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once and try again.
4. `pip install -r requirements.txt` — install the libraries.

**Checkpoint:** the import check above prints `ok`. Stop and report.

---

## Phase 1: Real data (Kaggle) and crop mapping

**Goal:** a clean real-data file whose column names match the AgriNova form, plus a crop map from model crops to app crops.

**Owner step:** download the Kaggle "Crop Recommendation Dataset" (free account needed) and save it as `ml/data/raw/Crop_recommendation.csv`. As far as we know it has the columns `N, P, K, temperature, humidity, ph, rainfall, label` and 2,200 rows (22 crops x 100). The script must verify this and report any difference instead of assuming.

`scripts/01_prepare_real.py` must:

1. Load the CSV and print shape, dtypes, missing values, duplicate rows and per-crop row counts.
2. Rename columns to the app's names: `nitrogen`, `phosphorus`, `potassium`, `temperature`, `humidity`, `ph`, `rainfall`, and `label` to `crop`.
3. Keep only the crops in the table below, add `source = kaggle`, and save `data/processed/real_clean.csv`.
4. Print min, median and max of every feature per crop. Pay special attention to rainfall: it looks like average monthly millimetres (roughly 20 to 300), not a seasonal total. Phase 2 depends on this.

`config/crop_map.json` maps the model's crop to the crop name the app already uses:

| Model crop | App crop | Data source |
| --- | --- | --- |
| rice | Rice | kaggle |
| maize | Maize | kaggle |
| cotton | Cotton | kaggle |
| orange | Citrus | kaggle |
| mango, banana, pomegranate, papaya, grapes, watermelon, muskmelon | Fruits | kaggle |
| wheat | Wheat | synthetic (Phase 2) |
| sugarcane | Sugarcane | synthetic (Phase 2) |
| potato | Potato | synthetic (Phase 2) |
| vegetables | Vegetables | synthetic (Phase 2) |

The model predicts the specific crop (for example `mango`); the API also returns the app crop (`Fruits`). Kaggle crops that are not in the table (coconut, coffee, jute, apple, kidney beans, pigeon peas, moth beans, black gram, chickpea, lentil, mung bean) are left out for now, because the app has no matching crop yet. Pulses can be added later together with an app change.

**Checkpoint:** show the per-crop row counts and the rainfall min/median/max table. Stop and report.

---

## Phase 2: Synthetic data for wheat, sugarcane, potato, vegetables

Kaggle has no wheat, sugarcane, potato or vegetables, so we generate 100 rows per crop (same as each Kaggle crop) from agronomy ranges. These rows are always labelled `source = synthetic`, and the model card and API must say so.

**Rainfall unit fix (important):** the Kaggle data uses average monthly rainfall in the growing season (mm/month), while AgriNova's current advisor uses seasonal totals (250 to 2000 mm). The model uses mm per month. The ranges below are already converted: seasonal total divided by growing months. The frontend label must change to "average monthly rainfall (mm)" when the model is connected.

Put the table in `config/agronomy_ranges.csv` so the owner can correct numbers without touching code:

| Crop | pH | Temp (°C) | Rain (mm/month) | Humidity (%) | N, P, K centre (kg/ha) |
| --- | --- | --- | --- | --- | --- |
| wheat | 6.0 to 8.0 | 12 to 25 | 50 to 150 | 40 to 70 | 80, 60, 40 |
| sugarcane | 6.0 to 8.0 | 25 to 38 | 70 to 150 | 60 to 85 | 110, 50, 60 |
| potato | 5.0 to 6.5 | 10 to 22 | 75 to 175 | 60 to 80 | 80, 60, 80 |
| vegetables | 6.0 to 7.5 | 15 to 30 | 60 to 160 | 50 to 80 | 70, 45, 50 |

**Source of the numbers:** pH, temperature and N, P, K come from the knowledge table already in `recommendationService.js`; rainfall is that table's seasonal range divided by an assumed 5 months (wheat), 10 (sugarcane), 4 (potato) and 5 (vegetables); humidity is an assumption. Treat all of it as placeholders to be checked against a Pakistani agronomy source (PARC, Punjab Agriculture Department, university notes).

`scripts/02_make_synthetic.py` must:

1. Read `agronomy_ranges.csv`, so no numbers are hard-coded.
2. For pH, temperature, rainfall and humidity, draw 100 values per crop from a normal distribution centred in the range with standard deviation = width / 4, clipped to the range widened by 10% on each side, so crops overlap a little instead of forming perfect boxes.
3. For N, P, K, draw around the centre with standard deviation 15 (nitrogen) and 12 (phosphorus, potassium), never below 0.
4. Compare each synthetic crop's temperature and rainfall with the Kaggle crops and print any crop that sits in a region no real crop occupies.
5. Save `data/processed/synthetic.csv` and the merged `data/processed/train_all.csv` (real + synthetic, seed 42, column `source` kept).

**Checkpoint:** show the merged class counts (real vs synthetic) and the overlap warnings. Stop and report.

---

## Phase 3: Training and honest evaluation

**Goal:** pick the best model with fair tests and report numbers a teacher cannot poke holes in.

`scripts/03_train_evaluate.py` trains two models on `train_all.csv`:

- **Full model:** nitrogen, phosphorus, potassium, temperature, humidity, ph, rainfall.
- **Weather-only model:** temperature, humidity, rainfall. It serves farmers who do not know their soil values.

**Steps:**

1. Remove duplicate rows first, so the test set cannot contain copies of training rows.
2. Stratified split 80% train / 20% test, seed 42.
3. Compare three candidates with 5-fold stratified cross-validation on the training part: Logistic Regression (with StandardScaler, the baseline), Random Forest (300 trees) and HistGradientBoosting. Choose by macro-F1; if two are within 0.5%, take the simpler one.
4. On the untouched test set report accuracy, macro-F1 and top-3 accuracy (the app shows three crops, so this is the most relevant number), plus per-crop precision and recall.
5. Report everything three ways: all crops, Kaggle crops only, synthetic crops only. Scores on synthetic crops are inflated because we wrote the rules ourselves, and the report must say so.
6. **Robustness:** add random noise of 5% and 10% of each feature's standard deviation to the test inputs and report how much accuracy drops.
7. **Calibration:** compare the average top probability with real accuracy. If the model is overconfident, wrap it in `CalibratedClassifierCV`. Then set the confidence labels (high / medium / low) from the test set instead of guessing thresholds; start from 0.70 and 0.40.
8. **Explainability:** permutation importance on the test set for the full model.

**Outputs in `reports/`:** `metrics.json`, `confusion_matrix_full.png`, `feature_importance.png`, and `EVALUATION.md` written in plain words for a student (what was tested, the numbers, what they do not prove).

**Checkpoint:** show `EVALUATION.md`. If any score is above 98%, state why that is expected on this dataset and what it does not mean for real farms. Stop and report.

---

## Phase 4: Save the model and write the model card

**Goal:** files the API can load, and an honest one-page description of what the model is.

`scripts/04_save_model.py` refits the chosen algorithm on 100% of the data (the test numbers from Phase 3 stay as the reported scores, and the model card says the final model was refit) and writes to `models/`:

- `crop_model_full.joblib` and `crop_model_weather.joblib`
- `metadata.json`: `modelVersion` ("1.0.0"), training date, algorithm, feature list and order, class list, crop map, row counts split into kaggle and synthetic, headline metrics, confidence thresholds, library versions, and for each crop the 10th to 90th percentile range of every feature (the API uses these for its explanations and warnings)
- `MODEL_CARD.md` with these sections: purpose, data (real vs synthetic, with counts), crops covered, metrics, limitations, intended use, retraining plan

The limitations section must say, in plain words:

- Synthetic data was used for wheat, sugarcane, potato and vegetables, so results for these crops reflect our assumptions, not field trials.
- The model has not been tested on real Pakistani farm records.
- It ignores market price, disease, water rights, local soil surveys and the farmer's equipment.
- The output is a decision-support suggestion, not a guarantee.

**Checkpoint:** show `metadata.json` (without the long percentile tables) and `MODEL_CARD.md`. Stop and report.

---

## Phase 5: FastAPI prediction service

**Goal:** a small local web service, `ml/service/main.py`, that loads the saved models once at startup and answers prediction requests in under 200 ms. Run it from `ml/` with `uvicorn service.main:app --host 127.0.0.1 --port 8000`. It listens on localhost only and has no CORS, because later only our own Express backend will call it.

### Endpoints

| Method and path | Purpose |
| --- | --- |
| `GET /health` | `{status, modelVersion}` |
| `GET /model-info` | contents of `metadata.json` without the percentile tables |
| `POST /predict` | top-3 crops for one set of inputs |

**Request** (camelCase, same names as the AgriNova form; rainfall is mm per month):

```json
{
  "nitrogen": 90, "phosphorus": 42, "potassium": 43,
  "ph": 6.5, "temperature": 24, "humidity": 80, "rainfall": 120,
  "district": "Faisalabad"
}
```

`district` is optional and only logged. The four soil fields (nitrogen, phosphorus, potassium, ph) are either all present, which uses the full model, or all absent, which uses the weather-only model. A partial set returns HTTP 422 with a clear message. Hard limits (422 if outside): ph 3 to 10, temperature -5 to 50, humidity 0 to 100, rainfall 0 to 600, N, P, K 0 to 300. Values outside the 10th to 90th percentile seen in training only add a warning, not an error.

**Response:**

```json
{
  "recommended": {"crop": "wheat", "appCrop": "Wheat", "probability": 0.83},
  "alternatives": [
    {"crop": "mango", "appCrop": "Fruits", "probability": 0.07},
    {"crop": "potato", "appCrop": "Potato", "probability": 0.05}
  ],
  "confidence": "high",
  "modelUsed": "full",
  "factors": [
    {"label": "Temperature", "value": 24, "typicalRange": [12, 25], "inRange": true}
  ],
  "engine": {
    "isTrainedModel": true, "name": "RandomForest", "version": "1.0.0",
    "trainedOn": {"kaggle": 1100, "synthetic": 400}
  },
  "notes": ["Wheat predictions rely on synthetic training data."],
  "inputWarnings": []
}
```

The `factors` list uses each crop's 10th to 90th percentile ranges from `metadata.json`, so the frontend can keep showing a "your value vs ideal range" breakdown like the current advisor does. The `notes` list must always mention synthetic data when the recommended crop is wheat, sugarcane, potato or vegetables. Pydantic models define the request and response, so `/docs` (automatic Swagger page) shows the contract.

---

## Phase 6: Tests and acceptance checklist

**Goal:** prove the pipeline and the API work, then hand over a README the owner can follow. Run with `pytest` from `ml/`.

**Data tests:** `train_all.csv` has no missing values; every row has `source` equal to `kaggle` or `synthetic`; every crop has at least 90 rows; all columns use the app's names.

**Model tests:**

- Both models load, and probabilities in `predict_proba` sum to 1.
- A typical Kaggle rice example (nitrogen 90, phosphorus 42, potassium 43, 21 °C, 82% humidity, pH 6.5, 203 mm/month) returns rice in the top 3.
- A typical wheat example (80, 60, 40, 18 °C, 55% humidity, pH 7.0, 100 mm/month) returns wheat in the top 3.

**API tests** (FastAPI `TestClient`): `/health` returns 200; a valid `/predict` matches the response shape; a partial soil set returns 422; an out-of-range value returns 422; a request without soil fields uses `weather_only`.

**Acceptance checklist** (freebuff ticks these only after it has run the proof):

- [x] All scripts run in order from a fresh clone using only the commands in `ml/README.md`.
- [x] `EVALUATION.md` reports accuracy, macro-F1 and top-3 accuracy, split into all, Kaggle and synthetic crops.
- [x] `MODEL_CARD.md` exists and states the limitations above.
- [x] `pytest` passes.
- [x] `POST /predict` returns a valid answer for the rice and wheat examples.
- [x] No file outside `ml/` was changed (compare the project folder before and after).
- [ ] `ml/README.md` explains in 15 lines how to set up, train and start the service.

**How each tick was proven (Phase 6, December 2026).** The owner ran scripts 01–04
from a fresh clone using only the `ml/README.md` commands, which also built the
`data/` and `models/` files the tests read. `python -m pytest` from `ml/` then gave
**24 passed** on the owner's Windows machine (Python 3.14.7) and on the agent's
Linux machine. The rice and wheat examples were checked through FastAPI's
`TestClient`, which runs the real app in-process rather than on a live port.
`EVALUATION.md` and `MODEL_CARD.md` were read and contain the required sections.
The last item stays unticked on purpose: the quick start is longer than 15 lines
because it includes the Windows steps and troubleshooting. Item 6 covers the
Phase 6 code change; this checklist note is the only later edit outside `ml/`.

---

## Later, not part of this task

These need the owner's separate approval, and freebuff must not start them:

- **Connect to the backend (Stage 2):** Express calls `http://127.0.0.1:8000/predict` and stores each result in the `recommendations` table.
- **Frontend changes:** relabel rainfall as "average monthly rainfall (mm)", add "I don't know" for the soil fields, replace the "rule-based demo" label with model name, version and confidence, and show `appCrop` with the specific crop.
- **Auto weather:** fill temperature, humidity and rainfall from a free weather API (Open-Meteo) by district.
- **Explanation layer:** a Claude-written Urdu/English explanation based only on the model's output.
- **Real data:** a feedback table where farmers report what they grew and how it went, and retraining that gradually replaces synthetic rows with real ones.
- **More crops:** chickpea, lentil and mung bean once the app gets a Pulses category.
- **Deployment:** run the Python service next to the Express backend on a hosting server.

---

## Additional requirements

1. Before treating Kaggle rainfall as mm/month, verify its unit from the dataset documentation or original source. If the unit cannot be verified, clearly report this limitation and do not silently assume it is monthly.
2. Do not describe model probability as the probability of crop success. Explain that it is the model's predicted class probability, not a guarantee of farming success.
3. Clearly distinguish synthetic-data evaluation from real-data evaluation. For crops that have only synthetic training and test data, state that their real-world performance is unknown. Do not claim the model is validated for Pakistani farms.
