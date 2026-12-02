// Terms of use for the Stage 2 demo: an honest description of what the site
// promises (very little commercially) and what it does not.
import { icon } from '../../utils/icons.js';

const LAST_UPDATED = '30 November 2026';

const SECTIONS = [
  {
    title: '1. What AgriNova is',
    body: `
      <p>
        AgriNova is a demonstration of a farm-to-market platform for Pakistani agriculture. It
        shows how crop advice, harvest records, a marketplace, storage and transport booking could
        work together. It is not a trading company, a broker or a licensed warehousing operator.
      </p>`,
  },
  {
    title: '2. Sample data, not real offers',
    body: `
      <p>
        Every farmer, buyer, listing, price, capacity and booking shown here is sample data created
        to demonstrate the interface. Nothing on the marketplace is a real offer to sell, and no
        inquiry creates a contract between anyone.
      </p>`,
  },
  {
    title: '3. No payments',
    body: `
      <p>
        The demo does not process money. There is no checkout, no escrow and no commission. Prices
        shown in PKR are illustrative. Do not send payment to anyone based on a screen from this
        demo.
      </p>`,
  },
  {
    title: '4. Your account',
    body: `
      <p>
        Accounts are simulated and stored in your browser. Use a demo account or a throwaway email,
        and never a password you use elsewhere. You are responsible for what is entered on your own
        device.
      </p>`,
  },
  {
    title: '5. Agricultural guidance',
    body: `
      <p>
        The crop advisor compares soil, water, weather and land inputs against published reference
        ranges. It is general information for demonstration, not agronomic, financial or legal
        advice. Yields, prices and weather vary; confirm any decision with your local agriculture
        extension office before acting on it.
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
        <li>scrape the sample data for commercial use.</li>
      </ul>`,
  },
  {
    title: '7. Availability and warranty',
    body: `
      <p>
        The site is provided “as is”, without warranties of any kind. It may change, break or be
        taken offline at any time, and data stored in your browser may be lost when you clear it or
        change device. We are not liable for losses arising from use of this demo.
      </p>`,
  },
  {
    title: '8. Content and brand',
    body: `
      <p>
        The AgriNova name, emblem, interface and written content belong to the project. Photographs
        are used for demonstration. Please do not reuse the branding to represent a real trading
        business.
      </p>`,
  },
  {
    title: '9. Changes',
    body: `
      <p>
        These terms will be rewritten when a real backend, accounts and transactions are added.
        The date at the top of this page shows the current version.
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
    <h1 class="display text-[clamp(30px,4.5vw,44px)] mt-4">A demo, described plainly.</h1>
    <p class="lead mt-4">
      What this site is, what it is not, and what you can expect from it. Last updated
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
