// Buyer's inquiries: track offers, see accepted farmer contact details, withdraw.
import { pageHeader, statCard, statusBadge, emptyState, tabs } from '../../components/ui.js';
import { confirmDialog } from '../../components/modal.js';
import { showToast, toastError } from '../../components/toast.js';
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { formatPKR, timeAgo } from '../../utils/format.js';
import { PHOTOS, cropImage } from '../../config/constants.js';
import * as marketplace from '../../services/marketplaceService.js';
import { t } from '../../services/language.js';

let filter = 'all';

export async function render({ user }) {
  const rows = await marketplace.listInquiriesForBuyer(user.id);
  const pending = rows.filter((q) => q.status === 'pending');
  const accepted = rows.filter((q) => q.status === 'accepted');
  const visible = filter === 'all' ? rows : rows.filter((q) => q.status === filter);

  return `
  ${pageHeader({
    eyebrow: t('Buyer'),
    title: t('My inquiries'),
    subtitle: t('Every offer you sent, with the farmer reply. Accepted inquiries unlock the farmer phone number so you can arrange pickup.'),
    photo: PHOTOS.page.handoff,
    actionsHtml: `<a class="btn btn-gold" href="/marketplace">${icon('search')} ${esc(t('Browse marketplace'))}</a>
      <a class="btn btn-light" href="/buyer/dashboard">${icon('grid')} ${esc(t('Dashboard'))}</a>`,
    stats: [
      { label: t('Total inquiries'), value: rows.length },
      { label: t('Waiting'), value: pending.length },
      { label: t('Accepted'), value: accepted.length },
      { label: t('Offered value'), value: rows.reduce((s, q) => s + q.quantity * q.offeredPrice, 0) >= 100000 ? `${(rows.reduce((s, q) => s + q.quantity * q.offeredPrice, 0) / 100000).toFixed(1)} ${t('lakh')}` : Math.round(rows.reduce((s, q) => s + q.quantity * q.offeredPrice, 0)) },
    ],
  })}

  <div class="grid gap-4 mt-5 sm:grid-cols-2 xl:grid-cols-4">
    ${statCard({ label: t('Open offers'), value: pending.length, icon: 'inbox', tone: 'gold', hint: t('Farmers have not replied yet') })}
    ${statCard({ label: t('Accepted'), value: accepted.length, icon: 'check', hint: t('Ready to arrange delivery') })}
    ${statCard({ label: t('Withdrawn'), value: rows.filter((q) => q.status === 'withdrawn').length, icon: 'x', tone: 'red', hint: t('Cancelled by you') })}
    ${statCard({ label: t('Farmers contacted'), value: new Set(rows.map((q) => q.farmerId)).size, icon: 'users', tone: 'blue', hint: t('Unique farms') })}
  </div>

  <div class="mt-4">${tabs([
    { value: 'all', label: t('All'), count: rows.length },
    { value: 'pending', label: t('Waiting'), count: pending.length },
    { value: 'accepted', label: t('Accepted'), count: accepted.length },
    { value: 'declined', label: t('Declined'), count: rows.filter((q) => q.status === 'declined').length },
  ], filter, t('Filters'))}</div>

  <div class="grid gap-4 mt-4 lg:grid-cols-2">
    ${visible.length ? visible.map((q) => `
      <article class="card card-pad reveal">
        <div class="flex items-center gap-3">
          <img src="${cropImage(q.crop)}" alt="${esc(t(q.crop))}" class="w-14 h-14 rounded-xl object-cover" loading="lazy" />
          <div class="min-w-0 flex-1">
            <div class="text-[14px] font-extrabold text-forest">${esc(t(q.crop))} <span class="text-[11px] font-medium text-stone-400">· ${esc(q.farmerName)}</span></div>
            <div class="text-[12px] text-stone-500">${esc(q.harvest?.district ? t(q.harvest.district) : '')} · ${esc(t('sent {when}', { when: timeAgo(q.createdAt) }))}</div>
          </div>
          ${statusBadge(q.status, t(q.status))}
        </div>
        <div class="grid grid-cols-3 gap-2 mt-3 text-center">
          <div class="rounded-lg bg-[#F8FAF5] py-1.5"><div class="text-[13px] font-extrabold text-forest" dir="ltr">${esc(q.quantity)} ${esc(t(q.harvest?.unit ?? ''))}</div><div class="text-[10px] uppercase tracking-wider text-stone-400 font-bold">${esc(t('quantity'))}</div></div>
          <div class="rounded-lg bg-[#F8FAF5] py-1.5"><div class="text-[13px] font-extrabold text-forest">${esc(formatPKR(q.offeredPrice))}</div><div class="text-[10px] uppercase tracking-wider text-stone-400 font-bold">${esc(t('your offer'))}</div></div>
          <div class="rounded-lg bg-[#F8FAF5] py-1.5"><div class="text-[13px] font-extrabold text-forest">${esc(formatPKR(q.quantity * q.offeredPrice))}</div><div class="text-[10px] uppercase tracking-wider text-stone-400 font-bold">${esc(t('total'))}</div></div>
        </div>
        ${q.message ? `<p class="text-[12px] text-stone-600 italic mt-2 leading-snug">“${esc(q.message)}”</p>` : ''}
        ${q.status === 'accepted' ? `
          <div class="mt-2.5 rounded-xl bg-brand-50 border border-brand-200 px-3 py-2">
            <div class="text-[12px] font-bold text-brand-900 flex items-center gap-1.5">${icon('phone', 'w-3.5 h-3.5')} ${esc(t('Farmer accepted — call to arrange pickup'))}</div>
            ${q.farmerPhone ? `<a class="inline-flex items-center gap-1.5 mt-1 text-[13px] font-extrabold text-forest" href="tel:${esc(String(q.farmerPhone).replace(/[^+\d]/g, ''))}" dir="ltr">${esc(q.farmerPhone)}</a>` : ''}
            <div class="text-[13px] text-forest mt-0.5">${esc(q.reply || t('No note added.'))}</div>
          </div>` : q.reply ? `<div class="mt-2 rounded-lg bg-[#F8FAF5] px-2.5 py-1.5 text-[12px] text-stone-600">${esc(t('Farmer note'))}: ${esc(q.reply)}</div>` : ''}
        <div class="flex gap-2 mt-3">
          ${q.harvest ? `<a class="btn btn-outline btn-sm" href="/marketplace/${esc(q.harvest.id)}">${esc(t('View listing'))}</a>` : ''}
          ${q.status === 'pending' ? `<button class="btn btn-danger btn-sm" data-withdraw="${esc(q.id)}">${esc(t('Withdraw'))}</button>` : ''}
          ${q.status === 'declined' ? `<a class="btn btn-primary btn-sm" href="/marketplace?crop=${encodeURIComponent(q.crop)}">${esc(t('Find another {crop}', { crop: t(q.crop) }))}</a>` : ''}
        </div>
      </article>`).join('')
      : `<div class="lg:col-span-2">${emptyState({ icon: 'inbox', title: t('No inquiries here yet'), text: t('Browse the marketplace to find produce and send your first offer.'), actionHtml: `<a class="btn btn-primary btn-sm" href="/marketplace">${esc(t('Browse marketplace'))}</a>` })}</div>`}
  </div>`;
}

export function mount({ root, user, refresh }) {
  root.addEventListener('click', async (event) => {
    const tab = event.target.closest('[data-tab]');
    if (tab) { filter = tab.dataset.tab; refresh(); return; }
    const withdraw = event.target.closest('[data-withdraw]');
    if (!withdraw) return;
    const ok = await confirmDialog({ title: t('Withdraw this inquiry?'), message: t('The farmer will no longer see your offer.'), confirmText: t('Withdraw'), danger: true });
    if (!ok) return;
    try {
      await marketplace.withdrawInquiry(withdraw.dataset.withdraw, user.id);
      showToast(t('Inquiry withdrawn.'), 'info');
      refresh();
    } catch (error) { toastError(error); }
  });
}
