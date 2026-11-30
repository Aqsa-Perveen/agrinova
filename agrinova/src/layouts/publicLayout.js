// Public shell: sticky header, logo home link, sign in / dashboard button.
import { LOGO_MARK } from './brand.js';
import { ROLE_HOME } from '../config/constants.js';
import { icon } from '../utils/icons.js';
import { esc } from '../utils/dom.js';
import { avatar } from '../components/ui.js';

export function renderPublicLayout(user, content) {
  const path = location.pathname.replace(/\/+$/, '') || '/';
  const current = (href) => (href === '/' ? path === '/' : path.startsWith(href)) ? ' aria-current="page"' : '';
  const account = user
    ? `<a href="${ROLE_HOME[user.role]}" class="btn btn-primary btn-sm">${avatar(user.fullName)}<span class="hidden sm:inline">Dashboard</span></a>`
    : `<a href="/login" class="btn btn-ghost btn-sm hidden sm:inline-flex">Sign in</a>
       <a href="/register" class="btn btn-primary btn-sm">
         <span class="hidden sm:inline-flex items-center gap-1.5">${icon('plus')} Create account</span>
         <span class="sm:hidden">Join free</span>
       </a>`;

  return `
  <div class="min-h-screen flex flex-col">
    <a class="skip-link" href="#main" data-skip>Skip to main content</a>
    <header class="public-nav">
      <div class="public-nav-inner">
        ${LOGO_MARK}
        <nav class="hidden md:flex items-center gap-1 ml-2" aria-label="Main">
          <a class="pub-link" href="/"${current('/')}>Home</a>
          <a class="pub-link" href="/marketplace"${current('/marketplace')}>Marketplace</a>
          <a class="pub-link" href="/about"${current('/about')}>About</a>
          <a class="pub-link" href="/" data-scroll-to="how">How it works</a>
          <a class="pub-link" href="/" data-scroll-to="roles">Who it is for</a>
        </nav>
        <div class="ml-auto flex items-center gap-2">
          ${account}
          <details class="md:hidden relative">
            <summary class="icon-btn list-none" aria-label="Open menu">${icon('menu')}</summary>
            <div class="menu-pop" style="width:210px">
              <a href="/">Home</a>
              <a href="/marketplace">Marketplace</a>
              <a href="/about">About</a>
              <a href="/" data-scroll-to="how">How it works</a>
              <a href="/" data-scroll-to="roles">Who it is for</a>
              ${user ? `<a href="${ROLE_HOME[user.role]}">My dashboard</a>` : `<a href="/login">Sign in</a>`}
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
            <div><div class="brand-word">Agri<span>Nova</span></div><div class="brand-tag">Grow Smart • Farm Better</div></div>
          </div>
          <p class="text-[13px] leading-relaxed max-w-sm text-[#9FBBAA]">
            A farm-to-market platform built for Pakistani farmers: crop guidance, harvest management,
            storage, transport and a live marketplace in one place.
          </p>
          <p class="text-[12px] text-[#A9C6B4] mt-4">Stage 2 demo · data is stored only in your browser.</p>
        </div>
        <div>
          <div class="text-[11px] font-bold tracking-[.16em] uppercase text-[#A9C6B4] mb-3">Platform</div>
          <ul class="space-y-2 text-[13px]">
            <li><a href="/marketplace" class="hover:text-white underline-offset-4">Marketplace</a></li>
            <li><a href="/login" class="hover:text-white underline-offset-4">Sign in</a></li>
            <li><a href="/register" class="hover:text-white underline-offset-4">Create account</a></li>
          </ul>
        </div>
        <div>
          <div class="text-[11px] font-bold tracking-[.16em] uppercase text-[#A9C6B4] mb-3">For</div>
          <ul class="space-y-2 text-[13px]">
            <li><a href="/register/farmer" class="hover:text-white">Farmers</a></li>
            <li><a href="/register/buyer" class="hover:text-white">Buyers</a></li>
            <li><a href="/register/storage_provider" class="hover:text-white">Storage providers</a></li>
            <li><a href="/register/transport_provider" class="hover:text-white">Transport providers</a></li>
          </ul>
        </div>
      </div>
      <div class="border-t border-white/10">
        <div class="max-w-[1240px] mx-auto px-6 py-4 text-[12px] text-[#A9C6B4] flex flex-wrap gap-2 justify-between">
          <span>© ${new Date().getFullYear()} AgriNova. Demo project.</span>
          <span class="flex flex-wrap gap-4">
            <a href="/about" class="hover:text-white">About</a>
            <a href="/privacy" class="hover:text-white">Privacy</a>
            <a href="/terms" class="hover:text-white">Terms</a>
          </span>
        </div>
      </div>
    </footer>
  </div>`;
}
