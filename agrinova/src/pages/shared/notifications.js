// Notifications: unread badge, mark read, clear and quick links.
import { pageHeader, sectionCard, emptyState, tabs } from '../../components/ui.js';
import { confirmDialog } from '../../components/modal.js';
import { showToast, toastError } from '../../components/toast.js';
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { formatDate } from '../../utils/format.js';
import { PHOTOS } from '../../config/constants.js';
import { t } from '../../services/language.js';
import { activityMessage } from '../../utils/activityText.js';
import * as notifications from '../../services/notificationService.js';

let filter = 'all';

const ICON_FOR = { inquiry: 'inbox', booking: 'package', market: 'basket', admin: 'shield', account: 'user', service: 'layers', info: 'info', logistics: 'route' };

export async function render() {
  const all = await notifications.listNotifications({ limit: 100 });
  const unread = all.filter((n) => !n.read);
  const visible = filter === 'unread' ? unread : all;

  return `
  ${pageHeader({
    eyebrow: t('Account'),
    title: t('Notifications'),
    subtitle: esc(t('Buyer inquiries, booking answers, approvals and platform updates — all in one timeline.')),
    photo: PHOTOS.page.paddy,
    actionsHtml: `<button class="btn btn-gold" data-mark-all ${unread.length ? '' : 'disabled'}>${icon('check')} ${esc(t('Mark all as read'))}</button>
      <a class="btn btn-light" href="/settings">${icon('settings')} ${esc(t('Settings'))}</a>`,
    stats: [
      { label: t('Total'), value: all.length },
      { label: t('Unread'), value: unread.length },
      { label: t('Read'), value: all.length - unread.length },
      { label: t('Types'), value: new Set(all.map((n) => n.type)).size },
    ],
  })}

  <div class="grid gap-5 mt-5 lg:grid-cols-[1.5fr_1fr]">
    <div>
      <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
        ${tabs([{ value: 'all', label: t('All'), count: all.length }, { value: 'unread', label: t('Unread'), count: unread.length }], filter, t('Filters'))}
        <button class="btn btn-ghost btn-sm" data-clear>${icon('trash', 'w-3.5 h-3.5')} ${esc(t('Clear all'))}</button>
      </div>
      ${sectionCard({
        padded: false,
        bodyHtml: visible.length ? `<div>${visible.map((n) => `
          <div class="flex items-start gap-3 px-4 py-3.5 border-b border-[#F0F2EC] last:border-0 ${n.read ? '' : 'bg-[#FBFDF8]'}">
            <span class="feed-ico">${icon(ICON_FOR[n.type] ?? 'bell', 'w-4 h-4')}</span>
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2">
                <span class="text-[13px] font-extrabold text-forest">${esc(t(n.title))}</span>
                ${n.read ? '' : '<span class="w-1.5 h-1.5 rounded-full bg-[#65D927]"></span>'}
              </div>
              <div class="text-[12px] text-stone-600 leading-relaxed mt-0.5">${esc(activityMessage(n.message))}</div>
              <div class="text-[11px] text-stone-400 mt-1">${esc(n.when)} · <span dir="ltr">${esc(formatDate(n.createdAt))}</span></div>
            </div>
            ${n.read ? '' : `<button class="btn btn-ghost btn-sm shrink-0" data-read="${esc(n.id)}">${esc(t('Mark read'))}</button>`}
          </div>`).join('')}</div>`
          : emptyState({ icon: 'bell', title: filter === 'unread' ? t('Nothing unread') : t('No notifications yet'), text: t('Activity on your listings and bookings will appear here.') }),
      })}
    </div>

    <aside class="space-y-5">
      ${sectionCard({ title: t('What you get notified about'), bodyHtml: `
        <ul class="space-y-2.5 text-[12px] text-stone-600">
          ${[['inbox', 'Buyer inquiries and farmer replies'], ['package', 'Booking accepted, rejected or completed'], ['shield', 'Provider and listing approvals'], ['basket', 'New harvests in the marketplace']].map(([ico, text]) => `
            <li class="flex gap-2.5 items-start"><span class="text-brand-600 mt-0.5">${icon(ico, 'w-4 h-4')}</span><span>${esc(t(text))}</span></li>`).join('')}
        </ul>` })}
      ${sectionCard({ title: t('Quick links'), bodyHtml: `
        <div class="grid gap-2">
          ${[['/marketplace', 'Browse marketplace', 'basket'], ['/settings', 'Notification settings', 'settings']].map(([href, label, ico]) => `
            <a href="${href}" class="flex items-center gap-2.5 rounded-xl border border-[#EDF0E7] px-3 py-2.5 no-underline hover:bg-[#F8FAF5]">
              <span class="stat-ico" style="width:32px;height:32px">${icon(ico, 'w-4 h-4')}</span>
              <span class="text-[13px] font-bold text-forest">${esc(t(label))}</span>
              <span class="ms-auto text-stone-300 rtl-flip">${icon('chevronRight', 'w-4 h-4')}</span>
            </a>`).join('')}
        </div>` })}
    </aside>
  </div>`;
}

export function mount({ root, user, refresh }) {
  root.addEventListener('click', async (event) => {
    try {
      const tab = event.target.closest('[data-tab]');
      if (tab) { filter = tab.dataset.tab; refresh(); return; }
      if (event.target.closest('[data-mark-all]')) {
        await notifications.markAllRead(user.id);
        showToast(t('All notifications marked as read.'));
        refresh();
        return;
      }
      const read = event.target.closest('[data-read]');
      if (read) {
        await notifications.markRead(read.dataset.read);
        refresh();
        return;
      }
      if (event.target.closest('[data-clear]')) {
        const ok = await confirmDialog({ title: t('Clear all notifications?'), message: t('This removes every notification from your account. It cannot be undone.'), confirmText: t('Clear all'), danger: true });
        if (!ok) return;
        await notifications.clearAll(user.id);
        showToast(t('Notifications cleared.'), 'info');
        refresh();
      }
    } catch (error) { toastError(error); }
  });
}
