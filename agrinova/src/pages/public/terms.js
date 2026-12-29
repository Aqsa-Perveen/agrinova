// Terms of use for Stage 2: a real accounts-and-records backend, but still no
// payments or legally binding trading.
// Every sentence goes through t(), so the page follows the language switch.
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { t } from '../../services/language.js';

const LAST_UPDATED = '7 December 2026';

const para = (key) => `<p>${esc(t(key))}</p>`;
const bullets = (keys) => `<ul>${keys.map((k) => `<li>${esc(t(k))}</li>`).join('')}</ul>`;

function sections() {
  return [
    {
      title: t('1. What AgriNova is'),
      body: para('AgriNova is a farm-to-market platform for Pakistani agriculture. It brings crop advice, harvest records, a marketplace, storage and transport booking into one place. It is not a trading company, a broker or a licensed warehousing operator, and it does not act as an agent for either side of a deal.'),
    },
    {
      title: t('2. Accounts and listings'),
      body: para('You can create a real account. Marketplace listings, harvest records and profiles are published by the farmers, buyers and service providers who use the platform, and the records you create sit alongside them. A published listing is an offer by the farmer to negotiate, not a binding contract, and an inquiry is an invitation to talk.'),
    },
    {
      title: t('3. No payments'),
      body: para('AgriNova does not process money. There is no checkout, escrow or commission. Prices in PKR are set by the parties and shown for information. Do not send payment based only on a screen from this platform; agree terms directly and verify the other party.'),
    },
    {
      title: t('4. Your account'),
      body: para('Keep your password private and use at least 8 characters. You are responsible for activity under your account. Provider registrations and every service listing are reviewed by an administrator before they go live, and can be paused or removed.'),
    },
    {
      title: t('5. Agricultural guidance'),
      body: para('The crop advisor compares soil, water, weather and land inputs against a trained model or published reference ranges. It is general information, not agronomic, financial or legal advice. Yields, prices and weather vary; confirm any decision with your local agriculture extension office before acting on it.'),
    },
    {
      title: t('6. Acceptable use'),
      body: `${para('Please do not use the site to:')}${bullets([
        'post unlawful, abusive or misleading content;',
        'impersonate a real farmer, buyer or business;',
        'attempt to break, overload or reverse-engineer the service;',
        'scrape data for commercial use or harvest personal contact details.',
      ])}`,
    },
    {
      title: t('7. Availability and warranty'),
      body: para('The service is provided “as is”, without warranties of any kind. It may change, break or be taken offline for maintenance. We are not liable for losses arising from use of the platform or from a deal agreed between users.'),
    },
    {
      title: t('8. Content and brand'),
      body: para('The AgriNova name, emblem, interface and written content belong to the project. Photographs are used with permission for the platform. Please do not reuse the branding to represent a real trading business.'),
    },
    {
      title: t('9. Changes'),
      body: para('These terms may be updated as the platform grows. The date at the top of this page shows the current version.'),
    },
    {
      title: t('10. Contact'),
      body: `<p>${esc(t('Questions about these terms'))}: <a class="link" href="mailto:hello@agrinova.pk">hello@agrinova.pk</a>.</p>`,
    },
  ];
}

export function meta() {
  return { title: t('Terms of use'), path: '/terms' };
}

export async function render() {
  return `
  <div class="max-w-[820px] mx-auto px-6 pt-14 pb-20">
    <span class="eyebrow" style="color:#1B7038;background:#EDF7EF;border-color:#CBEBCC">${icon('file')} ${esc(t('Terms of use'))}</span>
    <h1 class="display text-[clamp(30px,4.5vw,44px)] mt-4">${esc(t('The rules, in plain words.'))}</h1>
    <p class="lead mt-4">
      ${esc(t('What this platform is, what it is not, and what you can expect from it. Last updated {date}.', { date: t(LAST_UPDATED) }))}
    </p>

    <div class="mt-8 space-y-4">
      ${sections().map((s) => `
        <section class="card">
          <div class="card-body">
            <h2 class="text-[17px] font-extrabold text-forest font-body">${esc(s.title)}</h2>
            <div class="policy-body mt-2 text-[14px] leading-relaxed text-stone-600">${s.body}</div>
          </div>
        </section>`).join('')}
    </div>

    <div class="mt-8 flex flex-wrap gap-3">
      <a class="btn btn-outline" href="/privacy">${esc(t('Read the privacy policy'))}</a>
      <a class="btn btn-ghost" href="/about">${esc(t('About AgriNova'))}</a>
    </div>
  </div>`;
}
