// Small formatting helpers used by every page.
import { t, getLanguage } from '../services/language.js';

const locale = () => (getLanguage() === 'ur' ? 'ur-PK' : 'en-PK');

export const UNITS = {
  kg: { label: 'Kilogram (kg)', kg: 1 },
  maund: { label: 'Maund (40 kg)', kg: 40 },
  ton: { label: 'Ton (1000 kg)', kg: 1000 },
};

export const kgFor = (quantity, unit) => Number(quantity || 0) * (UNITS[unit]?.kg ?? 1);

export const formatPKR = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  const urdu = getLanguage() === 'ur';
  if (Math.abs(n) >= 10000000) return urdu ? `${(n / 10000000).toFixed(2)} کروڑ روپے` : `PKR ${(n / 10000000).toFixed(2)} crore`;
  if (Math.abs(n) >= 100000) return urdu ? `${(n / 100000).toFixed(2)} لاکھ روپے` : `PKR ${(n / 100000).toFixed(2)} lakh`;
  return (urdu ? 'روپے ' : 'PKR ') + n.toLocaleString(locale(), { maximumFractionDigits: 0 });
};

export const formatNumber = (value) => Number(value || 0).toLocaleString(locale(), { maximumFractionDigits: 0 });

export const formatKg = (kg) => {
  const n = Number(kg || 0);
  const tonLabel = getLanguage() === 'ur' ? 'ٹن' : 'ton';
  const kgLabel = getLanguage() === 'ur' ? 'کلو' : 'kg';
  if (n >= 1000) return `${(n / 1000).toLocaleString(locale(), { maximumFractionDigits: 1 })} ${tonLabel}`;
  return `${n.toLocaleString(locale(), { maximumFractionDigits: 0 })} ${kgLabel}`;
};

export const formatDate = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString(locale() === 'ur-PK' ? 'ur-PK' : 'en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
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
  if (mins < 1) return t('just now');
  if (mins < 60) return t('{n} min ago', { n: mins });
  const hours = Math.round(mins / 60);
  if (hours < 24) return hours > 1 ? t('{n} hours ago', { n: hours }) : t('{n} hour ago', { n: hours });
  const days = Math.round(hours / 24);
  if (days < 30) return days > 1 ? t('{n} days ago', { n: days }) : t('{n} day ago', { n: days });
  return formatDate(value);
};

export const initials = (name = '') =>
  name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('');
