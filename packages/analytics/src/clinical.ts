/**
 * Clinical HBPM analytics over measurements.
 *
 * Pure, framework-agnostic derivations for caregiver and clinician views:
 * rolling period comparisons, morning vs. evening split, pulse pressure, MAP,
 * time in target range, medication adherence, symptom-BP correlation,
 * inter-arm systolic difference, day criticality ranking, and safety alerts.
 */
import type { Measurement, MedicineDose, Symptom } from '@bp-tracker/schema';
import { parseISO, subDays } from 'date-fns';
import {
  classifyMeasurement,
  WHO_GUIDELINE,
  type BpCategoryId,
  type BpCategoryMeta,
  type BpGuideline,
} from './classification';
import { summarize, type Summary } from './stats';

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function pct(part: number, total: number): number {
  return total === 0 ? 0 : Math.round((part / total) * 100);
}

/**
 * Clinical criticality rank for choosing the single most important reading of a
 * day. Abnormal bands always outrank normal bands so a dangerous hypotension
 * episode is never masked by a normal reading later the same day.
 */
const CRITICALITY_RANK: Record<BpCategoryId, number> = {
  optimal: 0,
  normal: 1,
  high_normal: 2,
  hypotension: 3,
  grade1: 4,
  grade2: 5,
  grade3: 6,
};

export function bpCriticalityRank(id: BpCategoryId): number {
  return CRITICALITY_RANK[id];
}

export interface CriticalReading {
  reading: Measurement;
  category: BpCategoryMeta;
}

/** Returns the most clinically critical reading from a non-empty list. */
export function mostCriticalReading(
  readings: readonly Measurement[],
  guideline: BpGuideline = WHO_GUIDELINE,
): CriticalReading | null {
  if (readings.length === 0) return null;
  let bestReading = readings[0]!;
  let bestCategory = classifyMeasurement(bestReading, guideline);
  let bestRank = CRITICALITY_RANK[bestCategory.id];

  for (let i = 1; i < readings.length; i++) {
    const m = readings[i]!;
    const cat = classifyMeasurement(m, guideline);
    const rank = CRITICALITY_RANK[cat.id];
    if (rank > bestRank) {
      bestReading = m;
      bestCategory = cat;
      bestRank = rank;
    } else if (rank === bestRank) {
      if (cat.id === 'hypotension') {
        if (
          m.systolic < bestReading.systolic ||
          (m.systolic === bestReading.systolic && m.diastolic < bestReading.diastolic)
        ) {
          bestReading = m;
          bestCategory = cat;
        }
      } else if (
        m.systolic > bestReading.systolic ||
        (m.systolic === bestReading.systolic && m.diastolic > bestReading.diastolic)
      ) {
        bestReading = m;
        bestCategory = cat;
      }
    }
  }
  return { reading: bestReading, category: bestCategory };
}

/** Keep readings within the last `days` days relative to `now`. */
export function filterMeasurementsByDays(
  measurements: readonly Measurement[],
  days: number,
  now: Date = new Date(),
): Measurement[] {
  const cutoff = subDays(now, days).getTime();
  return measurements.filter((m) => parseISO(m.datetime).getTime() >= cutoff);
}

/** Split readings into the current `days`-day window and the immediately preceding `days`-day window. */
export function splitCurrentAndPriorWindow(
  measurements: readonly Measurement[],
  days: number,
  now: Date = new Date(),
): { current: Measurement[]; prior: Measurement[] } {
  const nowMs = now.getTime();
  const currentStart = subDays(now, days).getTime();
  const priorStart = subDays(now, days * 2).getTime();
  const current: Measurement[] = [];
  const prior: Measurement[] = [];

  for (const m of measurements) {
    const ts = parseISO(m.datetime).getTime();
    if (ts >= currentStart && ts <= nowMs + 60_000) {
      current.push(m);
    } else if (ts >= priorStart && ts < currentStart) {
      prior.push(m);
    }
  }
  return { current, prior };
}

export interface WindowComparison {
  days: number;
  count: number;
  priorCount: number;
  systolic: Summary | null;
  diastolic: Summary | null;
  pulse: Summary | null;
  deltaSystolic: number | null;
  deltaDiastolic: number | null;
  deltaPulse: number | null;
}

/** Rolling window average with delta vs. the immediately preceding window of equal length. */
export function computeWindowComparison(
  measurements: readonly Measurement[],
  days: number,
  now: Date = new Date(),
): WindowComparison {
  const { current, prior } = splitCurrentAndPriorWindow(measurements, days, now);
  const sys = summarize(current.map((m) => m.systolic));
  const dia = summarize(current.map((m) => m.diastolic));
  const pul = summarize(current.map((m) => m.pulse));
  const pSys = summarize(prior.map((m) => m.systolic));
  const pDia = summarize(prior.map((m) => m.diastolic));
  const pPul = summarize(prior.map((m) => m.pulse));

  return {
    days,
    count: current.length,
    priorCount: prior.length,
    systolic: sys,
    diastolic: dia,
    pulse: pul,
    deltaSystolic: sys && pSys ? round1(sys.mean - pSys.mean) : null,
    deltaDiastolic: dia && pDia ? round1(dia.mean - pDia.mean) : null,
    deltaPulse: pul && pPul ? round1(pul.mean - pPul.mean) : null,
  };
}

/** Pulse Pressure (SBP - DBP) summary across measurements. */
export function computePulsePressure(measurements: readonly Measurement[]): Summary | null {
  return summarize(measurements.map((m) => m.systolic - m.diastolic));
}

export type PulsePressureBand = 'narrow' | 'normal' | 'wide';

export function classifyPulsePressure(pp: number): PulsePressureBand {
  if (pp < 25) return 'narrow';
  if (pp > 60) return 'wide';
  return 'normal';
}

/** Mean Arterial Pressure: DBP + (SBP - DBP) / 3. */
export function computeMeanArterialPressure(measurements: readonly Measurement[]): Summary | null {
  return summarize(
    measurements.map((m) => Math.round(m.diastolic + (m.systolic - m.diastolic) / 3)),
  );
}

export interface TimeInRange {
  total: number;
  /** Optimal + Normal (< 130/85 mmHg). */
  targetCount: number;
  targetPct: number;
  /** High-normal (130-139 / 85-89 mmHg). */
  highNormalCount: number;
  highNormalPct: number;
  /** Below WHO/ISH 140/90 and not hypotensive (Optimal + Normal + High-normal). */
  controlledCount: number;
  controlledPct: number;
  /** Grade 1 + Grade 2 + Grade 3 (>= 140/90 mmHg). */
  hypertensiveCount: number;
  hypertensivePct: number;
  /** Hypotension (< 90/60 mmHg). */
  hypotensionCount: number;
  hypotensionPct: number;
}

export function computeTimeInRange(
  measurements: readonly Measurement[],
  guideline: BpGuideline = WHO_GUIDELINE,
): TimeInRange {
  let targetCount = 0;
  let highNormalCount = 0;
  let hypertensiveCount = 0;
  let hypotensionCount = 0;

  for (const m of measurements) {
    const cat = classifyMeasurement(m, guideline).id;
    if (cat === 'optimal' || cat === 'normal') targetCount += 1;
    else if (cat === 'high_normal') highNormalCount += 1;
    else if (cat === 'hypotension') hypotensionCount += 1;
    else hypertensiveCount += 1;
  }

  const total = measurements.length;
  const controlledCount = targetCount + highNormalCount;
  return {
    total,
    targetCount,
    targetPct: pct(targetCount, total),
    highNormalCount,
    highNormalPct: pct(highNormalCount, total),
    controlledCount,
    controlledPct: pct(controlledCount, total),
    hypertensiveCount,
    hypertensivePct: pct(hypertensiveCount, total),
    hypotensionCount,
    hypotensionPct: pct(hypotensionCount, total),
  };
}

export interface TimeOfDayStats {
  count: number;
  systolic: Summary | null;
  diastolic: Summary | null;
  pulse: Summary | null;
}

export interface MorningEveningSummary {
  /** Morning readings (04:00 - 11:59 local time). */
  morning: TimeOfDayStats;
  /** Evening readings (17:00 - 23:59 local time). */
  evening: TimeOfDayStats;
  /** Morning mean minus Evening mean (positive = higher in morning). */
  diffSystolic: number | null;
  diffDiastolic: number | null;
}

function summarizeGroup(list: readonly Measurement[]): TimeOfDayStats {
  return {
    count: list.length,
    systolic: summarize(list.map((m) => m.systolic)),
    diastolic: summarize(list.map((m) => m.diastolic)),
    pulse: summarize(list.map((m) => m.pulse)),
  };
}

export function isMorningReading(m: Pick<Measurement, 'datetime'>): boolean {
  const hour = parseISO(m.datetime).getHours();
  return hour >= 4 && hour < 12;
}

export function isEveningReading(m: Pick<Measurement, 'datetime'>): boolean {
  const hour = parseISO(m.datetime).getHours();
  return hour >= 17 && hour <= 23;
}

export function computeMorningEvening(measurements: readonly Measurement[]): MorningEveningSummary {
  const morningList: Measurement[] = [];
  const eveningList: Measurement[] = [];

  for (const m of measurements) {
    const hour = parseISO(m.datetime).getHours();
    if (hour >= 4 && hour < 12) morningList.push(m);
    else if (hour >= 17 && hour <= 23) eveningList.push(m);
  }

  const morning = summarizeGroup(morningList);
  const evening = summarizeGroup(eveningList);
  return {
    morning,
    evening,
    diffSystolic:
      morning.systolic && evening.systolic
        ? round1(morning.systolic.mean - evening.systolic.mean)
        : null,
    diffDiastolic:
      morning.diastolic && evening.diastolic
        ? round1(morning.diastolic.mean - evening.diastolic.mean)
        : null,
  };
}

export interface MedicationAdherence {
  total: number;
  fullCount: number;
  halfCount: number;
  noneCount: number;
  fullPct: number;
  halfPct: number;
  nonePct: number;
  /** Percentage of readings where any dose (full or half) was taken. */
  takenPct: number;
  byDose: Record<MedicineDose, TimeOfDayStats>;
}

export function computeMedicationAdherence(
  measurements: readonly Measurement[],
): MedicationAdherence {
  const full: Measurement[] = [];
  const half: Measurement[] = [];
  const none: Measurement[] = [];

  for (const m of measurements) {
    if (m.medicineDose === 'full') full.push(m);
    else if (m.medicineDose === 'half') half.push(m);
    else none.push(m);
  }

  const total = measurements.length;
  return {
    total,
    fullCount: full.length,
    halfCount: half.length,
    noneCount: none.length,
    fullPct: pct(full.length, total),
    halfPct: pct(half.length, total),
    nonePct: pct(none.length, total),
    takenPct: pct(full.length + half.length, total),
    byDose: {
      full: summarizeGroup(full),
      half: summarizeGroup(half),
      none: summarizeGroup(none),
    },
  };
}

export interface SymptomCorrelation {
  symptom: Exclude<Symptom, 'none'>;
  count: number;
  avgSystolic: number;
  avgDiastolic: number;
  avgPulse: number;
  latestDatetime: string;
}

export function computeSymptomCorrelations(
  measurements: readonly Measurement[],
): SymptomCorrelation[] {
  const map = new Map<
    Exclude<Symptom, 'none'>,
    { sys: number; dia: number; pul: number; count: number; latest: string; latestMs: number }
  >();

  for (const m of measurements) {
    const ms = parseISO(m.datetime).getTime();
    for (const s of m.symptoms) {
      if (s === 'none') continue;
      const cur = map.get(s);
      if (cur) {
        cur.sys += m.systolic;
        cur.dia += m.diastolic;
        cur.pul += m.pulse;
        cur.count += 1;
        if (ms > cur.latestMs) {
          cur.latestMs = ms;
          cur.latest = m.datetime;
        }
      } else {
        map.set(s, {
          sys: m.systolic,
          dia: m.diastolic,
          pul: m.pulse,
          count: 1,
          latest: m.datetime,
          latestMs: ms,
        });
      }
    }
  }

  return [...map.entries()]
    .map(([symptom, agg]) => ({
      symptom,
      count: agg.count,
      avgSystolic: Math.round(agg.sys / agg.count),
      avgDiastolic: Math.round(agg.dia / agg.count),
      avgPulse: Math.round(agg.pul / agg.count),
      latestDatetime: agg.latest,
    }))
    .sort((a, b) => b.count - a.count || a.symptom.localeCompare(b.symptom));
}

export interface InterArmSummary {
  left: TimeOfDayStats;
  right: TimeOfDayStats;
  /** Left systolic mean minus Right systolic mean. */
  systolicDiff: number | null;
  /** Absolute systolic difference between arms. */
  absSystolicDiff: number | null;
  higherArm: 'left' | 'right' | 'equal' | null;
  /** True when both arms have >= 2 readings and |Δ systolic| >= 10 mmHg. */
  isSignificant: boolean;
}

export function computeInterArmDifference(measurements: readonly Measurement[]): InterArmSummary {
  const leftList = measurements.filter((m) => m.armUsed === 'left');
  const rightList = measurements.filter((m) => m.armUsed === 'right');
  const left = summarizeGroup(leftList);
  const right = summarizeGroup(rightList);

  const systolicDiff =
    left.systolic && right.systolic ? round1(left.systolic.mean - right.systolic.mean) : null;
  const absSystolicDiff = systolicDiff !== null ? round1(Math.abs(systolicDiff)) : null;
  const higherArm =
    systolicDiff === null ? null : systolicDiff > 0 ? 'left' : systolicDiff < 0 ? 'right' : 'equal';

  return {
    left,
    right,
    systolicDiff,
    absSystolicDiff,
    higherArm,
    isSignificant:
      left.count >= 2 && right.count >= 2 && absSystolicDiff !== null && absSystolicDiff >= 10,
  };
}

export type SafetyAlertSeverity = 'critical' | 'warning' | 'info';

export type SafetyAlertKind =
  'hypertensive_crisis' | 'symptomatic_abnormal' | 'hypotension' | 'abnormal_pulse';

export interface SafetyAlert {
  kind: SafetyAlertKind;
  severity: SafetyAlertSeverity;
  title: string;
  detail: string;
  count?: number;
}

/**
 * Caregiver safety triage over recent readings (default last 14 days).
 * Flags severe hypertension (Grade 3), symptomatic abnormal readings,
 * hypotension (< 90/60), and abnormal resting pulse (< 50 or > 100).
 */
export function computeSafetyAlerts(
  measurements: readonly Measurement[],
  now: Date = new Date(),
  windowDays = 14,
): SafetyAlert[] {
  if (measurements.length === 0) return [];
  const alerts: SafetyAlert[] = [];
  const recent = filterMeasurementsByDays(measurements, windowDays, now);

  const grade3 = recent.filter((m) => classifyMeasurement(m).id === 'grade3');
  if (grade3.length > 0) {
    const peak = grade3.reduce((a, b) => (b.systolic > a.systolic ? b : a));
    alerts.push({
      kind: 'hypertensive_crisis',
      severity: 'critical',
      title: `Grade 3 spike (${peak.systolic}/${peak.diastolic} mmHg)`,
      detail: `${grade3.length} severe reading${grade3.length > 1 ? 's' : ''} (≥ 180/110) in the last ${windowDays} days.`,
      count: grade3.length,
    });
  }

  const symptomaticAbnormal = recent.filter((m) => {
    const hasSymptom = m.symptoms.some((s) => s !== 'none');
    if (!hasSymptom) return false;
    const cat = classifyMeasurement(m).id;
    return cat === 'hypotension' || cat === 'grade1' || cat === 'grade2' || cat === 'grade3';
  });
  if (symptomaticAbnormal.length > 0) {
    alerts.push({
      kind: 'symptomatic_abnormal',
      severity: 'critical',
      title: `${symptomaticAbnormal.length} symptomatic abnormal reading${symptomaticAbnormal.length > 1 ? 's' : ''}`,
      detail: `Symptoms recorded alongside high or low BP in the last ${windowDays} days.`,
      count: symptomaticAbnormal.length,
    });
  }

  const hypo = recent.filter((m) => classifyMeasurement(m).id === 'hypotension');
  if (hypo.length > 0) {
    const lowest = hypo.reduce((a, b) => (b.systolic < a.systolic ? b : a));
    alerts.push({
      kind: 'hypotension',
      severity: 'warning',
      title: `Low BP episode (${lowest.systolic}/${lowest.diastolic} mmHg)`,
      detail: `${hypo.length} reading${hypo.length > 1 ? 's' : ''} below 90/60 in the last ${windowDays} days (watch for dizziness or falls).`,
      count: hypo.length,
    });
  }

  const abnormalPulse = recent.filter((m) => m.pulse < 50 || m.pulse > 100);
  if (abnormalPulse.length > 0) {
    const slow = abnormalPulse.filter((m) => m.pulse < 50).length;
    const fast = abnormalPulse.filter((m) => m.pulse > 100).length;
    const parts = [
      slow > 0 ? `${slow} slow (< 50 bpm)` : null,
      fast > 0 ? `${fast} fast (> 100 bpm)` : null,
    ].filter(Boolean);
    alerts.push({
      kind: 'abnormal_pulse',
      severity: 'warning',
      title: 'Abnormal pulse recorded',
      detail: `${parts.join(' and ')} in the last ${windowDays} days.`,
      count: abnormalPulse.length,
    });
  }

  return alerts;
}
