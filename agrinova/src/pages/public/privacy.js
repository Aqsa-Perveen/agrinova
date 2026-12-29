// Privacy policy for Stage 2. Written to match what the app actually does now:
// accounts and records live on the AgriNova server, sessions use a cookie, and
// photos are uploaded to the server.
// Every sentence goes through t(), so the policy follows the language switch.
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { t } from '../../services/language.js';

const LAST_UPDATED = '7 December 2026';

const para = (key) => `<p>${esc(t(key))}</p>`;
const bullets = (keys) => `<ul>${keys.map((k) => `<li>${esc(t(k))}</li>`).join('')}</ul>`;

function sections() {
  return [
    {
      title: t('The short version'),
      body: para('AgriNova now has a server. The account details, harvests, listings, inquiries and bookings you create are saved in the platform database so that they follow you across devices and can be seen by the other side of a deal. We do not run advertising, analytics or tracking scripts.'),
    },
    {
      title: t('What is stored, and where'),
      body: `${para('On the server, against your account:')}${bullets([
        'your name, email, phone, role, district and business details;',
        'harvest records and marketplace prices you publish;',
        'storage and transport listings, including capacity and pricing;',
        'inquiries, bookings, notifications and the admin activity log;',
        'photos you upload, stored as image files on the server;',
        'your notification preferences.',
      ])}${para('Your password is stored only as a bcrypt hash. Contact phone numbers are shown to the other party only after a deal is accepted (an accepted inquiry or an accepted booking).')}`,
    },
    {
      title: t('Cookies and sessions'),
      body: para('Signing in sets one httpOnly cookie that holds a refresh token; it is not readable by JavaScript. The short-lived access token is kept in page memory only. Signing out revokes the refresh token on the server and clears the cookie. There are no advertising or third-party cookies.'),
    },
    {
      title: t('What we do not do'),
      body: bullets([
        'No analytics, advertising or tracking scripts.',
        'No selling, renting or sharing of personal data with third parties.',
        'No third-party font, image or script requests from the application.',
      ]),
    },
    {
      title: t('Accounts and passwords'),
      body: para('Passwords must be at least 8 characters and are hashed before they are stored; nobody at AgriNova can read them. Repeated wrong sign-ins temporarily lock the account. You can change your password in Settings at any time.'),
    },
    {
      title: t('Offline cache'),
      body: para("The site installs a service worker so pages you have visited keep working without a connection. That cache holds the site's own files — HTML, CSS, JavaScript, fonts and images. API responses and uploaded photos are deliberately excluded, so live data is never served from an old cache."),
    },
    {
      title: t('Your choices'),
      body: para('You can correct your profile at any time, change your password in Settings, and ask for your account and its records to be deleted by writing to the address below. Administrators can take down a listing that breaks the rules.'),
    },
    {
      title: t('Children'),
      body: para('AgriNova is a business tool for farmers, buyers and service providers. It is not intended for children under 13.'),
    },
    {
      title: t('Contact'),
      body: `<p>${esc(t('Questions about privacy or data deletion can be sent to'))} <a class="link" href="mailto:hello@agrinova.pk">hello@agrinova.pk</a>.</p>`,
    },
  ];
}

export function meta() {
  return { title: t('Privacy'), path: '/privacy' };
}

export async function render() {
  return `
  <div class="max-w-[820px] mx-auto px-6 pt-14 pb-20">
    <span class="eyebrow" style="color:#1B7038;background:#EDF7EF;border-color:#CBEBCC">${icon('lock')} ${esc(t('Privacy'))}</span>
    <h1 class="display text-[clamp(30px,4.5vw,44px)] mt-4">${esc(t('What AgriNova keeps, and why.'))}</h1>
    <p class="lead mt-4">
      ${esc(t('This policy describes what the platform stores on its server, how a session works and what it never does. Last updated {date}.', { date: t(LAST_UPDATED) }))}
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
      <a class="btn btn-outline" href="/terms">${esc(t('Read the terms of use'))}</a>
      <a class="btn btn-ghost" href="/about">${esc(t('About AgriNova'))}</a>
    </div>
  </div>`;
}
