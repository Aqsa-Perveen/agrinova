// AgriNova entry point.
import './styles/main.css';
import { initDatabase, resetDemoData } from './services/db.js';
import { getCurrentUser, logout } from './services/authService.js';
import { countUnread } from './services/notificationService.js';
import { subscribe } from './services/db.js';
import { startRouter, navigate, onAfterRender, currentPath } from './router/router.js';
import { confirmDialog } from './components/modal.js';
import { showToast, initToasts } from './components/toast.js';

initDatabase();
initToasts();

// One delegated listener for the whole app.
document.addEventListener('click', async (event) => {
  const sidebar = document.querySelector('[data-sidebar]');
  const backdrop = document.querySelector('[data-sidebar-backdrop]');

  // Skip link: move focus into the page without changing the hash route.
  if (event.target.closest('[data-skip]')) {
    event.preventDefault();
    const main = document.getElementById('main');
    if (main) {
      main.focus();
      main.scrollIntoView({ block: 'start' });
    }
    return;
  }

  if (event.target.closest('[data-open-menu]') && sidebar) {
    sidebar.classList.add('open');
    backdrop?.classList.remove('hidden');
    document.body.classList.add('body-lock');
  } else if ((event.target.closest('[data-close-menu]') || event.target.closest('[data-sidebar-backdrop]') || event.target.closest('[data-sidebar] a')) && sidebar) {
    sidebar.classList.remove('open');
    backdrop?.classList.add('hidden');
    document.body.classList.remove('body-lock');
  }

  // Links that should scroll to a section on the landing page.
  const scrollLink = event.target.closest('[data-scroll-to]');
  if (scrollLink) {
    event.preventDefault();
    const target = scrollLink.dataset.scrollTo;
    if (currentPath() === '/') document.getElementById(target)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    else { sessionStorage.setItem('agrinova.scrollTo', target); navigate('/'); }
  }

  // Close open <details> menus after choosing an item.
  const inMenu = event.target.closest('.menu-pop a, .menu-pop button');
  if (inMenu) inMenu.closest('details')?.removeAttribute('open');

  if (event.target.closest('[data-logout]')) {
    logout();
    document.querySelectorAll('details[open]').forEach((d) => d.removeAttribute('open'));
    showToast('You have signed out.', 'info');
    navigate('/');
  }

  if (event.target.closest('[data-reset-demo]')) {
    const ok = await confirmDialog({
      title: 'Reset demo data?',
      message: 'This erases everything you changed and restores the original sample data. You will be signed out.',
      confirmText: 'Reset data', danger: true,
    });
    if (ok) {
      resetDemoData();
      logout();
      showToast('Demo data was reset.', 'success');
      navigate('/');
    }
  }
});

// Mobile drawer: close on Escape and when the viewport grows back to desktop.
function closeDrawer() {
  document.querySelector('[data-sidebar]')?.classList.remove('open');
  document.querySelector('[data-sidebar-backdrop]')?.classList.add('hidden');
  document.body.classList.remove('body-lock');
}
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (document.querySelector('[data-sidebar].open')) closeDrawer();
  document.querySelectorAll('details[open]').forEach((d) => d.removeAttribute('open'));
});
window.addEventListener('resize', () => {
  if (window.innerWidth >= 1024) closeDrawer();
});
onAfterRender(closeDrawer);

// Keep the notification badges fresh on every screen.
async function updateUnreadBadges() {
  const user = await getCurrentUser();
  const count = user ? countUnread(user.id) : 0;
  document.querySelectorAll('[data-unread-badge], [data-unread-badge-top]').forEach((el) => {
    el.textContent = count > 99 ? '99+' : String(count);
    el.classList.toggle('hidden', count === 0);
    // The visible count is part of the link's accessible name.
    const link = el.closest('a');
    if (link) link.setAttribute('aria-label', count ? `Notifications, ${count} unread` : 'Notifications');
  });
}
onAfterRender(updateUnreadBadges);
onAfterRender(() => {
  const target = sessionStorage.getItem('agrinova.scrollTo');
  if (target && currentPath() === '/') {
    sessionStorage.removeItem('agrinova.scrollTo');
    setTimeout(() => document.getElementById(target)?.scrollIntoView({ behavior: 'smooth' }), 120);
  }
});
subscribe(updateUnreadBadges);
window.addEventListener('storage', updateUnreadBadges);

// Connection feedback (the service worker serves the offline page on hard failures).
window.addEventListener('offline', () => showToast('You are offline. Saved data is still here; live listings need a connection.', 'info'));
window.addEventListener('online', () => showToast('Back online.', 'success'));

// Register the offline worker only in the production build, never in local dev.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

startRouter();
