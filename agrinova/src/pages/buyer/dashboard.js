// Buyer dashboard: sourcing overview, live marketplace picks and inquiry tracking.
import { pageHeader, statCard, sectionCard, statusBadge, emptyState, avatar } from '../../components/ui.js';
import { chartBox, barChart, doughnutChart, STATUS_COLOURS } from '../../components/charts.js';
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { formatPKR, formatKg, formatDate } from '../../utils/format.js';
import { PHOTOS, cropImage } from '../../config/constants.js';
import { getUser } from '../../services/userService.js';
import { listInquiriesForBuyer, searchListings, marketplaceStats } from '../../services/marketplaceService.js';
import { listNotifications, listActivities } from '../../services/notificationService.js';
import { activityMessage } from '../../utils/activityText.js';
import { t } from '../../services/language.js';

let view = {};

export async function render({ user }) {
  const [profile, inquiries, listings, notifications, activities] = await Promise.all([
    getUser(user.id),
    listInquiriesForBuyer(user.id),
    searchListings({ sort: 'newest' }),
    listNotifications({ limit: 5 }),
    listActivities({ limit: 5 }),
  ]);
  const stats = await marketplaceStats();
  const pending = inquiries.filter((q) => q.status === 'pending');
  const accepted = inquiries.filter((q) => q.status === 'accepted');
  const crops = {};
  inquiries.forEach((q) => { crops[q.crop] = (crops[q.crop] ?? 0) + 1; });
  view = {
    crops: Object.keys(crops),
    counts: Object.values(crops),
    statusLabels: ['pending', 'accepted', 'declined', 'withdrawn'],
    statusCounts: ['pending', 'accepted', 'declined', 'withdrawn'].map((s) => inquiries.filter((q) => q.status === s).length),
  };

  return `
  ${pageHeader({
    eyebrow: t('Buyer dashboard'),
    title: t('Welcome back, {name}', { name: profile.fullName.split(' ')[0] }),
    subtitle: esc(`${profile.businessName ? profile.businessName + ' · ' : ''}${t('Source graded produce directly from verified Pakistani farms — no middlemen, no surprises.')}`),
    photo: PHOTOS.page.buyerOffice,
    actionsHtml: `<a class="btn btn-gold" href="/marketplace">${icon('search')} ${esc(t('Browse marketplace'))}</a>
      <a class="btn btn-light" href="/buyer/inquiries">${icon('inbox')} ${esc(t('My inquiries'))}</a>`,
    stats: [
      { label: t('Live listings'), value: stats.listings },
      { label: t('Tonnes available'), value: Math.round(stats.totalKg / 1000) },
      { label: t('Your inquiries'), value: inquiries.length },
      { label: t('Accepted deals'), value: accepted.length },
    ],
  })}

  <div class="grid gap-4 mt-5 sm:grid-cols-2 xl:grid-cols-4">
    ${statCard({ label: t('Open inquiries'), value: pending.length, icon: 'inbox', tone: 'gold', hint: t('Waiting for farmers to reply'), href: '/buyer/inquiries' })}
    ${statCard({ label: t('Accepted'), value: accepted.length, icon: 'check', hint: t('Farmer contact details unlocked'), href: '/buyer/inquiries' })}
    ${statCard({ label: t('Marketplace listings'), value: stats.listings, icon: 'basket', tone: 'blue', hint: t('{n} districts covered', { n: stats.districts }), href: '/marketplace' })}
    ${statCard({ label: t('Average price'), value: `PKR ${Math.round(stats.avgPrice)}`, icon: 'rupee', tone: 'plum', hint: t('Per kg across live listings'), href: '/marketplace' })}
  </div>

  <div class="grid gap-5 mt-5 xl:grid-cols-[1.55fr_1fr]">
    <div class="space-y-5">
      ${sectionCard({
        title: t('Fresh on the marketplace'),
        subtitle: t('The newest harvests published by farmers'),
        actionsHtml: `<a class="btn btn-outline btn-sm" href="/marketplace">${esc(t('See all listings'))}</a>`,
        bodyHtml: `<div class="market-grid" style="grid-template-columns:repeat(auto-fill,minmax(200px,1fr))">
          ${listings.slice(0, 4).map((l) => `
            <a class="market-card no-underline" href="/marketplace/${esc(l.id)}">
              <div class="market-media"><img src="${cropImage(l.crop)}" alt="${esc(t(l.crop))}" loading="lazy" />
                <span class="chip">${esc(t(l.crop))}</span><span class="price" dir="ltr">${esc(formatPKR(Math.round(l.pricePerKg)))}/kg</span></div>
              <div class="market-body">
                <div class="market-name">${esc(l.farmerName)}</div>
                <div class="market-meta"><span>${icon('mapPin', 'w-3 h-3')} ${esc(t(l.district))}</span><span>${icon('package', 'w-3 h-3')} ${esc(formatKg(l.quantityKg))}</span></div>
              </div>
            </a>`).join('')}
        </div>`,
      })}

      ${sectionCard({
        title: t('Your purchase inquiries'),
        subtitle: t('Offers you sent to farmers'),
        actionsHtml: `<a class="btn btn-outline btn-sm" href="/buyer/inquiries">${esc(t('Manage'))}</a>`,
        padded: false,
        bodyHtml: inquiries.length ? `<div class="divide-y divide-[#F0F2EC]">${inquiries.slice(0, 5).map((q) => `
          <div class="flex items-center gap-3 px-4 py-3">
            <img src="${cropImage(q.crop)}" alt="${esc(q.crop)}" class="w-12 h-12 rounded-xl object-cover" loading="lazy" />
            <div class="min-w-0 flex-1">
              <div class="text-[13px] font-extrabold text-forest">${esc(t(q.crop))} <span class="text-[11px] font-medium text-stone-400">· ${esc(q.farmerName)}</span></div>
              <div class="text-[12px] text-stone-500"><span dir="ltr">${esc(q.quantity)} ${esc(t(q.harvest?.unit ?? ''))}</span> · <span dir="ltr">${esc(formatPKR(q.offeredPrice))} · ${esc(formatDate(q.createdAt))}</span></div>
            </div>
            <div class="text-end">${statusBadge(q.status, t(q.status))}${q.status === 'accepted' && q.harvest ? `<div class="text-[11px] text-brand-700 mt-1">${esc(t('{name} accepted', { name: q.farmerName }))}</div>` : ''}</div>
          </div>`).join('')}</div>`
          : emptyState({ icon: 'inbox', title: t('No inquiries yet'), text: t('Browse the marketplace and send your first offer to a farmer.'), actionHtml: `<a class="btn btn-primary btn-sm" href="/marketplace">${esc(t('Browse marketplace'))}</a>` }),
      })}

      <div class="grid gap-5 sm:grid-cols-2">
        ${sectionCard({ title: t('Inquiries by crop'), bodyHtml: chartBox('buyer-crop-chart', { height: 'h-52', empty: !view.crops.length, emptyText: t('No inquiries yet.'), label: t('Inquiries by crop') }) })}
        ${sectionCard({ title: t('Inquiry status'), bodyHtml: chartBox('buyer-status-chart', { height: 'h-52', empty: !view.statusLabels.length, emptyText: t('No inquiries yet.'), label: t('Inquiry status') }) })}
      </div>
    </div>

    <aside class="space-y-5">
      ${sectionCard({
        title: t('Buyer profile'),
        actionsHtml: `<a class="btn btn-outline btn-sm" href="/buyer/profile">${esc(t('Edit'))}</a>`,
        bodyHtml: `
          <div class="flex items-center gap-3 mb-3">
            ${avatar(profile.fullName, 'avatar-lg')}
            <div class="min-w-0">
              <div class="text-[14px] font-extrabold text-forest truncate">${esc(profile.businessName || profile.fullName)}</div>
              <div class="text-[12px] text-stone-500">${esc(profile.fullName)}</div>
              <div class="mt-1">${statusBadge('approved', t('Verified buyer'))}</div>
            </div>
          </div>
          <div class="text-[12px] text-stone-600 leading-relaxed">${esc(profile.description || t('Add a short description of what you buy so farmers recognise your business.'))}</div>
          <div class="mt-3 text-[12px] text-stone-500 flex items-center gap-1.5">${icon('mapPin', 'w-3.5 h-3.5')} ${esc(profile.address || (profile.district ? t(profile.district) : ''))}</div>
          <a class="btn btn-primary w-full mt-3" href="/marketplace">${icon('basket')} ${esc(t('Find produce'))}</a>`,
      })}

      ${sectionCard({
        title: t('Crops you source'),
        bodyHtml: view.crops.length ? `<div class="space-y-2">${view.crops.map((c) => `
          <a class="flex items-center gap-2.5 no-underline" href="/marketplace?crop=${encodeURIComponent(c)}">
            <img src="${cropImage(c)}" alt="${esc(c)}" class="w-9 h-9 rounded-lg object-cover" loading="lazy" decoding="async" />
            <span class="text-[13px] font-semibold text-forest">${esc(t(c))}</span>
            <span class="ms-auto text-[11px] text-stone-400">${esc(t('{n} inquiries', { n: view.counts[view.crops.indexOf(c)] }))}</span>
          </a>`).join('')}</div>` : `<p class="text-[12px] text-stone-500">${esc(t('Your sourced crops will appear here.'))}</p>`,
      })}

      ${sectionCard({ title: t('Notifications'), actionsHtml: `<a class="btn btn-ghost btn-sm" href="/notifications">${esc(t('All'))}</a>`, bodyHtml: notifications.length ? notifications.map((n) => `
        <div class="flex gap-2.5 py-2 border-b border-[#F0F2EC] last:border-0">
          ${n.read ? '' : '<span class="unread-dot"></span>'}
          <div class="min-w-0"><div class="text-[12px] font-bold text-forest">${esc(t(n.title))}</div>
          <div class="text-[11px] text-stone-500 leading-snug">${esc(activityMessage(n.message))}</div>
          <div class="text-[10px] text-stone-400 mt-0.5">${esc(n.when)}</div></div>
        </div>`).join('') : emptyState({ icon: 'bell', title: t('No notifications') }) })}
      ${sectionCard({ title: t('Marketplace activity'), bodyHtml: activities.length ? activities.map((a) => `
        <div class="flex gap-2.5 py-2 border-b border-[#F0F2EC] last:border-0">
          <span class="feed-ico">${icon('activity', 'w-4 h-4')}</span>
          <div class="min-w-0"><div class="text-[12px] font-bold text-forest">${esc(t(a.title))}</div>
          <div class="text-[11px] text-stone-500 leading-snug">${esc(activityMessage(a.message))}</div></div>
        </div>`).join('') : emptyState({ icon: 'activity', title: t('No activity yet') }) })}
    </aside>
  </div>`;
}

export function mount() {
  if (view.crops?.length) barChart('buyer-crop-chart', view.crops.map((c) => t(c)), view.counts, { label: t('Inquiries'), colour: '#65B741' });
  if (view.statusLabels?.length) doughnutChart('buyer-status-chart', view.statusLabels.map((s) => t(s)), view.statusCounts, view.statusLabels.map((s) => STATUS_COLOURS[s] ?? '#DDE7DA'));
}
