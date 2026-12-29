// Registration for the four public roles. Providers start as "pending".
import { register } from '../../services/authService.js';
import { ROLES, ROLE_HOME } from '../../config/constants.js';
import { inputField, selectField, textareaField, provinceDistrictFields, bindProvinceDistrict, applyFieldErrors } from '../../components/forms.js';
import { showToast } from '../../components/toast.js';
import { SOIL_TYPES, IRRIGATION, LAND_UNITS } from '../../config/constants.js';
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { picture } from '../../utils/media.js';
import { t } from '../../services/language.js';
import { videoLayer, videoToggle, mountBgVideo, unmountBgVideo } from '../../components/bgVideo.js';

const ROLE_TABS = [
  { role: ROLES.FARMER, label: 'Farmer', icon: 'sprout' },
  { role: ROLES.BUYER, label: 'Buyer', icon: 'basket' },
  { role: ROLES.STORAGE, label: 'Storage', icon: 'warehouse' },
  { role: ROLES.TRANSPORT, label: 'Transport', icon: 'truck' },
];

const HEADINGS = {
  farmer: { title: 'Create your farmer account', text: 'Sell directly to buyers and manage every harvest in one place.' },
  buyer: { title: 'Create your buyer account', text: 'Source graded produce straight from verified Pakistani farms.' },
  storage_provider: { title: 'Register your storage business', text: 'List godowns, silos and cold stores. An administrator verifies every provider.' },
  transport_provider: { title: 'Register your transport business', text: 'Publish your fleet and receive farm loads. Registration is verified first.' },
};

const slugFor = (role) => (ROLE_TABS.some((item) => item.role === role) ? role : ROLES.FARMER);

export function meta() {
  return { title: t('Create account'), path: '/register' };
}

export function render({ params }) {
  const role = slugFor(params.role);
  const heading = HEADINGS[role];
  const groupKey = role === 'farmer' ? 'the farmers' : role === 'buyer' ? 'the buyers' : 'the providers';
  const roleLabel = t(ROLE_TABS.find((item) => item.role === role)?.label ?? '');

  const roleFields = {
    farmer: `
      ${inputField({ name: 'village', label: t('Village / Chak'), placeholder: t('e.g. Harappa') })}
      ${inputField({ name: 'farmSize', label: t('Farm size'), type: 'number', min: 0, step: 'any', placeholder: t('e.g. 12') })}
      ${selectField({ name: 'landUnit', label: t('Land unit'), options: LAND_UNITS, value: 'acre', includeBlank: false })}
      ${selectField({ name: 'soilType', label: t('Soil type'), options: SOIL_TYPES })}
      ${selectField({ name: 'irrigation', label: t('Irrigation'), options: IRRIGATION })}
      ${inputField({ name: 'experienceYears', label: t('Farming experience (years)'), type: 'number', min: 0, step: 1 })}`,
    buyer: `
      ${inputField({ name: 'businessName', label: t('Business name'), required: true, placeholder: t('e.g. Lahore Fresh Mart') })}
      ${inputField({ name: 'address', label: t('Business address'), placeholder: t('Market / area') })}`,
    storage_provider: `
      ${inputField({ name: 'businessName', label: t('Business name'), required: true, placeholder: t('e.g. Punjab Cold Chain') })}
      ${inputField({ name: 'address', label: t('Business address'), placeholder: t('Road / area') })}
      ${textareaField({ name: 'description', label: t('What do you store?'), placeholder: t('Capacity, crops, facilities…') })}`,
    transport_provider: `
      ${inputField({ name: 'businessName', label: t('Business name'), required: true, placeholder: t('e.g. Rehmat Goods Transport') })}
      ${inputField({ name: 'address', label: t('Business address'), placeholder: t('Truck adda / area') })}
      ${textareaField({ name: 'description', label: t('Fleet description'), placeholder: t('Vehicles, routes, capacity…') })}`,
  }[role];

  return `
  <section class="min-h-[calc(100vh-64px)] bg-cream lg:flex lg:flex-col lg:-mb-16">
    <div class="grid lg:grid-cols-[1fr_1.05fr] lg:flex-1">
      <div class="relative hidden lg:block overflow-hidden lg:order-1" data-video-panel>
        ${picture(`/images/${role === 'storage_provider' ? 'storage' : role === 'transport_provider' ? 'transport' : role === 'buyer' ? 'market' : 'farmer'}-banner-1280.webp`, { alt: '', className: 'absolute inset-0 w-full h-full object-cover', sizes: '(min-width: 1024px) 50vw, 100vw', loading: 'eager' })}
        ${videoLayer()}
        <div class="auth-video-shade" aria-hidden="true"></div>
        <div class="relative z-10 h-full flex flex-col justify-center p-12 text-white">
          <span class="eyebrow">${icon('shield')} ${esc(t('Verified marketplace'))}</span>
          <p class="hero-title mt-4 max-w-sm">${esc(t('Join {group} already on AgriNova.', { group: t(groupKey) }))}</p>
          <ul class="mt-6 space-y-3 text-[13px] text-[#CFE3D5]">
            <li class="flex gap-2.5">${icon('check', 'w-4 h-4 mt-0.5')} ${esc(t('No commission on inquiries'))}</li>
            <li class="flex gap-2.5">${icon('check', 'w-4 h-4 mt-0.5')} ${esc(t('Transparent storage and transport pricing'))}</li>
            <li class="flex gap-2.5">${icon('check', 'w-4 h-4 mt-0.5')} ${esc(t('Administrator-verified providers'))}</li>
          </ul>
        </div>
        ${videoToggle()}
      </div>

      <div class="px-5 sm:px-10 py-10 min-w-0 lg:order-2">
        <a href="/" class="inline-flex items-center gap-2 text-[12px] font-semibold text-brand-700 mb-5">${icon('arrowRight', 'w-4 h-4 rotate-180 rtl-flip')} ${esc(t('Back to homepage'))}</a>
        <h1 class="text-[28px] text-forest leading-tight">${esc(t(heading.title))}</h1>
        <p class="text-[13px] text-stone-500 mt-1.5">${esc(t(heading.text))}</p>

        <div class="tabs mt-5 flex-wrap">
          ${ROLE_TABS.map((tab) => `<a class="tab ${tab.role === role ? 'active' : ''}" href="/register/${tab.role}">${icon(tab.icon, 'w-3.5 h-3.5')} ${esc(t(tab.label))}</a>`).join('')}
        </div>

        <form id="register-form" class="card card-pad mt-4" novalidate>
          <div class="grid gap-x-4 sm:grid-cols-2">
            ${inputField({ name: 'fullName', label: t('Full name'), required: true, cls: 'sm:col-span-1', placeholder: 'Muhammad Aslam' })}
            ${inputField({ name: 'phone', label: t('Mobile number'), required: true, placeholder: '0300-1234567' })}
            ${inputField({ name: 'email', label: t('Email address'), type: 'email', required: true, cls: 'sm:col-span-2', placeholder: 'you@example.pk' })}
            ${inputField({ name: 'password', label: t('Password'), type: 'password', required: true, help: t('At least 8 characters.'), placeholder: t('Choose a password') })}
            ${inputField({ name: 'confirm', label: t('Confirm password'), type: 'password', required: true, placeholder: t('Repeat password') })}
          </div>
          ${provinceDistrictFields({ province: 'Punjab' })}
          <div class="grid gap-x-4 sm:grid-cols-2 mt-4">${roleFields}</div>
          <div class="err hidden mt-3" data-form-error role="alert" tabindex="-1"></div>
          <button class="btn btn-primary w-full mt-4" type="submit">
            ${icon('plus')} ${esc(t('Create {role} account', { role: roleLabel }))}
          </button>
          <p class="text-[11px] text-stone-500 mt-3 text-center">
            ${esc(t('Your data is saved to the AgriNova server. Provider accounts need administrator approval before listing services.'))}
          </p>
        </form>
        <p class="text-[13px] text-stone-600 mt-4 text-center">${esc(t('Already registered?'))} <a href="/login" class="font-bold text-brand-700">${esc(t('Sign in'))}</a></p>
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
    if (!data.fullName.trim()) errors.fullName = t('Enter your full name');
    if (!/^03\d{2}[- ]?\d{7}$/.test(data.phone.trim())) errors.phone = t('Enter a valid mobile number (03xx-xxxxxxx)');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.email)) errors.email = t('Enter a valid email address');
    if (data.password.length < 8) errors.password = t('Use at least 8 characters');
    if (data.password !== data.confirm) errors.confirm = t('Passwords do not match');
    if (!data.province) errors.province = t('Choose a province');
    if (!data.district) errors.district = t('Choose a district');
    if (['buyer', 'storage_provider', 'transport_provider'].includes(role) && !data.businessName?.trim()) errors.businessName = t('Enter your business name');

    applyFieldErrors(form, errors);
    if (Object.keys(errors).length) return;

    const button = form.querySelector('button[type="submit"]');
    const original = button.innerHTML;
    button.disabled = true;
    button.innerHTML = `<span class="spinner" aria-hidden="true"></span> ${esc(t('Creating account…'))}`;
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
      showToast(t('Account created. An administrator will verify your business shortly.'), 'info');
    } else {
      showToast(t('Welcome to AgriNova, {name}.', { name: result.user.fullName.split(' ')[0] }), 'success');
    }
    location.replace(ROLE_HOME[result.user.role]);
  });
}

export function unmount() {
  unmountBgVideo();
}
