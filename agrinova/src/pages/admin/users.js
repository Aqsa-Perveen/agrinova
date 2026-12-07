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

let filter = 'all';
let query = '';

export async function render({ user }) {
  const all = await listUsers();
  const rows = all.filter((u) => (filter === 'all' || u.role === filter) && (!query || [u.fullName, u.email, u.district, u.businessName].filter(Boolean).some((v) => String(v).toLowerCase().includes(query.toLowerCase()))));

  return `
  ${pageHeader({
    eyebrow: 'People',
    title: 'User management',
    subtitle: 'Every registered account across the five roles. Suspend an account to hide its listings and block sign-in.',
    photo: PHOTOS.page.auditDesk,
    actionsHtml: `<a class="btn btn-gold" href="/admin/registrations">${icon('shield')} Provider approvals</a>
      <a class="btn btn-light" href="/admin/dashboard">${icon('grid')} Admin dashboard</a>`,
    stats: [
      { label: 'All accounts', value: all.length },
      { label: 'Farmers', value: all.filter((u) => u.role === 'farmer').length },
      { label: 'Buyers', value: all.filter((u) => u.role === 'buyer').length },
      { label: 'Storage', value: all.filter((u) => u.role === 'storage_provider').length },
      { label: 'Transport', value: all.filter((u) => u.role === 'transport_provider').length },
      { label: 'Suspended', value: all.filter((u) => u.active === false).length },
    ],
  })}

  <div class="grid gap-4 mt-5 sm:grid-cols-2 xl:grid-cols-4">
    ${statCard({ label: 'Storage providers', value: all.filter((u) => u.role === 'storage_provider').length, icon: 'warehouse' })}
    ${statCard({ label: 'Transport providers', value: all.filter((u) => u.role === 'transport_provider').length, icon: 'truck', tone: 'blue' })}
    ${statCard({ label: 'Pending verification', value: all.filter((u) => u.registrationStatus === 'pending').length, icon: 'clock', tone: 'gold', href: '/admin/registrations' })}
    ${statCard({ label: 'Administrators', value: all.filter((u) => u.role === 'admin').length, icon: 'shield', tone: 'plum' })}
  </div>

  <div class="card card-pad mt-5">
    <div class="flex flex-wrap items-center gap-3 justify-between">
      ${tabs([
        { value: 'all', label: 'All', count: all.length },
        { value: 'farmer', label: 'Farmers' },
        { value: 'buyer', label: 'Buyers' },
        { value: 'storage_provider', label: 'Storage' },
        { value: 'transport_provider', label: 'Transport' },
        { value: 'admin', label: 'Admins' },
      ], filter)}
      <div class="search-wrap" style="min-width:240px">
        ${icon('search')}
        <input class="input" id="user-search" placeholder="Search name, email or district…" value="${esc(query)}" />
      </div>
    </div>
  </div>

  <div class="mt-4">
    ${sectionCard({
      title: 'Accounts',
      subtitle: `${rows.length} shown`,
      padded: false,
      bodyHtml: dataTable({
        rows,
        emptyHtml: emptyState({ icon: 'users', title: 'No accounts match', text: 'Try a different role or search term.' }),
        columns: [
          { label: 'User', render: (u) => `<div class="flex items-center gap-2.5">${avatar(u.fullName)}<div><strong>${esc(u.fullName)}</strong><span class="block text-[11px] text-stone-500">${esc(u.email)}</span></div></div>` },
          { label: 'Role', render: (u) => `<span class="badge ${u.role === 'admin' ? 'badge-plum' : u.role === 'buyer' ? 'badge-blue' : 'badge-green'}">${esc(ROLE_LABELS[u.role])}</span>` },
          { label: 'Location', render: (u) => `${esc(u.district || '—')}<span class="block text-[11px] text-stone-500">${esc(u.province || '')}</span>` },
          { label: 'Contact', render: (u) => `${esc(u.phone || '—')}${u.businessName ? `<span class="block text-[11px] text-stone-500">${esc(u.businessName)}</span>` : ''}` },
          { label: 'Status', render: (u) => `${statusBadge(u.active === false ? 'suspended' : 'active', u.active === false ? 'Suspended' : 'Active')}${['storage_provider', 'transport_provider'].includes(u.role) ? `<span class="block mt-1">${statusBadge(u.registrationStatus)}</span>` : ''}` },
          { label: 'Joined', render: (u) => esc(formatDate(u.createdAt)) },
          { label: 'Actions', render: (u) => (u.role === 'admin' ? '<span class="text-[11px] text-stone-400">Protected</span>' : actionButtons([
            { action: u.active === false ? 'activate' : 'suspend', id: u.id, label: u.active === false ? 'Re-activate' : 'Suspend', tone: u.active === false ? 'primary' : 'danger' },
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
    timer = setTimeout(() => { query = search.value; refresh(); }, 250);
  });

  root.addEventListener('click', async (event) => {
    const tab = event.target.closest('[data-tab]');
    if (tab) { filter = tab.dataset.tab; refresh(); return; }
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const suspend = button.dataset.action === 'suspend';
    const ok = await confirmDialog({
      title: suspend ? 'Suspend this account?' : 'Re-activate this account?',
      message: suspend ? 'The user cannot sign in and their listings are hidden from the marketplace.' : 'The user will be able to sign in again.',
      confirmText: suspend ? 'Suspend account' : 'Re-activate', danger: suspend,
    });
    if (!ok) return;
    try {
      await setUserActive(button.dataset.id, !suspend, user.id);
      showToast(suspend ? 'Account suspended.' : 'Account re-activated.');
      refresh();
    } catch (error) { toastError(error); }
  });
}
