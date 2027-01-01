import { addMonths, format, parseISO, startOfMonth } from 'date-fns';

/**
 * What the Overview's charts and severity calendar cover: one calendar year, or the twelve months
 * that end with this one. The second is the default, because a new year has nothing in it yet.
 */
export type ChartPeriod = number | 'recent';

/** The first day of each month a period covers, oldest first. */
export function periodMonths(period: ChartPeriod, now: Date): Date[] {
  const first = period === 'recent' ? addMonths(startOfMonth(now), -11) : new Date(period, 0, 1);
  return Array.from({ length: 12 }, (_, i) => addMonths(first, i));
}

export function isInPeriod(iso: string, period: ChartPeriod, now: Date): boolean {
  const first = periodMonths(period, now)[0]!;
  const at = parseISO(iso);
  return at >= first && at < addMonths(first, 12);
}

/** The period a link to one day opens on: the recent months, unless the day is older. */
export function periodForDate(date: string | null, now: Date): ChartPeriod {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return 'recent';
  return isInPeriod(date, 'recent', now) ? 'recent' : Number(date.slice(0, 4));
}

/** "2026", or "Feb 2026 to Jan 2027". */
export function periodText(period: ChartPeriod, now: Date): string {
  if (period !== 'recent') return String(period);
  const months = periodMonths(period, now);
  return `${format(months[0]!, 'MMM yyyy')} to ${format(months[11]!, 'MMM yyyy')}`;
}
