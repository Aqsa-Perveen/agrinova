// Provider booking inbox: accept, reject, complete and review history.
import { pageHeader, statCard, sectionCard, statusBadge, emptyState, tabs } from '../../components/ui.js';
import { dataTable, actionButtons } from '../../components/table.js';
import { promptDialog, confirmDialog } from '../../components/modal.js';
import { showToast, toastError } from '../../components/toast.js';
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { formatPKR, formatKg, formatDate } from '../../utils/format.js';
import { PHOTOS, KIND_LABELS } from '../../config/constants.js';
import { photoOf } from '../../utils/photos.js';
import * as bookingService from '../../services/bookingService.js';
import { t } from '../../services/language.js';

let filter = 'pending';
let kind = 'storage';

export async function render({ user, route }) {
  kind = route.kind;
  const all = await bookingService.listForProvider(user.id);
  const stats = bookingService.bookingSummary(all);
  const visible = filter === 'all' ? all
    : filter === 'history' ? all.filter((b) => ['completed', 'rejected', 'cancelled'].includes(b.status))
    : all.filter((b) => b.status === filter);

  return `
  ${pageHeader({
    eyebrow: `${t(KIND_LABELS[kind])} ${t('provider')}`,
    title: t('Booking requests'),
    subtitle: t('Answer farmers quickly — accepting a storage booking reserves the capacity immediately. Rejections need a short reason.'),
    photo: kind === 'storage' ? PHOTOS.page.coldChain : PHOTOS.page.truckCabin,
    actionsHtml: `<a class="btn btn-gold" href="/${kind}/services">${icon('plus')} ${esc(t('Add listing'))}</a>
      <a class="btn btn-light" href="/${kind}/dashboard">${icon('grid')} ${esc(t('Dashboard'))}</a>`,
    stats: [
      { label: t('Total requests'), value: stats.total },
      { label: t('New'), value: stats.pending },
      { label: t('Accepted'), value: stats.accepted },
      { label: t('Booking value'), value: stats.value >= 100000 ? `${(stats.value / 100000).toFixed(1)} ${t('lakh')}` : Math.round(stats.value) },
    ],
  })}

  <div class="grid gap-4 mt-5 sm:grid-cols-2 xl:grid-cols-4">
    ${statCard({ label: t('New requests'), value: stats.pending, icon: 'inbox', tone: 'gold', hint: t('Farmers waiting for you') })}
    ${statCard({ label: t('Accepted'), value: stats.accepted, icon: 'check', hint: t('In progress') })}
    ${statCard({ label: t('Completed'), value: stats.completed, icon: 'award', tone: 'blue', hint: t('Finished bookings') })}
    ${statCard({ label: t('Estimated earnings'), value: formatPKR(stats.value), icon: 'rupee', tone: 'plum', hint: t('Excluding cancelled bookings') })}
  </div>

  <div class="mt-4">${tabs([
    { value: 'pending', label: t('New'), count: stats.pending },
    { value: 'accepted', label: t('Accepted'), count: stats.accepted },
    { value: 'history', label: t('History'), count: stats.completed + stats.rejected + stats.cancelled },
    { value: 'all', label: t('All'), count: all.length },
  ], filter, t('Filters'))}</div>

  <div class="mt-4">
    ${sectionCard({
      title: t('Requests'),
      subtitle: t('Farmer phone numbers are shared once you accept'),
      padded: false,
      bodyHtml: dataTable({
        rows: visible,
        emptyHtml: emptyState({ icon: 'inbox', title: t('Nothing in this tab'), text: t('New requests from farmers will appear here.') }),
        columns: [
          { label: t('Farmer'), render: (b) => `<strong>${esc(b.farmerName)}</strong><span class="block text-[11px] text-stone-500">${esc(b.farmerLocation)}</span>${b.status === 'accepted' ? `<a class="text-[11px] text-brand-700 font-semibold" href="tel:${esc(b.farmerPhone)}">${esc(b.farmerPhone)}</a>` : ''}` },
          { label: t('Service'), render: (b) => `<div class="flex items-center gap-2.5"><img src="${esc(photoOf({ photos: b.servicePhotos }, kind === 'storage' ? PHOTOS.storage : PHOTOS.transport))}" alt="" class="w-9 h-9 rounded-lg object-cover" loading="lazy" /><span>${esc(b.serviceTitle)}${b.sharedPlanKey ? `<span class="badge badge-plum ms-1">${esc(t('shared'))}</span>` : ''}</span></div>` },
          { label: t('Load'), render: (b) => `${esc(t(b.crop))} · ${esc(formatKg(b.quantityKg))}${kind === 'transport' ? `<span class="block text-[11px] text-stone-500">${esc(b.pickupLocation)} → ${esc(b.destination)} (${esc(b.distanceKm)} km)</span>` : `<span class="block text-[11px] text-stone-500">${esc(t('{n} month(s)', { n: b.durationMonths }))}</span>`}` },
          { label: t('Date'), render: (b) => esc(formatDate(b.date)) },
          { label: t('Value'), render: (b) => `<strong>${esc(formatPKR(b.estimatedCost))}</strong>` },
          { label: t('Status'), render: (b) => `${statusBadge(b.status, t(b.status))}${b.providerNote ? `<span class="block text-[11px] text-stone-500 mt-1 max-w-[170px]">${esc(b.providerNote)}</span>` : ''}` },
          { label: t('Actions'), render: (b) => (b.status === 'pending'
            ? actionButtons([{ action: 'accepted', id: b.id, label: t('Accept'), tone: 'primary' }, { action: 'rejected', id: b.id, label: t('Reject'), tone: 'danger' }])
            : b.status === 'accepted' ? actionButtons([{ action: 'complete', id: b.id, label: t('Mark completed'), tone: 'primary' }]) : '') },
        ],
      }),
    })}
  </div>`;
}

export function mount({ root, user, refresh }) {
  root.addEventListener('click', async (event) => {
    const tab = event.target.closest('[data-tab]');
    if (tab) { filter = tab.dataset.tab; refresh(); return; }
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const { action, id } = button.dataset;
    try {
      if (action === 'complete') {
        const ok = await confirmDialog({ title: t('Mark as completed?'), message: t('The farmer is notified and reserved capacity is released.'), confirmText: t('Mark completed') });
        if (!ok) return;
        await bookingService.completeBooking(id, user.id);
        showToast(t('Booking completed.'));
      } else if (action === 'accepted') {
        const note = await promptDialog({ title: t('Accept request'), label: t('Note to the farmer (optional)'), placeholder: t('Pickup time, payment terms…'), confirmText: t('Accept') });
        if (note === null) return;
        await bookingService.respondToBooking(id, user.id, 'accepted', note);
        showToast(t('Request accepted. The farmer was notified.'));
      } else {
        const note = await promptDialog({ title: t('Reject request'), label: t('Reason (required)'), placeholder: t('Why can you not take this booking?'), confirmText: t('Reject'), danger: true, required: true });
        if (note === null) return;
        await bookingService.respondToBooking(id, user.id, 'rejected', note);
        showToast(t('Request rejected.'), 'info');
      }
      refresh();
    } catch (error) { toastError(error); }
  });
}
