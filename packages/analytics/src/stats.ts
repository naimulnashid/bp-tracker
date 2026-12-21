/**
 * Pure descriptive statistics over measurements. No UI, no persistence, no
 * clinical interpretation — just arithmetic — so the mobile Statistics screen
 * and the dashboard share one implementation.
 *
 * These numbers describe the data the patient recorded. They are NEVER labelled
 * "good" or "bad" and carry no medical meaning.
 */
import type { Measurement } from '@bp-tracker/schema';
import { isSameMonth, isSameWeek, isSameYear, parseISO, startOfMonth } from 'date-fns';
import { computeStreaks, dayKey, daysWithData } from './insights';

/** Five-number-ish summary of one numeric series (empty series → null). */
export interface Summary {
  count: number;
  mean: number;
  min: number;
  max: number;
  median: number;
  /** Population standard deviation (0 for a single value). */
  stdDev: number;
  /** 25th / 75th percentiles (linear interpolation). */
  p25: number;
  p75: number;
}

/** Value at the given percentile (0–100) of an ascending-sorted array. */
function percentile(sorted: number[], p: number): number {
  const n = sorted.length;
  if (n === 1) return sorted[0]!;
  const idx = (p / 100) * (n - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo]!;
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (idx - lo);
}

/** Round to one decimal for display-friendly means/std devs. */
function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function summarize(values: number[]): Summary | null {
  const n = values.length;
  if (n === 0) return null;

  const sorted = [...values].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const mean = sum / n;
  const variance = sorted.reduce((acc, v) => acc + (v - mean) ** 2, 0) / n;

  return {
    count: n,
    mean: round1(mean),
    min: sorted[0]!,
    max: sorted[n - 1]!,
    median: round1(percentile(sorted, 50)),
    stdDev: round1(Math.sqrt(variance)),
    p25: round1(percentile(sorted, 25)),
    p75: round1(percentile(sorted, 75)),
  };
}

export interface Statistics {
  /** Total number of readings. */
  total: number;
  systolic: Summary | null;
  diastolic: Summary | null;
  pulse: Summary | null;
  /** Readings recorded in the current calendar week / month / year. */
  thisWeek: number;
  thisMonth: number;
  thisYear: number;
  /** Distinct calendar days with at least one reading. */
  daysTracked: number;
  /** Elapsed days this month (up to today) with no reading. */
  daysMissedThisMonth: number;
  /** Mean readings per tracked day (0 when nothing recorded). */
  avgPerDay: number;
  currentStreak: number;
  longestStreak: number;
  /** ISO datetime of the earliest / latest reading (null when empty). */
  firstReading: string | null;
  lastReading: string | null;
}

const EMPTY_STATISTICS: Statistics = {
  total: 0,
  systolic: null,
  diastolic: null,
  pulse: null,
  thisWeek: 0,
  thisMonth: 0,
  thisYear: 0,
  daysTracked: 0,
  daysMissedThisMonth: 0,
  avgPerDay: 0,
  currentStreak: 0,
  longestStreak: 0,
  firstReading: null,
  lastReading: null,
};

export function computeStatistics(measurements: Measurement[], now: Date = new Date()): Statistics {
  if (measurements.length === 0) return EMPTY_STATISTICS;

  let thisWeek = 0;
  let thisMonth = 0;
  let thisYear = 0;
  let firstReading = measurements[0]!.datetime;
  let firstTime = parseISO(firstReading).getTime();
  let lastReading = measurements[0]!.datetime;
  let lastTime = firstTime;

  for (const m of measurements) {
    const dt = parseISO(m.datetime);
    const ms = dt.getTime();
    if (isSameWeek(dt, now, { weekStartsOn: 6 })) thisWeek += 1;
    if (isSameMonth(dt, now)) thisMonth += 1;
    if (isSameYear(dt, now)) thisYear += 1;
    if (ms < firstTime) {
      firstTime = ms;
      firstReading = m.datetime;
    }
    if (ms > lastTime) {
      lastTime = ms;
      lastReading = m.datetime;
    }
  }

  const trackedDays = daysWithData(measurements);
  const daysTracked = trackedDays.size;
  const streaks = computeStreaks(measurements, now);

  // Distinct days this month (from the 1st to today) that have a reading, vs.
  // the number of days elapsed — the difference is the days missed so far.
  const monthStart = startOfMonth(now);
  let elapsedDays = 0;
  let trackedThisMonth = 0;
  for (const cursor = new Date(monthStart); cursor <= now; cursor.setDate(cursor.getDate() + 1)) {
    elapsedDays += 1;
    if (trackedDays.has(dayKey(cursor))) trackedThisMonth += 1;
  }

  return {
    total: measurements.length,
    systolic: summarize(measurements.map((m) => m.systolic)),
    diastolic: summarize(measurements.map((m) => m.diastolic)),
    pulse: summarize(measurements.map((m) => m.pulse)),
    thisWeek,
    thisMonth,
    thisYear,
    daysTracked,
    daysMissedThisMonth: Math.max(0, elapsedDays - trackedThisMonth),
    avgPerDay: daysTracked === 0 ? 0 : Math.round((measurements.length / daysTracked) * 10) / 10,
    currentStreak: streaks.current,
    longestStreak: streaks.longest,
    firstReading,
    lastReading,
  };
}
