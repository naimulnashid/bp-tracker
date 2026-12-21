import { averagesByPeriod, type Period } from '@bp-tracker/analytics';
import type { Measurement } from '@bp-tracker/schema';

export type CompareMetric = 'systolic' | 'diastolic' | 'pulse';

/** One time bucket with the metric averaged separately for the two subsets. */
export interface ComparisonPoint {
  key: string;
  date: Date;
  /** Bucket average for subset A / B; null when that subset has no readings. */
  a: number | null;
  b: number | null;
}

/**
 * Bucket two subsets of readings with {@link averagesByPeriod} and align them
 * on their bucket keys, so both can be drawn in one chart (e.g. left vs right
 * arm). Sorted oldest → newest; `limit` keeps the most recent buckets.
 */
export function compareSeries(
  subsetA: Measurement[],
  subsetB: Measurement[],
  period: Period,
  metric: CompareMetric,
  limit: number,
): ComparisonPoint[] {
  const map = new Map<string, ComparisonPoint>();
  for (const p of averagesByPeriod(subsetA, period)) {
    map.set(p.key, { key: p.key, date: p.date, a: p[metric], b: null });
  }
  for (const p of averagesByPeriod(subsetB, period)) {
    const existing = map.get(p.key);
    if (existing) existing.b = p[metric];
    else map.set(p.key, { key: p.key, date: p.date, a: null, b: p[metric] });
  }
  return [...map.values()]
    .sort((x, y) => (x.key < y.key ? -1 : x.key > y.key ? 1 : 0))
    .slice(-limit);
}
