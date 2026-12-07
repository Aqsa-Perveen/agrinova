// Registration for the four public roles. Providers start as "pending".
import { register } from '../../services/authService.js';
import { ROLES, ROLE_HOME } from '../../config/constants.js';
import { inputField, selectField, textareaField, provinceDistrictFields, bindProvinceDistrict, applyFieldErrors } from '../../components/forms.js';
import { showToast, toastError } from '../../components/toast.js';
import { SOIL_TYPES, IRRIGATION, LAND_UNITS } from '../../config/constants.js';
import { v } from '../../utils/validators.js';
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { picture } from '../../utils/media.js';
import { videoLayer, videoToggle, mountBgVideo, unmountBgVideo } from '../../components/bgVideo.js';

const ROLE_TABS = [
  { role: ROLES.FARMER, label: 'Farmer', icon: 'sprout' },
  { role: ROLES.BUYER, label: 'Buyer', icon: 'basket' },
  { role: ROLES.STORAGE, label: 'Storage', icon: 'warehouse' },
  { role: ROLES.TRANSPORT, label: 'Transport', icon: 'truck' },
];

const HEADINGS = {
  farmer: ['Create your farmer account', 'Sell directly to buyers and manage every harvest in one place.'],
  buyer: ['Create your buyer account', 'Source graded produce straight from verified Pakistani farms.'],
  storage_provider: ['Register your storage business', 'List godowns, silos and cold stores. An administrator verifies every provider.'],
  transport_provider: ['Register your transport business', 'Publish your fleet and receive farm loads. Registration is verified first.'],
};

const slugFor = (role) => (ROLE_TABS.some((t) => t.role === role) ? role : ROLES.FARMER);

export function render({ user, params }) {
  const role = slugFor(params.role);
  const [title, subtitle] = HEADINGS[role];

  const roleFields = {
    farmer: `
      ${inputField({ name: 'village', label: 'Village / Chak', placeholder: 'e.g. Harappa' })}
      ${inputField({ name: 'farmSize', label: 'Farm size', type: 'number', min: 0, step: 'any', placeholder: 'e.g. 12' })}
      ${selectField({ name: 'landUnit', label: 'Land unit', options: LAND_UNITS, value: 'acre', includeBlank: false })}
      ${selectField({ name: 'soilType', label: 'Soil type', options: SOIL_TYPES })}
      ${selectField({ name: 'irrigation', label: 'Irrigation', options: IRRIGATION })}
      ${inputField({ name: 'experienceYears', label: 'Farming experience (years)', type: 'number', min: 0, step: 1 })}`,
    buyer: `
      ${inputField({ name: 'businessName', label: 'Business name', required: true, placeholder: 'e.g. Lahore Fresh Mart' })}
      ${inputField({ name: 'address', label: 'Business address', placeholder: 'Market / area' })}`,
    storage_provider: `
      ${inputField({ name: 'businessName', label: 'Business name', required: true, placeholder: 'e.g. Punjab Cold Chain' })}
      ${inputField({ name: 'address', label: 'Business address', placeholder: 'Road / area' })}
      ${textareaField({ name: 'description', label: 'What do you store?', placeholder: 'Capacity, crops, facilities…' })}`,
    transport_provider: `
      ${inputField({ name: 'businessName', label: 'Business name', required: true, placeholder: 'e.g. Rehmat Goods Transport' })}
      ${inputField({ name: 'address', label: 'Business address', placeholder: 'Truck adda / area' })}
      ${textareaField({ name: 'description', label: 'Fleet description', placeholder: 'Vehicles, routes, capacity…' })}`,
  }[role];

  return `
  <section class="min-h-[calc(100vh-64px)] bg-cream">
    <div class="grid lg:grid-cols-[1fr_1.05fr]">
      <div class="relative hidden lg:block overflow-hidden lg:order-1" data-video-panel>
        ${picture(`/images/${role === 'storage_provider' ? 'storage' : role === 'transport_provider' ? 'transport' : role === 'buyer' ? 'market' : 'farmer'}-banner-1280.webp`, { alt: '', className: 'absolute inset-0 w-full h-full object-cover', sizes: '(min-width: 1024px) 50vw, 100vw', loading: 'eager' })}
        ${videoLayer()}
        <div class="auth-video-shade" aria-hidden="true"></div>
        <div class="relative z-10 h-full flex flex-col justify-center p-12 text-white">
          <span class="eyebrow">${icon('shield')} Verified marketplace</span>
          <p class="hero-title mt-4 max-w-sm">Join ${role === 'farmer' ? 'the farmers' : role === 'buyer' ? 'the buyers' : 'the providers'} already on AgriNova.</p>
          <ul class="mt-6 space-y-3 text-[13px] text-[#CFE3D5]">
            <li class="flex gap-2.5">${icon('check', 'w-4 h-4 mt-0.5')} No commission on inquiries</li>
            <li class="flex gap-2.5">${icon('check', 'w-4 h-4 mt-0.5')} Transparent storage and transport pricing</li>
            <li class="flex gap-2.5">${icon('check', 'w-4 h-4 mt-0.5')} Administrator-verified providers</li>
          </ul>
        </div>
        ${videoToggle()}
      </div>

      <div class="px-5 sm:px-10 py-10 min-w-0 lg:order-2">
        <a href="/" class="inline-flex items-center gap-2 text-[12px] font-semibold text-brand-700 mb-5">${icon('arrowRight', 'w-4 h-4 rotate-180')} Back to homepage</a>
        <h1 class="text-[28px] text-forest leading-tight">${esc(title)}</h1>
        <p class="text-[13px] text-stone-500 mt-1.5">${esc(subtitle)}</p>

        <div class="tabs mt-5 flex-wrap">
          ${ROLE_TABS.map((t) => `<a class="tab ${t.role === role ? 'active' : ''}" href="/register/${t.role}">${icon(t.icon, 'w-3.5 h-3.5')} ${esc(t.label)}</a>`).join('')}
        </div>

        <form id="register-form" class="card card-pad mt-4" novalidate>
          <div class="grid gap-x-4 sm:grid-cols-2">
            ${inputField({ name: 'fullName', label: 'Full name', required: true, cls: 'sm:col-span-1', placeholder: 'Muhammad Aslam' })}
            ${inputField({ name: 'phone', label: 'Mobile number', required: true, placeholder: '0300-1234567' })}
            ${inputField({ name: 'email', label: 'Email address', type: 'email', required: true, cls: 'sm:col-span-2', placeholder: 'you@example.pk' })}
            ${inputField({ name: 'password', label: 'Password', type: 'password', required: true, help: 'At least 8 characters.', placeholder: 'Choose a password' })}
            ${inputField({ name: 'confirm', label: 'Confirm password', type: 'password', required: true, placeholder: 'Repeat password' })}
          </div>
          ${provinceDistrictFields({ province: 'Punjab' })}
          <div class="grid gap-x-4 sm:grid-cols-2 mt-4">${roleFields}</div>
          <div class="err hidden mt-3" data-form-error role="alert" tabindex="-1"></div>
          <button class="btn btn-primary w-full mt-4" type="submit">
            ${icon('plus')} Create ${esc(ROLE_TABS.find((t) => t.role === role)?.label ?? '')} account
          </button>
          <p class="text-[11px] text-stone-500 mt-3 text-center">
            Your data is saved to the AgriNova server. Provider accounts need administrator approval before listing services.
          </p>
        </form>
        <p class="text-[13px] text-stone-600 mt-4 text-center">Already registered? <a href="/login" class="font-bold text-brand-700">Sign in</a></p>
      </div>
    </div>
  </section>`;
}

export function mount({ root, params }) {
  mountBgVideo(root);
  const role = slugFor(params.role);
  const form = root.querySelector('#register-form');
  const errorBox = root.querySelector('[data-form-error]');
  bindProvinceDistrict(form);

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorBox.classList.add('hidden');
    errorBox.textContent = '';
    const data = Object.fromEntries(new FormData(form).entries());

    const errors = {};
    if (!data.fullName.trim()) errors.fullName = 'Enter your full name';
    if (!/^03\d{2}[- ]?\d{7}$/.test(data.phone.trim())) errors.phone = 'Enter a valid mobile number (03xx-xxxxxxx)';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.email)) errors.email = 'Enter a valid email address';
    if (data.password.length < 8) errors.password = 'Use at least 8 characters';
    if (data.password !== data.confirm) errors.confirm = 'Passwords do not match';
    if (!data.province) errors.province = 'Choose a province';
    if (!data.district) errors.district = 'Choose a district';
    if (['buyer', 'storage_provider', 'transport_provider'].includes(role) && !data.businessName?.trim()) errors.businessName = 'Enter your business name';

    applyFieldErrors(form, errors);
    if (Object.keys(errors).length) return;

    const button = form.querySelector('button[type="submit"]');
    const original = button.innerHTML;
    button.disabled = true;
    button.innerHTML = '<span class="spinner" aria-hidden="true"></span> Creating account…';
    const result = await register(role, data);
    button.disabled = false;
    button.innerHTML = original;
    if (!result.ok) {
      errorBox.textContent = result.error;
      errorBox.classList.remove('hidden');
      errorBox.focus();
      return;
    }
    if (result.user.registrationStatus === 'pending') {
      showToast('Account created. An administrator will verify your business shortly.', 'info');
    } else {
      showToast(`Welcome to AgriNova, ${result.user.fullName.split(' ')[0]}.`, 'success');
    }
    location.replace(ROLE_HOME[result.user.role]);
  });
}

export function unmount() {
  unmountBgVideo();
}
