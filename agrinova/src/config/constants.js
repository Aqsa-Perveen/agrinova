// Shared vocabulary: roles, crops, units, statuses and the photo library.

export const ROLES = {
  FARMER: 'farmer',
  BUYER: 'buyer',
  STORAGE: 'storage_provider',
  TRANSPORT: 'transport_provider',
  ADMIN: 'admin',
};

export const ROLE_LABELS = {
  farmer: 'Farmer',
  buyer: 'Buyer',
  storage_provider: 'Storage provider',
  transport_provider: 'Transport provider',
  admin: 'Administrator',
};

export const ROLE_HOME = {
  farmer: '/farmer/dashboard',
  buyer: '/buyer/dashboard',
  storage_provider: '/storage/dashboard',
  transport_provider: '/transport/dashboard',
  admin: '/admin/dashboard',
};

export const ROLE_BLURB = {
  farmer: 'Plan crops, manage harvests and sell directly to buyers.',
  buyer: 'Source fresh produce straight from verified Pakistani farms.',
  storage_provider: 'Fill your godown, silo or cold store with paying stock.',
  transport_provider: 'Keep your fleet loaded with farm-to-market trips.',
  admin: 'Approve providers, monitor listings and keep the market fair.',
};

export const KIND_LABELS = { storage: 'Storage', transport: 'Transport' };

// Hero headline: the fixed first line and the rotating benefit line. Keep every
// phrase here so a future translation layer can swap the whole list at once
// (the rotator reads this array at render time).
export const HERO_HEADLINE = 'Grow Smarter.';
export const HERO_ROTATING_PHRASES = [
  'Harvest Better.',
  'Earn More.',
  'Find Better Markets.',
  'Farm with Confidence.',
];

// Demo accounts are created by the backend seed with this password.
export const DEMO_PASSWORD = 'DemoTest@2026';
export const PASSWORD = DEMO_PASSWORD;

// ---------------------------------------------------------------- crops
// `image` points to a real photograph bundled in public/images.
export const CROPS = [
  { name: 'Wheat', category: 'Grains', image: '/images/crop-wheat-800.webp', season: 'Rabi (Oct-Mar)' },
  { name: 'Rice', category: 'Grains', image: '/images/crop-rice-800.webp', season: 'Kharif (Apr-Sep)' },
  { name: 'Maize', category: 'Grains', image: '/images/crop-maize-800.webp', season: 'Kharif (Apr-Sep)' },
  { name: 'Cotton', category: 'Cash crops', image: '/images/crop-cotton-800.webp', season: 'Kharif (Apr-Sep)' },
  { name: 'Sugarcane', category: 'Cash crops', image: '/images/crop-sugarcane-800.webp', season: 'Kharif (Apr-Sep)' },
  { name: 'Vegetables', category: 'Vegetables', image: '/images/crop-vegetables-800.webp', season: 'All year' },
  { name: 'Fruits', category: 'Fruits', image: '/images/crop-fruits-800.webp', season: 'All year' },
  { name: 'Potato', category: 'Vegetables', image: '/images/crop-potatoes-800.webp', season: 'Rabi (Oct-Mar)' },
  { name: 'Citrus', category: 'Fruits', image: '/images/crop-citrus-800.webp', season: 'Winter' },
];

export const CROP_NAMES = CROPS.map((c) => c.name);
export const CROP_CATEGORIES = [...new Set(CROPS.map((c) => c.category))];

export const cropImage = (crop) => CROPS.find((c) => c.name === crop)?.image ?? '/images/market-banner-1280.webp';
export const cropCategory = (crop) => CROPS.find((c) => c.name === crop)?.category ?? 'Other';

// ---------------------------------------------------------------- photos
export const PHOTOS = {
  home: '/images/hero-dashboard-1280.webp',
  farmer: '/images/farmer-banner-1280.webp',
  storage: '/images/storage-banner-1280.webp',
  transport: '/images/transport-banner-1280.webp',
  market: '/images/market-banner-1280.webp',
  admin: '/images/admin-banner-1280.webp',
  wheat: '/images/crop-wheat-800.webp',
  rice: '/images/crop-rice-800.webp',
  maize: '/images/crop-maize-800.webp',
  cotton: '/images/crop-cotton-800.webp',
  sugarcane: '/images/crop-sugarcane-800.webp',
  vegetables: '/images/crop-vegetables-800.webp',
  fruits: '/images/crop-fruits-800.webp',
  potatoes: '/images/crop-potatoes-800.webp',
  citrus: '/images/crop-citrus-800.webp',
  login: '/images/login-field-800.webp',
  // Homepage hero: golden-hour field with the six-role dashboard, 12s seamless loop.
  heroVideo: '/media/hero-dashboard-1600.mp4',
  heroPoster: '/images/hero-dashboard-960.webp',
  // Sign-in and registration brand panels: the same 12s loop, pre-cropped to
  // the field side (1000×1082) so a tall panel never shows the dashboard deck.
  authVideo: '/media/hero-auth.mp4',
  marketVideo: '/media/market-loop.mp4',
  marketPoster: '/images/page-market-hall-banner-1280.webp',
  harvestVideo: '/media/harvest-loop.mp4',
  harvestPoster: '/images/page-farm-dawn-banner-1280.webp',

  // One photograph per screen, so no page repeats another page's picture.
  page: {
    farmerDashboard: '/images/page-farm-dawn-banner-1280.webp',
    cropAdvisor: '/images/page-crop-lab-banner-1280.webp',
    harvests: '/images/page-grain-sacks-banner-1280.webp',
    inquiries: '/images/page-market-crates-banner-1280.webp',
    godown: '/images/page-godown-loading-banner-1280.webp',
    fieldTruck: '/images/page-truck-field-banner-1280.webp',
    sharedTruck: '/images/page-shared-truck-banner-1280.webp',
    scale: '/images/page-weigh-scale-banner-1280.webp',
    coldStore: '/images/page-cold-store-banner-1280.webp',
    silos: '/images/page-silo-aisle-banner-1280.webp',
    fleet: '/images/page-truck-fleet-banner-1280.webp',
    loading: '/images/page-truck-load-banner-1280.webp',
    marketHall: '/images/page-market-hall-banner-1280.webp',
    handoff: '/images/page-produce-handoff-banner-1280.webp',
    controlRoom: '/images/page-control-room-banner-1280.webp',
    inspection: '/images/page-inspection-banner-1280.webp',
    orchard: '/images/page-orchard-banner-1280.webp',
    paddy: '/images/page-paddy-banner-1280.webp',
    auditDesk: '/images/page-audit-desk-banner-1280.webp',
    buyerOffice: '/images/page-buyer-office-banner-1280.webp',
    coldChain: '/images/page-cold-chain-banner-1280.webp',
    godownYard: '/images/page-godown-yard-banner-1280.webp',
    workshop: '/images/page-truck-workshop-banner-1280.webp',
    dispatchDesk: '/images/page-dispatch-desk-banner-1280.webp',
    truckCabin: '/images/page-truck-cabin-banner-1280.webp',
    routeMap: '/images/page-route-map-banner-1280.webp',
    reportsDesk: '/images/page-reports-desk-banner-1280.webp',
    activityBoard: '/images/page-activity-board-banner-1280.webp',
    grainSamples: '/images/page-grain-samples-banner-1280.webp',
  },
};

// ---------------------------------------------------------------- options
export const UNITS = {
  kg: 'Kilogram (kg)',
  maund: 'Maund (40 kg)',
  ton: 'Ton (1000 kg)',
};

export const GRADES = ['A', 'B', 'C'];
export const SOIL_TYPES = ['Loam', 'Clay', 'Sandy', 'Silt', 'Sandy loam', 'Clay loam'];
export const IRRIGATION = ['Canal', 'Tube well', 'Rain-fed', 'Canal + tube well', 'Drip'];
export const LAND_UNITS = ['acre', 'hectare', 'kanal'];
export const SEASONS = ['Rabi (Oct-Mar)', 'Kharif (Apr-Sep)', 'All year'];
export const WATER_LEVELS = ['Low', 'Medium', 'High'];
export const STORAGE_TYPES = ['Godown', 'Warehouse', 'Grain silo', 'Cold storage', 'Open shed'];
export const STORAGE_FACILITIES = ['Backup power', 'Fumigation', 'Moisture control', '24/7 security', 'Loading ramp', 'Weighbridge', 'Pest control'];
export const VEHICLE_TYPES = ['Mazda truck', 'Shehzore', 'Container truck', 'Tractor trolley', '20-ton truck', 'Refrigerated truck'];
export const TRANSPORT_TYPES = ['Grain haulage', 'Refrigerated', 'Bulk cargo', 'Local delivery', 'Long distance'];

export const BOOKING_STATUSES = ['pending', 'accepted', 'rejected', 'completed', 'cancelled'];
export const INQUIRY_STATUSES = ['pending', 'accepted', 'declined', 'withdrawn'];

// Status -> badge tone used across the UI.
export const TONE = {
  approved: 'green', available: 'green', completed: 'green', accepted: 'green', active: 'green',
  live: 'green', resolved: 'green', published: 'green',
  pending: 'amber', reserved: 'amber', review: 'amber', open: 'amber',
  rejected: 'red', unavailable: 'red', suspended: 'red', declined: 'red', inactive: 'red',
  cancelled: 'stone', draft: 'stone', withdrawn: 'stone', closed: 'stone', sold: 'blue',
};

export const DEMO_ACCOUNTS = [
  { role: 'farmer', email: 'farmer@agrinova.demo', label: 'Farmer' },
  { role: 'storage_provider', email: 'storage@agrinova.demo', label: 'Storage provider' },
  { role: 'transport_provider', email: 'transport@agrinova.demo', label: 'Transport provider' },
  { role: 'buyer', email: 'buyer@agrinova.demo', label: 'Buyer' },
  { role: 'admin', email: 'admin@agrinova.demo', label: 'Admin' },
];
