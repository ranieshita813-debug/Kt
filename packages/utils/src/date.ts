/*──────────────────────── @kt/utils — date helpers ────────────────────────*/

/** Format a Date as ISO-like `YYYY-MM-DD HH:mm:ss` (local time). */
export function format(date: Date, fmt = 'YYYY-MM-DD HH:mm:ss'): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const map: Record<string, string> = {
    YYYY: String(date.getFullYear()),
    MM: pad(date.getMonth() + 1),
    DD: pad(date.getDate()),
    HH: pad(date.getHours()),
    mm: pad(date.getMinutes()),
    ss: pad(date.getSeconds()),
  };
  return fmt.replace(/YYYY|MM|DD|HH|mm|ss/g, (token) => map[token] ?? token);
}

/** Add `days` to a date, returning a new Date. */
export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

/** Subtract `days` from a date, returning a new Date. */
export function subDays(date: Date, days: number): Date {
  return addDays(date, -days);
}

/** Difference in days between two dates (inclusive of whole days). */
export function diffDays(a: Date, b: Date): number {
  const ms = b.getTime() - a.getTime();
  return Math.round(ms / (1000 * 60 * 60 * 24));
}

/** Start of the day (00:00:00.000) for a date. */
export function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

/** End of the day (23:59:59.999) for a date. */
export function endOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

/** Is the date valid? */
export function isValid(date: Date): boolean {
  return !Number.isNaN(date.getTime());
}

/** ISO string of today's date (YYYY-MM-DD). */
export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
