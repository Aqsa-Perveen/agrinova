// Field validation rules. Each rule returns an error message or ''.
export const v = {
  required: (msg = 'This field is required') => (value) =>
    Array.isArray(value) ? (value.length ? '' : msg) : (String(value ?? '').trim() ? '' : msg),
  email: (msg = 'Enter a valid email address') => (value) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(value ?? '').trim()) ? '' : msg,
  minLength: (n, msg) => (value) => (String(value ?? '').trim().length >= n ? '' : msg ?? `Use at least ${n} characters`),
  number: ({ min = -Infinity, max = Infinity, msg } = {}) => (value) => {
    const n = Number(value);
    if (String(value ?? '').trim() === '' || !Number.isFinite(n)) return msg ?? 'Enter a number';
    if (n < min) return msg ?? `Must be ${min} or more`;
    if (n > max) return msg ?? `Must be ${max} or less`;
    return '';
  },
  positive: (msg = 'Enter a number greater than zero') => (value) => {
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? '' : msg;
  },
  phone: (msg = 'Enter a valid Pakistani mobile number') => (value) =>
    /^03\d{2}[- ]?\d{7}$/.test(String(value ?? '').trim()) ? '' : msg,
  dateNotPast: (msg = 'Choose today or a future date') => (value) => {
    if (!value) return 'Choose a date';
    const picked = new Date(`${value}T00:00:00`).getTime();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return picked >= today.getTime() ? '' : msg;
  },
};

export function validate(data, schema) {
  const errors = {};
  for (const [field, rules] of Object.entries(schema)) {
    for (const rule of rules) {
      const message = rule(data[field]);
      if (message) { errors[field] = message; break; }
    }
  }
  return errors;
}

export const hasErrors = (errors) => Object.keys(errors).length > 0;
