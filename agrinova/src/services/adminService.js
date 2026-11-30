// Aggregated numbers and moderation actions for the admin dashboard.
import { db } from './db.js';
import { push, pushActivity } from './notificationService.js';

const byRole = (role) => db.users.where((u) => u.role === role);

export async function getOverview() {
  const users = db.users.all();
  const harvests = db.harvests.all();
  const services = db.services.all();
  const bookings = db.bookings.all();
  const inquiries = db.inquiries.all();
  return {
    counts: {
      users: users.length,
      farmers: byRole('farmer').length,
      buyers: byRole('buyer').length,
      storage: byRole('storage_provider').length,
      transport: byRole('transport_provider').length,
      admins: byRole('admin').length,
      suspended: users.filter((u) => u.active === false).length,
      harvests: harvests.filter((h) => h.listingStatus === 'published').length,
      listings: services.filter((s) => s.listingStatus === 'approved').length,
      pendingRegistrations: users.filter((u) => ['storage_provider', 'transport_provider'].includes(u.role) && u.registrationStatus === 'pending').length,
      pendingListings: services.filter((s) => s.listingStatus === 'pending').length,
      pendingBookings: bookings.filter((b) => b.status === 'pending').length,
      openReports: db.reports.where((r) => r.status === 'open').length,
      inquiries: inquiries.length,
    },
    value: {
      marketplaceKg: db.harvests.where((h) => h.listingStatus === 'published').reduce((s, h) => s + (h.quantityKg ?? 0), 0),
      bookingValue: bookings.filter((b) => b.status !== 'cancelled').reduce((s, b) => s + (b.estimatedCost ?? 0), 0),
    },
  };
}

export const pendingRegistrations = () =>
  db.users.where((u) => ['storage_provider', 'transport_provider'].includes(u.role) && u.registrationStatus === 'pending');

export const pendingListings = () =>
  db.services.where((s) => s.listingStatus === 'pending')
    .map((s) => ({ ...s, providerName: db.users.find(s.providerId)?.businessName ?? 'Provider' }));

export const allBookings = () =>
  db.bookings.all()
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map((b) => ({
      ...b,
      farmerName: db.users.find(b.farmerId)?.fullName ?? b.farmerName,
      providerName: db.users.find(b.providerId)?.businessName ?? 'Provider',
      servicePhotos: db.services.find(b.serviceId)?.photos ?? [],
    }));

export const allHarvests = () =>
  db.harvests.all().map((h) => ({ ...h, farmerName: db.users.find(h.farmerId)?.fullName ?? 'Farmer' }));

export const allServices = () =>
  db.services.all().map((s) => ({ ...s, providerName: db.users.find(s.providerId)?.businessName ?? 'Provider' }));

export const allInquiries = () =>
  db.inquiries.all().map((q) => ({ ...q, farmerName: db.users.find(q.farmerId)?.fullName ?? 'Farmer' }));

export const registrationsForReview = () =>
  db.users.where((u) => ['storage_provider', 'transport_provider'].includes(u.role))
    .sort((a, b) => (a.registrationStatus === 'pending' ? -1 : 1) - (b.registrationStatus === 'pending' ? -1 : 1));

export async function takeDownHarvest(harvestId, adminId, reason = '') {
  const harvest = db.harvests.find(harvestId);
  if (!harvest) throw new Error('Harvest not found.');
  db.harvests.update(harvestId, { listingStatus: 'draft', availability: 'available', adminNote: reason });
  push(harvest.farmerId, {
    title: 'Listing taken down',
    message: `Your ${harvest.crop} listing was taken down by an administrator.${reason ? ' Reason: ' + reason : ''}`,
    type: 'admin',
  });
  pushActivity({ userIds: [adminId, harvest.farmerId], title: 'Harvest taken down', message: `A ${harvest.crop} listing was removed from the marketplace.`, type: 'harvest' });
  return true;
}

// ------------------------------------------------------------------ reports
export async function createReport(reporterId, { targetType, targetId, reason }) {
  if (String(reason ?? '').trim().length < 10) throw new Error('Please describe the problem in at least 10 characters.');
  const report = db.reports.insert({ reporterId, targetType, targetId, reason: reason.trim(), status: 'open', adminNote: '' });
  db.users.where((u) => u.role === 'admin').forEach((admin) => push(admin.id, {
    title: 'New marketplace report',
    message: `A ${targetType} was reported: ${reason.trim().slice(0, 70)}…`,
    type: 'admin',
  }));
  return report;
}

export const listReports = () =>
  db.reports.all()
    .sort((a, b) => (a.status === 'open' ? -1 : 1) - (b.status === 'open' ? -1 : 1))
    .map((r) => {
      const target = r.targetType === 'harvest' ? db.harvests.find(r.targetId) : db.services.find(r.targetId);
      return {
        ...r,
        reporterName: db.users.find(r.reporterId)?.fullName ?? 'User',
        targetLabel: target?.title ?? target?.crop ?? r.targetId,
        targetOwner: db.users.find(target?.farmerId ?? target?.providerId)?.fullName ?? '—',
      };
    });

export async function reviewReport(reportId, status, note, adminId) {
  const report = db.reports.find(reportId);
  if (!report) throw new Error('Report not found.');
  const updated = db.reports.update(reportId, { status, adminNote: note ?? '' });
  push(report.reporterId, {
    title: `Report ${status}`,
    message: `Your report was reviewed by AgriNova support.${note ? ' ' + note : ''}`,
    type: 'admin',
  });
  pushActivity({ userIds: [adminId, report.reporterId], title: `Report ${status}`, message: `A ${report.targetType} report was marked ${status}.`, type: 'admin' });
  return updated;
}
