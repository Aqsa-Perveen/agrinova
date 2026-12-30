// Admin user management: search, filter by role, suspend and re-activate.
import { pageHeader, statCard, sectionCard, statusBadge, emptyState, tabs, avatar } from '../../components/ui.js';
import { dataTable, actionButtons } from '../../components/table.js';
import { confirmDialog } from '../../components/modal.js';
import { showToast, toastError } from '../../components/toast.js';
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { formatDate } from '../../utils/format.js';
import { PHOTOS, ROLE_LABELS } from '../../config/constants.js';
import { listUsers, setUserActive } from '../../services/userService.js';
import { t } from '../../services/language.js';

let filter = 'all';
let query = '';

export async function render() {
  const all = await listUsers();
  const rows = all.filter((u) => (filter === 'all' || u.role === filter) && (!query || [u.fullName, u.email, u.district, u.businessName].filter(Boolean).some((v) => String(v).toLowerCase().includes(query.toLowerCase()))));

  return `
  ${pageHeader({
    eyebrow: t('People'),
    title: t('User management'),
    subtitle: t('Every registered account across the five roles. Suspend an account to hide its listings and block sign-in.'),
    photo: PHOTOS.page.auditDesk,
    actionsHtml: `<a class="btn btn-gold" href="/admin/registrations">${icon('shield')} ${esc(t('Provider approvals'))}</a>
      <a class="btn btn-light" href="/admin/dashboard">${icon('grid')} ${esc(t('Admin dashboard'))}</a>`,
    stats: [
      { label: t('All accounts'), value: all.length },
      { label: t('Farmers'), value: all.filter((u) => u.role === 'farmer').length },
      { label: t('Buyers'), value: all.filter((u) => u.role === 'buyer').length },
      { label: t('Storage'), value: all.filter((u) => u.role === 'storage_provider').length },
      { label: t('Transport'), value: all.filter((u) => u.role === 'transport_provider').length },
      { label: t('Suspended'), value: all.filter((u) => u.active === false).length },
    ],
  })}

  <div class="grid gap-4 mt-5 sm:grid-cols-2 xl:grid-cols-4">
    ${statCard({ label: t('Storage providers'), value: all.filter((u) => u.role === 'storage_provider').length, icon: 'warehouse' })}
    ${statCard({ label: t('Transport providers'), value: all.filter((u) => u.role === 'transport_provider').length, icon: 'truck', tone: 'blue' })}
    ${statCard({ label: t('Pending verification'), value: all.filter((u) => u.registrationStatus === 'pending').length, icon: 'clock', tone: 'gold', href: '/admin/registrations' })}
    ${statCard({ label: t('Administrators'), value: all.filter((u) => u.role === 'admin').length, icon: 'shield', tone: 'plum' })}
  </div>

  <div class="card card-pad mt-5">
    <div class="flex flex-wrap items-center gap-3 justify-between">
      ${tabs([
        { value: 'all', label: t('All'), count: all.length },
        { value: 'farmer', label: t('Farmers') },
        { value: 'buyer', label: t('Buyers') },
        { value: 'storage_provider', label: t('Storage') },
        { value: 'transport_provider', label: t('Transport') },
        { value: 'admin', label: t('Admins') },
      ], filter, t('Filters'))}
      <div class="search-wrap" style="min-width:240px">
        ${icon('search')}
        <input class="input" id="user-search" placeholder="${esc(t('Search name, email or district…'))}" value="${esc(query)}" />
      </div>
    </div>
  </div>

  <div class="mt-4">
    ${sectionCard({
      title: t('Accounts'),
      subtitle: t('{n} shown', { n: rows.length }),
      padded: false,
      bodyHtml: dataTable({
        rows,
        emptyHtml: emptyState({ icon: 'users', title: t('No accounts match'), text: t('Try a different role or search term.') }),
        columns: [
          { label: t('User'), render: (u) => `<div class="flex items-center gap-2.5">${avatar(u.fullName)}<div><strong>${esc(u.fullName)}</strong><span class="block text-[11px] text-stone-500">${esc(u.email)}</span></div></div>` },
          { label: t('Role'), render: (u) => `<span class="badge ${u.role === 'admin' ? 'badge-plum' : u.role === 'buyer' ? 'badge-blue' : 'badge-green'}">${esc(t(ROLE_LABELS[u.role]))}</span>` },
          { label: t('Location'), render: (u) => `${esc(u.district ? t(u.district) : '—')}<span class="block text-[11px] text-stone-500">${esc(u.province ? t(u.province) : '')}</span>` },
          { label: t('Contact'), render: (u) => `${esc(u.phone || '—')}${u.businessName ? `<span class="block text-[11px] text-stone-500">${esc(u.businessName)}</span>` : ''}` },
          { label: t('Status'), render: (u) => `${statusBadge(u.active === false ? 'suspended' : 'active', u.active === false ? t('Suspended') : t('Active'))}${['storage_provider', 'transport_provider'].includes(u.role) ? `<span class="block mt-1">${statusBadge(u.registrationStatus, t(u.registrationStatus))}</span>` : ''}` },
          { label: t('Joined'), render: (u) => esc(formatDate(u.createdAt)) },
          { label: t('Actions'), render: (u) => (u.role === 'admin' ? `<span class="text-[11px] text-stone-400">${esc(t('Protected'))}</span>` : actionButtons([
            { action: u.active === false ? 'activate' : 'suspend', id: u.id, label: u.active === false ? t('Re-activate') : t('Suspend'), tone: u.active === false ? 'primary' : 'danger' },
          ])) },
        ],
      }),
    })}
  </div>`;
}

export function mount({ root, user, refresh }) {
  const search = root.querySelector('#user-search');
  let timer;
  search?.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      query = search.value;
      const caret = search.selectionStart;
      await refresh();
      // Re-rendering replaces the input; put the cursor back so typing can go on.
      const next = document.getElementById('user-search');
      if (next) {
        next.focus();
        try { next.setSelectionRange(caret, caret); } catch { /* not all input types allow it */ }
      }
    }, 250);
  });

  root.addEventListener('click', async (event) => {
    const tab = event.target.closest('[data-tab]');
    if (tab) { filter = tab.dataset.tab; refresh(); return; }
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const suspend = button.dataset.action === 'suspend';
    const ok = await confirmDialog({
      title: suspend ? t('Suspend this account?') : t('Re-activate this account?'),
      message: suspend ? t('The user cannot sign in and their listings are hidden from the marketplace.') : t('The user will be able to sign in again.'),
      confirmText: suspend ? t('Suspend account') : t('Re-activate'), danger: suspend,
    });
    if (!ok) return;
    try {
      await setUserActive(button.dataset.id, !suspend, user.id);
      showToast(suspend ? t('Account suspended.') : t('Account re-activated.'));
      refresh();
    } catch (error) { toastError(error); }
  });
}
