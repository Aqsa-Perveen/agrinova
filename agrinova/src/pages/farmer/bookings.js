// All of a farmer's storage and transport bookings in one place.
import { pageHeader, statCard, sectionCard, statusBadge, emptyState, tabs } from '../../components/ui.js';
import { dataTable, actionButtons } from '../../components/table.js';
import { confirmDialog } from '../../components/modal.js';
import { showToast, toastError } from '../../components/toast.js';
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { formatPKR, formatKg, formatDate } from '../../utils/format.js';
import { PHOTOS } from '../../config/constants.js';
import { photoOf } from '../../utils/photos.js';
import * as bookingService from '../../services/bookingService.js';

let filter = 'all';

export async function render({ user }) {
  const rows = await bookingService.listForFarmer(user.id);
  const stats = bookingService.bookingSummary(rows);
  const visible = filter === 'all' ? rows : filter === 'open'
    ? rows.filter((b) => ['pending', 'accepted'].includes(b.status))
    : rows.filter((b) => b.status === filter);

  return `
  ${pageHeader({
    eyebrow: 'Logistics',
    title: 'My bookings',
    subtitle: 'Every storage and transport request, with the provider answer and estimated cost. Cancel anything that is still open.',
    photo: PHOTOS.page.loading,
    actionsHtml: `<a class="btn btn-gold" href="/farmer/storage">${icon('warehouse')} Find storage</a>
      <a class="btn btn-light" href="/farmer/transport">${icon('truck')} Find transport</a>`,
    stats: [
      { label: 'Total bookings', value: stats.total },
      { label: 'Waiting for provider', value: stats.pending },
      { label: 'Accepted', value: stats.accepted },
      { label: 'Estimated value', value: stats.value >= 100000 ? `${(stats.value / 100000).toFixed(1)} lakh` : Math.round(stats.value) },
    ],
  })}

  <div class="grid gap-4 mt-5 sm:grid-cols-2 xl:grid-cols-4">
    ${statCard({ label: 'Pending', value: stats.pending, icon: 'clock', tone: 'gold', hint: 'Awaiting provider reply' })}
    ${statCard({ label: 'Accepted', value: stats.accepted, icon: 'check', hint: 'Confirmed by the provider' })}
    ${statCard({ label: 'Completed', value: stats.completed, icon: 'award', tone: 'blue', hint: 'Delivered or released' })}
    ${statCard({ label: 'Cancelled / rejected', value: stats.cancelled + stats.rejected, icon: 'x', tone: 'red', hint: 'No longer active' })}
  </div>

  <div class="mt-5">
    ${sectionCard({
      title: 'Booking history',
      actionsHtml: tabs([
        { value: 'all', label: 'All', count: rows.length },
        { value: 'open', label: 'Open', count: rows.filter((b) => ['pending', 'accepted'].includes(b.status)).length },
        { value: 'completed', label: 'Completed', count: stats.completed },
        { value: 'pending', label: 'Pending', count: stats.pending },
      ], filter),
      padded: false,
      bodyHtml: dataTable({
        rows: visible,
        emptyHtml: emptyState({
          icon: 'package', title: 'No bookings here',
          text: 'Book storage or transport from the logistics pages.',
          actionHtml: '<a class="btn btn-primary btn-sm" href="/farmer/storage">Find storage</a>',
        }),
        columns: [
          { label: 'Type', render: (b) => `<span class="inline-flex items-center gap-1.5 font-semibold">${icon(b.kind === 'storage' ? 'warehouse' : 'truck', 'w-3.5 h-3.5 text-brand-600')} ${esc(b.kind)}</span>${b.sharedPlanKey ? '<span class="badge badge-plum ml-1">shared</span>' : ''}` },
          { label: 'Service', render: (b) => `<div class="flex items-center gap-2.5"><img src="${esc(photoOf({ photos: b.servicePhotos }, b.kind === 'storage' ? PHOTOS.storage : PHOTOS.transport))}" alt="" class="w-9 h-9 rounded-lg object-cover" loading="lazy" /><div><strong>${esc(b.serviceTitle)}</strong><span class="block text-[11px] text-stone-500">${esc(b.providerName)}</span></div></div>` },
          { label: 'Load', render: (b) => `${esc(b.crop)} · ${esc(formatKg(b.quantityKg))}${b.kind === 'transport' ? `<span class="block text-[11px] text-stone-500">${esc(b.pickupLocation)} → ${esc(b.destination)}</span>` : `<span class="block text-[11px] text-stone-500">${esc(b.durationMonths)} month(s)</span>`}` },
          { label: 'Date', render: (b) => esc(formatDate(b.date)) },
          { label: 'Estimate', render: (b) => `<strong>${esc(formatPKR(b.estimatedCost))}</strong>` },
          { label: 'Status', render: (b) => `${statusBadge(b.status)}${b.providerNote ? `<span class="block text-[11px] text-stone-500 mt-1 max-w-[160px]">${esc(b.providerNote)}</span>` : ''}` },
          { label: 'Actions', render: (b) => (['pending', 'accepted'].includes(b.status)
            ? actionButtons([{ action: 'cancel', id: b.id, label: 'Cancel', tone: 'danger' }])
            : '') },
        ],
      }),
    })}
  </div>`;
}

export function mount({ root, user, refresh }) {
  root.addEventListener('click', async (event) => {
    const tab = event.target.closest('[data-tab]');
    if (tab) { filter = tab.dataset.tab; refresh(); return; }
    const button = event.target.closest('[data-action="cancel"]');
    if (!button) return;
    const ok = await confirmDialog({
      title: 'Cancel this booking?',
      message: 'The provider is notified and any reserved capacity is released.',
      confirmText: 'Cancel booking', danger: true,
    });
    if (!ok) return;
    try {
      await bookingService.cancelBooking(button.dataset.id, user.id);
      showToast('Booking cancelled.', 'info');
      refresh();
    } catch (error) { toastError(error); }
  });
}
