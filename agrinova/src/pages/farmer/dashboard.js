// Farmer dashboard: photographic welcome, farm summary, crop advice, harvest
// statistics, marketplace activity, logistics and recent activity.
import { pageHeader, statCard, sectionCard, statusBadge, emptyState, progressBar, metaRow, avatar } from '../../components/ui.js';
import { chartBox, barChart, doughnutChart, STATUS_COLOURS } from '../../components/charts.js';
import { icon } from '../../utils/icons.js';
import { esc, countBy } from '../../utils/dom.js';
import { formatPKR, formatKg, formatDate, timeAgo } from '../../utils/format.js';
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

let chartData = { crops: [], cropKg: [], statuses: [], statusCounts: [] };

export async function render({ user }) {
  const [profile, harvests, summary, bookings, inquiries, notifications, activities, recoHistory] = await Promise.all([
    getUser(user.id),
    listHarvestsForFarmer(user.id),
    Promise.resolve(summaryForFarmer(user.id)),
    listForFarmer(user.id),
    listInquiriesForFarmer(user.id),
    listNotifications(user.id, { limit: 5 }),
    listActivities({ userId: user.id, limit: 5 }),
    historyForFarmer(user.id),
  ]);
  const market = marketplaceStats();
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
    eyebrow: 'Farmer dashboard',
    title: `Assalam-o-Alaikum, ${profile.fullName.split(' ')[0]}`,
    subtitle: `Here is your farm at a glance — ${profile.village ? esc(profile.village) + ', ' : ''}${esc(profile.district)}, ${esc(profile.province)}. Manage harvests, answer buyers and keep your logistics moving.`,
    photo: PHOTOS.page.farmerDashboard,
    video: PHOTOS.harvestVideo,
    videoPoster: PHOTOS.harvestPoster,
    actionsHtml: `
      <a class="btn btn-gold" href="/farmer/harvests">${icon('plus')} Add harvest</a>
      <a class="btn btn-light" href="/farmer/crop-recommendation">${icon('sprout')} Crop advisor</a>
      <a class="btn btn-light" href="/marketplace">${icon('basket')} Marketplace</a>`,
    stats: [
      { label: 'Listed harvests', value: summary.published },
      { label: 'Tonnes on offer', value: (summary.totalKg / 1000).toFixed(1) },
      { label: 'Open inquiries', value: openInquiries.length },
      { label: 'Estimated value', value: potential >= 100000 ? `${(potential / 100000).toFixed(1)} lakh` : Math.round(potential).toLocaleString() },
    ],
  })}

  <div class="grid gap-5 mt-6 xl:grid-cols-[1.55fr_1fr]">
    <div class="space-y-5">
      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        ${statCard({ label: 'Total harvests', value: summary.total, icon: 'wheat', hint: `${summary.drafts} draft${summary.drafts === 1 ? '' : 's'} not published`, href: '/farmer/harvests' })}
        ${statCard({ label: 'Buyer inquiries', value: inquiries.length, icon: 'inbox', tone: 'gold', hint: `${openInquiries.length} waiting for your reply`, href: '/farmer/inquiries' })}
        ${statCard({ label: 'Active bookings', value: acceptedBookings.length, icon: 'package', tone: 'blue', hint: `${pendingBookings.length} pending approval`, href: '/farmer/bookings' })}
        ${statCard({ label: 'Live marketplace', value: market.listings, icon: 'basket', tone: 'plum', hint: `${Math.round(market.totalKg / 1000)} tonnes listed`, href: '/marketplace' })}
      </div>

      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        ${quickAction('/farmer/harvests', 'plus', 'New harvest', 'Record quantity and publish')}
        ${quickAction('/farmer/storage', 'warehouse', 'Find storage', 'Compare godowns and cold stores')}
        ${quickAction('/farmer/transport', 'truck', 'Find transport', 'Book a truck for your load')}
        ${quickAction('/farmer/shared-logistics', 'route', 'Share a truck', 'Cut trip cost with neighbours')}
      </div>

      <div class="grid gap-5 lg:grid-cols-2">
        ${sectionCard({
          title: 'Harvest volume by crop',
          subtitle: 'All harvests in tonnes, including drafts',
          bodyHtml: chartBox('farmer-crop-chart', { height: 'h-56', empty: !chartData.crops.length, emptyText: 'Add a harvest to see your volumes.', label: 'Harvest volume by crop' }),
        })}
        ${sectionCard({
          title: 'Bookings by status',
          subtitle: 'Storage and transport requests',
          bodyHtml: chartBox('farmer-booking-chart', { height: 'h-56', empty: !chartData.statuses.length, emptyText: 'No bookings yet.', label: 'Bookings by status' }),
        })}
      </div>

      ${sectionCard({
        title: 'My harvests on the market',
        subtitle: 'Published stock buyers can see right now',
        actionsHtml: '<a class="btn btn-outline btn-sm" href="/farmer/harvests">Manage harvests</a>',
        padded: false,
        bodyHtml: listed.length
          ? `<div class="divide-y divide-[#F0F2EC]">${listed.slice(0, 4).map((h) => `
              <div class="flex items-center gap-3 px-4 py-3">
                <img src="${esc(photoOf(h, cropImage(h.crop)))}" alt="${esc(h.crop)}" class="w-14 h-14 rounded-xl object-cover" loading="lazy" />
                <div class="min-w-0 flex-1">
                  <div class="text-[13px] font-extrabold text-forest">${esc(h.crop)} <span class="text-[11px] font-medium text-stone-400">· Grade ${esc(h.grade ?? 'A')}</span></div>
                  <div class="text-[12px] text-stone-500">${esc(formatKg(h.quantityKg))} · ${esc(formatPKR(h.pricePerUnit))} / ${esc(h.unit)} · ${esc(h.village || h.district)}</div>
                </div>
                <div class="text-right">
                  ${statusBadge(h.availability)}
                  <div class="text-[11px] text-stone-400 mt-1">Harvest ${esc(formatDate(h.harvestDate))}</div>
                </div>
              </div>`).join('')}</div>`
          : emptyState({ icon: 'wheat', title: 'Nothing on the market yet', text: 'Publish a harvest so buyers can find you.', actionHtml: '<a class="btn btn-primary btn-sm" href="/farmer/harvests">Add harvest</a>' }),
      })}

      <div class="grid gap-5 lg:grid-cols-2">
        ${sectionCard({
          title: 'Latest buyer inquiries',
          actionsHtml: '<a class="btn btn-ghost btn-sm" href="/farmer/inquiries">View all</a>',
          bodyHtml: inquiries.length ? inquiries.slice(0, 3).map((q) => `
            <div class="flex items-start gap-3 py-2.5 border-b border-[#F0F2EC] last:border-0">
              ${avatar(q.buyerName)}
              <div class="min-w-0 flex-1">
                <div class="text-[13px] font-bold text-forest">${esc(q.buyerName)} <span class="font-medium text-stone-400">· ${esc(q.buyerBusiness || 'Buyer')}</span></div>
                <div class="text-[12px] text-stone-500">${esc(q.quantity)} ${esc(q.harvest?.unit ?? '')} of ${esc(q.crop)} at ${esc(formatPKR(q.offeredPrice))}</div>
              </div>
              ${statusBadge(q.status)}
            </div>`).join('') : emptyState({ icon: 'inbox', title: 'No inquiries yet', text: 'Buyers will appear here when they bid on your harvests.' }),
        })}
        ${sectionCard({
          title: 'Logistics status',
          actionsHtml: '<a class="btn btn-ghost btn-sm" href="/farmer/bookings">Bookings</a>',
          bodyHtml: bookings.length ? bookings.slice(0, 3).map((b) => `
            <div class="flex items-start justify-between gap-3 py-2.5 border-b border-[#F0F2EC] last:border-0">
              <div class="min-w-0">
                <div class="text-[13px] font-bold text-forest flex items-center gap-1.5">${icon(b.kind === 'storage' ? 'warehouse' : 'truck', 'w-3.5 h-3.5 text-brand-600')} ${esc(b.serviceTitle)}</div>
                <div class="text-[12px] text-stone-500">${esc(b.crop)} · ${esc(formatKg(b.quantityKg))} · ${esc(formatDate(b.date))}</div>
              </div>
              <div class="text-right shrink-0">${statusBadge(b.status)}<div class="text-[11px] text-stone-400 mt-1">${esc(formatPKR(b.estimatedCost))}</div></div>
            </div>`).join('') : emptyState({ icon: 'package', title: 'No logistics bookings', text: 'Store or move your harvest with verified providers.', actionHtml: '<a class="btn btn-primary btn-sm" href="/farmer/storage">Find storage</a>' }),
        })}
      </div>
    </div>

    <aside class="space-y-5">
      ${sectionCard({
        title: 'Farm profile',
        actionsHtml: '<a class="btn btn-outline btn-sm" href="/farmer/profile">Edit</a>',
        bodyHtml: `
          <div class="flex items-center gap-3 mb-3">
            ${avatar(profile.fullName, 'avatar-lg')}
            <div class="min-w-0">
              <div class="text-[14px] font-extrabold text-forest truncate">${esc(profile.fullName)}</div>
              <div class="text-[12px] text-stone-500 truncate">${esc(profile.phone)}</div>
              <div class="mt-1">${statusBadge(profile.active === false ? 'suspended' : 'approved', profile.active === false ? 'Suspended' : 'Verified farmer')}</div>
            </div>
          </div>
          ${metaRow('Farm size', `${esc(profile.farmSize ?? '—')} ${esc(profile.landUnit ?? 'acres')}`)}
          ${metaRow('Soil type', esc(profile.soilType || '—'))}
          ${metaRow('Irrigation', esc(profile.irrigation || '—'))}
          ${metaRow('Experience', `${esc(profile.experienceYears ?? '—')} years`)}
          ${metaRow('Location', esc(`${profile.village ? profile.village + ', ' : ''}${profile.district}`))}
          ${metaRow('Member since', esc(formatDate(profile.createdAt)))}
          <a class="btn btn-primary w-full mt-3" href="/farmer/profile">${icon('user')} Update farm profile</a>`,
      })}

      ${sectionCard({
        title: 'Crop recommendation',
        subtitle: latestReco ? 'Based on your last soil and weather inputs' : 'Not used yet',
        bodyHtml: latestReco ? `
          <div class="flex items-center gap-3">
            <img src="${cropImage(latestReco.recommended.crop)}" alt="${esc(latestReco.recommended.crop)}" class="w-16 h-16 rounded-xl object-cover" loading="lazy" decoding="async" />
            <div>
              <div class="text-[15px] font-extrabold text-forest">${esc(latestReco.recommended.crop)}</div>
              <div class="text-[12px] text-stone-500">Suitability score ${esc(latestReco.recommended.score)}%</div>
            </div>
          </div>
          <div class="mt-3">${progressBar(latestReco.recommended.score, 100)}</div>
          <div class="mt-3 text-[11px] text-stone-500 leading-relaxed">Rule-based demo engine — compare soil, water and weather inputs with reference ranges.</div>
          <a class="btn btn-outline btn-sm w-full mt-3" href="/farmer/crop-recommendation">Run the crop advisor</a>`
          : `${emptyState({ icon: 'sprout', title: 'Plan your next crop', text: 'Enter soil and water details to see which crops suit your land.', actionHtml: '<a class="btn btn-primary btn-sm" href="/farmer/crop-recommendation">Open crop advisor</a>' })}`,
      })}

      ${sectionCard({
        title: 'Notifications',
        actionsHtml: '<a class="btn btn-ghost btn-sm" href="/notifications">All</a>',
        bodyHtml: notifications.length ? notifications.map((n) => `
          <div class="flex gap-2.5 py-2 border-b border-[#F0F2EC] last:border-0">
            ${n.read ? '' : '<span class="unread-dot"></span>'}
            <div class="min-w-0">
              <div class="text-[12px] font-bold text-forest">${esc(n.title)}</div>
              <div class="text-[11px] text-stone-500 leading-snug">${esc(n.message)}</div>
              <div class="text-[10px] text-stone-400 mt-0.5">${esc(n.when)}</div>
            </div>
          </div>`).join('') : emptyState({ icon: 'bell', title: 'No notifications', text: 'Updates about your harvests and bookings appear here.' }),
      })}

      ${sectionCard({
        title: 'Recent activity',
        bodyHtml: activities.length ? activities.map((a) => `
          <div class="flex gap-2.5 py-2 border-b border-[#F0F2EC] last:border-0">
            <span class="feed-ico">${icon('activity', 'w-4 h-4')}</span>
            <div class="min-w-0">
              <div class="text-[12px] font-bold text-forest">${esc(a.title)}</div>
              <div class="text-[11px] text-stone-500 leading-snug">${esc(a.message)}</div>
              <div class="text-[10px] text-stone-400 mt-0.5">${esc(a.when)}</div>
            </div>
          </div>`).join('') : emptyState({ icon: 'activity', title: 'No activity yet' }),
      })}
    </aside>
  </div>`;
}

export function mount({ root }) {
  mountBgVideo(root, { src: PHOTOS.harvestVideo, poster: PHOTOS.harvestPoster });
  if (chartData.crops.length) {
    barChart('farmer-crop-chart', chartData.crops, chartData.cropKg, { label: 'Tonnes', colour: '#218C45' });
  }
  if (chartData.statuses.length) {
    doughnutChart('farmer-booking-chart', chartData.statuses, chartData.statusCounts, chartData.statuses.map((s) => STATUS_COLOURS[s] ?? '#DDE7DA'));
  }
}

export function unmount() {
  unmountBgVideo();
}
