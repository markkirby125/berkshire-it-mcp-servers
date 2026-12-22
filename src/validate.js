// Checks what an assistant sends. Every input is a choice, a whole number or a
// date, so there is nowhere to put a name, password or card number.
import * as z from 'zod';

const ALIASES = {
  hdd: 'hard_drive',
  unknown: 'not_sure', unsure: 'not_sure', dont_know: 'not_sure', i_dont_know: 'not_sure', notsure: 'not_sure', not_known: 'not_sure', im_not_sure: 'not_sure',
  true: 'yes', false: 'no',
};
const DATE = /^\d{4}-\d{2}-\d{2}$/;

// "Hard Drive" -> hard_drive, "12" -> 12, true -> yes. Dates are left alone.
// tidy.aliases gives extra spellings for a field, tidy.lists the fields that take a list.
const wordOf = (value) => String(value).trim().toLowerCase().replace(/['’]/g, '').replace(/[\s_-]+/g, '_');

function aliasFor(tidy, field, word) {
  // Own fields only: a name such as "valueOf" must not reach JavaScript's built-ins.
  const extra = tidy.aliases && Object.hasOwn(tidy.aliases, field) ? tidy.aliases[field] : undefined;
  if (typeof extra === 'function') return extra(word);
  return extra && Object.hasOwn(extra, word) ? extra[word] : undefined;
}

export function normaliseArguments(value, tidy = {}, field = '', depth = 0) {
  if (['string', 'number', 'boolean'].includes(typeof value)) {
    const text = String(value).trim();
    if (DATE.test(text)) return text;
    const word = wordOf(value);
    const shared = Object.hasOwn(ALIASES, word) ? ALIASES[word] : word;
    const known = aliasFor(tidy, field, word) ?? aliasFor(tidy, field, shared);
    if (known !== undefined) return known;
    if (typeof value === 'number') return value;
    return /^\d{1,6}$/.test(text) ? Number(text) : shared;
  }
  if (depth > 6 || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    // Different words for one choice ("PIN" and "OTP") count once. The same word twice is left to be refused.
    const from = new Map();
    return value.map((v) => [v, normaliseArguments(v, tidy, field, depth + 1)]).filter(([raw, out]) => {
      if (typeof raw !== 'string' || typeof out !== 'string') return true;
      const word = wordOf(raw);
      if (from.has(out) && from.get(out) !== word) return false;
      from.set(out, word);
      return true;
    }).map(([, out]) => out);
  }
  return Object.fromEntries(Object.entries(value).map(([k, v]) => {
    const list = tidy.lists?.includes(k) && typeof v === 'string' ? [v] : v;
    return [k, normaliseArguments(list, tidy, k, depth + 1)];
  }));
}

export const missing = (rest) => (issue) => (issue.input === undefined ? `This is missing. ${rest}` : rest);

export const choice = (values, name) => z.enum(values, { error: missing(`Use one of: ${values.join(', ')}.`) }).describe(name);

export const optionalChoice = (values, name, fallback = 'not_sure') => choice(values, name).default(fallback);

export const choices = (values, name, { alone = [] } = {}) => z
  .array(z.enum(values, { error: `Use one of: ${values.join(', ')}.` }), { error: missing(`Send a list using: ${values.join(', ')}.`) })
  .min(1, `Send at least one of: ${values.join(', ')}.`)
  .max(values.length, 'Send each choice only once.')
  .refine((list) => new Set(list).size === list.length, 'Send each choice only once.')
  .refine((list) => list.length === 1 || !list.some((v) => alone.includes(v)), `Use ${alone.join(' or ')} on its own.`)
  .describe(name);

export const wholeNumber = (min, max, name) => {
  const rule = `Use a whole number from ${min} to ${max}.`;
  return z.number({ error: missing(rule) }).int(rule).min(min, rule).max(max, rule).describe(name);
};

export function isRealDate(text) {
  if (!DATE.test(text)) return false;
  const d = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === text;
}

export const pastDate = (name) => z
  .string({ error: missing('Use a date like 2026-01-31 (YYYY-MM-DD).') })
  .superRefine((text, ctx) => {
    const say = (message) => ctx.addIssue({ code: 'custom', message });
    if (!DATE.test(text)) say('Use a date like 2026-01-31 (YYYY-MM-DD).');
    else if (!isRealDate(text)) say('That is not a real date.');
    else if (text < '2000-01-01') say('Use a date from 2000 onwards.');
    else if (text > ukToday()) say('That date is in the future.');
  })
  .describe(name);

// Today in the UK, so a payment made just after midnight in summer is not "in the future".
export function ukToday(now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}

// The same day of the month, or the last day of a shorter month.
export function addMonths(date, months) {
  const [y, m, d] = date.split('-').map(Number);
  const index = y * 12 + (m - 1) + months;
  const year = Math.floor(index / 12);
  const month = index % 12;
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`;
}

export const longDate = (date) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${date}T00:00:00Z`));

// Thrown by a rule when two answers contradict each other.
export class InputError extends Error {}
