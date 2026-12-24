// Language service: one switch for the whole app.
//
// The chosen language lives in localStorage, so it survives a reload and every
// navigation. `document.documentElement` gets `lang` and `dir`, which is what
// real RTL layout and screen readers need. Pages read text through `t()`.
import en from '../translations/en.js';
import ur from '../translations/ur.js';
import phrasesUr from '../translations/phrases.ur.js';

const STORAGE_KEY = 'agrinova.lang';
const DICTIONARIES = { en, ur };

export const LANGUAGES = [
  { code: 'en', label: 'English', nativeLabel: 'English', dir: 'ltr' },
  { code: 'ur', label: 'Urdu', nativeLabel: 'اردو', dir: 'rtl' },
];

const listeners = new Set();

function storage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function readStored() {
  const store = storage();
  const saved = store?.getItem(STORAGE_KEY);
  return saved && DICTIONARIES[saved] ? saved : 'en';
}

let current = readStored();

export const getLanguage = () => current;
export const getDirection = () => (current === 'ur' ? 'rtl' : 'ltr');
export const isRtl = () => getDirection() === 'rtl';
export const languageLabel = (code = current) => LANGUAGES.find((l) => l.code === code)?.nativeLabel ?? code;

function lookup(dictionary, key) {
  return String(key)
    .split('.')
    .reduce((node, part) => (node && typeof node === 'object' ? node[part] : undefined), dictionary);
}

// `t('key.path')` returns the value. `vars` fills `{name}` placeholders.
// Signed-in screens pass the English sentence as the key ("Sign in"); Urdu
// text for those sentences lives in phrases.ur.js. A missing Urdu key falls
// back to English, then to the key itself, so a half-finished dictionary never
// shows an empty label.
export function t(key, vars = null) {
  let value = lookup(DICTIONARIES[current], key);
  if (value === undefined && current !== 'en') value = phrasesUr[key];
  if (value === undefined) value = lookup(en, key);
  // An English sentence used as a key is already the English text; still fill
  // its placeholders.
  if (value === undefined) value = String(key);
  if (typeof value === 'string' && vars) {
    return value.replace(/\{(\w+)\}/g, (match, name) =>
      vars[name] === undefined ? match : String(vars[name]),
    );
  }
  return value;
}

// Put `lang` and `dir` on <html>. index.html does this early for the first
// paint; this call keeps it correct after every switch.
export function applyLanguage() {
  if (typeof document === 'undefined') return;
  const html = document.documentElement;
  html.lang = current === 'ur' ? 'ur' : 'en';
  html.dir = getDirection();
  html.dataset.lang = current;
  // Point the manifest at the Urdu copy so the installable app name and
  // direction follow the chosen language.
  const manifest = document.querySelector('link[rel="manifest"]');
  if (manifest) manifest.setAttribute('href', current === 'ur' ? '/manifest-ur.webmanifest' : '/manifest.webmanifest');
}

// Returns true when the language really changed, so the caller can re-render.
export function setLanguage(code) {
  const next = DICTIONARIES[code] ? code : 'en';
  const changed = next !== current;
  current = next;
  try {
    storage()?.setItem(STORAGE_KEY, next);
  } catch {
    // Private mode with storage blocked: the switch still works for this page.
  }
  applyLanguage();
  if (changed) listeners.forEach((fn) => { try { fn(next); } catch (error) { console.error(error); } });
  return changed;
}

export const onLanguageChange = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

applyLanguage();
