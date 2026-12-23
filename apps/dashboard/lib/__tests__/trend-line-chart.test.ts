import { describe, expect, it } from 'vitest';
import {
  outOfRangePulsePressureSegments,
  tooltipPulsePressure,
  type ChartRow,
  type ChartSeries,
} from '../../components/trend-line-chart';

const BP_SERIES: ChartSeries[] = [
  { key: 'systolic', name: 'Systolic', color: 'var(--systolic)' },
  { key: 'diastolic', name: 'Diastolic', color: 'var(--diastolic)' },
];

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

describe('outOfRangePulsePressureSegments', () => {
  it('returns vertical segments only for points outside 25-60 mmHg', () => {
    const rows: ChartRow[] = [
      { name: '1 Dec', systolic: 120, diastolic: 80 }, // 40 (normal)
      { name: '2 Dec', systolic: 140, diastolic: 80 }, // 60 (boundary normal)
      { name: '3 Dec', systolic: 105, diastolic: 80 }, // 25 (boundary normal)
      { name: '4 Dec', systolic: 145, diastolic: 80 }, // 65 (wide)
      { name: '5 Dec', systolic: 102, diastolic: 80 }, // 22 (narrow)
      { name: '6 Dec', systolic: null, diastolic: 80 }, // missing
    ];

    expect(outOfRangePulsePressureSegments(rows, BP_SERIES)).toEqual([
      { key: 'pp-3-4 Dec', x: '4 Dec', y1: 80, y2: 145, value: 65, band: 'wide' },
      { key: 'pp-4-5 Dec', x: '5 Dec', y1: 80, y2: 102, value: 22, band: 'narrow' },
    ]);
  });

  it('returns empty array for non-BP charts', () => {
    const rows: ChartRow[] = [{ name: '1 Dec', systolic: 160, diastolic: 80, pulse: 72 }];
    expect(
      outOfRangePulsePressureSegments(rows, [
        { key: 'pulse', name: 'Pulse', color: 'var(--pulse)' },
      ]),
    ).toEqual([]);
  });
});
