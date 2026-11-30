// Tiny DOM helpers. Pages build HTML strings, then attach one delegated listener.

export const esc = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const on = (root, event, selector, handler) => {
  root.addEventListener(event, (e) => {
    const el = e.target.closest(selector);
    if (el && root.contains(el)) handler(e, el);
  });
};

export const countBy = (rows, keyFn) => rows.reduce((acc, row) => {
  const key = keyFn(row);
  acc[key] = (acc[key] ?? 0) + 1;
  return acc;
}, {});

export const groupBy = (rows, keyFn) => rows.reduce((acc, row) => {
  const key = keyFn(row);
  (acc[key] ??= []).push(row);
  return acc;
}, {});

export const debounce = (fn, ms = 220) => {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
};

export const formValues = (form) => Object.fromEntries(new FormData(form).entries());
export const checkedValues = (form, name) => new FormData(form).getAll(name);
