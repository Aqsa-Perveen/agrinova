// Terms of use for Stage 2: a real accounts-and-records backend, but still no
// payments or legally binding trading.
import { icon } from '../../utils/icons.js';

const LAST_UPDATED = '7 December 2026';

const SECTIONS = [
  {
    title: '1. What AgriNova is',
    body: `
      <p>
        AgriNova is a farm-to-market platform for Pakistani agriculture. It brings crop advice,
        harvest records, a marketplace, storage and transport booking into one place. It is not a
        trading company, a broker or a licensed warehousing operator, and it does not act as an
        agent for either side of a deal.
      </p>`,
  },
  {
    title: '2. Accounts and sample data',
    body: `
      <p>
        You can create a real account. The demo accounts and part of the marketplace are seeded
        sample data, clearly the same examples across environments; real records you create sit
        alongside them. A published listing is an offer by the farmer to negotiate, not a binding
        contract, and an inquiry is an invitation to talk.
      </p>`,
  },
  {
    title: '3. No payments',
    body: `
      <p>
        AgriNova does not process money. There is no checkout, escrow or commission. Prices in PKR
        are set by the parties and shown for information. Do not send payment based only on a screen
        from this platform; agree terms directly and verify the other party.
      </p>`,
  },
  {
    title: '4. Your account',
    body: `
      <p>
        Keep your password private and use at least 8 characters. You are responsible for activity
        under your account. Provider registrations and every service listing are reviewed by an
        administrator before they go live, and can be paused or removed.
      </p>`,
  },
  {
    title: '5. Agricultural guidance',
    body: `
      <p>
        The crop advisor compares soil, water, weather and land inputs against published reference
        ranges. It is general information, not agronomic, financial or legal advice. Yields, prices
        and weather vary; confirm any decision with your local agriculture extension office before
        acting on it.
      </p>`,
  },
  {
    title: '6. Acceptable use',
    body: `
      <p>Please do not use the site to:</p>
      <ul>
        <li>post unlawful, abusive or misleading content;</li>
        <li>impersonate a real farmer, buyer or business;</li>
        <li>attempt to break, overload or reverse-engineer the service;</li>
        <li>scrape data for commercial use or harvest personal contact details.</li>
      </ul>`,
  },
  {
    title: '7. Availability and warranty',
    body: `
      <p>
        The service is provided “as is”, without warranties of any kind. It may change, break or be
        taken offline for maintenance. We are not liable for losses arising from use of the platform
        or from a deal agreed between users.
      </p>`,
  },
  {
    title: '8. Content and brand',
    body: `
      <p>
        The AgriNova name, emblem, interface and written content belong to the project. Photographs
        are used with permission for the platform. Please do not reuse the branding to represent a
        real trading business.
      </p>`,
  },
  {
    title: '9. Changes',
    body: `
      <p>
        These terms may be updated as the platform grows. The date at the top of this page shows the
        current version.
      </p>`,
  },
  {
    title: '10. Contact',
    body: `
      <p>
        Questions about these terms: <a class="link" href="mailto:hello@agrinova.pk">hello@agrinova.pk</a>.
      </p>`,
  },
];

export async function render() {
  return `
  <div class="max-w-[820px] mx-auto px-6 pt-14 pb-20">
    <span class="eyebrow" style="color:#1B7038;background:#EDF7EF;border-color:#CBEBCC">${icon('file')} Terms of use</span>
    <h1 class="display text-[clamp(30px,4.5vw,44px)] mt-4">The rules, in plain words.</h1>
    <p class="lead mt-4">
      What this platform is, what it is not, and what you can expect from it. Last updated
      ${LAST_UPDATED}.
    </p>

    <div class="mt-8 space-y-4">
      ${SECTIONS.map((s) => `
        <section class="card">
          <div class="card-body">
            <h2 class="text-[17px] font-extrabold text-forest font-body">${s.title}</h2>
            <div class="policy-body mt-2 text-[14px] leading-relaxed text-stone-600">${s.body}</div>
          </div>
        </section>`).join('')}
    </div>

    <div class="mt-8 flex flex-wrap gap-3">
      <a class="btn btn-outline" href="/privacy">Read the privacy policy</a>
      <a class="btn btn-ghost" href="/about">About AgriNova</a>
    </div>
  </div>`;
}
