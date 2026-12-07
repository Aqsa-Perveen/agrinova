// Shared logistics: group nearby farmers with the same crop and show the saving.
import { pageHeader, sectionCard, emptyState, banner, statusBadge } from '../../components/ui.js';
import { confirmDialog } from '../../components/modal.js';
import { showToast, toastError } from '../../components/toast.js';
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { formatPKR, formatKg, formatDate } from '../../utils/format.js';
import { PHOTOS } from '../../config/constants.js';
import * as logistics from '../../services/logisticsService.js';

export async function render({ user }) {
  const plans = await logistics.listForFarmer(user.id);
  const totalSaving = plans.reduce((s, p) => s + (p.transport?.saving ?? 0), 0);

  return `
  ${pageHeader({
    eyebrow: 'Logistics',
    title: 'Shared logistics',
    subtitle: 'Nearby farmers growing the same crop can share one truck. AgriNova groups matching harvests, suggests a vehicle and splits the cost by quantity.',
    photo: PHOTOS.page.sharedTruck,
    actionsHtml: `<a class="btn btn-gold" href="/farmer/storage">${icon('warehouse')} Find storage</a>
      <a class="btn btn-light" href="/farmer/bookings">${icon('package')} My bookings</a>`,
    stats: [
      { label: 'Your groups', value: plans.length },
      { label: 'Farmers matched', value: plans.reduce((s, p) => s + p.participants.length, 0) },
      { label: 'Potential saving', value: totalSaving >= 100000 ? `${(totalSaving / 100000).toFixed(1)} lakh` : Math.round(totalSaving) },
      { label: 'Booked shares', value: plans.filter((p) => p.responses[user.id] === 'accepted').length },
    ],
  })}

  <div class="mt-5">${banner({
    tone: 'blue', iconName: 'route',
    title: 'How the grouping works',
    text: 'Farmers within about 70 km with the same crop and a matching harvest window are grouped. Nothing is booked automatically — each farmer accepts and books their own share.',
  })}</div>

  <div class="space-y-5 mt-5">
    ${plans.length ? plans.map((p) => {
      const mine = p.transport?.perFarmer.find((f) => f.farmerId === user.id);
      const responded = p.responses[user.id];
      return `
      <section class="card overflow-hidden reveal">
        <div class="relative" style="height:150px">
          <img src="/images/transport-banner-800.webp" alt="Truck" class="w-full h-full object-cover" loading="lazy" />
          <div class="absolute inset-0" style="background:linear-gradient(to top,rgba(9,34,23,.92),rgba(9,34,23,.25))"></div>
          <div class="absolute inset-x-4 bottom-3 flex flex-wrap items-end justify-between gap-2 text-white">
            <div>
              <div class="text-[11px] uppercase tracking-[.16em] text-[#A8F06A] font-bold">Shared ${esc(p.crop)} truck</div>
              <div class="text-[22px] font-extrabold leading-tight">${esc(p.district)} · ${esc(formatKg(p.totalKg))}</div>
              <div class="text-[12px] text-[#CFE3D5]">${p.participants.length} farmers · harvest from ${esc(formatDate(p.earliestDate))}</div>
            </div>
            ${p.transport?.saving ? `<div class="rounded-xl bg-white/95 px-3 py-1.5 text-center text-forest">
              <div class="text-[16px] font-extrabold leading-none">${esc(formatPKR(p.transport.saving))}</div>
              <div class="text-[10px] uppercase tracking-wider font-bold text-stone-500">group saving</div>
            </div>` : ''}
          </div>
        </div>
        <div class="grid gap-5 p-4 lg:grid-cols-[1.3fr_1fr]">
          <div>
            <div class="text-[11px] uppercase tracking-wider font-bold text-stone-400 mb-2">Farmers in this group</div>
            <div class="space-y-1.5">
              ${p.participants.map((f) => `
                <div class="flex items-center gap-2.5 rounded-xl border border-[#EDF0E7] px-2.5 py-2 ${f.farmerId === user.id ? 'bg-brand-50 border-brand-200' : ''}">
                  <span class="w-7 h-7 rounded-full grid place-items-center text-[10px] font-extrabold text-white" style="background:linear-gradient(135deg,#218C45,#65D927)">${esc(f.farmerName.split(' ').map((x) => x[0]).slice(0, 2).join(''))}</span>
                  <div class="min-w-0 flex-1">
                    <div class="text-[12px] font-bold text-forest truncate">${esc(f.farmerName)} ${f.farmerId === user.id ? '<span class="text-brand-700">(you)</span>' : ''}</div>
                    <div class="text-[11px] text-stone-500">${esc(f.village || f.district)} · ${esc(formatKg(f.quantityKg))}</div>
                  </div>
                  ${f.farmerId === user.id ? '' : (p.responses[f.farmerId] === 'accepted' ? statusBadge('accepted', 'joined') : '<span class="text-[10px] text-stone-400">invited</span>')}
                </div>`).join('')}
            </div>
            ${p.storage ? `<div class="mt-3 rounded-xl bg-[#F8FAF5] border border-[#EDF0E7] px-3 py-2 text-[12px] text-stone-600 flex items-start gap-2">
              ${icon('warehouse', 'w-4 h-4 text-brand-600 mt-0.5')}
              <span>Storage suggestion: <strong class="text-forest">${esc(p.storage.service.title)}</strong> — ${esc(formatKg(p.storage.service.availableCapacityKg))} free at ${esc(formatPKR(p.storage.monthlyCost))}/month for the whole group.</span>
            </div>` : ''}
          </div>

          <div>
            ${p.transport ? `
              <div class="rounded-xl border border-[#E9EDE3] p-3">
                <div class="text-[11px] uppercase tracking-wider font-bold text-stone-400">Suggested vehicle</div>
                <div class="text-[14px] font-extrabold text-forest mt-0.5">${esc(p.transport.service.title)}</div>
                <div class="text-[11px] text-stone-500">${esc(p.transport.providerName)} · ${p.transport.trips} trip(s)</div>
                <div class="mt-2 grid grid-cols-2 gap-2 text-center">
                  <div class="rounded-lg bg-[#F8FAF5] py-1.5"><div class="text-[14px] font-extrabold text-forest">${esc(formatPKR(p.transport.totalCost))}</div><div class="text-[10px] uppercase tracking-wider text-stone-400 font-bold">group cost</div></div>
                  <div class="rounded-lg bg-[#F8FAF5] py-1.5"><div class="text-[14px] font-extrabold text-forest">${esc(formatPKR(p.transport.individualTotal))}</div><div class="text-[10px] uppercase tracking-wider text-stone-400 font-bold">if separate</div></div>
                </div>
                ${mine ? `<div class="mt-2 text-[12px] text-stone-600">Your share: <strong class="text-brand-700">${esc(formatPKR(mine.contribution))}</strong> for ${esc(formatKg(mine.quantityKg))}</div>` : ''}
              </div>
              <div class="flex gap-2 mt-3">
                ${responded === 'accepted'
                  ? `<button class="btn btn-primary btn-sm flex-1" data-book="${esc(p.planKey)}">${icon('package')} Book my share</button>`
                  : `<button class="btn btn-outline btn-sm flex-1" data-accept="${esc(p.planKey)}">${icon('check')} Accept plan</button>`}
                ${responded === 'accepted' ? `<button class="btn btn-ghost btn-sm" data-undo="${esc(p.planKey)}">Undo</button>` : `<button class="btn btn-ghost btn-sm" data-decline="${esc(p.planKey)}">Decline</button>`}
              </div>
              <div class="text-[11px] text-stone-400 mt-2 text-center">${p.acceptedCount} of ${p.participants.length} farmers agreed · estimates only</div>
            ` : `<div class="rounded-xl bg-[#FEF7E4] border border-[#F5E3B0] p-3 text-[12px] text-[#7A5510]">No approved truck fits this group yet. Ask a transport provider to list a larger vehicle.</div>`}
          </div>
        </div>
      </section>`;
    }).join('')
      : `<div class="card">${emptyState({
          icon: 'route', title: 'No shared plans for your harvests yet',
          text: 'Publish a harvest in a district where other farmers grow the same crop, and a shared plan will appear here.',
          actionHtml: '<a class="btn btn-primary btn-sm" href="/farmer/harvests">Manage harvests</a>',
        })}</div>`}
  </div>`;
}

export function mount({ root, user, refresh }) {
  root.addEventListener('click', async (event) => {
    const accept = event.target.closest('[data-accept]');
    const decline = event.target.closest('[data-decline]');
    const undo = event.target.closest('[data-undo]');
    const book = event.target.closest('[data-book]');
    try {
      if (accept) {
        await logistics.respondToPlan(user.id, accept.dataset.accept, 'accepted');
        showToast('You joined the shared plan. Neighbouring farmers were notified.');
        refresh();
      } else if (decline) {
        await logistics.respondToPlan(user.id, decline.dataset.decline, 'declined');
        showToast('Plan declined. You can change your mind later.', 'info');
        refresh();
      } else if (undo) {
        await logistics.respondToPlan(user.id, undo.dataset.undo, 'declined');
        refresh();
      } else if (book) {
        const ok = await confirmDialog({
          title: 'Book your share?',
          message: 'Only your own share is booked. The other farmers must book theirs separately.',
          confirmText: 'Book my share',
        });
        if (!ok) return;
        await logistics.bookMyShare(user.id, book.dataset.book);
        showToast('Your share is booked. Track it under My bookings.');
        refresh();
      }
    } catch (error) { toastError(error); }
  });
}
