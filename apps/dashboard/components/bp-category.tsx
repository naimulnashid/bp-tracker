'use client';

import {
  BP_CATEGORIES,
  BP_CATEGORY_IDS,
  classifyBloodPressure,
  type BpCategoryId,
  type BpCategoryMeta,
} from '@bp-tracker/analytics';
import { usePrefersDark } from '@/lib/use-prefers-dark';

/**
 * A high-contrast pill showing a reading's blood-pressure category. The colour
 * is always paired with the text label, so the classification never depends on
 * colour perception. Colours come from the shared analytics palette.
 */
export function BpBadge({
  systolic,
  diastolic,
  size = 'md',
}: {
  systolic: number;
  diastolic: number;
  size?: 'sm' | 'md';
}) {
  const dark = usePrefersDark();
  return (
    <CategoryPill category={classifyBloodPressure(systolic, diastolic)} dark={dark} size={size} />
  );
}

export function CategoryPill({
  category,
  dark,
  size = 'md',
}: {
  category: BpCategoryMeta;
  dark: boolean;
  size?: 'sm' | 'md';
}) {
  const c = dark ? category.colors.dark : category.colors.light;
  const label = size === 'sm' ? category.shortLabel : category.label;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-bold ${
        size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-sm'
      }`}
      style={{ background: c.fill, color: c.on }}
      aria-label={`Blood pressure category: ${category.label}`}
    >
      <span className="inline-block h-2 w-2 rounded-full" style={{ background: c.on }} />
      {label}
    </span>
  );
}

/** Reference key for the categories, optionally annotated with per-category counts. */
export function BpCategoryLegend({ counts }: { counts?: Record<BpCategoryId, number> }) {
  const dark = usePrefersDark();
  return (
    <div className="flex flex-wrap gap-2">
      {BP_CATEGORY_IDS.map((id) => {
        const cat = BP_CATEGORIES[id];
        const c = dark ? cat.colors.dark : cat.colors.light;
        return (
          <span
            key={id}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold"
            style={{ background: c.fill, color: c.on }}
          >
            <span className="inline-block h-2 w-2 rounded-full" style={{ background: c.on }} />
            {cat.shortLabel}
            {counts ? <span className="tabular-nums">· {counts[id]}</span> : null}
          </span>
        );
      })}
    </div>
  );
}

export function BpCategoryDisclaimer() {
  return (
    <p className="mt-3 text-xs leading-relaxed text-text-dim">
      Categories follow general WHO / ISH guideline thresholds and are for reference only, not a
      diagnosis. Ask a doctor about your readings.
    </p>
  );
}
