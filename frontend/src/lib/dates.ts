/**
 * Calendar arithmetic for ISO dates (`YYYY-MM-DD`). Everything is done in UTC so a date
 * never shifts by a day across time zones or daylight-saving changes.
 */

export interface Ymd {
  y: number;
  /** Month index, 0 = January. */
  m: number;
  d: number;
}

/** Full English month names, January first. */
export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** Weeks start on Monday (UK convention). */
export const WEEKDAY_SHORT = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

/** Format a calendar date as `YYYY-MM-DD`. */
export const toIso = ({ y, m, d }: Ymd): string => `${pad(y, 4)}-${pad(m + 1)}-${pad(d)}`;

/** Parse a strict ISO date; returns null for malformed or impossible dates (e.g. 2026-02-30). */
export function parseIso(iso: string): Ymd | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const [y, m, d] = [Number(match[1]), Number(match[2]) - 1, Number(match[3])];
  const date = new Date(Date.UTC(y, m, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m && date.getUTCDate() === d ? { y, m, d } : null;
}

const fromDate = (date: Date): Ymd => ({ y: date.getUTCFullYear(), m: date.getUTCMonth(), d: date.getUTCDate() });

/** Number of days in the given month (handles leap years). */
export const daysInMonth = (y: number, m: number): number => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();

/** Move an ISO date by a number of days (negative to go back). */
export function addDays(iso: string, days: number): string {
  const p = parseIso(iso);
  if (!p) return iso;
  return toIso(fromDate(new Date(Date.UTC(p.y, p.m, p.d + days))));
}

/** Move by whole months, clamping the day (31 Jan + 1 month → 28/29 Feb). */
export function addMonths({ y, m, d }: Ymd, months: number): Ymd {
  const first = fromDate(new Date(Date.UTC(y, m + months, 1)));
  return { ...first, d: Math.min(d, daysInMonth(first.y, first.m)) };
}

/** Today in the user's local calendar. */
export const todayIso = (now: Date = new Date()): string => toIso({ y: now.getFullYear(), m: now.getMonth(), d: now.getDate() });

/** One day in the calendar grid; `inMonth` is false for leading and trailing days. */
export interface DayCell {
  iso: string;
  day: number;
  inMonth: boolean;
}

/** Six full Monday-first weeks covering the month, so the grid never changes height. */
export function monthGrid(y: number, m: number): DayCell[] {
  const offset = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7; // days shown from the previous month
  return Array.from({ length: 42 }, (_, i) => {
    const cell = fromDate(new Date(Date.UTC(y, m, 1 - offset + i)));
    return { iso: toIso(cell), day: cell.d, inMonth: cell.m === m };
  });
}

/** Human-readable form used on the picker button, e.g. "3 Dec 2026". */
export function formatIsoDate(iso: string): string {
  const p = parseIso(iso);
  return p ? `${p.d} ${MONTH_NAMES[p.m]?.slice(0, 3)} ${p.y}` : iso;
}
