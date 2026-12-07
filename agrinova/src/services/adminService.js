// Admin dashboard, platform-wide lists, moderation and reports.
import { request, getAll } from './api.js';

export const getOverview = () => request('/admin/overview');

export const pendingRegistrations = () => getAll('/admin/registrations', { status: 'pending' });
export const registrationsForReview = () => getAll('/admin/registrations');

export const pendingListings = () => getAll('/admin/service-listings', { status: 'pending' });
export const allServices = () => getAll('/admin/service-listings');

export const allBookings = () => getAll('/admin/bookings');
export const allHarvests = () => getAll('/admin/harvests');
export const allInquiries = () => getAll('/admin/inquiries');

export const takeDownHarvest = (harvestId, _adminId, reason = '') =>
  request(`/admin/harvests/${harvestId}/take-down`, { method: 'POST', body: { reason } });

export const listReports = () => getAll('/admin/reports');

export const reviewReport = (reportId, status, note = '') =>
  request(`/admin/reports/${reportId}/review`, { method: 'POST', body: { status, note } });

export const createReport = (_reporterId, { targetType, targetId, reason }) =>
  request('/reports', { method: 'POST', body: { targetType, targetId, reason } });
