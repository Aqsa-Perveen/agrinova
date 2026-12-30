// Activity and notification messages are written by the server in English.
// The admin pages show them in Urdu, so each known sentence shape is turned
// into an Urdu sentence. Names, districts, titles and other user content stay
// as they are. Unknown text is returned unchanged.
import { getLanguage, t } from '../services/language.js';

// Crop names are stored capitalised in the phrase dictionary, but activity and
// notification sentences use them in lower case, so capitalise before lookup.
const tc = (value) => t(String(value).charAt(0).toUpperCase() + String(value).slice(1));

const PATTERNS = [
  // Buyer inquiry received
  [/^(.+) sent an inquiry for ([\d.,]+) (kg|maund|ton) of (.+)\.$/, (m) => `${m[1]} نے ${tc(m[4])} کے لیے ${m[2]} ${t(m[3])} کی پوچھ گچھ بھیجی۔`],
  [/^(.+) accepted (.+?)['’]s inquiry for (.+)\.$/, (m) => `${m[1]} نے ${m[2]} کی ${t(m[3])} کے بارے میں پوچھ گچھ قبول کر لی۔`],
  [/^(.+) declined (.+?)['’]s inquiry for (.+)\.$/, (m) => `${m[1]} نے ${m[2]} کی ${t(m[3])} کے بارے میں پوچھ گچھ مسترد کر دی۔`],
  [/^(.+) withdrew their inquiry for (.+)\.$/, (m) => `${m[1]} نے ${t(m[2])} کے بارے میں اپنی پوچھ گچھ واپس لے لی۔`],
  // Offer made on a listing (notification)
  [/^(.+) offered PKR ([\d.,]+) for ([\d.,]+) (kg|maund|ton) of (.+)\.$/, (m) => `${m[1]} نے ${tc(m[5])} کے لیے ${m[3]} ${t(m[4])} کی قیمت PKR ${m[2]} پیش کی۔`],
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
  [/^(.+) agreed to share the (.+) transport plan from (.+)\.$/, (m) => `${m[1]} نے ${t(m[3])} سے ${t(m[2])} کا مشترکہ ٹرانسپورٹ پلان شیئر کرنے پر رضامندی ظاہر کی۔`],
  [/^(.+) agreed to share the (.+) truck from (.+)\.$/, (m) => `${m[1]} نے ${t(m[3])} سے ${t(m[2])} کا مشترکہ ٹرک شیئر کرنے پر رضامندی ظاہر کی۔`],
  // Harvest published (activity)
  [/^(.+) published ([\d.,]+) (maund|kg|ton) of (.+) in (.+)\.$/, (m) => `${m[1]} نے ${t(m[5])} میں ${tc(m[4])} کے ${m[2]} ${t(m[3])} شائع کیے۔`],
  // Service approved for marketplace (activity)
  [/^(.+) was approved for the marketplace\.$/, (m) => `${m[1]} کو مارکیٹ پلیس کے لیے منظور کر دیا گیا۔`],
  // Provider verification completed (activity)
  [/^(.+) completed verification\.$/, (m) => `${m[1]} نے تصدیق مکمل کی۔`],
  // Inquiry agreed (activity)
  [/^(.+) and (.+) agreed on ([\d.,]+) (maund|kg|ton) of (.+)\.$/, (m) => `${m[1]} اور ${m[2]} نے ${tc(m[5])} کے ${m[3]} ${t(m[4])} پر اتفاق کیا۔`],
  // Delivery completed (activity)
  [/^(.+) completed a ([\d.,]+) kg (.+) delivery to (.+)\.$/, (m) => `${m[1]} نے ${t(m[4])} کو ${tc(m[3])} کی ${m[2]} کلو ڈیلیوری مکمل کی۔`],
  // Shared logistics match (activity)
  [/^(Three|\d+) (.+) farmers near (.+) can share one (.+)-ton truck\.$/, (m) => `${t(m[3])} کے قریب ${m[1] === 'Three' ? 'تین' : m[1]} ${tc(m[2])} کسان ایک ${m[4]}-ٹن ٹرک شیئر کر سکتے ہیں۔`],
  // Booking request notification (provider)
  [/^(.+) requested ([\d.,]+) kg of (.+) (storage|transport)\.$/, (m) => `${m[1]} نے ${tc(m[3])} کے لیے ${m[2]} کلو کی ${t(m[4])} درخواست کی۔`],
  // Transport request notification (provider)
  [/^(.+) needs a (.+) from (.+) to (.+)\.$/, (m) => `${m[1]} کو ${t(m[3])} سے ${t(m[4])} تک ${t(m[2])} چاہیے۔`],
  // Buyer offered price for a listing (notification)
  [/^(.+) offered PKR ([\d.,]+) per (maund|kg|ton) for your (.+) listing\.$/, (m) => `${m[1]} نے آپ کی ${tc(m[4])} فہرست کے لیے PKR ${m[2]} فی ${t(m[3])} پیش کی۔`],
  // Storage cost tip (notification)
  [/^(.+) storage costs at (.+) are PKR ([\d.,]+)\/kg\/month this month\.$/, (m) => `${t(m[2])} پر ${tc(m[1])} کی ذخیرہ قیمت اس ماہ PKR ${m[3]}/kg/ماہ ہے۔`],
  // Provider accepted storage/transport request (notification)
  [/^(.+) accepted your (storage|transport) request for ([\d.,]+) kg (.+)\.$/, (m) => `${m[1]} نے ${tc(m[4])} کے ${m[3]} کلو کی آپ کی ${t(m[2])} درخواست قبول کر لی۔`],
  // Account verified (notification)
  [/^Your farmer account is active\. Publish a harvest to reach buyers\.$/, () => `آپ کا کسان اکاؤنٹ فعال ہے۔ خریداروں تک پہنچنے کے لیے فصل شائع کریں۔`],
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
