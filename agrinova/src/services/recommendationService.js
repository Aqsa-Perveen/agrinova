// Crop advisor. The scoring lives on the server (rule engine now, ML later).
import { request } from './api.js';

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

const numeric = (value) => (value === undefined || value === null || String(value).trim() === ''
  ? undefined
  : Number(value));

export async function getRecommendation(_farmerId, input) {
  const body = {
    nitrogen: numeric(input.nitrogen),
    phosphorus: numeric(input.phosphorus),
    potassium: numeric(input.potassium),
    ph: numeric(input.ph),
    temperature: numeric(input.temperature),
    humidity: numeric(input.humidity),
    rainfall: numeric(input.rainfall),
    soilType: input.soilType || undefined,
    water: input.water || undefined,
    season: input.season || undefined,
  };
  return request('/recommendations', { method: 'POST', body });
}

export async function historyForFarmer() {
  const data = await request('/recommendations/mine', { query: { page: 1, pageSize: 50 } });
  return data.items ?? [];
}
