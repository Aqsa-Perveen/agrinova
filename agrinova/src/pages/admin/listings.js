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

let filter = 'pending';

export async function render({ user }) {
  const all = await adminService.allServices();
  const pending = all.filter((s) => s.listingStatus === 'pending');
  const approved = all.filter((s) => s.listingStatus === 'approved');
  const rejected = all.filter((s) => s.listingStatus === 'rejected');
  const visible = filter === 'all' ? all : all.filter((s) => s.listingStatus === filter);

  return `
  ${pageHeader({
    eyebrow: 'Market',
    title: 'Service listings',
    subtitle: 'Level 2 approval — a listing is public only when the provider registration and the listing itself are both approved.',
    photo: PHOTOS.page.godownYard,
    actionsHtml: `<a class="btn btn-gold" href="/admin/registrations">${icon('shield')} Provider approvals</a>
      <a class="btn btn-light" href="/admin/bookings">${icon('package')} Bookings</a>`,
    stats: [
      { label: 'Waiting', value: pending.length },
      { label: 'Approved', value: approved.length },
      { label: 'Rejected', value: rejected.length },
      { label: 'Total listings', value: all.length },
    ],
  })}

  <div class="grid gap-4 mt-5 sm:grid-cols-2 xl:grid-cols-4">
    ${statCard({ label: 'Storage listings', value: all.filter((s) => s.kind === 'storage').length, icon: 'warehouse' })}
    ${statCard({ label: 'Transport listings', value: all.filter((s) => s.kind === 'transport').length, icon: 'truck', tone: 'blue' })}
    ${statCard({ label: 'Awaiting approval', value: pending.length, icon: 'clock', tone: 'gold' })}
    ${statCard({ label: 'Paused by provider', value: all.filter((s) => s.availability === 'unavailable').length, icon: 'pause', tone: 'red' })}
  </div>

  <div class="mt-4">${tabs([
    { value: 'pending', label: 'Waiting', count: pending.length },
    { value: 'approved', label: 'Approved', count: approved.length },
    { value: 'rejected', label: 'Rejected', count: rejected.length },
    { value: 'all', label: 'All', count: all.length },
  ], filter)}</div>

  <div class="mt-4">
    ${sectionCard({
      title: 'Listings',
      padded: false,
      bodyHtml: dataTable({
        rows: visible,
        emptyHtml: emptyState({ icon: 'layers', title: 'Nothing in this tab', text: 'New listings appear here when providers submit them.' }),
        columns: [
          { label: 'Listing', render: (s) => `<div class="flex items-center gap-2.5"><img src="${esc(photoOf(s, s.kind === 'storage' ? PHOTOS.storage : PHOTOS.transport))}" alt="" class="w-10 h-10 rounded-lg object-cover" loading="lazy" /><div><strong>${esc(s.title)}</strong><span class="block text-[11px] text-stone-500">${esc(s.providerName)} · ${esc(s.district)}</span><span class="block text-[11px] text-stone-400">${photosFrom(s.photos).length} uploaded photo${photosFrom(s.photos).length === 1 ? '' : 's'}</span></div></div>` },
          { label: 'Type', render: (s) => `<span class="badge ${s.kind === 'storage' ? 'badge-green' : 'badge-blue'}">${esc(s.kind)}</span><span class="block text-[11px] text-stone-500 mt-1">${esc(s.kind === 'storage' ? s.storageType : s.vehicleType)}</span>` },
          { label: 'Capacity', render: (s) => esc(formatKg(s.capacityKg)) },
          { label: 'Price', render: (s) => (s.kind === 'storage' ? `${esc(formatPKR(s.pricePerKgPerMonth))} / kg / mo` : `${esc(formatPKR(s.baseFee))} + ${esc(formatPKR(s.pricePerKm))} / km`) },
          { label: 'Status', render: (s) => `${statusBadge(s.listingStatus)}${s.adminNote ? `<span class="block text-[11px] text-[#B83A25] mt-1 max-w-[160px]">${esc(s.adminNote)}</span>` : ''}` },
          { label: 'Actions', render: (s) => actionButtons([
            { action: 'review', id: s.id, label: 'Review' },
            s.listingStatus !== 'approved' ? { action: 'approve', id: s.id, label: 'Approve', tone: 'primary' } : { action: 'unapprove', id: s.id, label: 'Revoke' },
            s.listingStatus !== 'rejected' ? { action: 'reject', id: s.id, label: 'Reject', tone: 'danger' } : null,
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
    ${row('Provider', esc(service.providerName))}
    ${row('Type', `<span class="badge ${service.kind === 'storage' ? 'badge-green' : 'badge-blue'}">${esc(service.kind)}</span>`)}
    ${row('Category', esc(service.kind === 'storage' ? service.storageType : service.vehicleType))}
    ${row('Location', `${esc(service.district)}, ${esc(service.province)}`)}
    ${row('Capacity', esc(formatKg(service.capacityKg)))}
    ${row('Price', service.kind === 'storage' ? `${esc(formatPKR(service.pricePerKgPerMonth))} / kg / month` : `${esc(formatPKR(service.baseFee))} + ${esc(formatPKR(service.pricePerKm))} / km`)}
    ${row('Approval status', statusBadge(service.listingStatus))}
    ${row('Photos uploaded', String(photos.length))}
    ${service.description ? `<div class="sm:col-span-2 pt-2"><div class="text-[11px] font-bold uppercase tracking-wider text-stone-400 mb-1">Description</div><p class="text-[13px] text-stone-600 leading-relaxed">${esc(service.description)}</p></div>` : ''}
    ${service.adminNote ? `<div class="sm:col-span-2 mt-2 rounded-lg bg-[#FFF4F1] border border-[#F3D3CB] px-3 py-2 text-[12px] text-[#8F2E1C]"><strong>Last admin note:</strong> ${esc(service.adminNote)}</div>` : ''}
  </div>`;

  openPhotoGallery({
    title: service.title,
    subtitle: `${service.providerName} · ${service.listingStatus === 'pending' ? 'waiting for your decision' : service.listingStatus}`,
    photos,
    detailsHtml,
    actions: [
      ...(service.listingStatus !== 'approved' ? [{
        label: 'Approve listing', tone: 'primary',
        onClick: async (close) => {
          try {
            await providerService.reviewService(service.id, 'approved', '', user.id);
            showToast('Listing approved and published.');
            close(); refresh();
          } catch (error) { toastError(error); }
        },
      }] : []),
      ...(service.listingStatus !== 'rejected' ? [{
        label: 'Reject listing', tone: 'danger',
        onClick: async (close) => {
          close();
          const note = await promptDialog({ title: 'Reject listing', label: 'Reason (shown to the provider)', placeholder: 'Photos do not match the facility, incomplete details…', confirmText: 'Reject', danger: true, required: true });
          if (note === null) return;
          try {
            await providerService.reviewService(service.id, 'rejected', note, user.id);
            showToast('Listing rejected.', 'info');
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
        showToast('Listing approved and published.');
      } else if (action === 'unapprove') {
        const ok = await confirmDialog({ title: 'Revoke approval?', message: 'The listing becomes private to farmers immediately.', confirmText: 'Revoke', danger: true });
        if (!ok) return;
        await providerService.reviewService(id, 'rejected', 'Approval revoked by an administrator.', user.id);
        showToast('Listing approval revoked.', 'info');
      } else {
        const note = await promptDialog({ title: 'Reject listing', label: 'Reason (shown to the provider)', placeholder: 'Incomplete details, unrealistic capacity…', confirmText: 'Reject', danger: true, required: true });
        if (note === null) return;
        await providerService.reviewService(id, 'rejected', note, user.id);
        showToast('Listing rejected.', 'info');
      }
      refresh();
    } catch (error) { toastError(error); }
  });
}
