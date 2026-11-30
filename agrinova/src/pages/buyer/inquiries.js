// Buyer's inquiries: track offers, see accepted farmer contact details, withdraw.
import { pageHeader, statCard, sectionCard, statusBadge, emptyState, avatar, tabs } from '../../components/ui.js';
import { confirmDialog } from '../../components/modal.js';
import { showToast, toastError } from '../../components/toast.js';
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { formatPKR, formatDate, timeAgo } from '../../utils/format.js';
import { PHOTOS, cropImage } from '../../config/constants.js';
import * as marketplace from '../../services/marketplaceService.js';

let filter = 'all';

export async function render({ user }) {
  const rows = await marketplace.listInquiriesForBuyer(user.id);
  const pending = rows.filter((q) => q.status === 'pending');
  const accepted = rows.filter((q) => q.status === 'accepted');
  const visible = filter === 'all' ? rows : rows.filter((q) => q.status === filter);

  return `
  ${pageHeader({
    eyebrow: 'Buyer',
    title: 'My inquiries',
    subtitle: 'Every offer you sent, with the farmer reply. Accepted inquiries unlock the farmer phone number so you can arrange pickup.',
    photo: PHOTOS.page.handoff,
    actionsHtml: `<a class="btn btn-gold" href="/marketplace">${icon('search')} Browse marketplace</a>
      <a class="btn btn-light" href="/buyer/dashboard">${icon('grid')} Dashboard</a>`,
    stats: [
      { label: 'Total inquiries', value: rows.length },
      { label: 'Waiting', value: pending.length },
      { label: 'Accepted', value: accepted.length },
      { label: 'Offered value', value: rows.reduce((s, q) => s + q.quantity * q.offeredPrice, 0) >= 100000 ? `${(rows.reduce((s, q) => s + q.quantity * q.offeredPrice, 0) / 100000).toFixed(1)} lakh` : Math.round(rows.reduce((s, q) => s + q.quantity * q.offeredPrice, 0)) },
    ],
  })}

  <div class="grid gap-4 mt-5 sm:grid-cols-2 xl:grid-cols-4">
    ${statCard({ label: 'Open offers', value: pending.length, icon: 'inbox', tone: 'gold', hint: 'Farmers have not replied yet' })}
    ${statCard({ label: 'Accepted', value: accepted.length, icon: 'check', hint: 'Ready to arrange delivery' })}
    ${statCard({ label: 'Withdrawn', value: rows.filter((q) => q.status === 'withdrawn').length, icon: 'x', tone: 'red', hint: 'Cancelled by you' })}
    ${statCard({ label: 'Farmers contacted', value: new Set(rows.map((q) => q.farmerId)).size, icon: 'users', tone: 'blue', hint: 'Unique farms' })}
  </div>

  <div class="mt-4">${tabs([
    { value: 'all', label: 'All', count: rows.length },
    { value: 'pending', label: 'Waiting', count: pending.length },
    { value: 'accepted', label: 'Accepted', count: accepted.length },
    { value: 'declined', label: 'Declined', count: rows.filter((q) => q.status === 'declined').length },
  ], filter)}</div>

  <div class="grid gap-4 mt-4 lg:grid-cols-2">
    ${visible.length ? visible.map((q) => `
      <article class="card card-pad reveal">
        <div class="flex items-center gap-3">
          <img src="${cropImage(q.crop)}" alt="${esc(q.crop)}" class="w-14 h-14 rounded-xl object-cover" loading="lazy" />
          <div class="min-w-0 flex-1">
            <div class="text-[14px] font-extrabold text-forest">${esc(q.crop)} <span class="text-[11px] font-medium text-stone-400">· ${esc(q.farmerName)}</span></div>
            <div class="text-[12px] text-stone-500">${esc(q.harvest?.district ?? '')} · sent ${esc(timeAgo(q.createdAt))}</div>
          </div>
          ${statusBadge(q.status)}
        </div>
        <div class="grid grid-cols-3 gap-2 mt-3 text-center">
          <div class="rounded-lg bg-[#F8FAF5] py-1.5"><div class="text-[13px] font-extrabold text-forest">${esc(q.quantity)} ${esc(q.harvest?.unit ?? '')}</div><div class="text-[10px] uppercase tracking-wider text-stone-400 font-bold">quantity</div></div>
          <div class="rounded-lg bg-[#F8FAF5] py-1.5"><div class="text-[13px] font-extrabold text-forest">${esc(formatPKR(q.offeredPrice))}</div><div class="text-[10px] uppercase tracking-wider text-stone-400 font-bold">your offer</div></div>
          <div class="rounded-lg bg-[#F8FAF5] py-1.5"><div class="text-[13px] font-extrabold text-forest">${esc(formatPKR(q.quantity * q.offeredPrice))}</div><div class="text-[10px] uppercase tracking-wider text-stone-400 font-bold">total</div></div>
        </div>
        ${q.message ? `<p class="text-[12px] text-stone-600 italic mt-2 leading-snug">“${esc(q.message)}”</p>` : ''}
        ${q.status === 'accepted' ? `
          <div class="mt-2.5 rounded-xl bg-brand-50 border border-brand-200 px-3 py-2">
            <div class="text-[12px] font-bold text-brand-900 flex items-center gap-1.5">${icon('phone', 'w-3.5 h-3.5')} Farmer accepted — call to arrange pickup</div>
            <div class="text-[13px] text-forest mt-0.5">${esc(q.reply || 'No note added.')}</div>
          </div>` : q.reply ? `<div class="mt-2 rounded-lg bg-[#F8FAF5] px-2.5 py-1.5 text-[12px] text-stone-600">Farmer note: ${esc(q.reply)}</div>` : ''}
        <div class="flex gap-2 mt-3">
          ${q.harvest ? `<a class="btn btn-outline btn-sm" href="/marketplace/${esc(q.harvest.id)}">View listing</a>` : ''}
          ${q.status === 'pending' ? `<button class="btn btn-danger btn-sm" data-withdraw="${esc(q.id)}">Withdraw</button>` : ''}
          ${q.status === 'declined' ? `<a class="btn btn-primary btn-sm" href="/marketplace?crop=${encodeURIComponent(q.crop)}">Find another ${esc(q.crop)}</a>` : ''}
        </div>
      </article>`).join('')
      : `<div class="lg:col-span-2">${emptyState({ icon: 'inbox', title: 'No inquiries here yet', text: 'Browse the marketplace to find produce and send your first offer.', actionHtml: '<a class="btn btn-primary btn-sm" href="/marketplace">Browse marketplace</a>' })}</div>`}
  </div>`;
}

export function mount({ root, user, refresh }) {
  root.addEventListener('click', async (event) => {
    const tab = event.target.closest('[data-tab]');
    if (tab) { filter = tab.dataset.tab; refresh(); return; }
    const withdraw = event.target.closest('[data-withdraw]');
    if (!withdraw) return;
    const ok = await confirmDialog({ title: 'Withdraw this inquiry?', message: 'The farmer will no longer see your offer.', confirmText: 'Withdraw', danger: true });
    if (!ok) return;
    try {
      await marketplace.withdrawInquiry(withdraw.dataset.withdraw, user.id);
      showToast('Inquiry withdrawn.', 'info');
      refresh();
    } catch (error) { toastError(error); }
  });
}
