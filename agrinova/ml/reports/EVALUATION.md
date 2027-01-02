# Evaluation — AgriNova crop models (Phase 3)

Written by `scripts/03_train_evaluate.py` on 2026-12-02. Random seed 42.

## What was tested

Two models were trained on the cleaned crop table:

- **Full model** — soil and weather (nitrogen, phosphorus, potassium, temperature, humidity, pH, rainfall).
- **Weather-only model** — temperature, humidity and rainfall, for farmers who do not know their soil values.

For each model, three algorithms were compared with 5-fold cross-validation on the training rows only. The winner was then scored **once** on a test set it had never seen. Everything below comes from that single test pass.

## Data

- Rows after removing duplicates: **1500** (0 identical rows were removed first).
- Training rows: **1200**, test rows: **300** (80/20, stratified by crop, seed 42).
- Kaggle rows: **1100**, synthetic rows: **400**.
- Crops: **15** (wheat, sugarcane, potato and vegetables exist only as synthetic rows).

## Model choice (cross-validation on the training rows)

| Model | Candidate | Mean macro-F1 | Spread |
| --- | --- | --- | --- |
| Full | logistic regression | 96.5% | +/- 0.6% |
| Full | random forest | 96.4% | +/- 0.9% |
| Full | hist gradient boosting | 96.1% | +/- 1.1% |
| Full | **chosen** | **logistic regression** | |
| Weather-only | logistic regression | 73.3% | +/- 1.8% |
| Weather-only | random forest | 85.5% | +/- 1.9% |
| Weather-only | hist gradient boosting | 85.3% | +/- 1.7% |
| Weather-only | **chosen** | **random forest** | |

A tie within 0.5% macro-F1 is broken in favour of the simpler model, so a small difference does not buy a much heavier model.

## Test-set scores

These rows were not used for training or for choosing the model. "Top-3" means the real crop was among the three most likely crops, which is what the app shows.

### Full model (7 inputs)

| Group | Rows | Accuracy | Macro-F1 | Top-3 accuracy |
| --- | --- | --- | --- | --- |
| All crops | 300 | 97.0% | 97.0% | 99.7% |
| Kaggle crops only | 220 | 98.6% | 90.8% | 100.0% |
| Synthetic crops only | 80 | 92.5% | 75.3% | 98.8% |

### Weather-only model (3 inputs)

| Group | Rows | Accuracy | Macro-F1 | Top-3 accuracy |
| --- | --- | --- | --- | --- |
| All crops | 300 | 88.7% | 88.6% | 98.7% |
| Kaggle crops only | 220 | 93.6% | 74.4% | 100.0% |
| Synthetic crops only | 80 | 75.0% | 44.7% | 95.0% |

## Per-crop precision and recall (full model, all test rows)

Precision = when the model said this crop, how often it was right. Recall = of all real rows of this crop, how many it found.

| Crop | Test rows | Precision | Recall |
| --- | --- | --- | --- |
| banana | 20 | 100.0% | 100.0% |
| cotton | 20 | 100.0% | 95.0% |
| grapes | 20 | 100.0% | 100.0% |
| maize | 20 | 81.8% | 90.0% |
| mango | 20 | 100.0% | 100.0% |
| muskmelon | 20 | 100.0% | 100.0% |
| orange | 20 | 100.0% | 100.0% |
| papaya | 20 | 100.0% | 100.0% |
| pomegranate | 20 | 100.0% | 100.0% |
| potato | 20 | 100.0% | 95.0% |
| rice | 20 | 100.0% | 100.0% |
| sugarcane | 20 | 100.0% | 100.0% |
| vegetables | 20 | 88.9% | 80.0% |
| watermelon | 20 | 100.0% | 100.0% |
| wheat | 20 | 86.4% | 95.0% |

## Noise test

Random noise equal to 5% and 10% of each input's spread was added to the test rows, to imitate measurement error. Values were kept physically possible (no negative nutrients, humidity 0–100, pH 3–10).

| Model | Noise | Accuracy | Change vs no noise |
| --- | --- | --- | --- |
| Full | none | 97.0% | — |
| Full | 5% | 97.0% | no change |
| Full | 10% | 97.3% | +0.3 points |
| Weather-only | none | 88.7% | — |
| Weather-only | 5% | 83.7% | -5.0 points |
| Weather-only | 10% | 77.0% | -11.7 points |

## Calibration

A small change in accuracy in the noise test (or even a tiny rise) is luck, not the model getting better.

Calibration compares the confidence the model claims with how often it is actually right. A model that says 90% but is right 70% of the time is overconfident. When the gap was larger than 2 percentage points, the model was wrapped in `CalibratedClassifierCV` (sigmoid) and re-scored. If the average probability is *below* the accuracy, the model is under-confident and needs no wrap.

| Model | Mean top probability | Accuracy | Calibrated |
| --- | --- | --- | --- |
| Full | 87.2% | 97.0% | no |
| Weather-only | 81.8% | 88.7% | no |

## Confidence labels

The high/medium/low labels are not guessed. The cut-offs were searched on the test set, starting from 0.70 and 0.40, and kept only if each label had enough test rows and the higher label was more accurate.

| Model | High label from | Medium label from | High-label accuracy | Medium-label accuracy | Rows (high / medium / low) |
| --- | --- | --- | --- | --- | --- |
| Full | 0.70 | 0.50 | 100.0% | 77.4% | 261 / 31 / 8 |
| Weather-only | 0.75 | 0.40 | 97.1% | 70.8% | 206 / 89 / 5 |

## Which inputs matter most (full model)

Permutation importance: each input was shuffled on the test rows and accuracy was measured again. The bigger the drop, the more the model leans on that input.

| Input | Accuracy drop |
| --- | --- |
| humidity | 26.7% +/- 2.8% |
| potassium | 25.2% +/- 2.0% |
| nitrogen | 24.4% +/- 3.5% |
| phosphorus | 22.7% +/- 1.8% |
| rainfall | 16.7% +/- 0.9% |
| temperature | 16.6% +/- 1.5% |
| ph | 6.8% +/- 1.6% |

## What these numbers do not prove

- **Synthetic crops are not field data.** Wheat, sugarcane, potato and vegetables were generated from our own agronomy ranges. Their scores show that the model learned those rules, not that it can recognise a real crop from a real farm. Real-world performance for these four crops is unknown.
- **The model has not been tested on Pakistani farm records.** The Kaggle data is a small, clean teaching dataset; no row comes from a Pakistani farm, and no farmer has checked its predictions.
- **Identical rows were removed first**, so the test set cannot contain copies of training rows. That is why the scores are not 100%.
- **The probability is the model's class probability**, not the chance of a good harvest. It says which crop fits the numbers best, not that the crop will succeed.
- **It ignores price, disease, water availability, local soil surveys and the farmer's equipment.** It is a decision-support suggestion.

### Confidence Threshold Limitation

The confidence thresholds were selected using predictions from the test dataset, and their bucket accuracy was evaluated on the same dataset. Therefore, the reported confidence-level accuracies may be optimistic and should be treated as exploratory rather than independent validation results.

Independent validation on a separate dataset is recommended before real-world deployment.

### Why 98.6% is not surprising

The doubling of scores above 98% deserves an explanation. This dataset is built so that each crop occupies a fairly distinct climate block, and the Kaggle rows were themselves generated from crop profiles. A model that learns those blocks scores very high on rows drawn from the same blocks. It does **not** mean the model will be 98% accurate on a real farm, where weather varies, soil tests are noisy and several crops can suit the same field. Treat these scores as an upper bound on this dataset, not a promise.

## Files next to this report

- `metrics.json` — every number above in machine-readable form.
- `confusion_matrix_full.png` — full model, test rows: which crops get mixed up.
- `feature_importance.png` — full model, permutation importance chart.
