// Small formatting helpers used by every page.

export const UNITS = {
  kg: { label: 'Kilogram (kg)', kg: 1 },
  maund: { label: 'Maund (40 kg)', kg: 40 },
  ton: { label: 'Ton (1000 kg)', kg: 1000 },
};

export const kgFor = (quantity, unit) => Number(quantity || 0) * (UNITS[unit]?.kg ?? 1);

export const formatPKR = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  if (Math.abs(n) >= 10000000) return `PKR ${(n / 10000000).toFixed(2)} crore`;
  if (Math.abs(n) >= 100000) return `PKR ${(n / 100000).toFixed(2)} lakh`;
  return 'PKR ' + n.toLocaleString('en-PK', { maximumFractionDigits: 0 });
};

export const formatNumber = (value) => Number(value || 0).toLocaleString('en-PK', { maximumFractionDigits: 0 });

export const formatKg = (kg) => {
  const n = Number(kg || 0);
  if (n >= 1000) return `${(n / 1000).toLocaleString('en-PK', { maximumFractionDigits: 1 })} ton`;
  return `${n.toLocaleString('en-PK', { maximumFractionDigits: 0 })} kg`;
};

export const formatDate = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const todayIso = () => {
  const d = new Date();
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
};

export const timeAgo = (value) => {
  const then = new Date(value).getTime();
  if (Number.isNaN(then)) return '';
  const mins = Math.round((Date.now() - then) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} day${days > 1 ? 's' : ''} ago`;
  return formatDate(value);
};

export const initials = (name = '') =>
  name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('');
