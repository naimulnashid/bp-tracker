'use client';

import {
  PULSE_CATEGORIES,
  PULSE_CATEGORY_IDS,
  classifyPulse,
  type PulseCategoryId,
  type PulseCategoryMeta,
} from '@bp-tracker/analytics';
import { usePrefersDark } from '@/lib/use-prefers-dark';

/**
 * A high-contrast pill showing a reading's pulse-rate category. The colour is
 * always paired with the text label, so the classification never depends on
 * colour perception. Colours come from the shared analytics palette.
 */
export function PulseBadge({ pulse, size = 'md' }: { pulse: number; size?: 'sm' | 'md' }) {
  const dark = usePrefersDark();
  return <PulsePill category={classifyPulse(pulse)} dark={dark} size={size} />;
}

export function PulsePill({
  category,
  dark,
  size = 'md',
}: {
  category: PulseCategoryMeta;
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
      aria-label={`Pulse category: ${category.label}`}
    >
      <span className="inline-block h-2 w-2 rounded-full" style={{ background: c.on }} />
      {label}
    </span>
  );
}

/** Reference key for the pulse categories, optionally annotated with per-category counts. */
export function PulseCategoryLegend({ counts }: { counts?: Record<PulseCategoryId, number> }) {
  const dark = usePrefersDark();
  return (
    <div className="flex flex-wrap gap-2">
      {PULSE_CATEGORY_IDS.map((id) => {
        const cat = PULSE_CATEGORIES[id];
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

export function PulseCategoryDisclaimer() {
  return (
    <p className="mt-3 text-xs leading-relaxed text-text-dim">
      Pulse categories use standard adult resting heart-rate ranges (60 to 100 bpm is normal) and
      are for reference only, not a diagnosis. Ask a doctor about your readings.
    </p>
  );
}
