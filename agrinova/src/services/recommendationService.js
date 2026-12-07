// Crop advisor. The scoring lives on the server: the trained ML model first,
// the rule engine as fallback. The browser never talks to the ML service.
import { request } from './api.js';

const SOIL_FIELDS = [
  ['ph', 'pH'],
  ['nitrogen', 'Nitrogen'],
  ['phosphorus', 'Phosphorus'],
  ['potassium', 'Potassium'],
];

// `skipSoil` = user ticked "I don't know my soil values"; then only weather is
// required and the server uses the weather-only model (or neutral soil factors).
export const validateRecommendationInput = (input, { skipSoil = false } = {}) => {
  const errors = {};
  const fields = [
    ...(skipSoil ? [] : SOIL_FIELDS),
    ['temperature', 'Temperature'],
    ['humidity', 'Humidity'],
    ['rainfall', 'Rainfall'],
  ];

  for (const [key, label] of fields) {
    const n = Number(input[key]);
    if (String(input[key] ?? '').trim() === '' || !Number.isFinite(n)) {
      errors[key] = `${label} is required`;
    }
  }

  if (!input.soilType) errors.soilType = 'Choose a soil type';
  if (!input.water) errors.water = 'Choose water availability';
  if (!input.season) errors.season = 'Choose a season';
  return errors;
};

const numeric = (value) => (value === undefined || value === null || String(value).trim() === ''
  ? undefined
  : Number(value));

export async function getRecommendation(_farmerId, input, { skipSoil = false } = {}) {
  const body = {
    temperature: numeric(input.temperature),
    humidity: numeric(input.humidity),
    // ML takes millimetres per month during the growing season.
    rainfall: numeric(input.rainfall),
    soilType: input.soilType || undefined,
    water: input.water || undefined,
    season: input.season || undefined,
    district: input.district || undefined,
  };

  if (!skipSoil) {
    body.ph = numeric(input.ph);
    body.nitrogen = numeric(input.nitrogen);
    body.phosphorus = numeric(input.phosphorus);
    body.potassium = numeric(input.potassium);
  }

  return request('/recommendations', { method: 'POST', body });
}

export function getModelInfo() {
  return request('/recommendations/model-info');
}

export async function historyForFarmer() {
  const data = await request('/recommendations/mine', { query: { page: 1, pageSize: 50 } });
  return data.items ?? [];
}
