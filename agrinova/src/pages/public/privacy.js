// Privacy policy. Written to match what the app actually does at Stage 2:
// everything lives in this browser, there is no server and no tracking.
import { icon } from '../../utils/icons.js';

const LAST_UPDATED = '30 November 2026';

const SECTIONS = [
  {
    title: 'The short version',
    body: `
      <p>
        AgriNova does not have a server yet. Everything you enter — your account details, harvests,
        listings, inquiries and bookings — is saved in this browser's local storage, on your own
        device. It is not sent anywhere and we cannot see it.
      </p>`,
  },
  {
    title: 'What is stored, and where',
    body: `
      <p>When you use the demo, the following is kept in your browser:</p>
      <ul>
        <li>the account you create or sign in with (name, email, phone, district, role);</li>
        <li>harvest records, marketplace listings and service listings you add;</li>
        <li>inquiries, bookings, notifications and activity entries;</li>
        <li>photos you attach, which stay on this device;</li>
        <li>small preferences such as your last selected filters.</li>
      </ul>
      <p>
        Clearing this site's data in your browser settings, or pressing <strong>Reset demo data</strong>
        in Settings, deletes all of it permanently. There is no copy on our side to restore from.
      </p>`,
  },
  {
    title: 'What we do not do',
    body: `
      <ul>
        <li>No analytics, advertising or tracking scripts.</li>
        <li>No cookies are set by the application.</li>
        <li>No third-party requests: fonts, photographs and icons are served from this site.</li>
        <li>No data is sold, shared or transferred to anyone.</li>
      </ul>`,
  },
  {
    title: 'Accounts and passwords',
    body: `
      <p>
        Sign-in is simulated. The demo accounts are sample records and no password is checked
        against a real user directory. Please never enter a password you use anywhere else.
      </p>`,
  },
  {
    title: 'Offline storage',
    body: `
      <p>
        The site installs a service worker so the pages you have visited keep working without a
        connection. That cache holds the site's own files — HTML, CSS, JavaScript, fonts and
        images — not personal information.
      </p>`,
  },
  {
    title: 'Your choices',
    body: `
      <p>
        Because the data is yours and on your device, you are in control: export nothing, delete
        nothing, or delete everything by clearing site data. When a real backend arrives, this page
        will be replaced with a policy that describes it, including how to request deletion of an
        account.
      </p>`,
  },
  {
    title: 'Children',
    body: `
      <p>
        AgriNova is a business tool for farmers, buyers and service providers. It is not intended
        for children under 13.
      </p>`,
  },
  {
    title: 'Contact',
    body: `
      <p>
        Questions about privacy can be sent to
        <a class="link" href="mailto:hello@agrinova.pk">hello@agrinova.pk</a>.
      </p>`,
  },
];

export async function render() {
  return `
  <div class="max-w-[820px] mx-auto px-6 pt-14 pb-20">
    <span class="eyebrow" style="color:#1B7038;background:#EDF7EF;border-color:#CBEBCC">${icon('lock')} Privacy</span>
    <h1 class="display text-[clamp(30px,4.5vw,44px)] mt-4">Your data stays on your device.</h1>
    <p class="lead mt-4">
      This policy describes exactly what the AgriNova demo stores, where it is kept and what it
      never does. Last updated ${LAST_UPDATED}.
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
      <a class="btn btn-outline" href="/terms">Read the terms of use</a>
      <a class="btn btn-ghost" href="/about">About AgriNova</a>
    </div>
  </div>`;
}
