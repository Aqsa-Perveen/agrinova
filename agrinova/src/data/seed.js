// Demo data for AgriNova Stage 2.
// Everything here is sample data kept in the browser. Passwords are plain text
// because this is a front-end demonstration, not a real login system.
import { PASSWORD } from '../config/constants.js';

const iso = (d) => d.toISOString();
const daysAgo = (n) => iso(new Date(Date.now() - n * 86400000));
const inDays = (n) => iso(new Date(Date.now() + n * 86400000)).slice(0, 10);

const base = (over = {}) => ({
  password: PASSWORD, active: true, registrationStatus: 'approved', registrationNote: '',
  createdAt: daysAgo(120), ...over,
});

const farmer = (id, fullName, email, district, village, farmSize, extra = {}) => base({
  id, role: 'farmer', fullName, email, phone: extra.phone ?? '0300-1234567',
  province: extra.province ?? 'Punjab', district, tehsil: district, village,
  farmSize, landUnit: 'acre', soilType: extra.soilType ?? 'Loam',
  irrigation: extra.irrigation ?? 'Canal + tube well', experienceYears: extra.experienceYears ?? 12,
  ...extra,
});

export const seedUsers = [
  farmer('usr_f01', 'Muhammad Aslam', 'farmer@agrinova.demo', 'Sahiwal', 'Harappa', 14),
  farmer('usr_f02', 'Ghulam Rasool', 'ghulam.rasool@agrinova.demo', 'Sahiwal', 'Harappa', 9, { phone: '0301-2345678' }),
  farmer('usr_f03', 'Allah Ditta', 'allah.ditta@agrinova.demo', 'Sahiwal', 'Chichawatni', 22, { phone: '0302-3456789' }),
  farmer('usr_f04', 'Riaz Hussain', 'riaz.hussain@agrinova.demo', 'Okara', 'Chak 10/2-R', 12, { phone: '0303-4567890' }),
  farmer('usr_f05', 'Abdul Rehman', 'abdul.rehman@agrinova.demo', 'Okara', 'Renala Khurd', 7, { soilType: 'Clay loam', phone: '0304-5678901' }),
  farmer('usr_f06', 'Bashir Ahmad', 'bashir.ahmad@agrinova.demo', 'Khanewal', 'Mian Channu', 18, { irrigation: 'Canal', phone: '0305-6789012' }),
  farmer('usr_f07', 'Sadaqat Ali', 'sadaqat.ali@agrinova.demo', 'Faisalabad', 'Jaranwala', 25, { phone: '0306-7890123' }),
  farmer('usr_f08', 'Noor Muhammad', 'noor.muhammad@agrinova.demo', 'Larkana', 'Ratodero', 16, { province: 'Sindh', irrigation: 'Canal', soilType: 'Clay', phone: '0307-8901234' }),
  farmer('usr_f09', 'Imtiaz Ahmed', 'imtiaz.ahmed@agrinova.demo', 'Sheikhupura', 'Muridke', 20, { phone: '0308-9012345' }),
  farmer('usr_f10', 'Zafar Iqbal', 'zafar.iqbal@agrinova.demo', 'Sheikhupura', 'Kamoke', 11, { phone: '0309-0123456' }),
  farmer('usr_f11', 'Muhammad Yousaf', 'yousaf@agrinova.demo', 'Multan', 'Shujabad', 30, { irrigation: 'Tube well', phone: '0310-1122334' }),
  farmer('usr_f12', 'Sardar Khan', 'sardar.khan@agrinova.demo', 'Vehari', 'Burewala', 15, { phone: '0311-2233445' }),
  farmer('usr_f13', 'Haji Akram', 'haji.akram@agrinova.demo', 'Bahawalnagar', 'Chishtian', 24, { irrigation: 'Canal', phone: '0312-3344556' }),
  farmer('usr_f14', 'Saeed Anwar', 'saeed.anwar@agrinova.demo', 'Nankana Sahib', 'Sangla Hill', 8, { phone: '0313-4455667', createdAt: daysAgo(9) }),

  base({ id: 'usr_b01', role: 'buyer', fullName: 'Zubair Ahmed', email: 'buyer@agrinova.demo', phone: '0321-1112223', businessName: 'Lahore Fresh Mart', province: 'Punjab', district: 'Lahore', address: 'Akbari Mandi, Lahore', description: 'Wholesale buyer of wheat, rice and fresh vegetables for 12 retail outlets.' }),
  base({ id: 'usr_b02', role: 'buyer', fullName: 'Hina Malik', email: 'hina.malik@agrinova.demo', phone: '0322-2223334', businessName: 'Karachi Agro Traders', province: 'Sindh', district: 'Karachi', address: 'Sabzi Mandi, Karachi', description: 'Exporter of rice and citrus.' }),
  base({ id: 'usr_b03', role: 'buyer', fullName: 'Faisal Mehmood', email: 'faisal.traders@agrinova.demo', phone: '0323-3334445', businessName: 'Faisal Traders', province: 'Punjab', district: 'Multan', address: 'Bohar Gate, Multan', description: 'Cotton and maize procurement for local mills.' }),
  base({ id: 'usr_b04', role: 'buyer', fullName: 'Sana Iqbal', email: 'sana.foods@agrinova.demo', phone: '0324-4445556', businessName: 'Sana Foods', province: 'Islamabad', district: 'Islamabad', address: 'I-9 Industrial Area', description: 'Packaged food manufacturer looking for graded potatoes and vegetables.' }),

  base({ id: 'usr_s01', role: 'storage_provider', fullName: 'Kamran Butt', email: 'storage@agrinova.demo', phone: '0333-5556667', businessName: 'Punjab Cold Chain', province: 'Punjab', district: 'Sahiwal', address: 'GT Road, Sahiwal', description: 'Modern cold chain and dry storage across central Punjab.' }),
  base({ id: 'usr_s02', role: 'storage_provider', fullName: 'Nasir Javed', email: 'sahiwal.godown@agrinova.demo', phone: '0334-6667778', businessName: 'Sahiwal Grain Godown', province: 'Punjab', district: 'Sahiwal', address: 'Chak 45/12, Sahiwal', description: 'Family-run grain godown with weighbridge and fumigation.' }),
  base({ id: 'usr_s03', role: 'storage_provider', fullName: 'Adeel Raza', email: 'ravi.storage@agrinova.demo', phone: '0335-7778889', businessName: 'Ravi Agri Storage', province: 'Punjab', district: 'Sheikhupura', address: 'Ravi Road, Sheikhupura', description: 'Bulk warehouse space for wheat, rice and maize.' }),
  base({ id: 'usr_s04', role: 'storage_provider', fullName: 'Sohail Memon', email: 'sindh.silos@agrinova.demo', phone: '0336-8889990', businessName: 'Sindh Grain Silos', province: 'Sindh', district: 'Larkana', address: 'Industrial Estate, Larkana', description: 'Steel silos with moisture control for rice and wheat.' }),
  base({ id: 'usr_s05', role: 'storage_provider', fullName: 'Ihsan Ullah', email: 'ihsan.ullah@agrinova.demo', phone: '0337-9990001', businessName: 'Ihsan Cold Store', province: 'Khyber Pakhtunkhwa', district: 'Mardan', address: 'Ring Road, Mardan', description: 'Cold storage for fruits and vegetables.', registrationStatus: 'pending', createdAt: daysAgo(6) }),

  base({ id: 'usr_t01', role: 'transport_provider', fullName: 'Rehmat Ali', email: 'transport@agrinova.demo', phone: '0345-1231234', businessName: 'Rehmat Goods Transport', province: 'Punjab', district: 'Sahiwal', address: 'Truck Adda, Sahiwal', description: 'Fleet of 12 trucks moving grain across Punjab and Sindh.' }),
  base({ id: 'usr_t02', role: 'transport_provider', fullName: 'Shahid Bhatti', email: 'punjab.trucking@agrinova.demo', phone: '0346-2342345', businessName: 'Punjab Trucking Co', province: 'Punjab', district: 'Faisalabad', address: 'Jhang Road, Faisalabad', description: 'Container and bulk cargo transport.' }),
  base({ id: 'usr_t03', role: 'transport_provider', fullName: 'Ali Gohar', email: 'indus.logistics@agrinova.demo', phone: '0347-3453456', businessName: 'Indus Logistics', province: 'Sindh', district: 'Hyderabad', address: 'Bypass Road, Hyderabad', description: 'Long-distance grain haulage.' }),
  base({ id: 'usr_t04', role: 'transport_provider', fullName: 'Mehboob Khan', email: 'thar.cargo@agrinova.demo', phone: '0348-4564567', businessName: 'Thar Cargo', province: 'Punjab', district: 'Multan', address: 'Vehari Road, Multan', description: 'Local delivery and refrigerated vans.' }),
  base({ id: 'usr_t05', role: 'transport_provider', fullName: 'Asif Memon', email: 'asif.memon@agrinova.demo', phone: '0349-5675678', businessName: 'Memon Transport', province: 'Sindh', district: 'Sukkur', address: 'Shikarpur Road, Sukkur', description: 'Tractor trolleys and Mazda trucks.', registrationStatus: 'pending', createdAt: daysAgo(4) }),

  base({ id: 'usr_a01', role: 'admin', fullName: 'Ayesha Siddiqui', email: 'admin@agrinova.demo', phone: '0300-0000001', province: 'Punjab', district: 'Lahore', address: 'AgriNova head office', description: 'Platform administrator.' }),
  base({ id: 'usr_a02', role: 'admin', fullName: 'Bilal Anwar', email: 'support@agrinova.demo', phone: '0300-0000002', province: 'Punjab', district: 'Lahore', address: 'AgriNova head office', description: 'Support and moderation.' }),
];

const H = (over) => ({
  grade: 'A', description: 'Clean, freshly harvested stock stored in dry conditions.',
  listingStatus: 'published', availability: 'available', createdAt: daysAgo(5), ...over,
});

export const seedHarvests = [
  H({ id: 'hv_01', farmerId: 'usr_f01', crop: 'Wheat', quantity: 300, unit: 'maund', pricePerUnit: 3900, harvestDate: inDays(3), province: 'Punjab', district: 'Sahiwal', village: 'Harappa' }),
  H({ id: 'hv_02', farmerId: 'usr_f02', crop: 'Wheat', quantity: 2, unit: 'ton', pricePerUnit: 96000, harvestDate: inDays(4), province: 'Punjab', district: 'Sahiwal', village: 'Harappa' }),
  H({ id: 'hv_03', farmerId: 'usr_f03', crop: 'Wheat', quantity: 3000, unit: 'kg', pricePerUnit: 98, harvestDate: inDays(6), province: 'Punjab', district: 'Sahiwal', village: 'Chichawatni' }),
  H({ id: 'hv_04', farmerId: 'usr_f06', crop: 'Rice', quantity: 120, unit: 'maund', pricePerUnit: 7200, harvestDate: inDays(8), province: 'Punjab', district: 'Khanewal', village: 'Mian Channu' }),
  H({ id: 'hv_05', farmerId: 'usr_f09', crop: 'Rice', quantity: 4, unit: 'ton', pricePerUnit: 280000, harvestDate: inDays(10), province: 'Punjab', district: 'Sheikhupura', village: 'Muridke' }),
  H({ id: 'hv_06', farmerId: 'usr_f10', crop: 'Rice', quantity: 2800, unit: 'kg', pricePerUnit: 275, harvestDate: inDays(9), province: 'Punjab', district: 'Sheikhupura', village: 'Kamoke' }),
  H({ id: 'hv_07', farmerId: 'usr_f07', crop: 'Maize', quantity: 7000, unit: 'kg', pricePerUnit: 62, harvestDate: inDays(5), province: 'Punjab', district: 'Faisalabad', village: 'Jaranwala', grade: 'B' }),
  H({ id: 'hv_08', farmerId: 'usr_f11', crop: 'Cotton', quantity: 90, unit: 'maund', pricePerUnit: 9300, harvestDate: inDays(12), province: 'Punjab', district: 'Multan', village: 'Shujabad' }),
  H({ id: 'hv_09', farmerId: 'usr_f12', crop: 'Cotton', quantity: 2200, unit: 'kg', pricePerUnit: 235, harvestDate: inDays(7), province: 'Punjab', district: 'Vehari', village: 'Burewala', grade: 'B' }),
  H({ id: 'hv_10', farmerId: 'usr_f05', crop: 'Potato', quantity: 6500, unit: 'kg', pricePerUnit: 58, harvestDate: inDays(2), province: 'Punjab', district: 'Okara', village: 'Renala Khurd' }),
  H({ id: 'hv_11', farmerId: 'usr_f04', crop: 'Sugarcane', quantity: 180, unit: 'maund', pricePerUnit: 420, harvestDate: inDays(14), province: 'Punjab', district: 'Okara', village: 'Chak 10/2-R' }),
  H({ id: 'hv_12', farmerId: 'usr_f13', crop: 'Fruits', quantity: 1500, unit: 'kg', pricePerUnit: 190, harvestDate: inDays(3), province: 'Punjab', district: 'Bahawalnagar', village: 'Chishtian', description: 'Fresh guava and citrus mix, hand picked.' }),
  H({ id: 'hv_13', farmerId: 'usr_f13', crop: 'Vegetables', quantity: 900, unit: 'kg', pricePerUnit: 85, harvestDate: inDays(1), province: 'Punjab', district: 'Bahawalnagar', village: 'Chishtian', description: 'Tomato, okra and green chilli.' }),
  H({ id: 'hv_14', farmerId: 'usr_f14', crop: 'Wheat', quantity: 1000, unit: 'kg', pricePerUnit: 101, harvestDate: inDays(6), province: 'Punjab', district: 'Nankana Sahib', village: 'Sangla Hill' }),
  H({ id: 'hv_15', farmerId: 'usr_f01', crop: 'Rice', quantity: 800, unit: 'kg', pricePerUnit: 290, harvestDate: inDays(20), province: 'Punjab', district: 'Sahiwal', village: 'Harappa', listingStatus: 'draft', createdAt: daysAgo(1) }),
  H({ id: 'hv_16', farmerId: 'usr_f08', crop: 'Rice', quantity: 5000, unit: 'kg', pricePerUnit: 268, harvestDate: inDays(-12), province: 'Sindh', district: 'Larkana', village: 'Ratodero', listingStatus: 'sold', availability: 'sold' }),
  H({ id: 'hv_17', farmerId: 'usr_f01', crop: 'Citrus', quantity: 600, unit: 'kg', pricePerUnit: 160, harvestDate: inDays(5), province: 'Punjab', district: 'Sahiwal', village: 'Harappa', description: 'Kinnow grade A from mature trees.' }),
];

const S = (over) => ({ availability: 'available', listingStatus: 'approved', facilities: [], supportedCrops: [], transportTypes: [], serviceAreas: [], adminNote: '', createdAt: daysAgo(40), ...over });

export const seedServices = [
  S({ id: 'sv_st01', providerId: 'usr_s01', kind: 'storage', title: 'Sahiwal Cold Storage — Unit A', storageType: 'Cold storage', province: 'Punjab', district: 'Sahiwal', capacityKg: 120000, availableCapacityKg: 46000, pricePerKgPerMonth: 4.5, supportedCrops: ['Potato', 'Fruits', 'Vegetables'], facilities: ['Backup power', '24/7 security', 'Loading ramp'], description: 'Temperature controlled cold store with 24 hour monitoring.' }),
  S({ id: 'sv_st02', providerId: 'usr_s01', kind: 'storage', title: 'Central Punjab Grain Godown', storageType: 'Godown', province: 'Punjab', district: 'Sahiwal', capacityKg: 200000, availableCapacityKg: 90000, pricePerKgPerMonth: 2.5, supportedCrops: ['Wheat', 'Rice', 'Maize'], facilities: ['Fumigation', 'Weighbridge', 'Backup power'], description: 'Dry, ventilated godown beside GT Road with easy truck access.' }),
  S({ id: 'sv_st03', providerId: 'usr_s02', kind: 'storage', title: 'Chak 45 Grain Store', storageType: 'Warehouse', province: 'Punjab', district: 'Sahiwal', capacityKg: 80000, availableCapacityKg: 30000, pricePerKgPerMonth: 2.2, supportedCrops: ['Wheat', 'Rice'], facilities: ['Fumigation', 'Loading ramp'], description: 'Family godown with 24 hour chowkidar and covered loading area.' }),
  S({ id: 'sv_st04', providerId: 'usr_s02', kind: 'storage', title: 'Sahiwal Open Shed (pending)', storageType: 'Open shed', province: 'Punjab', district: 'Sahiwal', capacityKg: 60000, availableCapacityKg: 60000, pricePerKgPerMonth: 1.8, supportedCrops: ['Wheat'], listingStatus: 'pending', description: 'Open shed for short term grain storage.' }),
  S({ id: 'sv_st05', providerId: 'usr_s03', kind: 'storage', title: 'Ravi Bulk Warehouse', storageType: 'Warehouse', province: 'Punjab', district: 'Sheikhupura', capacityKg: 300000, availableCapacityKg: 180000, pricePerKgPerMonth: 1.9, supportedCrops: ['Wheat', 'Rice', 'Maize'], facilities: ['Weighbridge', 'Pest control', '24/7 security'], description: 'Large bay warehouse with drive-in access for 20 ton trucks.' }),
  S({ id: 'sv_st06', providerId: 'usr_s03', kind: 'storage', title: 'Sheikhupura Maize Silo', storageType: 'Grain silo', province: 'Punjab', district: 'Sheikhupura', capacityKg: 250000, availableCapacityKg: 210000, pricePerKgPerMonth: 2.1, supportedCrops: ['Maize', 'Wheat'], facilities: ['Moisture control', 'Weighbridge'], description: 'Steel silo with aeration fans and moisture monitoring.' }),
  S({ id: 'sv_st07', providerId: 'usr_s04', kind: 'storage', title: 'Larkana Rice Silos', storageType: 'Grain silo', province: 'Sindh', district: 'Larkana', capacityKg: 180000, availableCapacityKg: 120000, pricePerKgPerMonth: 2.0, supportedCrops: ['Rice', 'Wheat'], facilities: ['Moisture control', 'Fumigation'], description: 'Purpose built rice silos near the Larkana rice mills.' }),
  S({ id: 'sv_st08', providerId: 'usr_s04', kind: 'storage', title: 'Indus Cold Chain Depot', storageType: 'Cold storage', province: 'Sindh', district: 'Larkana', capacityKg: 90000, availableCapacityKg: 40000, pricePerKgPerMonth: 5.0, supportedCrops: ['Fruits', 'Vegetables'], facilities: ['Backup power', '24/7 security'], description: 'Cold depot for mango, banana and vegetables.' }),

  S({ id: 'sv_tr01', providerId: 'usr_t01', kind: 'transport', title: 'Mazda Truck — 5 ton', vehicleType: 'Mazda truck', province: 'Punjab', district: 'Sahiwal', capacityKg: 5000, baseFee: 3000, pricePerKm: 85, transportTypes: ['Grain haulage', 'Local delivery'], serviceAreas: ['Sahiwal', 'Okara', 'Khanewal', 'Faisalabad'], description: 'Covered Mazda with tarpaulin, driver included.' }),
  S({ id: 'sv_tr02', providerId: 'usr_t01', kind: 'transport', title: '20-ton Grain Truck', vehicleType: '20-ton truck', province: 'Punjab', district: 'Sahiwal', capacityKg: 20000, baseFee: 6000, pricePerKm: 160, transportTypes: ['Grain haulage', 'Bulk cargo', 'Long distance'], serviceAreas: ['Sahiwal', 'Okara', 'Lahore', 'Multan', 'Faisalabad'], description: 'Long body truck ideal for wheat and rice loads across Punjab.' }),
  S({ id: 'sv_tr03', providerId: 'usr_t02', kind: 'transport', title: 'Container Truck 15 ton', vehicleType: 'Container truck', province: 'Punjab', district: 'Faisalabad', capacityKg: 15000, baseFee: 5500, pricePerKm: 140, transportTypes: ['Bulk cargo', 'Long distance'], serviceAreas: ['Faisalabad', 'Jhang', 'Sargodha', 'Lahore'], description: 'Sealed container for export grade grain.' }),
  S({ id: 'sv_tr04', providerId: 'usr_t02', kind: 'transport', title: 'Shehzore Pickup — 1.5 ton', vehicleType: 'Shehzore', province: 'Punjab', district: 'Faisalabad', capacityKg: 1500, baseFee: 1500, pricePerKm: 45, transportTypes: ['Local delivery'], serviceAreas: ['Faisalabad', 'Jhang', 'Toba Tek Singh'], description: 'Small loads and market runs.' }),
  S({ id: 'sv_tr05', providerId: 'usr_t03', kind: 'transport', title: 'Indus Long Haul 22 ton', vehicleType: '20-ton truck', province: 'Sindh', district: 'Hyderabad', capacityKg: 22000, baseFee: 7000, pricePerKm: 175, transportTypes: ['Grain haulage', 'Long distance'], serviceAreas: ['Hyderabad', 'Karachi', 'Larkana', 'Sukkur'], description: 'Karachi to interior Sindh grain movement.' }),
  S({ id: 'sv_tr06', providerId: 'usr_t04', kind: 'transport', title: 'Tractor Trolley — 3 ton', vehicleType: 'Tractor trolley', province: 'Punjab', district: 'Multan', capacityKg: 3000, baseFee: 1200, pricePerKm: 40, transportTypes: ['Local delivery'], serviceAreas: ['Multan', 'Khanewal', 'Vehari'], description: 'Village to mandi trips, loading included.' }),
  S({ id: 'sv_tr07', providerId: 'usr_t04', kind: 'transport', title: 'Refrigerated Van — 2 ton', vehicleType: 'Refrigerated truck', province: 'Punjab', district: 'Multan', capacityKg: 2000, baseFee: 4000, pricePerKm: 110, transportTypes: ['Refrigerated'], serviceAreas: ['Multan', 'Bahawalpur', 'Lahore', 'Islamabad'], description: 'Temperature controlled van for fruit and vegetables.' }),
  S({ id: 'sv_tr08', providerId: 'usr_t05', kind: 'transport', title: 'Sukkur Mazda (pending)', vehicleType: 'Mazda truck', province: 'Sindh', district: 'Sukkur', capacityKg: 4000, baseFee: 2500, pricePerKm: 80, transportTypes: ['Grain haulage'], serviceAreas: ['Sukkur', 'Larkana'], listingStatus: 'pending', description: 'Recently registered transport service.' }),
];

export const seedBookings = [
  { id: 'bk_01', kind: 'storage', serviceId: 'sv_st02', serviceTitle: 'Central Punjab Grain Godown', providerId: 'usr_s01', farmerId: 'usr_f01', crop: 'Wheat', quantityKg: 5000, date: inDays(4), durationMonths: 3, estimatedCost: 37500, status: 'pending', providerNote: '', sharedPlanKey: null, createdAt: daysAgo(1) },
  { id: 'bk_02', kind: 'storage', serviceId: 'sv_st01', serviceTitle: 'Sahiwal Cold Storage — Unit A', providerId: 'usr_s01', farmerId: 'usr_f05', crop: 'Potato', quantityKg: 4000, date: inDays(6), durationMonths: 2, estimatedCost: 36000, status: 'accepted', providerNote: 'Bring stock after 10am.', sharedPlanKey: null, createdAt: daysAgo(4) },
  { id: 'bk_03', kind: 'transport', serviceId: 'sv_tr02', serviceTitle: '20-ton Grain Truck', providerId: 'usr_t01', farmerId: 'usr_f02', crop: 'Wheat', quantityKg: 8000, date: inDays(3), pickupLocation: 'Harappa', destination: 'Lahore', distanceKm: 180, estimatedCost: 34800, status: 'accepted', providerNote: 'Truck will reach at 7am.', sharedPlanKey: null, createdAt: daysAgo(2) },
  { id: 'bk_04', kind: 'transport', serviceId: 'sv_tr01', serviceTitle: 'Mazda Truck — 5 ton', providerId: 'usr_t01', farmerId: 'usr_f03', crop: 'Wheat', quantityKg: 3000, date: inDays(2), pickupLocation: 'Chichawatni', destination: 'Sahiwal', distanceKm: 45, estimatedCost: 6825, status: 'pending', providerNote: '', sharedPlanKey: null, createdAt: daysAgo(1) },
  { id: 'bk_05', kind: 'storage', serviceId: 'sv_st05', serviceTitle: 'Ravi Bulk Warehouse', providerId: 'usr_s03', farmerId: 'usr_f09', crop: 'Rice', quantityKg: 12000, date: inDays(-18), durationMonths: 2, estimatedCost: 45600, status: 'completed', providerNote: 'Stored and released.', sharedPlanKey: null, createdAt: daysAgo(30) },
  { id: 'bk_06', kind: 'transport', serviceId: 'sv_tr05', serviceTitle: 'Indus Long Haul 22 ton', providerId: 'usr_t03', farmerId: 'usr_f08', crop: 'Rice', quantityKg: 5000, date: inDays(-9), pickupLocation: 'Ratodero', destination: 'Karachi', distanceKm: 330, estimatedCost: 64750, status: 'completed', providerNote: 'Delivered on time.', sharedPlanKey: null, createdAt: daysAgo(15) },
  { id: 'bk_07', kind: 'transport', serviceId: 'sv_tr03', serviceTitle: 'Container Truck 15 ton', providerId: 'usr_t02', farmerId: 'usr_f07', crop: 'Maize', quantityKg: 7000, date: inDays(8), pickupLocation: 'Jaranwala', destination: 'Faisalabad', distanceKm: 60, estimatedCost: 13900, status: 'pending', providerNote: '', sharedPlanKey: null, createdAt: daysAgo(1) },
];

export const seedInquiries = [
  { id: 'inq_01', harvestId: 'hv_04', crop: 'Rice', farmerId: 'usr_f06', buyerId: 'usr_b01', buyerName: 'Zubair Ahmed', buyerBusiness: 'Lahore Fresh Mart', quantity: 40, offeredPrice: 7100, message: 'Need 40 maund of rice for our Lahore outlets. Can you deliver next week?', status: 'pending', reply: '', buyerPhone: '', createdAt: daysAgo(1) },
  { id: 'inq_02', harvestId: 'hv_01', crop: 'Wheat', farmerId: 'usr_f01', buyerId: 'usr_b03', buyerName: 'Faisal Mehmood', buyerBusiness: 'Faisal Traders', quantity: 100, offeredPrice: 3850, message: 'Interested in 100 maund wheat, grade A.', status: 'accepted', reply: 'Accepted, please arrange pickup.', buyerPhone: '0323-3334445', createdAt: daysAgo(6) },
  { id: 'inq_03', harvestId: 'hv_10', crop: 'Potato', farmerId: 'usr_f05', buyerId: 'usr_b04', buyerName: 'Sana Iqbal', buyerBusiness: 'Sana Foods', quantity: 3000, offeredPrice: 56, message: 'Looking for graded potatoes for our chips line.', status: 'pending', reply: '', buyerPhone: '', createdAt: daysAgo(2) },
];

export const seedNotifications = [
  { id: 'nt_01', userId: 'usr_f01', title: 'Buyer inquiry received', message: 'Faisal Traders offered PKR 3,850 per maund for your wheat listing.', type: 'inquiry', read: false, createdAt: daysAgo(1) },
  { id: 'nt_02', userId: 'usr_f01', title: 'Sell or store tip', message: 'Wheat storage costs at Central Punjab Godown are PKR 2.5/kg/month this month.', type: 'info', read: false, createdAt: daysAgo(2) },
  { id: 'nt_03', userId: 'usr_f01', title: 'Booking accepted', message: 'Central Punjab Grain Godown accepted your storage request for 5,000 kg wheat.', type: 'booking', read: true, createdAt: daysAgo(3) },
  { id: 'nt_04', userId: 'usr_f01', title: 'Account verified', message: 'Your farmer account is active. Publish a harvest to reach buyers.', type: 'account', read: true, createdAt: daysAgo(10) },
  { id: 'nt_05', userId: 'usr_b01', title: 'Farmer accepted your inquiry', message: 'Riaz Hussain accepted your offer for 40 maund of rice.', type: 'inquiry', read: false, createdAt: daysAgo(1) },
  { id: 'nt_06', userId: 'usr_b01', title: 'New wheat listings near Lahore', message: '6 new harvests were published in Punjab today.', type: 'market', read: true, createdAt: daysAgo(1) },
  { id: 'nt_07', userId: 'usr_s01', title: 'New booking request', message: 'Muhammad Aslam requested 5,000 kg of wheat storage.', type: 'booking', read: false, createdAt: daysAgo(1) },
  { id: 'nt_08', userId: 'usr_t01', title: 'New transport request', message: 'Allah Ditta needs a Mazda truck from Chichawatni to Sahiwal.', type: 'booking', read: false, createdAt: daysAgo(1) },
  { id: 'nt_09', userId: 'usr_a01', title: '2 provider registrations pending', message: 'Ihsan Cold Store and Memon Transport are waiting for review.', type: 'admin', read: false, createdAt: daysAgo(2) },
  { id: 'nt_10', userId: 'usr_a01', title: 'New listing awaiting approval', message: 'Sahiwal Open Shed was submitted for approval.', type: 'admin', read: false, createdAt: daysAgo(2) },
];

export const seedActivities = [
  { id: 'ac_01', userIds: ['usr_f01', 'usr_a01'], title: 'Harvest published', message: 'Muhammad Aslam published 300 maund of wheat in Sahiwal.', type: 'harvest', createdAt: daysAgo(1) },
  { id: 'ac_02', userIds: ['usr_a01', 'usr_s01'], title: 'Service listing approved', message: 'Central Punjab Grain Godown was approved for the marketplace.', type: 'service', createdAt: daysAgo(2) },
  { id: 'ac_03', userIds: ['usr_a01'], title: 'Provider registration approved', message: 'Ravi Agri Storage completed verification.', type: 'user', createdAt: daysAgo(3) },
  { id: 'ac_04', userIds: ['usr_b01', 'usr_f01'], title: 'Inquiry accepted', message: 'Faisal Traders and Muhammad Aslam agreed on 100 maund of wheat.', type: 'inquiry', createdAt: daysAgo(5) },
  { id: 'ac_05', userIds: ['usr_a01', 'usr_t01'], title: 'Delivery completed', message: 'Indus Long Haul completed a 5,000 kg rice delivery to Karachi.', type: 'booking', createdAt: daysAgo(6) },
  { id: 'ac_06', userIds: ['usr_f01', 'usr_f02', 'usr_f04'], title: 'Shared logistics match', message: 'Three wheat farmers near Harappa can share one 20-ton truck.', type: 'logistics', createdAt: daysAgo(2) },
];

export const seedReports = [
  { id: 'rp_01', reporterId: 'usr_b02', targetType: 'harvest', targetId: 'hv_09', reason: 'The listed quantity looks unrealistic for the harvest date given.', status: 'open', adminNote: '', createdAt: daysAgo(1) },
  { id: 'rp_02', reporterId: 'usr_f06', targetType: 'service', targetId: 'sv_st07', reason: 'This service shows capacity that was already booked last month.', status: 'resolved', adminNote: 'Provider updated the available capacity.', createdAt: daysAgo(8) },
];

export const seedRecommendations = [
  {
    id: 'rc_01', farmerId: 'usr_f01', createdAt: daysAgo(12),
    input: { province: 'Punjab', district: 'Sahiwal', soilType: 'Loam', ph: 7, nitrogen: 100, phosphorus: 45, potassium: 45, temperature: 18, humidity: 55, rainfall: 450, water: 'Medium', season: 'Rabi (Oct-Mar)' },
    recommended: { crop: 'Wheat', score: 88 }, alternatives: [{ crop: 'Potato' }, { crop: 'Vegetables' }, { crop: 'Citrus' }],
  },
];

export const buildSeed = () => ({
  users: seedUsers,
  harvests: seedHarvests,
  services: seedServices,
  bookings: seedBookings,
  inquiries: seedInquiries,
  notifications: seedNotifications,
  activities: seedActivities,
  reports: seedReports,
  recommendations: seedRecommendations,
  meta: { version: 2, createdAt: iso(new Date()) },
});
