# AgriNova ML — setup, rebuild and run

Everything here lives in `ml/` and runs on its own. It does not change anything in
the website (`src/`, `public/`, `package.json`).

On a new computer you need three things: **the code**, **the Kaggle data file**
and **Python**. Then four scripts rebuild the data, the scores and the models.
You can re-run any step at any time: every script overwrites its own output and
uses seed 42, so the numbers come out the same.

## What you need

1. **Python 3.12 or newer** from python.org (the bundled models were built with 3.14.7). On Windows, tick *"Add python.exe to PATH"*
   during the install — without it `python` is not found in the terminal.
2. **The Kaggle data file.** Download *"Crop Recommendation Dataset"* from Kaggle
   (free account), file name `Crop_recommendation.csv`, and save it exactly here:

   ```
   ml/data/raw/Crop_recommendation.csv
   ```

   The right file has **2200 rows, 22 crops** and these columns:
   `N, P, K, temperature, humidity, ph, rainfall, label`.
   Do not open it in Excel and save it again — that can change the columns.
   If the file sits somewhere else, pass its path to the first script:
   `python scripts/01_prepare_real.py "C:\Users\You\Downloads\Crop_recommendation.csv"`.

The data, the scores and the models are **not** in git (see the last section), so
on a fresh clone steps 1–3 below are required before the API can start.

## 1. Create the environment

```powershell
cd ml
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -c "import sklearn, pandas; print('ok')"
```

On macOS or Linux use `source .venv/bin/activate` instead of the `.venv\Scripts`
line. The last command must print `ok`; that means the pinned libraries are
installed and working.

If PowerShell refuses the activation script, run this once in the same window
and activate again:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
```

## 2. Rebuild data and models (in this order)

Run all of them from `ml/` with the environment activated:

| Step | Command | What it does | Output |
| --- | --- | --- | --- |
| 1 | `python scripts/01_prepare_real.py` | Reads the Kaggle CSV, checks columns, keeps the 11 Kaggle crops the app has a category for (1100 rows) | `data/processed/real_clean.csv` |
| 2 | `python scripts/02_make_synthetic.py` | Adds 100 synthetic rows each for potato, sugarcane, vegetables and wheat, and labels every row with `source` | `data/processed/synthetic.csv`, `data/processed/train_all.csv` (1500 rows) |
| 3 | `python scripts/03_train_evaluate.py` | Splits 1200 train / 300 test (stratified, seed 42), compares three algorithms, evaluates the two models | `reports/metrics.json`, `reports/EVALUATION.md`, the plots |
| 4 | `python scripts/04_save_model.py` | Refits both models on all 1500 rows with the algorithm Phase 3 picked, writes the metadata and the model card | `models/crop_model_full.joblib`, `models/crop_model_weather.joblib`, `models/metadata.json`, `models/MODEL_CARD.md` |

Together these take a few seconds to about a minute. After step 4 the `models/`
folder must contain both `.joblib` files and `metadata.json` — if they are missing,
the API will not start.

## 3. Run the API

```powershell
python -m uvicorn service.main:app --host 127.0.0.1 --port 8000
```

Then open <http://127.0.0.1:8000/docs> to try it, or send a request:

```bash
curl -X POST http://127.0.0.1:8000/predict \
  -H "Content-Type: application/json" \
  -d '{"nitrogen":90,"phosphorus":42,"potassium":43,"temperature":20.9,"humidity":82,"ph":6.5,"rainfall":202}'
```

- `GET /health` — is the service up.
- `GET /model-info` — what the model was trained on and how it scored.
- `POST /predict` — top 3 crops with a probability and a confidence word.

The four soil values are all-or-none. Leave all four out and the service answers
from the weather-only model; send only some of them and it returns 422 with a
message saying what is missing. Values outside the allowed ranges are also
refused with 422 rather than being passed to the model.

Stop the server with `Ctrl+C`.

## 4. If something goes wrong

- **`Raw file not found: .../data/raw/Crop_recommendation.csv`** — the Kaggle file
  is missing or in the wrong place. Put it at the path above, or pass its full
  path to `scripts/01_prepare_real.py`.
- **`REPORT: missing expected columns`** — the CSV is not the expected dataset, or
  its column names were changed. Download the file again.
- **`Activate.ps1 cannot be loaded`** — see the execution-policy command in step 1.
- **`uvicorn: command not found`** — use `python -m uvicorn ...` as shown in step 3.
- **The API starts but stops on model files** — step 2 (scripts 01–04) has not been
  run yet in this folder, or step 4 failed. Read its output.

## 5. Run the tests

From `ml/` with the environment active (no server needs to be running):

```powershell
python -m pytest
```

24 tests cover three things. **The data:** no missing values, every row labelled
`kaggle` or `synthetic`, 100 rows per crop, and the four synthetic crops are
exactly the ones in `config/crop_map.json`. **The models:** both load, the
probabilities add up to 1, and the rice and wheat examples land in the top three.
**The API:** `/health`, the `/predict` response shape, the 422 answers for half a
soil set or an impossible value, and the weather-only answer when no soil values
are sent. If `data/` or `models/` is empty the tests are skipped with a message
instead of failing, because step 2 has not been run yet.

## 6. What stays out of git

`ml/.gitignore` keeps `data/raw/`, `data/processed/`, `reports/`, `models/*` and
`.venv/` out of the repository: the raw data belongs to Kaggle, and everything
else is rebuilt by the four scripts. Only the empty folder placeholders
(`.gitkeep`), the config, the scripts, the service and `models/MODEL_CARD.md`
are committed. So a new computer always starts with the code and needs the Kaggle
file plus step 2 to produce the rest.

Honest reminder about the data: the 1100 Kaggle rows used for the current model
came from a mirror copy of the same dataset, because the downloaded CSV in the
project was empty. When the real Kaggle file is in place, re-run steps 1–4 and
compare `reports/metrics.json` with the committed numbers.
