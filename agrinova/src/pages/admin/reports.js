// Admin reports queue: investigate, resolve or dismiss user reports.
import { pageHeader, statCard, sectionCard, statusBadge, emptyState, tabs, avatar } from '../../components/ui.js';
import { promptDialog } from '../../components/modal.js';
import { showToast, toastError } from '../../components/toast.js';
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { timeAgo, formatDate } from '../../utils/format.js';
import { PHOTOS } from '../../config/constants.js';
import * as adminService from '../../services/adminService.js';

let filter = 'open';

export async function render() {
  const all = await adminService.listReports();
  const open = all.filter((r) => r.status === 'open');
  const resolved = all.filter((r) => r.status === 'resolved');
  const dismissed = all.filter((r) => r.status === 'dismissed');
  const visible = filter === 'all' ? all : all.filter((r) => r.status === filter);

  return `
  ${pageHeader({
    eyebrow: 'Market',
    title: 'Marketplace reports',
    subtitle: 'Buyers and farmers can report suspicious listings. Investigate, take action on the listing, then resolve the report.',
    photo: PHOTOS.page.reportsDesk,
    actionsHtml: `<a class="btn btn-gold" href="/admin/harvests">${icon('wheat')} Harvest listings</a>
      <a class="btn btn-light" href="/admin/listings">${icon('layers')} Service listings</a>`,
    stats: [
      { label: 'Open', value: open.length },
      { label: 'Resolved', value: resolved.length },
      { label: 'Dismissed', value: dismissed.length },
      { label: 'Total reports', value: all.length },
    ],
  })}

  <div class="grid gap-4 mt-5 sm:grid-cols-2 xl:grid-cols-4">
    ${statCard({ label: 'Needs attention', value: open.length, icon: 'alert', tone: 'gold', hint: 'Open reports' })}
    ${statCard({ label: 'Resolved', value: resolved.length, icon: 'check', hint: 'Action taken' })}
    ${statCard({ label: 'Dismissed', value: dismissed.length, icon: 'x', tone: 'red', hint: 'No action needed' })}
    ${statCard({ label: 'Reporters', value: new Set(all.map((r) => r.reporterId)).size, icon: 'users', tone: 'blue' })}
  </div>

  <div class="mt-4">${tabs([
    { value: 'open', label: 'Open', count: open.length },
    { value: 'resolved', label: 'Resolved', count: resolved.length },
    { value: 'dismissed', label: 'Dismissed', count: dismissed.length },
    { value: 'all', label: 'All', count: all.length },
  ], filter)}</div>

  <div class="grid gap-4 mt-4 lg:grid-cols-2">
    ${visible.length ? visible.map((r) => `
      <article class="card card-pad reveal">
        <div class="flex items-start gap-3">
          ${avatar(r.reporterName)}
          <div class="min-w-0 flex-1">
            <div class="text-[13px] font-extrabold text-forest">${esc(r.reporterName)} reported a ${esc(r.targetType)}</div>
            <div class="text-[12px] text-stone-500">${esc(timeAgo(r.createdAt))} · ${esc(formatDate(r.createdAt))}</div>
          </div>
          ${statusBadge(r.status)}
        </div>
        <div class="mt-3 rounded-xl bg-[#F8FAF5] border border-[#EDF0E7] px-3 py-2">
          <div class="text-[11px] uppercase tracking-wider font-bold text-stone-400">Reported item</div>
          <div class="text-[13px] font-bold text-forest">${esc(r.targetLabel)} <span class="font-medium text-stone-500">· owner ${esc(r.targetOwner)}</span></div>
        </div>
        <p class="text-[12px] text-stone-600 leading-relaxed mt-2.5">“${esc(r.reason)}”</p>
        ${r.adminNote ? `<div class="mt-2 text-[12px] text-brand-800 bg-brand-50 border border-brand-200 rounded-lg px-2.5 py-1.5">Admin note: ${esc(r.adminNote)}</div>` : ''}
        <div class="flex flex-wrap gap-2 mt-3">
          ${r.targetType === 'harvest' ? `<a class="btn btn-outline btn-sm" href="/marketplace/${esc(r.targetId)}">Open listing</a>` : ''}
          ${r.status === 'open' ? `
            <button class="btn btn-primary btn-sm" data-resolve="${esc(r.id)}">Resolve</button>
            <button class="btn btn-ghost btn-sm" data-dismiss="${esc(r.id)}">Dismiss</button>` : ''}
        </div>
      </article>`).join('')
      : `<div class="lg:col-span-2">${emptyState({ icon: 'check', title: 'Nothing in this tab', text: 'Reports will appear here when users flag a listing.' })}</div>`}
  </div>`;
}

export function mount({ root, user, refresh }) {
  root.addEventListener('click', async (event) => {
    const tab = event.target.closest('[data-tab]');
    if (tab) { filter = tab.dataset.tab; refresh(); return; }
    const resolve = event.target.closest('[data-resolve]');
    const dismiss = event.target.closest('[data-dismiss]');
    if (!resolve && !dismiss) return;
    try {
      if (resolve) {
        const note = await promptDialog({ title: 'Resolve report', label: 'What action did you take?', placeholder: 'Listing taken down, provider contacted…', confirmText: 'Resolve report', required: true });
        if (note === null) return;
        await adminService.reviewReport(resolve.dataset.resolve, 'resolved', note, user.id);
        showToast('Report resolved. The reporter was notified.');
      } else {
        const note = await promptDialog({ title: 'Dismiss report', label: 'Reason (optional)', placeholder: 'No rule was broken…', confirmText: 'Dismiss' });
        if (note === null) return;
        await adminService.reviewReport(dismiss.dataset.dismiss, 'dismissed', note, user.id);
        showToast('Report dismissed.', 'info');
      }
      refresh();
    } catch (error) { toastError(error); }
  });
}
