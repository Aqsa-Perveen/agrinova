// Crop advisor endpoints ka service. Phase 7 mein sirf rule engine chalta hai
// (engine = rules); Phase 9 mein ML service pehle try hogi aur fail hone par
// yehi fallback rahega.

import { prisma } from '../../db/prisma.js';
import { scoreCrops } from './ruleEngine.js';

const num = (value) => Number(value ?? 0);

const ENGINE = {
  isTrainedModel: false,
  label: 'Rule-based demo engine',
  note:
    'This compares your inputs with published reference ranges. It is not a trained machine-learning model and gives no accuracy guarantee.',
};

export async function recommend(farmer, input) {
  const scored = scoreCrops(input);
  const [best, ...rest] = scored;

  const alternatives = rest.slice(0, 3).map((item) => ({
    crop: item.crop,
    score: item.score,
  }));

  const result = {
    recommended: { crop: best.crop, score: best.score, factors: best.factors },
    alternatives,
    engine: ENGINE,
    input,
    createdAt: new Date().toISOString(),
  };

  // History: frontend ka localStorage insert ab database mein.
  const saved = await prisma.recommendation.create({
    data: {
      farmerId: farmer.id,
      input,
      recommendedCrop: best.crop,
      appCrop: best.crop,
      probability: best.score / 100,
      alternatives,
      confidence: best.score >= 70 ? 'high' : best.score >= 45 ? 'medium' : 'low',
      modelUsed: 'rule-engine',
      engine: 'rules',
      modelVersion: 'rules-1',
    },
  });

  return { id: saved.id, ...result };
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
        crop: row.recommendedCrop,
        score: Math.round(num(row.probability) * 100),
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
