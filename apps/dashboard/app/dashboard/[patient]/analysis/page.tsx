'use client';

import {
  averagesByPeriod,
  classifyPulsePressure,
  computeInterArmDifference,
  computeMeanArterialPressure,
  computeMedicationAdherence,
  computeMorningEvening,
  computePulsePressure,
  computeSymptomCorrelations,
  computeTimeInRange,
  daysWithData,
  isEveningReading,
  isMorningReading,
  summarize,
  type Period,
  type Summary,
} from '@bp-tracker/analytics';
import {
  MEDICINE_DOSE_LABELS,
  SYMPTOM_LABELS,
  medicineWasTaken,
  type Measurement,
} from '@bp-tracker/schema';
import { format } from 'date-fns';
import { useMemo, useState } from 'react';
import { BpBadge } from '@/components/bp-category';
import { AnalysisSkeleton } from '@/components/page-skeletons';
import {
  axisLabel,
  LineChartBase,
  TrendLineChart,
  type ChartReferenceLine,
  type ChartRow,
} from '@/components/trend-line-chart';
import { Card, ChartLegend, ChipGroup, EmptyState, PageHeader } from '@/components/ui';
import { compareSeries, type CompareMetric } from '@/lib/compare';
import { useData } from '@/lib/data-context';
import { formatBP } from '@/lib/format';
import { filterByRange, REPORT_RANGES, type ReportRange } from '@/lib/report';

const PERIODS: { value: Period; label: string }[] = [
  { value: 'day', label: 'Daily' },
  { value: 'week', label: 'Weekly' },
  { value: 'month', label: 'Monthly' },
];

const LIMIT: Record<Period, number> = { day: 30, week: 16, month: 12 };

type ChartCompareMode = 'all' | 'timeOfDay' | 'medicine';

const COMPARE_MODES: { value: ChartCompareMode; label: string }[] = [
  { value: 'all', label: 'Overall' },
  { value: 'timeOfDay', label: 'Morning vs. Evening' },
  { value: 'medicine', label: 'By medication' },
];

const BP_METRICS: {
  metric: CompareMetric;
  title: string;
  unit: string;
  refLine: ChartReferenceLine;
}[] = [
  {
    metric: 'systolic',
    title: 'Systolic comparison',
    unit: 'mmHg',
    refLine: { y: 140, label: '140 (WHO)', color: '#c6370b' },
  },
  {
    metric: 'diastolic',
    title: 'Diastolic comparison',
    unit: 'mmHg',
    refLine: { y: 90, label: '90 (WHO)', color: '#ef6c00' },
  },
];

const WHO_REF_LINES: ChartReferenceLine[] = [
  { y: 140, label: '140 Sys (WHO)', color: '#c6370b' },
  { y: 90, label: '90 Dia (WHO)', color: '#ef6c00' },
];

const PULSE_REF_LINES: ChartReferenceLine[] = [
  { y: 100, label: '100 Fast', color: '#c6370b' },
  { y: 60, label: '60 Slow', color: '#1565c0' },
];

const COMPARE_COLORS = { a: 'var(--systolic)', b: 'var(--pulse)' } as const;

function MetricSummaryCard({
  title,
  unit,
  color,
  summary,
  note,
}: {
  title: string;
  unit: string;
  color: string;
  summary: Summary | null;
  note?: string;
}) {
  if (!summary) return null;
  const rows: [string, string][] = [
    ['Average', `${summary.mean}`],
    ['Range', `${summary.min} – ${summary.max}`],
    ['Std dev', `${summary.stdDev}`],
    ['Median', `${summary.median}`],
  ];
  return (
    <Card>
      <div className="mb-3 flex items-center gap-2">
        <span
          className="inline-block h-3 w-3 rounded-full"
          style={{ background: color }}
          aria-hidden
        />
        <h2 className="onyx-h2">{title}</h2>
        <span className="text-sm text-text-dim">{unit}</span>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt className="onyx-label text-text-faint">{label}</dt>
            <dd className="text-lg font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {note ? <p className="mt-3 text-xs text-text-dim">{note}</p> : null}
    </Card>
  );
}

function ComparisonCharts({
  subsetA,
  subsetB,
  labelA,
  labelB,
  period,
}: {
  subsetA: Measurement[];
  subsetB: Measurement[];
  labelA: string;
  labelB: string;
  period: Period;
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {BP_METRICS.map(({ metric, title, unit, refLine }) => {
        const rows: ChartRow[] = compareSeries(subsetA, subsetB, period, metric, LIMIT[period]).map(
          (p) => ({
            name: axisLabel(p.date, period),
            tooltipTitle:
              period === 'month'
                ? format(p.date, 'MMMM yyyy')
                : period === 'week'
                  ? `Week of ${format(p.date, 'd MMM yyyy')}`
                  : format(p.date, 'EEE, d MMM yyyy'),
            a: p.a,
            b: p.b,
          }),
        );
        return (
          <Card key={metric} title={title}>
            <LineChartBase
              rows={rows}
              unit={unit}
              height={260}
              referenceLines={[refLine]}
              series={[
                { key: 'a', name: labelA, color: COMPARE_COLORS.a },
                { key: 'b', name: labelB, color: COMPARE_COLORS.b },
              ]}
            />
            <ChartLegend
              items={[
                { name: `${labelA} (${subsetA.length})`, color: COMPARE_COLORS.a },
                { name: `${labelB} (${subsetB.length})`, color: COMPARE_COLORS.b },
              ]}
            />
          </Card>
        );
      })}
    </div>
  );
}

export default function PatientAnalysisPage() {
  const { measurements, isLoaded } = useData();
  const [range, setRange] = useState<ReportRange>('all');
  const [period, setPeriod] = useState<Period>('day');
  const [mode, setMode] = useState<ChartCompareMode>('all');

  const filtered = useMemo(() => filterByRange(measurements, range), [measurements, range]);

  const summaries = useMemo(
    () => ({
      systolic: summarize(filtered.map((m) => m.systolic)),
      diastolic: summarize(filtered.map((m) => m.diastolic)),
      pulse: summarize(filtered.map((m) => m.pulse)),
    }),
    [filtered],
  );

  const trackedDays = useMemo(() => daysWithData(filtered).size, [filtered]);
  const avgPerDay = trackedDays > 0 ? Math.round((filtered.length / trackedDays) * 10) / 10 : 0;

  const tir = useMemo(() => computeTimeInRange(filtered), [filtered]);
  const pp = useMemo(() => computePulsePressure(filtered), [filtered]);
  const map = useMemo(() => computeMeanArterialPressure(filtered), [filtered]);
  const morningEvening = useMemo(() => computeMorningEvening(filtered), [filtered]);
  const adherence = useMemo(() => computeMedicationAdherence(filtered), [filtered]);
  const interArm = useMemo(() => computeInterArmDifference(filtered), [filtered]);
  const symptoms = useMemo(() => computeSymptomCorrelations(filtered), [filtered]);

  const chartData = useMemo(
    () => averagesByPeriod(filtered, period).slice(-LIMIT[period]),
    [filtered, period],
  );

  const peakBp = useMemo(() => {
    if (chartData.length === 0) return null;
    return chartData.reduce((best, cur) => (cur.systolic > best.systolic ? cur : best));
  }, [chartData]);

  const peakPulse = useMemo(() => {
    if (chartData.length === 0) return null;
    return chartData.reduce((best, cur) => (cur.pulse > best.pulse ? cur : best));
  }, [chartData]);

  const byTimeOfDay = useMemo(
    () => ({
      morning: filtered.filter(isMorningReading),
      evening: filtered.filter(isEveningReading),
    }),
    [filtered],
  );

  const byMedicine = useMemo(
    () => ({
      taken: filtered.filter((m) => medicineWasTaken(m.medicineDose)),
      none: filtered.filter((m) => !medicineWasTaken(m.medicineDose)),
    }),
    [filtered],
  );

  if (!isLoaded) return <AnalysisSkeleton />;

  if (measurements.length === 0) {
    return (
      <>
        <PageHeader title="Analysis" />
        <EmptyState
          title="No data yet"
          message="Readings appear here after the patient's phone syncs."
        />
      </>
    );
  }

  const ppBand = pp ? classifyPulsePressure(pp.mean) : null;

  return (
    <>
      <PageHeader
        title="Analysis"
        description={
          filtered.length > 0
            ? `${filtered.length.toLocaleString()} readings · ${trackedDays} days tracked (${avgPerDay}/day)`
            : 'No readings in this time window'
        }
      />

      <div className="mb-6">
        <ChipGroup label="Time range" options={REPORT_RANGES} value={range} onChange={setRange} />
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="No readings in this range" message="Select a wider time range." />
      ) : (
        <div className="grid gap-4">
          {/* Core vital summaries */}
          <div className="grid gap-4 md:grid-cols-3">
            <MetricSummaryCard
              title="Systolic"
              unit="mmHg"
              color="var(--systolic)"
              summary={summaries.systolic}
              note={
                summaries.systolic && summaries.systolic.stdDev >= 15
                  ? 'Elevated systolic variability (SD ≥ 15 mmHg).'
                  : undefined
              }
            />
            <MetricSummaryCard
              title="Diastolic"
              unit="mmHg"
              color="var(--diastolic)"
              summary={summaries.diastolic}
            />
            <MetricSummaryCard
              title="Pulse"
              unit="bpm"
              color="var(--pulse)"
              summary={summaries.pulse}
            />
          </div>

          {/* Time in target range + Hemodynamics & Morning vs. Evening */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Time in range & hemodynamics">
              <div className="mb-2 flex items-baseline justify-between gap-2">
                <span className="text-2xl font-bold tabular-nums">{tir.controlledPct}%</span>
                <span className="text-xs text-text-dim">below 140/90 mmHg (WHO/ISH)</span>
              </div>

              <div
                className="flex h-3 w-full overflow-hidden rounded-full bg-surface-inset"
                role="img"
                aria-label={`Time in range: ${tir.targetPct}% optimal or normal, ${tir.highNormalPct}% high-normal, ${tir.hypertensivePct}% hypertensive, ${tir.hypotensionPct}% low`}
              >
                {tir.hypotensionPct > 0 ? (
                  <div style={{ width: `${tir.hypotensionPct}%`, background: '#1565C0' }} />
                ) : null}
                {tir.targetPct > 0 ? (
                  <div style={{ width: `${tir.targetPct}%`, background: '#2E7D32' }} />
                ) : null}
                {tir.highNormalPct > 0 ? (
                  <div style={{ width: `${tir.highNormalPct}%`, background: '#F9A825' }} />
                ) : null}
                {tir.hypertensivePct > 0 ? (
                  <div style={{ width: `${tir.hypertensivePct}%`, background: '#C6370B' }} />
                ) : null}
              </div>

              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
                <div>
                  <dt className="text-xs text-text-faint">Optimal/Normal</dt>
                  <dd className="font-semibold tabular-nums">
                    {tir.targetPct}% ({tir.targetCount})
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-text-faint">High-normal</dt>
                  <dd className="font-semibold tabular-nums">
                    {tir.highNormalPct}% ({tir.highNormalCount})
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-text-faint">Hypertensive</dt>
                  <dd className="font-semibold tabular-nums">
                    {tir.hypertensivePct}% ({tir.hypertensiveCount})
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-text-faint">Low (&lt;90/60)</dt>
                  <dd className="font-semibold tabular-nums">
                    {tir.hypotensionPct}% ({tir.hypotensionCount})
                  </dd>
                </div>
              </dl>

              <div className="mt-4 grid grid-cols-2 gap-4 border-t border-border pt-3 text-sm">
                <div>
                  <div className="onyx-label text-text-faint">Pulse pressure (SBP − DBP)</div>
                  <div className="mt-0.5 font-bold tabular-nums">
                    {pp ? `${pp.mean} mmHg` : '-'}
                  </div>
                  <div className="text-xs text-text-dim">
                    {ppBand === 'wide'
                      ? 'Wide (> 60 · arterial stiffness)'
                      : ppBand === 'narrow'
                        ? 'Narrow (< 25)'
                        : 'Normal (25–60 mmHg)'}
                  </div>
                </div>
                <div>
                  <div className="onyx-label text-text-faint">Mean arterial pressure</div>
                  <div className="mt-0.5 font-bold tabular-nums">
                    {map ? `${map.mean} mmHg` : '-'}
                  </div>
                  <div className="text-xs text-text-dim">Normal perfusion: 70–100 mmHg</div>
                </div>
              </div>
            </Card>

            <Card title="Morning vs. evening BP">
              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-control border border-border bg-surface-inset p-3">
                  <div className="onyx-label text-text-faint">Morning (04:00–11:59)</div>
                  <div className="mt-1 text-xl font-bold tabular-nums">
                    {morningEvening.morning.systolic && morningEvening.morning.diastolic
                      ? `${Math.round(morningEvening.morning.systolic.mean)}/${Math.round(
                          morningEvening.morning.diastolic.mean,
                        )}`
                      : '-'}
                    <span className="ml-1 text-xs font-medium text-text-dim">mmHg</span>
                  </div>
                  <div className="mt-1 text-xs text-text-dim tabular-nums">
                    {morningEvening.morning.count} readings
                    {morningEvening.morning.pulse
                      ? ` · ${Math.round(morningEvening.morning.pulse.mean)} bpm`
                      : ''}
                  </div>
                </div>

                <div className="rounded-control border border-border bg-surface-inset p-3">
                  <div className="onyx-label text-text-faint">Evening (17:00–23:59)</div>
                  <div className="mt-1 text-xl font-bold tabular-nums">
                    {morningEvening.evening.systolic && morningEvening.evening.diastolic
                      ? `${Math.round(morningEvening.evening.systolic.mean)}/${Math.round(
                          morningEvening.evening.diastolic.mean,
                        )}`
                      : '-'}
                    <span className="ml-1 text-xs font-medium text-text-dim">mmHg</span>
                  </div>
                  <div className="mt-1 text-xs text-text-dim tabular-nums">
                    {morningEvening.evening.count} readings
                    {morningEvening.evening.pulse
                      ? ` · ${Math.round(morningEvening.evening.pulse.mean)} bpm`
                      : ''}
                  </div>
                </div>
              </div>

              <div className="mt-3 text-sm text-text-dim">
                {morningEvening.diffSystolic !== null ? (
                  <>
                    Morning–Evening systolic difference:{' '}
                    <strong className="text-text tabular-nums">
                      {morningEvening.diffSystolic > 0 ? '+' : ''}
                      {morningEvening.diffSystolic} mmHg
                    </strong>
                    {morningEvening.diffSystolic >= 10 ? (
                      <span className="ml-1.5 font-medium text-[#ef6c00]">
                        · Notable morning surge (≥ 10 mmHg)
                      </span>
                    ) : null}
                  </>
                ) : (
                  'Record both morning and evening readings to compare circadian pattern.'
                )}
              </div>
            </Card>
          </div>

          {/* Medication Adherence + Inter-Arm Systolic Difference */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Medication adherence">
              <div className="mb-2 flex items-baseline justify-between gap-2">
                <span className="text-2xl font-bold tabular-nums">{adherence.takenPct}%</span>
                <span className="text-xs text-text-dim tabular-nums">
                  {adherence.fullPct}% full · {adherence.halfPct}% half · {adherence.nonePct}% none
                </span>
              </div>

              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-surface-inset">
                {adherence.fullPct > 0 ? (
                  <div style={{ width: `${adherence.fullPct}%`, background: '#2E7D32' }} />
                ) : null}
                {adherence.halfPct > 0 ? (
                  <div style={{ width: `${adherence.halfPct}%`, background: '#F9A825' }} />
                ) : null}
                {adherence.nonePct > 0 ? (
                  <div style={{ width: `${adherence.nonePct}%`, background: '#C6370B' }} />
                ) : null}
              </div>

              <table className="table mt-3 text-sm">
                <thead>
                  <tr>
                    <th>Dose</th>
                    <th className="num">Readings</th>
                    <th className="num">Avg BP</th>
                    <th className="num">Avg Pulse</th>
                  </tr>
                </thead>
                <tbody>
                  {(['full', 'half', 'none'] as const).map((dose) => {
                    const g = adherence.byDose[dose];
                    return (
                      <tr key={dose}>
                        <td className="font-medium">{MEDICINE_DOSE_LABELS[dose]}</td>
                        <td className="num">{g.count}</td>
                        <td className="num font-semibold">
                          {g.systolic && g.diastolic
                            ? `${Math.round(g.systolic.mean)}/${Math.round(g.diastolic.mean)}`
                            : '-'}
                        </td>
                        <td className="num">{g.pulse ? `${Math.round(g.pulse.mean)} bpm` : '-'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Card>

            <Card title="Inter-arm systolic difference">
              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-control border border-border bg-surface-inset p-3">
                  <div className="onyx-label text-text-faint">Left arm</div>
                  <div className="mt-1 text-xl font-bold tabular-nums">
                    {interArm.left.systolic && interArm.left.diastolic
                      ? `${Math.round(interArm.left.systolic.mean)}/${Math.round(
                          interArm.left.diastolic.mean,
                        )}`
                      : '-'}
                    <span className="ml-1 text-xs font-medium text-text-dim">mmHg</span>
                  </div>
                  <div className="mt-1 text-xs text-text-dim tabular-nums">
                    {interArm.left.count} readings
                  </div>
                </div>

                <div className="rounded-control border border-border bg-surface-inset p-3">
                  <div className="onyx-label text-text-faint">Right arm</div>
                  <div className="mt-1 text-xl font-bold tabular-nums">
                    {interArm.right.systolic && interArm.right.diastolic
                      ? `${Math.round(interArm.right.systolic.mean)}/${Math.round(
                          interArm.right.diastolic.mean,
                        )}`
                      : '-'}
                    <span className="ml-1 text-xs font-medium text-text-dim">mmHg</span>
                  </div>
                  <div className="mt-1 text-xs text-text-dim tabular-nums">
                    {interArm.right.count} readings
                  </div>
                </div>
              </div>

              <div className="mt-3 text-sm text-text-dim">
                {interArm.absSystolicDiff !== null ? (
                  <>
                    Systolic difference:{' '}
                    <strong className="text-text tabular-nums">
                      {interArm.absSystolicDiff} mmHg
                    </strong>
                    {interArm.higherArm && interArm.higherArm !== 'equal'
                      ? ` (${interArm.higherArm} arm higher)`
                      : ' (equal)'}
                    {interArm.isSignificant ? (
                      <p className="mt-1.5 rounded-control border border-[#ef6c00]/40 bg-[#ef6c00]/10 px-2.5 py-1.5 text-xs font-medium text-text">
                        Persistent inter-arm systolic difference ≥ 10 mmHg. Mention to a physician
                        and measure consistently on the higher-reading arm.
                      </p>
                    ) : null}
                  </>
                ) : (
                  'Readings from both arms are needed to check inter-arm systolic difference.'
                )}
              </div>
            </Card>
          </div>

          {/* Symptom-BP Correlation */}
          {symptoms.length > 0 ? (
            <Card title="Symptoms & average blood pressure">
              <div className="overflow-x-auto">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Symptom</th>
                      <th className="num">Occurrences</th>
                      <th className="num">Avg BP</th>
                      <th className="num">Avg Pulse</th>
                      <th>Typical category</th>
                    </tr>
                  </thead>
                  <tbody>
                    {symptoms.map((row) => (
                      <tr key={row.symptom}>
                        <td className="font-medium">{SYMPTOM_LABELS[row.symptom]}</td>
                        <td className="num">{row.count}</td>
                        <td className="num font-semibold">
                          {formatBP(row.avgSystolic, row.avgDiastolic)} mmHg
                        </td>
                        <td className="num">{row.avgPulse} bpm</td>
                        <td>
                          <BpBadge
                            systolic={row.avgSystolic}
                            diastolic={row.avgDiastolic}
                            size="sm"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          ) : null}

          {/* Trend Charts */}
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
            <h2 className="onyx-h2 text-text">Trends</h2>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              <ChipGroup label="Average by" options={PERIODS} value={period} onChange={setPeriod} />
              <ChipGroup label="Compare" options={COMPARE_MODES} value={mode} onChange={setMode} />
            </div>
          </div>

          {mode === 'all' ? (
            <div className="grid gap-4">
              <Card
                title="Blood pressure trend"
                callout={
                  peakBp ? (
                    <>
                      Peak <strong>{formatBP(peakBp.systolic, peakBp.diastolic)} mmHg</strong> ·{' '}
                      {axisLabel(peakBp.date, period)}
                    </>
                  ) : undefined
                }
              >
                <TrendLineChart
                  data={chartData}
                  period={period}
                  unit="mmHg"
                  referenceLines={WHO_REF_LINES}
                  normalBand={{ y1: 90, y2: 140 }}
                  series={[
                    { key: 'systolic', name: 'Systolic', color: 'var(--systolic)' },
                    { key: 'diastolic', name: 'Diastolic', color: 'var(--diastolic)' },
                  ]}
                />
                <ChartLegend
                  items={[
                    { name: 'Systolic', color: 'var(--systolic)' },
                    { name: 'Diastolic', color: 'var(--diastolic)' },
                  ]}
                />
              </Card>

              <Card
                title="Pulse trend"
                callout={
                  peakPulse ? (
                    <>
                      Peak <strong>{peakPulse.pulse} bpm</strong> ·{' '}
                      {axisLabel(peakPulse.date, period)}
                    </>
                  ) : undefined
                }
              >
                <TrendLineChart
                  data={chartData}
                  period={period}
                  unit="bpm"
                  height={240}
                  referenceLines={PULSE_REF_LINES}
                  normalBand={{ y1: 60, y2: 100 }}
                  series={[{ key: 'pulse', name: 'Pulse', color: 'var(--pulse)' }]}
                />
                <ChartLegend items={[{ name: 'Pulse', color: 'var(--pulse)' }]} />
              </Card>
            </div>
          ) : mode === 'timeOfDay' ? (
            <ComparisonCharts
              subsetA={byTimeOfDay.morning}
              subsetB={byTimeOfDay.evening}
              labelA="Morning"
              labelB="Evening"
              period={period}
            />
          ) : (
            <ComparisonCharts
              subsetA={byMedicine.taken}
              subsetB={byMedicine.none}
              labelA="Medicine taken"
              labelB="No medicine"
              period={period}
            />
          )}
        </div>
      )}
    </>
  );
}
