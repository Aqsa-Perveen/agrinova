// One crop listing: photos, seller, quantities, inquiry form and similar listings.
import { statusBadge, sectionCard, emptyState, metaRow, avatar } from '../../components/ui.js';
import { openFormModal } from '../../components/modal.js';
import { inputField, textareaField } from '../../components/forms.js';
import { showToast } from '../../components/toast.js';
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
import { t } from '../../services/language.js';

// WhatsApp is where most grain deals in Pakistan are actually agreed, so every
// listing gets a prefilled share message with a link back to this page.
function whatsappShareUrl(listing) {
  const place = [listing.village, listing.district && t(listing.district)].filter(Boolean).join(', ');
  const text = [
    `${listing.crop} · Grade ${listing.grade ?? 'A'} — ${formatKg(listing.quantityKg)} available`,
    `${formatPKR(listing.pricePerUnit)} per ${listing.unit} at ${place}, ${t(listing.province)}`,
    `Direct from a verified farmer on AgriNova: ${SITE_URL}/marketplace/${listing.id}`,
  ].join('\n');
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

let current = null;
let currentId = '';

// ".replace(/_/g, ' ')" keeps "not_available" readable in both languages.
const statusLabel = (status) => String(status ?? '').replace(/_/g, ' ');

export function meta() {
  if (!current) {
    return { title: t('Listing not found'), description: t('This harvest may have been sold or removed. Browse the AgriNova marketplace for more.'), noindex: true, path: `/marketplace/${currentId}` };
  }
  const place = [current.village, current.district && t(current.district), current.province && t(current.province)].filter(Boolean).join(', ');
  return {
    title: `${t('{crop} in {district}', { crop: t(current.crop), district: current.district ? t(current.district) : '' })} — ${t('{qty} available', { qty: formatKg(current.quantityKg) })}`,
    description: `Grade ${current.grade ?? 'A'} ${current.crop} from ${place}. ${formatKg(current.quantityKg)} at ${formatPKR(current.pricePerUnit)} per ${current.unit}, direct from a verified farmer on AgriNova.`,
    image: current.photos?.length && !String(current.photos[0]).startsWith('data:') ? current.photos[0] : cropImage(current.crop),
    path: `/marketplace/${currentId}`,
  };
}

export async function render({ params, user }) {
  let listing = null;
  try {
    listing = await getListing(params.id, user);
  } catch {
    listing = null;
  }
  current = listing;
  currentId = params.id;
  if (!listing) {
    return `<div class="py-16">${emptyState({ icon: 'wheat', title: t('Listing not found'), text: t('This harvest may have been sold or removed.'), actionHtml: `<a class="btn btn-primary" href="/marketplace">${esc(t('Back to marketplace'))}</a>` })}</div>`;
  }
  const isOwner = user?.id === listing.farmerId;
  const canInquire = listing.availability === 'available' && !isOwner;
  const gallery = listing.photos?.length ? photosFrom(listing.photos) : [cropImage(listing.crop)];

  const view = `
  <div class="mb-4 text-[12px] text-stone-500 flex items-center gap-2">
    <a href="/" class="hover:text-brand-700">${esc(t('Home'))}</a><span class="opacity-40">/</span>
    <a href="/marketplace" class="hover:text-brand-700">${esc(t('Marketplace'))}</a><span class="opacity-40">/</span>
    <span class="text-forest font-semibold">${esc(t('{crop} in {district}', { crop: t(listing.crop), district: t(listing.district) }))}</span>
  </div>

  <div class="grid gap-5 lg:grid-cols-[1.45fr_1fr]">
    <div class="space-y-5">
      <div class="card overflow-hidden reveal">
        <div class="relative" style="aspect-ratio:16/9;background:#123D2A">
          <img src="${esc(gallery[0])}" alt="${esc(t('{crop} harvest', { crop: t(listing.crop) }))}" class="w-full h-full object-cover" data-gallery-main loading="eager" fetchpriority="high" />
          <div class="absolute inset-0" style="background:linear-gradient(to top,rgba(9,34,23,.85),transparent 55%)"></div>
          <div class="absolute start-4 top-4 flex gap-2">
            <span class="badge badge-green">${esc(t(listing.crop))} · ${esc(t('Grade'))} ${esc(listing.grade ?? 'A')}</span>
            ${statusBadge(listing.availability, t(listing.availability))}
          </div>
          <div class="absolute inset-x-4 bottom-4 flex flex-wrap items-end justify-between gap-3 text-white">
            <div>
              <div class="text-[11px] uppercase tracking-[.16em] text-[#A8F06A] font-bold">${esc(t('Asking price'))}</div>
              <div class="text-[28px] font-extrabold leading-tight"><span dir="ltr">${esc(formatPKR(listing.pricePerUnit))} / ${esc(t(listing.unit))}</span></div>
              <div class="text-[12px] text-[#CFE3D5]">${esc(t('≈ {price} per kg', { price: formatPKR(Math.round(listing.pricePerKg)) }))}</div>
            </div>
            <div class="text-end text-[12px] text-[#CFE3D5]">
              <div><span dir="ltr">${esc(formatKg(listing.quantityKg))}</span> ${esc(t('available'))}</div>
              <div>${esc(t('Harvest'))} <span dir="ltr">${esc(formatDate(listing.harvestDate))}</span></div>
            </div>
          </div>
        </div>
        ${gallery.length > 1 ? `<div class="photo-strip" data-photo-strip>${gallery.map((src, i) => `<button type="button" class="${i === 0 ? 'active' : ''}" data-gallery-src="${esc(src)}"><img src="${esc(src)}" alt="${esc(t('Photo {n} of this harvest', { n: i + 1 }))}" loading="lazy" decoding="async" /></button>`).join('')}</div>` : ''}
        <div class="card-body">
          <h1 class="text-[24px] text-forest leading-tight">${esc(t('{crop} from {place}', { crop: t(listing.crop), place: `${listing.village || t(listing.district)}, ${t(listing.province)}` }))}</h1>
          <p class="text-[13px] text-stone-600 mt-2 leading-relaxed">${esc(listing.description || t('No additional description was added for this harvest.'))}</p>
          <div class="grid gap-x-6 sm:grid-cols-2 mt-4">
            ${metaRow(t('Crop'), esc(t(listing.crop)))}
            ${metaRow(t('Category'), esc(listing.category ? t(listing.category) : '—'))}
            ${metaRow(t('Quantity'), `<span dir="ltr">${esc(listing.quantity)} ${esc(t(listing.unit))}</span> <span class="text-stone-400">(<span dir="ltr">${esc(formatKg(listing.quantityKg))}</span>)</span>`)}
            ${metaRow(t('Grade'), esc(listing.grade ?? 'A'))}
            ${metaRow(t('Asking price'), `<span dir="ltr">${esc(formatPKR(listing.pricePerUnit))} / ${esc(t(listing.unit))}</span>`)}
            ${metaRow(t('Price per kg'), `<span dir="ltr">${esc(formatPKR(Math.round(listing.pricePerKg)))}</span>`)}
            ${metaRow(t('Harvest date'), `<span dir="ltr">${esc(formatDate(listing.harvestDate))}</span>`)}
            ${metaRow(t('Listed'), `<span dir="ltr">${esc(timeAgo(listing.createdAt))}</span>`)}
          </div>
        </div>
      </div>

      ${sectionCard({
        title: t('Farmer'),
        bodyHtml: `
          <div class="flex flex-wrap items-center gap-3">
            ${avatar(listing.farmer.fullName, 'avatar-lg')}
            <div class="min-w-0 flex-1">
              <div class="text-[15px] font-extrabold text-forest">${esc(listing.farmer.fullName)}</div>
              <div class="text-[12px] text-stone-500">${esc(listing.farmer.village ? listing.farmer.village + ', ' : '')}${esc(t(listing.farmer.district))}, ${esc(t(listing.farmer.province))}</div>
              <div class="text-[12px] text-stone-500 mt-1">${esc(t('{years} years of farming experience · on AgriNova since {date}', { years: listing.farmer.experienceYears ?? '—', date: formatDate(listing.farmer.memberSince) }))}</div>
            </div>
            ${statusBadge('approved', t('Verified farmer'))}
          </div>
          ${listing.farmer.phone
            ? `<div class="mt-3 rounded-xl bg-brand-50 border border-brand-200 px-3 py-2.5 text-[13px] text-brand-900 flex items-center gap-2">${icon('phone', 'w-4 h-4')} ${esc(listing.farmer.phone)}</div>`
            : `<div class="mt-3 rounded-xl bg-[#F5F7F1] border border-[#E7EBE0] px-3 py-2.5 text-[12px] text-stone-600 flex items-start gap-2">${icon('lock', 'w-4 h-4')} ${esc(t('Phone numbers are shared only after a farmer accepts your inquiry.'))}</div>`}
        `,
      })}

      ${listing.similar.length ? sectionCard({
        title: t('More {crop} listings', { crop: t(listing.crop) }),
        padded: false,
        bodyHtml: `<div class="p-4 grid gap-3 sm:grid-cols-2">${listing.similar.map((s) => `
          <a href="/marketplace/${esc(s.id)}" class="flex items-center gap-3 no-underline card card-hover p-2.5">
            ${picture(photoOf(s, cropImage(s.crop)), { alt: '', className: 'w-14 h-14 rounded-xl object-cover', sizes: '56px' })}
            <span class="min-w-0">
              <span class="block text-[13px] font-bold text-forest truncate">${esc(s.farmerName)} · ${esc(t(s.district))}</span>
              <span class="block text-[12px] text-stone-500">${esc(formatKg(s.quantityKg))} · ${esc(formatPKR(Math.round(s.pricePerKg)))}/kg</span>
            </span>
          </a>`).join('')}</div>`,
      }) : ''}
    </div>

    <aside class="space-y-5">
      ${sectionCard({
        title: t('Buy this harvest'),
        subtitle: canInquire ? t('Send the farmer a direct offer') : '',
        bodyHtml: `${canInquire
          ? `<div class="rounded-xl bg-[#F7FAF5] border border-[#E7EBE0] p-3 mb-3 text-[12px] text-stone-600 leading-relaxed">
               ${esc(t('Inquiries are free. The farmer accepts or declines, and their phone number is revealed when accepted.'))}
             </div>
             <button class="btn btn-primary w-full" data-inquire>${icon('basket')} ${esc(t('Send an inquiry'))}</button>
             ${user ? `<button class="btn btn-outline w-full mt-2" data-report>${icon('alert')} ${esc(t('Report this listing'))}</button>` : ''}
             ${!user ? `<p class="text-[12px] text-stone-500 mt-2 text-center">${esc(t('You need a buyer account to send an inquiry.'))}</p>` : ''}`
          : isOwner
            ? `<div class="text-[12px] text-stone-600 mb-3">${esc(t('This is your own listing.'))}</div>
               <a class="btn btn-primary w-full" href="/farmer/harvests">${esc(t('Manage harvests'))}</a>`
            : `<div class="text-[12px] text-stone-600 mb-3">${esc(t('This harvest is {status} and not accepting inquiries.', { status: t(statusLabel(listing.availability)) }))}</div>
               <a class="btn btn-outline w-full" href="/marketplace">${esc(t('Browse other listings'))}</a>`}
          <a class="btn btn-outline w-full mt-2" href="${whatsappShareUrl(listing)}" target="_blank" rel="noopener noreferrer">
            ${icon('share')} ${esc(t('Share on WhatsApp'))}
          </a>`,
      })}

      ${sectionCard({
        title: t('At a glance'),
        bodyHtml: `
          <div class="grid grid-cols-2 gap-2">
            <div class="rounded-xl bg-[#F7FAF5] p-3"><div class="text-[10px] uppercase tracking-wider text-stone-400 font-bold">${esc(t('Quantity'))}</div><div class="text-[15px] font-extrabold text-forest" dir="ltr">${esc(formatKg(listing.quantityKg))}</div></div>
            <div class="rounded-xl bg-[#F7FAF5] p-3"><div class="text-[10px] uppercase tracking-wider text-stone-400 font-bold">${esc(t('Price / kg'))}</div><div class="text-[15px] font-extrabold text-forest">PKR ${Math.round(listing.pricePerKg)}</div></div>
            <div class="rounded-xl bg-[#F7FAF5] p-3"><div class="text-[10px] uppercase tracking-wider text-stone-400 font-bold">${esc(t('District'))}</div><div class="text-[13px] font-bold text-forest">${esc(t(listing.district))}</div></div>
            <div class="rounded-xl bg-[#F7FAF5] p-3"><div class="text-[10px] uppercase tracking-wider text-stone-400 font-bold">${esc(t('Harvest'))}</div><div class="text-[13px] font-bold text-forest" dir="ltr">${esc(formatDate(listing.harvestDate))}</div></div>
          </div>
          <div class="mt-3 text-[12px] text-stone-500 leading-relaxed">${icon('truck', 'w-3.5 h-3.5 inline')} ${esc(t('Need it moved? Book transport from your farmer dashboard after the deal is agreed.'))}</div>`,
      })}

      <div class="photo-tile">
        <img src="${PHOTOS.page.loading}" alt="${esc(t('Grain sacks being loaded onto a truck'))}" loading="lazy" />
        <span class="cap"><strong>${esc(t('Storage & transport ready'))}</strong><span>${esc(t('Book verified providers in two clicks'))}</span></span>
      </div>
    </aside>
  </div>`;
  // Signed-in users already sit inside the padded app layout; guests get the same inset card frame.
  return user ? view : `<div class="page">${view}</div>`;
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
    if (user.role !== 'buyer') { showToast(t('Only buyer accounts can send inquiries.'), 'error'); return; }
    openFormModal({
      title: t('Send an inquiry'),
      subtitle: t('The farmer is notified immediately'),
      submitText: t('Send inquiry'),
      bodyHtml: `
        <div class="grid gap-3 sm:grid-cols-2">
          <div class="sm:col-span-2 rounded-xl bg-brand-50 border border-brand-200 px-3 py-2 text-[12px] text-brand-900">
            ${esc(t('{crop} in {district} — {qty} {unit} available at {price} per {unit}.', { crop: t(current?.crop ?? 'Harvest'), district: current?.district ? t(current.district) : '', qty: current?.quantity ?? '', unit: t(current?.unit ?? 'unit'), price: formatPKR(current?.pricePerUnit ?? 0) }))}
          </div>
          ${inputField({ name: 'quantity', label: t('Quantity you want ({unit})', { unit: t(current?.unit ?? 'unit') }), type: 'number', required: true, min: 1, max: current?.quantity, step: 'any', placeholder: t('e.g. 50'), cls: 'sm:col-span-2' })}
          ${inputField({ name: 'offeredPrice', label: t('Your offered price per {unit} (PKR)', { unit: t(current?.unit ?? 'unit') }), type: 'number', required: true, min: 1, step: 'any', placeholder: t('e.g. {n}', { n: Math.round(current?.pricePerUnit ?? 0) }), cls: 'sm:col-span-2' })}
          ${textareaField({ name: 'message', label: t('Message to the farmer'), placeholder: t('Delivery preference, payment terms, questions…'), cls: 'sm:col-span-2' })}
        </div>`,
      schema: {
        quantity: [v.required(t('Enter the quantity')), v.positive(t('Enter a quantity greater than zero'))],
        offeredPrice: [v.required(t('Enter your offer')), v.positive(t('Enter a price greater than zero'))],
      },
      onSubmit: async (values) => {
        await createInquiry(user.id, { harvestId: params.id, ...values });
        showToast(t('Inquiry sent. You will be notified when the farmer replies.'));
        refresh();
      },
    });
  });

  root.querySelector('[data-report]')?.addEventListener('click', () => {
    if (!user) { location.replace('/login'); return; }
    openFormModal({
      title: t('Report this listing'),
      subtitle: t('Administrators review every report'),
      submitText: t('Submit report'),
      bodyHtml: textareaField({ name: 'reason', label: t('What is wrong?'), required: true, placeholder: t('Describe the problem in at least 10 characters…') }),
      schema: { reason: [v.minLength(10, t('Please describe the problem in at least 10 characters'))] },
      onSubmit: async (values) => {
        await createReport(user.id, { targetType: 'harvest', targetId: params.id, reason: values.reason });
        showToast(t('Report submitted. Thank you.'));
      },
    });
  });
}
