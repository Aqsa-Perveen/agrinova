// Level 2 approvals: every storage / transport listing must be approved.
import { pageHeader, statCard, sectionCard, statusBadge, emptyState, tabs } from '../../components/ui.js';
import { dataTable, actionButtons } from '../../components/table.js';
import { promptDialog, confirmDialog } from '../../components/modal.js';
import { openPhotoGallery } from '../../components/photos.js';
import { showToast, toastError } from '../../components/toast.js';
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { formatPKR, formatKg } from '../../utils/format.js';
import { photosFrom, photoOf } from '../../utils/photos.js';
import { PHOTOS } from '../../config/constants.js';
import * as adminService from '../../services/adminService.js';
import * as providerService from '../../services/providerService.js';
import { t } from '../../services/language.js';

let filter = 'pending';

export async function render({ user }) {
  const all = await adminService.allServices();
  const pending = all.filter((s) => s.listingStatus === 'pending');
  const approved = all.filter((s) => s.listingStatus === 'approved');
  const rejected = all.filter((s) => s.listingStatus === 'rejected');
  const visible = filter === 'all' ? all : all.filter((s) => s.listingStatus === filter);

  return `
  ${pageHeader({
    eyebrow: t('Market'),
    title: t('Service listings'),
    subtitle: t('Level 2 approval — a listing is public only when the provider registration and the listing itself are both approved.'),
    photo: PHOTOS.page.godownYard,
    actionsHtml: `<a class="btn btn-gold" href="/admin/registrations">${icon('shield')} ${esc(t('Provider approvals'))}</a>
      <a class="btn btn-light" href="/admin/bookings">${icon('package')} ${esc(t('Bookings'))}</a>`,
    stats: [
      { label: t('Waiting'), value: pending.length },
      { label: t('Approved'), value: approved.length },
      { label: t('Rejected'), value: rejected.length },
      { label: t('Total listings'), value: all.length },
    ],
  })}

  <div class="grid gap-4 mt-5 sm:grid-cols-2 xl:grid-cols-4">
    ${statCard({ label: t('Storage listings'), value: all.filter((s) => s.kind === 'storage').length, icon: 'warehouse' })}
    ${statCard({ label: t('Transport listings'), value: all.filter((s) => s.kind === 'transport').length, icon: 'truck', tone: 'blue' })}
    ${statCard({ label: t('Awaiting approval'), value: pending.length, icon: 'clock', tone: 'gold' })}
    ${statCard({ label: t('Paused by provider'), value: all.filter((s) => s.availability === 'unavailable').length, icon: 'pause', tone: 'red' })}
  </div>

  <div class="mt-4">${tabs([
    { value: 'pending', label: t('Waiting'), count: pending.length },
    { value: 'approved', label: t('Approved'), count: approved.length },
    { value: 'rejected', label: t('Rejected'), count: rejected.length },
    { value: 'all', label: t('All'), count: all.length },
  ], filter)}</div>

  <div class="mt-4">
    ${sectionCard({
      title: t('Listings'),
      padded: false,
      bodyHtml: dataTable({
        rows: visible,
        emptyHtml: emptyState({ icon: 'layers', title: t('Nothing in this tab'), text: t('New listings appear here when providers submit them.') }),
        columns: [
          { label: t('Listing'), render: (s) => `<div class="flex items-center gap-2.5"><img src="${esc(photoOf(s, s.kind === 'storage' ? PHOTOS.storage : PHOTOS.transport))}" alt="" class="w-10 h-10 rounded-lg object-cover" loading="lazy" /><div><strong>${esc(s.title)}</strong><span class="block text-[11px] text-stone-500">${esc(s.providerName)} · ${esc(s.district)}</span><span class="block text-[11px] text-stone-400">${esc(t('{n} uploaded photos', { n: photosFrom(s.photos).length }))}</span></div></div>` },
          { label: t('Type'), render: (s) => `<span class="badge ${s.kind === 'storage' ? 'badge-green' : 'badge-blue'}">${esc(t(s.kind))}</span><span class="block text-[11px] text-stone-500 mt-1">${esc(t(s.kind === 'storage' ? s.storageType : s.vehicleType))}</span>` },
          { label: t('Capacity'), render: (s) => esc(formatKg(s.capacityKg)) },
          { label: t('Price'), render: (s) => (s.kind === 'storage' ? `${esc(formatPKR(s.pricePerKgPerMonth))} / ${esc(t('kg / mo'))}` : `${esc(formatPKR(s.baseFee))} + ${esc(formatPKR(s.pricePerKm))} / ${esc(t('km'))}`) },
          { label: t('Status'), render: (s) => `${statusBadge(s.listingStatus, t(s.listingStatus))}${s.adminNote ? `<span class="block text-[11px] text-[#B83A25] mt-1 max-w-[160px]">${esc(s.adminNote)}</span>` : ''}` },
          { label: t('Actions'), render: (s) => actionButtons([
            { action: 'review', id: s.id, label: t('Review') },
            s.listingStatus !== 'approved' ? { action: 'approve', id: s.id, label: t('Approve'), tone: 'primary' } : { action: 'unapprove', id: s.id, label: t('Revoke') },
            s.listingStatus !== 'rejected' ? { action: 'reject', id: s.id, label: t('Reject'), tone: 'danger' } : null,
          ]) },
        ],
      }),
    })}
  </div>`;
}

// Full review dialog: uploaded photos first, then the listing details and decisions.
function openReview(service, user, refresh) {
  const photos = photosFrom(service.photos);
  const row = (label, value) => `<div class="flex items-start justify-between gap-3 border-b border-[#EDF1E8] py-1.5 text-[12px]"><span class="text-stone-500">${esc(label)}</span><span class="font-semibold text-forest text-right">${value}</span></div>`;
  const detailsHtml = `<div class="grid gap-x-5 sm:grid-cols-2 mb-4">
    ${row(t('Provider'), esc(service.providerName))}
    ${row(t('Type'), `<span class="badge ${service.kind === 'storage' ? 'badge-green' : 'badge-blue'}">${esc(t(service.kind))}</span>`)}
    ${row(t('Category'), esc(t(service.kind === 'storage' ? service.storageType : service.vehicleType)))}
    ${row(t('Location'), `${esc(service.district)}, ${esc(service.province)}`)}
    ${row(t('Capacity'), esc(formatKg(service.capacityKg)))}
    ${row(t('Price'), service.kind === 'storage' ? `${esc(formatPKR(service.pricePerKgPerMonth))} / ${esc(t('kg / month'))}` : `${esc(formatPKR(service.baseFee))} + ${esc(formatPKR(service.pricePerKm))} / ${esc(t('km'))}`)}
    ${row(t('Approval status'), statusBadge(service.listingStatus, t(service.listingStatus)))}
    ${row(t('Photos uploaded'), String(photos.length))}
    ${service.description ? `<div class="sm:col-span-2 pt-2"><div class="text-[11px] font-bold uppercase tracking-wider text-stone-400 mb-1">${esc(t('Description'))}</div><p class="text-[13px] text-stone-600 leading-relaxed">${esc(service.description)}</p></div>` : ''}
    ${service.adminNote ? `<div class="sm:col-span-2 mt-2 rounded-lg bg-[#FFF4F1] border border-[#F3D3CB] px-3 py-2 text-[12px] text-[#8F2E1C]"><strong>${esc(t('Last admin note:'))}</strong> ${esc(service.adminNote)}</div>` : ''}
  </div>`;

  openPhotoGallery({
    title: service.title,
    subtitle: `${service.providerName} · ${service.listingStatus === 'pending' ? t('waiting for your decision') : t(service.listingStatus)}`,
    photos,
    detailsHtml,
    actions: [
      ...(service.listingStatus !== 'approved' ? [{
        label: t('Approve listing'), tone: 'primary',
        onClick: async (close) => {
          try {
            await providerService.reviewService(service.id, 'approved', '', user.id);
            showToast(t('Listing approved and published.'));
            close(); refresh();
          } catch (error) { toastError(error); }
        },
      }] : []),
      ...(service.listingStatus !== 'rejected' ? [{
        label: t('Reject listing'), tone: 'danger',
        onClick: async (close) => {
          close();
          const note = await promptDialog({ title: t('Reject listing'), label: t('Reason (shown to the provider)'), placeholder: t('Photos do not match the facility, incomplete details…'), confirmText: t('Reject'), danger: true, required: true });
          if (note === null) return;
          try {
            await providerService.reviewService(service.id, 'rejected', note, user.id);
            showToast(t('Listing rejected.'), 'info');
            refresh();
          } catch (error) { toastError(error); }
        },
      }] : []),
    ],
  });
}

export function mount({ root, user, refresh }) {
  root.addEventListener('click', async (event) => {
    const tab = event.target.closest('[data-tab]');
    if (tab) { filter = tab.dataset.tab; refresh(); return; }
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const { action, id } = button.dataset;
    try {
      if (action === 'review') {
        const service = (await adminService.allServices()).find((s) => s.id === id);
        if (service) openReview(service, user, refresh);
        return;
      }
      if (action === 'approve') {
        await providerService.reviewService(id, 'approved', '', user.id);
        showToast(t('Listing approved and published.'));
      } else if (action === 'unapprove') {
        const ok = await confirmDialog({ title: t('Revoke approval?'), message: t('The listing becomes private to farmers immediately.'), confirmText: t('Revoke'), danger: true });
        if (!ok) return;
        await providerService.reviewService(id, 'rejected', t('Approval revoked by an administrator.'), user.id);
        showToast(t('Listing approval revoked.'), 'info');
      } else {
        const note = await promptDialog({ title: t('Reject listing'), label: t('Reason (shown to the provider)'), placeholder: t('Incomplete details, unrealistic capacity…'), confirmText: t('Reject'), danger: true, required: true });
        if (note === null) return;
        await providerService.reviewService(id, 'rejected', note, user.id);
        showToast(t('Listing rejected.'), 'info');
      }
      refresh();
    } catch (error) { toastError(error); }
  });
}
