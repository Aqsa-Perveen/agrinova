// Sign in page with one-click demo accounts.
import { login, loginAsDemo } from '../../services/authService.js';
import { ROLE_HOME, PASSWORD, DEMO_ACCOUNTS, PHOTOS } from '../../config/constants.js';
import { inputField, applyFieldErrors } from '../../components/forms.js';
import { showToast, toastError } from '../../components/toast.js';
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { picture } from '../../utils/media.js';
import { t } from '../../services/language.js';
import { videoLayer, videoToggle, mountBgVideo, unmountBgVideo } from '../../components/bgVideo.js';

const demoIcon = (role) => (role === 'admin' ? 'shield' : role === 'buyer' ? 'basket' : role === 'storage_provider' ? 'warehouse' : role === 'transport_provider' ? 'truck' : 'sprout');

export function render() {
  return `
  <section class="min-h-[calc(100vh-64px)] grid lg:grid-cols-2 lg:-mb-16">
    <div class="relative hidden lg:block overflow-hidden" data-video-panel>
      ${picture(PHOTOS.farmer, { alt: t('Golden wheat field at sunset'), className: 'absolute inset-0 w-full h-full object-cover', sizes: '(min-width: 1024px) 50vw, 100vw', loading: 'eager' })}
      ${videoLayer()}
      <div class="auth-video-shade" aria-hidden="true"></div>
      <div class="relative z-10 h-full flex flex-col justify-between p-12 text-white">
        <div class="flex items-center gap-3">
          <img src="/agrinova-emblem.svg" alt="" width="44" height="44" />
          <div><div class="brand-word">Agri<span>Nova</span></div><div class="brand-tag">${esc(t('footer.tagline'))}</div></div>
        </div>
        <div>
          <span class="eyebrow">${icon('leaf')} ${esc(t('Welcome back'))}</span>
          <p class="hero-title mt-4">${esc(t('Your farm.'))}<br/>${esc(t('Your market.'))}<br/>${esc(t('One dashboard.'))}</p>
          <p class="hero-sub mt-3 max-w-sm">${esc(t('Harvests, buyers, storage and transport — exactly where you left them.'))}</p>
          <div class="mt-8 grid grid-cols-3 gap-4 border-t border-white/15 pt-5">
            <div><div class="text-[20px] font-extrabold">9</div><div class="text-[11px] uppercase tracking-wider text-[#D7E7DB]">${esc(t('Crops covered'))}</div></div>
            <div><div class="text-[20px] font-extrabold">5</div><div class="text-[11px] uppercase tracking-wider text-[#D7E7DB]">${esc(t('Role dashboards'))}</div></div>
            <div><div class="text-[20px] font-extrabold">24/7</div><div class="text-[11px] uppercase tracking-wider text-[#D7E7DB]">${esc(t('Market access'))}</div></div>
          </div>
        </div>
        <p class="text-[12px] text-[#D7E7DB]">${esc(t("Signed-in sessions stay secure — your data is saved on AgriNova's server."))}</p>
      </div>
      ${videoToggle()}
    </div>

    <div class="flex items-center justify-center px-5 py-12 bg-cream">
      <div class="w-full max-w-[420px]">
        <a href="/" class="inline-flex items-center gap-2 text-[12px] font-semibold text-brand-700 mb-6">${icon('arrowRight', 'w-4 h-4 rtl-flip')} ${esc(t('Back to homepage'))}</a>
        <h1 class="text-[30px] text-forest leading-tight">${esc(t('Sign in to AgriNova'))}</h1>
        <p class="text-[13px] text-stone-500 mt-1.5 mb-6">${esc(t('Use a demo account below, or your own registration.'))}</p>

        <div class="card card-pad">
          <form id="login-form" novalidate>
            ${inputField({ name: 'email', label: t('Email address'), type: 'email', placeholder: 'farmer@agrinova.demo', required: true, attrs: 'autocomplete="email" aria-describedby="login-error"' })}
            ${inputField({ name: 'password', label: t('Password'), type: 'password', placeholder: PASSWORD, required: true, attrs: 'autocomplete="current-password" aria-describedby="login-error"' })}
            <div class="err hidden" id="login-error" data-login-error role="alert" tabindex="-1"></div>
            <button class="btn btn-primary w-full mt-2" type="submit">${icon('lock')} ${esc(t('Sign in'))}</button>
          </form>

          <div class="flex items-center gap-3 my-5">
            <div class="h-px flex-1 bg-[#EDEFE6]"></div>
            <span class="text-[11px] font-bold uppercase tracking-widest text-stone-400">${esc(t('One-click demo'))}</span>
            <div class="h-px flex-1 bg-[#EDEFE6]"></div>
          </div>
          <div class="grid grid-cols-2 gap-2">
            ${DEMO_ACCOUNTS.map((a) => `
              <button type="button" class="btn btn-outline btn-sm justify-start" data-demo="${esc(a.role)}">
                ${icon(demoIcon(a.role))}
                ${esc(t(a.label))}
              </button>`).join('')}
          </div>
          <p class="text-[11px] text-stone-500 mt-3">${esc(t('Every demo account uses the password'))} <strong dir="ltr">${esc(PASSWORD)}</strong>.</p>
        </div>

        <p class="text-[13px] text-stone-600 mt-5 text-center">
          ${esc(t('New to AgriNova?'))} <a href="/register" class="font-bold text-brand-700">${esc(t('Create an account'))}</a>
        </p>
      </div>
    </div>
  </section>`;
}

export function mount({ root }) {
  mountBgVideo(root);
  const form = root.querySelector('#login-form');
  const errorBox = root.querySelector('[data-login-error]');

  const go = (user) => {
    const target = sessionStorage.getItem('agrinova.afterLogin');
    sessionStorage.removeItem('agrinova.afterLogin');
    showToast(t('Welcome back, {name}.', { name: user.fullName.split(' ')[0] }), 'success');
    location.replace(target || ROLE_HOME[user.role]);
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorBox.classList.add('hidden');
    errorBox.textContent = '';
    const data = Object.fromEntries(new FormData(form).entries());
    const errors = {};
    if (!data.email.trim()) errors.email = t('Enter your email address.');
    if (!data.password) errors.password = t('Enter your password.');
    applyFieldErrors(form, errors);
    if (Object.keys(errors).length) return;

    const button = form.querySelector('button[type="submit"]');
    const original = button.innerHTML;
    button.disabled = true;
    button.innerHTML = `<span class="spinner" aria-hidden="true"></span> ${esc(t('Signing in…'))}`;
    const result = await login(data.email, data.password);
    button.disabled = false;
    button.innerHTML = original;
    if (!result.ok) {
      errorBox.textContent = result.error;
      errorBox.classList.remove('hidden');
      errorBox.focus();
      return;
    }
    go(result.user);
  });

  root.querySelectorAll('[data-demo]').forEach((button) => {
    button.addEventListener('click', async () => {
      const result = await loginAsDemo(button.dataset.demo);
      if (!result.ok) return toastError(new Error(result.error));
      go(result.user);
    });
  });
}

export function unmount() {
  unmountBgVideo();
}
