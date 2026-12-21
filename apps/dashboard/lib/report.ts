import type { Measurement } from '@bp-tracker/schema';
import { isSameYear, parseISO, subDays } from 'date-fns';

/** Time windows a report or analysis view can cover. */
export type ReportRange = '7d' | '30d' | '90d' | 'year' | 'all';

export const REPORT_RANGES: { value: ReportRange; label: string }[] = [
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: 'year', label: 'This year' },
  { value: 'all', label: 'All readings' },
];

/** Readings inside the chosen window (input ordering is preserved). */
export function filterByRange(
  measurements: Measurement[],
  range: ReportRange,
  now: Date = new Date(),
): Measurement[] {
  if (range === 'all') return measurements;
  if (range === 'year') return measurements.filter((m) => isSameYear(parseISO(m.datetime), now));
  const days = range === '7d' ? 7 : range === '30d' ? 30 : 90;
  const cutoff = subDays(now, days);
  return measurements.filter((m) => parseISO(m.datetime) >= cutoff);
}
