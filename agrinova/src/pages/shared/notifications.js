// Notifications: unread badge, mark read, clear and quick links.
import { pageHeader, sectionCard, emptyState, tabs } from '../../components/ui.js';
import { showToast, toastError } from '../../components/toast.js';
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { formatDate } from '../../utils/format.js';
import { PHOTOS } from '../../config/constants.js';
import * as notifications from '../../services/notificationService.js';

let filter = 'all';

const ICON_FOR = { inquiry: 'inbox', booking: 'package', market: 'basket', admin: 'shield', account: 'user', service: 'layers', info: 'info', logistics: 'route' };

export async function render({ user }) {
  const all = await notifications.listNotifications(user.id, { limit: 100 });
  const unread = all.filter((n) => !n.read);
  const visible = filter === 'unread' ? unread : all;

  return `
  ${pageHeader({
    eyebrow: 'Account',
    title: 'Notifications',
    subtitle: 'Buyer inquiries, booking answers, approvals and platform updates — all in one timeline.',
    photo: PHOTOS.page.paddy,
    actionsHtml: `<button class="btn btn-gold" data-mark-all ${unread.length ? '' : 'disabled'}>${icon('check')} Mark all as read</button>
      <a class="btn btn-light" href="/settings">${icon('settings')} Settings</a>`,
    stats: [
      { label: 'Total', value: all.length },
      { label: 'Unread', value: unread.length },
      { label: 'Read', value: all.length - unread.length },
      { label: 'Types', value: new Set(all.map((n) => n.type)).size },
    ],
  })}

  <div class="grid gap-5 mt-5 lg:grid-cols-[1.5fr_1fr]">
    <div>
      <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
        ${tabs([{ value: 'all', label: 'All', count: all.length }, { value: 'unread', label: 'Unread', count: unread.length }], filter)}
        <button class="btn btn-ghost btn-sm" data-clear>${icon('trash', 'w-3.5 h-3.5')} Clear all</button>
      </div>
      ${sectionCard({
        padded: false,
        bodyHtml: visible.length ? `<div>${visible.map((n) => `
          <div class="flex items-start gap-3 px-4 py-3.5 border-b border-[#F0F2EC] last:border-0 ${n.read ? '' : 'bg-[#FBFDF8]'}">
            <span class="feed-ico">${icon(ICON_FOR[n.type] ?? 'bell', 'w-4 h-4')}</span>
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2">
                <span class="text-[13px] font-extrabold text-forest">${esc(n.title)}</span>
                ${n.read ? '' : '<span class="w-1.5 h-1.5 rounded-full bg-[#65D927]"></span>'}
              </div>
              <div class="text-[12px] text-stone-600 leading-relaxed mt-0.5">${esc(n.message)}</div>
              <div class="text-[11px] text-stone-400 mt-1">${esc(n.when)} · ${esc(formatDate(n.createdAt))}</div>
            </div>
            ${n.read ? '' : `<button class="btn btn-ghost btn-sm shrink-0" data-read="${esc(n.id)}">Mark read</button>`}
          </div>`).join('')}</div>`
          : emptyState({ icon: 'bell', title: filter === 'unread' ? 'Nothing unread' : 'No notifications yet', text: 'Activity on your listings and bookings will appear here.' }),
      })}
    </div>

    <aside class="space-y-5">
      ${sectionCard({ title: 'What you get notified about', bodyHtml: `
        <ul class="space-y-2.5 text-[12px] text-stone-600">
          ${[['inbox', 'Buyer inquiries and farmer replies'], ['package', 'Booking accepted, rejected or completed'], ['shield', 'Provider and listing approvals'], ['basket', 'New harvests in the marketplace']].map(([ico, text]) => `
            <li class="flex gap-2.5 items-start"><span class="text-brand-600 mt-0.5">${icon(ico, 'w-4 h-4')}</span><span>${esc(text)}</span></li>`).join('')}
        </ul>` })}
      ${sectionCard({ title: 'Quick links', bodyHtml: `
        <div class="grid gap-2">
          ${[['/marketplace', 'Browse marketplace', 'basket'], ['/settings', 'Notification settings', 'settings']].map(([href, label, ico]) => `
            <a href="${href}" class="flex items-center gap-2.5 rounded-xl border border-[#EDF0E7] px-3 py-2.5 no-underline hover:bg-[#F8FAF5]">
              <span class="stat-ico" style="width:32px;height:32px">${icon(ico, 'w-4 h-4')}</span>
              <span class="text-[13px] font-bold text-forest">${esc(label)}</span>
              <span class="ml-auto text-stone-300">${icon('chevronRight', 'w-4 h-4')}</span>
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
        showToast('All notifications marked as read.');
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
        await notifications.clearAll(user.id);
        showToast('Notifications cleared.', 'info');
        refresh();
      }
    } catch (error) { toastError(error); }
  });
}
