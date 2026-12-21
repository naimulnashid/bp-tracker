import type { ReactNode } from 'react';

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="onyx-h1 text-text">{title}</h1>
        {description ? <p className="mt-1 text-sm text-text-dim">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export function Card({
  children,
  className = '',
  title,
  callout,
}: {
  children: ReactNode;
  className?: string;
  title?: string;
  callout?: ReactNode;
}) {
  return (
    <section className={`card ${className}`}>
      {title || callout ? (
        <div className="card-head">
          {title ? <h2>{title}</h2> : <span />}
          {callout ? <div className="card-callout tabular">{callout}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

/** Onyx stat label: UPPERCASE, open tracking, the faintest text tier. */
export const LABEL = 'onyx-label text-text-faint';

export function StatTile({
  label,
  value,
  unit,
  sub,
  accent,
  headline = false,
}: {
  label: string;
  value: ReactNode;
  unit?: string;
  sub?: ReactNode;
  /** Optional colour for a small leading dot (e.g. a series colour). */
  accent?: string;
  /** Marks the single headline score card on a page. */
  headline?: boolean;
}) {
  return (
    <div className="score-card" data-headline={headline || undefined}>
      <div className="score-label onyx-label">
        {accent ? (
          <span
            className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ background: accent }}
            aria-hidden
          />
        ) : null}
        <span>{label}</span>
      </div>
      <div className="score-value tabular">
        {value}
        {unit ? <span className="score-unit">{unit}</span> : null}
      </div>
      {sub ? <div className="score-change tabular">{sub}</div> : null}
    </div>
  );
}

/** A row of pill toggles (Onyx chips): one choice from a short set. */
export function ChipGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => {
        const active = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            data-active={active}
            onClick={() => onChange(o.value)}
            className="chip"
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export const PRIMARY_BUTTON = 'btn btn--primary';
export const SECONDARY_BUTTON = 'btn';

/** Onyx chart legend: centred under the plot. */
export function ChartLegend({ items }: { items: { name: string; color: string }[] }) {
  return (
    <ul className="chart-legend" aria-label="Chart legend">
      {items.map((i) => (
        <li key={i.name} className="chart-legend-item">
          <span className="swatch" style={{ background: i.color }} aria-hidden />
          <span>{i.name}</span>
        </li>
      ))}
    </ul>
  );
}

export function EmptyState({ title, message }: { title: string; message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-card border border-dashed border-border-strong bg-surface p-12 text-center">
      <h2 className="onyx-h2 text-text">{title}</h2>
      {message ? <p className="mt-1 max-w-sm text-sm text-text-dim">{message}</p> : null}
    </div>
  );
}
