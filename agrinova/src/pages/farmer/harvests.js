// Harvest management: every crop record with publish, edit, delete and availability.
import { pageHeader, statCard, sectionCard, statusBadge, emptyState, tabs } from '../../components/ui.js';
import { dataTable, actionButtons } from '../../components/table.js';
import { openFormModal, confirmDialog } from '../../components/modal.js';
import { inputField, selectField, textareaField, provinceDistrictFields, bindProvinceDistrict } from '../../components/forms.js';
import { photoField, bindPhotoField, openPhotoGallery } from '../../components/photos.js';
import { showToast, toastError } from '../../components/toast.js';
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { formatPKR, formatKg, formatDate, kgFor } from '../../utils/format.js';
import { PHOTOS, CROP_NAMES, UNITS, GRADES, cropImage } from '../../config/constants.js';
import { photoOf, photosFrom } from '../../utils/photos.js';
import { PROVINCES } from '../../data/locations.js';
import * as harvestService from '../../services/harvestService.js';
import { v } from '../../utils/validators.js';

let filter = 'all';
let farmerProfile = {};

const tabsFor = (rows) => [
  { value: 'all', label: 'All', count: rows.length },
  { value: 'published', label: 'Published', count: rows.filter((h) => h.listingStatus === 'published').length },
  { value: 'draft', label: 'Drafts', count: rows.filter((h) => h.listingStatus === 'draft').length },
  { value: 'sold', label: 'Sold', count: rows.filter((h) => h.listingStatus === 'sold').length },
];

function harvestForm(h = {}, profile = {}) {
  return `
    <div class="grid gap-x-4 sm:grid-cols-2">
      ${selectField({ name: 'crop', label: 'Crop', options: CROP_NAMES, value: h.crop, required: true })}
      ${selectField({ name: 'grade', label: 'Grade', options: GRADES, value: h.grade ?? 'A', includeBlank: false })}
      ${inputField({ name: 'quantity', label: 'Quantity', type: 'number', value: h.quantity, required: true, min: 0, step: 'any', placeholder: 'e.g. 300' })}
      ${selectField({ name: 'unit', label: 'Unit', options: Object.entries(UNITS).map(([value, label]) => ({ value, label })), value: h.unit ?? 'maund', required: true, includeBlank: false })}
      ${inputField({ name: 'pricePerUnit', label: 'Price per unit (PKR)', type: 'number', value: h.pricePerUnit, required: true, min: 0, step: 'any', placeholder: 'e.g. 3900' })}
      ${inputField({ name: 'harvestDate', label: 'Harvest date', type: 'date', value: h.harvestDate ?? new Date().toISOString().slice(0, 10), required: true })}
    </div>
    ${provinceDistrictFields({ province: h.province ?? profile.province ?? 'Punjab', district: h.district ?? profile.district ?? '' })}
    <div class="grid gap-x-4 sm:grid-cols-2 mt-4">
      ${inputField({ name: 'village', label: 'Village / Chak', value: h.village ?? profile.village ?? '' })}
      ${textareaField({ name: 'description', label: 'Description', value: h.description, placeholder: 'Quality, storage, delivery notes…', cls: 'sm:col-span-2' })}
    </div>
    <div class="mt-4">
      ${photoField({ photos: h.photos ?? [], label: 'Photos of this crop', help: 'Upload up to 6 real photos of the crop. Drag them in or pick from your gallery — the first photo is the cover shown on your marketplace listing.' })}
    </div>
    <div class="mt-2"><label class="check"><input type="checkbox" name="publish" ${h.listingStatus === 'published' ? 'checked' : 'checked'} /><span>Publish to the marketplace immediately</span></label></div>`;
}

const schema = {
  crop: [v.required('Choose a crop')],
  quantity: [v.required('Enter a quantity'), v.positive('Quantity must be greater than zero')],
  unit: [v.required('Choose a unit')],
  pricePerUnit: [v.required('Enter a price'), v.positive('Price must be greater than zero')],
  harvestDate: [v.required('Choose a harvest date')],
  province: [v.required('Choose a province')],
  district: [v.required('Choose a district')],
};

export async function render({ user }) {
  const { getUser } = await import('../../services/userService.js');
  farmerProfile = await getUser(user.id);
  const rows = await harvestService.listHarvestsForFarmer(user.id);
  const summary = await harvestService.summaryForFarmer(user.id);
  const visible = filter === 'all' ? rows : rows.filter((h) => h.listingStatus === filter);
  const published = rows.filter((h) => h.listingStatus === 'published');
  const value = published.reduce((s, h) => s + h.quantityKg * (h.pricePerUnit / (h.unit === 'maund' ? 40 : h.unit === 'ton' ? 1000 : 1)), 0);

  return `
  ${pageHeader({
    eyebrow: 'Growing',
    title: 'My harvests',
    subtitle: 'Record every crop, keep quantities and grades accurate, and publish to the marketplace when you are ready to sell.',
    photo: PHOTOS.page.harvests,
    actionsHtml: `<button class="btn btn-gold" data-add>${icon('plus')} Add harvest</button>
      <a class="btn btn-light" href="/marketplace">${icon('basket')} View marketplace</a>`,
    stats: [
      { label: 'Harvest records', value: summary.total },
      { label: 'Published', value: summary.published },
      { label: 'Total quantity', value: `${(summary.totalKg / 1000).toFixed(1)}t` },
      { label: 'Listed value', value: value >= 100000 ? `${(value / 100000).toFixed(1)} lakh` : Math.round(value).toLocaleString() },
    ],
  })}

  <div class="grid gap-4 mt-5 sm:grid-cols-2 xl:grid-cols-4">
    ${statCard({ label: 'Published listings', value: summary.published, icon: 'eye', hint: 'Visible to buyers now' })}
    ${statCard({ label: 'Draft records', value: summary.drafts, icon: 'file', tone: 'gold', hint: 'Not visible to buyers' })}
    ${statCard({ label: 'Sold harvests', value: summary.sold, icon: 'check', tone: 'blue', hint: 'Archived from the market' })}
    ${statCard({ label: 'Total stock', value: formatKg(summary.totalKg), icon: 'package', tone: 'plum', hint: 'Across all records' })}
  </div>

  <div class="mt-5">
    ${sectionCard({
      title: 'Harvest records',
      subtitle: 'Editing a published harvest keeps it live; deleting removes it permanently.',
      actionsHtml: tabs(tabsFor(rows), filter),
      padded: false,
      bodyHtml: dataTable({
        rows: visible,
        emptyHtml: emptyState({
          icon: 'wheat', title: filter === 'all' ? 'No harvests recorded yet' : `No ${filter} harvests`,
          text: 'Add your first harvest to start selling on AgriNova.',
          actionHtml: '<button class="btn btn-primary btn-sm" data-add>Add harvest</button>',
        }),
        columns: [
          { label: 'Crop', render: (h) => `<div class="flex items-center gap-2.5"><img src="${photoOf(h, cropImage(h.crop))}" alt="" class="w-10 h-10 rounded-lg object-cover" loading="lazy" /><div><strong>${esc(h.crop)}</strong><span class="block text-[11px] text-stone-500">Grade ${esc(h.grade ?? 'A')} · ${esc(h.village || h.district)}</span></div></div>` },
          { label: 'Quantity', render: (h) => `${esc(h.quantity)} ${esc(h.unit)}<span class="block text-[11px] text-stone-500">${esc(formatKg(h.quantityKg))}</span>` },
          { label: 'Price', render: (h) => `${esc(formatPKR(h.pricePerUnit))}<span class="block text-[11px] text-stone-500">per ${esc(h.unit)}</span>` },
          { label: 'Harvest date', render: (h) => esc(formatDate(h.harvestDate)) },
          { label: 'Status', render: (h) => `${statusBadge(h.listingStatus)}<span class="block mt-1">${h.listingStatus === 'published' ? statusBadge(h.availability) : ''}</span>` },
          { label: 'Actions', render: (h) => actionButtons([
            { action: 'edit', id: h.id, label: 'Edit' },
            { action: 'photos', id: h.id, label: `Photos (${photosFrom(h.photos).length})` },
            h.listingStatus === 'published'
              ? { action: 'unpublish', id: h.id, label: 'Unpublish' }
              : h.listingStatus === 'draft' ? { action: 'publish', id: h.id, label: 'Publish', tone: 'primary' } : null,
            h.listingStatus === 'published' && h.availability === 'available' ? { action: 'sold', id: h.id, label: 'Mark sold' } : null,
            { action: 'delete', id: h.id, label: 'Delete', tone: 'danger' },
          ]) },
        ],
      }),
    })}
  </div>`;
}

export function mount({ root, user, refresh }) {
  root.addEventListener('click', async (event) => {
    const tab = event.target.closest('[data-tab]');
    if (tab) { filter = tab.dataset.tab; refresh(); return; }
    if (event.target.closest('[data-add]')) { openAdd(); return; }

    const button = event.target.closest('[data-action]');
    if (!button) return;
    const { action, id } = button.dataset;
    const harvest = await harvestService.getHarvest(id);
    try {
      if (action === 'edit') { openEdit(harvest); return; }
      if (action === 'photos') { openPhotoGallery({ title: `${harvest.crop} photos`, subtitle: 'These are the photos buyers see on your listing.', photos: photosFrom(harvest.photos) }); return; }
      if (action === 'publish') {
        await harvestService.publishHarvest(id, user.id);
        showToast('Harvest published to the marketplace.');
      } else if (action === 'unpublish') {
        await harvestService.unpublishHarvest(id, user.id);
        showToast('Harvest moved back to drafts.', 'info');
      } else if (action === 'sold') {
        const ok = await confirmDialog({ title: 'Mark as sold?', message: 'This harvest will be removed from the marketplace.', confirmText: 'Mark sold' });
        if (!ok) return;
        await harvestService.setAvailability(id, user.id, 'sold');
        showToast('Harvest marked as sold.');
      } else if (action === 'delete') {
        const ok = await confirmDialog({ title: 'Delete harvest?', message: 'This cannot be undone. Buyers will no longer see this record.', confirmText: 'Delete', danger: true });
        if (!ok) return;
        await harvestService.deleteHarvest(id, user.id);
        showToast('Harvest deleted.', 'info');
      }
      refresh();
    } catch (error) { toastError(error); }
  });

  function openAdd() {
    openFormModal({
      title: 'Add a harvest', subtitle: 'Record quantity, grade and asking price', submitText: 'Save harvest', wide: true,
      bodyHtml: harvestForm({}, farmerProfile),
      schema,
      onSubmit: async (values) => {
        // Checkbox groups are collected as arrays, so read the publish box that way too.
        const publish = [].concat(values.publish ?? []).includes('on');
        await harvestService.createHarvest(user.id, { ...values, publish });
        showToast('Harvest saved.');
        refresh();
      },
    });
    setTimeout(() => {
      const form = document.querySelector('.modal-panel form');
      if (form) { bindProvinceDistrict(form); bindPhotoField(form); }
    }, 10);
  }

  function openEdit(harvest) {
    openFormModal({
      title: `Edit ${harvest.crop} harvest`, subtitle: 'Changes are saved immediately', submitText: 'Save changes', wide: true,
      bodyHtml: harvestForm(harvest),
      schema,
      onSubmit: async (values) => {
        await harvestService.updateHarvest(harvest.id, user.id, values);
        showToast('Harvest updated.');
        refresh();
      },
    });
    setTimeout(() => {
      const form = document.querySelector('.modal-panel form');
      if (form) { bindProvinceDistrict(form); bindPhotoField(form); }
    }, 10);
  }
}
