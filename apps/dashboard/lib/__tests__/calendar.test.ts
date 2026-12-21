import { describe, expect, it } from 'vitest';
import { monthGrid } from '../calendar';

describe('monthGrid', () => {
  it('covers the whole month in Saturday-first weeks', () => {
    // July 2026: 1st is a Wednesday, 31st is a Friday.
    const weeks = monthGrid(new Date(2026, 6, 15));

    expect(weeks).toHaveLength(5);
    for (const week of weeks) {
      expect(week).toHaveLength(7);
      expect(week[0]!.getDay()).toBe(6); // Saturday
    }

    // Leading pad reaches back to Sat 27 June; ends Fri 31 July (no trailing pad needed).
    expect(weeks[0]![0]!.getDate()).toBe(27);
    expect(weeks[0]![0]!.getMonth()).toBe(5);
    const last = weeks[4]![6]!;
    expect(last.getDate()).toBe(31);
    expect(last.getMonth()).toBe(6);
  });

  it('handles a month starting on Saturday without a leading pad', () => {
    // August 2026 starts on Saturday (1st) and has 31 days -> 5 weeks starting Aug 1.
    const weeks = monthGrid(new Date(2026, 7, 10));
    expect(weeks).toHaveLength(5);
    expect(weeks[0]![0]!.getDate()).toBe(1);
    expect(weeks[0]![0]!.getMonth()).toBe(7);
  });
});
