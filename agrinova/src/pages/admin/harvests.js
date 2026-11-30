// Admin harvest monitor: every crop listing with take-down control.
import { pageHeader, statCard, sectionCard, statusBadge, emptyState, tabs } from '../../components/ui.js';
import { dataTable, actionButtons } from '../../components/table.js';
import { promptDialog, confirmDialog } from '../../components/modal.js';
import { openPhotoGallery } from '../../components/photos.js';
import { showToast, toastError } from '../../components/toast.js';
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { formatPKR, formatKg, formatDate } from '../../utils/format.js';
import { PHOTOS, cropImage } from '../../config/constants.js';
import { photoOf, photosFrom } from '../../utils/photos.js';
import * as adminService from '../../services/adminService.js';
import * as harvestService from '../../services/harvestService.js';
import * as marketplace from '../../services/marketplaceService.js';

let filter = 'published';
let query = '';

export async function render({ user }) {
  const all = adminService.allHarvests();
  const rows = all.filter((h) => (filter === 'all' || h.listingStatus === filter)
    && (!query || [h.crop, h.farmerName, h.district, h.village].filter(Boolean).some((v) => String(v).toLowerCase().includes(query.toLowerCase()))));
  const totalKg = all.reduce((s, h) => s + (h.quantityKg ?? 0), 0);
  const value = all.filter((h) => h.listingStatus === 'published')
    .reduce((s, h) => s + h.quantityKg * (h.pricePerUnit / (h.unit === 'maund' ? 40 : h.unit === 'ton' ? 1000 : 1)), 0);

  return `
  ${pageHeader({
    eyebrow: 'Market',
    title: 'Harvest listings',
    subtitle: 'Monitor what farmers are offering, take down suspicious listings and keep the marketplace trustworthy.',
    photo: PHOTOS.page.grainSamples,
    actionsHtml: `<a class="btn btn-gold" href="/marketplace">${icon('basket')} Open marketplace</a>
      <a class="btn btn-light" href="/admin/bookings">${icon('package')} Bookings</a>`,
    stats: [
      { label: 'Total harvests', value: all.length },
      { label: 'Published', value: all.filter((h) => h.listingStatus === 'published').length },
      { label: 'Stock on market', value: formatKg(totalKg) },
      { label: 'Listed value', value: value >= 100000 ? `${(value / 100000).toFixed(1)} lakh` : Math.round(value) },
    ],
  })}

  <div class="grid gap-4 mt-5 sm:grid-cols-2 xl:grid-cols-4">
    ${statCard({ label: 'Published', value: all.filter((h) => h.listingStatus === 'published').length, icon: 'eye' })}
    ${statCard({ label: 'Drafts', value: all.filter((h) => h.listingStatus === 'draft').length, icon: 'file', tone: 'gold' })}
    ${statCard({ label: 'Sold', value: all.filter((h) => h.listingStatus === 'sold').length, icon: 'check', tone: 'blue' })}
    ${statCard({ label: 'Reserved', value: all.filter((h) => h.availability === 'reserved').length, icon: 'clock', tone: 'plum' })}
  </div>

  <div class="card card-pad mt-5 flex flex-wrap items-center gap-3 justify-between">
    ${tabs([{ value: 'published', label: 'Published', count: all.filter((h) => h.listingStatus === 'published').length }, { value: 'draft', label: 'Drafts' }, { value: 'sold', label: 'Sold' }, { value: 'all', label: 'All', count: all.length }], filter)}
    <div class="search-wrap" style="min-width:240px">${icon('search')}<input class="input" id="harvest-search" placeholder="Search crop, farmer or district…" value="${esc(query)}" /></div>
  </div>

  <div class="mt-4">
    ${sectionCard({
      title: 'Harvest records',
      subtitle: `${rows.length} shown`,
      padded: false,
      bodyHtml: dataTable({
        rows,
        emptyHtml: emptyState({ icon: 'wheat', title: 'No harvests in this tab', text: 'Try another tab or clear the search.' }),
        columns: [
          { label: 'Crop', render: (h) => `<div class="flex items-center gap-2.5"><img src="${esc(photoOf(h, cropImage(h.crop)))}" alt="" class="w-10 h-10 rounded-lg object-cover" loading="lazy" /><div><strong>${esc(h.crop)}</strong><span class="block text-[11px] text-stone-500">Grade ${esc(h.grade ?? 'A')}</span></div></div>` },
          { label: 'Farmer', render: (h) => `${esc(h.farmerName)}<span class="block text-[11px] text-stone-500">${esc(h.village || h.district)}, ${esc(h.district)}</span>` },
          { label: 'Quantity', render: (h) => `${esc(formatKg(h.quantityKg))}<span class="block text-[11px] text-stone-500">${esc(h.quantity)} ${esc(h.unit)}</span>` },
          { label: 'Price', render: (h) => `${esc(formatPKR(h.pricePerUnit))}<span class="block text-[11px] text-stone-500">per ${esc(h.unit)}</span>` },
          { label: 'Harvest date', render: (h) => esc(formatDate(h.harvestDate)) },
          { label: 'Status', render: (h) => `${statusBadge(h.listingStatus)}${h.adminNote ? `<span class="block text-[11px] text-[#B83A25] mt-1">${esc(h.adminNote)}</span>` : ''}` },
          { label: 'Actions', render: (h) => actionButtons([
            { action: 'photos', id: h.id, label: 'Photos' },
            h.listingStatus === 'published' ? { action: 'takedown', id: h.id, label: 'Take down', tone: 'danger' } : { action: 'restore', id: h.id, label: 'Publish', tone: 'primary' },
            h.availability === 'available' && h.listingStatus === 'published' ? { action: 'reserve', id: h.id, label: 'Reserve' } : null,
          ]) },
        ],
      }),
    })}
  </div>`;
}

export function mount({ root, user, refresh }) {
  const search = root.querySelector('#harvest-search');
  let timer;
  search?.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => { query = search.value; refresh(); }, 250);
  });

  root.addEventListener('click', async (event) => {
    const tab = event.target.closest('[data-tab]');
    if (tab) { filter = tab.dataset.tab; refresh(); return; }
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const { action, id } = button.dataset;
    try {
      if (action === 'photos') {
        const harvest = adminService.allHarvests().find((h) => h.id === id);
        if (!harvest) return;
        const row = (label, value) => `<div class="flex items-start justify-between gap-3 border-b border-[#EDF1E8] py-1.5 text-[12px]"><span class="text-stone-500">${esc(label)}</span><span class="font-semibold text-forest text-right">${value}</span></div>`;
        openPhotoGallery({
          title: `${harvest.crop} harvest photos`,
          subtitle: `${harvest.farmerName} · ${harvest.district} · ${photosFrom(harvest.photos).length} uploaded photo${photosFrom(harvest.photos).length === 1 ? '' : 's'}`,
          photos: photosFrom(harvest.photos),
          detailsHtml: `<div class="grid gap-x-5 sm:grid-cols-2 mb-4">
            ${row('Farmer', esc(harvest.farmerName))}
            ${row('Crop', `${esc(harvest.crop)} · Grade ${esc(harvest.grade ?? 'A')}`)}
            ${row('Quantity', esc(formatKg(harvest.quantityKg)))}
            ${row('Price', `${esc(formatPKR(harvest.pricePerUnit))} / ${esc(harvest.unit)}`)}
            ${row('Status', statusBadge(harvest.listingStatus))}
            ${row('Availability', statusBadge(harvest.availability))}
          </div>`,
        });
        return;
      }
      if (action === 'takedown') {
        const reason = await promptDialog({ title: 'Take down this listing', label: 'Reason (shown to the farmer)', placeholder: 'Unrealistic quantity, duplicate listing…', confirmText: 'Take down', danger: true, required: true });
        if (reason === null) return;
        await adminService.takeDownHarvest(id, user.id, reason);
        showToast('Listing taken down. The farmer was notified.');
      } else if (action === 'restore') {
        const ok = await confirmDialog({ title: 'Publish this harvest?', message: 'It will appear in the marketplace immediately.', confirmText: 'Publish' });
        if (!ok) return;
        await harvestService.publishHarvest(id, harvestService.getHarvest(id).farmerId);
        showToast('Harvest published.');
      } else if (action === 'reserve') {
        const harvest = harvestService.getHarvest(id);
        await harvestService.setAvailability(id, harvest.farmerId, 'reserved');
        showToast('Harvest marked reserved.', 'info');
      }
      refresh();
    } catch (error) { toastError(error); }
  });
}
