# AgriNova ML — setup and re-run (Phase 0)

1. `cd ml` — enter the Python project.
2. `python -m venv .venv` — create a private environment.
3. `.venv\Scripts\Activate.ps1` — activate it (Windows PowerShell).
4. `pip install -r requirements.txt` — install pinned libraries.
5. `python -c "import sklearn, pandas; print('ok')"` — check it works; prints `ok`.

Training and service steps are added in later phases:

- Phase 1-2: put `data/raw/Crop_recommendation.csv`, run `python scripts/01_prepare_real.py`, `python scripts/02_make_synthetic.py`.
- Phase 3-4: `python scripts/03_train_evaluate.py`, `python scripts/04_save_model.py`.
- Phase 5: `uvicorn service.main:app --host 127.0.0.1 --port 8000`.
- Phase 6: `pytest`.

Everything is safe to re-run: fixed seed 42, scripts overwrite their own outputs.
