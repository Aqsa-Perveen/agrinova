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

let kind = 'storage';
let profile = {};
let services = [];

function formFor(s) {
  const num = (name, label, value, help = '') => inputField({ name, label, type: 'number', value: value ?? '', required: true, min: 0, step: 'any', help });
  if (kind === 'storage') {
    return `<div class="grid gap-x-4 sm:grid-cols-2">
      ${inputField({ name: 'title', label: 'Listing title', value: s.title, required: true, cls: 'sm:col-span-2', placeholder: 'e.g. Sahiwal Cold Storage — Unit A' })}
      ${selectField({ name: 'storageType', label: 'Storage type', options: STORAGE_TYPES, value: s.storageType, required: true })}
      ${num('pricePerKgPerMonth', 'Price per kg per month (PKR)', s.pricePerKgPerMonth)}
      ${num('capacityKg', 'Total capacity (kg)', s.capacityKg)}
      ${num('availableCapacityKg', 'Available capacity (kg)', s.availableCapacityKg ?? s.capacityKg)}
    </div>
    ${provinceDistrictFields({ province: s.province ?? profile.province ?? 'Punjab', district: s.district ?? profile.district ?? '' })}
    <div class="mt-4">
      ${checkboxGroup({ name: 'supportedCrops', label: 'Crops you accept', options: CROP_NAMES, values: s.supportedCrops ?? [], columns: 'grid-cols-2 sm:grid-cols-3' })}
      ${checkboxGroup({ name: 'facilities', label: 'Facilities', options: STORAGE_FACILITIES, values: s.facilities ?? [], columns: 'grid-cols-2 sm:grid-cols-3' })}
      ${textareaField({ name: 'description', label: 'Description', value: s.description })}
    </div>
    <div class="mt-4">
      ${photoField({ photos: s.photos ?? [], label: 'Photos of your storage facility', help: 'Up to 6 photos of the godown, silo, cold store or interior. The first photo is the cover farmers see in search results.' })}
    </div>`;
  }
  return `<div class="grid gap-x-4 sm:grid-cols-2">
    ${inputField({ name: 'title', label: 'Listing title', value: s.title, required: true, cls: 'sm:col-span-2', placeholder: 'e.g. Mazda Truck — 5 ton' })}
    ${selectField({ name: 'vehicleType', label: 'Vehicle type', options: VEHICLE_TYPES, value: s.vehicleType, required: true })}
    ${num('capacityKg', 'Vehicle capacity (kg)', s.capacityKg)}
    ${num('baseFee', 'Base fee per trip (PKR)', s.baseFee)}
    ${num('pricePerKm', 'Price per km (PKR)', s.pricePerKm)}
  </div>
  ${provinceDistrictFields({ province: s.province ?? profile.province ?? 'Punjab', district: s.district ?? profile.district ?? '' })}
  <div class="mt-4">
    ${checkboxGroup({ name: 'transportTypes', label: 'Transport types', options: TRANSPORT_TYPES, values: s.transportTypes ?? [] })}
    ${checkboxGroup({ name: 'serviceAreas', label: 'Service areas', options: ALL_DISTRICT_NAMES, values: s.serviceAreas ?? [], columns: 'grid-cols-2 sm:grid-cols-3', scroll: true })}
    ${textareaField({ name: 'description', label: 'Description', value: s.description })}
  </div>
  <div class="mt-4">
    ${photoField({ photos: s.photos ?? [], label: 'Photos of your vehicle', help: 'Up to 6 photos of the truck, trailer or tractor. The first photo is the cover farmers see in search results.' })}
  </div>`;
}

const schemaFor = () => (kind === 'storage'
  ? {
      title: [v.required('Enter a title')],
      storageType: [v.required('Choose a storage type')],
      capacityKg: [v.required('Enter capacity'), v.positive()],
      availableCapacityKg: [v.required('Enter available capacity'), v.number({ min: 0 })],
      pricePerKgPerMonth: [v.required('Enter a price'), v.positive()],
      province: [v.required('Choose a province')],
      district: [v.required('Choose a district')],
      supportedCrops: [v.required('Choose at least one crop')],
    }
  : {
      title: [v.required('Enter a title')],
      vehicleType: [v.required('Choose a vehicle type')],
      capacityKg: [v.required('Enter capacity'), v.positive()],
      baseFee: [v.required('Enter a base fee'), v.number({ min: 0 })],
      pricePerKm: [v.required('Enter a price per km'), v.positive()],
      province: [v.required('Choose a province')],
      district: [v.required('Choose a district')],
      transportTypes: [v.required('Choose at least one type')],
      serviceAreas: [v.required('Choose at least one service area')],
    });

export async function render({ user, route }) {
  kind = route.kind;
  [profile, services] = await Promise.all([getUser(user.id), Promise.resolve(providerService.listServices({ providerId: user.id }))]);
  const approved = profile.registrationStatus === 'approved';
  const live = services.filter((s) => s.listingStatus === 'approved');
  const pending = services.filter((s) => s.listingStatus === 'pending');

  return `
  ${pageHeader({
    eyebrow: KIND_LABELS[kind] + ' provider',
    title: `My ${kind === 'storage' ? 'storage facilities' : 'vehicles'}`,
    subtitle: 'Add a listing, keep capacity and pricing current, and pause anything you cannot take right now. Every new or edited listing is reviewed before it goes live.',
    photo: kind === 'storage' ? PHOTOS.page.silos : PHOTOS.page.workshop,
    actionsHtml: `<button class="btn btn-gold" data-add ${approved ? '' : 'disabled'}>${icon('plus')} Add listing</button>
      <a class="btn btn-light" href="/${kind}/bookings">${icon('inbox')} Requests</a>`,
    stats: [
      { label: 'Total listings', value: services.length },
      { label: 'Live', value: live.length },
      { label: 'Awaiting approval', value: pending.length },
      { label: 'Free capacity', value: formatKg(live.reduce((s, x) => s + (x.availableCapacityKg ?? 0), 0)) },
    ],
  })}

  ${approved ? '' : `<div class="mt-5">${banner({ tone: 'amber', iconName: 'lock', title: 'Registration not approved yet', text: 'You can submit listings once an administrator approves your business.', actionHtml: '<a class="btn btn-outline btn-sm" href="/settings">Need help?</a>' })}</div>`}

  <div class="grid gap-4 mt-5 sm:grid-cols-2 xl:grid-cols-4">
    ${statCard({ label: 'Live listings', value: live.length, icon: 'eye', hint: 'Visible to farmers' })}
    ${statCard({ label: 'Pending approval', value: pending.length, icon: 'clock', tone: 'gold', hint: 'Waiting for an administrator' })}
    ${statCard({ label: 'Paused', value: services.filter((s) => s.availability === 'unavailable').length, icon: 'pause', tone: 'red', hint: 'Hidden from search' })}
    ${statCard({ label: 'Total capacity', value: formatKg(services.reduce((s, x) => s + (x.capacityKg ?? 0), 0)), icon: kind === 'storage' ? 'warehouse' : 'truck', tone: 'blue', hint: 'Across all listings' })}
  </div>

  <div class="mt-5">
    ${sectionCard({
      title: 'Listings',
      subtitle: 'Editing an approved listing sends it back for approval',
      padded: false,
      bodyHtml: dataTable({
        rows: services,
        emptyHtml: emptyState({
          icon: kind === 'storage' ? 'warehouse' : 'truck', title: 'No listings yet',
          text: `Add your first ${kind === 'storage' ? 'storage facility' : 'vehicle'} to start receiving farmer requests.`,
          actionHtml: approved ? '<button class="btn btn-primary btn-sm" data-add>Add listing</button>' : '',
        }),
        columns: [
          { label: 'Listing', render: (s) => `<div class="flex items-center gap-2.5"><img src="${esc(photoOf(s, kind === 'storage' ? PHOTOS.storage : PHOTOS.transport))}" alt="" class="w-10 h-10 rounded-lg object-cover" loading="lazy" /><div><strong>${esc(s.title)}</strong><span class="block text-[11px] text-stone-500">${esc(kind === 'storage' ? s.storageType : s.vehicleType)} · ${esc(s.district)}</span></div></div>` },
          { label: 'Capacity', render: (s) => (kind === 'storage' ? `<strong>${esc(formatKg(s.availableCapacityKg))}</strong> free<span class="block text-[11px] text-stone-500">of ${esc(formatKg(s.capacityKg))}</span>` : esc(formatKg(s.capacityKg))) },
          { label: 'Price', render: (s) => (kind === 'storage' ? `${esc(formatPKR(s.pricePerKgPerMonth))}<span class="block text-[11px] text-stone-500">per kg / month</span>` : `${esc(formatPKR(s.baseFee))} + ${esc(formatPKR(s.pricePerKm))}/km`) },
          { label: 'Approval', render: (s) => `${statusBadge(s.listingStatus)}${s.adminNote ? `<span class="block text-[11px] text-[#B83A25] mt-1 max-w-[180px]">${esc(s.adminNote)}</span>` : ''}` },
          { label: 'Visibility', render: (s) => (s.listingStatus === 'approved' ? statusBadge(s.availability === 'unavailable' ? 'unavailable' : 'available', s.availability === 'unavailable' ? 'Paused' : 'Live') : '<span class="text-[11px] text-stone-400">Not public</span>') },
          { label: 'Actions', render: (s) => actionButtons([
            { action: 'edit', id: s.id, label: 'Edit', disabled: !approved },
            { action: 'photos', id: s.id, label: `Photos (${photosFrom(s.photos).length})` },
            s.listingStatus === 'approved' ? { action: 'toggle', id: s.id, label: s.availability === 'unavailable' ? 'Resume' : 'Pause' } : null,
            { action: 'delete', id: s.id, label: 'Delete', tone: 'danger' },
          ]) },
        ],
      }),
    })}
  </div>`;
}

function openForm(service = null) {
  const isEdit = Boolean(service);
  openFormModal({
    title: isEdit ? `Edit ${service.title}` : `Add a ${kind === 'storage' ? 'storage facility' : 'vehicle'}`,
    subtitle: 'An administrator reviews every listing (level 2 approval)',
    submitText: isEdit ? 'Save and resubmit' : 'Submit for approval',
    wide: true,
    bodyHtml: formFor(service ?? {}),
    schema: schemaFor(),
    onSubmit: async (values) => {
      if (isEdit) await providerService.updateService(service.id, profile.id, values);
      else await providerService.createService(profile.id, values);
      showToast(isEdit ? 'Listing updated and sent for approval.' : 'Listing submitted for approval.');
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
          subtitle: `${photosFrom(service.photos).length} uploaded photo${photosFrom(service.photos).length === 1 ? '' : 's'} · ${service.listingStatus}`,
          photos: photosFrom(service.photos),
          actions: approved ? [{ label: 'Edit listing', tone: 'primary', onClick: (close) => { close(); openForm(service); } }] : [],
        });
        return;
      }
      if (action === 'toggle') {
        await providerService.toggleAvailability(id, profile.id);
        showToast('Listing visibility updated.');
      } else if (action === 'delete') {
        const ok = await confirmDialog({ title: 'Delete this listing?', message: 'Farmers will no longer see it. This cannot be undone.', confirmText: 'Delete', danger: true });
        if (!ok) return;
        await providerService.deleteService(id, profile.id);
        showToast('Listing deleted.', 'info');
      }
      refresh();
    } catch (error) { toastError(error); }
  });
}
