import type { Measurement } from '@bp-tracker/schema';
import { describe, expect, it } from 'vitest';
import { compareSeries } from '../compare';

function reading(datetime: string, systolic: number): Measurement {
  return {
    id: `${datetime}-${systolic}`,
    datetime,
    systolic,
    diastolic: 80,
    pulse: 70,
    armUsed: 'left',
    medicineDose: 'none',
    medicineName: '',
    symptoms: [],
    notes: '',
    createdAt: datetime,
    updatedAt: datetime,
  };
}

describe('compareSeries', () => {
  it('aligns both subsets on shared day buckets', () => {
    const left = [reading('2026-07-10T08:00:00', 120), reading('2026-07-10T20:00:00', 130)];
    const right = [reading('2026-07-10T12:00:00', 140)];

    const points = compareSeries(left, right, 'day', 'systolic', 30);
    expect(points).toEqual([{ key: '2026-07-10', date: expect.any(Date), a: 125, b: 140 }]);
  });

  it('leaves null where one subset has no readings, sorted oldest first', () => {
    const left = [reading('2026-07-11T08:00:00', 118)];
    const right = [reading('2026-07-09T08:00:00', 135)];

    const points = compareSeries(left, right, 'day', 'systolic', 30);
    expect(points.map((p) => [p.key, p.a, p.b])).toEqual([
      ['2026-07-09', null, 135],
      ['2026-07-11', 118, null],
    ]);
  });

  it('keeps only the most recent buckets when over the limit', () => {
    const left = [
      reading('2026-07-01T08:00:00', 120),
      reading('2026-07-02T08:00:00', 122),
      reading('2026-07-03T08:00:00', 124),
    ];
    const points = compareSeries(left, [], 'day', 'systolic', 2);
    expect(points.map((p) => p.key)).toEqual(['2026-07-02', '2026-07-03']);
  });
});
