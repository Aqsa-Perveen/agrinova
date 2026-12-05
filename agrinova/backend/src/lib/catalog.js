// Crop list aur units — frontend ke `src/config/constants.js` aur
// `src/utils/format.js` ki copy. Server ko yeh khud chahiye, kyunke browser ka
// code koi bhi badal sakta hai.

export const UNITS = {
  kg: 1,
  maund: 40,
  ton: 1000,
};

export const unitKg = (unit) => UNITS[unit] ?? 1;

export const kgFor = (quantity, unit) => Number(quantity || 0) * unitKg(unit);

export const CROPS = [
  { name: 'Wheat', category: 'Grains' },
  { name: 'Rice', category: 'Grains' },
  { name: 'Maize', category: 'Grains' },
  { name: 'Cotton', category: 'Cash crops' },
  { name: 'Sugarcane', category: 'Cash crops' },
  { name: 'Vegetables', category: 'Vegetables' },
  { name: 'Fruits', category: 'Fruits' },
  { name: 'Potato', category: 'Vegetables' },
  { name: 'Citrus', category: 'Fruits' },
];

export const CROP_NAMES = CROPS.map((crop) => crop.name);

export const CROP_CATEGORIES = [...new Set(CROPS.map((crop) => crop.category))];

export const cropCategory = (crop) =>
  CROPS.find((item) => item.name === crop)?.category ?? 'Other';
