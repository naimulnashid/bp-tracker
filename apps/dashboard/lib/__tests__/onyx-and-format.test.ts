import { describe, expect, it } from 'vitest';
import {
  dayLabels,
  expandedBlocks,
  heatLevel,
  recentBlock,
  WEEKS,
} from '../../components/onyx/heatmapRules';
import { clampPage, pageCount, pageItems, pageRange } from '../../components/onyx/pagerRules';
import { nextSort, parseSort, sortParam, sortRows } from '../../components/onyx/tableRules';
import { readChoice, resolveTheme } from '../../components/onyx/themeRules';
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

describe('Onyx pagerRules', () => {
  it('computes page counts, clamped pages, ranges, and compact page lists without 1-page gaps', () => {
    expect(pageCount(0, 50)).toBe(1);
    expect(pageCount(101, 50)).toBe(3);
    expect(clampPage('99', 3)).toBe(3);
    expect(clampPage('abc', 3)).toBe(1);
    expect(pageRange(2, 120, 50)).toEqual({ from: 51, to: 100 });
    expect(pageItems(6, 12)).toEqual([1, 'gap', 4, 5, 6, 7, 8, 'gap', 12]);
    expect(pageItems(3, 5)).toEqual([1, 2, 3, 4, 5]);
  });
});

describe('Onyx tableRules', () => {
  it('flips active sort, starts numeric columns descending, and sorts empty values last', () => {
    const start = { key: 'datetime' as const, dir: 'desc' as const };
    expect(nextSort(start, 'systolic', true)).toEqual({ key: 'systolic', dir: 'desc' });
    expect(nextSort({ key: 'systolic', dir: 'desc' }, 'systolic', true)).toEqual({
      key: 'systolic',
      dir: 'asc',
    });
    expect(nextSort(start, 'arm', false)).toEqual({ key: 'arm', dir: 'asc' });

    expect(sortParam({ key: 'systolic', dir: 'desc' })).toBe('-systolic');
    expect(parseSort('-systolic', ['datetime', 'systolic'] as const, start)).toEqual({
      key: 'systolic',
      dir: 'desc',
    });
    expect(parseSort('invalid', ['datetime', 'systolic'] as const, start)).toEqual(start);

    const rows = [{ v: '' }, { v: 'B' }, { v: 'A' }, { v: null }];
    expect(sortRows(rows, (r) => r.v, 'asc').map((r) => r.v)).toEqual(['A', 'B', '', null]);
    expect(sortRows(rows, (r) => r.v, 'desc').map((r) => r.v)).toEqual(['B', 'A', '', null]);
  });
});

describe('Onyx heatmapRules', () => {
  it('uses Saturday-first weekday labels and 26-week blocks', () => {
    expect(dayLabels()).toEqual(['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
    expect(WEEKS).toBe(26);
    expect(heatLevel(0, 5)).toBe(0);
    expect(heatLevel(5, 5)).toBe(5);

    const today = new Date(Date.UTC(2026, 11, 20));
    const daily = [
      { date: '2026-01-10', total: 2 },
      { date: '2026-12-20', total: 3 },
    ];
    const recent = recentBlock(daily, today);
    expect(recent.total).toBe(3);
    expect(recent.activeDays).toBe(1);

    const expanded = expandedBlocks(daily, today);
    expect(expanded.length).toBeGreaterThanOrEqual(2);
    expect(expanded[0]?.first).toBe('2026-01-10');
  });
});

describe('Onyx themeRules', () => {
  it('defaults to dark and resolves system choice', () => {
    expect(readChoice(null)).toBe('dark');
    expect(readChoice('light')).toBe('light');
    expect(resolveTheme('system', true)).toBe('light');
    expect(resolveTheme('system', false)).toBe('dark');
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
