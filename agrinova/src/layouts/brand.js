// The AgriNova lockup. The emblem and the wordmark both link to the homepage.
// The tagline comes from the language service, so the header follows the switch.
import { esc } from '../utils/dom.js';

export function logoMark(tagline = 'Grow Smart • Farm Better') {
  return `
  <a href="/" class="flex items-center gap-2.5 no-underline group">
    <img src="/agrinova-emblem.svg" alt="" width="36" height="36" class="transition-transform duration-300 group-hover:rotate-6" />
    <span class="leading-none">
      <span class="brand-word" style="color:#123D2A">Agri<span style="color:#1B7038">Nova</span></span>
      <span class="brand-tag" style="color:#56665C">${esc(tagline)}</span>
    </span>
  </a>`;
}

export const LOGO_MARK = logoMark();
export const logo = logoMark;
