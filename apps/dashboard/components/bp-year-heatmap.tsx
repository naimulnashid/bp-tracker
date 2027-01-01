'use client';

import {
  BP_CATEGORIES,
  BP_CATEGORY_IDS,
  classifyPulsePressure,
  groupByDay,
  mostCriticalReading,
  type BpCategoryId,
  type CriticalReading,
} from '@bp-tracker/analytics';
import {
  ARM_USED_LABELS,
  MEDICINE_DOSE_LABELS,
  SYMPTOM_LABELS,
  medicineWasTaken,
  type Measurement,
} from '@bp-tracker/schema';
import { format, getDaysInMonth, parseISO } from 'date-fns';
import { ChevronDown, X } from 'lucide-react';
import { Fragment, useMemo, useState } from 'react';
import { BpBadge, BpCategoryDisclaimer } from '@/components/bp-category';
import { PulseBadge } from '@/components/pulse-category';
import { periodMonths, periodText, type ChartPeriod } from '@/lib/chart-period';
import { formatBP, formatTime, formatWordedDate } from '@/lib/format';
import { usePrefersDark } from '@/lib/use-prefers-dark';

interface GridCell {
  day: number;
  valid: boolean;
  date: string | null;
  isFuture: boolean;
  readings: Measurement[];
  critical: CriticalReading | null;
  /** Formatted once per data change, not on every hover re-render. */
  ariaLabel: string;
}

interface HoveredCell {
  cell: GridCell;
  x: number;
  y: number;
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

function symptomText(m: Measurement): string {
  const real = m.symptoms.filter((s) => s !== 'none');
  return real.length === 0 ? '' : real.map((s) => SYMPTOM_LABELS[s]).join(', ');
}

function cellAriaLabel(
  iso: string,
  readings: Measurement[],
  critical: CriticalReading | null,
): string {
  const day = formatWordedDate(`${iso}T12:00:00`);
  if (!critical) return `${day}: no readings`;
  const bp = formatBP(critical.reading.systolic, critical.reading.diastolic);
  return `${day}: ${bp} mmHg, ${critical.category.label} (${readings.length} reading${
    readings.length > 1 ? 's' : ''
  })`;
}

export function BpYearHeatmap({
  measurements,
  initialDate = null,
  period: controlledPeriod,
}: {
  measurements: Measurement[];
  initialDate?: string | null;
  /** Given, the page chooses it; otherwise the card has a year menu of its own. */
  period?: ChartPeriod;
}) {
  const dark = usePrefersDark();
  const [now] = useState(() => new Date());
  const todayIso = useMemo(() => format(now, 'yyyy-MM-dd'), [now]);
  const currentYear = Number(todayIso.slice(0, 4));

  const byDay = useMemo(() => groupByDay(measurements), [measurements]);

  const years = useMemo(() => {
    const set = new Set<number>([currentYear]);
    for (const key of byDay.keys()) {
      const y = Number(key.slice(0, 4));
      if (Number.isFinite(y)) set.add(y);
    }
    return [...set].sort((a, b) => b - a);
  }, [byDay, currentYear]);

  const initialYear =
    initialDate && /^\d{4}-\d{2}-\d{2}$/.test(initialDate)
      ? Number(initialDate.slice(0, 4))
      : (years[0] ?? currentYear);

  const [uncontrolledYear, setUncontrolledYear] = useState<number>(initialYear);
  const period = controlledPeriod ?? uncontrolledYear;
  const [selectedDate, setSelectedDate] = useState<string | null>(initialDate);
  const [hovered, setHovered] = useState<HoveredCell | null>(null);
  const [pinnedCategory, setPinnedCategory] = useState<BpCategoryId | null>(null);
  const [hoveredCategory, setHoveredCategory] = useState<BpCategoryId | null>(null);

  const activeSpotlight = pinnedCategory ?? hoveredCategory;

  const { rows, trackedDaysInYear, elevatedDaysInYear, countsByCat } = useMemo(() => {
    let tracked = 0;
    let elevated = 0;
    const catCounts = Object.fromEntries(BP_CATEGORY_IDS.map((id) => [id, 0])) as Record<
      BpCategoryId,
      number
    >;

    const builtRows = periodMonths(period, now).map((month) => {
      const daysInMonth = getDaysInMonth(month);
      const monthIso = format(month, 'yyyy-MM');
      const cells: GridCell[] = [];
      for (let d = 1; d <= 31; d++) {
        if (d > daysInMonth) {
          cells.push({
            day: d,
            valid: false,
            date: null,
            isFuture: false,
            readings: [],
            critical: null,
            ariaLabel: '',
          });
          continue;
        }
        const iso = `${monthIso}-${pad2(d)}`;
        const isFuture = iso > todayIso;
        const readings = byDay.get(iso) ?? [];
        const critical = readings.length > 0 ? mostCriticalReading(readings) : null;
        if (critical) {
          tracked += 1;
          catCounts[critical.category.id] += 1;
          if (
            critical.category.id === 'grade1' ||
            critical.category.id === 'grade2' ||
            critical.category.id === 'grade3'
          ) {
            elevated += 1;
          }
        }
        cells.push({
          day: d,
          valid: true,
          date: iso,
          isFuture,
          readings,
          critical,
          ariaLabel: cellAriaLabel(iso, readings, critical),
        });
      }
      return {
        month: monthIso,
        label: format(month, 'MMM'),
        title: format(month, 'MMMM yyyy'),
        cells,
      };
    });

    return {
      rows: builtRows,
      trackedDaysInYear: tracked,
      elevatedDaysInYear: elevated,
      countsByCat: catCounts,
    };
  }, [byDay, todayIso, period, now]);

  const selectedReadings = selectedDate ? (byDay.get(selectedDate) ?? []) : [];

  const summaryText = `${trackedDaysInYear} day${trackedDaysInYear === 1 ? '' : 's'} tracked${period === 'recent' ? ',' : ' in'} ${periodText(period, now)}${
    elevatedDaysInYear > 0 ? ` · ${elevatedDaysInYear} hypertensive` : ''
  }`;

  return (
    <section className="card mt-4" aria-labelledby="bp-year-heatmap-title">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="bp-year-heatmap-title" className="onyx-h2 text-text">
            Blood pressure severity
          </h2>
          {controlledPeriod === undefined && years.length > 1 ? (
            <div className="relative inline-flex items-center">
              <select
                aria-label="Select heatmap year"
                value={uncontrolledYear}
                onChange={(e) => {
                  setUncontrolledYear(Number(e.target.value));
                  setSelectedDate(null);
                }}
                className="appearance-none rounded-pill border border-border-strong bg-surface-inset py-1.5 pl-3.5 pr-8 text-sm font-semibold text-text tabular-nums hover:border-accent"
              >
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={15}
                aria-hidden
                className="pointer-events-none absolute right-2.5 text-text-dim"
              />
            </div>
          ) : null}
        </div>

        <span className="text-sm text-text-dim tabular-nums">
          {hovered?.cell.date ? (
            <>
              <strong className="font-semibold text-text">
                {formatWordedDate(`${hovered.cell.date}T12:00:00`)}
              </strong>
              {' · '}
              {hovered.cell.critical ? (
                <span className="font-semibold text-accent-bright">
                  {formatBP(
                    hovered.cell.critical.reading.systolic,
                    hovered.cell.critical.reading.diastolic,
                  )}{' '}
                  mmHg ({hovered.cell.critical.category.shortLabel})
                </span>
              ) : (
                'No readings'
              )}
            </>
          ) : activeSpotlight ? (
            <>
              <strong className="font-semibold text-text">
                {BP_CATEGORIES[activeSpotlight].label}
              </strong>
              {pinnedCategory ? ' · click swatch to clear' : ' · click swatch to pin'}
            </>
          ) : (
            summaryText
          )}
        </span>
      </div>

      <div className="bp-hm-wrap" onMouseLeave={() => setHovered(null)}>
        <div
          className="bp-hm-grid"
          role="grid"
          aria-label={`Daily blood pressure severity, ${periodText(period, now)}`}
        >
          <div aria-hidden />
          {Array.from({ length: 31 }, (_, i) => (
            <div key={i + 1} className="bp-hm-day-num tabular" aria-hidden>
              {i + 1}
            </div>
          ))}

          {rows.map((row) => (
            <Fragment key={row.month}>
              <div className="bp-hm-month" title={row.title}>
                {row.label}
              </div>
              {row.cells.map((cell) => {
                if (!cell.valid || !cell.date) {
                  return (
                    <div key={`${row.month}-${cell.day}`} className="bp-hm-blank" aria-hidden />
                  );
                }

                const cat = cell.critical?.category ?? null;
                const recorded = cat !== null;
                const isToday = cell.date === todayIso;
                const isSelected = cell.date === selectedDate;
                const matchesSpotlight = activeSpotlight !== null && cat?.id === activeSpotlight;
                const isDimmed = activeSpotlight !== null && !cell.isFuture && !matchesSpotlight;
                const bg = cat ? (dark ? cat.colors.dark.fill : cat.colors.light.fill) : undefined;

                return (
                  <button
                    key={cell.date}
                    type="button"
                    className="bp-hm-cell"
                    data-recorded={recorded}
                    data-future={cell.isFuture}
                    data-today={isToday}
                    data-selected={isSelected}
                    data-dimmed={isDimmed}
                    data-spotlight={matchesSpotlight && !cell.isFuture}
                    style={bg ? { background: bg } : undefined}
                    disabled={cell.isFuture}
                    aria-label={cell.ariaLabel}
                    aria-pressed={isSelected}
                    onMouseEnter={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      setHovered({
                        cell,
                        x: rect.left + rect.width / 2,
                        y: rect.top,
                      });
                    }}
                    onFocus={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      setHovered({
                        cell,
                        x: rect.left + rect.width / 2,
                        y: rect.top,
                      });
                    }}
                    onBlur={() => setHovered(null)}
                    onClick={() => {
                      if (!cell.isFuture && cell.date) {
                        setSelectedDate((prev) => (prev === cell.date ? null : cell.date));
                      }
                    }}
                  />
                );
              })}
            </Fragment>
          ))}
        </div>
      </div>

      {/* Interactive spotlight legend */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex flex-wrap items-center gap-1.5"
          aria-label="Filter days by BP category"
        >
          {BP_CATEGORY_IDS.map((id) => {
            const cat = BP_CATEGORIES[id];
            const c = dark ? cat.colors.dark : cat.colors.light;
            const count = countsByCat[id];
            return (
              <button
                key={id}
                type="button"
                className="bp-hm-swatch tabular-nums"
                style={{ background: c.fill, color: c.on }}
                aria-label={`Spotlight ${cat.label} (${count} days)`}
                aria-pressed={pinnedCategory === id}
                data-active={pinnedCategory === id}
                data-dimmed={activeSpotlight !== null && activeSpotlight !== id}
                onMouseEnter={() => setHoveredCategory(id)}
                onMouseLeave={() => setHoveredCategory(null)}
                onFocus={() => setHoveredCategory(id)}
                onBlur={() => setHoveredCategory(null)}
                onClick={() => setPinnedCategory((prev) => (prev === id ? null : id))}
              >
                <span>{cat.shortLabel}</span>
                <span>· {count}</span>
              </button>
            );
          })}
        </div>
        <span className="text-xs text-text-faint">
          Each day shows its most critical reading · Click a day to inspect
        </span>
      </div>

      <BpCategoryDisclaimer />

      {/* Inline selected-day detail panel (replaces the standalone Calendar page) */}
      {selectedDate ? (
        <div className="mt-5 border-t border-border pt-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-text">
              {format(parseISO(`${selectedDate}T12:00:00`), 'EEEE, d MMMM yyyy')} (
              {selectedReadings.length === 0
                ? 'no readings'
                : `${selectedReadings.length} reading${selectedReadings.length > 1 ? 's' : ''}`}
              )
            </h3>
            <button
              type="button"
              onClick={() => setSelectedDate(null)}
              className="btn px-2.5 py-1 text-xs"
              style={{ minHeight: '1.85rem' }}
            >
              <X size={14} aria-hidden /> Close
            </button>
          </div>

          {selectedReadings.length === 0 ? (
            <p className="text-sm text-text-dim">No readings were recorded on this day.</p>
          ) : (
            <ul className="grid gap-2.5">
              {selectedReadings.map((m) => {
                const pp = m.systolic - m.diastolic;
                const ppBand = classifyPulsePressure(pp);
                return (
                  <li
                    key={m.id}
                    className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-control border border-border bg-surface-inset p-3"
                  >
                    <span className="w-16 text-sm font-semibold text-text-dim tabular-nums">
                      {formatTime(m.datetime)}
                    </span>
                    <span className="text-lg font-bold tabular-nums">
                      {formatBP(m.systolic, m.diastolic)}
                      <span className="ml-1 text-xs font-medium text-text-dim">mmHg</span>
                    </span>
                    <BpBadge systolic={m.systolic} diastolic={m.diastolic} size="sm" />
                    <span
                      className="text-sm tabular-nums"
                      style={
                        ppBand !== 'normal'
                          ? { color: 'var(--danger)', fontWeight: 600 }
                          : { color: 'var(--text-dim)' }
                      }
                    >
                      PP {pp} mmHg
                      {ppBand === 'wide' ? ' (Wide)' : ppBand === 'narrow' ? ' (Narrow)' : ''}
                    </span>
                    <span className="text-sm tabular-nums" style={{ color: 'var(--pulse)' }}>
                      Pulse {m.pulse} bpm
                    </span>
                    {m.pulse < 60 || m.pulse > 100 ? (
                      <PulseBadge pulse={m.pulse} size="sm" />
                    ) : null}
                    <span className="text-sm text-text-dim">
                      {ARM_USED_LABELS[m.armUsed]} ·{' '}
                      {medicineWasTaken(m.medicineDose)
                        ? `${MEDICINE_DOSE_LABELS[m.medicineDose]} dose${
                            m.medicineName.trim() ? ` (${m.medicineName.trim()})` : ''
                          }`
                        : 'No medicine'}
                    </span>
                    {symptomText(m) ? (
                      <span className="rounded-pill border border-border-strong px-2 py-0.5 text-xs font-medium text-text">
                        {symptomText(m)}
                      </span>
                    ) : null}
                    {m.notes ? (
                      <span className="w-full text-sm italic text-text-dim">
                        &ldquo;{m.notes}&rdquo;
                      </span>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : null}

      {/* Floating tooltip */}
      {hovered?.cell.date ? (
        <div
          className="bp-hm-tip"
          role="tooltip"
          style={{
            left: `${Math.min(
              Math.max(hovered.x, 180),
              typeof window !== 'undefined' ? window.innerWidth - 180 : hovered.x,
            )}px`,
            top: `${Math.max(hovered.y - 12, 16)}px`,
            transform: 'translate(-50%, -100%)',
          }}
        >
          <div className="chart-tooltip-title">
            {formatWordedDate(`${hovered.cell.date}T12:00:00`)}
          </div>
          {hovered.cell.isFuture ? (
            <div className="text-text-dim">Upcoming date</div>
          ) : !hovered.cell.critical ? (
            <div className="text-text-dim">No readings recorded</div>
          ) : (
            (() => {
              const reading = hovered.cell.critical.reading;
              const pp = reading.systolic - reading.diastolic;
              const ppBand = classifyPulsePressure(pp);
              const ppTag = ppBand === 'wide' ? 'Wide' : ppBand === 'narrow' ? 'Narrow' : '';
              const symptoms = symptomText(reading);
              return (
                <>
                  <dl className="chart-tooltip-rows">
                    <div className="chart-tooltip-row">
                      <dt>
                        <span
                          className="swatch"
                          style={{ background: 'var(--systolic)' }}
                          aria-hidden
                        />
                        Blood pressure
                      </dt>
                      <dd className="tabular">
                        {formatBP(reading.systolic, reading.diastolic)} mmHg
                      </dd>
                      <dd className="chart-tooltip-share" />
                    </div>
                    <div className="chart-tooltip-row">
                      <dt>
                        <span
                          className="swatch"
                          style={{
                            background: 'transparent',
                            boxShadow: 'inset 0 0 0 1.5px var(--text-faint)',
                          }}
                          aria-hidden
                        />
                        Pulse pressure
                      </dt>
                      <dd
                        className="tabular"
                        style={ppTag ? { color: 'var(--danger)' } : undefined}
                      >
                        {pp} mmHg
                      </dd>
                      <dd
                        className="chart-tooltip-share"
                        style={ppTag ? { color: 'var(--danger)' } : undefined}
                      >
                        {ppTag}
                      </dd>
                    </div>
                    <div className="chart-tooltip-row">
                      <dt>
                        <span
                          className="swatch"
                          style={{ background: 'var(--pulse)' }}
                          aria-hidden
                        />
                        Pulse
                      </dt>
                      <dd className="tabular">{reading.pulse} bpm</dd>
                      <dd className="chart-tooltip-share" />
                    </div>
                  </dl>
                  <div className="mt-2.5 border-t border-border pt-2 text-xs text-text-dim tabular-nums">
                    {hovered.cell.critical.category.label} · {hovered.cell.readings.length} reading
                    {hovered.cell.readings.length > 1 ? 's' : ''}
                    {symptoms ? <div className="mt-0.5">Symptoms: {symptoms}</div> : null}
                  </div>
                </>
              );
            })()
          )}
        </div>
      ) : null}
    </section>
  );
}
