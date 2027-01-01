'use client';

import {
  averagesByPeriod,
  classifyPulsePressure,
  computePulsePressure,
  computeSafetyAlerts,
  computeTimeInRange,
  computeWindowComparison,
  filterMeasurementsByDays,
  type SafetyAlert,
} from '@bp-tracker/analytics';
import {
  MEDICINE_DOSE_LABELS,
  SYMPTOM_LABELS,
  medicineWasTaken,
  type Measurement,
} from '@bp-tracker/schema';
import { format, formatDistanceToNow, parseISO } from 'date-fns';
import { AlertTriangle, ChevronDown, Clock, ShieldAlert } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { Suspense, useMemo, useState } from 'react';
import { BpBadge } from '@/components/bp-category';
import { BpYearHeatmap } from '@/components/bp-year-heatmap';
import { OverviewSkeleton } from '@/components/page-skeletons';
import { PulseBadge } from '@/components/pulse-category';
import { TrendLineChart, type ChartReferenceLine } from '@/components/trend-line-chart';
import { Card, ChartLegend, EmptyState, LABEL, PageHeader, StatTile } from '@/components/ui';
import { useData } from '@/lib/data-context';
import { isInPeriod, periodForDate, type ChartPeriod } from '@/lib/chart-period';
import { formatBP, formatDateTime } from '@/lib/format';

const WHO_REF_LINES: ChartReferenceLine[] = [
  { y: 140, label: '140 Sys (WHO)', color: '#c6370b' },
  { y: 90, label: '90 Dia (WHO)', color: '#ef6c00' },
];

const PULSE_REF_LINES: ChartReferenceLine[] = [
  { y: 100, label: '100 Fast', color: '#c6370b' },
  { y: 60, label: '60 Slow', color: '#1565c0' },
];

function DeltaBpPill({
  dSys,
  dDia,
  windowLabel,
  extra,
}: {
  dSys: number | null;
  dDia: number | null;
  windowLabel: string;
  extra?: string;
}) {
  if (dSys === null || dDia === null) {
    return (
      <span>
        Last {windowLabel}
        {extra ? ` · ${extra}` : ''}
      </span>
    );
  }
  const improved = dSys <= -2;
  const worsened = dSys >= 3;
  const arrow = dSys > 0 ? '↑' : dSys < 0 ? '↓' : '→';
  const s = Math.abs(Math.round(dSys));
  const d = Math.abs(Math.round(dDia));
  const pillClass = improved
    ? 'bg-[#2e7d32]/15 text-[#2e7d32] dark:text-[#6fd98a]'
    : worsened
      ? 'bg-[#c6370b]/15 text-[#c6370b] dark:text-[#ff8a5c]'
      : 'bg-surface-inset text-text-dim';
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <span
        className={`inline-flex items-center rounded-pill px-2 py-0.5 text-xs font-semibold ${pillClass}`}
      >
        {arrow} {s}/{d} vs prior {windowLabel}
      </span>
      {extra ? <span className="text-text-dim">· {extra}</span> : null}
    </span>
  );
}

function symptomList(m: Measurement): string {
  const real = m.symptoms.filter((s) => s !== 'none');
  return real.map((s) => SYMPTOM_LABELS[s]).join(', ');
}

function AlertBanner({ alerts }: { alerts: SafetyAlert[] }) {
  if (alerts.length === 0) return null;
  return (
    <section className="mb-4 grid gap-2.5 sm:grid-cols-2" aria-label="Caregiver safety alerts">
      {alerts.map((alert) => {
        const isCritical = alert.severity === 'critical';
        const isWarning = alert.severity === 'warning';
        const Icon = isCritical ? ShieldAlert : isWarning ? AlertTriangle : Clock;
        const toneClass = isCritical
          ? 'border-[#c6370b]/50 bg-[#c6370b]/10 text-text'
          : isWarning
            ? 'border-[#ef6c00]/50 bg-[#ef6c00]/10 text-text'
            : 'border-border-strong bg-surface text-text';
        const iconColor = isCritical ? '#ef4444' : isWarning ? '#f59e0b' : 'var(--accent-bright)';
        return (
          <div
            key={alert.kind}
            className={`flex items-start gap-3 rounded-control border p-3.5 ${toneClass}`}
            role="status"
          >
            <Icon size={18} className="mt-0.5 shrink-0" style={{ color: iconColor }} aria-hidden />
            <div className="min-w-0">
              <div className="text-sm font-semibold">{alert.title}</div>
              <div className="mt-0.5 text-xs text-text-dim">{alert.detail}</div>
            </div>
          </div>
        );
      })}
    </section>
  );
}

function PatientOverviewContent() {
  const { measurements, isLoaded } = useData();
  const searchParams = useSearchParams();
  const initialDate = searchParams.get('date');

  const [now] = useState(() => new Date());
  const currentYear = now.getFullYear();
  const availableYears = useMemo(() => {
    const set = new Set<number>([currentYear]);
    for (const m of measurements) {
      const y = parseISO(m.datetime).getFullYear();
      if (Number.isFinite(y)) set.add(y);
    }
    return [...set].sort((a, b) => b - a);
  }, [measurements, currentYear]);

  const [period, setPeriod] = useState<ChartPeriod>(() => periodForDate(initialDate, now));

  const alerts = useMemo(() => computeSafetyAlerts(measurements), [measurements]);
  const cmp7d = useMemo(() => computeWindowComparison(measurements, 7), [measurements]);
  const cmp30d = useMemo(() => computeWindowComparison(measurements, 30), [measurements]);
  const last30 = useMemo(() => filterMeasurementsByDays(measurements, 30), [measurements]);
  const pp30 = useMemo(() => computePulsePressure(last30), [last30]);
  const tir30 = useMemo(() => computeTimeInRange(last30), [last30]);

  const periodDaily = useMemo(
    () =>
      averagesByPeriod(
        measurements.filter((m) => isInPeriod(m.datetime, period, now)),
        'day',
      ),
    [measurements, period, now],
  );

  const peakBp = useMemo(() => {
    if (periodDaily.length === 0) return null;
    return periodDaily.reduce((best, cur) => (cur.systolic > best.systolic ? cur : best));
  }, [periodDaily]);

  const peakPulse = useMemo(() => {
    if (periodDaily.length === 0) return null;
    return periodDaily.reduce((best, cur) => (cur.pulse > best.pulse ? cur : best));
  }, [periodDaily]);

  const latest = measurements[0];
  const latestSymptoms = latest ? symptomList(latest) : '';

  if (!isLoaded) return <OverviewSkeleton />;

  if (measurements.length === 0) {
    return (
      <>
        <PageHeader title="Overview" />
        <EmptyState
          title="No data yet"
          message="Readings appear here after the patient's phone syncs."
        />
      </>
    );
  }

  const ppBand = pp30 ? classifyPulsePressure(pp30.mean) : null;
  const ppSub =
    ppBand === 'wide'
      ? 'Wide (> 60 mmHg · arterial stiffness)'
      : ppBand === 'narrow'
        ? 'Narrow (< 25 mmHg)'
        : pp30
          ? 'Normal range (25–60 mmHg)'
          : 'No readings in 30d';

  return (
    <>
      <PageHeader title="Overview" />

      <AlertBanner alerts={alerts} />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="score-card lg:col-span-1" data-headline="true">
          <div className="flex items-center justify-between gap-2">
            <span className={LABEL}>Latest reading</span>
            {latest ? (
              <span className="text-xs text-text-dim">
                {formatDistanceToNow(parseISO(latest.datetime), { addSuffix: true })}
              </span>
            ) : null}
          </div>
          {latest ? (
            <>
              <div className="score-value tabular">
                {formatBP(latest.systolic, latest.diastolic)}
                <span className="score-unit">mmHg</span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <BpBadge systolic={latest.systolic} diastolic={latest.diastolic} />
                <PulseBadge pulse={latest.pulse} />
              </div>
              <div className="mt-3 text-sm text-text-dim tabular-nums">
                Pulse {latest.pulse} bpm · {formatDateTime(latest.datetime)}
              </div>
              <div className="mt-1.5 text-xs text-text-dim">
                Medicine:{' '}
                {medicineWasTaken(latest.medicineDose)
                  ? `${MEDICINE_DOSE_LABELS[latest.medicineDose]}${
                      latest.medicineName.trim() ? ` (${latest.medicineName.trim()})` : ''
                    }`
                  : 'None'}
              </div>
              {latestSymptoms ? (
                <div className="mt-2 rounded-control border border-[#ef6c00]/40 bg-[#ef6c00]/10 px-2.5 py-1.5 text-xs font-medium text-text">
                  Symptoms: {latestSymptoms}
                </div>
              ) : null}
            </>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-4 lg:col-span-2">
          <StatTile
            label="7-day avg BP"
            value={
              cmp7d.systolic && cmp7d.diastolic
                ? `${Math.round(cmp7d.systolic.mean)}/${Math.round(cmp7d.diastolic.mean)}`
                : '-'
            }
            unit="mmHg"
            accent="var(--systolic)"
            sub={
              cmp7d.count > 0 ? (
                <DeltaBpPill
                  dSys={cmp7d.deltaSystolic}
                  dDia={cmp7d.deltaDiastolic}
                  windowLabel="7d"
                />
              ) : (
                'No readings in 7d'
              )
            }
          />
          <StatTile
            label="30-day avg BP"
            value={
              cmp30d.systolic && cmp30d.diastolic
                ? `${Math.round(cmp30d.systolic.mean)}/${Math.round(cmp30d.diastolic.mean)}`
                : '-'
            }
            unit="mmHg"
            accent="var(--diastolic)"
            sub={
              cmp30d.count > 0 ? (
                <DeltaBpPill
                  dSys={cmp30d.deltaSystolic}
                  dDia={cmp30d.deltaDiastolic}
                  windowLabel="30d"
                  extra={cmp30d.pulse ? `${Math.round(cmp30d.pulse.mean)} bpm` : undefined}
                />
              ) : (
                'No readings in 30d'
              )
            }
          />
          <StatTile
            label="Pulse pressure (30d)"
            value={pp30 ? Math.round(pp30.mean) : '-'}
            unit="mmHg"
            sub={ppSub}
          />
          <StatTile
            label="Below 140/90 (30d)"
            value={tir30.total > 0 ? `${tir30.controlledPct}%` : '-'}
            sub={
              tir30.total > 0
                ? `${tir30.hypertensivePct}% hypertensive · ${tir30.hypotensionPct}% low`
                : 'No readings in 30d'
            }
          />
        </div>
      </div>

      <div className="mt-6 mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="onyx-h2 text-text">Trends</h2>
        <div className="relative inline-flex items-center">
          <label htmlFor="overview-chart-period" className="sr-only">
            Select period
          </label>
          <select
            id="overview-chart-period"
            value={period}
            onChange={(e) =>
              setPeriod(e.target.value === 'recent' ? 'recent' : Number(e.target.value))
            }
            className="appearance-none rounded-pill border border-border-strong bg-surface-inset py-1.5 pl-3.5 pr-8 text-sm font-semibold text-text tabular-nums hover:border-accent"
          >
            <option value="recent">Last 12 months</option>
            {availableYears.map((y) => (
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
      </div>

      <Card
        title="Blood pressure"
        callout={
          peakBp ? (
            <>
              Peak <strong>{formatBP(peakBp.systolic, peakBp.diastolic)} mmHg</strong> ·{' '}
              {format(peakBp.date, 'd MMM')}
            </>
          ) : undefined
        }
      >
        <TrendLineChart
          data={periodDaily}
          period="day"
          unit="mmHg"
          height={280}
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
        className="mt-4"
        title="Pulse"
        callout={
          peakPulse ? (
            <>
              Peak <strong>{peakPulse.pulse} bpm</strong> · {format(peakPulse.date, 'd MMM')}
            </>
          ) : undefined
        }
      >
        <TrendLineChart
          data={periodDaily}
          period="day"
          unit="bpm"
          height={240}
          referenceLines={PULSE_REF_LINES}
          normalBand={{ y1: 60, y2: 100 }}
          series={[{ key: 'pulse', name: 'Pulse', color: 'var(--pulse)' }]}
        />
        <ChartLegend items={[{ name: 'Pulse', color: 'var(--pulse)' }]} />
      </Card>

      <BpYearHeatmap measurements={measurements} initialDate={initialDate} period={period} />
    </>
  );
}

export default function PatientOverviewPage() {
  return (
    <Suspense fallback={<OverviewSkeleton />}>
      <PatientOverviewContent />
    </Suspense>
  );
}
