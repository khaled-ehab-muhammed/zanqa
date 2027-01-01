/** Days are plain "YYYY-MM-DD" strings in Cairo time, the same day boundary the database uses. */
export function cairoToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

const utc = (day: string) => new Date(`${day}T00:00:00Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);

export function addDays(day: string, n: number): string {
  const d = utc(day);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
}

/** The week starts on Saturday. */
export const weekStart = (day: string) => addDays(day, -((utc(day).getUTCDay() + 1) % 7));

export const monthStart = (day: string) => `${day.slice(0, 7)}-01`;

export function addMonths(day: string, n: number): string {
  const d = utc(monthStart(day));
  d.setUTCMonth(d.getUTCMonth() + n);
  return iso(d);
}

export const monthEnd = (day: string) => addDays(addMonths(day, 1), -1);

/** A square is full at 12 hours; any study at all stays visible. */
export function fillRatio(seconds: number): number {
  return seconds > 0 ? Math.min(1, Math.max(0.08, seconds / (12 * 3600))) : 0;
}

/** "3س 20د" */
export function shortHours(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const h = Math.floor(m / 60);
  if (!h) return `${m}د`;
  return m % 60 ? `${h}س ${m % 60}د` : `${h}س`;
}

export const dayLabel = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('ar-EG-u-nu-latn', { timeZone: 'UTC', ...options }).format(utc(day));
