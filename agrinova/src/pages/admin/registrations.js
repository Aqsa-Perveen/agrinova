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
import { t } from '../../services/language.js';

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
    eyebrow: t('People'),
    title: t('Provider approvals'),
    subtitle: t('Level 1 approval — confirm the business before it can submit any service listing. Rejection needs a short reason that the provider sees.'),
    photo: PHOTOS.page.inspection,
    actionsHtml: `<a class="btn btn-gold" href="/admin/listings">${icon('layers')} ${esc(t('Listing approvals'))}</a>
      <a class="btn btn-light" href="/admin/dashboard">${icon('grid')} ${esc(t('Dashboard'))}</a>`,
    stats: [
      { label: t('Waiting'), value: pending.length },
      { label: t('Approved'), value: approved.length },
      { label: t('Rejected'), value: rejected.length },
      { label: t('Total providers'), value: providers.length },
    ],
  })}

  <div class="grid gap-4 mt-5 sm:grid-cols-2 xl:grid-cols-4">
    ${statCard({ label: t('Pending review'), value: pending.length, icon: 'clock', tone: 'gold', hint: t('Oldest first') })}
    ${statCard({ label: t('Approved businesses'), value: approved.length, icon: 'check', hint: t('Can publish listings') })}
    ${statCard({ label: t('Rejected'), value: rejected.length, icon: 'x', tone: 'red', hint: t('Listings hidden') })}
    ${statCard({ label: t('Listing approvals needed'), value: pendingListings.length, icon: 'layers', tone: 'blue', href: '/admin/listings' })}
  </div>

  <div class="mt-4">${tabs([
    { value: 'pending', label: t('Waiting'), count: pending.length },
    { value: 'approved', label: t('Approved'), count: approved.length },
    { value: 'rejected', label: t('Rejected'), count: rejected.length },
    { value: 'all', label: t('All'), count: providers.length },
  ], filter)}</div>

  <div class="grid gap-4 mt-4 lg:grid-cols-2">
    ${visible.length ? visible.map((p) => `
      <article class="card card-pad reveal">
        <div class="flex items-start gap-3">
          ${avatar(p.businessName || p.fullName)}
          <div class="min-w-0 flex-1">
            <div class="text-[14px] font-extrabold text-forest">${esc(p.businessName || p.fullName)}</div>
            <div class="text-[12px] text-stone-500">${esc(p.fullName)} · ${esc(t(ROLE_LABELS[p.role]))}</div>
            <div class="text-[12px] text-stone-500">${esc(p.address ? p.address + ', ' : '')}${esc(p.district)}, ${esc(p.province)}</div>
          </div>
          ${statusBadge(p.registrationStatus, t(p.registrationStatus))}
        </div>
        <p class="text-[12px] text-stone-600 leading-relaxed mt-2.5">${esc(p.description || t('No business description provided.'))}</p>
        <div class="flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-stone-500 mt-2">
          <span>${icon('phone', 'w-3.5 h-3.5 inline')} ${esc(p.phone)}</span>
          <span>${icon('mail', 'w-3.5 h-3.5 inline')} ${esc(p.email)}</span>
          <span>${icon('calendar', 'w-3.5 h-3.5 inline')} ${esc(t('registered {date}', { date: formatDate(p.createdAt) }))}</span>
        </div>
        ${p.registrationNote ? `<div class="mt-2 rounded-lg bg-[#FDECE9] border border-[#F7D7D0] px-2.5 py-1.5 text-[12px] text-[#B83A25]">${esc(t('Note'))}: ${esc(p.registrationNote)}</div>` : ''}
        <div class="flex flex-wrap gap-2 mt-3">
          ${p.registrationStatus === 'pending' ? `
            <button class="btn btn-primary btn-sm" data-approve="${esc(p.id)}">${icon('check', 'w-3.5 h-3.5')} ${esc(t('Approve business'))}</button>
            <button class="btn btn-danger btn-sm" data-reject="${esc(p.id)}">${esc(t('Reject'))}</button>` : `
            <button class="btn btn-outline btn-sm" data-${p.registrationStatus === 'approved' ? 'reject' : 'approve'}="${esc(p.id)}">${esc(p.registrationStatus === 'approved' ? t('Revoke approval') : t('Approve after all'))}</button>`}
          <a class="btn btn-ghost btn-sm" href="/admin/users">${esc(t('Open account'))}</a>
        </div>
      </article>`).join('')
      : `<div class="lg:col-span-2">${emptyState({ icon: 'shield', title: t('Nothing in this tab'), text: t('New provider registrations will appear here for review.') })}</div>`}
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
        const ok = await confirmDialog({ title: t('Approve this provider?'), message: t('They will be able to submit service listings for a second approval.'), confirmText: t('Approve') });
        if (!ok) return;
        await providerService.reviewProviderRegistration(approve.dataset.approve, 'approved', '', user.id);
        showToast(t('Provider approved.'));
      } else {
        const note = await promptDialog({ title: t('Reject this registration'), label: t('Reason (the provider sees this)'), placeholder: t('Missing documents, unverifiable address…'), confirmText: t('Reject'), danger: true, required: true });
        if (note === null) return;
        await providerService.reviewProviderRegistration(reject.dataset.reject, 'rejected', note, user.id);
        showToast(t('Registration rejected.'), 'info');
      }
      refresh();
    } catch (error) { toastError(error); }
  });
}
