/** Calendar dates are kept as text such as "2026-12-20", so they never move with the time zone. */

const DAY_MS = 86_400_000;

const toTime = (date: string): number => Date.parse(`${date}T00:00:00Z`);

const MALAYSIA_DATE = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kuala_Lumpur',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** The Malaysian calendar date of a moment, for example "2026-12-29". */
export function malaysianDate(moment: Date | string = new Date()): string {
  return MALAYSIA_DATE.format(new Date(moment));
}

export function daysBetween(from: string, to: string): number {
  return Math.round((toTime(to) - toTime(from)) / DAY_MS);
}

export function addDays(date: string, days: number): string {
  return new Date(toTime(date) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Reads "2026-12-20" or "20/12/2026" (day first). Returns null when it is not a real date. */
export function parseDate(text: string): string | null {
  const yearFirst = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(text.trim());
  const dayFirst = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(text.trim());
  const [year, month, day] = yearFirst
    ? yearFirst.slice(1)
    : dayFirst
    ? dayFirst.slice(1).reverse()
    : [];
  if (!year) return null;
  const date = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  const time = toTime(date);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(date) ? date : null;
}

const formatter = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...options });
const LONG_DATE = formatter({ day: 'numeric', month: 'short', year: 'numeric' });
const SHORT_DATE = formatter({ day: 'numeric', month: 'short' });
const MONTH = formatter({ month: 'short', year: 'numeric' });

/** For example "20 Dec 2026". */
export const formatDate = (date: string): string => LONG_DATE.format(toTime(date));
/** For example "20 Dec". */
export const formatShortDate = (date: string): string => SHORT_DATE.format(toTime(date));
/** For example "Dec 2026". */
export const formatMonth = (date: string): string => MONTH.format(toTime(date));

export type Period = 'Day' | 'Week' | 'Month';
export const PERIODS: Period[] = ['Day', 'Week', 'Month'];

/** The first date of the day, week (Monday) or month that a date is in. */
export function periodStart(date: string, period: Period): string {
  if (period === 'Day') return date;
  if (period === 'Month') return `${date.slice(0, 7)}-01`;
  const weekday = new Date(toTime(date)).getUTCDay();
  return addDays(date, -((weekday + 6) % 7));
}

export function nextPeriod(start: string, period: Period): string {
  if (period === 'Day') return addDays(start, 1);
  if (period === 'Week') return addDays(start, 7);
  return periodStart(addDays(start, 31), 'Month');
}

const DATE_FORMAT = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kuala_Lumpur',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** Shows a stored date in Malaysian time, for example "29 Dec 2026, 14:05". */
export function formatDateTime(iso: string): string {
  return DATE_FORMAT.format(new Date(iso));
}
