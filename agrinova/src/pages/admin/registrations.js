// Level 1 approvals: verify storage and transport businesses.
import { pageHeader, statCard, sectionCard, statusBadge, emptyState, avatar, tabs } from '../../components/ui.js';
import { confirmDialog, promptDialog } from '../../components/modal.js';
import { showToast, toastError } from '../../components/toast.js';
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { formatDate } from '../../utils/format.js';
import { PHOTOS, ROLE_LABELS } from '../../config/constants.js';
import * as providerService from '../../services/providerService.js';
import * as adminService from '../../services/adminService.js';

let filter = 'pending';

export async function render({ user }) {
  const [providers, pendingListings] = await Promise.all([
    adminService.registrationsForReview(),
    adminService.pendingListings(),
  ]);
  const pending = providers.filter((p) => p.registrationStatus === 'pending');
  const approved = providers.filter((p) => p.registrationStatus === 'approved');
  const rejected = providers.filter((p) => p.registrationStatus === 'rejected');
  const visible = filter === 'all' ? providers : providers.filter((p) => p.registrationStatus === filter);

  return `
  ${pageHeader({
    eyebrow: 'People',
    title: 'Provider approvals',
    subtitle: 'Level 1 approval — confirm the business before it can submit any service listing. Rejection needs a short reason that the provider sees.',
    photo: PHOTOS.page.inspection,
    actionsHtml: `<a class="btn btn-gold" href="/admin/listings">${icon('layers')} Listing approvals</a>
      <a class="btn btn-light" href="/admin/dashboard">${icon('grid')} Dashboard</a>`,
    stats: [
      { label: 'Waiting', value: pending.length },
      { label: 'Approved', value: approved.length },
      { label: 'Rejected', value: rejected.length },
      { label: 'Total providers', value: providers.length },
    ],
  })}

  <div class="grid gap-4 mt-5 sm:grid-cols-2 xl:grid-cols-4">
    ${statCard({ label: 'Pending review', value: pending.length, icon: 'clock', tone: 'gold', hint: 'Oldest first' })}
    ${statCard({ label: 'Approved businesses', value: approved.length, icon: 'check', hint: 'Can publish listings' })}
    ${statCard({ label: 'Rejected', value: rejected.length, icon: 'x', tone: 'red', hint: 'Listings hidden' })}
    ${statCard({ label: 'Listing approvals needed', value: pendingListings.length, icon: 'layers', tone: 'blue', href: '/admin/listings' })}
  </div>

  <div class="mt-4">${tabs([
    { value: 'pending', label: 'Waiting', count: pending.length },
    { value: 'approved', label: 'Approved', count: approved.length },
    { value: 'rejected', label: 'Rejected', count: rejected.length },
    { value: 'all', label: 'All', count: providers.length },
  ], filter)}</div>

  <div class="grid gap-4 mt-4 lg:grid-cols-2">
    ${visible.length ? visible.map((p) => `
      <article class="card card-pad reveal">
        <div class="flex items-start gap-3">
          ${avatar(p.businessName || p.fullName)}
          <div class="min-w-0 flex-1">
            <div class="text-[14px] font-extrabold text-forest">${esc(p.businessName || p.fullName)}</div>
            <div class="text-[12px] text-stone-500">${esc(p.fullName)} · ${esc(ROLE_LABELS[p.role])}</div>
            <div class="text-[12px] text-stone-500">${esc(p.address ? p.address + ', ' : '')}${esc(p.district)}, ${esc(p.province)}</div>
          </div>
          ${statusBadge(p.registrationStatus)}
        </div>
        <p class="text-[12px] text-stone-600 leading-relaxed mt-2.5">${esc(p.description || 'No business description provided.')}</p>
        <div class="flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-stone-500 mt-2">
          <span>${icon('phone', 'w-3.5 h-3.5 inline')} ${esc(p.phone)}</span>
          <span>${icon('mail', 'w-3.5 h-3.5 inline')} ${esc(p.email)}</span>
          <span>${icon('calendar', 'w-3.5 h-3.5 inline')} registered ${esc(formatDate(p.createdAt))}</span>
        </div>
        ${p.registrationNote ? `<div class="mt-2 rounded-lg bg-[#FDECE9] border border-[#F7D7D0] px-2.5 py-1.5 text-[12px] text-[#B83A25]">Note: ${esc(p.registrationNote)}</div>` : ''}
        <div class="flex flex-wrap gap-2 mt-3">
          ${p.registrationStatus === 'pending' ? `
            <button class="btn btn-primary btn-sm" data-approve="${esc(p.id)}">${icon('check', 'w-3.5 h-3.5')} Approve business</button>
            <button class="btn btn-danger btn-sm" data-reject="${esc(p.id)}">Reject</button>` : `
            <button class="btn btn-outline btn-sm" data-${p.registrationStatus === 'approved' ? 'reject' : 'approve'}="${esc(p.id)}">${p.registrationStatus === 'approved' ? 'Revoke approval' : 'Approve after all'}</button>`}
          <a class="btn btn-ghost btn-sm" href="/admin/users">Open account</a>
        </div>
      </article>`).join('')
      : `<div class="lg:col-span-2">${emptyState({ icon: 'shield', title: 'Nothing in this tab', text: 'New provider registrations will appear here for review.' })}</div>`}
  </div>`;
}

export function mount({ root, user, refresh }) {
  root.addEventListener('click', async (event) => {
    const tab = event.target.closest('[data-tab]');
    if (tab) { filter = tab.dataset.tab; refresh(); return; }
    const approve = event.target.closest('[data-approve]');
    const reject = event.target.closest('[data-reject]');
    if (!approve && !reject) return;
    try {
      if (approve) {
        const ok = await confirmDialog({ title: 'Approve this provider?', message: 'They will be able to submit service listings for a second approval.', confirmText: 'Approve' });
        if (!ok) return;
        await providerService.reviewProviderRegistration(approve.dataset.approve, 'approved', '', user.id);
        showToast('Provider approved.');
      } else {
        const note = await promptDialog({ title: 'Reject this registration', label: 'Reason (the provider sees this)', placeholder: 'Missing documents, unverifiable address…', confirmText: 'Reject', danger: true, required: true });
        if (note === null) return;
        await providerService.reviewProviderRegistration(reject.dataset.reject, 'rejected', note, user.id);
        showToast('Registration rejected.', 'info');
      }
      refresh();
    } catch (error) { toastError(error); }
  });
}
