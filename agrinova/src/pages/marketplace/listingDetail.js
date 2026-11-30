// One crop listing: photos, seller, quantities, inquiry form and similar listings.
import { statusBadge, sectionCard, emptyState, metaRow, avatar } from '../../components/ui.js';
import { openFormModal } from '../../components/modal.js';
import { inputField, textareaField } from '../../components/forms.js';
import { showToast, toastError } from '../../components/toast.js';
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { formatPKR, formatKg, formatDate, timeAgo } from '../../utils/format.js';
import { cropImage, PHOTOS } from '../../config/constants.js';
import { photosFrom, photoOf } from '../../utils/photos.js';
import { getListing, createInquiry } from '../../services/marketplaceService.js';
import { createReport } from '../../services/adminService.js';
import { v } from '../../utils/validators.js';
import { picture } from '../../utils/media.js';
import { SITE_URL } from '../../utils/seo.js';

// WhatsApp is where most grain deals in Pakistan are actually agreed, so every
// listing gets a prefilled share message with a link back to this page.
function whatsappShareUrl(listing) {
  const place = [listing.village, listing.district].filter(Boolean).join(', ');
  const text = [
    `${listing.crop} · Grade ${listing.grade ?? 'A'} — ${formatKg(listing.quantityKg)} available`,
    `${formatPKR(listing.pricePerUnit)} per ${listing.unit} at ${place}, ${listing.province}`,
    `Direct from a verified farmer on AgriNova: ${SITE_URL}/marketplace/${listing.id}`,
  ].join('\n');
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

let current = null;
let currentId = '';

export function meta() {
  if (!current) {
    return { title: 'Listing not found', description: 'This harvest may have been sold or removed. Browse the AgriNova marketplace for more.', noindex: true, path: `/marketplace/${currentId}` };
  }
  const place = [current.village, current.district, current.province].filter(Boolean).join(', ');
  return {
    title: `${current.crop} in ${current.district} — ${formatKg(current.quantityKg)} available`,
    description: `Grade ${current.grade ?? 'A'} ${current.crop} from ${place}. ${formatKg(current.quantityKg)} at ${formatPKR(current.pricePerUnit)} per ${current.unit}, direct from a verified farmer on AgriNova.`,
    image: current.photos?.length && !String(current.photos[0]).startsWith('data:') ? current.photos[0] : cropImage(current.crop),
    path: `/marketplace/${currentId}`,
  };
}

export async function render({ params, user }) {
  const listing = await getListing(params.id, user);
  current = listing;
  currentId = params.id;
  if (!listing) {
    return `<div class="py-16">${emptyState({ icon: 'wheat', title: 'Listing not found', text: 'This harvest may have been sold or removed.', actionHtml: '<a class="btn btn-primary" href="/marketplace">Back to marketplace</a>' })}</div>`;
  }
  const isBuyer = user?.role === 'buyer';
  const isOwner = user?.id === listing.farmerId;
  const canInquire = listing.availability === 'available' && !isOwner;
  const gallery = listing.photos?.length ? photosFrom(listing.photos) : [cropImage(listing.crop)];

  return `
  <div class="mb-4 text-[12px] text-stone-500 flex items-center gap-2">
    <a href="/" class="hover:text-brand-700">Home</a><span class="opacity-40">/</span>
    <a href="/marketplace" class="hover:text-brand-700">Marketplace</a><span class="opacity-40">/</span>
    <span class="text-forest font-semibold">${esc(listing.crop)} in ${esc(listing.district)}</span>
  </div>

  <div class="grid gap-5 lg:grid-cols-[1.45fr_1fr]">
    <div class="space-y-5">
      <div class="card overflow-hidden reveal">
        <div class="relative" style="aspect-ratio:16/9;background:#123D2A">
          <img src="${esc(gallery[0])}" alt="${esc(listing.crop)} harvest" class="w-full h-full object-cover" data-gallery-main loading="eager" fetchpriority="high" />
          <div class="absolute inset-0" style="background:linear-gradient(to top,rgba(9,34,23,.85),transparent 55%)"></div>
          <div class="absolute left-4 top-4 flex gap-2">
            <span class="badge badge-green">${esc(listing.crop)} · Grade ${esc(listing.grade ?? 'A')}</span>
            ${statusBadge(listing.availability)}
          </div>
          <div class="absolute inset-x-4 bottom-4 flex flex-wrap items-end justify-between gap-3 text-white">
            <div>
              <div class="text-[11px] uppercase tracking-[.16em] text-[#A8F06A] font-bold">Asking price</div>
              <div class="text-[28px] font-extrabold leading-tight">${esc(formatPKR(listing.pricePerUnit))} <span class="text-[13px] font-semibold text-[#CFE3D5]">per ${esc(listing.unit)}</span></div>
              <div class="text-[12px] text-[#CFE3D5]">≈ ${esc(formatPKR(Math.round(listing.pricePerKg)))} per kg</div>
            </div>
            <div class="text-right text-[12px] text-[#CFE3D5]">
              <div>${esc(formatKg(listing.quantityKg))} available</div>
              <div>Harvest ${esc(formatDate(listing.harvestDate))}</div>
            </div>
          </div>
        </div>
        ${gallery.length > 1 ? `<div class="photo-strip" data-photo-strip>${gallery.map((src, i) => `<button type="button" class="${i === 0 ? 'active' : ''}" data-gallery-src="${esc(src)}"><img src="${esc(src)}" alt="Photo ${i + 1} of this harvest" loading="lazy" decoding="async" /></button>`).join('')}</div>` : ''}
        <div class="card-body">
          <h1 class="text-[24px] text-forest leading-tight">${esc(listing.crop)} from ${esc(listing.village || listing.district)}, ${esc(listing.province)}</h1>
          <p class="text-[13px] text-stone-600 mt-2 leading-relaxed">${esc(listing.description || 'No additional description was added for this harvest.')}</p>
          <div class="grid gap-x-6 sm:grid-cols-2 mt-4">
            ${metaRow('Crop', esc(listing.crop))}
            ${metaRow('Category', esc(listing.category ?? '—'))}
            ${metaRow('Quantity', `${esc(listing.quantity)} ${esc(listing.unit)} <span class="text-stone-400">(${esc(formatKg(listing.quantityKg))})</span>`)}
            ${metaRow('Grade', esc(listing.grade ?? 'A'))}
            ${metaRow('Asking price', `${esc(formatPKR(listing.pricePerUnit))} / ${esc(listing.unit)}`)}
            ${metaRow('Price per kg', esc(formatPKR(Math.round(listing.pricePerKg))))}
            ${metaRow('Harvest date', esc(formatDate(listing.harvestDate)))}
            ${metaRow('Listed', esc(timeAgo(listing.createdAt)))}
          </div>
        </div>
      </div>

      ${sectionCard({
        title: 'Farmer',
        bodyHtml: `
          <div class="flex flex-wrap items-center gap-3">
            ${avatar(listing.farmer.fullName, 'avatar-lg')}
            <div class="min-w-0 flex-1">
              <div class="text-[15px] font-extrabold text-forest">${esc(listing.farmer.fullName)}</div>
              <div class="text-[12px] text-stone-500">${esc(listing.farmer.village ? listing.farmer.village + ', ' : '')}${esc(listing.farmer.district)}, ${esc(listing.farmer.province)}</div>
              <div class="text-[12px] text-stone-500 mt-1">${esc(listing.farmer.experienceYears ?? '—')} years of farming experience · on AgriNova since ${esc(formatDate(listing.farmer.memberSince))}</div>
            </div>
            ${statusBadge('approved', 'Verified farmer')}
          </div>
          ${listing.farmer.phone
            ? `<div class="mt-3 rounded-xl bg-brand-50 border border-brand-200 px-3 py-2.5 text-[13px] text-brand-900 flex items-center gap-2">${icon('phone', 'w-4 h-4')} ${esc(listing.farmer.phone)}</div>`
            : `<div class="mt-3 rounded-xl bg-[#F5F7F1] border border-[#E7EBE0] px-3 py-2.5 text-[12px] text-stone-600 flex items-start gap-2">${icon('lock', 'w-4 h-4')} Phone numbers are shared only after a farmer accepts your inquiry.</div>`}
        `,
      })}

      ${listing.similar.length ? sectionCard({
        title: `More ${esc(listing.crop)} listings`,
        padded: false,
        bodyHtml: `<div class="p-4 grid gap-3 sm:grid-cols-2">${listing.similar.map((s) => `
          <a href="/marketplace/${esc(s.id)}" class="flex items-center gap-3 no-underline card card-hover p-2.5">
            ${picture(photoOf(s, cropImage(s.crop)), { alt: '', className: 'w-14 h-14 rounded-xl object-cover', sizes: '56px' })}
            <span class="min-w-0">
              <span class="block text-[13px] font-bold text-forest truncate">${esc(s.farmerName)} · ${esc(s.district)}</span>
              <span class="block text-[12px] text-stone-500">${esc(formatKg(s.quantityKg))} · ${esc(formatPKR(Math.round(s.pricePerKg)))}/kg</span>
            </span>
          </a>`).join('')}</div>`,
      }) : ''}
    </div>

    <aside class="space-y-5">
      ${sectionCard({
        title: 'Buy this harvest',
        subtitle: canInquire ? 'Send the farmer a direct offer' : '',
        bodyHtml: `${canInquire
          ? `<div class="rounded-xl bg-[#F7FAF5] border border-[#E7EBE0] p-3 mb-3 text-[12px] text-stone-600 leading-relaxed">
               Inquiries are free. The farmer accepts or declines, and their phone number is revealed when accepted.
             </div>
             <button class="btn btn-primary w-full" data-inquire>${icon('basket')} Send an inquiry</button>
             <button class="btn btn-outline w-full mt-2" data-report>${icon('alert')} Report this listing</button>
             ${!user ? `<p class="text-[12px] text-stone-500 mt-2 text-center">You need a buyer account to send an inquiry.</p>` : ''}`
          : isOwner
            ? `<div class="text-[12px] text-stone-600 mb-3">This is your own listing.</div>
               <a class="btn btn-primary w-full" href="/farmer/harvests">Manage harvests</a>`
            : `<div class="text-[12px] text-stone-600 mb-3">This harvest is ${esc(listing.availability)} and not accepting inquiries.</div>
               <a class="btn btn-outline w-full" href="/marketplace">Browse other listings</a>`}
          <a class="btn btn-outline w-full mt-2" href="${whatsappShareUrl(listing)}" target="_blank" rel="noopener noreferrer">
            ${icon('share')} Share on WhatsApp
          </a>`,
      })}

      ${sectionCard({
        title: 'At a glance',
        bodyHtml: `
          <div class="grid grid-cols-2 gap-2">
            <div class="rounded-xl bg-[#F7FAF5] p-3"><div class="text-[10px] uppercase tracking-wider text-stone-400 font-bold">Quantity</div><div class="text-[15px] font-extrabold text-forest">${esc(formatKg(listing.quantityKg))}</div></div>
            <div class="rounded-xl bg-[#F7FAF5] p-3"><div class="text-[10px] uppercase tracking-wider text-stone-400 font-bold">Price / kg</div><div class="text-[15px] font-extrabold text-forest">PKR ${Math.round(listing.pricePerKg)}</div></div>
            <div class="rounded-xl bg-[#F7FAF5] p-3"><div class="text-[10px] uppercase tracking-wider text-stone-400 font-bold">District</div><div class="text-[13px] font-bold text-forest">${esc(listing.district)}</div></div>
            <div class="rounded-xl bg-[#F7FAF5] p-3"><div class="text-[10px] uppercase tracking-wider text-stone-400 font-bold">Harvest</div><div class="text-[13px] font-bold text-forest">${esc(formatDate(listing.harvestDate))}</div></div>
          </div>
          <div class="mt-3 text-[12px] text-stone-500 leading-relaxed">${icon('truck', 'w-3.5 h-3.5 inline')} Need it moved? Book transport from your farmer dashboard after the deal is agreed.</div>`,
      })}

      <div class="photo-tile">
        <img src="${PHOTOS.page.loading}" alt="Grain sacks being loaded onto a truck" loading="lazy" />
        <span class="cap"><strong>Storage & transport ready</strong><span>Book verified providers in two clicks</span></span>
      </div>
    </aside>
  </div>`;
}

export function mount({ root, user, params, refresh }) {
  root.querySelector('[data-photo-strip]')?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-gallery-src]');
    if (!button) return;
    const main = root.querySelector('[data-gallery-main]');
    if (main) main.src = button.dataset.gallerySrc;
    root.querySelectorAll('[data-gallery-src]').forEach((el) => el.classList.toggle('active', el === button));
  });

  const inquire = root.querySelector('[data-inquire]');
  inquire?.addEventListener('click', () => {
    if (!user) { location.replace('/login'); return; }
    if (user.role !== 'buyer') { showToast('Only buyer accounts can send inquiries.', 'error'); return; }
    openFormModal({
      title: 'Send an inquiry',
      subtitle: 'The farmer is notified immediately',
      submitText: 'Send inquiry',
      bodyHtml: `
        <div class="grid gap-3 sm:grid-cols-2">
          <div class="sm:col-span-2 rounded-xl bg-brand-50 border border-brand-200 px-3 py-2 text-[12px] text-brand-900">
            ${esc(current?.crop ?? 'Harvest')} in ${esc(current?.district ?? '')} — ${esc(current?.quantity ?? '')} ${esc(current?.unit ?? '')} available at ${esc(formatPKR(current?.pricePerUnit ?? 0))} per ${esc(current?.unit ?? 'unit')}.
          </div>
          ${inputField({ name: 'quantity', label: `Quantity you want (${current?.unit ?? 'unit'})`, type: 'number', required: true, min: 1, max: current?.quantity, step: 'any', placeholder: 'e.g. 50', cls: 'sm:col-span-2' })}
          ${inputField({ name: 'offeredPrice', label: `Your offered price per ${current?.unit ?? 'unit'} (PKR)`, type: 'number', required: true, min: 1, step: 'any', placeholder: `e.g. ${Math.round(current?.pricePerUnit ?? 0)}`, cls: 'sm:col-span-2' })}
          ${textareaField({ name: 'message', label: 'Message to the farmer', placeholder: 'Delivery preference, payment terms, questions…', cls: 'sm:col-span-2' })}
        </div>`,
      schema: {
        quantity: [v.required('Enter the quantity'), v.positive('Enter a quantity greater than zero')],
        offeredPrice: [v.required('Enter your offer'), v.positive('Enter a price greater than zero')],
      },
      onSubmit: async (values) => {
        await createInquiry(user.id, { harvestId: params.id, ...values });
        showToast('Inquiry sent. You will be notified when the farmer replies.');
        refresh();
      },
    });
  });

  root.querySelector('[data-report]')?.addEventListener('click', () => {
    openFormModal({
      title: 'Report this listing',
      subtitle: 'Administrators review every report',
      submitText: 'Submit report',
      bodyHtml: textareaField({ name: 'reason', label: 'What is wrong?', required: true, placeholder: 'Describe the problem in at least 10 characters…' }),
      schema: { reason: [v.minLength(10, 'Please describe the problem in at least 10 characters')] },
      onSubmit: async (values) => {
        await createReport(user?.id ?? 'guest', { targetType: 'harvest', targetId: params.id, reason: values.reason });
        showToast('Report submitted. Thank you.');
      },
    });
  });
}
