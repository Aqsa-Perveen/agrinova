// Buyer inquiries for this farmer, with accept / decline and reply notes.
import { pageHeader, statCard, sectionCard, statusBadge, emptyState, avatar, tabs } from '../../components/ui.js';
import { promptDialog, confirmDialog } from '../../components/modal.js';
import { showToast, toastError } from '../../components/toast.js';
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { formatPKR, formatDate, timeAgo } from '../../utils/format.js';
import { PHOTOS, cropImage } from '../../config/constants.js';
import * as marketplace from '../../services/marketplaceService.js';

let filter = 'all';

export async function render({ user }) {
  const rows = await marketplace.listInquiriesForFarmer(user.id);
  const pending = rows.filter((q) => q.status === 'pending');
  const accepted = rows.filter((q) => q.status === 'accepted');
  const visible = filter === 'all' ? rows : rows.filter((q) => q.status === filter);
  const potential = pending.reduce((s, q) => s + q.quantity * q.offeredPrice, 0);

  return `
  ${pageHeader({
    eyebrow: 'Selling',
    title: 'Buyer inquiries',
    subtitle: 'Accept a buyer to reserve the harvest and share your phone number, or decline with a short note.',
    photo: PHOTOS.page.inquiries,
    actionsHtml: `<a class="btn btn-gold" href="/farmer/harvests">${icon('wheat')} My harvests</a>
      <a class="btn btn-light" href="/marketplace">${icon('basket')} Marketplace</a>`,
    stats: [
      { label: 'Total inquiries', value: rows.length },
      { label: 'Waiting for you', value: pending.length },
      { label: 'Accepted', value: accepted.length },
      { label: 'Offered value', value: potential >= 100000 ? `${(potential / 100000).toFixed(1)} lakh` : Math.round(potential) },
    ],
  })}

  <div class="grid gap-4 mt-5 sm:grid-cols-2 xl:grid-cols-4">
    ${statCard({ label: 'New offers', value: pending.length, icon: 'inbox', tone: 'gold', hint: 'Buyers waiting for an answer' })}
    ${statCard({ label: 'Accepted deals', value: accepted.length, icon: 'check', hint: 'Contact details shared' })}
    ${statCard({ label: 'Declined', value: rows.filter((q) => q.status === 'declined').length, icon: 'x', tone: 'red', hint: 'Rejected offers' })}
    ${statCard({ label: 'Buyers reached', value: new Set(rows.map((q) => q.buyerId)).size, icon: 'users', tone: 'blue', hint: 'Unique buyer accounts' })}
  </div>

  <div class="mt-4">${tabs([
    { value: 'all', label: 'All', count: rows.length },
    { value: 'pending', label: 'New', count: pending.length },
    { value: 'accepted', label: 'Accepted', count: accepted.length },
    { value: 'declined', label: 'Declined', count: rows.filter((q) => q.status === 'declined').length },
  ], filter)}</div>

  <div class="grid gap-4 mt-4 lg:grid-cols-2">
    ${visible.length ? visible.map((q) => `
      <article class="card card-pad reveal">
        <div class="flex items-start gap-3">
          ${avatar(q.buyerName)}
          <div class="min-w-0 flex-1">
            <div class="text-[14px] font-extrabold text-forest">${esc(q.buyerName)}</div>
            <div class="text-[12px] text-stone-500">${esc(q.buyerBusiness || 'Buyer')} · ${esc(timeAgo(q.createdAt))}</div>
          </div>
          ${statusBadge(q.status)}
        </div>
        <div class="flex items-center gap-3 mt-3 rounded-xl bg-[#F8FAF5] border border-[#EDF0E7] p-2.5">
          <img src="${cropImage(q.crop)}" alt="${esc(q.crop)}" class="w-12 h-12 rounded-lg object-cover" loading="lazy" />
          <div class="min-w-0 flex-1">
            <div class="text-[13px] font-bold text-forest">${esc(q.crop)}</div>
            <div class="text-[12px] text-stone-500">${esc(q.quantity)} ${esc(q.harvest?.unit ?? 'unit')} offered at ${esc(formatPKR(q.offeredPrice))}</div>
          </div>
          <div class="text-[12px] font-extrabold text-brand-700">${esc(formatPKR(q.quantity * q.offeredPrice))}</div>
        </div>
        ${q.message ? `<p class="text-[12px] text-stone-600 leading-relaxed mt-2.5 italic">“${esc(q.message)}”</p>` : ''}
        ${q.reply ? `<div class="mt-2 text-[12px] text-brand-800 bg-brand-50 border border-brand-200 rounded-lg px-2.5 py-1.5">Your reply: ${esc(q.reply)}</div>` : ''}
        ${q.status === 'accepted' ? `<div class="mt-2 text-[12px] text-stone-600 flex items-center gap-1.5">${icon('phone', 'w-3.5 h-3.5 text-brand-600')} Buyer phone: <strong>${esc(q.buyerPhone || '—')}</strong></div>` : ''}
        <div class="flex flex-wrap gap-2 mt-3">
          ${q.status === 'pending' ? `
            <button class="btn btn-primary btn-sm" data-accept="${esc(q.id)}">${icon('check', 'w-3.5 h-3.5')} Accept offer</button>
            <button class="btn btn-outline btn-sm" data-decline="${esc(q.id)}">Decline</button>` : ''}
          ${q.harvest ? `<a class="btn btn-ghost btn-sm" href="/marketplace/${esc(q.harvest.id)}">View listing</a>` : ''}
        </div>
      </article>`).join('')
      : `<div class="lg:col-span-2">${emptyState({ icon: 'inbox', title: 'No inquiries in this tab', text: 'Buyers who are interested in your harvests will appear here.' })}</div>`}
  </div>`;
}

export function mount({ root, user, refresh }) {
  root.addEventListener('click', async (event) => {
    const tab = event.target.closest('[data-tab]');
    if (tab) { filter = tab.dataset.tab; refresh(); return; }

    const accept = event.target.closest('[data-accept]');
    const decline = event.target.closest('[data-decline]');
    if (!accept && !decline) return;
    try {
      if (accept) {
        const ok = await confirmDialog({
          title: 'Accept this offer?',
          message: 'The harvest is marked reserved and the buyer receives your phone number.',
          confirmText: 'Accept offer',
        });
        if (!ok) return;
        const reply = await promptDialog({ title: 'Reply to the buyer', label: 'Message (optional)', placeholder: 'Pickup arrangements, payment terms…', confirmText: 'Accept and reply' });
        if (reply === null) return;
        await marketplace.respondToInquiry(accept.dataset.accept, user.id, { status: 'accepted', reply });
        showToast('Offer accepted. The buyer can now contact you.');
      } else {
        const reply = await promptDialog({ title: 'Decline this offer', label: 'Reason (optional)', placeholder: 'Price too low, already sold…', confirmText: 'Decline', danger: true });
        if (reply === null) return;
        await marketplace.respondToInquiry(decline.dataset.decline, user.id, { status: 'declined', reply });
        showToast('Offer declined.', 'info');
      }
      refresh();
    } catch (error) { toastError(error); }
  });
}
