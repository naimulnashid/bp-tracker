import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BP_LIMITS } from '@bp-tracker/schema';
import {
  BP_CATEGORIES,
  BP_CATEGORY_IDS,
  classifyBloodPressure,
  type BpCategoryId,
} from '../classification';
import {
  PULSE_CATEGORIES,
  PULSE_CATEGORY_IDS,
  classifyPulse,
  type PulseCategoryId,
} from '../pulse-classification';
import { summarize, type Summary } from '../stats';

interface ContractVectors {
  bpLimits: typeof BP_LIMITS;
  bpClassification: { name: string; systolic: number; diastolic: number; expected: BpCategoryId }[];
  pulseClassification: { name: string; pulse: number; expected: PulseCategoryId }[];
  summarize: { name: string; values: number[]; expected: Summary | null }[];
}

const vectorsPath = resolve(__dirname, '../../../contract/test-vectors.json');
const vectors = JSON.parse(readFileSync(vectorsPath, 'utf8')) as ContractVectors;

function relativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((offset) => {
    const channel = parseInt(clean.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

describe('Cross-platform parity contract (packages/contract/test-vectors.json)', () => {
  it('matches BP plausibility limits', () => {
    expect(BP_LIMITS).toEqual(vectors.bpLimits);
  });

  it.each(vectors.bpClassification)(
    'BP classification: $name ($systolic/$diastolic -> $expected)',
    ({ systolic, diastolic, expected }) => {
      expect(classifyBloodPressure(systolic, diastolic).id).toBe(expected);
    },
  );

  it.each(vectors.pulseClassification)(
    'Pulse classification: $name ($pulse -> $expected)',
    ({ pulse, expected }) => {
      expect(classifyPulse(pulse).id).toBe(expected);
    },
  );

  it.each(vectors.summarize)('summarize: $name', ({ values, expected }) => {
    expect(summarize(values)).toEqual(expected);
  });
});

describe('WCAG 2.1 AA badge contrast (>= 4.5:1)', () => {
  for (const id of BP_CATEGORY_IDS) {
    const meta = BP_CATEGORIES[id];
    it(`BP ${id} clears 4.5:1 in light and dark themes`, () => {
      expect(contrastRatio(meta.colors.light.on, meta.colors.light.fill)).toBeGreaterThanOrEqual(
        4.5,
      );
      expect(contrastRatio(meta.colors.dark.on, meta.colors.dark.fill)).toBeGreaterThanOrEqual(4.5);
    });
  }

  for (const id of PULSE_CATEGORY_IDS) {
    const meta = PULSE_CATEGORIES[id];
    it(`Pulse ${id} clears 4.5:1 in light and dark themes`, () => {
      expect(contrastRatio(meta.colors.light.on, meta.colors.light.fill)).toBeGreaterThanOrEqual(
        4.5,
      );
      expect(contrastRatio(meta.colors.dark.on, meta.colors.dark.fill)).toBeGreaterThanOrEqual(4.5);
    });
  }
});
