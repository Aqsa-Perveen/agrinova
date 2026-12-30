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
import { t } from '../../services/language.js';

let filter = 'all';

export async function render({ user }) {
  const rows = await bookingService.listForFarmer(user.id);
  const stats = bookingService.bookingSummary(rows);
  const visible = filter === 'all' ? rows : filter === 'open'
    ? rows.filter((b) => ['pending', 'accepted'].includes(b.status))
    : rows.filter((b) => b.status === filter);

  return `
  ${pageHeader({
    eyebrow: t('Logistics'),
    title: t('My bookings'),
    subtitle: t('Every storage and transport request, with the provider answer and estimated cost. Cancel anything that is still open.'),
    photo: PHOTOS.page.loading,
    actionsHtml: `<a class="btn btn-gold" href="/farmer/storage">${icon('warehouse')} ${esc(t('Find storage'))}</a>
      <a class="btn btn-light" href="/farmer/transport">${icon('truck')} ${esc(t('Find transport'))}</a>`,
    stats: [
      { label: t('Total bookings'), value: stats.total },
      { label: t('Waiting for provider'), value: stats.pending },
      { label: t('Accepted'), value: stats.accepted },
      { label: t('Estimated value'), value: stats.value >= 100000 ? `${(stats.value / 100000).toFixed(1)} ${t('lakh')}` : Math.round(stats.value) },
    ],
  })}

  <div class="grid gap-4 mt-5 sm:grid-cols-2 xl:grid-cols-4">
    ${statCard({ label: t('Pending'), value: stats.pending, icon: 'clock', tone: 'gold', hint: t('Awaiting provider reply') })}
    ${statCard({ label: t('Accepted'), value: stats.accepted, icon: 'check', hint: t('Confirmed by the provider') })}
    ${statCard({ label: t('Completed'), value: stats.completed, icon: 'award', tone: 'blue', hint: t('Delivered or released') })}
    ${statCard({ label: t('Cancelled / rejected'), value: stats.cancelled + stats.rejected, icon: 'x', tone: 'red', hint: t('No longer active') })}
  </div>

  <div class="mt-5">
    ${sectionCard({
      title: t('Booking history'),
      actionsHtml: tabs([
        { value: 'all', label: t('All'), count: rows.length },
        { value: 'open', label: t('Open'), count: rows.filter((b) => ['pending', 'accepted'].includes(b.status)).length },
        { value: 'completed', label: t('Completed'), count: stats.completed },
        { value: 'pending', label: t('Pending'), count: stats.pending },
      ], filter, t('Filters')),
      padded: false,
      bodyHtml: dataTable({
        rows: visible,
        emptyHtml: emptyState({
          icon: 'package', title: t('No bookings here'),
          text: t('Book storage or transport from the logistics pages.'),
          actionHtml: `<a class="btn btn-primary btn-sm" href="/farmer/storage">${esc(t('Find storage'))}</a>`,
        }),
        columns: [
          { label: t('Type'), render: (b) => `<span class="inline-flex items-center gap-1.5 font-semibold">${icon(b.kind === 'storage' ? 'warehouse' : 'truck', 'w-3.5 h-3.5 text-brand-600')} ${esc(t(b.kind))}</span>${b.sharedPlanKey ? `<span class="badge badge-plum ms-1">${esc(t('shared'))}</span>` : ''}` },
          { label: t('Service'), render: (b) => `<div class="flex items-center gap-2.5"><img src="${esc(photoOf({ photos: b.servicePhotos }, b.kind === 'storage' ? PHOTOS.storage : PHOTOS.transport))}" alt="" class="w-9 h-9 rounded-lg object-cover" loading="lazy" /><div><strong>${esc(b.serviceTitle)}</strong><span class="block text-[11px] text-stone-500">${esc(b.providerName)}</span></div></div>` },
          { label: t('Load'), render: (b) => `${esc(t(b.crop))} · ${esc(formatKg(b.quantityKg))}${b.kind === 'transport' ? `<span class="block text-[11px] text-stone-500">${esc(b.pickupLocation)} → ${esc(b.destination)}</span>` : `<span class="block text-[11px] text-stone-500">${esc(t('{n} month(s)', { n: b.durationMonths }))}</span>`}` },
          { label: t('Date'), render: (b) => esc(formatDate(b.date)) },
          { label: t('Estimate'), render: (b) => `<strong>${esc(formatPKR(b.estimatedCost))}</strong>` },
          { label: t('Status'), render: (b) => `${statusBadge(b.status, t(b.status))}${b.providerNote ? `<span class="block text-[11px] text-stone-500 mt-1 max-w-[160px]">${esc(b.providerNote)}</span>` : ''}` },
          { label: t('Actions'), render: (b) => (['pending', 'accepted'].includes(b.status)
            ? actionButtons([{ action: 'cancel', id: b.id, label: t('Cancel'), tone: 'danger' }])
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
      title: t('Cancel this booking?'),
      message: t('The provider is notified and any reserved capacity is released.'),
      confirmText: t('Cancel booking'), danger: true,
    });
    if (!ok) return;
    try {
      await bookingService.cancelBooking(button.dataset.id, user.id);
      showToast(t('Booking cancelled.'), 'info');
      refresh();
    } catch (error) { toastError(error); }
  });
}
