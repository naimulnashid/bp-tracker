'use client';

import {
  averagesByPeriod,
  categoryDistribution,
  classifyPulsePressure,
  computeMedicationAdherence,
  computeMorningEvening,
  computePulsePressure,
  computeTimeInRange,
  computeWindowComparison,
  filterMeasurementsByDays,
  isEveningReading,
  isMorningReading,
  pulseCategoryDistribution,
  type Period,
} from '@bp-tracker/analytics';
import { MEDICINE_DOSE_LABELS, medicineWasTaken } from '@bp-tracker/schema';
import { format } from 'date-fns';
import {
  Accessibility,
  Bell,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Database,
  Download,
  HeartPulse,
  LineChart,
  LogIn,
  Plus,
  ShieldCheck,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { BpCategoryDisclaimer, BpCategoryLegend } from '@/components/bp-category';
import { BpYearHeatmap } from '@/components/bp-year-heatmap';
import { ThemeToggle } from '@/components/onyx/ThemeToggle';
import { PulseCategoryDisclaimer, PulseCategoryLegend } from '@/components/pulse-category';
import {
  axisLabel,
  LineChartBase,
  TrendLineChart,
  type ChartReferenceLine,
  type ChartRow,
} from '@/components/trend-line-chart';
import { TourFilm } from '@/components/tour-film';
import { Card, ChartLegend, ChipGroup, LABEL, StatTile } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';
import { compareSeries } from '@/lib/compare';
import { buildDemoMeasurements, DEMO_REFERENCE_DATE } from '@/lib/demo-data';
import { formatBP, formatDateTime } from '@/lib/format';
import { usePrefersDark } from '@/lib/use-prefers-dark';

const APP_VERSION = '3.0.2';
const GITHUB_REPO_URL = 'https://github.com/naimulnashid/bp-tracker';
const GITHUB_RELEASES_URL = `${GITHUB_REPO_URL}/releases/latest`;

function GitHubIcon({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d="M12 0.297C5.37 0.297 0 5.67 0 12.297c0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297 24 5.67 18.627.297 12 .297z" />
    </svg>
  );
}

const PERIODS: { value: Period; label: string }[] = [
  { value: 'day', label: 'Daily (30d)' },
  { value: 'week', label: 'Weekly (16w)' },
  { value: 'month', label: 'Monthly (12m)' },
];

const LIMIT: Record<Period, number> = { day: 30, week: 16, month: 12 };

type CompareMode = 'all' | 'timeOfDay' | 'medicine';

const MODES: { value: CompareMode; label: string }[] = [
  { value: 'all', label: 'Overall' },
  { value: 'timeOfDay', label: 'Morning vs. Evening' },
  { value: 'medicine', label: 'By medication' },
];

const ANDROID_SCREENSHOTS = [
  {
    darkSrc: '/screenshots/android-home.png',
    lightSrc: '/screenshots/android-home-light.png',
    title: 'Home',
    caption: 'Latest reading, WHO/ISH pill, and quick Add Reading button.',
  },
  {
    darkSrc: '/screenshots/android-add.png',
    lightSrc: '/screenshots/android-add-light.png',
    title: 'Add reading',
    caption: '60dp inputs for systolic, diastolic, pulse, arm, and medication.',
  },
  {
    darkSrc: '/screenshots/android-history.png',
    lightSrc: '/screenshots/android-history-light.png',
    title: 'History',
    caption: 'Searchable readings with dose, medicine name, notes, and quick actions.',
  },
  {
    darkSrc: '/screenshots/android-settings.png',
    lightSrc: '/screenshots/android-settings-light.png',
    title: 'Settings',
    caption:
      'Dark/Light theme, Normal/Large text size, haptics, and cloud sync with your own Supabase project.',
  },
] as const;

const WHO_REF_LINES: ChartReferenceLine[] = [
  { y: 140, label: '140 Sys (WHO)', color: '#c6370b' },
  { y: 90, label: '90 Dia (WHO)', color: '#ef6c00' },
];

const PULSE_REF_LINES: ChartReferenceLine[] = [
  { y: 100, label: '100 Fast', color: '#c6370b' },
  { y: 60, label: '60 Slow', color: '#1565c0' },
];

const ANDROID_HIGHLIGHTS = [
  {
    title: '100% offline-first Room storage',
    body: 'Log readings, browse history, search, inspect calendar & trends, and export backups with zero internet required.',
    Icon: WifiOff,
  },
  {
    title: 'Elderly-first 60dp interface',
    body: 'Large touch targets, Normal/Large text scaling respecting OS font size, worded dates, and WCAG AA high-contrast category badges.',
    Icon: Accessibility,
  },
  {
    title: 'Rich clinical context per reading',
    body: 'Record systolic, diastolic, pulse, arm used, full/half/none medication dose + medicine name, symptoms, and notes in seconds.',
    Icon: Smartphone,
  },
  {
    title: 'Daily reminders & optional sync',
    body: 'Optional daily measurement reminder with boot rescheduling, and automatic cloud sync when you build the app with your own Supabase project.',
    Icon: Bell,
  },
];

const FEATURES = [
  {
    title: 'Offline-first Android (Kotlin + Compose)',
    body: 'Native Jetpack Compose app backed by Room, Android Keystore-encrypted sessions, keyset-paginated WorkManager sync, and soft-delete undo.',
    Icon: ShieldCheck,
  },
  {
    title: 'Clinical caregiver dashboard',
    body: 'Caregiver safety alerts, 7d/30d rolling averages, Morning vs. Evening BP, Pulse Pressure & MAP, medication adherence, symptom–BP correlation, and inter-arm systolic Δ.',
    Icon: LineChart,
  },
  {
    title: '12×31 BP severity year heatmap',
    body: 'Full-year daily grid colored by each day’s most critical reading, with interactive category spotlighting and inline day-detail inspection.',
    Icon: HeartPulse,
  },
  {
    title: 'Dedicated bp_tracker schema & RLS',
    body: 'Isolated PostgreSQL schema with vital CHECK bounds, server-side timestamps, verified-email JWT enforcement, and zero runtime service-role keys.',
    Icon: Database,
  },
  {
    title: 'Formula-safe backups & PDF reports',
    body: 'Export and restore full JSON backups or RFC 4180 CSV spreadsheets with formula-injection protection, plus print-ready 7d/30d/90d doctor reports.',
    Icon: Download,
  },
  {
    title: 'Cross-platform parity contract',
    body: 'Shared JSON test vectors verify identical WHO/ISH blood pressure classification, pulse bands, and descriptive statistics in Kotlin and TypeScript.',
    Icon: CheckCircle2,
  },
];

const FAQS = [
  {
    q: 'Does the Android app work without internet?',
    a: 'Yes. Logging, browsing, search, calendar, trends, and JSON/CSV exports all run completely offline against the local Room database. The APK on GitHub has no internet permission at all. Cloud sync and the caregiver dashboard need your own Supabase project.',
  },
  {
    q: 'How do I install the Android app?',
    a: 'Download the signed offline APK from the GitHub Releases page (Android 8.0 / API 26 or newer). For cloud sync and family sharing, build it from apps/android with your own Supabase project.',
  },
  {
    q: 'Can I sign in without Google?',
    a: 'Yes. Both the Android app and Caregiver Dashboard support regular Email + Password accounts (with password reset) alongside Continue with Google.',
  },
  {
    q: 'How do family caregivers get access?',
    a: 'The patient invites a caregiver by email inside Android Settings. When the caregiver signs in here with that verified email and accepts the invitation, Row-Level Security grants read-only access.',
  },
  {
    q: 'How do I share readings with a doctor?',
    a: 'Open the Reports tab in the Caregiver Dashboard to generate a print-ready PDF summary (7d, 30d, 90d, Year, or All) including averages, variability (Std Dev), Morning vs. Evening BP, medication adherence, symptoms, and notes. Both Android and Web also export formula-safe CSV and JSON backups.',
  },
  {
    q: 'Can I install the caregiver dashboard as an app?',
    a: 'Yes. The Caregiver Dashboard is a Progressive Web App (PWA) — use "Add to Home Screen" or "Install App" in your browser and it will open directly to the dashboard in standalone mode.',
  },
  {
    q: 'Is my health data private and secure?',
    a: 'Yes. Android stores readings locally in Room with Keystore-encrypted auth tokens, and cloud sync uses an isolated Supabase bp_tracker schema protected by strict Row-Level Security. There are no ads, trackers, or third-party data brokers.',
  },
  {
    q: 'Does BP Tracker diagnose high blood pressure?',
    a: 'No. Readings are tagged with general WHO / ISH reference categories (140/90 mmHg) and standard resting pulse bands (60–100 bpm) purely for context. BP Tracker never diagnoses, treats, or gives medical advice.',
  },
];

export function PublicShowcase() {
  const { session } = useAuth();
  const dark = usePrefersDark();
  const [period, setPeriod] = useState<Period>('day');
  const [mode, setMode] = useState<CompareMode>('all');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  useEffect(() => {
    if (lightboxIdx === null) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setLightboxIdx(null);
      else if (e.key === 'ArrowRight') {
        setLightboxIdx((i) => (i === null ? null : (i + 1) % ANDROID_SCREENSHOTS.length));
      } else if (e.key === 'ArrowLeft') {
        setLightboxIdx((i) =>
          i === null ? null : (i - 1 + ANDROID_SCREENSHOTS.length) % ANDROID_SCREENSHOTS.length,
        );
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [lightboxIdx]);

  const measurements = useMemo(() => buildDemoMeasurements(), []);
  const cmp30d = useMemo(
    () => computeWindowComparison(measurements, 30, DEMO_REFERENCE_DATE),
    [measurements],
  );
  const last30 = useMemo(
    () => filterMeasurementsByDays(measurements, 30, DEMO_REFERENCE_DATE),
    [measurements],
  );
  const pp30 = useMemo(() => computePulsePressure(last30), [last30]);
  const tir30 = useMemo(() => computeTimeInRange(last30), [last30]);
  const morningEvening = useMemo(() => computeMorningEvening(last30), [last30]);
  const adherence = useMemo(() => computeMedicationAdherence(last30), [last30]);
  const bpDist = useMemo(() => categoryDistribution(measurements), [measurements]);
  const pulseDist = useMemo(() => pulseCategoryDistribution(measurements), [measurements]);

  const trendData = useMemo(
    () => averagesByPeriod(measurements, period).slice(-LIMIT[period]),
    [measurements, period],
  );

  const peakBp = useMemo(() => {
    if (trendData.length === 0) return null;
    return trendData.reduce((best, cur) => (cur.systolic > best.systolic ? cur : best));
  }, [trendData]);

  const peakPulse = useMemo(() => {
    if (trendData.length === 0) return null;
    return trendData.reduce((best, cur) => (cur.pulse > best.pulse ? cur : best));
  }, [trendData]);

  const compareData = useMemo(() => {
    if (mode === 'all') return null;
    const isTime = mode === 'timeOfDay';
    const subsetA = measurements.filter((m) =>
      isTime ? isMorningReading(m) : medicineWasTaken(m.medicineDose),
    );
    const subsetB = measurements.filter((m) =>
      isTime ? isEveningReading(m) : !medicineWasTaken(m.medicineDose),
    );
    const rows: ChartRow[] = compareSeries(subsetA, subsetB, period, 'systolic', LIMIT[period]).map(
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
    return {
      title: isTime ? 'Systolic: Morning vs. Evening' : 'Systolic by medication',
      labelA: isTime ? 'Morning' : 'Medicine taken',
      labelB: isTime ? 'Evening' : 'No medicine',
      countA: subsetA.length,
      countB: subsetB.length,
      rows,
    };
  }, [measurements, mode, period]);

  const latest = measurements[0]!;
  const year = new Date().getFullYear();
  const ppBand = pp30 ? classifyPulsePressure(pp30.mean) : null;

  return (
    <div className="min-h-screen bg-canvas text-text">
      {/* Exact same outer/inner width & padding as dashboard TopNav */}
      <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-(--content-max) flex-wrap items-center justify-between gap-x-4 gap-y-2 px-(--gutter-page) py-2.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <Link href="/" className="flex items-center gap-2 text-text hover:opacity-90">
              <span className="text-accent">
                <HeartPulse size={22} aria-hidden />
              </span>
              <span className="text-base font-semibold tracking-[-0.02em]">BP Tracker</span>
            </Link>

            <span className="hidden h-5 w-px bg-border sm:inline-block" aria-hidden />

            <nav className="flex items-center gap-1 overflow-x-auto" aria-label="Showcase sections">
              <a
                href="#tour"
                className="whitespace-nowrap rounded-control px-3 py-1.5 text-sm font-medium text-text-dim transition-colors hover:bg-surface-hover hover:text-text"
              >
                Tour
              </a>
              <a
                href="#live-charts"
                className="whitespace-nowrap rounded-control px-3 py-1.5 text-sm font-medium text-text-dim transition-colors hover:bg-surface-hover hover:text-text"
              >
                Live views
              </a>
              <a
                href="#android-app"
                className="whitespace-nowrap rounded-control px-3 py-1.5 text-sm font-medium text-text-dim transition-colors hover:bg-surface-hover hover:text-text"
              >
                Android app
              </a>
              <a
                href="#features"
                className="whitespace-nowrap rounded-control px-3 py-1.5 text-sm font-medium text-text-dim transition-colors hover:bg-surface-hover hover:text-text"
              >
                Features
              </a>
              <a
                href="#install"
                className="whitespace-nowrap rounded-control px-3 py-1.5 text-sm font-medium text-text-dim transition-colors hover:bg-surface-hover hover:text-text"
              >
                Setup
              </a>
              <a
                href="#faq"
                className="whitespace-nowrap rounded-control px-3 py-1.5 text-sm font-medium text-text-dim transition-colors hover:bg-surface-hover hover:text-text"
              >
                FAQ
              </a>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <a href={GITHUB_REPO_URL} target="_blank" rel="noreferrer" className="btn">
              <GitHubIcon size={15} /> GitHub
            </a>
            <ThemeToggle />
            <Link href={session ? '/dashboard' : '/login'} className="btn btn--primary">
              <LogIn size={16} aria-hidden /> {session ? 'Open dashboard' : 'Sign in'}
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-(--content-max) px-(--gutter-page)">
        {/* Hero with subtle ambient Deep Teal glow */}
        <section className="relative py-16">
          <div
            className="hero-glow pointer-events-none absolute -inset-x-8 -top-6 bottom-0 -z-10 rounded-card"
            aria-hidden
          />

          <h1 className="text-[clamp(2.6rem,4.5vw,4.1rem)] font-bold leading-[1.06] tracking-[-0.04em] text-text">
            Blood pressure tracking,
            <br />
            built for <span className="text-accent-bright">elderly clarity</span> and family
            caregivers.
          </h1>
          <p className="mt-5 max-w-[66ch] text-lg text-text-dim">
            Offline-first native Kotlin Android app with 60dp touch targets and local Room storage,
            paired with a clinical caregiver dashboard backed by Supabase Row-Level Security.
          </p>

          <div className="mt-7 flex flex-wrap gap-3">
            <Link href={session ? '/dashboard' : '/login'} className="btn btn--primary">
              <LogIn size={16} aria-hidden /> {session ? 'Open dashboard' : 'Sign in to dashboard'}
            </Link>
            <a href={GITHUB_RELEASES_URL} target="_blank" rel="noreferrer" className="btn">
              <Download size={16} aria-hidden /> Download Android APK (v{APP_VERSION})
            </a>
            <a href={GITHUB_REPO_URL} target="_blank" rel="noreferrer" className="btn">
              <GitHubIcon size={16} /> View on GitHub
            </a>
          </div>

          <div
            className="mt-10 grid grid-cols-2 gap-4 lg:grid-cols-4"
            aria-label="Sample summary figures from invented data"
          >
            <StatTile
              label="Latest reading (sample)"
              value={formatBP(latest.systolic, latest.diastolic)}
              unit="mmHg"
              sub={`Pulse ${latest.pulse} bpm · ${formatDateTime(latest.datetime)}`}
              headline
            />
            <StatTile
              label="30-day avg BP"
              value={
                cmp30d.systolic && cmp30d.diastolic
                  ? `${Math.round(cmp30d.systolic.mean)}/${Math.round(cmp30d.diastolic.mean)}`
                  : '-'
              }
              unit="mmHg"
              sub={
                cmp30d.pulse
                  ? `Avg pulse ${Math.round(cmp30d.pulse.mean)} bpm`
                  : `${cmp30d.count} sample readings`
              }
              accent="var(--systolic)"
            />
            <StatTile
              label="Pulse pressure (30d)"
              value={pp30 ? Math.round(pp30.mean) : '-'}
              unit="mmHg"
              sub={
                ppBand === 'wide'
                  ? 'Wide (> 60 mmHg)'
                  : ppBand === 'narrow'
                    ? 'Narrow (< 25 mmHg)'
                    : 'Normal (25–60 mmHg)'
              }
              accent="var(--diastolic)"
            />
            <StatTile
              label="Below 140/90 (30d)"
              value={`${tir30.controlledPct}%`}
              sub={`${tir30.hypertensivePct}% hypertensive · ${tir30.hypotensionPct}% low`}
            />
          </div>
        </section>

        <section id="tour" className="border-t border-border py-16">
          <div className="mb-7">
            <h2 className="onyx-h1 text-text">See it in under two minutes</h2>
            <p className="mt-2 text-base text-text-dim">
              Every name and reading shown is invented. Sync and sharing need your own Supabase
              project; the APK on GitHub works offline only.
            </p>
          </div>
          <TourFilm />
        </section>

        {/* Live interactive caregiver dashboard views */}
        <section id="live-charts" className="border-t border-border py-16">
          <div className="mb-7">
            <div className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-accent-bright">
              Live dashboard
            </div>
            <h2 className="onyx-h1 text-text">Live caregiver dashboard views</h2>
            <p className="mt-2 text-base text-text-dim">
              Rendered live from a full year of sample data. Compare Morning vs. Evening or
              medication adherence, inspect WHO/ISH 140/90 and 60/100 bpm reference lines, or click
              any day in the 12×31 severity heatmap.
            </p>
          </div>

          <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
            <ChipGroup label="Average by" options={PERIODS} value={period} onChange={setPeriod} />
            <ChipGroup label="Compare" options={MODES} value={mode} onChange={setMode} />
          </div>

          <div className="grid gap-4">
            {compareData ? (
              <Card
                title={compareData.title}
                callout={
                  <>
                    {compareData.labelA} ({compareData.countA}) vs {compareData.labelB} (
                    {compareData.countB})
                  </>
                }
              >
                <LineChartBase
                  rows={compareData.rows}
                  unit="mmHg"
                  referenceLines={[{ y: 140, label: '140 (WHO)', color: '#c6370b' }]}
                  series={[
                    { key: 'a', name: compareData.labelA, color: 'var(--systolic)' },
                    { key: 'b', name: compareData.labelB, color: 'var(--pulse)' },
                  ]}
                />
                <ChartLegend
                  items={[
                    { name: compareData.labelA, color: 'var(--systolic)' },
                    { name: compareData.labelB, color: 'var(--pulse)' },
                  ]}
                />
              </Card>
            ) : (
              <Card
                title="Blood pressure"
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
                  data={trendData}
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
            )}

            <Card
              title="Pulse"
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
                data={trendData}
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

          <BpYearHeatmap measurements={measurements} period={2026} />

          {/* Live Analysis Snapshot Preview */}
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <Card title="Morning vs. evening BP (30d)">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-control border border-border bg-surface-inset p-3">
                  <div className="onyx-label text-text-faint">Morning</div>
                  <div className="mt-1 text-xl font-bold tabular-nums">
                    {morningEvening.morning.systolic && morningEvening.morning.diastolic
                      ? `${Math.round(morningEvening.morning.systolic.mean)}/${Math.round(
                          morningEvening.morning.diastolic.mean,
                        )}`
                      : '-'}
                    <span className="ml-1 text-xs font-medium text-text-dim">mmHg</span>
                  </div>
                  <div className="mt-0.5 text-xs text-text-dim tabular-nums">
                    {morningEvening.morning.count} readings
                  </div>
                </div>
                <div className="rounded-control border border-border bg-surface-inset p-3">
                  <div className="onyx-label text-text-faint">Evening</div>
                  <div className="mt-1 text-xl font-bold tabular-nums">
                    {morningEvening.evening.systolic && morningEvening.evening.diastolic
                      ? `${Math.round(morningEvening.evening.systolic.mean)}/${Math.round(
                          morningEvening.evening.diastolic.mean,
                        )}`
                      : '-'}
                    <span className="ml-1 text-xs font-medium text-text-dim">mmHg</span>
                  </div>
                  <div className="mt-0.5 text-xs text-text-dim tabular-nums">
                    {morningEvening.evening.count} readings
                  </div>
                </div>
              </div>
              <p className="mt-3 text-xs text-text-dim">
                Detects morning hypertension surges so doctors can tune medication timing.
              </p>
            </Card>

            <Card title="Medication adherence (30d)">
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
              <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                {(['full', 'half', 'none'] as const).map((dose) => {
                  const g = adherence.byDose[dose];
                  return (
                    <div
                      key={dose}
                      className="rounded-control border border-border bg-surface-inset p-2"
                    >
                      <div className="text-text-faint">{MEDICINE_DOSE_LABELS[dose]}</div>
                      <div className="mt-0.5 font-semibold tabular-nums">
                        {g.systolic && g.diastolic
                          ? `${Math.round(g.systolic.mean)}/${Math.round(g.diastolic.mean)}`
                          : '-'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>

          <Card
            className="mt-4"
            title="WHO / ISH reference categories"
            callout={<>{measurements.length} sample readings</>}
          >
            <BpCategoryLegend counts={bpDist} />
            <div className="mt-5">
              <div className={`${LABEL} mb-2.5`}>Pulse categories</div>
              <PulseCategoryLegend counts={pulseDist} />
            </div>
            <BpCategoryDisclaimer />
            <PulseCategoryDisclaimer />
          </Card>
        </section>

        {/* Dedicated Android App Section with interactive phone screen showcase */}
        <section id="android-app" className="border-t border-border py-16">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-accent-bright">
                Android app
              </div>
              <h2 className="onyx-h1 text-text">Native Android app (v{APP_VERSION})</h2>
              <p className="mt-2 max-w-[66ch] text-base text-text-dim">
                Built with Kotlin, Jetpack Compose, and Material 3 specifically for elderly users
                logging daily readings at home — fast, readable, and completely functional offline.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href={GITHUB_RELEASES_URL}
                target="_blank"
                rel="noreferrer"
                className="btn btn--primary"
              >
                <Download size={16} aria-hidden /> Download offline APK
              </a>
              <a href={GITHUB_REPO_URL} target="_blank" rel="noreferrer" className="btn">
                <GitHubIcon size={15} /> Source code
              </a>
            </div>
          </div>

          {/* Real Android Emulator Screenshots (switches cleanly with site Light/Dark appearance) */}
          <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
            {ANDROID_SCREENSHOTS.map((shot, idx) => {
              const src = dark ? shot.darkSrc : shot.lightSrc;
              return (
                <figure key={shot.title} className="group flex flex-col items-center">
                  <button
                    type="button"
                    onClick={() => setLightboxIdx(idx)}
                    aria-label={`Inspect ${shot.title} screenshot full size`}
                    className="w-full cursor-zoom-in overflow-hidden rounded-[26px] border-2 border-border-strong bg-surface ring-1 ring-white/10 shadow-(--shadow-pop) transition-transform duration-200 hover:-translate-y-1.5 hover:border-accent focus-visible:outline-2 focus-visible:outline-focus-ring"
                  >
                    <Image
                      src={src}
                      alt={`BP Tracker Android app — ${shot.title} screen (${dark ? 'dark' : 'light'} mode)`}
                      width={1080}
                      height={2424}
                      className="block h-auto w-full"
                      sizes="(max-width: 1024px) 46vw, 23vw"
                    />
                  </button>
                  <figcaption className="mt-3 text-center">
                    <div className="text-sm font-semibold text-text">{shot.title}</div>
                    <p className="mt-0.5 text-xs text-text-dim">{shot.caption}</p>
                  </figcaption>
                </figure>
              );
            })}
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {ANDROID_HIGHLIGHTS.map(({ title, body, Icon }) => (
              <article key={title} className="score-card">
                <div className="mb-3 inline-grid h-9 w-9 place-items-center rounded-control bg-accent-dim text-accent-bright">
                  <Icon size={18} aria-hidden />
                </div>
                <h3 className="text-base font-semibold text-text">{title}</h3>
                <p className="mt-1.5 text-sm text-text-dim">{body}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Features */}
        <section id="features" className="border-t border-border py-16">
          <div className="mb-7">
            <div className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-accent-bright">
              Capabilities
            </div>
            <h2 className="onyx-h1 text-text">Built to stay reliable</h2>
            <p className="mt-2 text-base text-text-dim">
              Every layer is designed for daily family use without subscriptions or lock-in.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ title, body, Icon }) => (
              <article key={title} className="score-card">
                <div className="mb-3 inline-grid h-10 w-10 place-items-center rounded-control bg-accent-dim text-accent-bright">
                  <Icon size={20} aria-hidden />
                </div>
                <h3 className="onyx-h2 text-text">{title}</h3>
                <p className="mt-2 text-sm text-text-dim">{body}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Setup */}
        <section id="install" className="border-t border-border py-16">
          <div className="mb-7">
            <div className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-accent-bright">
              Self-hosting
            </div>
            <h2 className="onyx-h1 text-text">Build &amp; setup</h2>
            <p className="mt-2 text-base text-text-dim">
              Self-host the unified dashboard or build a signed Android release APK.
            </p>
          </div>

          <div className="grid items-stretch gap-4 lg:grid-cols-[1.35fr_1fr]">
            <div className="score-card flex flex-col justify-between">
              <ol className="grid gap-5">
                <li className="grid grid-cols-[32px_1fr] items-start gap-3.5">
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-accent-dim text-sm font-bold text-accent-bright tabular-nums">
                    1
                  </span>
                  <div>
                    <strong className="text-text">Apply the Supabase migrations</strong>
                    <p className="mt-1 text-sm text-text-dim">
                      Run every file in <code>supabase/migrations/</code> in name order and expose{' '}
                      <code>bp_tracker</code> in Supabase Data API settings.
                    </p>
                  </div>
                </li>
                <li className="grid grid-cols-[32px_1fr] items-start gap-3.5">
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-accent-dim text-sm font-bold text-accent-bright tabular-nums">
                    2
                  </span>
                  <div>
                    <strong className="text-text">Run the web app</strong>
                    <pre className="mt-2 overflow-x-auto rounded-control border border-border bg-surface-inset p-3 font-mono text-xs text-text">
                      <code>{`npm install\nnpm run build -w dashboard\nnpm run start -w dashboard`}</code>
                    </pre>
                  </div>
                </li>
                <li className="grid grid-cols-[32px_1fr] items-start gap-3.5">
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-accent-dim text-sm font-bold text-accent-bright tabular-nums">
                    3
                  </span>
                  <div>
                    <strong className="text-text">Build the signed Android APK</strong>
                    <pre className="mt-2 overflow-x-auto rounded-control border border-border bg-surface-inset p-3 font-mono text-xs text-text">
                      <code>{`cd apps/android\n./gradlew testDebugUnitTest assembleRelease`}</code>
                    </pre>
                  </div>
                </li>
              </ol>
            </div>

            <aside className="score-card flex flex-col justify-between gap-6">
              <div>
                <h3 className="onyx-h2 text-text">You need</h3>
                <ul className="mt-4 grid gap-3.5 text-sm text-text-dim">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2
                      size={17}
                      aria-hidden
                      className="mt-0.5 shrink-0 text-accent-bright"
                    />
                    <span>
                      <strong className="text-text">Android device:</strong> Android 8.0 (API 26) or
                      newer. The APK on GitHub works offline only.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2
                      size={17}
                      aria-hidden
                      className="mt-0.5 shrink-0 text-accent-bright"
                    />
                    <span>
                      <strong className="text-text">Android builds:</strong> Android Studio JDK
                      (JBR) and Android SDK 37.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2
                      size={17}
                      aria-hidden
                      className="mt-0.5 shrink-0 text-accent-bright"
                    />
                    <span>
                      <strong className="text-text">Web &amp; tests:</strong> Node.js 20 or newer.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2
                      size={17}
                      aria-hidden
                      className="mt-0.5 shrink-0 text-accent-bright"
                    />
                    <span>
                      <strong className="text-text">Cloud sync (optional):</strong> A free Supabase
                      project with Email or Google Auth enabled, and an APK you build with it.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2
                      size={17}
                      aria-hidden
                      className="mt-0.5 shrink-0 text-accent-bright"
                    />
                    <span>
                      <strong className="text-text">APK signing:</strong> A local release keystore
                      referenced from gitignored <code>local.properties</code>.
                    </span>
                  </li>
                </ul>
              </div>

              <div className="rounded-control border border-border bg-surface-inset p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-text">
                  <ShieldCheck size={17} aria-hidden className="text-accent-bright" />
                  <span>Private &amp; zero lock-in</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-text-dim">
                  Run everything on your own Supabase project and Vercel account with zero
                  subscriptions, no third-party tracking, and full JSON/CSV data portability.
                </p>
              </div>
            </aside>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="border-t border-border py-16">
          <div className="grid items-start gap-8 lg:grid-cols-[0.65fr_1.35fr]">
            <div>
              <div className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-accent-bright">
                FAQ
              </div>
              <h2 className="onyx-h1 text-text">Questions</h2>
            </div>

            <div className="grid gap-2.5">
              {FAQS.map((item) => (
                <details
                  key={item.q}
                  className="group rounded-card border border-border bg-surface transition-colors duration-(--dur-fast) ease-(--ease) hover:border-accent hover:bg-surface-hover"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-semibold text-text">
                    <span>{item.q}</span>
                    <Plus
                      size={18}
                      aria-hidden
                      className="shrink-0 text-accent-bright transition-transform duration-(--dur-fast) ease-(--ease) group-open:rotate-45"
                    />
                  </summary>
                  <p className="px-5 pb-4 text-sm text-text-dim">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="footer mx-auto w-full max-w-(--content-max)">
        <span className="tabular-nums">BP Tracker v{APP_VERSION}</span>
        <div className="flex flex-wrap items-center gap-4">
          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 hover:text-text"
          >
            <GitHubIcon size={14} /> GitHub
          </a>
          <a
            href={GITHUB_RELEASES_URL}
            target="_blank"
            rel="noreferrer"
            className="hover:text-text"
          >
            Android APK
          </a>
          <Link href={session ? '/dashboard' : '/login'} className="hover:text-text">
            {session ? 'Dashboard' : 'Sign in'}
          </Link>
          <span>&copy; {year} Naimul Nashid</span>
        </div>
      </footer>

      {/* Full-size Android screenshot lightbox */}
      {lightboxIdx !== null ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${ANDROID_SCREENSHOTS[lightboxIdx]!.title} screenshot preview`}
          onClick={() => setLightboxIdx(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[92vh] max-w-md flex-col items-center"
          >
            <div className="mb-3 flex w-full items-center justify-between gap-4 text-white">
              <div>
                <div className="text-sm font-semibold">
                  {ANDROID_SCREENSHOTS[lightboxIdx]!.title}
                </div>
                <div className="text-xs text-white/70">
                  {ANDROID_SCREENSHOTS[lightboxIdx]!.caption}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLightboxIdx(null)}
                aria-label="Close preview"
                className="inline-grid h-9 w-9 shrink-0 place-items-center rounded-full border border-white/20 bg-white/10 text-white hover:bg-white/20"
              >
                <X size={18} aria-hidden />
              </button>
            </div>

            <div className="relative flex items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  setLightboxIdx(
                    (lightboxIdx - 1 + ANDROID_SCREENSHOTS.length) % ANDROID_SCREENSHOTS.length,
                  )
                }
                aria-label="Previous screenshot"
                className="inline-grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/20 bg-white/10 text-white hover:bg-white/20"
              >
                <ChevronLeft size={20} aria-hidden />
              </button>

              <div className="max-h-[78vh] overflow-hidden rounded-[28px] border-2 border-white/20 bg-black shadow-2xl">
                <Image
                  src={
                    dark
                      ? ANDROID_SCREENSHOTS[lightboxIdx]!.darkSrc
                      : ANDROID_SCREENSHOTS[lightboxIdx]!.lightSrc
                  }
                  alt={`BP Tracker Android app — ${ANDROID_SCREENSHOTS[lightboxIdx]!.title} screen`}
                  width={1080}
                  height={2424}
                  className="block max-h-[78vh] w-auto"
                />
              </div>

              <button
                type="button"
                onClick={() => setLightboxIdx((lightboxIdx + 1) % ANDROID_SCREENSHOTS.length)}
                aria-label="Next screenshot"
                className="inline-grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/20 bg-white/10 text-white hover:bg-white/20"
              >
                <ChevronRight size={20} aria-hidden />
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
