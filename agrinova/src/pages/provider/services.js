// Provider service listings: add, edit, pause, delete. Every change needs approval.
import { pageHeader, statCard, sectionCard, statusBadge, emptyState, banner } from '../../components/ui.js';
import { dataTable, actionButtons } from '../../components/table.js';
import { openFormModal, confirmDialog } from '../../components/modal.js';
import { inputField, selectField, textareaField, checkboxGroup, provinceDistrictFields, bindProvinceDistrict } from '../../components/forms.js';
import { photoField, bindPhotoField, openPhotoGallery } from '../../components/photos.js';
import { showToast, toastError } from '../../components/toast.js';
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { formatPKR, formatKg } from '../../utils/format.js';
import { PHOTOS, CROP_NAMES, STORAGE_TYPES, STORAGE_FACILITIES, VEHICLE_TYPES, TRANSPORT_TYPES, KIND_LABELS } from '../../config/constants.js';
import { photoOf, photosFrom } from '../../utils/photos.js';
import { ALL_DISTRICT_NAMES } from '../../data/locations.js';
import * as providerService from '../../services/providerService.js';
import { getUser } from '../../services/userService.js';
import { v } from '../../utils/validators.js';
import { t } from '../../services/language.js';

const labelled = (list) => list.map((x) => ({ value: x, label: t(x) }));

let kind = 'storage';
let profile = {};
let services = [];

function formFor(s) {
  const num = (name, label, value, help = '') => inputField({ name, label, type: 'number', value: value ?? '', required: true, min: 0, step: 'any', help });
  if (kind === 'storage') {
    return `<div class="grid gap-x-4 sm:grid-cols-2">
      ${inputField({ name: 'title', label: t('Listing title'), value: s.title, required: true, cls: 'sm:col-span-2', placeholder: t('e.g. Sahiwal Cold Storage — Unit A') })}
      ${selectField({ name: 'storageType', label: t('Storage type'), options: labelled(STORAGE_TYPES), value: s.storageType, required: true })}
      ${num('pricePerKgPerMonth', t('Price per kg per month (PKR)'), s.pricePerKgPerMonth)}
      ${num('capacityKg', t('Total capacity (kg)'), s.capacityKg)}
      ${num('availableCapacityKg', t('Available capacity (kg)'), s.availableCapacityKg ?? s.capacityKg)}
    </div>
    ${provinceDistrictFields({ province: s.province ?? profile.province ?? 'Punjab', district: s.district ?? profile.district ?? '' })}
    <div class="mt-4">
      ${checkboxGroup({ name: 'supportedCrops', label: t('Crops you accept'), options: labelled(CROP_NAMES), values: s.supportedCrops ?? [], columns: 'grid-cols-2 sm:grid-cols-3' })}
      ${checkboxGroup({ name: 'facilities', label: t('Facilities'), options: labelled(STORAGE_FACILITIES), values: s.facilities ?? [], columns: 'grid-cols-2 sm:grid-cols-3' })}
      ${textareaField({ name: 'description', label: t('Description'), value: s.description })}
    </div>
    <div class="mt-4">
      ${photoField({ photos: s.photos ?? [], label: t('Photos of your storage facility'), help: t('Up to 6 photos of the godown, silo, cold store or interior. The first photo is the cover farmers see in search results.') })}
    </div>`;
  }
  return `<div class="grid gap-x-4 sm:grid-cols-2">
    ${inputField({ name: 'title', label: t('Listing title'), value: s.title, required: true, cls: 'sm:col-span-2', placeholder: t('e.g. Mazda Truck — 5 ton') })}
    ${selectField({ name: 'vehicleType', label: t('Vehicle type'), options: labelled(VEHICLE_TYPES), value: s.vehicleType, required: true })}
    ${num('capacityKg', t('Vehicle capacity (kg)'), s.capacityKg)}
    ${num('baseFee', t('Base fee per trip (PKR)'), s.baseFee)}
    ${num('pricePerKm', t('Price per km (PKR)'), s.pricePerKm)}
  </div>
  ${provinceDistrictFields({ province: s.province ?? profile.province ?? 'Punjab', district: s.district ?? profile.district ?? '' })}
  <div class="mt-4">
    ${checkboxGroup({ name: 'transportTypes', label: t('Transport types'), options: labelled(TRANSPORT_TYPES), values: s.transportTypes ?? [] })}
    ${checkboxGroup({ name: 'serviceAreas', label: t('Service areas'), options: ALL_DISTRICT_NAMES, values: s.serviceAreas ?? [], columns: 'grid-cols-2 sm:grid-cols-3', scroll: true })}
    ${textareaField({ name: 'description', label: t('Description'), value: s.description })}
  </div>
  <div class="mt-4">
    ${photoField({ photos: s.photos ?? [], label: t('Photos of your vehicle'), help: t('Up to 6 photos of the truck, trailer or tractor. The first photo is the cover farmers see in search results.') })}
  </div>`;
}

const schemaFor = () => (kind === 'storage'
  ? {
      title: [v.required(t('Enter a title'))],
      storageType: [v.required(t('Choose a storage type'))],
      capacityKg: [v.required(t('Enter capacity')), v.positive()],
      availableCapacityKg: [v.required(t('Enter available capacity')), v.number({ min: 0 })],
      pricePerKgPerMonth: [v.required(t('Enter a price')), v.positive()],
      province: [v.required(t('Choose a province'))],
      district: [v.required(t('Choose a district'))],
      supportedCrops: [v.required(t('Choose at least one crop'))],
    }
  : {
      title: [v.required(t('Enter a title'))],
      vehicleType: [v.required(t('Choose a vehicle type'))],
      capacityKg: [v.required(t('Enter capacity')), v.positive()],
      baseFee: [v.required(t('Enter a base fee')), v.number({ min: 0 })],
      pricePerKm: [v.required(t('Enter a price per km')), v.positive()],
      province: [v.required(t('Choose a province'))],
      district: [v.required(t('Choose a district'))],
      transportTypes: [v.required(t('Choose at least one type'))],
      serviceAreas: [v.required(t('Choose at least one service area'))],
    });

export async function render({ user, route }) {
  kind = route.kind;
  [profile, services] = await Promise.all([getUser(user.id), providerService.listServices({ providerId: user.id })]);
  const approved = profile.registrationStatus === 'approved';
  const live = services.filter((s) => s.listingStatus === 'approved');
  const pending = services.filter((s) => s.listingStatus === 'pending');

  return `
  ${pageHeader({
    eyebrow: `${t(KIND_LABELS[kind])} ${t('provider')}`,
    title: t('My {thing}', { thing: kind === 'storage' ? t('storage facilities') : t('vehicles') }),
    subtitle: t('Add a listing, keep capacity and pricing current, and pause anything you cannot take right now. Every new or edited listing is reviewed before it goes live.'),
    photo: kind === 'storage' ? PHOTOS.page.silos : PHOTOS.page.workshop,
    actionsHtml: `<button class="btn btn-gold" data-add ${approved ? '' : 'disabled'}>${icon('plus')} ${esc(t('Add listing'))}</button>
      <a class="btn btn-light" href="/${kind}/bookings">${icon('inbox')} ${esc(t('Requests'))}</a>`,
    stats: [
      { label: t('Total listings'), value: services.length },
      { label: t('Live'), value: live.length },
      { label: t('Awaiting approval'), value: pending.length },
      { label: t('Free capacity'), value: formatKg(live.reduce((s, x) => s + (x.availableCapacityKg ?? 0), 0)) },
    ],
  })}

  ${approved ? '' : `<div class="mt-5">${banner({ tone: 'amber', iconName: 'lock', title: t('Registration not approved yet'), text: t('You can submit listings once an administrator approves your business.'), actionHtml: `<a class="btn btn-outline btn-sm" href="/settings">${esc(t('Need help?'))}</a>` })}</div>`}

  <div class="grid gap-4 mt-5 sm:grid-cols-2 xl:grid-cols-4">
    ${statCard({ label: t('Live listings'), value: live.length, icon: 'eye', hint: t('Visible to farmers') })}
    ${statCard({ label: t('Pending approval'), value: pending.length, icon: 'clock', tone: 'gold', hint: t('Waiting for an administrator') })}
    ${statCard({ label: t('Paused'), value: services.filter((s) => s.availability === 'unavailable').length, icon: 'pause', tone: 'red', hint: t('Hidden from search') })}
    ${statCard({ label: t('Total capacity'), value: formatKg(services.reduce((s, x) => s + (x.capacityKg ?? 0), 0)), icon: kind === 'storage' ? 'warehouse' : 'truck', tone: 'blue', hint: t('Across all listings') })}
  </div>

  <div class="mt-5">
    ${sectionCard({
      title: t('Listings'),
      subtitle: t('Editing an approved listing sends it back for approval'),
      padded: false,
      bodyHtml: dataTable({
        rows: services,
        emptyHtml: emptyState({
          icon: kind === 'storage' ? 'warehouse' : 'truck', title: t('No listings yet'),
          text: t('Add your first {thing} to start receiving farmer requests.', { thing: kind === 'storage' ? t('storage facility') : t('vehicle') }),
          actionHtml: approved ? `<button class="btn btn-primary btn-sm" data-add>${esc(t('Add listing'))}</button>` : '',
        }),
        columns: [
          { label: t('Listing'), render: (s) => `<div class="flex items-center gap-2.5"><img src="${esc(photoOf(s, kind === 'storage' ? PHOTOS.storage : PHOTOS.transport))}" alt="" class="w-10 h-10 rounded-lg object-cover" loading="lazy" /><div><strong>${esc(s.title)}</strong><span class="block text-[11px] text-stone-500">${esc(kind === 'storage' ? s.storageType : s.vehicleType)} · ${esc(s.district)}</span></div></div>` },
          { label: t('Capacity'), render: (s) => (kind === 'storage' ? `<strong>${esc(formatKg(s.availableCapacityKg))}</strong> ${esc(t('free'))}<span class="block text-[11px] text-stone-500">${esc(t('of'))} ${esc(formatKg(s.capacityKg))}</span>` : esc(formatKg(s.capacityKg))) },
          { label: t('Price'), render: (s) => (kind === 'storage' ? `${esc(formatPKR(s.pricePerKgPerMonth))}<span class="block text-[11px] text-stone-500">${esc(t('per kg / month'))}</span>` : `${esc(formatPKR(s.baseFee))} + ${esc(formatPKR(s.pricePerKm))}/km`) },
          { label: t('Approval'), render: (s) => `${statusBadge(s.listingStatus, t(s.listingStatus))}${s.adminNote ? `<span class="block text-[11px] text-[#B83A25] mt-1 max-w-[180px]">${esc(s.adminNote)}</span>` : ''}` },
          { label: t('Visibility'), render: (s) => (s.listingStatus === 'approved' ? statusBadge(s.availability === 'unavailable' ? 'unavailable' : 'available', s.availability === 'unavailable' ? t('Paused') : t('Live')) : `<span class="text-[11px] text-stone-400">${esc(t('Not public'))}</span>`) },
          { label: t('Actions'), render: (s) => actionButtons([
            { action: 'edit', id: s.id, label: t('Edit'), disabled: !approved },
            { action: 'photos', id: s.id, label: t('Photos ({n})', { n: photosFrom(s.photos).length }) },
            s.listingStatus === 'approved' ? { action: 'toggle', id: s.id, label: s.availability === 'unavailable' ? t('Resume') : t('Pause') } : null,
            { action: 'delete', id: s.id, label: t('Delete'), tone: 'danger' },
          ]) },
        ],
      }),
    })}
  </div>`;
}

function openForm(service = null) {
  const isEdit = Boolean(service);
  openFormModal({
    title: isEdit ? t('Edit {name}', { name: service.title }) : t('Add a {thing}', { thing: kind === 'storage' ? t('storage facility') : t('vehicle') }),
    subtitle: t('An administrator reviews every listing (level 2 approval)'),
    submitText: isEdit ? t('Save and resubmit') : t('Submit for approval'),
    wide: true,
    bodyHtml: formFor(service ?? {}),
    schema: schemaFor(),
    onSubmit: async (values) => {
      if (isEdit) await providerService.updateService(service.id, profile.id, values);
      else await providerService.createService(profile.id, values);
      showToast(isEdit ? t('Listing updated and sent for approval.') : t('Listing submitted for approval.'));
      location.replace(`/${kind}/services`);
      window.dispatchEvent(new Event('hashchange'));
    },
  });
  setTimeout(() => {
    const form = document.querySelector('.modal-panel form');
    if (form) { bindProvinceDistrict(form); bindPhotoField(form); }
  }, 10);
}

export function mount({ root, refresh }) {
  const approved = profile.registrationStatus === 'approved';
  root.addEventListener('click', async (event) => {
    if (event.target.closest('[data-add]')) { openForm(); return; }
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const { action, id } = button.dataset;
    const service = services.find((s) => s.id === id);
    try {
      if (action === 'edit') { openForm(service); return; }
      if (action === 'photos') {
        openPhotoGallery({
          title: service.title,
          subtitle: `${t('{n} uploaded photos', { n: photosFrom(service.photos).length })} · ${t(service.listingStatus)}`,
          photos: photosFrom(service.photos),
          actions: approved ? [{ label: t('Edit listing'), tone: 'primary', onClick: (close) => { close(); openForm(service); } }] : [],
        });
        return;
      }
      if (action === 'toggle') {
        await providerService.toggleAvailability(id, profile.id);
        showToast(t('Listing visibility updated.'));
      } else if (action === 'delete') {
        const ok = await confirmDialog({ title: t('Delete this listing?'), message: t('Farmers will no longer see it. This cannot be undone.'), confirmText: t('Delete'), danger: true });
        if (!ok) return;
        await providerService.deleteService(id, profile.id);
        showToast(t('Listing deleted.'), 'info');
      }
      refresh();
    } catch (error) { toastError(error); }
  });
}
