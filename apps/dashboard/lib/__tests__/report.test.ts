import type { Measurement } from '@bp-tracker/schema';
import { describe, expect, it } from 'vitest';
import { filterByRange } from '../report';

function reading(datetime: string): Measurement {
  return {
    id: datetime,
    datetime,
    systolic: 120,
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

const now = new Date('2026-07-15T12:00:00');
const data = [
  reading('2026-07-14T08:00:00'), // 1 day ago
  reading('2026-06-20T08:00:00'), // ~25 days ago
  reading('2026-05-01T08:00:00'), // ~75 days ago
  reading('2026-01-10T08:00:00'), // this year, out of 90d
  reading('2025-11-01T08:00:00'), // last year
];

describe('filterByRange', () => {
  it('keeps only the last 7 days', () => {
    expect(filterByRange(data, '7d', now).map((m) => m.datetime)).toEqual(['2026-07-14T08:00:00']);
  });

  it('keeps only the last 30 days', () => {
    expect(filterByRange(data, '30d', now).map((m) => m.datetime)).toEqual([
      '2026-07-14T08:00:00',
      '2026-06-20T08:00:00',
    ]);
  });

  it('keeps only the last 90 days', () => {
    expect(filterByRange(data, '90d', now)).toHaveLength(3);
  });

  it('keeps the current calendar year', () => {
    expect(filterByRange(data, 'year', now)).toHaveLength(4);
  });

  it('keeps everything for all, preserving order', () => {
    expect(filterByRange(data, 'all', now)).toEqual(data);
  });
});
