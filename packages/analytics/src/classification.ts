/**
 * Blood-pressure classification.
 *
 * Categorises a reading into a band based on **configurable guideline
 * thresholds** (WHO / ISH-style office-BP classification by default), including
 * hypotension. This is a descriptive reference categorisation only — it is NOT a
 * diagnosis and carries no personalised medical advice. Swap the {@link BpGuideline}
 * to follow a different clinical guideline.
 *
 * Pure and framework-agnostic so the mobile app and the dashboard classify
 * identically. Every UI that shows a colour MUST also show the text label — the
 * category is never conveyed by colour alone.
 */
import type { Measurement } from '@bp-tracker/schema';

export type BpCategoryId =
  'hypotension' | 'optimal' | 'normal' | 'high_normal' | 'grade1' | 'grade2' | 'grade3';

/** Ordered list of every category, lowest reading band → highest. */
export const BP_CATEGORY_IDS: readonly BpCategoryId[] = [
  'hypotension',
  'optimal',
  'normal',
  'high_normal',
  'grade1',
  'grade2',
  'grade3',
];

/** Badge fill + on-fill text colour for a UI theme. */
export interface ThemeColor {
  fill: string;
  on: string;
}

export interface BpCategoryColors {
  light: ThemeColor;
  dark: ThemeColor;
}

export interface BpCategoryMeta {
  id: BpCategoryId;
  /** Full descriptive label, e.g. "Grade 1 Hypertension". */
  label: string;
  /** Compact label for chips / axes, e.g. "Optimal". */
  shortLabel: string;
  /** Ascending clinical order (0 = hypotension … 6 = grade 3). */
  order: number;
  /** Colourblind-considered, high-contrast fills for light + dark themes. */
  colors: BpCategoryColors;
}

/**
 * Category presentation metadata. Colours progress blue (low) → green/teal
 * (healthy) → amber → orange → red (high); paired everywhere with the text
 * label so meaning never depends on colour perception.
 */
export const BP_CATEGORIES: Record<BpCategoryId, BpCategoryMeta> = {
  hypotension: {
    id: 'hypotension',
    label: 'Low (hypotension)',
    shortLabel: 'Low',
    order: 0,
    colors: { light: { fill: '#1565C0', on: '#FFFFFF' }, dark: { fill: '#7FB0FF', on: '#06203F' } },
  },
  optimal: {
    id: 'optimal',
    label: 'Optimal',
    shortLabel: 'Optimal',
    order: 1,
    colors: { light: { fill: '#2E7D32', on: '#FFFFFF' }, dark: { fill: '#6FD98A', on: '#06280F' } },
  },
  normal: {
    id: 'normal',
    label: 'Normal',
    shortLabel: 'Normal',
    order: 2,
    colors: { light: { fill: '#00838F', on: '#FFFFFF' }, dark: { fill: '#55D6E0', on: '#00201F' } },
  },
  high_normal: {
    id: 'high_normal',
    label: 'High–normal',
    shortLabel: 'High-normal',
    order: 3,
    colors: { light: { fill: '#F9A825', on: '#1A1500' }, dark: { fill: '#FFD35C', on: '#241A00' } },
  },
  grade1: {
    id: 'grade1',
    label: 'Grade 1 Hypertension',
    shortLabel: 'Grade 1 Hypertension',
    order: 4,
    // Dark ink on #EF6C00 clears WCAG AA at 6.16:1 (white on #EF6C00 was 3.08:1).
    colors: { light: { fill: '#EF6C00', on: '#1A0E00' }, dark: { fill: '#FFA24D', on: '#2A1500' } },
  },
  grade2: {
    id: 'grade2',
    label: 'Grade 2 Hypertension',
    shortLabel: 'Grade 2 Hypertension',
    order: 5,
    // Deepened from #D84315 (4.44:1) to #C6370B (5.31:1) to clear WCAG AA.
    colors: { light: { fill: '#C6370B', on: '#FFFFFF' }, dark: { fill: '#FF8A5C', on: '#2A0E00' } },
  },
  grade3: {
    id: 'grade3',
    label: 'Grade 3 Hypertension',
    shortLabel: 'Grade 3 Hypertension',
    order: 6,
    colors: { light: { fill: '#B71C1C', on: '#FFFFFF' }, dark: { fill: '#FF7A7A', on: '#2A0000' } },
  },
};

/** Non-hypotension bands, defined by exclusive upper bounds (null = open top). */
export interface BpBand {
  id: Exclude<BpCategoryId, 'hypotension'>;
  systolicBelow: number | null;
  diastolicBelow: number | null;
}

export interface BpGuideline {
  id: string;
  name: string;
  /** A reading below either cutoff is hypotension (unless it is hypertensive). */
  hypotension: { systolicBelow: number; diastolicBelow: number };
  /** Ascending bands: optimal → grade 3. */
  bands: BpBand[];
  /** Index in `bands` at/after which a reading counts as hypertension. */
  hypertensionFromIndex: number;
}

/**
 * Default guideline: WHO / ISH-aligned office-BP classification (matches the
 * widely used ESH/ESC bands), with hypotension at <90/<60 mmHg.
 */
export const WHO_GUIDELINE: BpGuideline = {
  id: 'who-ish',
  name: 'WHO / ISH',
  hypotension: { systolicBelow: 90, diastolicBelow: 60 },
  bands: [
    { id: 'optimal', systolicBelow: 120, diastolicBelow: 80 },
    { id: 'normal', systolicBelow: 130, diastolicBelow: 85 },
    { id: 'high_normal', systolicBelow: 140, diastolicBelow: 90 },
    { id: 'grade1', systolicBelow: 160, diastolicBelow: 100 },
    { id: 'grade2', systolicBelow: 180, diastolicBelow: 110 },
    { id: 'grade3', systolicBelow: null, diastolicBelow: null },
  ],
  hypertensionFromIndex: 3, // grade1
};

/** Index of the first band whose exclusive upper bound the value stays under. */
function bandIndex(
  value: number,
  bands: BpBand[],
  key: 'systolicBelow' | 'diastolicBelow',
): number {
  for (let i = 0; i < bands.length; i++) {
    const bound = bands[i]![key];
    if (bound === null || value < bound) return i;
  }
  return bands.length - 1;
}

/**
 * Classify a systolic/diastolic pair.
 *
 * Rule: systolic and diastolic are each mapped to a band and the **higher** band
 * wins. Hypertension takes precedence — a reading reaching any hypertension band
 * is never reported as low. Only when neither value is hypertensive does a low
 * systolic or diastolic yield hypotension.
 */
export function classifyBloodPressure(
  systolic: number,
  diastolic: number,
  guideline: BpGuideline = WHO_GUIDELINE,
): BpCategoryMeta {
  const sysIdx = bandIndex(systolic, guideline.bands, 'systolicBelow');
  const diaIdx = bandIndex(diastolic, guideline.bands, 'diastolicBelow');
  const maxIdx = Math.max(sysIdx, diaIdx);

  if (maxIdx >= guideline.hypertensionFromIndex) {
    return BP_CATEGORIES[guideline.bands[maxIdx]!.id];
  }
  if (
    systolic < guideline.hypotension.systolicBelow ||
    diastolic < guideline.hypotension.diastolicBelow
  ) {
    return BP_CATEGORIES.hypotension;
  }
  return BP_CATEGORIES[guideline.bands[maxIdx]!.id];
}

/** Classify a stored measurement. */
export function classifyMeasurement(
  m: Pick<Measurement, 'systolic' | 'diastolic'>,
  guideline: BpGuideline = WHO_GUIDELINE,
): BpCategoryMeta {
  return classifyBloodPressure(m.systolic, m.diastolic, guideline);
}

/** Count of readings in each category (all categories present, zero-filled). */
export function categoryDistribution(
  measurements: Pick<Measurement, 'systolic' | 'diastolic'>[],
  guideline: BpGuideline = WHO_GUIDELINE,
): Record<BpCategoryId, number> {
  const counts = Object.fromEntries(BP_CATEGORY_IDS.map((id) => [id, 0])) as Record<
    BpCategoryId,
    number
  >;
  for (const m of measurements) counts[classifyMeasurement(m, guideline).id] += 1;
  return counts;
}
