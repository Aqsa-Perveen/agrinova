// Public shell: sticky header, logo home link, language switch, sign in / dashboard.
import { logoMark } from './brand.js';
import { ROLE_HOME } from '../config/constants.js';
import { icon } from '../utils/icons.js';
import { esc } from '../utils/dom.js';
import { avatar } from '../components/ui.js';
import { languageSwitcher } from '../components/languageSwitcher.js';
import { t } from '../services/language.js';

export function renderPublicLayout(user, content) {
  const path = location.pathname.replace(/\/+$/, '') || '/';
  const current = (href) => (href === '/' ? path === '/' : path.startsWith(href)) ? ' aria-current="page"' : '';
  const account = user
    ? `<a href="${ROLE_HOME[user.role]}" class="btn btn-primary btn-sm">${avatar(user.fullName)}<span class="hidden sm:inline">${esc(t('nav.dashboard'))}</span></a>`
    : `<a href="/login" class="btn btn-ghost btn-sm hidden sm:inline-flex">${esc(t('nav.signIn'))}</a>
       <a href="/register" class="btn btn-primary btn-sm">
         <span class="hidden sm:inline-flex items-center gap-1.5">${icon('plus')} ${esc(t('nav.createAccount'))}</span>
         <span class="sm:hidden">${esc(t('nav.joinFree'))}</span>
       </a>`;

  return `
  <div class="min-h-screen flex flex-col">
    <a class="skip-link" href="#main" data-skip>${esc(t('a11y.skipToContent'))}</a>
    <header class="public-nav">
      <div class="public-nav-inner">
        ${logoMark(t('footer.tagline'))}
        <nav class="hidden md:flex items-center gap-1 ms-2" aria-label="${esc(t('a11y.mainNav'))}">
          <a class="pub-link" href="/"${current('/')}>${esc(t('nav.home'))}</a>
          <a class="pub-link" href="/marketplace"${current('/marketplace')}>${esc(t('nav.marketplace'))}</a>
          <a class="pub-link" href="/about"${current('/about')}>${esc(t('nav.about'))}</a>
          <a class="pub-link" href="/" data-scroll-to="how">${esc(t('nav.howItWorks'))}</a>
          <a class="pub-link" href="/" data-scroll-to="roles">${esc(t('nav.whoFor'))}</a>
        </nav>
        <div class="ms-auto flex items-center gap-2">
          ${languageSwitcher('hidden md:inline-flex')}
          ${account}
          <details class="md:hidden relative">
            <summary class="icon-btn list-none" aria-label="${esc(t('a11y.openMenu'))}">${icon('menu')}</summary>
            <div class="menu-pop" style="width:210px">
              <a href="/">${esc(t('nav.home'))}</a>
              <a href="/marketplace">${esc(t('nav.marketplace'))}</a>
              <a href="/about">${esc(t('nav.about'))}</a>
              <a href="/" data-scroll-to="how">${esc(t('nav.howItWorks'))}</a>
              <a href="/" data-scroll-to="roles">${esc(t('nav.whoFor'))}</a>
              ${user ? `<a href="${ROLE_HOME[user.role]}">${esc(t('nav.myDashboard'))}</a>` : `<a href="/login">${esc(t('nav.signIn'))}</a>`}
              <div class="menu-lang">${languageSwitcher('')}</div>
            </div>
          </details>
        </div>
      </div>
    </header>
    <main id="main" tabindex="-1" class="flex-1" data-page-content>${content}</main>
    <footer class="bg-forest text-[#C6DFCB] mt-16">
      <div class="max-w-[1240px] mx-auto px-6 py-12 grid gap-10 md:grid-cols-4">
        <div class="md:col-span-2">
          <div class="flex items-center gap-3 mb-3">
            <img src="/agrinova-emblem.svg" alt="" width="40" height="40" />
            <div><div class="brand-word">Agri<span>Nova</span></div><div class="brand-tag">${esc(t('footer.tagline'))}</div></div>
          </div>
          <p class="text-[13px] leading-relaxed max-w-sm text-[#9FBBAA]">
            ${esc(t('footer.blurb'))}
          </p>
          <p class="text-[12px] text-[#A9C6B4] mt-4">${esc(t('footer.note'))}</p>
        </div>
        <div>
          <div class="text-[11px] font-bold tracking-[.16em] uppercase text-[#A9C6B4] mb-3">${esc(t('footer.platform'))}</div>
          <ul class="space-y-2 text-[13px]">
            <li><a href="/marketplace" class="hover:text-white underline-offset-4">${esc(t('nav.marketplace'))}</a></li>
            <li><a href="/login" class="hover:text-white underline-offset-4">${esc(t('nav.signIn'))}</a></li>
            <li><a href="/register" class="hover:text-white underline-offset-4">${esc(t('nav.createAccount'))}</a></li>
          </ul>
        </div>
        <div>
          <div class="text-[11px] font-bold tracking-[.16em] uppercase text-[#A9C6B4] mb-3">${esc(t('footer.forLabel'))}</div>
          <ul class="space-y-2 text-[13px]">
            <li><a href="/register/farmer" class="hover:text-white">${esc(t('footer.farmers'))}</a></li>
            <li><a href="/register/buyer" class="hover:text-white">${esc(t('footer.buyers'))}</a></li>
            <li><a href="/register/storage_provider" class="hover:text-white">${esc(t('footer.storageProviders'))}</a></li>
            <li><a href="/register/transport_provider" class="hover:text-white">${esc(t('footer.transportProviders'))}</a></li>
          </ul>
        </div>
      </div>
      <div class="border-t border-white/10">
        <div class="max-w-[1240px] mx-auto px-6 py-4 text-[12px] text-[#A9C6B4] flex flex-wrap gap-2 justify-between">
          <span>${esc(t('footer.copyright', { year: new Date().getFullYear() }))}</span>
          <span class="flex flex-wrap gap-4">
            <a href="/about" class="hover:text-white">${esc(t('footer.about'))}</a>
            <a href="/privacy" class="hover:text-white">${esc(t('footer.privacy'))}</a>
            <a href="/terms" class="hover:text-white">${esc(t('footer.terms'))}</a>
          </span>
        </div>
      </div>
    </footer>
  </div>`;
}
