import { describe, expect, it } from 'vitest';
import { tooltipPulsePressure } from '../../components/trend-line-chart';

describe('tooltipPulsePressure', () => {
  it('computes pulse pressure with no tag when within normal range (25-60 mmHg)', () => {
    expect(
      tooltipPulsePressure([
        { dataKey: 'systolic', name: 'Systolic', value: 124 },
        { dataKey: 'diastolic', name: 'Diastolic', value: 80 },
      ]),
    ).toEqual({ value: 44, tag: '' });
  });

  it('tags wide pulse pressure (> 60 mmHg)', () => {
    expect(
      tooltipPulsePressure([
        { dataKey: 'systolic', name: 'Systolic', value: 158 },
        { dataKey: 'diastolic', name: 'Diastolic', value: 82 },
      ]),
    ).toEqual({ value: 76, tag: 'Wide' });
  });

  it('tags narrow pulse pressure (< 25 mmHg)', () => {
    expect(
      tooltipPulsePressure([
        { dataKey: 'systolic', name: 'Systolic', value: 100 },
        { dataKey: 'diastolic', name: 'Diastolic', value: 80 },
      ]),
    ).toEqual({ value: 20, tag: 'Narrow' });
  });

  it('returns null for pulse-only or comparison charts', () => {
    expect(tooltipPulsePressure([{ dataKey: 'pulse', name: 'Pulse', value: 72 }])).toBeNull();
    expect(
      tooltipPulsePressure([
        { dataKey: 'a', name: 'Morning', value: 132 },
        { dataKey: 'b', name: 'Evening', value: 126 },
      ]),
    ).toBeNull();
  });

  it('returns null when systolic or diastolic is null or missing', () => {
    expect(
      tooltipPulsePressure([
        { dataKey: 'systolic', name: 'Systolic', value: 124 },
        { dataKey: 'diastolic', name: 'Diastolic', value: null },
      ]),
    ).toBeNull();
    expect(tooltipPulsePressure(undefined)).toBeNull();
  });
});
