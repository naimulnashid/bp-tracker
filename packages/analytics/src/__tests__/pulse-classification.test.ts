import { describe, expect, it } from 'vitest';
import {
  classifyMeasurementPulse,
  classifyPulse,
  pulseCategoryDistribution,
} from '../pulse-classification';

/** id of the category for a pulse under the default guideline. */
function idOf(pulse: number): string {
  return classifyPulse(pulse).id;
}

describe('classifyPulse — resting heart-rate band boundaries', () => {
  it('classifies the middle of each band', () => {
    expect(idOf(45)).toBe('low');
    expect(idOf(72)).toBe('normal');
    expect(idOf(130)).toBe('high');
  });

  it('treats band bounds so 60–100 bpm is normal', () => {
    // low → normal at 60
    expect(idOf(59)).toBe('low');
    expect(idOf(60)).toBe('normal');

    // normal → high above 100 (100 is still normal)
    expect(idOf(100)).toBe('normal');
    expect(idOf(101)).toBe('high');
  });
});

describe('classifyMeasurementPulse / pulseCategoryDistribution', () => {
  it('classifies a measurement object by its pulse', () => {
    expect(classifyMeasurementPulse({ pulse: 52 }).id).toBe('low');
    expect(classifyMeasurementPulse({ pulse: 78 }).label).toBe('Normal Pulse');
    expect(classifyMeasurementPulse({ pulse: 115 }).id).toBe('high');
  });

  it('returns zero-filled counts for every category', () => {
    expect(pulseCategoryDistribution([])).toEqual({ low: 0, normal: 0, high: 0 });
  });

  it('counts readings per category', () => {
    const dist = pulseCategoryDistribution([
      { pulse: 55 },
      { pulse: 70 },
      { pulse: 88 },
      { pulse: 105 },
    ]);
    expect(dist).toEqual({ low: 1, normal: 2, high: 1 });
  });
});
