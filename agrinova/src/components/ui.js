// Reusable pieces of interface used on every page.
import { icon } from '../utils/icons.js';
import { esc } from '../utils/dom.js';
import { TONE } from '../config/constants.js';
import { initials } from '../utils/format.js';
import { picture } from '../utils/media.js';
import { videoToggle } from './bgVideo.js';
import { t } from '../services/language.js';

export const avatar = (name, cls = '') => `<span class="avatar ${cls}">${esc(initials(name))}</span>`;

export const statusBadge = (status, label) => {
  const tone = TONE[status] ?? 'stone';
  return `<span class="badge badge-${tone}">${esc(label ?? String(status ?? '').replace(/_/g, ' '))}</span>`;
};

export function pageHeader({ eyebrow, title, subtitle, photo, video = '', actionsHtml = '', stats = [] }) {
  return `
  <header class="page-hero reveal" ${video ? 'data-video-panel' : ''}>
    ${photo ? picture(photo, { alt: '', className: 'hero-photo', sizes: '100vw', loading: 'eager', fetchpriority: 'high' }) : ''}
    ${video ? '<video class="page-video" data-bg-video muted loop playsinline preload="none" tabindex="-1" aria-hidden="true"></video>' : ''}
    <div class="hero-body">
      ${eyebrow ? `<span class="eyebrow">${icon('leaf')} ${esc(eyebrow)}</span>` : ''}
      <h1 class="hero-title">${esc(title)}</h1>
      ${subtitle ? `<p class="hero-sub">${subtitle}</p>` : ''}
      ${actionsHtml ? `<div class="hero-actions">${actionsHtml}</div>` : ''}
      ${stats.length ? `<div class="hero-stats">${stats.map((s) => `
        <div class="hero-stat"><div class="v" data-count="${Number(s.value) || 0}">${esc(s.display ?? s.value)}</div><div class="k">${esc(s.label)}</div></div>`).join('')}</div>` : ''}
    </div>
    ${video ? videoToggle() : ''}
  </header>`;
}

export function statCard({ label, value, icon: iconName = 'trend', hint = '', href = '', tone = '' }) {
  const body = `
    <div class="stat-top">
      <span class="stat-ico ${tone}">${icon(iconName)}</span>
      ${href ? `<span class="text-stone-300">${icon('arrowUpRight', 'w-4 h-4')}</span>` : ''}
    </div>
    <div class="stat-val" data-count="${Number(value) || 0}">${esc(value)}</div>
    <div class="stat-lab">${esc(label)}</div>
    ${hint ? `<div class="stat-hint">${esc(hint)}</div>` : ''}`;
  return href
    ? `<a class="card card-hover stat block no-underline" href="${esc(href)}">${body}</a>`
    : `<div class="card stat">${body}</div>`;
}

export function sectionCard({ title, subtitle = '', actionsHtml = '', bodyHtml = '', padded = true, cls = '' }) {
  return `
  <section class="card ${cls}">
    ${title ? `<div class="card-head">
      <div><h2 class="card-title">${esc(title)}</h2>${subtitle ? `<p class="card-sub">${esc(subtitle)}</p>` : ''}</div>
      ${actionsHtml ? `<div class="card-actions flex flex-wrap items-center justify-end gap-2">${actionsHtml}</div>` : ''}
    </div>` : ''}
    <div class="${padded ? 'card-body' : ''}">${bodyHtml}</div>
  </section>`;
}

export function banner({ tone = 'green', title, text, iconName = 'info', actionHtml = '' }) {
  const map = {
    green: 'bg-brand-50 border-brand-200 text-brand-900',
    amber: 'bg-[#FEF7E4] border-[#F5E3B0] text-[#7A5510]',
    red: 'bg-[#FDEDE9] border-[#F6D5CD] text-[#8E2E1D]',
    blue: 'bg-[#EDF4FE] border-[#D2E4FA] text-[#1D4F86]',
  };
  return `
  <div class="flex items-start gap-3 rounded-2xl border px-4 py-3 ${map[tone] ?? map.green}">
    <span class="mt-0.5">${icon(iconName)}</span>
    <div class="min-w-0 flex-1">
      <div class="text-[13px] font-extrabold">${esc(title)}</div>
      ${text ? `<div class="text-[12px] mt-0.5 leading-relaxed">${esc(text)}</div>` : ''}
    </div>
    ${actionHtml ? `<div class="shrink-0">${actionHtml}</div>` : ''}
  </div>`;
}

export function emptyState({ icon: iconName = 'inbox', title, text = '', actionHtml = '' }) {
  return `
  <div class="empty">
    <div class="empty-ico" aria-hidden="true">${icon(iconName)}</div>
    <h2>${esc(title)}</h2>
    ${text ? `<p>${esc(text)}</p>` : ''}
    ${actionHtml}
  </div>`;
}

// A group of filter buttons: real buttons with aria-pressed, no fake tab semantics.
export function tabs(items, active, label = t('Filters')) {
  return `<div class="tabs" role="group" aria-label="${esc(label)}">${items.map((t) => `
    <button class="tab ${t.value === active ? 'active' : ''}" data-tab="${esc(t.value)}" aria-pressed="${t.value === active}">
      ${esc(t.label)}${t.count !== undefined ? `<span class="n">${esc(t.count)}</span>` : ''}
    </button>`).join('')}</div>`;
}

export const photoTile = ({ src, title, text, href = '', tall = false }) => `
  <a href="${esc(href)}" class="photo-tile block ${tall ? 'sm:min-h-[240px]' : ''}">
    ${picture(src, { alt: title, sizes: '(min-width: 1024px) 25vw, 50vw' })}
    <span class="cap"><strong>${esc(title)}</strong><span>${esc(text)}</span></span>
  </a>`;

export const progressBar = (value, total, tone = 'green') => {
  const pct = total > 0 ? Math.min(100, Math.round((value / total) * 100)) : 0;
  const colours = { green: 'bg-brand-500', gold: 'bg-gold', blue: 'bg-[#3B7BBF]', red: 'bg-[#C2452D]' };
  return `<div class="h-2 w-full rounded-full bg-[#EDF0E8] overflow-hidden"><div class="h-full rounded-full ${colours[tone] ?? colours.green}" style="width:${pct}%"></div></div>`;
};

export const loadingSkeleton = () => `
  <div class="page space-y-5" role="status" aria-label="${t('Loading page content')}">
    <div class="skeleton" style="height:190px"></div>
    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      ${'<div class="skeleton" style="height:104px"></div>'.repeat(4)}
    </div>
    <div class="skeleton" style="height:260px"></div>
  </div>`;

export const metaRow = (label, value) => `
  <div class="flex items-start justify-between gap-3 py-2 border-b border-[#F0F2EC] last:border-0">
    <span class="text-[12px] text-stone-500">${esc(label)}</span>
    <span class="text-[13px] font-semibold text-forest text-right">${value}</span>
  </div>`;

export const hintList = (items, iconName = 'check') => `
  <ul class="space-y-2">${items.map((text) => `
    <li class="flex items-start gap-2 text-[13px] text-stone-600">
      <span class="text-brand-600 mt-0.5">${icon(iconName, 'w-4 h-4')}</span><span>${text}</span>
    </li>`).join('')}</ul>`;
