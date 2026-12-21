import { describe, expect, it } from 'vitest';
import {
  computeInterArmDifference,
  computeMeanArterialPressure,
  computeMedicationAdherence,
  computeMorningEvening,
  computePulsePressure,
  computeSafetyAlerts,
  computeSymptomCorrelations,
  computeTimeInRange,
  computeWindowComparison,
  mostCriticalReading,
} from '../clinical';
import { makeMeasurement } from './factories';

const NOW = new Date('2026-12-21T16:00:00');

describe('mostCriticalReading', () => {
  it('ranks hypotension above normal so dangerous lows are never masked', () => {
    const normal = makeMeasurement({ systolic: 122, diastolic: 78 });
    const hypo = makeMeasurement({ systolic: 84, diastolic: 54 });
    const result = mostCriticalReading([normal, hypo]);
    expect(result?.category.id).toBe('hypotension');
    expect(result?.reading.systolic).toBe(84);
  });

  it('ranks grade3 above hypotension and breaks ties by higher systolic', () => {
    const hypo = makeMeasurement({ systolic: 84, diastolic: 54 });
    const g3a = makeMeasurement({ systolic: 182, diastolic: 100 });
    const g3b = makeMeasurement({ systolic: 194, diastolic: 105 });
    const result = mostCriticalReading([hypo, g3a, g3b]);
    expect(result?.category.id).toBe('grade3');
    expect(result?.reading.systolic).toBe(194);
  });
});

describe('computeWindowComparison', () => {
  it('computes 7-day average and delta vs prior 7 days', () => {
    const readings = [
      makeMeasurement({ datetime: '2026-12-20T08:00:00', systolic: 130, diastolic: 82, pulse: 70 }),
      makeMeasurement({ datetime: '2026-12-18T08:00:00', systolic: 134, diastolic: 86, pulse: 74 }),
      makeMeasurement({ datetime: '2026-12-12T08:00:00', systolic: 142, diastolic: 90, pulse: 78 }),
      makeMeasurement({ datetime: '2026-12-10T08:00:00', systolic: 146, diastolic: 94, pulse: 80 }),
    ];
    const cmp = computeWindowComparison(readings, 7, NOW);
    expect(cmp.count).toBe(2);
    expect(cmp.priorCount).toBe(2);
    expect(cmp.systolic?.mean).toBe(132);
    expect(cmp.deltaSystolic).toBe(-12);
    expect(cmp.deltaDiastolic).toBe(-8);
  });
});

describe('pulse pressure, MAP, and time in range', () => {
  it('calculates pulse pressure, MAP, and WHO/ISH time in range', () => {
    const readings = [
      makeMeasurement({ systolic: 118, diastolic: 76 }), // optimal, PP 42, MAP 90
      makeMeasurement({ systolic: 134, diastolic: 86 }), // high_normal, PP 48, MAP 102
      makeMeasurement({ systolic: 152, diastolic: 92 }), // grade1, PP 60, MAP 112
      makeMeasurement({ systolic: 86, diastolic: 56 }), // hypotension, PP 30, MAP 66
    ];
    expect(computePulsePressure(readings)?.mean).toBe(45);
    expect(computeMeanArterialPressure(readings)?.mean).toBe(92.5);

    const tir = computeTimeInRange(readings);
    expect(tir.targetPct).toBe(25);
    expect(tir.controlledPct).toBe(50);
    expect(tir.hypertensivePct).toBe(25);
    expect(tir.hypotensionPct).toBe(25);
  });
});

describe('morning vs evening, adherence, symptoms, and inter-arm', () => {
  it('splits morning (04-11) and evening (17-23) averages', () => {
    const readings = [
      makeMeasurement({ datetime: '2026-12-20T07:30:00', systolic: 144, diastolic: 90 }),
      makeMeasurement({ datetime: '2026-12-20T20:30:00', systolic: 130, diastolic: 82 }),
      makeMeasurement({ datetime: '2026-12-20T14:00:00', systolic: 128, diastolic: 80 }),
    ];
    const me = computeMorningEvening(readings);
    expect(me.morning.count).toBe(1);
    expect(me.evening.count).toBe(1);
    expect(me.diffSystolic).toBe(14);
  });

  it('summarizes full/half/none medication adherence', () => {
    const readings = [
      makeMeasurement({ medicineDose: 'full', systolic: 126 }),
      makeMeasurement({ medicineDose: 'full', systolic: 128 }),
      makeMeasurement({ medicineDose: 'half', systolic: 136 }),
      makeMeasurement({ medicineDose: 'none', systolic: 150 }),
    ];
    const adh = computeMedicationAdherence(readings);
    expect(adh.fullPct).toBe(50);
    expect(adh.halfPct).toBe(25);
    expect(adh.nonePct).toBe(25);
    expect(adh.takenPct).toBe(75);
    expect(adh.byDose.none.systolic?.mean).toBe(150);
  });

  it('aggregates symptom correlations ignoring none', () => {
    const readings = [
      makeMeasurement({
        datetime: '2026-12-19T08:00:00',
        systolic: 100,
        diastolic: 64,
        symptoms: ['dizziness'],
      }),
      makeMeasurement({
        datetime: '2026-12-20T08:00:00',
        systolic: 104,
        diastolic: 66,
        symptoms: ['dizziness', 'fatigue'],
      }),
      makeMeasurement({
        datetime: '2026-12-20T20:00:00',
        systolic: 120,
        diastolic: 78,
        symptoms: ['none'],
      }),
    ];
    const corr = computeSymptomCorrelations(readings);
    expect(corr).toHaveLength(2);
    expect(corr[0]?.symptom).toBe('dizziness');
    expect(corr[0]?.count).toBe(2);
    expect(corr[0]?.avgSystolic).toBe(102);
  });

  it('detects significant inter-arm systolic difference >= 10 mmHg', () => {
    const readings = [
      makeMeasurement({ armUsed: 'left', systolic: 142 }),
      makeMeasurement({ armUsed: 'left', systolic: 144 }),
      makeMeasurement({ armUsed: 'right', systolic: 130 }),
      makeMeasurement({ armUsed: 'right', systolic: 132 }),
    ];
    const iad = computeInterArmDifference(readings);
    expect(iad.systolicDiff).toBe(12);
    expect(iad.higherArm).toBe('left');
    expect(iad.isSignificant).toBe(true);
  });
});

describe('computeSafetyAlerts', () => {
  it('flags grade3 spikes, symptomatic abnormal readings, hypotension, and abnormal pulse', () => {
    const readings = [
      makeMeasurement({
        datetime: '2026-12-17T08:00:00',
        systolic: 186,
        diastolic: 112,
        pulse: 108,
        symptoms: ['headache'],
      }),
      makeMeasurement({
        datetime: '2026-12-16T08:00:00',
        systolic: 85,
        diastolic: 55,
        pulse: 46,
        symptoms: ['dizziness'],
      }),
    ];
    const alerts = computeSafetyAlerts(readings, NOW, 14);
    const kinds = alerts.map((a) => a.kind);
    expect(kinds).toContain('hypertensive_crisis');
    expect(kinds).toContain('symptomatic_abnormal');
    expect(kinds).toContain('hypotension');
    expect(kinds).toContain('abnormal_pulse');
  });
});
