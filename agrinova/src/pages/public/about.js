// About AgriNova: why the platform exists, who it is for, and an honest note
// about what this stage of the project is (and is not).
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { t } from '../../services/language.js';

const ROLES = [
  { icon: 'sprout', title: 'Farmers', text: 'Plan the crop, record the harvest, set an asking price and sell directly to the buyer — with storage and transport booked in the same place.' },
  { icon: 'basket', title: 'Buyers', text: 'Search graded stock by crop, district and price, see who grew it, and send a direct inquiry without a middleman taking a cut.' },
  { icon: 'warehouse', title: 'Storage providers', text: 'Publish godowns, silos and cold stores with capacity, facilities and price per kg — and receive requests with free space already calculated.' },
  { icon: 'truck', title: 'Transport providers', text: 'List trucks with a clear base fee and per-kilometre rate, accept trip requests, and fill return journeys through shared loads.' },
];

const FACTS = [
  { value: 'No commission', label: 'on inquiries between farmers and buyers' },
  { value: 'Five roles', label: 'farmer, buyer, storage, transport and admin' },
  { value: 'Two-level approval', label: 'before any provider goes live' },
  { value: 'Voice-ready', label: 'large tap targets and a mobile-first layout' },
];

export function meta() {
  return { title: t('About'), path: '/about' };
}

export async function render() {
  return `
  <section class="max-w-[1240px] mx-auto px-6 pt-16 pb-10">
    <div class="max-w-3xl">
      <span class="eyebrow" style="color:#1B7038;background:#EDF7EF;border-color:#CBEBCC">${icon('leaf')} ${esc(t('About AgriNova'))}</span>
      <h1 class="display text-[clamp(32px,5vw,54px)] mt-4">${esc(t('Built where the harvest actually happens.'))}</h1>
      <p class="lead mt-5">
        ${esc(t('AgriNova is a farm-to-market platform for Pakistani agriculture. It brings the six things a grower needs after reaping — advice, records, a buyer, storage, a truck and a fair price — into one place, in language a farmer can act on.'))}
      </p>
    </div>
  </section>

  <section class="max-w-[1240px] mx-auto px-6 pb-6">
    <div class="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
      <div class="card">
        <div class="card-body space-y-4 text-[14px] leading-relaxed text-stone-600">
          <h2 class="text-[22px] text-forest leading-tight">${esc(t('Why it exists'))}</h2>
          <p>
            ${esc(t("A good harvest is only half the work. Between the field and the buyer sit phone calls, notebooks, guesswork about the day's rate, and a chain of middlemen who each take a share. Storage is booked by visiting a godown in person. A truck is found by asking around at the adda."))}
          </p>
          <p>
            ${esc(t('Every one of those steps already happens in Pakistan — just not in one place, and rarely with a record the farmer can keep. AgriNova puts them together so the farmer keeps the information, the buyer sees the stock before travelling, and the price is agreed in the open instead of in the dark.'))}
          </p>
          <p>
            ${esc(t("No commission is charged on inquiries. A farmer and a buyer who agree a price deal directly; the platform's job is to make that introduction possible and the logistics around it easy."))}
          </p>
        </div>
      </div>

      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
        ${FACTS.map((f) => `
          <div class="card card-body">
            <div class="text-[18px] font-extrabold text-forest font-body">${esc(t(f.value))}</div>
            <div class="text-[12px] text-stone-500 mt-1 leading-relaxed">${esc(t(f.label))}</div>
          </div>`).join('')}
      </div>
    </div>
  </section>

  <section class="max-w-[1240px] mx-auto px-6 py-14">
    <div class="max-w-xl mb-8">
      <span class="eyebrow" style="color:#1B7038;background:#EDF7EF;border-color:#CBEBCC">${icon('users')} ${esc(t('Who it is for'))}</span>
      <h2 class="text-[clamp(24px,3vw,36px)] leading-tight mt-4 text-forest">${esc(t('Four sides of the same deal.'))}</h2>
    </div>
    <div class="grid gap-4 sm:grid-cols-2">
      ${ROLES.map((r) => `
        <article class="card card-body">
          <div class="feature-ico">${icon(r.icon)}</div>
          <h3 class="text-[16px] font-extrabold text-forest font-body mt-3">${esc(t(r.title))}</h3>
          <p class="text-[13px] text-stone-600 leading-relaxed mt-1.5">${esc(t(r.text))}</p>
        </article>`).join('')}
    </div>
  </section>

  <section class="max-w-[1240px] mx-auto px-6 pb-16">
    <div class="card" style="border-color:#E4D9B8;background:#FCF8EC">
      <div class="card-body flex flex-col sm:flex-row gap-4 sm:items-start">
        <div class="shrink-0 grid place-items-center w-11 h-11 rounded-xl" style="background:#F3E7C6;color:#7A5B12">${icon('info')}</div>
        <div class="text-[13px] leading-relaxed text-[#5C5335]">
          <div class="text-[14px] font-extrabold text-[#4A3F1E] mb-1">${esc(t('Where this project stands today'))}</div>
          <p>
            ${esc(t('AgriNova is at the Stage 2 backend: accounts, harvests, listings, inquiries and bookings are saved on the server, so the same data follows you across browsers and devices. A session survives a page refresh, and the other side of a deal sees exactly what you published.'))}
          </p>
          <p class="mt-2">
            ${esc(t('The crop advisor compares your soil, water and weather inputs against a trained model when the AI service is available, and against published reference ranges for nine crops when it is not. It is a guide, not a substitute for your local agriculture extension office.'))}
          </p>
        </div>
      </div>
    </div>
  </section>

  <section class="max-w-[1240px] mx-auto px-6 pb-20">
    <div class="flex flex-wrap gap-3">
      <a class="btn btn-primary" href="/register">${icon('sprout')} ${esc(t('Create a free account'))}</a>
      <a class="btn btn-outline" href="/marketplace">${icon('basket')} ${esc(t('Browse the marketplace'))}</a>
      <a class="btn btn-ghost" href="mailto:hello@agrinova.pk">${icon('mail')} hello@agrinova.pk</a>
    </div>
  </section>`;
}
