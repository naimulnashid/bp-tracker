import { z } from 'zod';
import { BP_LIMITS } from './enum-values';
import { ArmUsedSchema, MedicineDoseSchema, SymptomSchema } from './enums';
import { UuidSchema } from './supabaseRow';

/** ISO-8601 timestamp string (e.g. "2026-07-09T08:30:00.000Z"). */
const isoDateTime = z.string().datetime({ offset: true });

/** Longest medicine name we store (keeps notes-sized text out of the field). */
const MEDICINE_NAME_MAX = 100;

/**
 * Upgrade a legacy record (boolean `medicineTaken`, no dose/name) to the current
 * shape so old JSON backups still restore. `medicineTaken: true` becomes a full
 * dose; anything else becomes `none`. Applied via {@link z.preprocess} on both
 * the stored and the input schemas.
 */
function migrateMedicineFields(value: unknown): unknown {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const obj = value as Record<string, unknown>;
    if (!('medicineDose' in obj) && 'medicineTaken' in obj) {
      return { ...obj, medicineDose: obj.medicineTaken ? 'full' : 'none' };
    }
  }
  return value;
}

/**
 * The canonical stored Measurement record.
 *
 * This mirrors the SQLite row and the future cloud row exactly, so the same
 * object round-trips through export/import and (later) Supabase without
 * transformation. `symptoms` is persisted as a JSON array.
 */
export const MeasurementSchema = z.preprocess(
  migrateMedicineFields,
  z.object({
    id: UuidSchema,
    datetime: isoDateTime,
    systolic: z.number().int(),
    diastolic: z.number().int(),
    pulse: z.number().int(),
    armUsed: ArmUsedSchema,
    medicineDose: MedicineDoseSchema,
    medicineName: z.string().max(MEDICINE_NAME_MAX).default(''),
    symptoms: z.array(SymptomSchema),
    notes: z.string(),
    createdAt: isoDateTime,
    updatedAt: isoDateTime,
  }),
);
export type Measurement = z.infer<typeof MeasurementSchema>;

/**
 * Builds a string-in / number-out validator for a vital sign field.
 * Input arrives from a text field as a string; we require it, ensure it is a
 * whole number, and keep it inside plausibility bounds — with plain-language
 * messages suitable for an elderly user.
 */
function vitalField(label: string, limits: { min: number; max: number }) {
  return z
    .string({ error: (issue) => (issue.input === undefined ? `${label} is required` : undefined) })
    .trim()
    .min(1, `${label} is required`)
    .regex(/^\d+$/, `${label} must be a whole number`)
    .transform((value) => Number(value))
    .refine((n) => n >= limits.min, `${label} looks too low (below ${limits.min})`)
    .refine((n) => n <= limits.max, `${label} looks too high (above ${limits.max})`);
}

/** Allow up to 1 minute of clock skew so "now" never reads as the future. */
const CLOCK_SKEW_MS = 60_000;

/**
 * Validation schema for the Add / Edit Measurement form.
 *
 * `z.input`  → what React Hook Form holds (systolic/diastolic/pulse as strings).
 * `z.output` → the parsed, typed values (numbers) ready to persist.
 */
export const MeasurementInputSchema = z.object({
  datetime: isoDateTime.refine(
    (value) => new Date(value).getTime() <= Date.now() + CLOCK_SKEW_MS,
    'Date and time cannot be in the future',
  ),
  systolic: vitalField('Systolic', BP_LIMITS.systolic),
  diastolic: vitalField('Diastolic', BP_LIMITS.diastolic),
  pulse: vitalField('Pulse', BP_LIMITS.pulse),
  armUsed: ArmUsedSchema,
  medicineDose: MedicineDoseSchema,
  medicineName: z.string().trim().max(MEDICINE_NAME_MAX, 'Medicine name is too long').default(''),
  symptoms: z
    .array(SymptomSchema)
    .transform((values) => (values.length === 0 ? (['none'] as const).slice() : values))
    .refine(
      (values) => !(values.includes('none') && values.length > 1),
      "Unselect 'None' before adding specific symptoms",
    ),
  notes: z.string().max(1000, 'Notes are too long').default(''),
});

/** Parsed form output (numbers) — safe to persist. */
export type MeasurementInput = z.output<typeof MeasurementInputSchema>;
/** Raw form values (numeric fields as strings) — use for RHF `defaultValues`. */
export type MeasurementFormValues = z.input<typeof MeasurementInputSchema>;

/**
 * Assemble a complete Measurement record from validated form input.
 * Kept pure (id + timestamp injected) so it is trivial to unit test.
 */
export function createMeasurement(
  input: MeasurementInput,
  id: string,
  now: string = new Date().toISOString(),
): Measurement {
  return {
    id,
    datetime: input.datetime,
    systolic: input.systolic,
    diastolic: input.diastolic,
    pulse: input.pulse,
    armUsed: input.armUsed,
    medicineDose: input.medicineDose,
    medicineName: input.medicineName,
    symptoms: input.symptoms,
    notes: input.notes,
    createdAt: now,
    updatedAt: now,
  };
}

/** Apply validated edits to an existing record, bumping `updatedAt`. */
export function applyMeasurementEdit(
  existing: Measurement,
  input: MeasurementInput,
  now: string = new Date().toISOString(),
): Measurement {
  return {
    ...existing,
    datetime: input.datetime,
    systolic: input.systolic,
    diastolic: input.diastolic,
    pulse: input.pulse,
    armUsed: input.armUsed,
    medicineDose: input.medicineDose,
    medicineName: input.medicineName,
    symptoms: input.symptoms,
    notes: input.notes,
    updatedAt: now,
  };
}
