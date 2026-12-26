import { describe, expect, it } from 'vitest';
import {
  AcceptInviteInputSchema,
  BackupFileSchema,
  CaregiverDataQuerySchema,
  MeasurementInputSchema,
  MeasurementSchema,
  csvCell,
  sanitizeCsvCell,
  supabaseRowToMeasurement,
} from '../index';

const VALID_UUID = '01948c8a-7f2a-7b3c-8d4e-5f6a7b8c9d0e';

describe('MeasurementSchema and legacy migration', () => {
  it('upgrades legacy medicineTaken boolean records to medicineDose', () => {
    const parsed = MeasurementSchema.parse({
      id: VALID_UUID,
      datetime: '2026-07-09T08:30:00.000Z',
      systolic: 120,
      diastolic: 80,
      pulse: 70,
      armUsed: 'left',
      medicineTaken: true,
      symptoms: ['none'],
      notes: '',
      createdAt: '2026-07-09T08:30:00.000Z',
      updatedAt: '2026-07-09T08:30:00.000Z',
    });
    expect(parsed.medicineDose).toBe('full');
    expect(parsed.medicineName).toBe('');
  });

  it('validates MeasurementInputSchema bounds and mutually exclusive symptoms', () => {
    const ok = MeasurementInputSchema.parse({
      datetime: '2026-07-09T08:30:00.000Z',
      systolic: '125',
      diastolic: '82',
      pulse: '72',
      armUsed: 'right',
      medicineDose: 'half',
      medicineName: '  Amlodipine  ',
      symptoms: [],
      notes: 'After breakfast',
    });
    expect(ok.systolic).toBe(125);
    expect(ok.medicineName).toBe('Amlodipine');
    expect(ok.symptoms).toEqual(['none']);

    expect(
      MeasurementInputSchema.safeParse({
        datetime: '2026-07-09T08:30:00.000Z',
        systolic: '400',
        diastolic: '80',
        pulse: '70',
        armUsed: 'left',
        medicineDose: 'none',
        medicineName: '',
        symptoms: ['none', 'headache'],
        notes: '',
      }).success,
    ).toBe(false);
  });

  it('accepts every id Postgres does, not only the standard UUID versions', () => {
    for (const id of [
      '00000000-0000-0000-0000-000000000001',
      'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    ]) {
      expect(AcceptInviteInputSchema.safeParse({ grantId: id }).success).toBe(true);
    }
  });

  it('validates BackupFileSchema envelope', () => {
    const ok = BackupFileSchema.safeParse({
      schemaVersion: 1,
      exportedAt: '2026-12-20T12:00:00.000Z',
      appVersion: '1.0.0',
      measurements: [],
    });
    expect(ok.success).toBe(true);
  });
});

describe('CSV formula-injection sanitization', () => {
  it('prefixes formula-triggering characters with a single quote', () => {
    expect(sanitizeCsvCell('=CMD("calc")')).toBe('\'=CMD("calc")');
    expect(sanitizeCsvCell('+1+1')).toBe("'+1+1");
    expect(sanitizeCsvCell('-2+3')).toBe("'-2+3");
    expect(sanitizeCsvCell('@SUM(A1:A2)')).toBe("'@SUM(A1:A2)");
    expect(sanitizeCsvCell('  =1+1')).toBe("'  =1+1");
    expect(sanitizeCsvCell('\t=1+1')).toBe("'\t=1+1");
  });

  it('leaves numbers and normal strings unprefixed and quotes commas/quotes/newlines', () => {
    expect(csvCell(120)).toBe('120');
    expect(csvCell('Normal note')).toBe('Normal note');
    expect(csvCell('Line 1\nLine 2')).toBe('"Line 1\nLine 2"');
    expect(csvCell('=1+1, "bad"')).toBe('"\'=1+1, ""bad"""');
  });
});

describe('Supabase row mapper and API input schemas', () => {
  it('maps snake_case bp_tracker rows and falls back to legacy medicine_taken', () => {
    const mapped = supabaseRowToMeasurement({
      id: VALID_UUID,
      user_id: VALID_UUID,
      datetime: '2026-12-20T08:00:00+00:00',
      systolic: 132,
      diastolic: 84,
      pulse: 74,
      arm_used: 'right',
      medicine_taken: true,
      medicine_dose: null,
      medicine_name: null,
      symptoms: ['headache'],
      notes: null,
      created_at: '2026-12-20T08:00:00+00:00',
      updated_at: '2026-12-20T08:00:00+00:00',
    });
    expect(mapped.armUsed).toBe('right');
    expect(mapped.medicineDose).toBe('full');
    expect(mapped.medicineName).toBe('');
    expect(mapped.notes).toBe('');
    expect(mapped.symptoms).toEqual(['headache']);
  });

  it('rejects non-UUID grantId and out-of-range query pagination', () => {
    expect(AcceptInviteInputSchema.safeParse({ grantId: 'not-a-uuid' }).success).toBe(false);
    expect(AcceptInviteInputSchema.safeParse({ grantId: VALID_UUID }).success).toBe(true);
    expect(CaregiverDataQuerySchema.safeParse({ page: '0' }).success).toBe(false);
    expect(CaregiverDataQuerySchema.safeParse({ pageSize: '501' }).success).toBe(false);
    expect(
      CaregiverDataQuerySchema.safeParse({ patientId: VALID_UUID, page: '2', pageSize: '50' })
        .success,
    ).toBe(true);
  });
});
