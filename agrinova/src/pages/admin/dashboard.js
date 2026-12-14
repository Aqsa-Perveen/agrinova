// Admin overview: platform health, approvals queue and analytics.
import { pageHeader, statCard, sectionCard, statusBadge, emptyState, tabs, banner } from '../../components/ui.js';
import { chartBox, barChart, doughnutChart, lineChart } from '../../components/charts.js';
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { formatPKR, formatKg, formatDate, timeAgo } from '../../utils/format.js';
import { PHOTOS } from '../../config/constants.js';
import * as adminService from '../../services/adminService.js';
import { listActivities } from '../../services/notificationService.js';
import { t } from '../../services/language.js';

let view = {};

export async function render() {
  const [overview, registrations, listings, bookings, reports, activities] = await Promise.all([
    adminService.getOverview(),
    adminService.pendingRegistrations(),
    adminService.pendingListings(),
    adminService.allBookings(),
    adminService.listReports(),
    listActivities({ limit: 6 }),
  ]);
  const { counts, value } = overview;
  const statusKeys = ['pending', 'accepted', 'completed', 'rejected', 'cancelled'];
  view = {
    roleLabels: [t('Farmers'), t('Buyers'), t('Storage'), t('Transport')],
    roleCounts: [counts.farmers, counts.buyers, counts.storage, counts.transport],
    statusKeys,
    statusCounts: statusKeys.map((s) => bookings.filter((b) => b.status === s).length),
    weekLabels: [t('This week'), t('Last week'), t('3 weeks ago'), t('Month ago')],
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
    eyebrow: t('Administrator'),
    title: t('Platform control centre'),
    subtitle: t('Approve providers and service listings, monitor the marketplace and keep every booking accountable.'),
    photo: PHOTOS.page.controlRoom,
    actionsHtml: `<a class="btn btn-gold" href="/admin/registrations">${icon('shield')} ${esc(t('Approvals'))} (${counts.pendingRegistrations + counts.pendingListings})</a>
      <a class="btn btn-light" href="/admin/reports">${icon('alert')} ${esc(t('Reports'))} (${openReports.length})</a>
      <a class="btn btn-light" href="/admin/activity">${icon('activity')} ${esc(t('Activity'))}</a>`,
    stats: [
      { label: t('Registered users'), value: counts.users },
      { label: t('Live listings'), value: counts.listings + counts.harvests },
      { label: t('Pending approvals'), value: counts.pendingRegistrations + counts.pendingListings },
      { label: t('Booking value'), value: value.bookingValue >= 100000 ? `${(value.bookingValue / 100000).toFixed(1)} ${t('lakh')}` : Math.round(value.bookingValue) },
    ],
  })}

  ${counts.pendingRegistrations + counts.pendingListings > 0 ? `<div class="mt-5">${banner({
    tone: 'amber', iconName: 'clock',
    title: t('{regs} provider registration(s) and {listings} listing(s) need a decision', { regs: counts.pendingRegistrations, listings: counts.pendingListings }),
    text: t('Providers cannot receive bookings until both their registration and each listing are approved.'),
    actionHtml: `<a class="btn btn-outline btn-sm" href="/admin/registrations">${esc(t('Review now'))}</a>`,
  })}</div>` : ''}

  <div class="grid gap-4 mt-5 sm:grid-cols-2 xl:grid-cols-4">
    ${statCard({ label: t('Farmers'), value: counts.farmers, icon: 'sprout', hint: t('Registered farm accounts'), href: '/admin/users' })}
    ${statCard({ label: t('Buyers'), value: counts.buyers, icon: 'basket', tone: 'gold', hint: t('Active sourcing accounts'), href: '/admin/users' })}
    ${statCard({ label: t('Providers'), value: counts.storage + counts.transport, icon: 'warehouse', tone: 'blue', hint: t('{storage} storage · {transport} transport', { storage: counts.storage, transport: counts.transport }), href: '/admin/registrations' })}
    ${statCard({ label: t('Pending bookings'), value: counts.pendingBookings, icon: 'package', tone: 'plum', hint: t('Awaiting provider response'), href: '/admin/bookings' })}
  </div>

  <div class="grid gap-5 mt-5 xl:grid-cols-[1.55fr_1fr]">
    <div class="space-y-5">
      <div class="grid gap-5 sm:grid-cols-2">
        ${sectionCard({ title: t('Registered users by role'), bodyHtml: chartBox('admin-role-chart', { height: 'h-56', label: t('Users by role') }) })}
        ${sectionCard({ title: t('Booking pipeline'), bodyHtml: chartBox('admin-status-chart', { height: 'h-56', label: t('Bookings by status') }) })}
      </div>

      ${sectionCard({
        title: t('Provider registrations waiting for review'),
        subtitle: t('Level 1 approval — verify the business before it can list services'),
        actionsHtml: `<a class="btn btn-outline btn-sm" href="/admin/registrations">${esc(t('All approvals'))}</a>`,
        padded: false,
        bodyHtml: registrations.length ? `<div class="divide-y divide-[#F0F2EC]">${registrations.slice(0, 4).map((u) => `
          <div class="flex flex-wrap items-center gap-3 px-4 py-3">
            <span class="stat-ico">${icon(u.role === 'storage_provider' ? 'warehouse' : 'truck')}</span>
            <div class="min-w-0 flex-1">
              <div class="text-[13px] font-extrabold text-forest">${esc(u.businessName || u.fullName)}</div>
              <div class="text-[12px] text-stone-500">${esc(u.fullName)} · ${esc(u.district)}, ${esc(u.province)} · ${esc(u.phone)}</div>
            </div>
            ${statusBadge(u.registrationStatus, t(u.registrationStatus))}
            <a class="btn btn-sm btn-outline" href="/admin/registrations">${esc(t('Review'))}</a>
          </div>`).join('')}</div>`
          : emptyState({ icon: 'shield', title: t('No provider registrations waiting'), text: t('Every provider has been reviewed.') }),
      })}

      ${sectionCard({
        title: t('Service listings waiting for approval'),
        subtitle: t('Level 2 approval — listings are private until approved'),
        actionsHtml: `<a class="btn btn-outline btn-sm" href="/admin/listings">${esc(t('All listings'))}</a>`,
        padded: false,
        bodyHtml: listings.length ? `<div class="divide-y divide-[#F0F2EC]">${listings.slice(0, 4).map((s) => `
          <div class="flex flex-wrap items-center gap-3 px-4 py-3">
            <span class="stat-ico gold">${icon(s.kind === 'storage' ? 'warehouse' : 'truck')}</span>
            <div class="min-w-0 flex-1">
              <div class="text-[13px] font-extrabold text-forest">${esc(s.title)}</div>
              <div class="text-[12px] text-stone-500">${esc(s.providerName)} · ${esc(s.district)} · ${esc(formatKg(s.capacityKg))}</div>
            </div>
            <a class="btn btn-sm btn-primary" href="/admin/listings">${esc(t('Review'))}</a>
          </div>`).join('')}</div>`
          : emptyState({ icon: 'layers', title: t('No listings waiting'), text: t('All submitted services have been reviewed.') }),
      })}

      ${sectionCard({
        title: t('Marketplace bookings monitor'),
        actionsHtml: `<a class="btn btn-outline btn-sm" href="/admin/bookings">${esc(t('All bookings'))}</a>`,
        padded: false,
        bodyHtml: bookings.length ? `<div class="table-wrap" style="border-radius:0"><table class="data">
          <thead><tr><th>${esc(t('Farmer'))}</th><th>${esc(t('Service'))}</th><th>${esc(t('Type'))}</th><th>${esc(t('Value'))}</th><th>${esc(t('Date'))}</th><th>${esc(t('Status'))}</th></tr></thead>
          <tbody>${bookings.slice(0, 6).map((b) => `<tr>
            <td><strong>${esc(b.farmerName)}</strong><span class="block text-[11px] text-stone-400">${esc(b.providerName)}</span></td>
            <td>${esc(b.serviceTitle)}</td>
            <td>${esc(t(b.kind))}</td>
            <td>${esc(formatPKR(b.estimatedCost))}</td>
            <td>${esc(formatDate(b.date))}</td>
            <td>${statusBadge(b.status, t(b.status))}</td></tr>`).join('')}</tbody></table></div>`
          : emptyState({ icon: 'package', title: t('No bookings yet') }),
      })}
    </div>

    <aside class="space-y-5">
      ${sectionCard({
        title: t('Platform health'),
        bodyHtml: `
          <div class="space-y-3">
            ${[[t('Farmers'), counts.farmers, '#218C45'], [t('Buyers'), counts.buyers, '#F4C542'], [t('Storage providers'), counts.storage, '#3B7BBF'], [t('Transport providers'), counts.transport, '#65B741']].map(([label, n, colour]) => `
              <div class="flex items-center justify-between text-[12px]">
                <span class="flex items-center gap-2 text-stone-600"><span style="width:8px;height:8px;border-radius:50%;background:${colour};display:inline-block"></span>${esc(label)}</span>
                <strong class="text-forest">${n}</strong>
              </div>`).join('')}
            <div class="h-px bg-[#EEF0E9] my-1"></div>
            <div class="flex items-center justify-between text-[12px]"><span class="text-stone-600">${esc(t('Suspended accounts'))}</span><strong class="text-forest">${counts.suspended}</strong></div>
            <div class="flex items-center justify-between text-[12px]"><span class="text-stone-600">${esc(t('Produces on market'))}</span><strong class="text-forest">${formatKg(value.marketplaceKg)}</strong></div>
            <div class="flex items-center justify-between text-[12px]"><span class="text-stone-600">${esc(t('Booking value'))}</span><strong class="text-forest">${esc(formatPKR(value.bookingValue))}</strong></div>
          </div>`,
      })}
      ${sectionCard({
        title: t('Open reports'),
        actionsHtml: `<a class="btn btn-ghost btn-sm" href="/admin/reports">${esc(t('All'))}</a>`,
        bodyHtml: openReports.length ? openReports.slice(0, 3).map((r) => `
          <div class="py-2 border-b border-[#F0F2EC] last:border-0">
            <div class="text-[12px] font-bold text-forest">${esc(r.targetType)}: ${esc(r.targetLabel)}</div>
            <div class="text-[11px] text-stone-500 leading-snug">${esc(r.reason)}</div>
            <div class="text-[10px] text-stone-400 mt-0.5">${esc(t('by {name}', { name: r.reporterName }))} · ${esc(timeAgo(r.createdAt))}</div>
          </div>`).join('') : emptyState({ icon: 'check', title: t('No open reports') }),
      })}
      ${sectionCard({
        title: t('Platform activity'),
        actionsHtml: `<a class="btn btn-ghost btn-sm" href="/admin/activity">${esc(t('All'))}</a>`,
        bodyHtml: activities.length ? activities.slice(0, 5).map((a) => `
          <div class="flex gap-2.5 py-2 border-b border-[#F0F2EC] last:border-0">
            <span class="feed-ico">${icon('activity', 'w-4 h-4')}</span>
            <div class="min-w-0"><div class="text-[12px] font-bold text-forest">${esc(a.title)}</div>
            <div class="text-[11px] text-stone-500 leading-snug">${esc(a.message)}</div>
            <div class="text-[10px] text-stone-400 mt-0.5">${esc(a.when)}</div></div>
          </div>`).join('') : emptyState({ icon: 'activity', title: t('No activity') }),
      })}
      ${sectionCard({ title: t('Quick links'), bodyHtml: `
        <div class="grid grid-cols-2 gap-2">
          ${[['/admin/users', t('Users'), 'users'], ['/admin/harvests', t('Harvests'), 'wheat'], ['/admin/logistics', t('Logistics'), 'route'], ['/admin/activity', t('Activity'), 'activity']].map(([href, label, ico]) => `
            <a href="${href}" class="card card-hover p-3 flex items-center gap-2 no-underline">
              <span class="stat-ico" style="width:32px;height:32px">${icon(ico, 'w-4 h-4')}</span>
              <span class="text-[12px] font-bold text-forest">${label}</span>
            </a>`).join('')}
        </div>` })}
    </aside>
  </div>`;
}

export function mount() {
  if (view.roleLabels) barChart('admin-role-chart', view.roleLabels, view.roleCounts, { label: t('Users'), colour: '#218C45' });
  if (view.statusCounts) doughnutChart('admin-status-chart', view.statusKeys.map((s) => t(s)), view.statusCounts);
  if (view.weekValues) lineChart('admin-booking-trend', view.weekLabels, view.weekValues, { label: t('Bookings') });
}
