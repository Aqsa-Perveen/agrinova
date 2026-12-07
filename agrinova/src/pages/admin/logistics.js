// Admin view of every shared-logistics group on the platform.
import { pageHeader, statCard, sectionCard, emptyState, banner, progressBar } from '../../components/ui.js';
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { formatPKR, formatKg, formatDate } from '../../utils/format.js';
import { PHOTOS } from '../../config/constants.js';
import { listPlansForAdmin } from '../../services/logisticsService.js';

export async function render() {
  const plans = await listPlansForAdmin();
  const totalSaving = plans.reduce((s, p) => s + (p.transport?.saving ?? 0), 0);
  const farmers = new Set(plans.flatMap((p) => p.participants.map((x) => x.farmerId))).size;

  return `
  ${pageHeader({
    eyebrow: 'Market',
    title: 'Shared logistics monitor',
    subtitle: 'Groups of neighbouring farmers with the same crop. AgriNova suggests one vehicle and splits the cost — no booking happens automatically.',
    photo: PHOTOS.page.routeMap,
    actionsHtml: `<a class="btn btn-gold" href="/admin/bookings">${icon('package')} Bookings</a>
      <a class="btn btn-light" href="/admin/dashboard">${icon('grid')} Dashboard</a>`,
    stats: [
      { label: 'Active groups', value: plans.length },
      { label: 'Farmers matched', value: farmers },
      { label: 'Combined stock', value: formatKg(plans.reduce((s, p) => s + p.totalKg, 0)) },
      { label: 'Potential saving', value: totalSaving >= 100000 ? `${(totalSaving / 100000).toFixed(1)} lakh` : Math.round(totalSaving) },
    ],
  })}

  <div class="mt-5">${banner({ tone: 'blue', iconName: 'info', title: 'Recommendations only', text: 'These are cost estimates based on straight-line district distances and provider price lists. Farmers book their own share, and each booking appears in the bookings monitor.' })}</div>

  <div class="grid gap-4 mt-5 lg:grid-cols-2">
    ${plans.length ? plans.map((p) => `
      <article class="card card-pad reveal">
        <div class="flex items-start justify-between gap-3">
          <div>
            <div class="text-[11px] uppercase tracking-[.16em] font-bold text-brand-700">Shared ${esc(p.crop)} truck</div>
            <div class="text-[18px] font-extrabold text-forest leading-tight mt-0.5">${esc(p.district)} · ${esc(formatKg(p.totalKg))}</div>
            <div class="text-[12px] text-stone-500">${p.participants.length} farmers · earliest harvest ${esc(formatDate(p.earliestDate))}</div>
          </div>
          <span class="badge badge-green">${icon('route', 'w-3 h-3')} plan</span>
        </div>
        <div class="mt-3 space-y-1.5">
          ${p.participants.map((f) => `
            <div class="flex items-center gap-2 text-[12px]">
              <span class="w-1.5 h-1.5 rounded-full bg-brand-500"></span>
              <span class="font-semibold text-forest">${esc(f.farmerName)}</span>
              <span class="text-stone-500">${esc(f.village || f.district)} · ${esc(formatKg(f.quantityKg))}</span>
              <span class="ml-auto text-[11px] ${p.responses[f.farmerId] === 'accepted' ? 'text-brand-700 font-bold' : 'text-stone-400'}">${p.responses[f.farmerId] === 'accepted' ? 'joined' : 'invited'}</span>
            </div>`).join('')}
        </div>
        ${p.transport ? `
          <div class="mt-3 rounded-xl border border-[#EDF0E7] bg-[#FAFBF7] p-2.5">
            <div class="flex flex-wrap justify-between gap-2 text-[12px]">
              <span class="text-stone-600">${esc(p.transport.service.title)} · ${p.transport.trips} trip(s)</span>
              <span class="font-bold text-forest">${esc(formatPKR(p.transport.totalCost))} group · ${esc(formatPKR(p.transport.saving))} saved</span>
            </div>
            <div class="mt-1.5">${progressBar(p.acceptedCount, p.participants.length)}</div>
            <div class="text-[11px] text-stone-400 mt-1">${p.acceptedCount} of ${p.participants.length} farmers agreed</div>
          </div>` : '<div class="mt-3 text-[12px] text-[#8A6116] bg-[#FEF7E4] border border-[#F5E3B0] rounded-lg px-2.5 py-1.5">No approved vehicle fits this group.</div>'}
      </article>`).join('')
      : `<div class="lg:col-span-2 card">${emptyState({ icon: 'route', title: 'No shared groups right now', text: 'A group needs at least two farmers within 70 km with the same crop.' })}</div>`}
  </div>`;
}
