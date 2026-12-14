// Signed-in shell: sidebar, top bar with breadcrumbs + profile menu, mobile bottom nav.
import { menuFor, roleLabel } from '../auth/permissions.js';
import { ROLE_HOME, ROLE_LABELS } from '../config/constants.js';
import { icon } from '../utils/icons.js';
import { esc } from '../utils/dom.js';
import { avatar } from '../components/ui.js';
import { languageSwitcher } from '../components/languageSwitcher.js';
import { t } from '../services/language.js';
import { initials } from '../utils/format.js';

const isActive = (href, path) => path === href || (href !== '/' && path.startsWith(href));
const current = (on) => (on ? ' aria-current="page"' : '');

function sidebar(user, path) {
  const groups = menuFor(user.role);
  return `
  <aside class="sidebar" data-sidebar aria-label="${esc(t('Dashboard navigation'))}">
    <div class="sidebar-scroll">
      <div class="sidebar-brand">
        <a href="/" class="flex items-center gap-2.5 no-underline">
          <img src="/agrinova-emblem.svg" alt="" width="38" height="38" />
          <span><span class="brand-word">Agri<span>Nova</span></span><span class="brand-tag">${esc(t('footer.tagline'))}</span></span>
        </a>
      </div>

      <nav class="px-1">
        <a class="sidebar-link ${path === '/' ? 'active' : ''}" href="/"${current(path === '/')}>${icon('home')} ${esc(t('Home'))}</a>
        <a class="sidebar-link ${isActive('/marketplace', path) ? 'active' : ''}" href="/marketplace"${current(isActive('/marketplace', path))}>${icon('basket')} ${esc(t('Marketplace'))}</a>
      </nav>

      ${groups.map((group) => `
        <div class="nav-label">${esc(t(group.label))}</div>
        <nav class="px-1">
          ${group.items.map((item) => `
            <a class="sidebar-link ${isActive(item.href, path) ? 'active' : ''}" href="${item.href}"${current(isActive(item.href, path))}>
              ${icon(item.icon)} <span class="truncate">${esc(t(item.label))}</span>
            </a>`).join('')}
        </nav>`).join('')}

      <div class="nav-label">${esc(t('Account'))}</div>
      <nav class="px-1">
        <a class="sidebar-link ${isActive('/notifications', path) ? 'active' : ''}" href="/notifications"${current(isActive('/notifications', path))}>
          ${icon('bell')} <span>${esc(t('Notifications'))}</span>
          <span class="count hidden" data-unread-badge aria-hidden="true">0</span>
        </a>
        <a class="sidebar-link ${isActive('/settings', path) ? 'active' : ''}" href="/settings"${current(isActive('/settings', path))}>${icon('settings')} ${esc(t('Settings'))}</a>
        <button class="sidebar-link w-full text-start" data-logout>${icon('logout')} ${esc(t('Sign out'))}</button>
      </nav>

      <div class="mt-4 mx-1 rounded-xl border border-white/10 bg-white/[.04] p-3">
        <div class="flex items-center gap-2.5">
          ${avatar(user.fullName)}
          <div class="min-w-0">
            <div class="text-[13px] font-bold text-white truncate">${esc(user.fullName)}</div>
            <div class="text-[11px] text-[#9FBBAA]">${esc(t(ROLE_LABELS[user.role]))}</div>
          </div>
        </div>
        <button class="mt-2.5 text-[11px] font-semibold text-[#9FBBAA] hover:text-white flex items-center gap-1" data-reset-demo>
          ${icon('refresh', 'w-3 h-3')} ${esc(t('Reset demo data'))}
        </button>
        ${languageSwitcher('mt-3 w-full justify-center sidebar-lang')}
      </div>
    </div>
  </aside>
  <div class="fixed inset-0 z-[56] bg-black/40 hidden lg:hidden" data-sidebar-backdrop></div>`;
}

function breadcrumbs(route, user, path) {
  const home = `<a href="/" title="${esc(t('AgriNova home'))}">${esc(t('Home'))}</a>`;
  const role = `<a href="${ROLE_HOME[user.role]}">${esc(t(roleLabel(user.role)))}</a>`;
  const showGroup = route.group && route.group !== route.title && !['Dashboard', 'Admin dashboard'].includes(route.title);
  const group = showGroup ? `<span class="sep hidden sm:inline">/</span><span class="hidden sm:inline text-stone-400">${esc(t(route.group))}</span>` : '';
  const here = `<span class="here">${esc(t(route.title ?? 'Page'))}</span>`;
  return `<nav class="crumbs" aria-label="${esc(t('Breadcrumb'))}">
    ${home}<span class="sep">/</span>${role}${group}
    <span class="sep">/</span>${here}
  </nav>`;
}

export function renderAppLayout(user, content, route) {
  const path = location.pathname.replace(/\/+$/, '') || '/';
  return `
  <div class="app-shell">
    <a class="skip-link" href="#main" data-skip>${esc(t('Skip to main content'))}</a>
    ${sidebar(user, path)}
    <div class="app-main">
      <header class="topbar">
        <button class="icon-btn lg:hidden" data-open-menu aria-label="${esc(t('Open navigation'))}">${icon('menu')}</button>
        ${breadcrumbs(route ?? {}, user, path)}
        <div class="ms-auto flex items-center gap-2">
          ${languageSwitcher('hidden sm:inline-flex')}
          <a class="icon-btn hidden sm:grid" href="/" title="${esc(t('Go to homepage'))}" aria-label="${esc(t('Home'))}">${icon('home')}</a>
          <a class="icon-btn hidden sm:grid" href="/marketplace" title="${esc(t('Marketplace'))}" aria-label="${esc(t('Marketplace'))}">${icon('search')}</a>
          <a class="icon-btn" href="/notifications" title="${esc(t('Notifications'))}" aria-label="${esc(t('Notifications'))}">
            ${icon('bell')}<span class="dot-badge hidden" data-unread-badge-top aria-hidden="true">0</span>
          </a>
          <details class="relative">
            <summary class="profile-btn list-none">
              ${avatar(user.fullName)}
              <span class="hidden sm:block text-start leading-tight">
                <span class="block text-[12px] font-bold text-forest">${esc(user.fullName.split(' ')[0])}</span>
                <span class="block text-[10px] text-stone-500">${esc(t(ROLE_LABELS[user.role]))}</span>
              </span>
              ${icon('chevronDown', 'w-3.5 h-3.5 text-stone-400')}
            </summary>
            <div class="menu-pop">
              <div class="menu-head">
                <div class="text-[13px] font-bold text-forest">${esc(user.fullName)}</div>
                <div class="text-[11px] text-stone-500">${esc(user.email)}</div>
                <div class="mt-1.5"><span class="badge badge-green">${esc(t(ROLE_LABELS[user.role]))}</span></div>
              </div>
              <a href="${ROLE_HOME[user.role]}">${icon('grid', 'w-4 h-4')} ${esc(t('Dashboard'))}</a>
              <a href="${profilePath(user.role)}">${icon('user', 'w-4 h-4')} ${esc(t('My profile'))}</a>
              <a href="/settings">${icon('settings', 'w-4 h-4')} ${esc(t('Settings'))}</a>
              <a href="/notifications">${icon('bell', 'w-4 h-4')} ${esc(t('Notifications'))}</a>
              <a href="/">${icon('home', 'w-4 h-4')} ${esc(t('Go to homepage'))}</a>
              <div class="h-px bg-[#EEF0E9] my-1"></div>
              <button data-logout>${icon('logout', 'w-4 h-4')} ${esc(t('Sign out'))}</button>
            </div>
          </details>
        </div>
      </header>
      <main id="main" tabindex="-1" class="page" data-page-content>${content}</main>
    </div>
  </div>
  <nav class="bottom-nav" aria-label="${esc(t('Quick navigation'))}">
    <a href="/" class="${path === '/' ? 'active' : ''}"${current(path === '/')}>${icon('home')} ${esc(t('Home'))}</a>
    <a href="${ROLE_HOME[user.role]}" class="${path === ROLE_HOME[user.role] ? 'active' : ''}"${current(path === ROLE_HOME[user.role])}>${icon('grid')} ${esc(t('Dashboard'))}</a>
    <a href="/marketplace" class="${isActive('/marketplace', path) ? 'active' : ''}"${current(isActive('/marketplace', path))}>${icon('basket')} ${esc(t('Market'))}</a>
    <a href="/notifications" class="${isActive('/notifications', path) ? 'active' : ''}"${current(isActive('/notifications', path))}>${icon('bell')} ${esc(t('Alerts'))}</a>
    <a href="${profilePath(user.role)}" class="${path.includes('profile') ? 'active' : ''}"${current(path.includes('profile'))}>${icon('user')} ${esc(t('Profile'))}</a>
  </nav>`;
}

function profilePath(role) {
  if (role === 'farmer') return '/farmer/profile';
  if (role === 'buyer') return '/buyer/profile';
  if (role === 'storage_provider') return '/storage/profile';
  if (role === 'transport_provider') return '/transport/profile';
  return '/settings';
}
