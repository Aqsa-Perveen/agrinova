// Admin booking monitor across every provider and farmer.
import { pageHeader, statCard, sectionCard, statusBadge, emptyState, tabs } from '../../components/ui.js';
import { dataTable } from '../../components/table.js';
import { chartBox, barChart, doughnutChart, STATUS_COLOURS } from '../../components/charts.js';
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { formatPKR, formatKg, formatDate } from '../../utils/format.js';
import { PHOTOS } from '../../config/constants.js';
import { photoOf } from '../../utils/photos.js';
import * as adminService from '../../services/adminService.js';
import * as bookingService from '../../services/bookingService.js';

let filter = 'all';
let view = {};

export async function render({ user }) {
  const all = await adminService.allBookings();
  const visible = filter === 'all' ? all : all.filter((b) => b.status === filter);
  const stats = bookingService.bookingSummary(all);
  const statusKeys = ['pending', 'accepted', 'completed', 'rejected', 'cancelled'];
  view = {
    statusKeys,
    counts: statusKeys.map((s) => all.filter((b) => b.status === s).length),
    kinds: ['Storage', 'Transport'],
    kindCounts: [all.filter((b) => b.kind === 'storage').length, all.filter((b) => b.kind === 'transport').length],
  };

  return `
  ${pageHeader({
    eyebrow: 'Market',
    title: 'Booking monitor',
    subtitle: 'Every storage and transport booking on the platform, with farmer, provider, value and status.',
    photo: PHOTOS.page.dispatchDesk,
    actionsHtml: `<a class="btn btn-gold" href="/admin/logistics">${icon('route')} Shared logistics</a>
      <a class="btn btn-light" href="/admin/dashboard">${icon('grid')} Dashboard</a>`,
    stats: [
      { label: 'Total bookings', value: stats.total },
      { label: 'Open', value: stats.pending + stats.accepted },
      { label: 'Completed', value: stats.completed },
      { label: 'Booking value', value: stats.value >= 100000 ? `${(stats.value / 100000).toFixed(1)} lakh` : Math.round(stats.value) },
    ],
  })}

  <div class="grid gap-4 mt-5 sm:grid-cols-2 xl:grid-cols-4">
    ${statCard({ label: 'Pending', value: stats.pending, icon: 'clock', tone: 'gold', hint: 'Providers have not answered' })}
    ${statCard({ label: 'Accepted', value: stats.accepted, icon: 'check', hint: 'In progress' })}
    ${statCard({ label: 'Completed', value: stats.completed, icon: 'award', tone: 'blue', hint: 'Delivered or released' })}
    ${statCard({ label: 'Cancelled / rejected', value: stats.cancelled + stats.rejected, icon: 'x', tone: 'red', hint: 'Not fulfilled' })}
  </div>

  <div class="grid gap-5 mt-5 sm:grid-cols-2">
    ${sectionCard({ title: 'Bookings by status', bodyHtml: chartBox('admin-bk-status', { height: 'h-52', empty: !all.length, label: 'Bookings by status' }) })}
    ${sectionCard({ title: 'Storage vs transport', bodyHtml: chartBox('admin-bk-kind', { height: 'h-52', empty: !all.length, label: 'Bookings by type' }) })}
  </div>

  <div class="mt-4">${tabs([
    { value: 'all', label: 'All', count: all.length },
    ...statusKeys.map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1), count: all.filter((b) => b.status === s).length })),
  ], filter)}</div>

  <div class="mt-4">
    ${sectionCard({
      title: 'All bookings',
      subtitle: `${visible.length} shown`,
      padded: false,
      bodyHtml: dataTable({
        rows: visible,
        emptyHtml: emptyState({ icon: 'package', title: 'No bookings in this tab' }),
        columns: [
          { label: 'Farmer', render: (b) => `<strong>${esc(b.farmerName)}</strong><span class="block text-[11px] text-stone-500">${esc(b.farmerLocation || '')}</span>` },
          { label: 'Provider', render: (b) => `<div class="flex items-center gap-2.5"><img src="${esc(photoOf({ photos: b.servicePhotos }, b.kind === 'storage' ? PHOTOS.storage : PHOTOS.transport))}" alt="" class="w-9 h-9 rounded-lg object-cover" loading="lazy" /><div>${esc(b.providerName)}<span class="block text-[11px] text-stone-500">${esc(b.serviceTitle)}</span></div></div>` },
          { label: 'Type', render: (b) => `<span class="badge ${b.kind === 'storage' ? 'badge-green' : 'badge-blue'}">${esc(b.kind)}</span>${b.sharedPlanKey ? '<span class="badge badge-plum ml-1">shared</span>' : ''}` },
          { label: 'Load', render: (b) => `${esc(b.crop)} · ${esc(formatKg(b.quantityKg))}` },
          { label: 'Date', render: (b) => esc(formatDate(b.date)) },
          { label: 'Value', render: (b) => `<strong>${esc(formatPKR(b.estimatedCost))}</strong>` },
          { label: 'Status', render: (b) => statusBadge(b.status) },
        ],
      }),
    })}
  </div>`;
}

export function mount() {
  if (view.statusKeys?.length) doughnutChart('admin-bk-status', view.statusKeys, view.counts, view.statusKeys.map((s) => STATUS_COLOURS[s] ?? '#DDE7DA'));
  if (view.kinds?.length) barChart('admin-bk-kind', view.kinds, view.kindCounts, { label: 'Bookings', colour: '#218C45' });
}
