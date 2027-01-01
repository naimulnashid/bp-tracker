import { classifyMeasurement, classifyPulse } from '@bp-tracker/analytics';
import {
  armUsedValues,
  medicineDoseValues,
  supabaseRowToMeasurement,
  symptomValues,
  MeasurementSchema,
} from '@bp-tracker/schema';
import { describe, expect, it } from 'vitest';
import { AMINA, CAREGIVER, NEWCOMER, demoWorld } from '../../../../scripts/demo/demo-data';

const NOW = new Date('2027-01-01T10:00:00+06:00');
const world = demoWorld(NOW);
const accepted = new Set(
  world.grants.filter((g) => g.status === 'accepted').map((g) => g.patient_id),
);
const seen = world.readings.filter((r) => accepted.has(r.user_id));

describe('demo data', () => {
  it('is the same every time, and never in the future', () => {
    expect(demoWorld(NOW)).toEqual(world);
    expect(world.readings.every((r) => new Date(r.datetime) <= NOW)).toBe(true);
    expect(new Set(world.readings.map((r) => r.id)).size).toBe(world.readings.length);
  });

  it('holds readings the app accepts', () => {
    for (const row of world.readings) {
      expect(MeasurementSchema.safeParse(supabaseRowToMeasurement(row)).success).toBe(true);
    }
  });

  it('shows every band, symptom, dose and arm before any invitation is accepted', () => {
    const bands = new Set(seen.map((r) => classifyMeasurement(r).id));
    expect(bands.size).toBe(7);
    expect(new Set(seen.map((r) => classifyPulse(r.pulse).id)).size).toBe(3);
    expect(new Set(seen.flatMap((r) => r.symptoms))).toEqual(new Set(symptomValues));
    expect(new Set(seen.map((r) => r.medicine_dose))).toEqual(new Set(medicineDoseValues));
    expect(new Set(seen.map((r) => r.arm_used))).toEqual(new Set(armUsedValues));
  });

  it('has more readings than one Supabase answer, and an account with none', () => {
    expect(world.readings.filter((r) => r.user_id === AMINA.id).length).toBeGreaterThan(1000);
    expect(world.readings.some((r) => r.user_id === NEWCOMER.id)).toBe(false);
    expect(world.grants.filter((g) => g.status === 'pending')).toHaveLength(2);
    expect(world.users.every((u) => u.email.endsWith('@example.com'))).toBe(true);
    expect(CAREGIVER.name).not.toBe('');
  });
});
