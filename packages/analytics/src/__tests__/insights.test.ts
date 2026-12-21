import { describe, expect, it } from 'vitest';
import { averagesByPeriod, computeStreaks, dayKey, daysWithData, groupByDay } from '../insights';
import { reading } from './factories';

describe('dayKey / daysWithData / groupByDay', () => {
  it('keys by the local calendar day', () => {
    expect(dayKey('2026-07-10T23:30:00')).toBe('2026-07-10');
    expect(dayKey(new Date(2026, 6, 10, 0, 5))).toBe('2026-07-10');
  });

  it('collects distinct days and groups readings preserving order', () => {
    const a = reading('2026-07-10T08:00:00');
    const b = reading('2026-07-10T20:00:00');
    const c = reading('2026-07-11T08:00:00');

    expect(daysWithData([a, b, c])).toEqual(new Set(['2026-07-10', '2026-07-11']));

    const grouped = groupByDay([a, b, c]);
    expect(grouped.get('2026-07-10')).toEqual([a, b]);
    expect(grouped.get('2026-07-11')).toEqual([c]);
  });
});

describe('computeStreaks', () => {
  const today = new Date('2026-07-15T12:00:00');

  it('is zero for no data', () => {
    expect(computeStreaks([], today)).toEqual({ current: 0, longest: 0 });
  });

  it('current streak counts back from today and stops at a gap', () => {
    const streaks = computeStreaks(
      [
        reading('2026-07-15T08:00:00'),
        reading('2026-07-14T08:00:00'),
        reading('2026-07-12T08:00:00'), // gap on the 13th
        reading('2026-07-11T08:00:00'),
        reading('2026-07-10T08:00:00'),
      ],
      today,
    );
    expect(streaks.current).toBe(2);
    expect(streaks.longest).toBe(3); // 10th–12th
  });

  it('current streak is 0 when today has no reading', () => {
    const streaks = computeStreaks([reading('2026-07-14T08:00:00')], today);
    expect(streaks).toEqual({ current: 0, longest: 1 });
  });

  it('multiple readings on one day count as a single streak day', () => {
    const streaks = computeStreaks(
      [reading('2026-07-15T08:00:00'), reading('2026-07-15T20:00:00')],
      today,
    );
    expect(streaks).toEqual({ current: 1, longest: 1 });
  });
});

describe('averagesByPeriod', () => {
  it('averages per day with rounding, sorted oldest first', () => {
    const buckets = averagesByPeriod(
      [
        reading('2026-07-11T08:00:00', 130, 86, 75),
        reading('2026-07-10T08:00:00', 120, 80, 70),
        reading('2026-07-10T20:00:00', 130, 86, 75),
      ],
      'day',
    );

    expect(buckets.map((b) => b.key)).toEqual(['2026-07-10', '2026-07-11']);
    expect(buckets[0]).toMatchObject({
      count: 2,
      systolic: 125,
      diastolic: 83,
      pulse: 73, // 72.5 rounds up
    });
    expect(buckets[1]).toMatchObject({ count: 1, systolic: 130 });
  });

  it('buckets weeks starting on Saturday', () => {
    const buckets = averagesByPeriod(
      [
        reading('2026-07-06T08:00:00'), // Monday (week of Sat 2026-07-04)
        reading('2026-07-08T08:00:00'), // Wednesday, same Saturday-first week
        reading('2026-07-11T08:00:00'), // Saturday, next week
      ],
      'week',
    );
    expect(buckets.map((b) => b.key)).toEqual(['2026-07-04', '2026-07-11']);
    expect(buckets[0]?.count).toBe(2);
  });

  it('buckets months at the first of the month', () => {
    const buckets = averagesByPeriod(
      [reading('2026-06-20T08:00:00'), reading('2026-07-01T08:00:00')],
      'month',
    );
    expect(buckets.map((b) => b.key)).toEqual(['2026-06-01', '2026-07-01']);
  });
});
