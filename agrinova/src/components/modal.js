// Accessible dialogs: confirm, prompt and a full form modal with validation.
// Every dialog is labelled, traps Tab, closes on Escape and restores focus.
import { icon } from '../utils/icons.js';
import { esc } from '../utils/dom.js';
import { applyFieldErrors } from './forms.js';
import { t } from '../services/language.js';

let openCount = 0;
let seq = 0;
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function mountModal(html, { wide = false, onClose = null } = {}) {
  const previousFocus = document.activeElement;
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `<div class="modal-panel ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">${html}</div>`;
  document.body.appendChild(backdrop);
  document.body.style.overflow = 'hidden';
  openCount++;

  const panel = backdrop.querySelector('.modal-panel');
  const title = panel.querySelector('[data-modal-title]');
  if (title) {
    const id = `modal-title-${++seq}`;
    title.id = id;
    panel.setAttribute('aria-labelledby', id);
  } else {
    panel.setAttribute('aria-label', t('Dialog'));
  }

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKey);
    backdrop.remove();
    openCount = Math.max(0, openCount - 1);
    if (!openCount) document.body.style.overflow = '';
    if (previousFocus && typeof previousFocus.focus === 'function') previousFocus.focus();
    onClose?.();
  };

  const onKey = (event) => {
    if (event.key === 'Escape') { event.preventDefault(); close(); return; }
    if (event.key !== 'Tab') return;
    const items = [...panel.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  };

  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop || event.target.closest('[data-modal-close]')) close();
  });
  document.addEventListener('keydown', onKey);

  const initial = panel.querySelector('input, select, textarea') || panel.querySelector(FOCUSABLE);
  requestAnimationFrame(() => initial?.focus());

  return { backdrop, close, panel };
}

export { mountModal };

export function confirmDialog({ title, message, confirmText = t('Confirm'), danger = false }) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => { if (!settled) { settled = true; resolve(value); } };
    const { backdrop, close } = mountModal(`
      <div class="modal-head"><div><h2 class="card-title" style="font-size:17px" data-modal-title>${esc(title)}</h2></div>
        <button class="icon-btn" data-modal-close aria-label="${esc(t('Close dialog'))}">${icon('x')}</button></div>
      <div class="modal-body"><p class="text-[14px] text-stone-600 leading-relaxed">${esc(message)}</p></div>
      <div class="modal-foot">
        <button class="btn btn-ghost" data-modal-close>${esc(t('Cancel'))}</button>
        <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-confirm>${esc(confirmText)}</button>
      </div>`, { onClose: () => finish(false) });
    backdrop.querySelector('[data-confirm]').addEventListener('click', () => { finish(true); close(); });
  });
}

export function promptDialog({ title, label, placeholder = '', confirmText = t('Save'), danger = false, required = false }) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => { if (!settled) { settled = true; resolve(value); } };
    const { backdrop, close, panel } = mountModal(`
      <div class="modal-head"><h2 class="card-title" style="font-size:17px" data-modal-title>${esc(title)}</h2>
        <button class="icon-btn" data-modal-close aria-label="${esc(t('Close dialog'))}">${icon('x')}</button></div>
      <div class="modal-body">
        <div class="field">
          <label class="label" for="prompt-input">${esc(label)} ${required ? '<span class="req" aria-hidden="true">*</span>' : ''}</label>
          <textarea class="textarea" id="prompt-input" placeholder="${esc(placeholder)}" aria-describedby="prompt-error"></textarea>
          <div class="err hidden" id="prompt-error" data-prompt-error role="alert"></div>
        </div>
      </div>
      <div class="modal-foot">
        <button class="btn btn-ghost" data-modal-close>${esc(t('Cancel'))}</button>
        <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-save>${esc(confirmText)}</button>
      </div>`, { onClose: () => finish(null) });
    const input = panel.querySelector('#prompt-input');
    const error = panel.querySelector('[data-prompt-error]');
    panel.querySelector('[data-save]').addEventListener('click', () => {
      if (required && !input.value.trim()) {
        input.setAttribute('aria-invalid', 'true');
        error.textContent = t('Please write a short note.');
        error.classList.remove('hidden');
        input.focus();
        return;
      }
      finish(input.value.trim());
      close();
    });
  });
}

// ---------------------------------------------------------------- form modal
/* openFormModal({
     title, subtitle, bodyHtml, submitText, schema, wide,
     onSubmit(values, helpers)   -> may throw; the modal stays open on error
   })
   Names inside bodyHtml must be unique. Checkbox groups are read as arrays. */
export function openFormModal({ title, subtitle = '', bodyHtml, submitText = t('Save'), schema = {}, wide = false, onSubmit }) {
  const { close, panel } = mountModal(`
    <form novalidate>
      <div class="modal-head">
        <div><h2 class="card-title" style="font-size:17px" data-modal-title>${esc(title)}</h2>${subtitle ? `<p class="card-sub">${esc(subtitle)}</p>` : ''}</div>
        <button type="button" class="icon-btn" data-modal-close aria-label="${esc(t('Close dialog'))}">${icon('x')}</button>
      </div>
      <div class="modal-body">${bodyHtml}<div class="err hidden" data-form-error role="alert"></div></div>
      <div class="modal-foot">
        <button type="button" class="btn btn-ghost" data-modal-close>${esc(t('Cancel'))}</button>
        <button type="submit" class="btn btn-primary" data-submit>${esc(submitText)}</button>
      </div>
    </form>`, { wide });

  const form = panel.querySelector('form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const values = {};
    new FormData(form).forEach((v, k) => {
      if (k in values) values[k] = [].concat(values[k], v);
      else values[k] = v;
    });
    form.querySelectorAll('input[type="checkbox"]').forEach((box) => {
      if (!box.name) return;
      if (!Array.isArray(values[box.name])) values[box.name] = [];
      if (box.checked && !values[box.name].includes(box.value)) values[box.name].push(box.value);
      if (!box.checked) values[box.name] = values[box.name].filter((v) => v !== box.value);
    });

    const errors = {};
    for (const [field, rules] of Object.entries(schema)) {
      for (const rule of rules) {
        const message = rule(values[field]);
        if (message) { errors[field] = message; break; }
      }
    }
    applyFieldErrors(form, errors);
    form.querySelector('[data-form-error]')?.classList.add('hidden');
    if (Object.keys(errors).length) return;

    const button = form.querySelector('[data-submit]');
    const original = button.innerHTML;
    button.disabled = true;
    button.innerHTML = `<span class="spinner" aria-hidden="true"></span> ${esc(t('Saving…'))}`;
    try {
      await onSubmit(values, { close, form });
      close();
    } catch (error) {
      const slot = form.querySelector('[data-form-error]');
      if (slot) { slot.textContent = error.message ?? t('Could not save.'); slot.classList.remove('hidden'); }
      button.disabled = false;
      button.innerHTML = original;
    }
  });
  return { close };
}
