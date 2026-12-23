// Responsive data table + row action buttons.
import { esc } from '../utils/dom.js';

export const actionButtons = (items) => `
  <div class="table-actions">
    ${items.filter(Boolean).map((a) => `
      <button class="btn btn-sm ${a.tone === 'primary' ? 'btn-primary' : a.tone === 'danger' ? 'btn-danger' : 'btn-outline'}"
        data-action="${esc(a.action)}" data-id="${esc(a.id)}" ${a.disabled ? 'disabled' : ''} ${a.extra ? `data-extra="${esc(a.extra)}"` : ''}>${esc(a.label)}</button>`).join('')}
  </div>`;

export function dataTable({ columns, rows, emptyHtml = '', rowKey = (r, i) => r.id ?? i }) {
  if (!rows.length) return emptyHtml;
  return `
  <div class="table-wrap">
    <table class="data">
      <thead><tr>${columns.map((c) => `<th>${c.label}</th>`).join('')}</tr></thead>
      <tbody>
        ${rows.map((row, i) => `<tr data-key="${esc(rowKey(row, i))}">${columns.map((c) => `<td>${c.render(row)}</td>`).join('')}</tr>`).join('')}
      </tbody>
    </table>
  </div>`;
}
