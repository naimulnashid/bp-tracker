/**
 * Pure, side-effect-free derivations over measurements: day grouping, streaks,
 * and period aggregation. Framework-agnostic so the mobile app (Home, Calendar,
 * Trends) and the dashboard share one implementation.
 */
import type { Measurement } from '@bp-tracker/schema';
import {
  differenceInCalendarDays,
  format,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from 'date-fns';

/** Local calendar-day key, e.g. "2026-07-10". */
export function dayKey(date: Date | string): string {
  return format(typeof date === 'string' ? parseISO(date) : date, 'yyyy-MM-dd');
}

/** Set of local day keys that have at least one measurement. */
export function daysWithData(measurements: Measurement[]): Set<string> {
  const set = new Set<string>();
  for (const m of measurements) set.add(dayKey(m.datetime));
  return set;
}

/** Group measurements by local day key (values keep the input ordering). */
export function groupByDay(measurements: Measurement[]): Map<string, Measurement[]> {
  const map = new Map<string, Measurement[]>();
  for (const m of measurements) {
    const key = dayKey(m.datetime);
    const existing = map.get(key);
    if (existing) existing.push(m);
    else map.set(key, [m]);
  }
  return map;
}

export interface Streaks {
  /** Consecutive days with a reading ending today (0 if today has none). */
  current: number;
  /** Longest run of consecutive days with a reading, ever. */
  longest: number;
}

export function computeStreaks(measurements: Measurement[], today: Date = new Date()): Streaks {
  const days = daysWithData(measurements);
  if (days.size === 0) return { current: 0, longest: 0 };

  const sorted = [...days].sort();
  let longest = 1;
  let run = 1;
  let prevKey = sorted[0]!;
  for (let i = 1; i < sorted.length; i++) {
    const curKey = sorted[i]!;
    run = differenceInCalendarDays(parseISO(curKey), parseISO(prevKey)) === 1 ? run + 1 : 1;
    if (run > longest) longest = run;
    prevKey = curKey;
  }

  let current = 0;
  const cursor = new Date(today);
  while (days.has(format(cursor, 'yyyy-MM-dd'))) {
    current += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return { current, longest };
}

/** Aggregation granularity for trends and averages. */
export type Period = 'day' | 'week' | 'month';

/** One time-bucket's mean readings (rounded), for trend lines and averages. */
export interface PeriodAverage {
  /** Stable key for the bucket's start (local), e.g. "2026-07-10". */
  key: string;
  /** Start-of-period date, used for axis/point labels. */
  date: Date;
  /** Readings that fell in this bucket. */
  count: number;
  /** Rounded mean systolic / diastolic / pulse across the bucket. */
  systolic: number;
  diastolic: number;
  pulse: number;
}

/** Start-of-period for a datetime, matching the Saturday-first week default. */
function periodStart(date: Date, period: Period): Date {
  if (period === 'week') return startOfWeek(date, { weekStartsOn: 6 });
  if (period === 'month') return startOfMonth(date);
  return startOfDay(date);
}

function round(n: number): number {
  return Math.round(n);
}

/**
 * Mean systolic/diastolic/pulse per calendar bucket (day, week, or month),
 * sorted oldest → newest.
 */
export function averagesByPeriod(measurements: Measurement[], period: Period): PeriodAverage[] {
  const buckets = new Map<
    string,
    { date: Date; sys: number; dia: number; pulse: number; n: number }
  >();

  for (const m of measurements) {
    const start = periodStart(parseISO(m.datetime), period);
    const key = format(start, 'yyyy-MM-dd');
    const bucket = buckets.get(key);
    if (bucket) {
      bucket.sys += m.systolic;
      bucket.dia += m.diastolic;
      bucket.pulse += m.pulse;
      bucket.n += 1;
    } else {
      buckets.set(key, { date: start, sys: m.systolic, dia: m.diastolic, pulse: m.pulse, n: 1 });
    }
  }

  return [...buckets.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([key, b]) => ({
      key,
      date: b.date,
      count: b.n,
      systolic: round(b.sys / b.n),
      diastolic: round(b.dia / b.n),
      pulse: round(b.pulse / b.n),
    }));
}
