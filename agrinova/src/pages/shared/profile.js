// Role-aware profile page (farmer, buyer, storage and transport providers).
import { pageHeader, statCard, sectionCard, statusBadge, metaRow, banner } from '../../components/ui.js';
import { inputField, selectField, textareaField, provinceDistrictFields, bindProvinceDistrict, applyFieldErrors } from '../../components/forms.js';
import { photoField, bindPhotoField, openPhotoGallery } from '../../components/photos.js';
import { showToast, toastError } from '../../components/toast.js';
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { photosFrom, photoOf } from '../../utils/photos.js';
import { formatDate, formatKg, formatPKR } from '../../utils/format.js';
import { PHOTOS, ROLE_LABELS, SOIL_TYPES, IRRIGATION, LAND_UNITS } from '../../config/constants.js';
import { getUser, updateProfile } from '../../services/userService.js';
import { listHarvestsForFarmer, summaryForFarmer } from '../../services/harvestService.js';
import { listForFarmer } from '../../services/bookingService.js';
import { listInquiriesForFarmer, listInquiriesForBuyer } from '../../services/marketplaceService.js';
import { listServices } from '../../services/providerService.js';
import { v } from '../../utils/validators.js';

const photoFor = (role) => ({ farmer: PHOTOS.farmer, buyer: PHOTOS.market, storage_provider: PHOTOS.storage, transport_provider: PHOTOS.transport }[role] ?? PHOTOS.home);

const photosLabel = (role) => role === 'farmer' ? 'Photos of your farm and crops'
  : role === 'storage_provider' ? 'Photos of your storage facility'
    : role === 'transport_provider' ? 'Photos of your vehicles' : 'Photos of your business';

let currentPhotos = [];

const photoGrid = (photos) => `
  <div class="photo-previews">
    ${photos.map((src, i) => `<button type="button" class="photo-thumb" data-profile-photo="${i}" aria-label="Open photo ${i + 1}">
      <img src="${esc(src)}" alt="Uploaded photo ${i + 1}" loading="lazy" />
      ${i === 0 ? '<span class="photo-cover-badge">Cover</span>' : ''}
    </button>`).join('')}
  </div>`;

export async function render({ user }) {
  const profile = await getUser(user.id);
  const isFarmer = profile.role === 'farmer';
  const isBuyer = profile.role === 'buyer';
  const isProvider = ['storage_provider', 'transport_provider'].includes(profile.role);
  const summary = isFarmer ? summaryForFarmer(profile.id) : null;
  const bookings = isFarmer ? listForFarmer(profile.id) : [];
  const inquiries = isFarmer ? await listInquiriesForFarmer(profile.id) : isBuyer ? await listInquiriesForBuyer(profile.id) : [];
  const services = isProvider ? listServices({ providerId: profile.id }) : [];
  const uploaded = photosFrom(profile.photos);
  currentPhotos = uploaded;

  return `
  ${pageHeader({
    eyebrow: ROLE_LABELS[profile.role],
    title: isProvider ? profile.businessName || profile.fullName : 'My profile',
    subtitle: isFarmer
      ? 'Keep your farm details accurate — buyers and providers use them to judge distance, capacity and crop suitability.'
      : isBuyer
        ? 'Your business details appear to farmers when you send an inquiry.'
        : 'Your verified business details are shown on every listing you publish.',
    photo: photoOf(profile, photoFor(profile.role)),
    actionsHtml: `<a class="btn btn-gold" href="${isFarmer ? '/farmer/harvests' : isBuyer ? '/marketplace' : '/' + (profile.role === 'storage_provider' ? 'storage' : 'transport') + '/services'}">${icon(isFarmer ? 'wheat' : isBuyer ? 'basket' : 'layers')} ${isFarmer ? 'My harvests' : isBuyer ? 'Marketplace' : 'My listings'}</a>
      <a class="btn btn-light" href="/settings">${icon('settings')} Account settings</a>`,
    stats: isFarmer
      ? [{ label: 'Farm size', value: `${profile.farmSize ?? '—'} ${profile.landUnit ?? ''}` }, { label: 'Harvests', value: summary.total }, { label: 'Bookings', value: bookings.length }, { label: 'Inquiries', value: inquiries.length }]
      : isProvider
        ? [{ label: 'Listings', value: services.length }, { label: 'Approved', value: services.filter((s) => s.listingStatus === 'approved').length }, { label: 'Member since', value: formatDate(profile.createdAt) }, { label: 'Status', value: profile.registrationStatus }]
        : [{ label: 'Inquiries sent', value: inquiries.length }, { label: 'Accepted', value: inquiries.filter((q) => q.status === 'accepted').length }, { label: 'District', value: profile.district || '—' }, { label: 'Member since', value: formatDate(profile.createdAt) }],
  })}

  ${profile.role === 'storage_provider' || profile.role === 'transport_provider'
    ? profile.registrationStatus === 'approved' ? '' : `<div class="mt-5">${banner({
        tone: profile.registrationStatus === 'rejected' ? 'red' : 'amber', iconName: 'shield',
        title: `Registration ${profile.registrationStatus}`,
        text: profile.registrationStatus === 'rejected' ? profile.registrationNote || 'Contact AgriNova support for details.' : 'An administrator is verifying your business. You will be notified by email and in notifications.',
      })}</div>`
    : ''}

  <div class="grid gap-5 mt-5 lg:grid-cols-[1.4fr_1fr]">
    ${sectionCard({
      title: 'Profile details',
      subtitle: 'Changes are saved to this browser only (demo)',
      bodyHtml: `
        <form id="profile-form" novalidate>
          <div class="grid gap-x-4 sm:grid-cols-2">
            ${inputField({ name: 'fullName', label: 'Full name', value: profile.fullName, required: true })}
            ${inputField({ name: 'email', label: 'Email address', type: 'email', value: profile.email, required: true })}
            ${inputField({ name: 'phone', label: 'Mobile number', value: profile.phone, required: true, placeholder: '0300-1234567' })}
            ${isProvider || isBuyer ? inputField({ name: 'businessName', label: 'Business name', value: profile.businessName }) : inputField({ name: 'village', label: 'Village / Chak', value: profile.village })}
          </div>
          ${provinceDistrictFields({ province: profile.province, district: profile.district })}
          <div class="grid gap-x-4 sm:grid-cols-2 mt-4">
            ${isFarmer ? `
              ${inputField({ name: 'tehsil', label: 'Tehsil', value: profile.tehsil })}
              ${inputField({ name: 'farmSize', label: 'Farm size', type: 'number', value: profile.farmSize, min: 0, step: 'any' })}
              ${selectField({ name: 'landUnit', label: 'Land unit', options: LAND_UNITS, value: profile.landUnit, includeBlank: false })}
              ${selectField({ name: 'soilType', label: 'Soil type', options: SOIL_TYPES, value: profile.soilType })}
              ${selectField({ name: 'irrigation', label: 'Irrigation', options: IRRIGATION, value: profile.irrigation })}
              ${inputField({ name: 'experienceYears', label: 'Farming experience (years)', type: 'number', value: profile.experienceYears, min: 0 })}
            ` : `
              ${inputField({ name: 'address', label: 'Business address', value: profile.address, cls: 'sm:col-span-2' })}
              ${isBuyer ? inputField({ name: 'village', label: 'Area / market', value: profile.village }) : ''}
            `}
          </div>
          ${textareaField({ name: 'description', label: isFarmer ? 'About your farm' : 'About your business', value: profile.description, placeholder: 'What you grow, store or buy…' })}
          <div class="mt-4">
            ${photoField({
              photos: uploaded,
              label: photosLabel(profile.role),
              help: 'Drag photos in or choose them from your phone gallery. Up to 6 photos, resized automatically. The first photo is your cover photo.',
            })}
          </div>
          <div class="err hidden mt-3" data-form-error role="alert"></div>
          <div class="flex flex-wrap gap-2 mt-2">
            <button class="btn btn-primary" type="submit">${icon('check')} Save changes</button>
            <button class="btn btn-outline" type="reset">Reset form</button>
          </div>
        </form>`,
    })}

    <div class="space-y-5">
      ${sectionCard({
        title: 'Your photos',
        subtitle: uploaded.length ? `${uploaded.length} photo${uploaded.length === 1 ? '' : 's'} saved` : 'No photos uploaded yet',
        bodyHtml: uploaded.length
          ? photoGrid(uploaded)
          : `<div class="gallery-empty">${icon('upload', 'w-5 h-5')} <span>Add photos in the form to show your ${isFarmer ? 'farm and crops' : isProvider ? 'facility and vehicles' : 'business'}.</span></div>`,
      })}
      ${sectionCard({
        title: 'Account summary',
        bodyHtml: `
          <div class="flex items-center gap-3 mb-3">
            <span class="avatar avatar-lg">${esc(profile.fullName.split(' ').map((p) => p[0]).slice(0, 2).join(''))}</span>
            <div class="min-w-0">
              <div class="text-[14px] font-extrabold text-forest truncate">${esc(profile.fullName)}</div>
              <div class="text-[12px] text-stone-500 truncate">${esc(profile.email)}</div>
              <div class="mt-1">${statusBadge(profile.active === false ? 'suspended' : 'approved', profile.active === false ? 'Suspended' : ROLE_LABELS[profile.role] + ' · active')}</div>
            </div>
          </div>
          ${metaRow('Phone', esc(profile.phone || '—'))}
          ${metaRow('Province', esc(profile.province || '—'))}
          ${metaRow('District', esc(profile.district || '—'))}
          ${isFarmer ? metaRow('Farm size', `${esc(profile.farmSize ?? '—')} ${esc(profile.landUnit ?? '')}`) : ''}
          ${isProvider ? metaRow('Registration', statusBadge(profile.registrationStatus)) : ''}
          ${metaRow('Member since', esc(formatDate(profile.createdAt)))}`,
      })}
      ${sectionCard({
        title: isFarmer ? 'Farm snapshot' : isBuyer ? 'Sourcing snapshot' : 'Business snapshot',
        bodyHtml: isFarmer ? `
          <div class="grid grid-cols-2 gap-2">
            <div class="rounded-xl bg-[#F8FAF5] p-3"><div class="text-[10px] uppercase tracking-wider text-stone-400 font-bold">Stock</div><div class="text-[14px] font-extrabold text-forest">${esc(formatKg(summary.totalKg))}</div></div>
            <div class="rounded-xl bg-[#F8FAF5] p-3"><div class="text-[10px] uppercase tracking-wider text-stone-400 font-bold">Published</div><div class="text-[14px] font-extrabold text-forest">${summary.published}</div></div>
            <div class="rounded-xl bg-[#F8FAF5] p-3"><div class="text-[10px] uppercase tracking-wider text-stone-400 font-bold">Bookings</div><div class="text-[14px] font-extrabold text-forest">${bookings.length}</div></div>
            <div class="rounded-xl bg-[#F8FAF5] p-3"><div class="text-[10px] uppercase tracking-wider text-stone-400 font-bold">Inquiries</div><div class="text-[14px] font-extrabold text-forest">${inquiries.length}</div></div>
          </div>` : isBuyer ? `
          <div class="grid grid-cols-2 gap-2">
            <div class="rounded-xl bg-[#F8FAF5] p-3"><div class="text-[10px] uppercase tracking-wider text-stone-400 font-bold">Inquiries</div><div class="text-[14px] font-extrabold text-forest">${inquiries.length}</div></div>
            <div class="rounded-xl bg-[#F8FAF5] p-3"><div class="text-[10px] uppercase tracking-wider text-stone-400 font-bold">Accepted</div><div class="text-[14px] font-extrabold text-forest">${inquiries.filter((q) => q.status === 'accepted').length}</div></div>
          </div>` : `
          <div class="grid grid-cols-2 gap-2">
            <div class="rounded-xl bg-[#F8FAF5] p-3"><div class="text-[10px] uppercase tracking-wider text-stone-400 font-bold">Listings</div><div class="text-[14px] font-extrabold text-forest">${services.length}</div></div>
            <div class="rounded-xl bg-[#F8FAF5] p-3"><div class="text-[10px] uppercase tracking-wider text-stone-400 font-bold">Capacity</div><div class="text-[14px] font-extrabold text-forest">${esc(formatKg(services.reduce((s, x) => s + (x.capacityKg ?? 0), 0)))}</div></div>
          </div>`,
      })}
      ${sectionCard({ title: 'Verification & trust', bodyHtml: `
        <ul class="space-y-2 text-[12px] text-stone-600">
          <li class="flex gap-2">${icon('check', 'w-4 h-4 text-brand-600 mt-0.5')} Phone number stored and shared only after a deal</li>
          <li class="flex gap-2">${icon('check', 'w-4 h-4 text-brand-600 mt-0.5')} ${isProvider ? 'Business approved by an administrator' : 'Account verified automatically in the demo'}</li>
          <li class="flex gap-2">${icon('shield', 'w-4 h-4 text-brand-600 mt-0.5')} Demo data — never enter real passwords</li>
        </ul>` })}
    </div>
  </div>`;
}

export function mount({ root, user, refresh }) {
  const form = root.querySelector('#profile-form');
  bindProvinceDistrict(form);
  bindPhotoField(form);

  root.querySelectorAll('[data-profile-photo]').forEach((button) => {
    button.addEventListener('click', () => {
      openPhotoGallery({ title: 'Your photos', subtitle: 'Only you and administrators can see these.', photos: currentPhotos });
    });
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(form).entries());
    const errors = {};
    if (!values.fullName?.trim()) errors.fullName = 'Enter your full name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(values.email || '')) errors.email = 'Enter a valid email address.';
    if (values.phone && !/^03\d{2}[- ]?\d{7}$/.test(values.phone)) errors.phone = 'Enter a valid mobile number (03xx-xxxxxxx).';
    applyFieldErrors(form, errors);
    if (Object.keys(errors).length) return;

    const button = form.querySelector('button[type="submit"]');
    const errorBox = form.querySelector('[data-form-error]');
    const original = button.innerHTML;
    button.disabled = true;
    button.innerHTML = '<span class="spinner" aria-hidden="true"></span> Saving…';
    try {
      await updateProfile(user.id, values);
      showToast('Profile updated.');
      refresh();
    } catch (error) {
      toastError(error);
      if (errorBox) { errorBox.textContent = error.message || 'Could not save your profile.'; errorBox.classList.remove('hidden'); }
      button.disabled = false;
      button.innerHTML = original;
    }
  });
}
