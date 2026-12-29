// Activity and notification messages are written by the server in English.
// The admin pages show them in Urdu, so each known sentence shape is turned
// into an Urdu sentence. Names, districts, titles and other user content stay
// as they are. Unknown text is returned unchanged.
import { getLanguage, t } from '../services/language.js';

const PATTERNS = [
  // Buyer inquiry received
  [/^(.+) sent an inquiry for ([\d.,]+) (kg|maund|ton) of (.+)\.$/, (m) => `${m[1]} نے ${t(m[4])} کے لیے ${m[2]} ${t(m[3])} کی پوچھ گچھ بھیجی۔`],
  [/^(.+) accepted (.+?)['’]s inquiry for (.+)\.$/, (m) => `${m[1]} نے ${m[2]} کی ${t(m[3])} کے بارے میں پوچھ گچھ قبول کر لی۔`],
  [/^(.+) declined (.+?)['’]s inquiry for (.+)\.$/, (m) => `${m[1]} نے ${m[2]} کی ${t(m[3])} کے بارے میں پوچھ گچھ مسترد کر دی۔`],
  [/^(.+) withdrew their inquiry for (.+)\.$/, (m) => `${m[1]} نے ${t(m[2])} کے بارے میں اپنی پوچھ گچھ واپس لے لی۔`],
  // Offer made on a listing (notification)
  [/^(.+) offered PKR ([\d.,]+) for ([\d.,]+) (kg|maund|ton) of (.+)\.$/, (m) => `${m[1]} نے ${t(m[5])} کے لیے ${m[3]} ${t(m[4])} کی قیمت PKR ${m[2]} پیش کی۔`],
  // Farmer replied to an inquiry (notification)
  [/^(.+) accepted your offer for (.+)\. Contact: (.+)\.$/, (m) => `${m[1]} نے ${t(m[2])} کے لیے آپ کی پیشکش قبول کر لی۔ رابطہ: ${m[3]}۔`],
  [/^(.+) declined your offer for (.+)\.$/, (m) => `${m[1]} نے ${t(m[2])} کے لیے آپ کی پیشکش مسترد کر دی۔`],
  // Bookings
  [/^(.+) requested (storage|transport) from (.+) for (.+) \(([\d.,]+) kg\)\.$/, (m) => `${m[1]} نے ${m[3]} سے ${t(m[4])} کے لیے ${m[5]} کلو کی ${t(m[2])} درخواست کی۔`],
  [/^(.+) accepted (.+?)['’]s (storage|transport) booking for (.+)\.$/, (m) => `${m[1]} نے ${m[2]} کی ${t(m[4])} کی ${t(m[3])} بکنگ قبول کر لی۔`],
  [/^(.+) rejected (.+?)['’]s booking for (.+)\.$/, (m) => `${m[1]} نے ${m[2]} کی ${t(m[3])} کی بکنگ مسترد کر دی۔`],
  [/^(.+) completed (.+?)['’]s (storage|transport) booking for (.+)\.$/, (m) => `${m[1]} نے ${m[2]} کی ${t(m[4])} کی ${t(m[3])} بکنگ مکمل کر دی۔`],
  [/^(.+) cancelled the (storage|transport) booking for (.+)\.$/, (m) => `${m[1]} نے ${t(m[3])} کی ${t(m[2])} بکنگ منسوخ کر دی۔`],
  // Booking request notification variants
  [/^(.+) requested (.+) (storage|transport) — PKR ([\d.,]+)\.$/, (m) => `${m[1]} نے ${t(m[2])} کے لیے ${t(m[3])} درخواست کی — PKR ${m[4]}۔`],
  [/^Your (storage|transport) request for (.+) is waiting for the provider\.$/, (m) => `آپ کی ${t(m[2])} کی ${t(m[1])} درخواست فراہم کنندہ کا انتظار کر رہی ہے۔`],
  [/^(.+) marked your booking as completed\.$/, (m) => `${m[1]} نے آپ کی بکنگ مکمل نشان زد کی۔`],
  [/^(.+) accepted your (storage|transport) booking for (.+)\.$/, (m) => `${m[1]} نے ${t(m[3])} کی آپ کی ${t(m[2])} بکنگ قبول کر لی۔`],
  [/^(.+) accepted your booking for (.+)\.$/, (m) => `${m[1]} نے ${t(m[2])} کی آپ کی بکنگ قبول کر لی۔`],
  // Reports
  [/^(.+) reported a (harvest|service|user): ([\s\S]*)…$/, (m) => `${m[1]} نے ${t(m[2])} کی شکایت کی: ${m[3]}…`],
  [/^A (harvest|service|user) report was marked (resolved|dismissed)\.$/, (m) => `${t(m[1])} کی رپورٹ کو ${t(m[2])} نشان زد کیا گیا۔`],
  [/^A (.+) was reported: ([\s\S]*)…$/, (m) => `${t(m[1])} کی شکایت کی گئی: ${m[2]}…`],
  [/^Your report was reviewed by AgriNova support\..*$/, (m) => `آپ کی رپورٹ AgriNova سپورٹ نے دیکھی۔`],
  // Service listing review
  [/^“(.+)” was (approved|rejected)\.$/, (m) => `“${m[1]}” ${m[2] === 'approved' ? 'منظور کر دی گئی' : 'مسترد کر دی گئی'}۔`],
  [/^“(.+)” was (approved|rejected|published|draft) by an administrator\..*$/, (m) => `“${m[1]}” ایڈمنسٹریٹر نے ${m[2] === 'approved' ? 'منظور' : m[2] === 'rejected' ? 'مسترد' : m[2]} کیا۔`],
  // Account suspended / re-activated by an administrator.
  [/^(.+) \((farmer|buyer|storage provider|transport provider|admin)\) was (re-activated|suspended) by an administrator\.$/, (m) => `${m[1]} (${t(m[2])}) کو ایڈمنسٹریٹر نے ${m[3] === 're-activated' ? 'دوبارہ فعال کر دیا' : 'معطل کر دیا'}۔`],
  // Provider registration review
  [/^(.+) was (approved|rejected)\.$/, (m) => `${m[1]} ${m[2] === 'approved' ? 'منظور' : 'مسترد'} ہو گیا۔`],
  // Harvest taken down.
  [/^A (.+) listing was removed from the marketplace\.$/, (m) => `${t(m[1])} کی ایک فہرست مارکیٹ سے ہٹا دی گئی۔`],
  [/^Your (.+) listing was taken down by an administrator\..*$/, (m) => `آپ کی ${t(m[1])} فہرست ایڈمنسٹریٹر نے ہٹا دی۔`],
  // Shared logistics plan accepted.
  [/^(.+) agreed to share the (.+) transport plan from (.+)\.$/, (m) => `${m[1]} نے ${m[3]} سے ${t(m[2])} کا مشترکہ ٹرانسپورٹ پلان شیئر کرنے پر رضامندی ظاہر کی۔`],
  [/^(.+) agreed to share the (.+) truck from (.+)\.$/, (m) => `${m[1]} نے ${m[3]} سے ${t(m[2])} کا مشترکہ ٹرک شیئر کرنے پر رضامندی ظاہر کی۔`],
];

export function activityMessage(message) {
  if (getLanguage() !== 'ur') return message;
  const text = String(message ?? '');
  for (const [pattern, format] of PATTERNS) {
    const match = text.match(pattern);
    if (match) return format(match);
  }
  return text;
}
