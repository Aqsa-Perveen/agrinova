// Toasts are announced by screen readers through a persistent live region.
// Error toasts are assertive (role="alert"), everything else is polite.
import { icon } from '../utils/icons.js';
import { esc } from '../utils/dom.js';
import { t } from '../services/language.js';

const ICONS = { success: 'check', error: 'alert', info: 'info' };
let stack = null;

function ensureStack() {
  if (stack && document.body.contains(stack)) return stack;
  stack = document.createElement('div');
  stack.className = 'toast-stack';
  stack.setAttribute('role', 'status');
  stack.setAttribute('aria-live', 'polite');
  stack.setAttribute('aria-atomic', 'false');
  stack.setAttribute('aria-relevant', 'additions');
  document.body.appendChild(stack);
  return stack;
}

// Create the live region before the first message so it is announced.
export function initToasts() {
  ensureStack();
}

export function showToast(message, tone = 'success') {
  const region = ensureStack();
  const el = document.createElement('div');
  el.className = `toast ${tone}`;
  el.setAttribute('role', tone === 'error' ? 'alert' : 'status');
  el.innerHTML = `<span class="text-brand-700 mt-0.5" aria-hidden="true">${icon(ICONS[tone] ?? 'info', 'w-4 h-4')}</span><span class="leading-snug">${esc(message)}</span>`;
  region.appendChild(el);
  setTimeout(() => {
    el.classList.add('leaving');
    setTimeout(() => el.remove(), 220);
  }, 4200);
}

export const toastError = (error) => showToast(error?.message ?? t('Something went wrong.'), 'error');
