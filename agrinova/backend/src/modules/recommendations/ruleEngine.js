// Crop advisor ka rule-based engine — frontend ke
// `src/services/recommendationService.js` se bilkul wahi KNOWLEDGE table,
// wahi factors aur wahi weights, taake browser aur server ka jawab mile.
//
// Ek farq zaroori hai: frontend ka rainfall seasonal total samajhta hai,
// jabke ML model mahine ka mm leta hai. Is liye yahan mahine ka rainfall
// crop ke growing months se multiply hota hai (plan mein diye gaye numbers).
//
// Phase 9 mein isi module ke saath ML client bhi judega; tab ML ka jawab
// pehle try hoga aur sirf fail hone par yeh engine chalega.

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

// ML plan ke mutabiq growing months (rice, maize, cotton, citrus owner se
// confirm karne baqi hain — plan mein aisa likha hai).
export const GROWING_MONTHS = {
  Wheat: 5,
  Rice: 4,
  Maize: 4,
  Cotton: 6,
  Sugarcane: 10,
  Potato: 4,
  Vegetables: 5,
  Citrus: 12,
};

const num = (value) => Number(value ?? 0);

// Value na di gayi ho to factor neutral rahe (0.6), warna NaN poora score
// kharab kar deta hai. Weather-only request mein soil values nahi hoti.
const hasValue = (value) =>
  value !== undefined && value !== null && String(value).trim() !== '' && Number.isFinite(Number(value));

const near = (value, [min, max]) => {
  if (!hasValue(value)) return 0.6;
  const n = Number(value);
  if (n >= min && n <= max) return 1;
  const gap = n < min ? min - n : n - max;
  return Math.max(0, 1 - gap / Math.max(1, max - min));
};

const factor = (label, score, detail) => ({
  label,
  score: Math.round(score * 100),
  detail,
});

// Jab option diya hi na gaya ho to factor neutral rahe (na inaam na saza).
const optionalMatch = (list, value) =>
  value === undefined || value === null ? 0.6 : list.includes(value) ? 1 : 0.35;

export function scoreCrops(input) {
  return KNOWLEDGE.map((k) => {
    const seasonalRain = num(input.rainfall) * (GROWING_MONTHS[k.crop] ?? 1);

    const factors = [
      factor(
        'Soil type',
        optionalMatch(k.soils, input.soilType),
        input.soilType
          ? `${input.soilType} soil vs ${k.soils.join(', ')}`
          : 'Soil type not provided',
      ),
      factor(
        'Season',
        optionalMatch(k.seasons, input.season),
        input.season ? input.season : 'Season not provided',
      ),
      factor(
        'Soil pH',
        near(input.ph, k.ph),
        hasValue(input.ph)
          ? `Your pH ${input.ph} vs ideal ${k.ph[0]}–${k.ph[1]}`
          : 'Soil pH not provided — neutral score',
      ),
      factor(
        'Temperature',
        near(input.temperature, k.temp),
        hasValue(input.temperature)
          ? `Your ${input.temperature}°C vs ideal ${k.temp[0]}–${k.temp[1]}°C`
          : 'Temperature not provided — neutral score',
      ),
      factor(
        'Rainfall',
        near(seasonalRain, k.rain),
        hasValue(input.rainfall)
          ? `Your ${Math.round(seasonalRain)} mm/season vs ideal ${k.rain[0]}–${k.rain[1]} mm`
          : 'Rainfall not provided — neutral score',
      ),
      factor(
        'Water availability',
        optionalMatch(k.water, input.water),
        input.water ? `${input.water} water` : 'Water availability not provided',
      ),
      factor(
        'Nitrogen',
        near(input.nitrogen, [k.nutrients[0] - 40, k.nutrients[0] + 40]),
        hasValue(input.nitrogen) ? `${input.nitrogen} kg/ha` : 'Not provided — neutral score',
      ),
      factor(
        'Phosphorus',
        near(input.phosphorus, [k.nutrients[1] - 30, k.nutrients[1] + 30]),
        hasValue(input.phosphorus) ? `${input.phosphorus} kg/ha` : 'Not provided — neutral score',
      ),
      factor(
        'Potassium',
        near(input.potassium, [k.nutrients[2] - 30, k.nutrients[2] + 30]),
        hasValue(input.potassium) ? `${input.potassium} kg/ha` : 'Not provided — neutral score',
      ),
    ];

    const weights = [0.2, 0.18, 0.12, 0.12, 0.1, 0.12, 0.06, 0.05, 0.05];
    const score =
      factors.reduce((sum, item, index) => sum + (item.score / 100) * weights[index], 0) *
      100;

    return { crop: k.crop, score: Math.round(score), factors };
  }).sort((a, b) => b.score - a.score);
}
