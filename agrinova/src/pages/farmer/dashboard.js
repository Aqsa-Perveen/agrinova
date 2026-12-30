// Farmer dashboard: photographic welcome, farm summary, crop advice, harvest
// statistics, marketplace activity, logistics and recent activity.
import { pageHeader, statCard, sectionCard, statusBadge, emptyState, progressBar, metaRow, avatar } from '../../components/ui.js';
import { chartBox, barChart, doughnutChart, STATUS_COLOURS } from '../../components/charts.js';
import { icon } from '../../utils/icons.js';
import { esc, countBy } from '../../utils/dom.js';
import { formatPKR, formatKg, formatDate } from '../../utils/format.js';
import { PHOTOS, cropImage } from '../../config/constants.js';
import { photoOf } from '../../utils/photos.js';
import { getUser } from '../../services/userService.js';
import { listHarvestsForFarmer, summaryForFarmer } from '../../services/harvestService.js';
import { listForFarmer } from '../../services/bookingService.js';
import { listInquiriesForFarmer } from '../../services/marketplaceService.js';
import { listNotifications, listActivities } from '../../services/notificationService.js';
import { historyForFarmer } from '../../services/recommendationService.js';
import { marketplaceStats } from '../../services/marketplaceService.js';
import { mountBgVideo, unmountBgVideo } from '../../components/bgVideo.js';
import { activityMessage } from '../../utils/activityText.js';
import { t } from '../../services/language.js';

let chartData = { crops: [], cropKg: [], statuses: [], statusCounts: [] };

export async function render({ user }) {
  const [profile, harvests, summary, bookings, inquiries, notifications, activities, recoHistory] = await Promise.all([
    getUser(user.id),
    listHarvestsForFarmer(user.id),
    summaryForFarmer(user.id),
    listForFarmer(user.id),
    listInquiriesForFarmer(user.id),
    listNotifications({ limit: 5 }),
    listActivities({ limit: 5 }),
    historyForFarmer(user.id),
  ]);
  const market = await marketplaceStats();
  const pendingBookings = bookings.filter((b) => b.status === 'pending');
  const acceptedBookings = bookings.filter((b) => b.status === 'accepted');
  const openInquiries = inquiries.filter((q) => q.status === 'pending');
  const latestReco = recoHistory[0];
  const listed = harvests.filter((h) => h.listingStatus === 'published');
  const potential = listed.reduce((s, h) => s + h.quantityKg * (h.pricePerUnit / (h.unit === 'maund' ? 40 : h.unit === 'ton' ? 1000 : 1)), 0);

  const cropTotals = {};
  harvests.forEach((h) => { cropTotals[h.crop] = (cropTotals[h.crop] ?? 0) + h.quantityKg; });
  const statusTotals = countBy(bookings, (b) => b.status);
  chartData = {
    crops: Object.keys(cropTotals),
    cropKg: Object.values(cropTotals).map((kg) => Math.round(kg / 1000)),
    statuses: Object.keys(statusTotals),
    statusCounts: Object.values(statusTotals),
  };

  const quickAction = (href, iconName, label, text) => `
    <a href="${href}" class="card card-hover p-3.5 flex items-start gap-3 no-underline">
      <span class="stat-ico">${icon(iconName)}</span>
      <span><span class="block text-[13px] font-extrabold text-forest">${esc(label)}</span>
      <span class="block text-[11px] text-stone-500 leading-snug mt-0.5">${esc(text)}</span></span>
    </a>`;

  return `
  ${pageHeader({
    eyebrow: t('Farmer dashboard'),
    title: t('Assalam-o-Alaikum, {name}', { name: profile.fullName.split(' ')[0] }),
    subtitle: esc(t('Here is your farm at a glance — {place}. Manage harvests, answer buyers and keep your logistics moving.', { place: `${profile.village ? profile.village + ', ' : ''}${t(profile.district)}, ${t(profile.province)}` })),
    photo: PHOTOS.page.farmerDashboard,
    video: PHOTOS.harvestVideo,
    videoPoster: PHOTOS.harvestPoster,
    actionsHtml: `
      <a class="btn btn-gold" href="/farmer/harvests">${icon('plus')} ${esc(t('Add harvest'))}</a>
      <a class="btn btn-light" href="/farmer/crop-recommendation">${icon('sprout')} ${esc(t('Crop advisor'))}</a>
      <a class="btn btn-light" href="/marketplace">${icon('basket')} ${esc(t('Marketplace'))}</a>`,
    stats: [
      { label: t('Listed harvests'), value: summary.published },
      { label: t('Tonnes on offer'), value: (summary.totalKg / 1000).toFixed(1) },
      { label: t('Open inquiries'), value: openInquiries.length },
      { label: t('Estimated value'), value: potential >= 100000 ? `${(potential / 100000).toFixed(1)} ${t('lakh')}` : Math.round(potential).toLocaleString() },
    ],
  })}

  <div class="grid gap-5 mt-6 xl:grid-cols-[1.55fr_1fr]">
    <div class="space-y-5">
      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        ${statCard({ label: t('Total harvests'), value: summary.total, icon: 'wheat', hint: t('{n} drafts not published', { n: summary.drafts }), href: '/farmer/harvests' })}
        ${statCard({ label: t('Buyer inquiries'), value: inquiries.length, icon: 'inbox', tone: 'gold', hint: t('{n} waiting for your reply', { n: openInquiries.length }), href: '/farmer/inquiries' })}
        ${statCard({ label: t('Active bookings'), value: acceptedBookings.length, icon: 'package', tone: 'blue', hint: t('{n} pending approval', { n: pendingBookings.length }), href: '/farmer/bookings' })}
        ${statCard({ label: t('Live marketplace'), value: market.listings, icon: 'basket', tone: 'plum', hint: t('{n} tonnes listed', { n: Math.round(market.totalKg / 1000) }), href: '/marketplace' })}
      </div>

      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        ${quickAction('/farmer/harvests', 'plus', t('New harvest'), t('Record quantity and publish'))}
        ${quickAction('/farmer/storage', 'warehouse', t('Find storage'), t('Compare godowns and cold stores'))}
        ${quickAction('/farmer/transport', 'truck', t('Find transport'), t('Book a truck for your load'))}
        ${quickAction('/farmer/shared-logistics', 'route', t('Share a truck'), t('Cut trip cost with neighbours'))}
      </div>

      <div class="grid gap-5 lg:grid-cols-2">
        ${sectionCard({
          title: t('Harvest volume by crop'),
          subtitle: t('All harvests in tonnes, including drafts'),
          bodyHtml: chartBox('farmer-crop-chart', { height: 'h-56', empty: !chartData.crops.length, emptyText: t('Add a harvest to see your volumes.'), label: t('Harvest volume by crop') }),
        })}
        ${sectionCard({
          title: t('Bookings by status'),
          subtitle: t('Storage and transport requests'),
          bodyHtml: chartBox('farmer-booking-chart', { height: 'h-56', empty: !chartData.statuses.length, emptyText: t('No bookings yet.'), label: t('Bookings by status') }),
        })}
      </div>

      ${sectionCard({
        title: t('My harvests on the market'),
        subtitle: t('Published stock buyers can see right now'),
        actionsHtml: `<a class="btn btn-outline btn-sm" href="/farmer/harvests">${esc(t('Manage harvests'))}</a>`,
        padded: false,
        bodyHtml: listed.length
          ? `<div class="divide-y divide-[#F0F2EC]">${listed.slice(0, 4).map((h) => `
              <div class="flex items-center gap-3 px-4 py-3">
                <img src="${esc(photoOf(h, cropImage(h.crop)))}" alt="${esc(h.crop)}" class="w-14 h-14 rounded-xl object-cover" loading="lazy" />
                <div class="min-w-0 flex-1">
                  <div class="text-[13px] font-extrabold text-forest">${esc(t(h.crop))} <span class="text-[11px] font-medium text-stone-400">· ${esc(t('Grade'))} ${esc(h.grade ?? 'A')}</span></div>
                  <div class="text-[12px] text-stone-500"><span dir="ltr">${esc(formatKg(h.quantityKg))} · ${esc(formatPKR(h.pricePerUnit))} / ${esc(t(h.unit))}</span> · ${esc(h.village || t(h.district))}</div>
                </div>
                <div class="text-end">
                  ${statusBadge(h.availability, t(h.availability))}
                  <div class="text-[11px] text-stone-400 mt-1">${esc(t('Harvest'))} <span dir="ltr">${esc(formatDate(h.harvestDate))}</span></div>
                </div>
              </div>`).join('')}</div>`
          : emptyState({ icon: 'wheat', title: t('Nothing on the market yet'), text: t('Publish a harvest so buyers can find you.'), actionHtml: `<a class="btn btn-primary btn-sm" href="/farmer/harvests">${esc(t('Add harvest'))}</a>` }),
      })}

      <div class="grid gap-5 lg:grid-cols-2">
        ${sectionCard({
          title: t('Latest buyer inquiries'),
          actionsHtml: `<a class="btn btn-ghost btn-sm" href="/farmer/inquiries">${esc(t('View all'))}</a>`,
          bodyHtml: inquiries.length ? inquiries.slice(0, 3).map((q) => `
            <div class="flex items-start gap-3 py-2.5 border-b border-[#F0F2EC] last:border-0">
              ${avatar(q.buyerName)}
              <div class="min-w-0 flex-1">
                <div class="text-[13px] font-bold text-forest">${esc(q.buyerName)} <span class="font-medium text-stone-400">· ${esc(q.buyerBusiness || t('Buyer'))}</span></div>
                <div class="text-[12px] text-stone-500"><span dir="ltr">${esc(q.quantity)} ${esc(t(q.harvest?.unit ?? ''))}</span> ${esc(t('of {crop}', { crop: t(q.crop) }))} <span dir="ltr">${esc(formatPKR(q.offeredPrice))}</span></div>
              </div>
              ${statusBadge(q.status, t(q.status))}
            </div>`).join('') : emptyState({ icon: 'inbox', title: t('No inquiries yet'), text: t('Buyers will appear here when they bid on your harvests.') }),
        })}
        ${sectionCard({
          title: t('Logistics status'),
          actionsHtml: `<a class="btn btn-ghost btn-sm" href="/farmer/bookings">${esc(t('Bookings'))}</a>`,
          bodyHtml: bookings.length ? bookings.slice(0, 3).map((b) => `
            <div class="flex items-start justify-between gap-3 py-2.5 border-b border-[#F0F2EC] last:border-0">
              <div class="min-w-0">
                <div class="text-[13px] font-bold text-forest flex items-center gap-1.5">${icon(b.kind === 'storage' ? 'warehouse' : 'truck', 'w-3.5 h-3.5 text-brand-600')} ${esc(b.serviceTitle)}</div>
                <div class="text-[12px] text-stone-500">${esc(t(b.crop))} · <span dir="ltr">${esc(formatKg(b.quantityKg))} · ${esc(formatDate(b.date))}</span></div>
              </div>
              <div class="text-end shrink-0">${statusBadge(b.status, t(b.status))}<div class="text-[11px] text-stone-400 mt-1" dir="ltr">${esc(formatPKR(b.estimatedCost))}</div></div>
            </div>`).join('') : emptyState({ icon: 'package', title: t('No logistics bookings'), text: t('Store or move your harvest with verified providers.'), actionHtml: `<a class="btn btn-primary btn-sm" href="/farmer/storage">${esc(t('Find storage'))}</a>` }),
        })}
      </div>
    </div>

    <aside class="space-y-5">
      ${sectionCard({
        title: t('Farm profile'),
        actionsHtml: `<a class="btn btn-outline btn-sm" href="/farmer/profile">${esc(t('Edit'))}</a>`,
        bodyHtml: `
          <div class="flex items-center gap-3 mb-3">
            ${avatar(profile.fullName, 'avatar-lg')}
            <div class="min-w-0">
              <div class="text-[14px] font-extrabold text-forest truncate">${esc(profile.fullName)}</div>
              <div class="text-[12px] text-stone-500 truncate">${esc(profile.phone)}</div>
              <div class="mt-1">${statusBadge(profile.active === false ? 'suspended' : 'approved', profile.active === false ? t('Suspended') : t('Verified farmer'))}</div>
            </div>
          </div>
          ${metaRow(t('Farm size'), `<span dir="ltr">${esc(profile.farmSize ?? '—')} ${esc(t(profile.landUnit || 'acre'))}</span>`)}
          ${metaRow(t('Soil type'), esc(t(profile.soilType || '—')))}
          ${metaRow(t('Irrigation'), esc(t(profile.irrigation || '—')))}
          ${metaRow(t('Experience'), t('{n} years', { n: profile.experienceYears ?? '—' }))}
          ${metaRow(t('Location'), esc(`${profile.village ? profile.village + ', ' : ''}${t(profile.district)}`))}
          ${metaRow(t('Member since'), `<span dir="ltr">${esc(formatDate(profile.createdAt))}</span>`)}
          <a class="btn btn-primary w-full mt-3" href="/farmer/profile">${icon('user')} ${esc(t('Update farm profile'))}</a>`,
      })}

      ${sectionCard({
        title: t('Crop recommendation'),
        subtitle: latestReco ? t('Based on your last soil and weather inputs') : t('Not used yet'),
        bodyHtml: latestReco ? `
          <div class="flex items-center gap-3">
            <img src="${cropImage(latestReco.recommended.crop)}" alt="${esc(latestReco.recommended.crop)}" class="w-16 h-16 rounded-xl object-cover" loading="lazy" decoding="async" />
            <div>
              <div class="text-[15px] font-extrabold text-forest">${esc(t(latestReco.recommended.crop))}</div>
              <div class="text-[12px] text-stone-500">${esc(t('Suitability score {n}%', { n: latestReco.recommended.score }))}</div>
            </div>
          </div>
          <div class="mt-3">${progressBar(latestReco.recommended.score, 100)}</div>
          <div class="mt-3 text-[11px] text-stone-500 leading-relaxed">${esc(t('Rule-based demo engine — compare soil, water and weather inputs with reference ranges.'))}</div>
          <a class="btn btn-outline btn-sm w-full mt-3" href="/farmer/crop-recommendation">${esc(t('Run the crop advisor'))}</a>`
          : `${emptyState({ icon: 'sprout', title: t('Plan your next crop'), text: t('Enter soil and water details to see which crops suit your land.'), actionHtml: `<a class="btn btn-primary btn-sm" href="/farmer/crop-recommendation">${esc(t('Open crop advisor'))}</a>` })}`,
      })}

      ${sectionCard({
        title: t('Notifications'),
        actionsHtml: `<a class="btn btn-ghost btn-sm" href="/notifications">${esc(t('All'))}</a>`,
        bodyHtml: notifications.length ? notifications.map((n) => `
          <div class="flex gap-2.5 py-2 border-b border-[#F0F2EC] last:border-0">
            ${n.read ? '' : '<span class="unread-dot"></span>'}
            <div class="min-w-0">
              <div class="text-[12px] font-bold text-forest">${esc(t(n.title))}</div>
              <div class="text-[11px] text-stone-500 leading-snug">${esc(activityMessage(n.message))}</div>
              <div class="text-[10px] text-stone-400 mt-0.5">${esc(n.when)}</div>
            </div>
          </div>`).join('') : emptyState({ icon: 'bell', title: t('No notifications'), text: t('Updates about your harvests and bookings appear here.') }),
      })}

      ${sectionCard({
        title: t('Recent activity'),
        bodyHtml: activities.length ? activities.map((a) => `
          <div class="flex gap-2.5 py-2 border-b border-[#F0F2EC] last:border-0">
            <span class="feed-ico">${icon('activity', 'w-4 h-4')}</span>
            <div class="min-w-0">
              <div class="text-[12px] font-bold text-forest">${esc(t(a.title))}</div>
              <div class="text-[11px] text-stone-500 leading-snug">${esc(activityMessage(a.message))}</div>
              <div class="text-[10px] text-stone-400 mt-0.5">${esc(a.when)}</div>
            </div>
          </div>`).join('') : emptyState({ icon: 'activity', title: t('No activity yet') }),
      })}
    </aside>
  </div>`;
}

export function mount({ root }) {
  mountBgVideo(root, { src: PHOTOS.harvestVideo, poster: PHOTOS.harvestPoster });
  if (chartData.crops.length) {
    barChart('farmer-crop-chart', chartData.crops.map((c) => t(c)), chartData.cropKg, { label: t('Tonnes'), colour: '#218C45' });
  }
  if (chartData.statuses.length) {
    doughnutChart('farmer-booking-chart', chartData.statuses.map((s) => t(s)), chartData.statusCounts, chartData.statuses.map((s) => STATUS_COLOURS[s] ?? '#DDE7DA'));
  }
}

export function unmount() {
  unmountBgVideo();
}
