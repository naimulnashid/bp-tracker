import { describe, expect, it } from 'vitest';
import {
  categoryDistribution,
  classifyBloodPressure,
  classifyMeasurement,
} from '../classification';

/** id of the category for a systolic/diastolic pair under the default guideline. */
function idOf(systolic: number, diastolic: number): string {
  return classifyBloodPressure(systolic, diastolic).id;
}

describe('classifyBloodPressure — WHO/ISH band boundaries', () => {
  it('classifies the middle of each band', () => {
    expect(idOf(100, 70)).toBe('optimal');
    expect(idOf(125, 82)).toBe('normal');
    expect(idOf(135, 87)).toBe('high_normal');
    expect(idOf(150, 95)).toBe('grade1');
    expect(idOf(170, 105)).toBe('grade2');
    expect(idOf(200, 120)).toBe('grade3');
  });

  it('treats band upper bounds as exclusive (value at the cutoff moves up)', () => {
    // optimal → normal at 120 / 80
    expect(idOf(119, 79)).toBe('optimal');
    expect(idOf(120, 79)).toBe('normal');
    expect(idOf(119, 80)).toBe('normal');

    // normal → high_normal at 130 / 85
    expect(idOf(129, 84)).toBe('normal');
    expect(idOf(130, 84)).toBe('high_normal');
    expect(idOf(129, 85)).toBe('high_normal');

    // high_normal → grade1 at 140 / 90 (start of hypertension)
    expect(idOf(139, 89)).toBe('high_normal');
    expect(idOf(140, 89)).toBe('grade1');
    expect(idOf(139, 90)).toBe('grade1');
    expect(idOf(140, 90)).toBe('grade1');

    // grade1 → grade2 at 160 / 100
    expect(idOf(159, 99)).toBe('grade1');
    expect(idOf(160, 99)).toBe('grade2');
    expect(idOf(159, 100)).toBe('grade2');

    // grade2 → grade3 at 180 / 110
    expect(idOf(179, 109)).toBe('grade2');
    expect(idOf(180, 109)).toBe('grade3');
    expect(idOf(179, 110)).toBe('grade3');
  });

  it('the higher of the two bands wins', () => {
    expect(idOf(115, 92)).toBe('grade1'); // diastolic drives it
    expect(idOf(145, 70)).toBe('grade1'); // systolic drives it
    expect(idOf(125, 62)).toBe('normal'); // low-but-not-hypotensive diastolic ignored
  });

  it('flags hypotension below 90/60 when not hypertensive', () => {
    expect(idOf(89, 59)).toBe('hypotension');
    expect(idOf(89, 70)).toBe('hypotension'); // systolic alone
    expect(idOf(100, 59)).toBe('hypotension'); // diastolic alone
    expect(idOf(90, 60)).toBe('optimal'); // exactly at the cutoffs is not low
    expect(idOf(125, 59)).toBe('hypotension'); // low diastolic beats a normal systolic
  });

  it('hypertension takes precedence over hypotension', () => {
    // Systolic below the low cutoff, but diastolic is grade 2 — never report "low".
    expect(idOf(89, 100)).toBe('grade2');
    expect(idOf(85, 95)).toBe('grade1');
    expect(idOf(140, 59)).toBe('grade1');
  });
});

describe('classifyMeasurement / categoryDistribution', () => {
  it('classifies a measurement object by its systolic/diastolic', () => {
    expect(classifyMeasurement({ systolic: 152, diastolic: 88 }).id).toBe('grade1');
    expect(classifyMeasurement({ systolic: 118, diastolic: 76 }).label).toBe('Optimal');
  });

  it('returns zero-filled counts for every category', () => {
    expect(categoryDistribution([])).toEqual({
      hypotension: 0,
      optimal: 0,
      normal: 0,
      high_normal: 0,
      grade1: 0,
      grade2: 0,
      grade3: 0,
    });
  });

  it('counts readings per category', () => {
    const dist = categoryDistribution([
      { systolic: 110, diastolic: 70 },
      { systolic: 118, diastolic: 78 },
      { systolic: 145, diastolic: 92 },
      { systolic: 85, diastolic: 55 },
      { systolic: 185, diastolic: 95 },
    ]);
    expect(dist).toEqual({
      hypotension: 1,
      optimal: 2,
      normal: 0,
      high_normal: 0,
      grade1: 1,
      grade2: 0,
      grade3: 1,
    });
  });
});
