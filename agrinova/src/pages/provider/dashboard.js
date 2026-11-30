// Shared dashboard for storage and transport providers (route.kind decides which).
import { pageHeader, statCard, sectionCard, statusBadge, banner, emptyState, progressBar, metaRow, avatar } from '../../components/ui.js';
import { chartBox, doughnutChart, barChart, STATUS_COLOURS } from '../../components/charts.js';
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { formatPKR, formatKg, formatDate } from '../../utils/format.js';
import { PHOTOS, KIND_LABELS } from '../../config/constants.js';
import { getUser } from '../../services/userService.js';
import * as providerService from '../../services/providerService.js';
import * as bookingService from '../../services/bookingService.js';
import { listNotifications, listActivities } from '../../services/notificationService.js';
import { promptDialog, confirmDialog } from '../../components/modal.js';
import { showToast, toastError } from '../../components/toast.js';

let view = {};

export async function render({ user, route }) {
  const kind = route.kind;
  const [profile, services, bookings, notifications, activities] = await Promise.all([
    getUser(user.id),
    providerService.listServices({ providerId: user.id }),
    bookingService.listForProvider(user.id),
    listNotifications(user.id, { limit: 4 }),
    listActivities({ userId: user.id, limit: 4 }),
  ]);
  const stats = providerService.providerStats(user.id);
  const live = services.filter((s) => s.listingStatus === 'approved' && s.availability === 'available');
  const pending = bookings.filter((b) => b.status === 'pending');
  const approved = profile.registrationStatus === 'approved';
  const base = `/${kind}`;
  const colour = '#218C45';

  view = {
    statuses: Object.keys(bookings.reduce((a, b) => ({ ...a, [b.status]: 1 }), {})),
    counts: ['pending', 'accepted', 'completed', 'rejected'].map((s) => bookings.filter((b) => b.status === s).length),
    months: services.slice(0, 5).map((s) => s.title.split(' ')[0]),
    capacity: services.slice(0, 5).map((s) => Math.round(((s.capacityKg - (s.availableCapacityKg ?? s.capacityKg)) / s.capacityKg) * 100)),
  };

  return `
  ${pageHeader({
    eyebrow: `${KIND_LABELS[kind]} provider`,
    title: profile.businessName || profile.fullName,
    subtitle: kind === 'storage'
      ? 'Fill your godowns and cold stores, keep capacity current and answer farmers quickly.'
      : 'Keep your fleet moving with farm loads across your service areas.',
    photo: kind === 'storage' ? PHOTOS.page.coldStore : PHOTOS.page.fleet,
    actionsHtml: `<a class="btn btn-gold" href="${base}/services">${icon('plus')} Add ${kind === 'storage' ? 'storage' : 'vehicle'}</a>
      <a class="btn btn-light" href="${base}/bookings">${icon('inbox')} Requests${pending.length ? ` (${pending.length})` : ''}</a>`,
    stats: [
      { label: 'Live listings', value: stats.live },
      { label: 'New requests', value: pending.length },
      { label: kind === 'storage' ? 'Free capacity' : 'Fleet capacity', value: kind === 'storage' ? `${Math.round(stats.capacity / 1000)}t` : `${Math.round(stats.capacity / 1000)}t` },
      { label: 'Booking value', value: stats.earnings >= 100000 ? `${(stats.earnings / 100000).toFixed(1)} lakh` : Math.round(stats.earnings) },
    ],
  })}

  <div class="mt-5">
    ${banner({
      tone: approved ? 'green' : profile.registrationStatus === 'rejected' ? 'red' : 'amber',
      iconName: approved ? 'badge-check' : 'clock',
      title: approved ? 'Registration approved — you are live on AgriNova' : `Registration ${profile.registrationStatus}`,
      text: approved
        ? `Each new or edited listing still needs its own approval (level 2) before farmers can book it. ${services.filter((s) => s.listingStatus === 'pending').length} listing(s) waiting.`
        : profile.registrationStatus === 'rejected'
          ? `Your registration was rejected. ${profile.registrationNote || 'Contact support for details.'}`
          : 'An administrator is reviewing your business. You can prepare services once approved.',
      actionHtml: approved ? '' : '<a class="btn btn-outline btn-sm" href="/settings">Contact support</a>',
    })}
  </div>

  <div class="grid gap-4 mt-5 sm:grid-cols-2 xl:grid-cols-4">
    ${statCard({ label: 'Total listings', value: stats.services, icon: kind === 'storage' ? 'warehouse' : 'truck', hint: `${services.filter((s) => s.listingStatus === 'pending').length} awaiting approval`, href: `${base}/services` })}
    ${statCard({ label: 'New requests', value: pending.length, icon: 'inbox', tone: 'gold', hint: 'Farmers waiting for an answer', href: `${base}/bookings` })}
    ${statCard({ label: 'Accepted', value: stats.acceptedBookings, icon: 'check', tone: 'blue', hint: 'Ready to deliver or store', href: `${base}/bookings` })}
    ${statCard({ label: 'Completed', value: stats.completedBookings, icon: 'award', tone: 'plum', hint: formatPKR(stats.earnings) + ' booking value', href: `${base}/bookings` })}
  </div>

  <div class="grid gap-5 mt-5 xl:grid-cols-[1.5fr_1fr]">
    <div class="space-y-5">
      ${sectionCard({
        title: pending.length ? `New requests (${pending.length})` : 'Booking requests',
        subtitle: 'Accept or reject right from the dashboard',
        actionsHtml: `<a class="btn btn-outline btn-sm" href="${base}/bookings">All bookings</a>`,
        padded: false,
        bodyHtml: bookings.length
          ? `<div class="divide-y divide-[#F0F2EC]">${bookings.slice(0, 5).map((b) => `
              <div class="px-4 py-3 flex flex-wrap items-center gap-3">
                ${avatar(b.farmerName)}
                <div class="min-w-0 flex-1">
                  <div class="text-[13px] font-extrabold text-forest">${esc(b.farmerName)} <span class="text-[11px] font-medium text-stone-400">· ${esc(b.farmerLocation || b.crop)}</span></div>
                  <div class="text-[12px] text-stone-500">${esc(b.crop)} · ${esc(formatKg(b.quantityKg))} · ${esc(formatDate(b.date))} · ${esc(formatPKR(b.estimatedCost))}</div>
                  ${b.providerNote ? `<div class="text-[11px] text-brand-700 mt-0.5">Your note: ${esc(b.providerNote)}</div>` : ''}
                </div>
                <div class="flex items-center gap-2 shrink-0">
                  ${statusBadge(b.status)}
                  ${b.status === 'pending' ? `
                    <button class="btn btn-sm btn-primary" data-accept="${esc(b.id)}">Accept</button>
                    <button class="btn btn-sm btn-danger" data-reject="${esc(b.id)}">Reject</button>` : ''}
                  ${b.status === 'accepted' ? `<button class="btn btn-sm btn-outline" data-complete="${esc(b.id)}">Complete</button>` : ''}
                </div>
              </div>`).join('')}</div>`
          : emptyState({ icon: 'inbox', title: 'No requests yet', text: 'Farmers will appear here when they book your services.' }),
      })}

      ${sectionCard({
        title: 'My listings',
        actionsHtml: `<a class="btn btn-outline btn-sm" href="${base}/services">Manage</a>`,
        padded: false,
        bodyHtml: services.length
          ? `<div class="divide-y divide-[#F0F2EC]">${services.slice(0, 5).map((s) => `
              <div class="px-4 py-3 flex items-center gap-3">
                <span class="stat-ico">${icon(kind === 'storage' ? 'warehouse' : 'truck')}</span>
                <div class="min-w-0 flex-1">
                  <div class="text-[13px] font-extrabold text-forest truncate">${esc(s.title)}</div>
                  <div class="text-[12px] text-stone-500">${esc(s.district)} · ${kind === 'storage' ? `${esc(formatKg(s.availableCapacityKg))} free of ${esc(formatKg(s.capacityKg))}` : `${esc(formatKg(s.capacityKg))} · ${esc(formatPKR(s.baseFee))} + ${esc(formatPKR(s.pricePerKm))}/km`}</div>
                </div>
                ${statusBadge(s.listingStatus)}
              </div>`).join('')}</div>`
          : emptyState({ icon: kind === 'storage' ? 'warehouse' : 'truck', title: 'No listings yet', text: `Add your first ${kind === 'storage' ? 'storage facility' : 'vehicle'} to start receiving requests.`, actionHtml: approved ? `<a class="btn btn-primary btn-sm" href="${base}/services">Add listing</a>` : '' }),
      })}

      <div class="grid gap-5 sm:grid-cols-2">
        ${sectionCard({ title: 'Requests by status', bodyHtml: chartBox('prov-status-chart', { height: 'h-52', empty: !bookings.length, emptyText: 'No bookings yet.', label: 'Requests by status' }) })}
        ${sectionCard({ title: 'Capacity in use', subtitle: 'Top listings', bodyHtml: services.length ? `
          <div class="space-y-3">${services.slice(0, 4).map((s) => `
            <div>
              <div class="flex justify-between text-[12px] mb-1"><span class="font-semibold text-forest truncate pr-2">${esc(s.title)}</span><span class="text-stone-500">${Math.round(((s.capacityKg - (s.availableCapacityKg ?? s.capacityKg)) / s.capacityKg) * 100)}%</span></div>
              ${progressBar(s.capacityKg - (s.availableCapacityKg ?? s.capacityKg), s.capacityKg, 'gold')}
            </div>`).join('')}</div>` : emptyState({ icon: 'layers', title: 'Nothing to show' }) })}
      </div>
    </div>

    <aside class="space-y-5">
      ${sectionCard({
        title: 'Business profile',
        actionsHtml: `<a class="btn btn-outline btn-sm" href="${base}/profile">Edit</a>`,
        bodyHtml: `
          <div class="flex items-center gap-3 mb-3">
            ${avatar(profile.businessName || profile.fullName, 'avatar-lg')}
            <div class="min-w-0">
              <div class="text-[14px] font-extrabold text-forest truncate">${esc(profile.businessName || profile.fullName)}</div>
              <div class="text-[12px] text-stone-500">${esc(profile.fullName)}</div>
              <div class="mt-1">${statusBadge(profile.registrationStatus, profile.registrationStatus === 'approved' ? 'Verified provider' : profile.registrationStatus)}</div>
            </div>
          </div>
          ${metaRow('Location', esc(`${profile.address ? profile.address + ', ' : ''}${profile.district}`))}
          ${metaRow('Phone', esc(profile.phone))}
          ${metaRow('Services', String(services.length))}
          ${metaRow('Member since', esc(formatDate(profile.createdAt)))}
          ${metaRow('Total booking value', esc(formatPKR(stats.earnings)))}`,
      })}
      ${sectionCard({ title: 'Notifications', actionsHtml: '<a class="btn btn-ghost btn-sm" href="/notifications">All</a>', bodyHtml: notifications.length ? notifications.map((n) => `
        <div class="flex gap-2.5 py-2 border-b border-[#F0F2EC] last:border-0">
          ${n.read ? '' : '<span class="unread-dot"></span>'}
          <div class="min-w-0"><div class="text-[12px] font-bold text-forest">${esc(n.title)}</div>
          <div class="text-[11px] text-stone-500 leading-snug">${esc(n.message)}</div>
          <div class="text-[10px] text-stone-400 mt-0.5">${esc(n.when)}</div></div>
        </div>`).join('') : emptyState({ icon: 'bell', title: 'No notifications' }) })}
      ${sectionCard({ title: 'Recent activity', bodyHtml: activities.length ? activities.map((a) => `
        <div class="flex gap-2.5 py-2 border-b border-[#F0F2EC] last:border-0">
          <span class="feed-ico">${icon('activity', 'w-4 h-4')}</span>
          <div class="min-w-0"><div class="text-[12px] font-bold text-forest">${esc(a.title)}</div>
          <div class="text-[11px] text-stone-500 leading-snug">${esc(a.message)}</div></div>
        </div>`).join('') : emptyState({ icon: 'activity', title: 'No activity yet' }) })}
    </aside>
  </div>`;
}

export function mount({ root, user, refresh }) {
  if (view.statuses?.length) {
    const labels = ['pending', 'accepted', 'completed', 'rejected'];
    doughnutChart('prov-status-chart', labels, view.counts, labels.map((l) => STATUS_COLOURS[l] ?? '#DDE7DA'));
  }

  root.addEventListener('click', async (event) => {
    const accept = event.target.closest('[data-accept]');
    const reject = event.target.closest('[data-reject]');
    const complete = event.target.closest('[data-complete]');
    if (!accept && !reject && !complete) return;
    try {
      if (accept) {
        const note = await promptDialog({ title: 'Accept request', label: 'Note to the farmer (optional)', placeholder: 'Pickup time, payment terms…', confirmText: 'Accept request' });
        if (note === null) return;
        await bookingService.respondToBooking(accept.dataset.accept, user.id, 'accepted', note);
        showToast('Request accepted. The farmer was notified.');
      } else if (reject) {
        const note = await promptDialog({ title: 'Reject request', label: 'Reason (required)', placeholder: 'Why can you not take this booking?', confirmText: 'Reject request', danger: true, required: true });
        if (note === null) return;
        await bookingService.respondToBooking(reject.dataset.reject, user.id, 'rejected', note);
        showToast('Request rejected.', 'info');
      } else {
        const ok = await confirmDialog({ title: 'Mark booking completed?', message: 'The farmer is notified and any reserved capacity is released.', confirmText: 'Mark completed' });
        if (!ok) return;
        await bookingService.completeBooking(complete.dataset.complete, user.id);
        showToast('Booking completed.');
      }
      refresh();
    } catch (error) {
      toastError(error);
    }
  });
}
