/**
 * Test data helpers. Datetimes deliberately have no timezone offset so they
 * parse as local time — day-bucketing assertions then hold in any timezone
 * (dev machine is UTC+6, CI is UTC).
 */
import type { Measurement } from '@bp-tracker/schema';

let seq = 0;

export function makeMeasurement(overrides: Partial<Measurement> = {}): Measurement {
  seq += 1;
  return {
    id: `00000000-0000-4000-8000-${String(seq).padStart(12, '0')}`,
    datetime: '2026-07-15T08:00:00',
    systolic: 120,
    diastolic: 80,
    pulse: 70,
    armUsed: 'left',
    medicineDose: 'none',
    medicineName: '',
    symptoms: [],
    notes: '',
    createdAt: '2026-07-15T08:00:00',
    updatedAt: '2026-07-15T08:00:00',
    ...overrides,
  };
}

/** Shorthand: one measurement at a local datetime with given vitals. */
export function reading(datetime: string, systolic = 120, diastolic = 80, pulse = 70): Measurement {
  return makeMeasurement({ datetime, systolic, diastolic, pulse });
}
