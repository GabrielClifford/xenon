// WhatsApp channel settings, number checking and message helpers. No imports, safe on the server and in the browser.

export const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type Day = (typeof DAYS)[number];
export const DAY_LABEL: Record<Day, string> = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };

export type Hours = { open: boolean; from: string; to: string };
export type Reply = { label: string; message: string };

export type WaSettings = {
  number: string; // digits only, with country code (for example 2348012345678)
  greeting: string;
  floating: boolean; // the chat button on the store
  orderButton: boolean; // "Send my cart on WhatsApp" in the chat window
  replies: { enabled: boolean; items: Reply[] };
  share: { enabled: boolean; intro: string };
  profile: { enabled: boolean; about: string; address: string; showHours: boolean; away: string; hours: Record<Day, Hours> };
};

const weekday = (open: boolean): Hours => ({ open, from: '09:00', to: '18:00' });

export const defaultWhatsApp = (): WaSettings => ({
  number: '',
  greeting: 'Hi! 👋 How can we help you today?',
  floating: true,
  orderButton: true,
  replies: {
    enabled: true,
    items: [
      { label: 'Is this still available?', message: 'Hi, is this still available?' },
      { label: 'How much is delivery?', message: 'Hi, how much is delivery to my area?' },
      { label: 'How can I pay?', message: 'Hi, how can I pay for my order?' },
    ],
  },
  share: { enabled: true, intro: 'Check this out 👇' },
  profile: {
    enabled: true, about: '', address: '', showHours: true,
    away: 'We are away right now. Send us a message and we will reply as soon as we are back.',
    hours: { mon: weekday(true), tue: weekday(true), wed: weekday(true), thu: weekday(true), fri: weekday(true), sat: { open: true, from: '10:00', to: '16:00' }, sun: weekday(false) },
  },
});

const str = (v: unknown, max: number, fallback: string) => (typeof v === 'string' ? v.slice(0, max) : fallback);
const bool = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback);
const time = (v: unknown, fallback: string) => (typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : fallback);

/** Reads saved settings defensively: anything missing or odd falls back to the default. */
export function readWhatsApp(raw: unknown): WaSettings {
  const d = defaultWhatsApp();
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const rep = (r.replies && typeof r.replies === 'object' ? r.replies : {}) as Record<string, unknown>;
  const sh = (r.share && typeof r.share === 'object' ? r.share : {}) as Record<string, unknown>;
  const pr = (r.profile && typeof r.profile === 'object' ? r.profile : {}) as Record<string, unknown>;
  const hrs = (pr.hours && typeof pr.hours === 'object' ? pr.hours : {}) as Record<string, Record<string, unknown> | undefined>;

  const items: Reply[] = Array.isArray(rep.items)
    ? (rep.items as unknown[])
        .map((x) => (x && typeof x === 'object' ? (x as Record<string, unknown>) : {}))
        .map((x) => ({ label: str(x.label, 40, '').trim(), message: str(x.message, 300, '').trim() }))
        .filter((x) => x.label && x.message)
        .slice(0, 8)
    : d.replies.items;

  const hours = { ...d.profile.hours };
  for (const day of DAYS) {
    const h = hrs[day];
    if (h) hours[day] = { open: bool(h.open, hours[day].open), from: time(h.from, hours[day].from), to: time(h.to, hours[day].to) };
  }

  return {
    number: typeof r.number === 'string' ? r.number.replace(/\D/g, '').slice(0, 15) : '',
    greeting: str(r.greeting, 200, d.greeting),
    floating: bool(r.floating, d.floating),
    orderButton: bool(r.orderButton, d.orderButton),
    replies: { enabled: bool(rep.enabled, d.replies.enabled), items },
    share: { enabled: bool(sh.enabled, d.share.enabled), intro: str(sh.intro, 200, d.share.intro) },
    profile: {
      enabled: bool(pr.enabled, d.profile.enabled), about: str(pr.about, 400, ''), address: str(pr.address, 200, ''),
      showHours: bool(pr.showHours, d.profile.showHours), away: str(pr.away, 300, d.profile.away), hours,
    },
  };
}

/**
 * Turns what a person types into a WhatsApp number with country code, digits only.
 * 0805 430 9585, 805 430 9585, +234 805 430 9585 and 2348054309585 all become 2348054309585.
 * Returns null when it does not look like a real number.
 */
export function normalizeNumber(input: string): string | null {
  const raw = input.trim();
  const digits = raw.replace(/\D/g, '');
  if (!digits) return null;
  if (raw.startsWith('+') || raw.startsWith('00')) {
    const d = raw.startsWith('00') ? digits.slice(2) : digits;
    return d.length >= 8 && d.length <= 15 ? d : null;
  }
  if (digits.startsWith('234') && digits.length === 13) return digits;
  if (digits.length === 11 && digits.startsWith('0')) return '234' + digits.slice(1);
  if (digits.length === 10 && /^[789]/.test(digits)) return '234' + digits;
  return null;
}

/** 2348054309585 -> +234 805 430 9585 */
export function prettyNumber(n: string): string {
  if (n.startsWith('234') && n.length === 13) return `+234 ${n.slice(3, 6)} ${n.slice(6, 9)} ${n.slice(9)}`;
  return n ? `+${n}` : '';
}

/** A chat link. With no number it opens WhatsApp's "choose a contact" screen (used for sharing). */
export const waLink = (number: string, text: string) => `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ''}`;

const fmt12 = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h >= 12 ? 'PM' : 'AM'}`;
};

/** Is the shop open right now (Nigerian time)? Gives a short line to show customers. */
export function openStatus(p: WaSettings['profile'], now: Date = new Date()): { open: boolean; text: string } {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(now);
  const get = (t: string) => parts.find((x) => x.type === t)?.value ?? '';
  const day = get('weekday').toLowerCase().slice(0, 3) as Day;
  const hh = get('hour') === '24' ? '00' : get('hour');
  const cur = `${hh}:${get('minute')}`;
  const h = p.hours[day];
  if (h?.open && cur >= h.from && cur < h.to) return { open: true, text: `Open now · replies until ${fmt12(h.to)}` };
  // find the next opening
  const i = DAYS.indexOf(day);
  for (let k = 0; k < 8; k++) {
    const nd = DAYS[(i + k) % 7];
    const nh = p.hours[nd];
    if (!nh?.open) continue;
    if (k === 0 && cur >= nh.from) continue;
    return { open: false, text: `Away · back ${k === 0 ? 'today' : k === 1 ? 'tomorrow' : DAY_LABEL[nd]} at ${fmt12(nh.from)}` };
  }
  return { open: false, text: 'Away right now' };
}

export const naira = (n: number) => '₦' + Math.round(Number(n)).toLocaleString('en-NG');

/** Message for sharing one product with a customer or in a group. */
export function productMessage(intro: string, p: { name: string; price: number }, link: string): string {
  return `${intro ? intro + '\n' : ''}*${p.name}* - ${naira(p.price)}\n${link}`;
}

/** Message listing several products (a mini catalogue). */
export function catalogueMessage(intro: string, store: string, items: { name: string; price: number; link: string }[]): string {
  return `${intro ? intro + '\n\n' : ''}*${store}*\n` + items.map((p) => `• ${p.name} - ${naira(p.price)}\n  ${p.link}`).join('\n');
}
