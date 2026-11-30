// Provinces and districts with approximate coordinates.
// Coordinates are only used for straight-line distance estimates in shared logistics.

const D = (name, lat, lng) => ({ name, lat, lng });

export const PROVINCES = {
  Punjab: [
    D('Sahiwal', 30.66, 73.10), D('Okara', 30.81, 73.45), D('Lahore', 31.52, 74.35),
    D('Faisalabad', 31.42, 73.08), D('Multan', 30.20, 71.47), D('Khanewal', 30.30, 71.93),
    D('Vehari', 30.04, 72.35), D('Bahawalnagar', 29.99, 73.25), D('Sheikhupura', 31.71, 73.98),
    D('Gujranwala', 32.19, 74.19), D('Sialkot', 32.49, 74.53), D('Jhang', 31.27, 72.32),
    D('Toba Tek Singh', 30.97, 72.48), D('Chiniot', 31.72, 72.98), D('Kasur', 31.12, 74.45),
    D('Pakpattan', 30.34, 73.39), D('Hafizabad', 32.07, 73.69), D('Narowal', 32.10, 74.87),
    D('Gujrat', 32.57, 74.08), D('Mandi Bahauddin', 32.59, 73.49), D('Rawalpindi', 33.60, 73.04),
    D('Attock', 33.77, 72.36), D('Mianwali', 32.58, 71.53), D('Bhakkar', 31.61, 71.06),
    D('Layyah', 30.97, 70.94), D('Dera Ghazi Khan', 30.05, 70.64), D('Rajanpur', 29.10, 70.33),
    D('Muzaffargarh', 30.07, 71.19), D('Lodhran', 29.54, 71.63), D('Rahim Yar Khan', 28.42, 70.30),
    D('Nankana Sahib', 31.45, 73.70), D('Bahawalpur', 29.40, 71.68), D('Sargodha', 32.07, 72.68),
  ],
  Sindh: [
    D('Karachi', 24.86, 67.01), D('Hyderabad', 25.40, 68.38), D('Larkana', 27.56, 68.21),
    D('Sukkur', 27.70, 68.86), D('Shaheed Benazirabad', 26.24, 68.41), D('Mirpur Khas', 25.53, 69.01),
    D('Jacobabad', 28.28, 68.44), D('Shikarpur', 27.96, 68.64), D('Khairpur', 27.53, 68.76),
    D('Badin', 24.66, 68.84), D('Thatta', 24.75, 67.92), D('Dadu', 26.73, 67.78),
    D('Sanghar', 26.05, 68.95), D('Umerkot', 25.36, 69.74), D('Ghotki', 28.01, 69.32),
    D('Naushahro Feroze', 26.84, 68.12), D('Tando Allahyar', 25.46, 68.72), D('Jamshoro', 25.43, 68.28),
  ],
  'Khyber Pakhtunkhwa': [
    D('Peshawar', 34.01, 71.58), D('Mardan', 34.20, 72.04), D('Swabi', 34.12, 72.47),
    D('Charsadda', 34.15, 71.74), D('Nowshera', 34.01, 72.00), D('Abbottabad', 34.15, 73.22),
    D('Swat', 34.77, 72.36), D('Kohat', 33.58, 71.44), D('Bannu', 32.99, 70.60),
    D('Dera Ismail Khan', 31.83, 70.90), D('Haripur', 33.99, 72.93), D('Mansehra', 34.33, 73.20),
  ],
  Balochistan: [
    D('Quetta', 30.18, 66.99), D('Khuzdar', 27.81, 66.61), D('Sibi', 29.55, 67.88),
    D('Lasbela', 25.94, 66.67), D('Turbat', 26.00, 63.05), D('Nasirabad', 28.40, 68.18),
    D('Jaffarabad', 28.28, 68.20), D('Pishin', 30.58, 66.99),
  ],
  Islamabad: [D('Islamabad', 33.68, 73.04)],
};

export const PROVINCE_NAMES = Object.keys(PROVINCES);
export const ALL_DISTRICT_NAMES = PROVINCES && Object.values(PROVINCES).flat().map((d) => d.name).sort();

export const districtsFor = (province) => (PROVINCES[province] ?? []).map((d) => d.name);

export const districtCoords = (district) => {
  for (const list of Object.values(PROVINCES)) {
    const found = list.find((d) => d.name === district);
    if (found) return { lat: found.lat, lng: found.lng };
  }
  return null;
};

// Straight-line distance in km (rough, no roads).
export const distanceKm = (a, b) => {
  const p1 = districtCoords(a);
  const p2 = districtCoords(b);
  if (!p1 || !p2) return 120;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(p2.lat - p1.lat);
  const dLng = toRad(p2.lng - p1.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(p1.lat)) * Math.cos(toRad(p2.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
};
