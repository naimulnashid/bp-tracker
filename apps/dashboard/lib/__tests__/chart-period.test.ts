import { describe, expect, it } from 'vitest';
import { isInPeriod, periodForDate, periodMonths, periodText } from '../chart-period';

const NEW_YEAR = new Date(2027, 0, 1, 10);

describe('chart period', () => {
  it('still covers last year on 1 January', () => {
    expect(periodText('recent', NEW_YEAR)).toBe('Feb 2026 to Jan 2027');
    expect(periodMonths('recent', NEW_YEAR)).toHaveLength(12);
    expect(isInPeriod('2026-12-31T08:00:00', 'recent', NEW_YEAR)).toBe(true);
    expect(isInPeriod('2026-02-01T00:00:00', 'recent', NEW_YEAR)).toBe(true);
    expect(isInPeriod('2026-01-31T23:59:00', 'recent', NEW_YEAR)).toBe(false);
  });

  it('is the calendar year in December, and on a month with no 31st', () => {
    expect(periodText('recent', new Date(2026, 11, 20))).toBe('Jan 2026 to Dec 2026');
    expect(periodText('recent', new Date(2026, 2, 31))).toBe('Apr 2025 to Mar 2026');
  });

  it('covers one whole year when a year is chosen', () => {
    expect(periodText(2026, NEW_YEAR)).toBe('2026');
    expect(isInPeriod('2026-01-01T00:00:00', 2026, NEW_YEAR)).toBe(true);
    expect(isInPeriod('2027-01-01T00:00:00', 2026, NEW_YEAR)).toBe(false);
  });

  it('opens a link to an old day on that year', () => {
    expect(periodForDate('2026-06-01', NEW_YEAR)).toBe('recent');
    expect(periodForDate('2025-06-01', NEW_YEAR)).toBe(2025);
    expect(periodForDate('2026-6-1', NEW_YEAR)).toBe('recent');
    expect(periodForDate(null, NEW_YEAR)).toBe('recent');
  });
});
