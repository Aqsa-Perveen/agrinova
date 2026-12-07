// Find storage or transport: filtered provider cards with a working booking form.
import { pageHeader, emptyState, sectionCard, banner, statusBadge } from '../../components/ui.js';
import { openFormModal } from '../../components/modal.js';
import { openPhotoGallery } from '../../components/photos.js';
import { inputField, selectField, textareaField, provinceDistrictFields } from '../../components/forms.js';
import { showToast, toastError } from '../../components/toast.js';
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { formatPKR, formatKg, todayIso } from '../../utils/format.js';
import { PHOTOS, CROP_NAMES, KIND_LABELS } from '../../config/constants.js';
import { photoOf, photosFrom } from '../../utils/photos.js';
import { districtsFor } from '../../data/locations.js';
import * as bookingService from '../../services/bookingService.js';
import * as harvestService from '../../services/harvestService.js';
import { v } from '../../utils/validators.js';

let list = [];
let filter = { district: '', maxPrice: '', capacity: '' };
let kind = 'storage';
let myCrops = [];

const serviceCard = (s) => {
  const photos = photosFrom(s.photos);
  return `
  <article class="card card-hover overflow-hidden reveal">
    <div class="relative" style="height:132px">
      <button type="button" class="absolute inset-0 p-0 border-0 bg-transparent cursor-pointer" data-view="${esc(s.id)}" aria-label="View photos of ${esc(s.title)}">
        <img src="${esc(photoOf(s, kind === 'storage' ? PHOTOS.storage : PHOTOS.transport))}" alt="${esc(s.title)}" class="w-full h-full object-cover" loading="lazy" />
      </button>
      <div class="absolute inset-0 pointer-events-none" style="background:linear-gradient(to top,rgba(9,34,23,.82),transparent 70%)"></div>
      <div class="absolute inset-x-3 bottom-3 text-white pointer-events-none">
        <div class="text-[14px] font-extrabold leading-tight">${esc(s.title)}</div>
        <div class="text-[11px] text-[#CFE3D5]">${esc(s.district)}, ${esc(s.province)} · ${esc(s.providerName)}</div>
      </div>
      <span class="absolute right-3 top-3 badge badge-green pointer-events-none">${icon('shield', 'w-3 h-3')} verified</span>
      ${photos.length > 1 ? `<span class="absolute left-3 top-3 badge badge-stone pointer-events-none">${photos.length} photos</span>` : ''}
    </div>
    <div class="p-3.5">
      <div class="flex items-end justify-between gap-2">
        <div>
          <div class="text-[10px] uppercase tracking-wider text-stone-400 font-bold">${kind === 'storage' ? 'Price per kg / month' : 'Base + per km'}</div>
          <div class="text-[16px] font-extrabold text-forest">${kind === 'storage' ? `${esc(formatPKR(s.pricePerKgPerMonth))}` : `${esc(formatPKR(s.baseFee))} + ${esc(formatPKR(s.pricePerKm))}`}</div>
        </div>
        <div class="text-right">
          <div class="text-[10px] uppercase tracking-wider text-stone-400 font-bold">${kind === 'storage' ? 'Free space' : 'Capacity'}</div>
          <div class="text-[13px] font-bold text-forest">${esc(formatKg(kind === 'storage' ? s.availableCapacityKg : s.capacityKg))}</div>
        </div>
      </div>
      <div class="flex flex-wrap gap-1.5 mt-2.5">
        ${(kind === 'storage' ? s.supportedCrops : s.serviceAreas).slice(0, 3).map((t) => `<span class="badge badge-stone">${esc(t)}</span>`).join('')}
        ${s.facilities?.slice(0, 2).map((t) => `<span class="badge badge-blue">${esc(t)}</span>`).join('') ?? ''}
      </div>
      <p class="text-[12px] text-stone-500 leading-snug mt-2 line-clamp-2">${esc(s.description || '')}</p>
      <div class="flex gap-2 mt-3">
        ${photos.length ? `<button class="btn btn-outline btn-sm" data-view="${esc(s.id)}">${icon('eye', 'w-3.5 h-3.5')} Photos (${photos.length})</button>` : ''}
        <button class="btn btn-primary btn-sm flex-1" data-book="${esc(s.id)}">${icon('calendar', 'w-3.5 h-3.5')} Book this ${kind === 'storage' ? 'storage' : 'vehicle'}</button>
      </div>
    </div>
  </article>`;
};

export async function render({ user, route }) {
  kind = route.kind;
  list = await bookingService.listPublicServices(kind);
  const harvests = await harvestService.listHarvestsForFarmer(user.id);
  myCrops = [...new Set(harvests.map((h) => h.crop))];
  const districts = [...new Set(list.map((s) => s.district))].sort();
  const cheapest = list.length ? Math.min(...list.map((s) => (kind === 'storage' ? s.pricePerKgPerMonth : s.baseFee))) : 0;

  return `
  ${pageHeader({
    eyebrow: 'Logistics',
    title: kind === 'storage' ? 'Find storage near your farm' : 'Find transport for your harvest',
    subtitle: kind === 'storage'
      ? 'Compare approved godowns, silos and cold stores by free capacity, price per kg per month and facilities.'
      : 'Approved trucks and vans with transparent base fee plus price per kilometre.',
    photo: kind === 'storage' ? PHOTOS.page.godown : PHOTOS.page.fieldTruck,
    actionsHtml: `<a class="btn btn-gold" href="/farmer/${kind === 'storage' ? 'transport' : 'storage'}">${icon(kind === 'storage' ? 'truck' : 'warehouse')} ${kind === 'storage' ? 'Find transport' : 'Find storage'}</a>
      <a class="btn btn-light" href="/farmer/bookings">${icon('package')} My bookings</a>`,
    stats: [
      { label: 'Approved providers', value: new Set(list.map((s) => s.providerId)).size },
      { label: 'Live listings', value: list.length },
      { label: 'Districts covered', value: new Set(list.map((s) => s.district)).size },
      { label: kind === 'storage' ? 'Lowest price/kg' : 'Lowest base fee', value: cheapest ? formatPKR(cheapest) : '—' },
    ],
  })}

  ${myCrops.length ? '' : `<div class="mt-5">${banner({ tone: 'blue', iconName: 'info', title: 'Tip: add a harvest first', text: 'Your crop list is used to check what a store accepts and to pre-fill booking forms.', actionHtml: '<a class="btn btn-outline btn-sm" href="/farmer/harvests">Add harvest</a>' })}</div>`}

  <div class="card card-pad mt-5 reveal">
    <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div>
        <label class="label" for="f-district">District</label>
        <select class="select" id="f-district"><option value="">All districts</option>${districts.map((d) => `<option value="${esc(d)}">${esc(d)}</option>`).join('')}</select>
      </div>
      <div>
        <label class="label" for="f-price">${kind === 'storage' ? 'Max price / kg / month' : 'Max base fee'}</label>
        <input class="input" id="f-price" type="number" min="0" placeholder="${kind === 'storage' ? 'e.g. 3' : 'e.g. 5000'}" />
      </div>
      <div>
        <label class="label" for="f-capacity">Minimum capacity (kg)</label>
        <input class="input" id="f-capacity" type="number" min="0" placeholder="e.g. 5000" />
      </div>
      <div class="flex items-end">
        <button class="btn btn-outline w-full" id="f-reset">${icon('refresh', 'w-3.5 h-3.5')} Reset filters</button>
      </div>
    </div>
  </div>

  <div class="flex items-center justify-between mt-6 mb-3">
    <h2 class="text-[18px] text-forest">${KIND_LABELS[kind]} providers</h2>
    <span class="text-[12px] text-stone-500"><span id="svc-count">${list.length}</span> available</span>
  </div>
  <div id="service-grid" class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">${list.length ? list.map(serviceCard).join('') : `<div class="sm:col-span-2 xl:col-span-3">${emptyState({ icon: 'search', title: `No ${kind} providers available`, text: 'Try again later — new providers are approved every week.' })}</div>`}</div>`;
}

function paint(root) {
  const rows = list.filter((s) => {
    if (filter.district && s.district !== filter.district) return false;
    if (filter.maxPrice && (kind === 'storage' ? s.pricePerKgPerMonth : s.baseFee) > Number(filter.maxPrice)) return false;
    if (filter.capacity && (kind === 'storage' ? s.availableCapacityKg : s.capacityKg) < Number(filter.capacity)) return false;
    return true;
  });
  root.querySelector('#service-grid').innerHTML = rows.length ? rows.map(serviceCard).join('')
    : `<div class="sm:col-span-2 xl:col-span-3">${emptyState({ icon: 'search', title: 'Nothing matches these filters', text: 'Try a wider capacity or a higher price limit.' })}</div>`;
  root.querySelector('#svc-count').textContent = rows.length;
}

export function mount(ctx) {
  const { root, user, refresh } = ctx;
  const district = root.querySelector('#f-district');
  const price = root.querySelector('#f-price');
  const capacity = root.querySelector('#f-capacity');
  const read = () => { filter = { district: district.value, maxPrice: price.value, capacity: capacity.value }; paint(root); };
  district.addEventListener('change', read);
  price.addEventListener('input', read);
  capacity.addEventListener('input', read);
  root.querySelector('#f-reset').addEventListener('click', () => {
    district.value = ''; price.value = ''; capacity.value = '';
    filter = { district: '', maxPrice: '', capacity: '' };
    paint(root);
  });

  root.addEventListener('click', (event) => {
    const view = event.target.closest('[data-view]');
    if (view) {
      const service = list.find((s) => s.id === view.dataset.view);
      if (!service) return;
      const row = (label, value) => `<div class="flex items-start justify-between gap-3 border-b border-[#EDF1E8] py-1.5 text-[12px]"><span class="text-stone-500">${esc(label)}</span><span class="font-semibold text-forest text-right">${value}</span></div>`;
      openPhotoGallery({
        title: service.title,
        subtitle: `${service.providerName} · ${service.district}, ${service.province}`,
        photos: photosFrom(service.photos),
        detailsHtml: `<div class="grid gap-x-5 sm:grid-cols-2 mb-4">
          ${row(kind === 'storage' ? 'Storage type' : 'Vehicle type', esc(kind === 'storage' ? service.storageType : service.vehicleType))}
          ${row('Capacity', esc(formatKg(kind === 'storage' ? service.availableCapacityKg : service.capacityKg)))}
          ${row('Price', kind === 'storage' ? `${esc(formatPKR(service.pricePerKgPerMonth))} / kg / month` : `${esc(formatPKR(service.baseFee))} + ${esc(formatPKR(service.pricePerKm))} / km`)}
          ${row('Facilities', esc((kind === 'storage' ? service.facilities : service.transportTypes)?.join(', ') || '—'))}
          ${service.description ? `<div class="sm:col-span-2 pt-2 text-[13px] text-stone-600 leading-relaxed">${esc(service.description)}</div>` : ''}
        </div>`,
        actions: [{ label: `Book this ${kind === 'storage' ? 'storage' : 'vehicle'}`, tone: 'primary', onClick: (close) => { close(); openBookingModal(service, user, refresh); } }],
      });
      return;
    }
    const button = event.target.closest('[data-book]');
    if (!button) return;
    const service = list.find((s) => s.id === button.dataset.book);
    openBookingModal(service, user, refresh);
  });
}

function openBookingModal(service, user, refresh) {
  const isStorage = kind === 'storage';
  const cropOptions = isStorage ? service.supportedCrops.map((c) => ({ value: c, label: c })) : CROP_NAMES.map((c) => ({ value: c, label: c }));
  openFormModal({
    title: `Book ${service.title}`,
    subtitle: `${service.providerName} · ${service.district}`,
    submitText: 'Send booking request',
    wide: true,
    bodyHtml: `
      ${photosFrom(service.photos).length ? `<div class="flex gap-2 mb-3 overflow-x-auto pb-1">${photosFrom(service.photos).map((src, i) => `<img src="${esc(src)}" alt="${esc(service.title)} photo ${i + 1}" class="w-20 h-16 rounded-lg object-cover flex-none" loading="lazy" />`).join('')}</div>` : ''}
      <div class="rounded-xl bg-brand-50 border border-brand-200 px-3 py-2.5 text-[12px] text-brand-900 mb-3">
        ${isStorage
          ? `Free capacity ${esc(formatKg(service.availableCapacityKg))} · ${esc(formatPKR(service.pricePerKgPerMonth))} per kg per month`
          : `${esc(formatKg(service.capacityKg))} capacity · ${esc(formatPKR(service.baseFee))} base + ${esc(formatPKR(service.pricePerKm))} per km`}
      </div>
      <div class="grid gap-x-4 sm:grid-cols-2">
        ${selectField({ name: 'crop', label: 'Crop', options: cropOptions, required: true })}
        ${inputField({ name: 'quantityKg', label: 'Quantity (kg)', type: 'number', required: true, min: 1, step: 'any', placeholder: 'e.g. 5000' })}
        ${inputField({ name: 'date', label: isStorage ? 'Storage start date' : 'Pickup date', type: 'date', value: todayIso(), required: true })}
        ${isStorage ? inputField({ name: 'durationMonths', label: 'Duration (months)', type: 'number', min: 1, step: 1, value: 1, required: true }) : inputField({ name: 'distanceKm', label: 'Distance (km)', type: 'number', min: 1, step: 1, placeholder: 'e.g. 120', required: true })}
      </div>
      ${isStorage ? '' : `<div class="grid gap-x-4 sm:grid-cols-2">
        ${inputField({ name: 'pickupLocation', label: 'Pickup location', required: true, placeholder: 'Village / district' })}
        ${inputField({ name: 'destination', label: 'Destination', required: true, placeholder: 'Market / city' })}
      </div>`}
      ${textareaField({ name: 'note', label: 'Note for the provider (optional)', placeholder: 'Loading help, timing…' })}
      <div class="rounded-xl bg-[#F8FAF5] border border-[#EDF0E7] px-3 py-2 text-[12px] text-stone-600" id="estimate-box">
        Cost estimate: enter a quantity to see the estimate.
      </div>`,
    schema: {
      crop: [v.required('Choose a crop')],
      quantityKg: [v.required('Enter a quantity'), v.positive('Quantity must be greater than zero')],
      date: [v.required('Choose a date')],
      ...(isStorage
        ? { durationMonths: [v.required('Enter a duration'), v.positive('Choose at least one month')] }
        : { distanceKm: [v.required('Enter the distance'), v.positive('Enter a distance in km')], pickupLocation: [v.required('Enter the pickup location')], destination: [v.required('Enter the destination')] }),
    },
    onSubmit: async (values) => {
      await bookingService.createBooking(user.id, { kind, serviceId: service.id, ...values });
      showToast('Booking request sent. The provider will reply shortly.');
      refresh();
    },
  });

  // Live cost estimate inside the modal.
  setTimeout(() => {
    const form = document.querySelector('.modal-panel form');
    const box = document.getElementById('estimate-box');
    if (!form || !box) return;
    const update = () => {
      const data = Object.fromEntries(new FormData(form).entries());
      const qty = Number(data.quantityKg) || 0;
      if (!qty) { box.textContent = 'Cost estimate: enter a quantity to see the estimate.'; return; }
      const total = isStorage
        ? qty * service.pricePerKgPerMonth * (Number(data.durationMonths) || 1)
        : service.baseFee + service.pricePerKm * (Number(data.distanceKm) || 0);
      box.innerHTML = `Estimated cost <strong class="text-forest">${esc(formatPKR(Math.round(total)))}</strong> — the provider confirms the final amount.`;
    };
    form.addEventListener('input', update);
    update();
  }, 20);
}
