// Role menus and access rules. One place decides who may open which page and
// which links are shown - unauthorised links are never rendered.
import { ROLE_HOME, ROLE_LABELS } from '../config/constants.js';

export const MENUS = {
  farmer: [
    { label: 'Overview', items: [
      { href: '/farmer/dashboard', label: 'Dashboard', icon: 'grid' },
      { href: '/farmer/profile', label: 'My farm profile', icon: 'user' },
    ] },
    { label: 'Growing', items: [
      { href: '/farmer/crop-recommendation', label: 'Crop advisor', icon: 'sprout' },
      { href: '/farmer/harvests', label: 'My harvests', icon: 'wheat' },
    ] },
    { label: 'Selling', items: [
      { href: '/farmer/inquiries', label: 'Buyer inquiries', icon: 'inbox' },
      { href: '/farmer/calculator', label: 'Sell or store', icon: 'scale' },
    ] },
    { label: 'Logistics', items: [
      { href: '/farmer/storage', label: 'Find storage', icon: 'warehouse' },
      { href: '/farmer/transport', label: 'Find transport', icon: 'truck' },
      { href: '/farmer/bookings', label: 'My bookings', icon: 'package' },
      { href: '/farmer/shared-logistics', label: 'Shared logistics', icon: 'route' },
    ] },
  ],
  buyer: [
    { label: 'Overview', items: [
      { href: '/buyer/dashboard', label: 'Dashboard', icon: 'grid' },
      { href: '/buyer/profile', label: 'Buyer profile', icon: 'user' },
    ] },
    { label: 'Sourcing', items: [
      { href: '/marketplace', label: 'Marketplace', icon: 'basket' },
      { href: '/buyer/inquiries', label: 'My inquiries', icon: 'inbox' },
    ] },
  ],
  storage_provider: [
    { label: 'Overview', items: [
      { href: '/storage/dashboard', label: 'Dashboard', icon: 'grid' },
      { href: '/storage/profile', label: 'Business profile', icon: 'building' },
    ] },
    { label: 'My business', items: [
      { href: '/storage/services', label: 'Storage services', icon: 'warehouse' },
      { href: '/storage/bookings', label: 'Booking requests', icon: 'inbox' },
    ] },
  ],
  transport_provider: [
    { label: 'Overview', items: [
      { href: '/transport/dashboard', label: 'Dashboard', icon: 'grid' },
      { href: '/transport/profile', label: 'Business profile', icon: 'building' },
    ] },
    { label: 'My business', items: [
      { href: '/transport/services', label: 'Transport services', icon: 'truck' },
      { href: '/transport/bookings', label: 'Booking requests', icon: 'inbox' },
    ] },
  ],
  admin: [
    { label: 'Overview', items: [
      { href: '/admin/dashboard', label: 'Admin dashboard', icon: 'grid' },
      { href: '/admin/activity', label: 'Platform activity', icon: 'activity' },
    ] },
    { label: 'People', items: [
      { href: '/admin/users', label: 'Users', icon: 'users' },
      { href: '/admin/registrations', label: 'Provider approvals', icon: 'shield' },
    ] },
    { label: 'Market', items: [
      { href: '/admin/listings', label: 'Service listings', icon: 'layers' },
      { href: '/admin/harvests', label: 'Harvest listings', icon: 'wheat' },
      { href: '/admin/bookings', label: 'Bookings', icon: 'package' },
      { href: '/admin/logistics', label: 'Shared logistics', icon: 'route' },
      { href: '/admin/reports', label: 'Reports', icon: 'alert' },
    ] },
  ],
};

export const SHARED_LINKS = [
  { href: '/marketplace', label: 'Marketplace', icon: 'basket' },
  { href: '/notifications', label: 'Notifications', icon: 'bell' },
  { href: '/settings', label: 'Settings', icon: 'settings' },
];

export const menuFor = (role) => MENUS[role] ?? [];

export const flattenMenu = (role) => menuFor(role).flatMap((group) => group.items);

export const canAccess = (route, user) => {
  if (!route.roles) return true;
  if (!user) return false;
  return route.roles.includes(user.role);
};

export const homeFor = (user) => (user ? ROLE_HOME[user.role] : '/');

export const roleLabel = (role) => ROLE_LABELS[role] ?? 'User';
