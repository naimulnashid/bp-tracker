/**
 * Pager arithmetic, shared by every paginated table. No framework imports, so
 * it can be copied into any project and unit-tested on its own.
 *
 *   pageItems(6, 12)  ->  1 gap 4 5 6 7 8 gap 12
 *   pageItems(2, 12)  ->  1 2 3 4 gap 12
 *   pageItems(3, 5)   ->  1 2 3 4 5
 *
 * A gap never stands in for a single page: `1 gap 3` would hide page 2 behind
 * a marker as wide as the number itself, so it is drawn as `1 2 3`.
 */
export type PageItem = number | 'gap';

/** One page size for every table in an app. Import it, never restate it. */
export const TABLE_PAGE_SIZE = 50;

export function pageCount(total: number, pageSize: number = TABLE_PAGE_SIZE): number {
  return Math.max(1, Math.ceil(Math.max(0, total) / pageSize));
}

export function pageItems(page: number, count: number, around: number = 2): PageItem[] {
  if (count <= 1) return [1];
  const current = Math.min(Math.max(1, page), count);
  const shown = new Set<number>([1, count]);
  for (let p = current - around; p <= current + around; p++) if (p >= 1 && p <= count) shown.add(p);
  const sorted = [...shown].sort((a, b) => a - b);
  const out: PageItem[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const p = sorted[i]!;
    const prev = sorted[i - 1];
    if (prev !== undefined) {
      if (p - prev === 2) out.push(prev + 1);
      else if (p - prev > 2) out.push('gap');
    }
    out.push(p);
  }
  return out;
}

/** A page number from a URL, clamped to 1..count. Anything unusable is 1. */
export function clampPage(raw: unknown, count: number): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.min(Math.floor(n), Math.max(1, count));
}

/** The rows a page shows, 1-indexed and inclusive: "Showing 51-100 of 312". */
export function pageRange(
  page: number,
  total: number,
  pageSize: number = TABLE_PAGE_SIZE,
): { from: number; to: number } {
  if (total <= 0) return { from: 0, to: 0 };
  const current = clampPage(page, pageCount(total, pageSize));
  return { from: (current - 1) * pageSize + 1, to: Math.min(current * pageSize, total) };
}
