'use client';

/**
 * Printable clinical report. Styled as a light "paper" sheet in both themes so
 * what you see on screen is exactly what prints (Print -> Save as PDF). All
 * on-screen controls carry `print:hidden`.
 */
import {
  BP_CATEGORIES,
  BP_CATEGORY_IDS,
  categoryDistribution,
  classifyMeasurement,
  classifyPulsePressure,
  computeMedicationAdherence,
  computeMorningEvening,
  computePulsePressure,
  computeTimeInRange,
  summarize,
  type Summary,
} from '@bp-tracker/analytics';
import {
  ARM_USED_LABELS,
  MEDICINE_DOSE_LABELS,
  SYMPTOM_LABELS,
  medicineWasTaken,
  type Measurement,
} from '@bp-tracker/schema';
import { format } from 'date-fns';
import { Printer } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ReportsSkeleton } from '@/components/page-skeletons';
import { ChipGroup, EmptyState, PageHeader, PRIMARY_BUTTON } from '@/components/ui';
import { useData } from '@/lib/data-context';
import { formatDate, formatDateTime } from '@/lib/format';
import { filterByRange, REPORT_RANGES, type ReportRange } from '@/lib/report';

const PAPER = {
  text: '#16171a',
  muted: '#52525b',
  border: '#e3e5ea',
  surface: '#ffffff',
  danger: '#c6370b',
};

function MetricRow({ label, summary, unit }: { label: string; summary: Summary; unit: string }) {
  return (
    <tr style={{ borderTop: `1px solid ${PAPER.border}` }}>
      <td className="py-2 pr-4 font-semibold">{label}</td>
      <td className="px-3 py-2 text-right tabular-nums">{summary.mean}</td>
      <td className="px-3 py-2 text-right tabular-nums">
        {summary.min} – {summary.max}
      </td>
      <td className="px-3 py-2 text-right tabular-nums">{summary.stdDev}</td>
      <td className="px-3 py-2 text-right tabular-nums">{summary.median}</td>
      <td className="py-2 pl-3 text-left" style={{ color: PAPER.muted }}>
        {unit}
      </td>
    </tr>
  );
}

function formatMed(m: Measurement): string {
  if (!medicineWasTaken(m.medicineDose)) return 'None';
  const name = m.medicineName.trim();
  return name
    ? `${MEDICINE_DOSE_LABELS[m.medicineDose]} (${name})`
    : MEDICINE_DOSE_LABELS[m.medicineDose];
}

function formatSymptoms(m: Measurement): string {
  const real = m.symptoms.filter((s) => s !== 'none');
  return real.length === 0 ? '-' : real.map((s) => SYMPTOM_LABELS[s]).join(', ');
}

export default function ReportsPage() {
  const { measurements, isLoaded, patients, selectedPatientId } = useData();
  const [range, setRange] = useState<ReportRange>('30d');

  const filtered = useMemo(() => filterByRange(measurements, range), [measurements, range]);
  const dist = useMemo(() => categoryDistribution(filtered), [filtered]);
  const stats = useMemo(
    () => ({
      systolic: summarize(filtered.map((m) => m.systolic)),
      diastolic: summarize(filtered.map((m) => m.diastolic)),
      pulse: summarize(filtered.map((m) => m.pulse)),
      pulsePressure: computePulsePressure(filtered),
    }),
    [filtered],
  );
  const tir = useMemo(() => computeTimeInRange(filtered), [filtered]);
  const morningEvening = useMemo(() => computeMorningEvening(filtered), [filtered]);
  const adherence = useMemo(() => computeMedicationAdherence(filtered), [filtered]);

  const patient = patients.find((p) => p.id === selectedPatientId);
  const rangeLabel = REPORT_RANGES.find((r) => r.value === range)!.label;
  const newest = filtered[0];
  const oldest = filtered[filtered.length - 1];

  if (!isLoaded) return <ReportsSkeleton />;

  return (
    <>
      <div className="print:hidden">
        <PageHeader
          title="Reports"
          actions={
            <button
              type="button"
              onClick={() => window.print()}
              disabled={filtered.length === 0}
              className={PRIMARY_BUTTON}
            >
              <Printer size={16} aria-hidden /> Print / Save as PDF
            </button>
          }
        />

        <div className="mb-5 flex flex-wrap items-center gap-3">
          <ChipGroup label="Range" options={REPORT_RANGES} value={range} onChange={setRange} />
        </div>
      </div>

      {measurements.length === 0 ? (
        <div className="print:hidden">
          <EmptyState
            title="No data yet"
            message="Readings appear here after the patient's phone syncs."
          />
        </div>
      ) : filtered.length === 0 ? (
        <div className="print:hidden">
          <EmptyState title="No readings in this range" message="Pick a wider time range." />
        </div>
      ) : (
        <section
          id="report-paper"
          className="mx-auto max-w-4xl rounded-card border p-8 text-sm shadow-sm print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none"
          style={{ background: PAPER.surface, borderColor: PAPER.border, color: PAPER.text }}
        >
          <header className="mb-6 border-b pb-4" style={{ borderColor: PAPER.border }}>
            <h1 className="text-xl font-bold">Blood pressure clinical report</h1>
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5 tabular-nums">
              {patient ? (
                <>
                  <dt style={{ color: PAPER.muted }}>Patient</dt>
                  <dd className="font-semibold">{patient.name}</dd>
                </>
              ) : null}
              <dt style={{ color: PAPER.muted }}>Period</dt>
              <dd>
                {rangeLabel}
                {oldest && newest
                  ? ` (${formatDate(oldest.datetime)} to ${formatDate(newest.datetime)})`
                  : ''}
              </dd>
              <dt style={{ color: PAPER.muted }}>Readings</dt>
              <dd>{filtered.length}</dd>
              <dt style={{ color: PAPER.muted }}>Generated</dt>
              <dd>{format(new Date(), 'yyyy-MM-dd HH:mm')}</dd>
            </dl>
          </header>

          <h2 className="mb-2 text-base font-bold">Summary</h2>
          <table className="mb-4 w-full">
            <thead>
              <tr className="text-xs uppercase tracking-wide" style={{ color: PAPER.muted }}>
                <th className="pb-1 pr-4 text-left font-semibold">Metric</th>
                <th className="px-3 pb-1 text-right font-semibold">Average</th>
                <th className="px-3 pb-1 text-right font-semibold">Range</th>
                <th className="px-3 pb-1 text-right font-semibold">Std dev</th>
                <th className="px-3 pb-1 text-right font-semibold">Median</th>
                <th className="pb-1 pl-3 text-left font-semibold">Unit</th>
              </tr>
            </thead>
            <tbody>
              {stats.systolic ? (
                <MetricRow label="Systolic" summary={stats.systolic} unit="mmHg" />
              ) : null}
              {stats.diastolic ? (
                <MetricRow label="Diastolic" summary={stats.diastolic} unit="mmHg" />
              ) : null}
              {stats.pulsePressure ? (
                <MetricRow label="Pulse pressure" summary={stats.pulsePressure} unit="mmHg" />
              ) : null}
              {stats.pulse ? <MetricRow label="Pulse" summary={stats.pulse} unit="bpm" /> : null}
            </tbody>
          </table>

          <div
            className="mb-6 grid gap-3 rounded-lg border p-3 text-xs sm:grid-cols-3"
            style={{ borderColor: PAPER.border }}
          >
            <div>
              <div className="font-semibold uppercase tracking-wide" style={{ color: PAPER.muted }}>
                Below 140/90 (WHO/ISH)
              </div>
              <div className="mt-1 text-sm font-bold tabular-nums">{tir.controlledPct}%</div>
              <div style={{ color: PAPER.muted }}>
                {tir.hypertensivePct}% hypertensive · {tir.hypotensionPct}% low
              </div>
            </div>
            <div>
              <div className="font-semibold uppercase tracking-wide" style={{ color: PAPER.muted }}>
                Morning vs. evening
              </div>
              <div className="mt-1 text-sm font-bold tabular-nums">
                AM:{' '}
                {morningEvening.morning.systolic && morningEvening.morning.diastolic
                  ? `${Math.round(morningEvening.morning.systolic.mean)}/${Math.round(
                      morningEvening.morning.diastolic.mean,
                    )}`
                  : '-'}{' '}
                · PM:{' '}
                {morningEvening.evening.systolic && morningEvening.evening.diastolic
                  ? `${Math.round(morningEvening.evening.systolic.mean)}/${Math.round(
                      morningEvening.evening.diastolic.mean,
                    )}`
                  : '-'}
              </div>
              <div style={{ color: PAPER.muted }}>
                {morningEvening.morning.count} AM · {morningEvening.evening.count} PM readings
              </div>
            </div>
            <div>
              <div className="font-semibold uppercase tracking-wide" style={{ color: PAPER.muted }}>
                Medication adherence
              </div>
              <div className="mt-1 text-sm font-bold tabular-nums">{adherence.takenPct}% taken</div>
              <div style={{ color: PAPER.muted }}>
                {adherence.fullPct}% full · {adherence.halfPct}% half · {adherence.nonePct}% none
              </div>
            </div>
          </div>

          <h2 className="mb-2 text-base font-bold">Category distribution</h2>
          <div className="mb-6 flex flex-wrap gap-2">
            {BP_CATEGORY_IDS.filter((id) => dist[id] > 0).map((id) => {
              const cat = BP_CATEGORIES[id];
              const c = cat.colors.light;
              const pct = Math.round((dist[id] / filtered.length) * 100);
              return (
                <span
                  key={id}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold tabular-nums"
                  style={{ background: c.fill, color: c.on }}
                >
                  {cat.shortLabel} · {dist[id]} ({pct}%)
                </span>
              );
            })}
          </div>

          <h2 className="mb-2 text-base font-bold">Readings (newest first)</h2>
          <table className="w-full text-xs">
            <thead>
              <tr className="uppercase tracking-wide" style={{ color: PAPER.muted }}>
                <th className="pb-1 pr-2 text-left font-semibold">Date &amp; time</th>
                <th className="px-1.5 pb-1 text-right font-semibold">Sys</th>
                <th className="px-1.5 pb-1 text-right font-semibold">Dia</th>
                <th className="px-1.5 pb-1 text-right font-semibold">PP</th>
                <th className="px-1.5 pb-1 text-right font-semibold">Pulse</th>
                <th className="px-1.5 pb-1 text-left font-semibold">Category</th>
                <th className="px-1.5 pb-1 text-left font-semibold">Arm</th>
                <th className="px-1.5 pb-1 text-left font-semibold">Medicine</th>
                <th className="px-1.5 pb-1 text-left font-semibold">Symptoms</th>
                <th className="pb-1 pl-1.5 text-left font-semibold">Notes</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((m: Measurement) => {
                const cat = classifyMeasurement(m);
                const c = cat.colors.light;
                const pp = m.systolic - m.diastolic;
                const ppBand = classifyPulsePressure(pp);
                return (
                  <tr key={m.id} style={{ borderTop: `1px solid ${PAPER.border}` }}>
                    <td className="whitespace-nowrap py-1.5 pr-2 tabular-nums">
                      {formatDateTime(m.datetime)}
                    </td>
                    <td className="px-1.5 py-1.5 text-right font-semibold tabular-nums">
                      {m.systolic}
                    </td>
                    <td className="px-1.5 py-1.5 text-right font-semibold tabular-nums">
                      {m.diastolic}
                    </td>
                    <td
                      className="whitespace-nowrap px-1.5 py-1.5 text-right tabular-nums"
                      style={
                        ppBand !== 'normal' ? { color: PAPER.danger, fontWeight: 700 } : undefined
                      }
                    >
                      {pp}
                      {ppBand === 'wide' ? ' (Wide)' : ppBand === 'narrow' ? ' (Narrow)' : ''}
                    </td>
                    <td className="px-1.5 py-1.5 text-right tabular-nums">{m.pulse}</td>
                    <td className="px-1.5 py-1.5">
                      <span
                        className="inline-block rounded-full px-2 py-0.5 text-[10px] font-bold"
                        style={{ background: c.fill, color: c.on }}
                      >
                        {cat.shortLabel}
                      </span>
                    </td>
                    <td className="px-1.5 py-1.5">{ARM_USED_LABELS[m.armUsed]}</td>
                    <td className="px-1.5 py-1.5">{formatMed(m)}</td>
                    <td className="px-1.5 py-1.5">{formatSymptoms(m)}</td>
                    <td className="py-1.5 pl-1.5" style={{ color: PAPER.muted }}>
                      {m.notes || '-'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <p className="mt-6 text-xs leading-relaxed" style={{ color: PAPER.muted }}>
            Categories follow general WHO / ISH guideline thresholds (140/90 mmHg) and are for
            reference only, not a diagnosis. Generated by BP Tracker.
          </p>
        </section>
      )}
    </>
  );
}
