export type DayCount = { date: string; count: number };

/**
 * Calendar day in UTC, as `YYYY-MM-DD`.
 *
 * The daily endpoint buckets with `DATE(created_at)`, and PostgreSQL does that
 * in the session time zone. The servers this app runs on leave that at UTC, so
 * "today" and "yesterday" are UTC days — the same strings the chart plots.
 */
export function utcDay(offset: number, now = new Date()): string {
  const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + offset));
  return day.toISOString().slice(0, 10);
}

function readCount(byDay: Map<string, number>, date: string): number {
  const count = byDay.get(date);
  return typeof count === "number" && Number.isFinite(count) ? count : 0;
}

/** Clicks on one UTC day. A missing row is zero, which is what the query's GROUP BY omits. */
export function countOn(rows: DayCount[], offset: number, now = new Date()): number {
  const byDay = new Map(rows.map((row) => [row.date, row.count]));
  return readCount(byDay, utcDay(offset, now));
}

/**
 * One point per day for the window, oldest first, gaps filled with zero.
 *
 * The API returns only days that had a click. A line through those alone skips
 * the quiet days and draws a ridge where there was a valley.
 */
export function fillDays(rows: DayCount[], days: number, now = new Date()): DayCount[] {
  const span = Math.max(1, Math.floor(days));
  const byDay = new Map(rows.map((row) => [row.date, row.count]));
  const out: DayCount[] = [];
  for (let i = span - 1; i >= 0; i--) {
    const date = utcDay(-i, now);
    out.push({ date, count: readCount(byDay, date) });
  }
  return out;
}
