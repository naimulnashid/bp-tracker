/**
 * Pulse-rate (resting heart-rate) classification.
 *
 * Categorises a pulse reading into a band based on **configurable guideline
 * thresholds** (standard adult resting heart-rate ranges by default). Like the
 * blood-pressure classification, this is a descriptive reference categorisation
 * only — it is NOT a diagnosis and carries no personalised medical advice. Swap
 * the {@link PulseGuideline} to follow a different reference range.
 *
 * Pure and framework-agnostic so the mobile app and the dashboard classify
 * identically. Every UI that shows a colour MUST also show the text label — the
 * category is never conveyed by colour alone.
 */
import type { Measurement } from '@bp-tracker/schema';

export type PulseCategoryId = 'low' | 'normal' | 'high';

/** Ordered list of every category, lowest band → highest. */
export const PULSE_CATEGORY_IDS: readonly PulseCategoryId[] = ['low', 'normal', 'high'];

/** Badge fill + on-fill text colour for a UI theme. */
export interface PulseThemeColor {
  fill: string;
  on: string;
}

export interface PulseCategoryColors {
  light: PulseThemeColor;
  dark: PulseThemeColor;
}

export interface PulseCategoryMeta {
  id: PulseCategoryId;
  /** Full descriptive label, e.g. "Low (bradycardia)". */
  label: string;
  /** Compact label for chips / axes, e.g. "Low". */
  shortLabel: string;
  /** Ascending order (0 = low … 2 = high). */
  order: number;
  /** Colourblind-considered, high-contrast fills for light + dark themes. */
  colors: PulseCategoryColors;
}

/**
 * Category presentation metadata. Colours match the blood-pressure palette so
 * the two classifications read consistently: blue (low) → green (normal) →
 * orange-red (high). Paired everywhere with the text label so meaning never
 * depends on colour perception.
 */
export const PULSE_CATEGORIES: Record<PulseCategoryId, PulseCategoryMeta> = {
  low: {
    id: 'low',
    label: 'Slow Pulse',
    shortLabel: 'Slow',
    order: 0,
    colors: { light: { fill: '#1565C0', on: '#FFFFFF' }, dark: { fill: '#7FB0FF', on: '#06203F' } },
  },
  normal: {
    id: 'normal',
    label: 'Normal Pulse',
    shortLabel: 'Normal',
    order: 1,
    colors: { light: { fill: '#2E7D32', on: '#FFFFFF' }, dark: { fill: '#6FD98A', on: '#06280F' } },
  },
  high: {
    id: 'high',
    label: 'Fast Pulse',
    shortLabel: 'Fast',
    order: 2,
    // Deepened from #D84315 (4.44:1) to #C6370B (5.31:1) to clear WCAG AA.
    colors: { light: { fill: '#C6370B', on: '#FFFFFF' }, dark: { fill: '#FF8A5C', on: '#2A0E00' } },
  },
};

/** Ascending bands, each defined by an exclusive upper bound (null = open top). */
export interface PulseBand {
  id: PulseCategoryId;
  /** A reading below this value falls in this band (null = highest band). */
  below: number | null;
}

export interface PulseGuideline {
  id: string;
  name: string;
  /** Ascending bands: low → high. */
  bands: PulseBand[];
}

/**
 * Default guideline: standard adult resting heart rate. Below 60 bpm is low
 * (bradycardia), 60–100 bpm is normal, and above 100 bpm is high (tachycardia).
 */
export const RESTING_PULSE_GUIDELINE: PulseGuideline = {
  id: 'resting-hr',
  name: 'Resting heart rate',
  bands: [
    { id: 'low', below: 60 },
    { id: 'normal', below: 101 },
    { id: 'high', below: null },
  ],
};

/** Classify a pulse (bpm) into its reference band. */
export function classifyPulse(
  pulse: number,
  guideline: PulseGuideline = RESTING_PULSE_GUIDELINE,
): PulseCategoryMeta {
  for (const band of guideline.bands) {
    if (band.below === null || pulse < band.below) return PULSE_CATEGORIES[band.id];
  }
  return PULSE_CATEGORIES[guideline.bands[guideline.bands.length - 1]!.id];
}

/** Classify a stored measurement by its pulse. */
export function classifyMeasurementPulse(
  m: Pick<Measurement, 'pulse'>,
  guideline: PulseGuideline = RESTING_PULSE_GUIDELINE,
): PulseCategoryMeta {
  return classifyPulse(m.pulse, guideline);
}

/** Count of readings in each pulse category (all categories present, zero-filled). */
export function pulseCategoryDistribution(
  measurements: Pick<Measurement, 'pulse'>[],
  guideline: PulseGuideline = RESTING_PULSE_GUIDELINE,
): Record<PulseCategoryId, number> {
  const counts = Object.fromEntries(PULSE_CATEGORY_IDS.map((id) => [id, 0])) as Record<
    PulseCategoryId,
    number
  >;
  for (const m of measurements) counts[classifyMeasurementPulse(m, guideline).id] += 1;
  return counts;
}
