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
import { t } from '../../services/language.js';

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
  const stats = await providerService.providerStats();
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
    eyebrow: `${t(KIND_LABELS[kind])} ${t('provider')}`,
    title: profile.businessName || profile.fullName,
    subtitle: kind === 'storage'
      ? t('Fill your godowns and cold stores, keep capacity current and answer farmers quickly.')
      : t('Keep your fleet moving with farm loads across your service areas.'),
    photo: kind === 'storage' ? PHOTOS.page.coldStore : PHOTOS.page.fleet,
    actionsHtml: `<a class="btn btn-gold" href="${base}/services">${icon('plus')} ${esc(t('Add'))} ${esc(kind === 'storage' ? t('storage') : t('vehicle'))}</a>
      <a class="btn btn-light" href="${base}/bookings">${icon('inbox')} ${esc(t('Requests'))}${pending.length ? ` (${pending.length})` : ''}</a>`,
    stats: [
      { label: t('Live listings'), value: stats.live },
      { label: t('New requests'), value: pending.length },
      { label: kind === 'storage' ? t('Free capacity') : t('Fleet capacity'), value: kind === 'storage' ? `${Math.round(stats.capacity / 1000)}t` : `${Math.round(stats.capacity / 1000)}t` },
      { label: t('Booking value'), value: stats.earnings >= 100000 ? `${(stats.earnings / 100000).toFixed(1)} ${t('lakh')}` : Math.round(stats.earnings) },
    ],
  })}

  <div class="mt-5">
    ${banner({
      tone: approved ? 'green' : profile.registrationStatus === 'rejected' ? 'red' : 'amber',
      iconName: approved ? 'badge-check' : 'clock',
      title: approved ? t('Registration approved — you are live on AgriNova') : t('Registration {status}', { status: t(profile.registrationStatus) }),
      text: approved
        ? t('Each new or edited listing still needs its own approval (level 2) before farmers can book it. {n} listing(s) waiting.', { n: services.filter((s) => s.listingStatus === 'pending').length })
        : profile.registrationStatus === 'rejected'
          ? t('Your registration was rejected. {note}', { note: profile.registrationNote || t('Contact support for details.') })
          : t('An administrator is reviewing your business. You can prepare services once approved.'),
      actionHtml: approved ? '' : `<a class="btn btn-outline btn-sm" href="/settings">${esc(t('Contact support'))}</a>`,
    })}
  </div>

  <div class="grid gap-4 mt-5 sm:grid-cols-2 xl:grid-cols-4">
    ${statCard({ label: t('Total listings'), value: stats.services, icon: kind === 'storage' ? 'warehouse' : 'truck', hint: t('{n} awaiting approval', { n: services.filter((s) => s.listingStatus === 'pending').length }), href: `${base}/services` })}
    ${statCard({ label: t('New requests'), value: pending.length, icon: 'inbox', tone: 'gold', hint: t('Farmers waiting for an answer'), href: `${base}/bookings` })}
    ${statCard({ label: t('Accepted'), value: stats.acceptedBookings, icon: 'check', tone: 'blue', hint: t('Ready to deliver or store'), href: `${base}/bookings` })}
    ${statCard({ label: t('Completed'), value: stats.completedBookings, icon: 'award', tone: 'plum', hint: t('{amount} booking value', { amount: formatPKR(stats.earnings) }), href: `${base}/bookings` })}
  </div>

  <div class="grid gap-5 mt-5 xl:grid-cols-[1.5fr_1fr]">
    <div class="space-y-5">
      ${sectionCard({
        title: pending.length ? t('New requests ({n})', { n: pending.length }) : t('Booking requests'),
        subtitle: t('Accept or reject right from the dashboard'),
        actionsHtml: `<a class="btn btn-outline btn-sm" href="${base}/bookings">${esc(t('All bookings'))}</a>`,
        padded: false,
        bodyHtml: bookings.length
          ? `<div class="divide-y divide-[#F0F2EC]">${bookings.slice(0, 5).map((b) => `
              <div class="px-4 py-3 flex flex-wrap items-center gap-3">
                ${avatar(b.farmerName)}
                <div class="min-w-0 flex-1">
                  <div class="text-[13px] font-extrabold text-forest">${esc(b.farmerName)} <span class="text-[11px] font-medium text-stone-400">· ${esc(b.farmerLocation || b.crop)}</span></div>
                  <div class="text-[12px] text-stone-500">${esc(b.crop)} · ${esc(formatKg(b.quantityKg))} · ${esc(formatDate(b.date))} · ${esc(formatPKR(b.estimatedCost))}</div>
                  ${b.providerNote ? `<div class="text-[11px] text-brand-700 mt-0.5">${esc(t('Your note'))}: ${esc(b.providerNote)}</div>` : ''}
                </div>
                <div class="flex items-center gap-2 shrink-0">
                  ${statusBadge(b.status, t(b.status))}
                  ${b.status === 'pending' ? `
                    <button class="btn btn-sm btn-primary" data-accept="${esc(b.id)}">${esc(t('Accept'))}</button>
                    <button class="btn btn-sm btn-danger" data-reject="${esc(b.id)}">${esc(t('Reject'))}</button>` : ''}
                  ${b.status === 'accepted' ? `<button class="btn btn-sm btn-outline" data-complete="${esc(b.id)}">${esc(t('Complete'))}</button>` : ''}
                </div>
              </div>`).join('')}</div>`
          : emptyState({ icon: 'inbox', title: t('No requests yet'), text: t('Farmers will appear here when they book your services.') }),
      })}

      ${sectionCard({
        title: t('My listings'),
        actionsHtml: `<a class="btn btn-outline btn-sm" href="${base}/services">${esc(t('Manage'))}</a>`,
        padded: false,
        bodyHtml: services.length
          ? `<div class="divide-y divide-[#F0F2EC]">${services.slice(0, 5).map((s) => `
              <div class="px-4 py-3 flex items-center gap-3">
                <span class="stat-ico">${icon(kind === 'storage' ? 'warehouse' : 'truck')}</span>
                <div class="min-w-0 flex-1">
                  <div class="text-[13px] font-extrabold text-forest truncate">${esc(s.title)}</div>
                  <div class="text-[12px] text-stone-500">${esc(s.district)} · ${kind === 'storage' ? `${esc(formatKg(s.availableCapacityKg))} ${esc(t('free of'))} ${esc(formatKg(s.capacityKg))}` : `${esc(formatKg(s.capacityKg))} · ${esc(formatPKR(s.baseFee))} + ${esc(formatPKR(s.pricePerKm))}/km`}</div>
                </div>
                ${statusBadge(s.listingStatus, t(s.listingStatus))}
              </div>`).join('')}</div>`
          : emptyState({ icon: kind === 'storage' ? 'warehouse' : 'truck', title: t('No listings yet'), text: t('Add your first {thing} to start receiving requests.', { thing: kind === 'storage' ? t('storage facility') : t('vehicle') }), actionHtml: approved ? `<a class="btn btn-primary btn-sm" href="${base}/services">${esc(t('Add listing'))}</a>` : '' }),
      })}

      <div class="grid gap-5 sm:grid-cols-2">
        ${sectionCard({ title: t('Requests by status'), bodyHtml: chartBox('prov-status-chart', { height: 'h-52', empty: !bookings.length, emptyText: t('No bookings yet.'), label: t('Requests by status') }) })}
        ${sectionCard({ title: t('Capacity in use'), subtitle: t('Top listings'), bodyHtml: services.length ? `
          <div class="space-y-3">${services.slice(0, 4).map((s) => `
            <div>
              <div class="flex justify-between text-[12px] mb-1"><span class="font-semibold text-forest truncate pr-2">${esc(s.title)}</span><span class="text-stone-500">${Math.round(((s.capacityKg - (s.availableCapacityKg ?? s.capacityKg)) / s.capacityKg) * 100)}%</span></div>
              ${progressBar(s.capacityKg - (s.availableCapacityKg ?? s.capacityKg), s.capacityKg, 'gold')}
            </div>`).join('')}          </div>` : emptyState({ icon: 'layers', title: t('Nothing to show') }) })}
      </div>
    </div>

    <aside class="space-y-5">
      ${sectionCard({
        title: t('Business profile'),
        actionsHtml: `<a class="btn btn-outline btn-sm" href="${base}/profile">${esc(t('Edit'))}</a>`,
        bodyHtml: `
          <div class="flex items-center gap-3 mb-3">
            ${avatar(profile.businessName || profile.fullName, 'avatar-lg')}
            <div class="min-w-0">
              <div class="text-[14px] font-extrabold text-forest truncate">${esc(profile.businessName || profile.fullName)}</div>
              <div class="text-[12px] text-stone-500">${esc(profile.fullName)}</div>
              <div class="mt-1">${statusBadge(profile.registrationStatus, profile.registrationStatus === 'approved' ? t('Verified provider') : t(profile.registrationStatus))}</div>
            </div>
          </div>
          ${metaRow(t('Location'), esc(`${profile.address ? profile.address + ', ' : ''}${profile.district}`))}
          ${metaRow(t('Phone'), esc(profile.phone))}
          ${metaRow(t('Services'), String(services.length))}
          ${metaRow(t('Member since'), esc(formatDate(profile.createdAt)))}
          ${metaRow(t('Total booking value'), esc(formatPKR(stats.earnings)))}`,
      })}
      ${sectionCard({ title: t('Notifications'), actionsHtml: `<a class="btn btn-ghost btn-sm" href="/notifications">${esc(t('All'))}</a>`, bodyHtml: notifications.length ? notifications.map((n) => `
        <div class="flex gap-2.5 py-2 border-b border-[#F0F2EC] last:border-0">
          ${n.read ? '' : '<span class="unread-dot"></span>'}
          <div class="min-w-0"><div class="text-[12px] font-bold text-forest">${esc(n.title)}</div>
          <div class="text-[11px] text-stone-500 leading-snug">${esc(n.message)}</div>
          <div class="text-[10px] text-stone-400 mt-0.5">${esc(n.when)}</div></div>
        </div>`).join('') : emptyState({ icon: 'bell', title: t('No notifications') }) })}
      ${sectionCard({ title: t('Recent activity'), bodyHtml: activities.length ? activities.map((a) => `
        <div class="flex gap-2.5 py-2 border-b border-[#F0F2EC] last:border-0">
          <span class="feed-ico">${icon('activity', 'w-4 h-4')}</span>
          <div class="min-w-0"><div class="text-[12px] font-bold text-forest">${esc(a.title)}</div>
          <div class="text-[11px] text-stone-500 leading-snug">${esc(a.message)}</div></div>
        </div>`).join('') : emptyState({ icon: 'activity', title: t('No activity yet') }) })}
    </aside>
  </div>`;
}

export function mount({ root, user, refresh }) {
  if (view.statuses?.length) {
    const labels = ['pending', 'accepted', 'completed', 'rejected'];
    doughnutChart('prov-status-chart', labels.map((l) => t(l)), view.counts, labels.map((l) => STATUS_COLOURS[l] ?? '#DDE7DA'));
  }

  root.addEventListener('click', async (event) => {
    const accept = event.target.closest('[data-accept]');
    const reject = event.target.closest('[data-reject]');
    const complete = event.target.closest('[data-complete]');
    if (!accept && !reject && !complete) return;
    try {
      if (accept) {
        const note = await promptDialog({ title: t('Accept request'), label: t('Note to the farmer (optional)'), placeholder: t('Pickup time, payment terms…'), confirmText: t('Accept request') });
        if (note === null) return;
        await bookingService.respondToBooking(accept.dataset.accept, user.id, 'accepted', note);
        showToast(t('Request accepted. The farmer was notified.'));
      } else if (reject) {
        const note = await promptDialog({ title: t('Reject request'), label: t('Reason (required)'), placeholder: t('Why can you not take this booking?'), confirmText: t('Reject request'), danger: true, required: true });
        if (note === null) return;
        await bookingService.respondToBooking(reject.dataset.reject, user.id, 'rejected', note);
        showToast(t('Request rejected.'), 'info');
      } else {
        const ok = await confirmDialog({ title: t('Mark booking completed?'), message: t('The farmer is notified and any reserved capacity is released.'), confirmText: t('Mark completed') });
        if (!ok) return;
        await bookingService.completeBooking(complete.dataset.complete, user.id);
        showToast(t('Booking completed.'));
      }
      refresh();
    } catch (error) {
      toastError(error);
    }
  });
}
