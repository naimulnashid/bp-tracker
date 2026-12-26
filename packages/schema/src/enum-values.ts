/**
 * Enum values, labels, and limits with no Zod import, so browser bundles that
 * only need labels do not ship the validation library.
 */

/**
 * Which arm the blood pressure reading was taken on.
 * Stored as a stable string so it survives export/import and future cloud sync.
 */
export const armUsedValues = ['left', 'right'] as const;
export type ArmUsed = (typeof armUsedValues)[number];

export const ARM_USED_LABELS: Record<ArmUsed, string> = {
  left: 'Left Arm',
  right: 'Right Arm',
};

/**
 * How much of the prescribed dose was taken for a reading.
 * `none` means the medicine was skipped. Stored as a stable string so it
 * survives export/import and cloud sync. (Replaces the earlier boolean
 * "medicine taken?" — a full dose or a half dose both count as "taken".)
 */
export const medicineDoseValues = ['full', 'half', 'none'] as const;
export type MedicineDose = (typeof medicineDoseValues)[number];

export const MEDICINE_DOSE_LABELS: Record<MedicineDose, string> = {
  full: 'Full',
  half: 'Half',
  none: 'None',
};

/** Whether any medicine was taken (full or half dose). Used by filters/charts. */
export function medicineWasTaken(dose: MedicineDose): boolean {
  return dose !== 'none';
}

/**
 * Symptoms recorded alongside a measurement (multi-select).
 * `none` is mutually exclusive with the other values (enforced in the input schema).
 */
export const symptomValues = [
  'none',
  'headache',
  'dizziness',
  'weakness',
  'blurred_vision',
  'chest_discomfort',
  'fatigue',
  'other',
] as const;
export type Symptom = (typeof symptomValues)[number];

export const SYMPTOM_LABELS: Record<Symptom, string> = {
  none: 'None',
  headache: 'Headache',
  dizziness: 'Dizziness',
  weakness: 'Weakness',
  blurred_vision: 'Blurred vision',
  chest_discomfort: 'Chest discomfort',
  fatigue: 'Fatigue',
  other: 'Other',
};

/**
 * Plausibility bounds used purely for input validation.
 * These are NOT medical thresholds and imply no diagnosis — they only stop
 * obvious typos (e.g. a systolic of 1200) from entering the record.
 */
export const BP_LIMITS = {
  systolic: { min: 40, max: 300 },
  diastolic: { min: 20, max: 200 },
  pulse: { min: 20, max: 250 },
} as const;
