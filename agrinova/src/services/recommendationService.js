// Crop advisor - a RULE-BASED demo engine, not a trained machine-learning model.
// It compares the farmer's soil, water and weather inputs with reference ranges.
import { db } from './db.js';

const KNOWLEDGE = [
  { crop: 'Wheat', ph: [6, 8], temp: [12, 25], rain: [250, 750], soils: ['Loam', 'Clay loam', 'Silt'], water: ['Medium', 'High'], seasons: ['Rabi (Oct-Mar)'], nutrients: [80, 60, 40] },
  { crop: 'Rice', ph: [5.5, 7.5], temp: [22, 35], rain: [800, 2000], soils: ['Clay', 'Clay loam', 'Silt'], water: ['High'], seasons: ['Kharif (Apr-Sep)'], nutrients: [90, 45, 45] },
  { crop: 'Maize', ph: [5.8, 7.5], temp: [20, 33], rain: [500, 1000], soils: ['Loam', 'Sandy loam', 'Silt'], water: ['Medium', 'High'], seasons: ['Kharif (Apr-Sep)'], nutrients: [100, 50, 40] },
  { crop: 'Cotton', ph: [6, 8.5], temp: [25, 38], rain: [400, 900], soils: ['Loam', 'Sandy loam', 'Clay loam'], water: ['Medium'], seasons: ['Kharif (Apr-Sep)'], nutrients: [70, 40, 40] },
  { crop: 'Sugarcane', ph: [6, 8], temp: [25, 38], rain: [700, 1500], soils: ['Loam', 'Clay loam'], water: ['High'], seasons: ['Kharif (Apr-Sep)'], nutrients: [110, 50, 60] },
  { crop: 'Potato', ph: [5, 6.5], temp: [10, 22], rain: [300, 700], soils: ['Sandy loam', 'Loam', 'Silt'], water: ['Medium'], seasons: ['Rabi (Oct-Mar)'], nutrients: [80, 60, 80] },
  { crop: 'Vegetables', ph: [6, 7.5], temp: [15, 30], rain: [300, 800], soils: ['Loam', 'Sandy loam', 'Silt'], water: ['Medium', 'High'], seasons: ['All year', 'Rabi (Oct-Mar)', 'Kharif (Apr-Sep)'], nutrients: [70, 45, 50] },
  { crop: 'Citrus', ph: [6, 7.8], temp: [15, 32], rain: [300, 900], soils: ['Loam', 'Sandy loam'], water: ['Medium'], seasons: ['All year'], nutrients: [60, 40, 40] },
];

const near = (value, [min, max]) => {
  const n = Number(value);
  if (n >= min && n <= max) return 1;
  const gap = n < min ? min - n : n - max;
  return Math.max(0, 1 - gap / Math.max(1, max - min));
};

const factor = (label, score, detail) => ({ label, score: Math.round(score * 100), detail });

export const validateRecommendationInput = (input) => {
  const errors = {};
  for (const [key, label] of [['ph', 'pH'], ['nitrogen', 'Nitrogen'], ['phosphorus', 'Phosphorus'], ['potassium', 'Potassium'], ['temperature', 'Temperature'], ['humidity', 'Humidity'], ['rainfall', 'Rainfall']]) {
    const n = Number(input[key]);
    if (String(input[key] ?? '').trim() === '' || !Number.isFinite(n)) errors[key] = `${label} is required`;
  }
  if (!input.soilType) errors.soilType = 'Choose a soil type';
  if (!input.water) errors.water = 'Choose water availability';
  if (!input.season) errors.season = 'Choose a season';
  return errors;
};

export async function getRecommendation(farmerId, input) {
  const errors = validateRecommendationInput(input);
  if (Object.keys(errors).length) throw new Error(Object.values(errors)[0]);

  const scored = KNOWLEDGE.map((k) => {
    const factors = [
      factor('Soil type', k.soils.includes(input.soilType) ? 1 : 0.35, `${input.soilType} soil vs ${k.soils.join(', ')}`),
      factor('Season', k.seasons.includes(input.season) ? 1 : 0.2, `${input.season}`),
      factor('Soil pH', near(input.ph, k.ph), `Your pH ${input.ph} vs ideal ${k.ph[0]}–${k.ph[1]}`),
      factor('Temperature', near(input.temperature, k.temp), `Your ${input.temperature}°C vs ideal ${k.temp[0]}–${k.temp[1]}°C`),
      factor('Rainfall', near(input.rainfall, k.rain), `Your ${input.rainfall} mm vs ideal ${k.rain[0]}–${k.rain[1]} mm`),
      factor('Water availability', k.water.includes(input.water) ? 1 : 0.3, `${input.water} water`),
      factor('Nitrogen', near(input.nitrogen, [k.nutrients[0] - 40, k.nutrients[0] + 40]), `${input.nitrogen} kg/ha`),
      factor('Phosphorus', near(input.phosphorus, [k.nutrients[1] - 30, k.nutrients[1] + 30]), `${input.phosphorus} kg/ha`),
      factor('Potassium', near(input.potassium, [k.nutrients[2] - 30, k.nutrients[2] + 30]), `${input.potassium} kg/ha`),
    ];
    const weights = [0.2, 0.18, 0.12, 0.12, 0.1, 0.12, 0.06, 0.05, 0.05];
    const score = factors.reduce((sum, f, i) => sum + (f.score / 100) * weights[i], 0) * 100;
    return { crop: k.crop, score: Math.round(score), factors };
  }).sort((a, b) => b.score - a.score);

  const [best, ...rest] = scored;
  const result = {
    recommended: best,
    alternatives: rest.slice(0, 3).map((s) => ({ crop: s.crop, score: s.score })),
    engine: {
      isTrainedModel: false,
      label: 'Rule-based demo engine',
      note: 'This compares your inputs with published reference ranges. It is not a trained machine-learning model and gives no accuracy guarantee.',
    },
    input,
    createdAt: new Date().toISOString(),
  };
  db.recommendations.insert({ farmerId, input, recommended: { crop: best.crop, score: best.score }, alternatives: result.alternatives });
  return result;
}

export const historyForFarmer = (farmerId) =>
  db.recommendations.where((r) => r.farmerId === farmerId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
