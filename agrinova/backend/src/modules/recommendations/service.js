// Crop advisor ka service.
//
// Dono raaste ek hi jawab ki shakal dete hain, taake frontend ko farq na pade:
// 1. ML service zinda ho to trained model ka jawab (`engine = ml`).
// 2. Woh band, timeout ya 5xx de to rule engine (`engine = rules`).
// Ghalat input (ML ka 4xx) fallback nahi karta: user ko 400 milta hai.

import { prisma } from '../../db/prisma.js';
import { logger } from '../../lib/logger.js';
import { badRequest } from '../../lib/errors.js';
import * as ml from '../../integrations/mlClient.js';
import { scoreCrops } from './ruleEngine.js';

const num = (value) => Number(value ?? 0);
const round = (value) => Math.round(value * 100) / 100;

const RULES_ENGINE = {
  isTrainedModel: false,
  label: 'Rule-based estimate',
  version: 'rules-1',
  note:
    'This compares your inputs with published reference ranges. It is not a trained machine-learning model and gives no accuracy guarantee.',
};

const ALGORITHM_LABELS = {
  logistic_regression: 'LogisticRegression',
  random_forest: 'RandomForest',
};

const RULE_CROPS = [
  'Wheat',
  'Rice',
  'Maize',
  'Cotton',
  'Sugarcane',
  'Potato',
  'Vegetables',
  'Citrus',
];

const confidenceFor = (score) => (score >= 70 ? 'high' : score >= 45 ? 'medium' : 'low');

// ML ka jawab app ki purani shakal mein: crop = app ka category (Wheat, Fruits),
// specificCrop = model ka apna naam (wheat, mango).
function fromMl(raw) {
  const factors = (raw.factors ?? []).map((item) => ({
    label: item.label,
    value: item.value,
    typicalRange: item.typicalRange,
    inRange: item.inRange,
    detail: `Your ${String(item.value)} vs typical ${item.typicalRange?.[0]}–${item.typicalRange?.[1]}`,
  }));

  const prediction = (item, withFactors = false) => ({
    crop: item.appCrop,
    specificCrop: item.crop,
    score: Math.round(item.probability * 100),
    probability: item.probability,
    ...(withFactors ? { factors } : {}),
  });

  return {
    recommended: prediction(raw.recommended, true),
    alternatives: (raw.alternatives ?? []).map((item) => prediction(item)),
    confidence: raw.confidence ?? 'low',
    modelUsed: raw.modelUsed ?? 'full',
    engine: {
      isTrainedModel: true,
      label: raw.engine?.name ?? 'Trained model',
      version: raw.engine?.version ?? 'unknown',
      trainedOn: raw.engine?.trainedOn,
      note:
        'The probability is the trained model\'s class probability for this crop, not a promise that the crop will succeed.',
    },
    notes: raw.notes ?? [],
    inputWarnings: raw.inputWarnings ?? [],
  };
}

function fromRules(input) {
  const scored = scoreCrops(input);
  const [best, ...rest] = scored;

  const alternatives = rest.slice(0, 3).map((item) => ({
    crop: item.crop,
    specificCrop: item.crop.toLowerCase(),
    score: item.score,
    probability: item.score / 100,
  }));

  const notes = [
    'The AI model is unavailable, so this is a rule-based estimate from published ranges.',
    'Rainfall is treated as mm per month and multiplied by the crop\'s growing months.',
  ];
  if (input.ph === undefined) {
    notes.push('No soil values were given, so the soil factors were scored neutrally.');
  }

  return {
    recommended: {
      crop: best.crop,
      specificCrop: best.crop.toLowerCase(),
      score: best.score,
      probability: best.score / 100,
      factors: best.factors,
    },
    alternatives,
    confidence: confidenceFor(best.score),
    modelUsed: 'rule-engine',
    engine: RULES_ENGINE,
    notes,
    inputWarnings: [],
  };
}

async function save(farmer, input, result) {
  const row = await prisma.recommendation.create({
    data: {
      farmerId: farmer.id,
      input,
      // recommendedCrop = model ka specific naam; appCrop = frontend category.
      recommendedCrop: result.recommended.specificCrop ?? result.recommended.crop,
      appCrop: result.recommended.crop,
      probability: result.recommended.probability ?? null,
      alternatives: result.alternatives,
      confidence: result.confidence,
      modelUsed: result.modelUsed,
      engine: result.engine.isTrainedModel ? 'ml' : 'rules',
      modelVersion: result.engine.version,
    },
  });

  return { id: row.id, ...result, input, createdAt: row.createdAt.toISOString() };
}

export async function recommend(farmer, input) {
  // ML ko sirf woh fields jatin hain jo model jaanta hai.
  const mlInput = {
    temperature: input.temperature,
    humidity: input.humidity,
    rainfall: input.rainfall,
  };
  for (const key of ['nitrogen', 'phosphorus', 'potassium', 'ph']) {
    if (input[key] !== undefined) mlInput[key] = input[key];
  }
  if (input.district) mlInput.district = input.district;

  try {
    const raw = await ml.predict(mlInput);
    return await save(farmer, input, fromMl(raw));
  } catch (error) {
    if (!ml.isUnavailable(error)) {
      // Model ne values mana kar di — fallback se chhupana galat hoga.
      logger.warn({ err: error, status: error.status }, 'ML rejected a recommendation input');
      throw badRequest(
        error.detail || 'The advisor could not use these values. Please check them and try again.',
      );
    }

    logger.warn({ err: error }, 'ML service unavailable, using the rule engine');
    return save(farmer, input, fromRules(input));
  }
}

// GET /recommendations/model-info — "About this advisor" panel.
// ML band ho to bhi 200: panel batata hai ke abhi rules chal rahe hain.
export async function modelInfo() {
  try {
    const info = await ml.modelInfo();
    const full = info.models?.full;

    return {
      available: true,
      source: 'ml',
      modelVersion: info.modelVersion,
      trainedAt: info.trainedAt,
      engine: {
        isTrainedModel: true,
        label: ALGORITHM_LABELS[full?.algorithm] ?? 'Trained model',
        version: info.modelVersion,
      },
      classes: info.classes ?? [],
      cropMap: info.cropMap ?? {},
      syntheticCrops: info.syntheticCrops ?? [],
      data: info.data ?? null,
      models: info.models ?? null,
      notes: [
        'Predictions come from a model trained on Kaggle crop data plus synthetic rows.',
        'The probability is a class probability, not a guarantee that the crop will succeed.',
      ],
    };
  } catch (error) {
    logger.warn({ err: error }, 'ML model-info unavailable, describing the rule engine instead');

    return {
      available: false,
      source: 'rules',
      modelVersion: RULES_ENGINE.version,
      trainedAt: null,
      engine: { isTrainedModel: false, label: RULES_ENGINE.label, version: RULES_ENGINE.version },
      classes: RULE_CROPS,
      cropMap: {},
      syntheticCrops: [],
      data: null,
      models: null,
      notes: [
        'The AI model is not running right now, so suggestions come from published reference ranges.',
        'Start the ML service to get trained-model predictions again.',
      ],
    };
  }
}

// GET /recommendations/mine — purani recommendations, nayi pehle.
export async function history(farmer, { page, pageSize }) {
  const where = { farmerId: farmer.id };

  const [total, rows] = await Promise.all([
    prisma.recommendation.count({ where }),
    prisma.recommendation.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return {
    items: rows.map((row) => ({
      id: row.id,
      input: row.input,
      recommended: {
        crop: row.appCrop || row.recommendedCrop,
        // Purani rows (Phase 7) mein dono ek hi hain.
        specificCrop:
          row.recommendedCrop && row.recommendedCrop !== row.appCrop ? row.recommendedCrop : null,
        score: Math.round(num(row.probability) * 100),
        probability: round(num(row.probability)),
      },
      alternatives: row.alternatives ?? [],
      confidence: row.confidence ?? null,
      engine: row.engine,
      modelUsed: row.modelUsed ?? null,
      modelVersion: row.modelVersion ?? null,
      createdAt: row.createdAt,
    })),
    page,
    pageSize,
    total,
  };
}
