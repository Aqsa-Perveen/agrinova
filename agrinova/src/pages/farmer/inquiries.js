// Buyer inquiries for this farmer, with accept / decline and reply notes.
import { pageHeader, statCard, sectionCard, statusBadge, emptyState, avatar, tabs } from '../../components/ui.js';
import { promptDialog, confirmDialog } from '../../components/modal.js';
import { showToast, toastError } from '../../components/toast.js';
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { formatPKR, formatDate, timeAgo } from '../../utils/format.js';
import { PHOTOS, cropImage } from '../../config/constants.js';
import * as marketplace from '../../services/marketplaceService.js';
import { t } from '../../services/language.js';

let filter = 'all';

export async function render({ user }) {
  const rows = await marketplace.listInquiriesForFarmer(user.id);
  const pending = rows.filter((q) => q.status === 'pending');
  const accepted = rows.filter((q) => q.status === 'accepted');
  const visible = filter === 'all' ? rows : rows.filter((q) => q.status === filter);
  const potential = pending.reduce((s, q) => s + q.quantity * q.offeredPrice, 0);

  return `
  ${pageHeader({
    eyebrow: t('Selling'),
    title: t('Buyer inquiries'),
    subtitle: t('Accept a buyer to reserve the harvest and share your phone number, or decline with a short note.'),
    photo: PHOTOS.page.inquiries,
    actionsHtml: `<a class="btn btn-gold" href="/farmer/harvests">${icon('wheat')} ${esc(t('My harvests'))}</a>
      <a class="btn btn-light" href="/marketplace">${icon('basket')} ${esc(t('Marketplace'))}</a>`,
    stats: [
      { label: t('Total inquiries'), value: rows.length },
      { label: t('Waiting for you'), value: pending.length },
      { label: t('Accepted'), value: accepted.length },
      { label: t('Offered value'), value: potential >= 100000 ? `${(potential / 100000).toFixed(1)} ${t('lakh')}` : Math.round(potential) },
    ],
  })}

  <div class="grid gap-4 mt-5 sm:grid-cols-2 xl:grid-cols-4">
    ${statCard({ label: t('New offers'), value: pending.length, icon: 'inbox', tone: 'gold', hint: t('Buyers waiting for an answer') })}
    ${statCard({ label: t('Accepted deals'), value: accepted.length, icon: 'check', hint: t('Contact details shared') })}
    ${statCard({ label: t('Declined'), value: rows.filter((q) => q.status === 'declined').length, icon: 'x', tone: 'red', hint: t('Rejected offers') })}
    ${statCard({ label: t('Buyers reached'), value: new Set(rows.map((q) => q.buyerId)).size, icon: 'users', tone: 'blue', hint: t('Unique buyer accounts') })}
  </div>

  <div class="mt-4">${tabs([
    { value: 'all', label: t('All'), count: rows.length },
    { value: 'pending', label: t('New'), count: pending.length },
    { value: 'accepted', label: t('Accepted'), count: accepted.length },
    { value: 'declined', label: t('Declined'), count: rows.filter((q) => q.status === 'declined').length },
  ], filter)}</div>

  <div class="grid gap-4 mt-4 lg:grid-cols-2">
    ${visible.length ? visible.map((q) => `
      <article class="card card-pad reveal">
        <div class="flex items-start gap-3">
          ${avatar(q.buyerName)}
          <div class="min-w-0 flex-1">
            <div class="text-[14px] font-extrabold text-forest">${esc(q.buyerName)}</div>
            <div class="text-[12px] text-stone-500">${esc(q.buyerBusiness || t('Buyer'))} · ${esc(timeAgo(q.createdAt))}</div>
          </div>
          ${statusBadge(q.status, t(q.status))}
        </div>
        <div class="flex items-center gap-3 mt-3 rounded-xl bg-[#F8FAF5] border border-[#EDF0E7] p-2.5">
          <img src="${cropImage(q.crop)}" alt="${esc(t(q.crop))}" class="w-12 h-12 rounded-lg object-cover" loading="lazy" />
          <div class="min-w-0 flex-1">
            <div class="text-[13px] font-bold text-forest">${esc(t(q.crop))}</div>
            <div class="text-[12px] text-stone-500">${esc(t('{qty} {unit} offered at {price}', { qty: q.quantity, unit: t(q.harvest?.unit ?? 'unit'), price: formatPKR(q.offeredPrice) }))}</div>
          </div>
          <div class="text-[12px] font-extrabold text-brand-700">${esc(formatPKR(q.quantity * q.offeredPrice))}</div>
        </div>
        ${q.message ? `<p class="text-[12px] text-stone-600 leading-relaxed mt-2.5 italic">“${esc(q.message)}”</p>` : ''}
        ${q.reply ? `<div class="mt-2 text-[12px] text-brand-800 bg-brand-50 border border-brand-200 rounded-lg px-2.5 py-1.5">${esc(t('Your reply'))}: ${esc(q.reply)}</div>` : ''}
        ${q.status === 'accepted' ? `<div class="mt-2 text-[12px] text-stone-600 flex items-center gap-1.5">${icon('phone', 'w-3.5 h-3.5 text-brand-600')} ${esc(t('Buyer phone'))}: <strong dir="ltr">${esc(q.buyerPhone || '—')}</strong></div>` : ''}
        <div class="flex flex-wrap gap-2 mt-3">
          ${q.status === 'pending' ? `
            <button class="btn btn-primary btn-sm" data-accept="${esc(q.id)}">${icon('check', 'w-3.5 h-3.5')} ${esc(t('Accept offer'))}</button>
            <button class="btn btn-outline btn-sm" data-decline="${esc(q.id)}">${esc(t('Decline'))}</button>` : ''}
          ${q.harvest ? `<a class="btn btn-ghost btn-sm" href="/marketplace/${esc(q.harvest.id)}">${esc(t('View listing'))}</a>` : ''}
        </div>
      </article>`).join('')
      : `<div class="lg:col-span-2">${emptyState({ icon: 'inbox', title: t('No inquiries in this tab'), text: t('Buyers who are interested in your harvests will appear here.') })}</div>`}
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
          title: t('Accept this offer?'),
          message: t('The harvest is marked reserved and the buyer receives your phone number.'),
          confirmText: t('Accept offer'),
        });
        if (!ok) return;
        const reply = await promptDialog({ title: t('Reply to the buyer'), label: t('Message (optional)'), placeholder: t('Pickup arrangements, payment terms…'), confirmText: t('Accept and reply') });
        if (reply === null) return;
        await marketplace.respondToInquiry(accept.dataset.accept, user.id, { status: 'accepted', reply });
        showToast(t('Offer accepted. The buyer can now contact you.'));
      } else {
        const reply = await promptDialog({ title: t('Decline this offer'), label: t('Reason (optional)'), placeholder: t('Price too low, already sold…'), confirmText: t('Decline'), danger: true });
        if (reply === null) return;
        await marketplace.respondToInquiry(decline.dataset.decline, user.id, { status: 'declined', reply });
        showToast(t('Offer declined.'), 'info');
      }
      refresh();
    } catch (error) { toastError(error); }
  });
}
