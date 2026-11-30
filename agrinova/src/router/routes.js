// Every screen in AgriNova. Adding a page = one line here + a page module.
// Each `load` must use a literal import path so Vite can split the pages into chunks.
import { ROLES } from '../config/constants.js';

const { FARMER, BUYER, STORAGE, TRANSPORT, ADMIN } = ROLES;
const anyUser = [FARMER, BUYER, STORAGE, TRANSPORT, ADMIN];

const pub = (path, title, load, extra = {}) => ({ path, title, load, roles: null, layout: 'public', ...extra });
const app = (path, title, roles, load, extra = {}) => ({ path, title, load, roles, layout: 'app', ...extra });

export const routes = [
  // ---------------- public ----------------
  pub('/', 'Home', () => import('../pages/public/landing.js')),
  pub('/login', 'Sign in', () => import('../pages/public/login.js'), { guestOnly: true }),
  pub('/register', 'Create account', () => import('../pages/public/register.js'), { guestOnly: true }),
  pub('/register/:role', 'Create account', () => import('../pages/public/register.js'), { guestOnly: true }),
  pub('/404', 'Page not found', () => import('../pages/public/notFound.js'), { noindex: true }),
  pub('/offline', 'You are offline', () => import('../pages/public/offline.js'), { noindex: true }),
  pub('/about', 'About', () => import('../pages/public/about.js')),
  pub('/privacy', 'Privacy', () => import('../pages/public/privacy.js')),
  pub('/terms', 'Terms of use', () => import('../pages/public/terms.js')),

  // ---------------- marketplace (guests may browse) ----------------
  pub('/marketplace', 'Marketplace', () => import('../pages/marketplace/marketplace.js'), {
    layout: 'auto', group: 'Marketplace',
    meta: { description: 'Browse live wheat, rice, maize, cotton and fresh produce listings from verified Pakistani farmers. Filter by crop, district and price per kg.' },
  }),
  pub('/marketplace/:id', 'Listing details', () => import('../pages/marketplace/listingDetail.js'), { layout: 'auto', group: 'Marketplace' }),

  // ---------------- shared ----------------
  app('/notifications', 'Notifications', anyUser, () => import('../pages/shared/notifications.js'), { group: 'Account' }),
  app('/settings', 'Settings', anyUser, () => import('../pages/shared/settings.js'), { group: 'Account' }),

  // ---------------- farmer ----------------
  app('/farmer/dashboard', 'Dashboard', [FARMER], () => import('../pages/farmer/dashboard.js'), { group: 'Farmer' }),
  app('/farmer/profile', 'Farm profile', [FARMER], () => import('../pages/shared/profile.js'), { group: 'Farmer' }),
  app('/farmer/crop-recommendation', 'Crop advisor', [FARMER], () => import('../pages/farmer/cropRecommendation.js'), { group: 'Growing' }),
  app('/farmer/harvests', 'My harvests', [FARMER], () => import('../pages/farmer/harvests.js'), { group: 'Growing' }),
  app('/farmer/inquiries', 'Buyer inquiries', [FARMER], () => import('../pages/farmer/inquiries.js'), { group: 'Selling' }),
  app('/farmer/storage', 'Find storage', [FARMER], () => import('../pages/farmer/findServices.js'), { kind: 'storage', group: 'Logistics' }),
  app('/farmer/transport', 'Find transport', [FARMER], () => import('../pages/farmer/findServices.js'), { kind: 'transport', group: 'Logistics' }),
  app('/farmer/bookings', 'My bookings', [FARMER], () => import('../pages/farmer/bookings.js'), { group: 'Logistics' }),
  app('/farmer/shared-logistics', 'Shared logistics', [FARMER], () => import('../pages/farmer/sharedLogistics.js'), { group: 'Logistics' }),
  app('/farmer/calculator', 'Sell or store', [FARMER], () => import('../pages/farmer/calculator.js'), { group: 'Selling' }),

  // ---------------- buyer ----------------
  app('/buyer/dashboard', 'Dashboard', [BUYER], () => import('../pages/buyer/dashboard.js'), { group: 'Buyer' }),
  app('/buyer/inquiries', 'My inquiries', [BUYER], () => import('../pages/buyer/inquiries.js'), { group: 'Buyer' }),
  app('/buyer/profile', 'Buyer profile', [BUYER], () => import('../pages/shared/profile.js'), { group: 'Buyer' }),

  // ---------------- storage provider ----------------
  app('/storage/dashboard', 'Dashboard', [STORAGE], () => import('../pages/provider/dashboard.js'), { kind: 'storage', group: 'Storage' }),
  app('/storage/services', 'Storage services', [STORAGE], () => import('../pages/provider/services.js'), { kind: 'storage', group: 'Storage' }),
  app('/storage/bookings', 'Booking requests', [STORAGE], () => import('../pages/provider/bookings.js'), { kind: 'storage', group: 'Storage' }),
  app('/storage/profile', 'Business profile', [STORAGE], () => import('../pages/shared/profile.js'), { group: 'Storage' }),

  // ---------------- transport provider ----------------
  app('/transport/dashboard', 'Dashboard', [TRANSPORT], () => import('../pages/provider/dashboard.js'), { kind: 'transport', group: 'Transport' }),
  app('/transport/services', 'Transport services', [TRANSPORT], () => import('../pages/provider/services.js'), { kind: 'transport', group: 'Transport' }),
  app('/transport/bookings', 'Booking requests', [TRANSPORT], () => import('../pages/provider/bookings.js'), { kind: 'transport', group: 'Transport' }),
  app('/transport/profile', 'Business profile', [TRANSPORT], () => import('../pages/shared/profile.js'), { group: 'Transport' }),

  // ---------------- admin ----------------
  app('/admin/dashboard', 'Admin dashboard', [ADMIN], () => import('../pages/admin/dashboard.js'), { group: 'Admin' }),
  app('/admin/users', 'Users', [ADMIN], () => import('../pages/admin/users.js'), { group: 'People' }),
  app('/admin/registrations', 'Provider approvals', [ADMIN], () => import('../pages/admin/registrations.js'), { group: 'People' }),
  app('/admin/listings', 'Service listings', [ADMIN], () => import('../pages/admin/listings.js'), { group: 'Market' }),
  app('/admin/harvests', 'Harvest listings', [ADMIN], () => import('../pages/admin/harvests.js'), { group: 'Market' }),
  app('/admin/bookings', 'Bookings', [ADMIN], () => import('../pages/admin/bookings.js'), { group: 'Market' }),
  app('/admin/logistics', 'Shared logistics', [ADMIN], () => import('../pages/admin/logistics.js'), { group: 'Market' }),
  app('/admin/reports', 'Reports', [ADMIN], () => import('../pages/admin/reports.js'), { group: 'Market' }),
  app('/admin/activity', 'Platform activity', [ADMIN], () => import('../pages/admin/activity.js'), { group: 'Admin' }),
];
