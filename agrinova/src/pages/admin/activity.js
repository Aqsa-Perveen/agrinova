// Full platform activity timeline with type filters.
import { pageHeader, sectionCard, emptyState, tabs } from '../../components/ui.js';
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { formatDate } from '../../utils/format.js';
import { PHOTOS } from '../../config/constants.js';
import { listActivities } from '../../services/notificationService.js';

let filter = 'all';

const ICONS = { harvest: 'wheat', service: 'layers', user: 'users', inquiry: 'inbox', booking: 'package', logistics: 'route', admin: 'shield' };

export async function render() {
  const all = await listActivities({ limit: 200 });
  const types = [...new Set(all.map((a) => a.type))];
  const visible = filter === 'all' ? all : all.filter((a) => a.type === filter);

  return `
  ${pageHeader({
    eyebrow: 'Admin',
    title: 'Platform activity',
    subtitle: 'A complete timeline of registrations, approvals, listings, inquiries and deliveries across AgriNova.',
    photo: PHOTOS.page.activityBoard,
    actionsHtml: `<a class="btn btn-gold" href="/admin/dashboard">${icon('grid')} Dashboard</a>
      <a class="btn btn-light" href="/admin/reports">${icon('alert')} Reports</a>`,
    stats: [
      { label: 'Events', value: all.length },
      { label: 'Event types', value: types.length },
      { label: 'Last event', value: all[0] ? all[0].when : '—' },
      { label: 'Today', value: all.filter((a) => new Date(a.createdAt).toDateString() === new Date().toDateString()).length },
    ],
  })}

  <div class="mt-4">${tabs([{ value: 'all', label: 'All', count: all.length }, ...types.map((t) => ({ value: t, label: t[0].toUpperCase() + t.slice(1) }))], filter)}</div>

  <div class="mt-4">
    ${sectionCard({
      title: 'Timeline',
      subtitle: `${visible.length} events`,
      bodyHtml: visible.length ? `<div>${visible.map((a) => `
        <div class="flex items-start gap-3 py-3 border-b border-[#F0F2EC] last:border-0">
          <span class="feed-ico">${icon(ICONS[a.type] ?? 'activity', 'w-4 h-4')}</span>
          <div class="min-w-0 flex-1">
            <div class="text-[13px] font-extrabold text-forest">${esc(a.title)}</div>
            <div class="text-[12px] text-stone-600 leading-snug">${esc(a.message)}</div>
          </div>
          <div class="text-right shrink-0">
            <div class="text-[11px] text-stone-400">${esc(a.when)}</div>
            <div class="text-[10px] text-stone-300">${esc(formatDate(a.createdAt))}</div>
          </div>
        </div>`).join('')}</div>`
        : emptyState({ icon: 'activity', title: 'No activity in this filter' }),
    })}
  </div>`;
}

export function mount({ root, refresh }) {
  root.addEventListener('click', (event) => {
    const tab = event.target.closest('[data-tab]');
    if (!tab) return;
    filter = tab.dataset.tab;
    refresh();
  });
}
