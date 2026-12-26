import { describe, expect, it } from 'vitest';
import { buildDemoMeasurements, DEMO_REFERENCE_DATE } from '../demo-data';
import { formatDate, formatDateTime, formatTime, formatWordedDate } from '../format';

describe('format helpers (ISO dates + 24-hour times)', () => {
  it('formats ISO YYYY-MM-DD and 24-hour HH:mm without AM/PM', () => {
    const iso = '2026-12-20T14:05:00';
    expect(formatDate(iso)).toBe('2026-12-20');
    expect(formatTime(iso)).toBe('14:05');
    expect(formatDateTime(iso)).toBe('2026-12-20 14:05');
    expect(formatWordedDate(iso)).toBe('Sun, 20 Dec 2026');
  });
});

describe('buildDemoMeasurements (public showcase invented data)', () => {
  it('generates deterministic newest-first invented readings within clinical bounds', () => {
    const rows = buildDemoMeasurements();
    expect(rows.length).toBeGreaterThan(200);
    expect(rows[0]!.datetime >= rows[rows.length - 1]!.datetime).toBe(true);
    for (const r of rows) {
      expect(r.id.startsWith('demo-')).toBe(true);
      expect(r.systolic).toBeGreaterThanOrEqual(80);
      expect(r.systolic).toBeLessThanOrEqual(220);
      expect(r.diastolic).toBeGreaterThanOrEqual(45);
      expect(r.diastolic).toBeLessThanOrEqual(140);
      expect(r.pulse).toBeGreaterThanOrEqual(40);
      expect(r.pulse).toBeLessThanOrEqual(160);
    }
    expect(DEMO_REFERENCE_DATE.getUTCFullYear()).toBe(2026);
  });
});
