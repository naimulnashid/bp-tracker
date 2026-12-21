import { format, parseISO } from 'date-fns';

/** ISO YYYY-MM-DD date for tables, inputs, stats, and reports. */
export function formatDate(iso: string): string {
  return format(parseISO(iso), 'yyyy-MM-dd');
}

/** ISO YYYY-MM-DD + 24-hour HH:mm for tables, logs, and reports. */
export function formatDateTime(iso: string): string {
  return format(parseISO(iso), 'yyyy-MM-dd HH:mm');
}

/** 24-hour HH:mm time. */
export function formatTime(iso: string): string {
  return format(parseISO(iso), 'HH:mm');
}

/** Worded date for tooltips and calendar headers ("Thu, 12 Nov 2026"). */
export function formatWordedDate(iso: string): string {
  return format(parseISO(iso), 'EEE, d MMM yyyy');
}

/** Compact worded date for range spans ("12 Nov 2026"). */
export function formatWordedShort(iso: string): string {
  return format(parseISO(iso), 'd MMM yyyy');
}

export function formatBP(systolic: number, diastolic: number): string {
  return `${systolic} / ${diastolic}`;
}
