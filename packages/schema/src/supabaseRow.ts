import { z } from 'zod';
import { type MedicineDose, type Symptom } from './enum-values';
import { type Measurement } from './measurement';

/**
 * Shared UUID validator for API routes and sync payloads. `guid`, not `uuid`:
 * since zod 4 the latter refuses ids Postgres accepts, and a reading saved with
 * one would no longer load.
 */
export const UuidSchema = z.guid();

export const AcceptInviteInputSchema = z.object({
  grantId: UuidSchema,
});

export const CaregiverDataQuerySchema = z.object({
  patientId: UuidSchema.optional(),
  from: z.string().datetime({ offset: true }).optional(),
  to: z.string().datetime({ offset: true }).optional(),
  page: z.coerce.number().int().min(1).max(10_000).optional(),
  pageSize: z.coerce.number().int().min(1).max(500).optional(),
});

/** Canonical snake_case row returned by `bp_tracker.measurements` (and legacy `public`). */
export interface SupabaseMeasurementRow {
  id: string;
  user_id: string;
  datetime: string;
  systolic: number;
  diastolic: number;
  pulse: number;
  arm_used: string;
  medicine_taken?: boolean | null;
  medicine_dose: string | null;
  medicine_name: string | null;
  symptoms: unknown;
  notes: string | null;
  created_at: string;
  updated_at: string;
  server_updated_at?: string | null;
  deleted_at?: string | null;
}

/** Coerce a stored value into a valid dose, tolerating legacy/NULL rows. */
export function parseMedicineDose(value: string | null | undefined): MedicineDose {
  return value === 'full' || value === 'half' || value === 'none' ? value : 'none';
}

export function supabaseRowToMeasurement(row: SupabaseMeasurementRow): Measurement {
  return {
    id: row.id,
    datetime: row.datetime,
    systolic: row.systolic,
    diastolic: row.diastolic,
    pulse: row.pulse,
    armUsed: row.arm_used === 'right' ? 'right' : 'left',
    medicineDose: parseMedicineDose(row.medicine_dose ?? (row.medicine_taken ? 'full' : 'none')),
    medicineName: row.medicine_name ?? '',
    symptoms: Array.isArray(row.symptoms) ? (row.symptoms as Symptom[]) : [],
    notes: row.notes ?? '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
