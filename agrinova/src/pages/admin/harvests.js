// Admin harvest monitor: every crop listing with take-down control.
import { pageHeader, statCard, sectionCard, statusBadge, emptyState, tabs } from '../../components/ui.js';
import { dataTable, actionButtons } from '../../components/table.js';
import { promptDialog } from '../../components/modal.js';
import { openPhotoGallery } from '../../components/photos.js';
import { showToast, toastError } from '../../components/toast.js';
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { formatPKR, formatKg, formatDate } from '../../utils/format.js';
import { PHOTOS, cropImage } from '../../config/constants.js';
import { photoOf, photosFrom } from '../../utils/photos.js';
import * as adminService from '../../services/adminService.js';
import { t } from '../../services/language.js';

let filter = 'published';
let query = '';

export async function render() {
  const all = await adminService.allHarvests();
  const rows = all.filter((h) => (filter === 'all' || h.listingStatus === filter)
    && (!query || [h.crop, h.farmerName, h.district, h.village].filter(Boolean).some((v) => String(v).toLowerCase().includes(query.toLowerCase()))));
  const totalKg = all.reduce((s, h) => s + (h.quantityKg ?? 0), 0);
  const value = all.filter((h) => h.listingStatus === 'published')
    .reduce((s, h) => s + h.quantityKg * (h.pricePerUnit / (h.unit === 'maund' ? 40 : h.unit === 'ton' ? 1000 : 1)), 0);

  return `
  ${pageHeader({
    eyebrow: t('Market'),
    title: t('Harvest listings'),
    subtitle: t('Monitor what farmers are offering, take down suspicious listings and keep the marketplace trustworthy.'),
    photo: PHOTOS.page.grainSamples,
    actionsHtml: `<a class="btn btn-gold" href="/marketplace">${icon('basket')} ${esc(t('Open marketplace'))}</a>
      <a class="btn btn-light" href="/admin/bookings">${icon('package')} ${esc(t('Bookings'))}</a>`,
    stats: [
      { label: t('Total harvests'), value: all.length },
      { label: t('Published'), value: all.filter((h) => h.listingStatus === 'published').length },
      { label: t('Stock on market'), value: formatKg(totalKg) },
      { label: t('Listed value'), value: value >= 100000 ? `${(value / 100000).toFixed(1)} ${t('lakh')}` : Math.round(value) },
    ],
  })}

  <div class="grid gap-4 mt-5 sm:grid-cols-2 xl:grid-cols-4">
    ${statCard({ label: t('Published'), value: all.filter((h) => h.listingStatus === 'published').length, icon: 'eye' })}
    ${statCard({ label: t('Drafts'), value: all.filter((h) => h.listingStatus === 'draft').length, icon: 'file', tone: 'gold' })}
    ${statCard({ label: t('Sold'), value: all.filter((h) => h.listingStatus === 'sold').length, icon: 'check', tone: 'blue' })}
    ${statCard({ label: t('Reserved'), value: all.filter((h) => h.availability === 'reserved').length, icon: 'clock', tone: 'plum' })}
  </div>

  <div class="card card-pad mt-5 flex flex-wrap items-center gap-3 justify-between">
    ${tabs([{ value: 'published', label: t('Published'), count: all.filter((h) => h.listingStatus === 'published').length }, { value: 'draft', label: t('Drafts') }, { value: 'sold', label: t('Sold') }, { value: 'all', label: t('All'), count: all.length }], filter, t('Filters'))}
    <div class="search-wrap" style="min-width:240px">${icon('search')}<input class="input" id="harvest-search" placeholder="${esc(t('Search crop, farmer or district…'))}" value="${esc(query)}" /></div>
  </div>

  <div class="mt-4">
    ${sectionCard({
      title: t('Harvest records'),
      subtitle: t('{n} shown', { n: rows.length }),
      padded: false,
      bodyHtml: dataTable({
        rows,
        emptyHtml: emptyState({ icon: 'wheat', title: t('No harvests in this tab'), text: t('Try another tab or clear the search.') }),
        columns: [
          { label: t('Crop'), render: (h) => `<div class="flex items-center gap-2.5"><img src="${esc(photoOf(h, cropImage(h.crop)))}" alt="" class="w-10 h-10 rounded-lg object-cover" loading="lazy" /><div><strong>${esc(t(h.crop))}</strong><span class="block text-[11px] text-stone-500">${esc(t('Grade {g}', { g: h.grade ?? 'A' }))}</span></div></div>` },
          { label: t('Farmer'), render: (h) => `${esc(h.farmerName)}<span class="block text-[11px] text-stone-500">${esc(h.village || t(h.district))}, ${esc(t(h.district))}</span>` },
          { label: t('Quantity'), render: (h) => `${esc(formatKg(h.quantityKg))}<span class="block text-[11px] text-stone-500">${esc(h.quantity)} ${esc(t(h.unit))}</span>` },
          { label: t('Price'), render: (h) => `${esc(formatPKR(h.pricePerUnit))}<span class="block text-[11px] text-stone-500">${esc(t('per {unit}', { unit: t(h.unit) }))}</span>` },
          { label: t('Harvest date'), render: (h) => esc(formatDate(h.harvestDate)) },
          { label: t('Status'), render: (h) => `${statusBadge(h.listingStatus, t(h.listingStatus))}${h.adminNote ? `<span class="block text-[11px] text-[#B83A25] mt-1">${esc(h.adminNote)}</span>` : ''}` },
          { label: t('Actions'), render: (h) => actionButtons([
            { action: 'photos', id: h.id, label: t('Photos') },
            h.listingStatus === 'published' ? { action: 'takedown', id: h.id, label: t('Take down'), tone: 'danger' } : null,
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
    timer = setTimeout(async () => {
      query = search.value;
      const caret = search.selectionStart;
      await refresh();
      // Re-rendering replaces the input; put the cursor back so typing can go on.
      const next = document.getElementById('harvest-search');
      if (next) {
        next.focus();
        try { next.setSelectionRange(caret, caret); } catch { /* not all input types allow it */ }
      }
    }, 250);
  });

  root.addEventListener('click', async (event) => {
    const tab = event.target.closest('[data-tab]');
    if (tab) { filter = tab.dataset.tab; refresh(); return; }
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const { action, id } = button.dataset;
    try {
      if (action === 'photos') {
        const harvest = (await adminService.allHarvests()).find((h) => h.id === id);
        if (!harvest) return;
        const row = (label, value) => `<div class="flex items-start justify-between gap-3 border-b border-[#EDF1E8] py-1.5 text-[12px]"><span class="text-stone-500">${esc(label)}</span><span class="font-semibold text-forest text-right">${value}</span></div>`;
        openPhotoGallery({
          title: t('{crop} harvest photos', { crop: t(harvest.crop) }),
          subtitle: `${harvest.farmerName} · ${t(harvest.district)} · ${t('{n} uploaded photos', { n: photosFrom(harvest.photos).length })}`,
          photos: photosFrom(harvest.photos),
          detailsHtml: `<div class="grid gap-x-5 sm:grid-cols-2 mb-4">
            ${row(t('Farmer'), esc(harvest.farmerName))}
            ${row(t('Crop'), `${esc(t(harvest.crop))} · ${esc(t('Grade {g}', { g: harvest.grade ?? 'A' }))}`)}
            ${row(t('Quantity'), esc(formatKg(harvest.quantityKg)))}
            ${row(t('Price'), `${esc(formatPKR(harvest.pricePerUnit))} / ${esc(t(harvest.unit))}`)}
            ${row(t('Status'), statusBadge(harvest.listingStatus, t(harvest.listingStatus)))}
            ${row(t('Availability'), statusBadge(harvest.availability, t(harvest.availability)))}
          </div>`,
        });
        return;
      }
      if (action === 'takedown') {
        const reason = await promptDialog({ title: t('Take down this listing'), label: t('Reason (shown to the farmer)'), placeholder: t('Unrealistic quantity, duplicate listing…'), confirmText: t('Take down'), danger: true, required: true });
        if (reason === null) return;
        await adminService.takeDownHarvest(id, user.id, reason);
        showToast(t('Listing taken down. The farmer was notified.'));
      }
      refresh();
    } catch (error) { toastError(error); }
  });
}
