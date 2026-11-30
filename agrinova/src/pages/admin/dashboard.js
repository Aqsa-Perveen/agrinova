// Admin overview: platform health, approvals queue and analytics.
import { pageHeader, statCard, sectionCard, statusBadge, emptyState, tabs, banner } from '../../components/ui.js';
import { chartBox, barChart, doughnutChart, lineChart } from '../../components/charts.js';
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { formatPKR, formatKg, formatDate, timeAgo } from '../../utils/format.js';
import { PHOTOS } from '../../config/constants.js';
import * as adminService from '../../services/adminService.js';
import { listActivities } from '../../services/notificationService.js';
import { resetDemoData } from '../../services/db.js';
import { confirmDialog } from '../../components/modal.js';
import { showToast } from '../../components/toast.js';

let view = {};

export async function render() {
  const [overview, registrations, listings, bookings, reports, activities] = await Promise.all([
    adminService.getOverview(),
    Promise.resolve(adminService.pendingRegistrations()),
    Promise.resolve(adminService.pendingListings()),
    Promise.resolve(adminService.allBookings()),
    Promise.resolve(adminService.listReports()),
    listActivities({ limit: 6 }),
  ]);
  const { counts, value } = overview;
  const statusKeys = ['pending', 'accepted', 'completed', 'rejected', 'cancelled'];
  view = {
    roleLabels: ['Farmers', 'Buyers', 'Storage', 'Transport'],
    roleCounts: [counts.farmers, counts.buyers, counts.storage, counts.transport],
    statusKeys,
    statusCounts: statusKeys.map((s) => bookings.filter((b) => b.status === s).length),
    weekLabels: ['This week', 'Last week', '3 weeks ago', 'Month ago'],
    weekValues: [
      bookings.filter((b) => Date.now() - new Date(b.createdAt) < 7 * 86400000).length,
      bookings.filter((b) => Date.now() - new Date(b.createdAt) >= 7 * 86400000 && Date.now() - new Date(b.createdAt) < 14 * 86400000).length,
      bookings.filter((b) => Date.now() - new Date(b.createdAt) >= 14 * 86400000 && Date.now() - new Date(b.createdAt) < 21 * 86400000).length,
      bookings.filter((b) => Date.now() - new Date(b.createdAt) >= 21 * 86400000).length,
    ],
  };
  const openReports = reports.filter((r) => r.status === 'open');

  return `
  ${pageHeader({
    eyebrow: 'Administrator',
    title: 'Platform control centre',
    subtitle: 'Approve providers and service listings, monitor the marketplace and keep every booking accountable.',
    photo: PHOTOS.page.controlRoom,
    actionsHtml: `<a class="btn btn-gold" href="/admin/registrations">${icon('shield')} Approvals (${counts.pendingRegistrations + counts.pendingListings})</a>
      <a class="btn btn-light" href="/admin/reports">${icon('alert')} Reports (${openReports.length})</a>
      <button class="btn btn-light" data-reset-admin>${icon('refresh')} Reset demo</button>`,
    stats: [
      { label: 'Registered users', value: counts.users },
      { label: 'Live listings', value: counts.listings + counts.harvests },
      { label: 'Pending approvals', value: counts.pendingRegistrations + counts.pendingListings },
      { label: 'Booking value', value: value.bookingValue >= 100000 ? `${(value.bookingValue / 100000).toFixed(1)} lakh` : Math.round(value.bookingValue) },
    ],
  })}

  ${counts.pendingRegistrations + counts.pendingListings > 0 ? `<div class="mt-5">${banner({
    tone: 'amber', iconName: 'clock',
    title: `${counts.pendingRegistrations} provider registration(s) and ${counts.pendingListings} listing(s) need a decision`,
    text: 'Providers cannot receive bookings until both their registration and each listing are approved.',
    actionHtml: '<a class="btn btn-outline btn-sm" href="/admin/registrations">Review now</a>',
  })}</div>` : ''}

  <div class="grid gap-4 mt-5 sm:grid-cols-2 xl:grid-cols-4">
    ${statCard({ label: 'Farmers', value: counts.farmers, icon: 'sprout', hint: 'Registered farm accounts', href: '/admin/users' })}
    ${statCard({ label: 'Buyers', value: counts.buyers, icon: 'basket', tone: 'gold', hint: 'Active sourcing accounts', href: '/admin/users' })}
    ${statCard({ label: 'Providers', value: counts.storage + counts.transport, icon: 'warehouse', tone: 'blue', hint: `${counts.storage} storage · ${counts.transport} transport`, href: '/admin/registrations' })}
    ${statCard({ label: 'Pending bookings', value: counts.pendingBookings, icon: 'package', tone: 'plum', hint: 'Awaiting provider response', href: '/admin/bookings' })}
  </div>

  <div class="grid gap-5 mt-5 xl:grid-cols-[1.55fr_1fr]">
    <div class="space-y-5">
      <div class="grid gap-5 sm:grid-cols-2">
        ${sectionCard({ title: 'Registered users by role', bodyHtml: chartBox('admin-role-chart', { height: 'h-56', label: 'Users by role' }) })}
        ${sectionCard({ title: 'Booking pipeline', bodyHtml: chartBox('admin-status-chart', { height: 'h-56', label: 'Bookings by status' }) })}
      </div>

      ${sectionCard({
        title: 'Provider registrations waiting for review',
        subtitle: 'Level 1 approval — verify the business before it can list services',
        actionsHtml: '<a class="btn btn-outline btn-sm" href="/admin/registrations">All approvals</a>',
        padded: false,
        bodyHtml: registrations.length ? `<div class="divide-y divide-[#F0F2EC]">${registrations.slice(0, 4).map((u) => `
          <div class="flex flex-wrap items-center gap-3 px-4 py-3">
            <span class="stat-ico">${icon(u.role === 'storage_provider' ? 'warehouse' : 'truck')}</span>
            <div class="min-w-0 flex-1">
              <div class="text-[13px] font-extrabold text-forest">${esc(u.businessName || u.fullName)}</div>
              <div class="text-[12px] text-stone-500">${esc(u.fullName)} · ${esc(u.district)}, ${esc(u.province)} · ${esc(u.phone)}</div>
            </div>
            ${statusBadge(u.registrationStatus)}
            <a class="btn btn-sm btn-outline" href="/admin/registrations">Review</a>
          </div>`).join('')}</div>`
          : emptyState({ icon: 'shield', title: 'No provider registrations waiting', text: 'Every provider has been reviewed.' }),
      })}

      ${sectionCard({
        title: 'Service listings waiting for approval',
        subtitle: 'Level 2 approval — listings are private until approved',
        actionsHtml: '<a class="btn btn-outline btn-sm" href="/admin/listings">All listings</a>',
        padded: false,
        bodyHtml: listings.length ? `<div class="divide-y divide-[#F0F2EC]">${listings.slice(0, 4).map((s) => `
          <div class="flex flex-wrap items-center gap-3 px-4 py-3">
            <span class="stat-ico gold">${icon(s.kind === 'storage' ? 'warehouse' : 'truck')}</span>
            <div class="min-w-0 flex-1">
              <div class="text-[13px] font-extrabold text-forest">${esc(s.title)}</div>
              <div class="text-[12px] text-stone-500">${esc(s.providerName)} · ${esc(s.district)} · ${esc(formatKg(s.capacityKg))}</div>
            </div>
            <a class="btn btn-sm btn-primary" href="/admin/listings">Review</a>
          </div>`).join('')}</div>`
          : emptyState({ icon: 'layers', title: 'No listings waiting', text: 'All submitted services have been reviewed.' }),
      })}

      ${sectionCard({
        title: 'Marketplace bookings monitor',
        actionsHtml: '<a class="btn btn-outline btn-sm" href="/admin/bookings">All bookings</a>',
        padded: false,
        bodyHtml: bookings.length ? `<div class="table-wrap" style="border-radius:0"><table class="data">
          <thead><tr><th>Farmer</th><th>Service</th><th>Type</th><th>Value</th><th>Date</th><th>Status</th></tr></thead>
          <tbody>${bookings.slice(0, 6).map((b) => `<tr>
            <td><strong>${esc(b.farmerName)}</strong><span class="block text-[11px] text-stone-400">${esc(b.providerName)}</span></td>
            <td>${esc(b.serviceTitle)}</td>
            <td>${esc(b.kind)}</td>
            <td>${esc(formatPKR(b.estimatedCost))}</td>
            <td>${esc(formatDate(b.date))}</td>
            <td>${statusBadge(b.status)}</td></tr>`).join('')}</tbody></table></div>`
          : emptyState({ icon: 'package', title: 'No bookings yet' }),
      })}
    </div>

    <aside class="space-y-5">
      ${sectionCard({
        title: 'Platform health',
        bodyHtml: `
          <div class="space-y-3">
            ${[['Farmers', counts.farmers, '#218C45'], ['Buyers', counts.buyers, '#F4C542'], ['Storage providers', counts.storage, '#3B7BBF'], ['Transport providers', counts.transport, '#65B741']].map(([label, n, colour]) => `
              <div class="flex items-center justify-between text-[12px]">
                <span class="flex items-center gap-2 text-stone-600"><span style="width:8px;height:8px;border-radius:50%;background:${colour};display:inline-block"></span>${esc(label)}</span>
                <strong class="text-forest">${n}</strong>
              </div>`).join('')}
            <div class="h-px bg-[#EEF0E9] my-1"></div>
            <div class="flex items-center justify-between text-[12px]"><span class="text-stone-600">Suspended accounts</span><strong class="text-forest">${counts.suspended}</strong></div>
            <div class="flex items-center justify-between text-[12px]"><span class="text-stone-600">Produces on market</span><strong class="text-forest">${formatKg(value.marketplaceKg)}</strong></div>
            <div class="flex items-center justify-between text-[12px]"><span class="text-stone-600">Booking value</span><strong class="text-forest">${esc(formatPKR(value.bookingValue))}</strong></div>
          </div>`,
      })}
      ${sectionCard({
        title: 'Open reports',
        actionsHtml: '<a class="btn btn-ghost btn-sm" href="/admin/reports">All</a>',
        bodyHtml: openReports.length ? openReports.slice(0, 3).map((r) => `
          <div class="py-2 border-b border-[#F0F2EC] last:border-0">
            <div class="text-[12px] font-bold text-forest">${esc(r.targetType)}: ${esc(r.targetLabel)}</div>
            <div class="text-[11px] text-stone-500 leading-snug">${esc(r.reason)}</div>
            <div class="text-[10px] text-stone-400 mt-0.5">by ${esc(r.reporterName)} · ${esc(timeAgo(r.createdAt))}</div>
          </div>`).join('') : emptyState({ icon: 'check', title: 'No open reports' }),
      })}
      ${sectionCard({
        title: 'Platform activity',
        actionsHtml: '<a class="btn btn-ghost btn-sm" href="/admin/activity">All</a>',
        bodyHtml: activities.length ? activities.slice(0, 5).map((a) => `
          <div class="flex gap-2.5 py-2 border-b border-[#F0F2EC] last:border-0">
            <span class="feed-ico">${icon('activity', 'w-4 h-4')}</span>
            <div class="min-w-0"><div class="text-[12px] font-bold text-forest">${esc(a.title)}</div>
            <div class="text-[11px] text-stone-500 leading-snug">${esc(a.message)}</div>
            <div class="text-[10px] text-stone-400 mt-0.5">${esc(a.when)}</div></div>
          </div>`).join('') : emptyState({ icon: 'activity', title: 'No activity' }),
      })}
      ${sectionCard({ title: 'Quick links', bodyHtml: `
        <div class="grid grid-cols-2 gap-2">
          ${[['/admin/users', 'Users', 'users'], ['/admin/harvests', 'Harvests', 'wheat'], ['/admin/logistics', 'Logistics', 'route'], ['/admin/activity', 'Activity', 'activity']].map(([href, label, ico]) => `
            <a href="${href}" class="card card-hover p-3 flex items-center gap-2 no-underline">
              <span class="stat-ico" style="width:32px;height:32px">${icon(ico, 'w-4 h-4')}</span>
              <span class="text-[12px] font-bold text-forest">${label}</span>
            </a>`).join('')}
        </div>` })}
    </aside>
  </div>`;
}

export function mount({ root, refresh }) {
  if (view.roleLabels) barChart('admin-role-chart', view.roleLabels, view.roleCounts, { label: 'Users', colour: '#218C45' });
  if (view.statusCounts) doughnutChart('admin-status-chart', view.statusKeys, view.statusCounts);
  if (view.weekValues) lineChart('admin-booking-trend', view.weekLabels, view.weekValues, { label: 'Bookings' });

  root.addEventListener('click', async (event) => {
    if (!event.target.closest('[data-reset-admin]')) return;
    const ok = await confirmDialog({ title: 'Reset demo data?', message: 'Restores the original sample users, harvests and bookings.', confirmText: 'Reset data', danger: true });
    if (!ok) return;
    resetDemoData();
    showToast('Demo data restored.');
    refresh();
  });
}
