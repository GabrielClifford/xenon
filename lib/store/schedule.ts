// Section scheduling: show a section only between two dates (Nigeria time, UTC+1, which has no daylight saving).
export const SCHEDULE_KEYS = ['_from', '_until'] as const;
const FORMAT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

// keeps a valid "2026-12-01T08:00" or returns ''
export function cleanWhen(v: unknown): string {
  if (typeof v !== 'string' || !FORMAT.test(v)) return '';
  return Number.isNaN(toMs(v)) ? '' : v;
}
export function toMs(v: string): number { return Date.parse(`${v}:00+01:00`); }

export type ScheduleState = 'none' | 'before' | 'live' | 'after';

export function scheduleState(s: Record<string, unknown> | undefined, now: number | null): ScheduleState {
  const from = cleanWhen(s?._from), until = cleanWhen(s?._until);
  if (!from && !until) return 'none';
  if (now == null) return 'before'; // before the browser knows the time, scheduled sections wait
  if (from && now < toMs(from)) return 'before';
  if (until && now >= toMs(until)) return 'after';
  return 'live';
}
export const isShown = (s: Record<string, unknown> | undefined, now: number | null) => { const st = scheduleState(s, now); return st === 'none' || st === 'live'; };

const nice = (v: string) => { const [d, t] = v.split('T'); const dt = new Date(`${d}T12:00:00Z`); return `${dt.getUTCDate()} ${dt.toLocaleString('en', { month: 'short', timeZone: 'UTC' })}, ${t}`; };
// a short note for the editor's section list
export function scheduleNote(s: Record<string, unknown> | undefined, now: number | null): string {
  const st = scheduleState(s, now);
  if (st === 'none') return '';
  const from = cleanWhen(s?._from), until = cleanWhen(s?._until);
  if (st === 'before') return `Starts ${nice(from)}`;
  if (st === 'after') return `Ended ${nice(until)}`;
  return until ? `Live until ${nice(until)}` : `Live since ${nice(from)}`;
}
// an end date must come after the start date
export function scheduleProblem(s: Record<string, unknown> | undefined): string {
  const from = cleanWhen(s?._from), until = cleanWhen(s?._until);
  if (from && until && toMs(until) <= toMs(from)) return 'The end time must be after the start time, or the section will never show.';
  return '';
}
