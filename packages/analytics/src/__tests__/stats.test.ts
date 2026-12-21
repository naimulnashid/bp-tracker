import { describe, expect, it } from 'vitest';
import { computeStatistics, summarize } from '../stats';
import { reading } from './factories';

describe('summarize', () => {
  it('returns null for an empty series', () => {
    expect(summarize([])).toBeNull();
  });

  it('handles a single value (stdDev 0, all quantiles equal)', () => {
    expect(summarize([120])).toEqual({
      count: 1,
      mean: 120,
      min: 120,
      max: 120,
      median: 120,
      stdDev: 0,
      p25: 120,
      p75: 120,
    });
  });

  it('computes mean/median/stdDev/quartiles with interpolation', () => {
    // variance of [1,2,3,4] = 1.25 → stdDev ≈ 1.118 → 1.1
    expect(summarize([4, 1, 3, 2])).toEqual({
      count: 4,
      mean: 2.5,
      min: 1,
      max: 4,
      median: 2.5,
      stdDev: 1.1,
      p25: 1.8,
      p75: 3.3,
    });
  });

  it('uses the exact middle value for odd-length series', () => {
    expect(summarize([130, 110, 120])?.median).toBe(120);
  });
});

describe('computeStatistics', () => {
  const now = new Date('2026-07-15T12:00:00'); // Wednesday, July 2026

  it('returns the empty object for no measurements', () => {
    const stats = computeStatistics([], now);
    expect(stats.total).toBe(0);
    expect(stats.systolic).toBeNull();
    expect(stats.currentStreak).toBe(0);
    expect(stats.firstReading).toBeNull();
  });

  it('computes counts, buckets, streaks and first/last readings', () => {
    const measurements = [
      reading('2026-07-15T08:00:00', 120, 80, 70),
      reading('2026-07-15T20:00:00', 130, 86, 76),
      reading('2026-07-14T08:00:00', 118, 78, 68),
      reading('2026-07-01T08:00:00', 125, 82, 72),
      reading('2026-06-20T08:00:00', 122, 81, 71),
      reading('2025-12-31T08:00:00', 128, 84, 74),
    ];

    const stats = computeStatistics(measurements, now);

    expect(stats.total).toBe(6);
    expect(stats.thisWeek).toBe(3); // Sun Jul 12 – today: the 14th + two on the 15th
    expect(stats.thisMonth).toBe(4);
    expect(stats.thisYear).toBe(5);
    expect(stats.daysTracked).toBe(5);
    expect(stats.daysMissedThisMonth).toBe(12); // 15 elapsed days − readings on the 1st, 14th, 15th
    expect(stats.avgPerDay).toBe(1.2); // 6 readings / 5 tracked days
    expect(stats.currentStreak).toBe(2); // 15th + 14th, gap on the 13th
    expect(stats.longestStreak).toBe(2);
    expect(stats.firstReading).toBe('2025-12-31T08:00:00');
    expect(stats.lastReading).toBe('2026-07-15T20:00:00');

    expect(stats.systolic?.min).toBe(118);
    expect(stats.systolic?.max).toBe(130);
    expect(stats.pulse?.count).toBe(6);
  });

  it('orders firstReading and lastReading chronologically across mixed timezone offsets', () => {
    // 2026-07-15T10:00:00+06:00 is 04:00Z (earlier), whereas 2026-07-15T06:00:00Z is 06:00Z (later).
    const measurements = [
      reading('2026-07-15T06:00:00Z', 122, 80, 70),
      reading('2026-07-15T10:00:00+06:00', 118, 78, 68),
    ];
    const stats = computeStatistics(measurements, now);
    expect(stats.firstReading).toBe('2026-07-15T10:00:00+06:00');
    expect(stats.lastReading).toBe('2026-07-15T06:00:00Z');
  });
});
