// Form field builders. Every field gets a label, help text and an error slot,
// and every control is linked to its helper and error text with aria-describedby.
import { esc } from '../utils/dom.js';
import { PROVINCES, districtsFor } from '../data/locations.js';
import { t } from '../services/language.js';

const key = (name) => String(name).replace(/[^a-zA-Z0-9_-]/g, '-');
export const hintId = (name) => `hint-${key(name)}`;
export const errorId = (name) => `err-${key(name)}`;

export const fieldError = (name) => `<div class="err hidden" id="${errorId(name)}" data-error-for="${esc(name)}" role="alert"></div>`;

const helpText = (name, help) => (help ? `<div class="hint" id="${hintId(name)}">${esc(help)}</div>` : '');

export function inputField({ name, label, type = 'text', value = '', required = false, placeholder = '', help = '', cls = '', attrs = '', min, max, step }) {
  const describedBy = [help ? hintId(name) : '', errorId(name)].filter(Boolean).join(' ');
  return `
  <div class="field ${cls}">
    <label class="label" for="f-${esc(key(name))}">${esc(label)} ${required ? '<span class="req" aria-hidden="true">*</span>' : ''}</label>
    <input class="input" id="f-${esc(key(name))}" name="${esc(name)}" type="${esc(type)}" value="${esc(value ?? '')}"
      ${placeholder ? `placeholder="${esc(placeholder)}"` : ''} ${required ? 'required' : ''}
      ${min !== undefined ? `min="${esc(min)}"` : ''} ${max !== undefined ? `max="${esc(max)}"` : ''} ${step !== undefined ? `step="${esc(step)}"` : ''}
      aria-describedby="${describedBy}" ${attrs} />
    ${helpText(name, help)}
    ${fieldError(name)}
  </div>`;
}

export function selectField({ name, label, options, value = '', required = false, cls = '', help = '', includeBlank = true, blankLabel = t('Select…') }) {
  // Option text goes through t() so lists switch to Urdu with the rest of the page.
  const list = options.map((o) => (typeof o === 'string' ? { value: o, label: t(o) } : { ...o, label: t(o.label) }));
  const describedBy = [help ? hintId(name) : '', errorId(name)].filter(Boolean).join(' ');
  return `
  <div class="field ${cls}">
    <label class="label" for="f-${esc(key(name))}">${esc(label)} ${required ? '<span class="req" aria-hidden="true">*</span>' : ''}</label>
    <select class="select" id="f-${esc(key(name))}" name="${esc(name)}" ${required ? 'required' : ''} aria-describedby="${describedBy}">
      ${includeBlank ? `<option value="">${esc(blankLabel)}</option>` : ''}
      ${list.map((o) => `<option value="${esc(o.value)}" ${String(o.value) === String(value) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}
    </select>
    ${helpText(name, help)}
    ${fieldError(name)}
  </div>`;
}

export function textareaField({ name, label, value = '', required = false, placeholder = '', rows = 3, cls = '', help = '' }) {
  const describedBy = [help ? hintId(name) : '', errorId(name)].filter(Boolean).join(' ');
  return `
  <div class="field ${cls}">
    <label class="label" for="f-${esc(key(name))}">${esc(label)} ${required ? '<span class="req" aria-hidden="true">*</span>' : ''}</label>
    <textarea class="textarea" id="f-${esc(key(name))}" name="${esc(name)}" rows="${rows}" ${placeholder ? `placeholder="${esc(placeholder)}"` : ''} ${required ? 'required' : ''} aria-describedby="${describedBy}">${esc(value ?? '')}</textarea>
    ${helpText(name, help)}
    ${fieldError(name)}
  </div>`;
}

export function checkboxGroup({ name, label, options, values = [], cls = '', columns = 'grid-cols-2', help = '', scroll = false }) {
  return `
  <div class="field ${cls}">
    <span class="label" id="group-${esc(key(name))}">${esc(label)}</span>
    <div class="grid gap-2 ${columns} ${scroll ? 'max-h-44 overflow-y-auto pe-1' : ''}" role="group" aria-labelledby="group-${esc(key(name))}">
      ${options.map((o) => {
        const opt = typeof o === 'string' ? { value: o, label: t(o) } : { ...o, label: t(o.label) };
        return `<label class="check">
          <input type="checkbox" name="${esc(name)}" value="${esc(opt.value)}" ${values.includes(opt.value) ? 'checked' : ''} />
          <span>${esc(opt.label)}</span>
        </label>`;
      }).join('')}
    </div>
    ${helpText(name, help)}
    ${fieldError(name)}
  </div>`;
}

export const provinceDistrictFields = ({ province = 'Punjab', district = '' } = {}) => `
  <div class="grid gap-4 sm:grid-cols-2">
    ${selectField({ name: 'province', label: t('Province'), options: Object.keys(PROVINCES), value: province, required: true })}
    ${selectField({ name: 'district', label: t('District'), options: districtsFor(province || 'Punjab'), value: district, required: true })}
  </div>`;

export const toggleField = ({ name, label, checked = false, help = '' }) => `
  <label class="flex items-start gap-3 rounded-xl border border-[#DCE4DA] bg-[#FCFDFB] px-3 py-2.5 cursor-pointer">
    <input type="checkbox" name="${esc(name)}" ${checked ? 'checked' : ''} class="mt-0.5" style="accent-color:#218C45;width:16px;height:16px" />
    <span><span class="block text-[13px] font-semibold text-forest">${esc(label)}</span>${help ? `<span class="block text-[12px] text-stone-500">${esc(help)}</span>` : ''}</span>
  </label>`;

// Show validation messages for one form: links each control to its error text,
// marks it invalid and moves focus to the first problem.
export function applyFieldErrors(form, errors = {}) {
  if (!form) return;
  form.querySelectorAll('[data-error-for]').forEach((el) => {
    el.textContent = '';
    el.classList.add('hidden');
  });
  form.querySelectorAll('[aria-invalid="true"]').forEach((el) => el.removeAttribute('aria-invalid'));

  Object.entries(errors).forEach(([field, message]) => {
    if (!message) return;
    const slot = form.querySelector(`[data-error-for="${field}"]`);
    if (slot) {
      slot.textContent = message;
      slot.classList.remove('hidden');
    }
    const input = form.querySelector(`[name="${field}"]`);
    if (!input) return;
    input.setAttribute('aria-invalid', 'true');
    const id = errorId(field);
    const ids = new Set((input.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean));
    ids.add(id);
    input.setAttribute('aria-describedby', [...ids].join(' '));
  });

  const first = form.querySelector('[aria-invalid="true"]');
  if (first && typeof first.focus === 'function') first.focus();
}

// Re-fill the district list when the province changes inside any form on the page.
export function bindProvinceDistrict(root) {
  const province = root.querySelector('select[name="province"]');
  const district = root.querySelector('select[name="district"]');
  if (!province || !district) return;
  province.addEventListener('change', () => {
    const list = districtsFor(province.value);
    district.innerHTML = `<option value="">${esc(t('Select…'))}</option>${list.map((d) => `<option value="${esc(d)}">${esc(t(d))}</option>`).join('')}`;
  });
}
