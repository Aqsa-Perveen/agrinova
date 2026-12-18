// Per-page SEO: unique title, description, canonical, Open Graph and Twitter
// tags. URLs are real paths, so canonical links are normal absolute URLs.
import { getLanguage } from '../services/language.js';

// Change this one constant when the site gets its real domain.
export const SITE_URL = 'https://agrinova.pk';
export const DEFAULT_OG_IMAGE = `${SITE_URL}/og-default.jpg`;
export const DEFAULT_DESCRIPTION = 'AgriNova connects Pakistani farmers, buyers, storage and transport providers with crop advice, harvest records, a live marketplace and verified logistics.';

export const META = {
  '/': {
    title: 'AgriNova — Grow Smart, Farm Better',
    description: 'Sell your harvest directly, book verified storage and transport, and get crop advice — a farm-to-market platform built for Pakistani farmers with no commission.',
  },
  '/marketplace': {
    title: 'Marketplace — graded crops from verified farms',
    description: 'Browse live wheat, rice, maize, cotton and fresh produce listings from verified Pakistani farmers. Filter by crop, district and price per kg.',
  },
  '/login': {
    title: 'Sign in',
    description: 'Sign in to your AgriNova farmer, buyer, storage, transport or administrator dashboard.',
  },
  '/register': {
    title: 'Create a free account',
    description: 'Join AgriNova free as a farmer, buyer, storage provider or transport provider. No commission on inquiries and administrator-verified providers.',
  },
  '/about': {
    title: 'About',
    description: 'Why AgriNova exists: crop advice, harvest records, a live marketplace and verified storage and transport for Pakistani farmers, with no commission on inquiries.',
  },
  '/privacy': {
    title: 'Privacy',
    description: 'What the AgriNova demo stores, where it is kept, and what it never does. Accounts and records live on the AgriNova server; a short-lived access token stays in memory and a rotating refresh token is kept in an httpOnly cookie.',
  },
  '/terms': {
    title: 'Terms of use',
    description: 'The terms that apply to AgriNova: sample data, simulated accounts, no payments and no warranty.',
  },
  '/404': {
    title: 'Page not found',
    description: 'The page you were looking for does not exist. Browse the AgriNova marketplace or return to the homepage.',
    noindex: true,
  },
  '/offline': {
    title: 'You are offline',
    description: 'AgriNova needs a connection for live listings. Your saved data stays in this browser.',
    noindex: true,
  },
};

export const canonicalFor = (path = '/') => {
  const clean = (path.split('?')[0] || '/').replace(/\/+$/, '');
  return clean ? `${SITE_URL}${clean}` : `${SITE_URL}/`;
};

function upsert(selector, tag, attrs) {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement(tag);
    document.head.appendChild(el);
  }
  Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
  return el;
}

function setNamed(name, content) {
  if (!content) return;
  upsert(`meta[name="${name}"]`, 'meta', { name, content });
}

function setProperty(property, content) {
  if (!content) return;
  upsert(`meta[property="${property}"]`, 'meta', { property, content });
}

export function applyMeta({ path = '/', title, description, image, noindex = false, type = 'website' } = {}) {
  const section = path.startsWith('/register') ? '/register' : path;
  const preset = META[section] ?? META[path] ?? {};
  const pageTitle = title || preset.title || 'AgriNova';
  const finalTitle = /AgriNova/.test(pageTitle) ? pageTitle : `${pageTitle} — AgriNova`;
  const desc = description || preset.description || DEFAULT_DESCRIPTION;
  const url = canonicalFor(path);
  const ogImage = image ? (String(image).startsWith('/') ? `${SITE_URL}${image}` : image) : DEFAULT_OG_IMAGE;
  const index = noindex || preset.noindex;

  document.title = finalTitle;
  setNamed('description', desc);
  upsert('link[rel="canonical"]', 'link', { rel: 'canonical', href: url });
  setNamed('robots', index ? 'noindex, follow' : 'index, follow, max-image-preview:large');

  setProperty('og:site_name', 'AgriNova');
  setProperty('og:type', type);
  setProperty('og:locale', getLanguage() === 'ur' ? 'ur_PK' : 'en_PK');
  setProperty('og:title', finalTitle);
  setProperty('og:description', desc);
  setProperty('og:url', url);
  setProperty('og:image', ogImage);
  setProperty('og:image:width', '1200');
  setProperty('og:image:height', '630');

  setNamed('twitter:card', 'summary_large_image');
  setNamed('twitter:title', finalTitle);
  setNamed('twitter:description', desc);
  setNamed('twitter:image', ogImage);
}
