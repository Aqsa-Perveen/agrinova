// Privacy policy for Stage 2. Written to match what the app actually does now:
// accounts and records live on the AgriNova server, sessions use a cookie, and
// photos are uploaded to the server.
import { icon } from '../../utils/icons.js';

const LAST_UPDATED = '7 December 2026';

const SECTIONS = [
  {
    title: 'The short version',
    body: `
      <p>
        AgriNova now has a server. The account details, harvests, listings, inquiries and bookings
        you create are saved in the platform's database so that they follow you across devices and
        can be seen by the other side of a deal. We do not run advertising, analytics or tracking
        scripts.
      </p>`,
  },
  {
    title: 'What is stored, and where',
    body: `
      <p>On the server, against your account:</p>
      <ul>
        <li>your name, email, phone, role, district and business details;</li>
        <li>harvest records and marketplace prices you publish;</li>
        <li>storage and transport listings, including capacity and pricing;</li>
        <li>inquiries, bookings, notifications and the admin activity log;</li>
        <li>photos you upload, stored as image files on the server;</li>
        <li>your notification preferences.</li>
      </ul>
      <p>
        Your password is stored only as a bcrypt hash. Contact phone numbers are shown to the other
        party only after a deal is accepted (an accepted inquiry or an accepted booking).
      </p>`,
  },
  {
    title: 'Cookies and sessions',
    body: `
      <p>
        Signing in sets one httpOnly cookie that holds a refresh token; it is not readable by
        JavaScript. The short-lived access token is kept in page memory only. Signing out revokes
        the refresh token on the server and clears the cookie. There are no advertising or
        third-party cookies.
      </p>`,
  },
  {
    title: 'What we do not do',
    body: `
      <ul>
        <li>No analytics, advertising or tracking scripts.</li>
        <li>No selling, renting or sharing of personal data with third parties.</li>
        <li>No third-party font, image or script requests from the application.</li>
      </ul>`,
  },
  {
    title: 'Accounts and passwords',
    body: `
      <p>
        Passwords must be at least 8 characters and are hashed before they are stored; nobody at
        AgriNova can read them. Repeated wrong sign-ins temporarily lock the account. Demo accounts
        use a published demo password and contain sample data only.
      </p>`,
  },
  {
    title: 'Offline cache',
    body: `
      <p>
        The site installs a service worker so pages you have visited keep working without a
        connection. That cache holds the site's own files — HTML, CSS, JavaScript, fonts and
        images. API responses and uploaded photos are deliberately excluded, so live data is never
        served from an old cache.
      </p>`,
  },
  {
    title: 'Your choices',
    body: `
      <p>
        You can correct your profile at any time, change your password in Settings, and ask for your
        account and its records to be deleted by writing to the address below. Administrators can
        take down a listing that breaks the rules.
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
        Questions about privacy or data deletion can be sent to
        <a class="link" href="mailto:hello@agrinova.pk">hello@agrinova.pk</a>.
      </p>`,
  },
];

export async function render() {
  return `
  <div class="max-w-[820px] mx-auto px-6 pt-14 pb-20">
    <span class="eyebrow" style="color:#1B7038;background:#EDF7EF;border-color:#CBEBCC">${icon('lock')} Privacy</span>
    <h1 class="display text-[clamp(30px,4.5vw,44px)] mt-4">What AgriNova keeps, and why.</h1>
    <p class="lead mt-4">
      This policy describes what the platform stores on its server, how a session works and what it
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
