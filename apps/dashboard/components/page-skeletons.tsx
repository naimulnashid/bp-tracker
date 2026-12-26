'use client';

/**
 * The loading state of every signed-in page, built from the pages' own classes
 * so that nothing moves when the readings land (Onyx: components, "Skeleton").
 * Change a page and its skeleton in the same commit.
 */
import type { ReactNode } from 'react';
import { TABLE_PAGE_SIZE } from '@/components/onyx/pagerRules';
import { SkMask, SkStatus, SkText, Skeleton, SkeletonTable } from '@/components/onyx/Skeleton';
import { REPORT_RANGES } from '@/lib/report';

const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');

function Header({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="onyx-h1">
          <SkText>{title}</SkText>
        </h1>
        {description ? (
          <p className="mt-1 text-sm">
            <SkText>{description}</SkText>
          </p>
        ) : null}
      </div>
      {action}
    </header>
  );
}

function Chips({ labels }: { labels: string[] }) {
  return (
    <div className="flex flex-wrap gap-2" aria-hidden>
      {labels.map((label) => (
        <span key={label} className="chip">
          <SkText>{label}</SkText>
        </span>
      ))}
    </div>
  );
}

function SkCard({
  title,
  children,
  className = '',
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`card ${className}`}>
      <div className="card-head">
        <h2>
          <SkText>{title}</SkText>
        </h2>
      </div>
      {children}
    </section>
  );
}

function ChartBlock({ height, legend }: { height: number; legend: string[] }) {
  return (
    <>
      <Skeleton height={height} />
      <ul className="chart-legend" aria-hidden>
        {legend.map((name) => (
          <li key={name} className="chart-legend-item">
            <SkText>{name}</SkText>
          </li>
        ))}
      </ul>
    </>
  );
}

function Tile({ label, sub }: { label: string; sub: string }) {
  return (
    <div className="score-card">
      <div className="score-label onyx-label">
        <SkText>{label}</SkText>
      </div>
      <div className="score-value tabular">
        <SkText>128/82</SkText>
      </div>
      <div className="score-change">
        <SkText>{sub}</SkText>
      </div>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="onyx-label">
        <SkText>{label}</SkText>
      </dt>
      <dd className="text-lg font-bold tabular-nums">
        <SkText>{value}</SkText>
      </dd>
    </div>
  );
}

function Lead({ figure, note }: { figure: string; note: string }) {
  return (
    <div className="mb-2 flex items-baseline justify-between gap-2">
      <span className="text-2xl font-bold tabular-nums">
        <SkText>{figure}</SkText>
      </span>
      <span className="text-xs">
        <SkText>{note}</SkText>
      </span>
    </div>
  );
}

function PairCard({ title, labels }: { title: string; labels: string[] }) {
  return (
    <SkCard title={title}>
      <div className="grid grid-cols-2 gap-4">
        {labels.map((label) => (
          <div key={label} className="rounded-control border border-border bg-surface-inset p-3">
            <div className="onyx-label">
              <SkText>{label}</SkText>
            </div>
            <div className="mt-1 text-xl font-bold tabular-nums">
              <SkText>128/82 mmHg</SkText>
            </div>
            <div className="mt-1 text-xs">
              <SkText>52 readings</SkText>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-3 text-sm">
        <SkText>Systolic difference: 4 mmHg</SkText>
      </div>
    </SkCard>
  );
}

function YearMap() {
  return (
    <section className="card mt-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="onyx-h2">
          <SkText>Blood pressure severity</SkText>
        </h2>
        <span className="text-sm">
          <SkText>300 days tracked in 2026</SkText>
        </span>
      </div>
      <div className="bp-hm-wrap" aria-hidden>
        <div className="bp-hm-grid">
          <div />
          {Array.from({ length: 31 }, (_, i) => (
            <div key={i} className="bp-hm-day-num tabular">
              {i + 1}
            </div>
          ))}
          {MONTHS.map((month) => [
            <div key={month} className="bp-hm-month">
              {month}
            </div>,
            ...Array.from({ length: 31 }, (_, i) => (
              <div key={`${month}-${i}`} className="bp-hm-blank" />
            )),
          ])}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-1.5" aria-hidden>
        {[
          'Low',
          'Optimal',
          'Normal',
          'High-normal',
          'Grade 1 Hypertension',
          'Grade 2 Hypertension',
          'Grade 3 Hypertension',
        ].map((c) => (
          <span key={c} className="bp-hm-swatch">
            <SkText>{c} · 24</SkText>
          </span>
        ))}
      </div>
      <p className="mt-3 text-xs leading-relaxed">
        <SkText>Categories follow general WHO / ISH guideline thresholds.</SkText>
      </p>
    </section>
  );
}

export function OverviewSkeleton() {
  return (
    <>
      <SkStatus />
      <Header title="Overview" />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="score-card lg:col-span-1" data-headline="true">
          <span className="onyx-label">
            <SkText>Latest reading</SkText>
          </span>
          <div className="score-value tabular">
            <SkText>128/82 mmHg</SkText>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Skeleton height={28} width={110} round />
            <Skeleton height={28} width={96} round />
          </div>
          <div className="mt-3 text-sm">
            <SkText>Pulse 74 bpm · 2026-12-20 14:30</SkText>
          </div>
          <div className="mt-1.5 text-xs">
            <SkText>Medicine: Full (Amlodipine)</SkText>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4 lg:col-span-2">
          <Tile label="7-day avg BP" sub="4/2 vs prior 7d" />
          <Tile label="30-day avg BP" sub="4/2 vs prior 30d" />
          <Tile label="Pulse pressure (30d)" sub="Normal range (25-60 mmHg)" />
          <Tile label="Below 140/90 (30d)" sub="12% hypertensive · 0% low" />
        </div>
      </div>
      <div className="mt-6 mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="onyx-h2">
          <SkText>Trends</SkText>
        </h2>
        <Skeleton height={37} width={84} round />
      </div>
      <SkCard title="Blood pressure">
        <ChartBlock height={280} legend={['Systolic', 'Diastolic']} />
      </SkCard>
      <SkCard title="Pulse" className="mt-4">
        <ChartBlock height={240} legend={['Pulse']} />
      </SkCard>
      <YearMap />
    </>
  );
}

export function AnalysisSkeleton() {
  return (
    <>
      <SkStatus />
      <Header title="Analysis" description="128 readings · 80 days tracked (1.6/day)" />
      <div className="mb-6">
        <Chips labels={REPORT_RANGES.map((r) => r.label)} />
      </div>
      <div className="grid gap-4">
        <div className="grid gap-4 md:grid-cols-3">
          {['Systolic', 'Diastolic', 'Pulse'].map((t) => (
            <section key={t} className="card">
              <div className="mb-3 flex items-center gap-2">
                <h2 className="onyx-h2">
                  <SkText>{t}</SkText>
                </h2>
              </div>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
                {['Average', 'Range', 'Std dev', 'Median'].map((label) => (
                  <Fact key={label} label={label} value="118 - 152" />
                ))}
              </dl>
            </section>
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <SkCard title="Time in range & hemodynamics">
            <Lead figure="82%" note="below 140/90 mmHg (WHO/ISH)" />
            <Skeleton height={12} round />
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
              {['Optimal/Normal', 'High-normal', 'Hypertensive', 'Low (<90/60)'].map((label) => (
                <div key={label}>
                  <dt className="text-xs">
                    <SkText>{label}</SkText>
                  </dt>
                  <dd>
                    <SkText>40% (52)</SkText>
                  </dd>
                </div>
              ))}
            </dl>
            <div className="mt-4 grid grid-cols-2 gap-4 border-t border-border pt-3 text-sm">
              {['Pulse pressure', 'Mean arterial pressure'].map((label) => (
                <div key={label}>
                  <div className="onyx-label">
                    <SkText>{label}</SkText>
                  </div>
                  <div className="mt-0.5">
                    <SkText>46 mmHg</SkText>
                  </div>
                  <div className="text-xs">
                    <SkText>Normal (25-60 mmHg)</SkText>
                  </div>
                </div>
              ))}
            </div>
          </SkCard>
          <PairCard title="Morning vs. evening BP" labels={['Morning', 'Evening']} />
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <SkCard title="Medication adherence">
            <Lead figure="82%" note="80% full · 10% half · 10% none" />
            <Skeleton height={10} round />
            <div className="mt-3 text-sm">
              <SkeletonTable
                headers={['Dose', 'Readings', 'Avg BP', 'Avg Pulse']}
                sample={['Full', '52', '128/82', '74 bpm']}
                rows={3}
                numeric={[1, 2, 3]}
              />
            </div>
          </SkCard>
          <PairCard title="Inter-arm systolic difference" labels={['Left arm', 'Right arm']} />
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <h2 className="onyx-h2">
            <SkText>Trends</SkText>
          </h2>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <Chips labels={['Daily', 'Weekly', 'Monthly']} />
            <Chips labels={['Overall', 'Morning vs. Evening', 'By medication']} />
          </div>
        </div>
        <SkCard title="Blood pressure trend">
          <ChartBlock height={300} legend={['Systolic', 'Diastolic']} />
        </SkCard>
        <SkCard title="Pulse trend">
          <ChartBlock height={240} legend={['Pulse']} />
        </SkCard>
      </div>
    </>
  );
}

export function MeasurementsSkeleton() {
  return (
    <>
      <SkStatus />
      <Header title="Measurements" description="1,284 of 1,284 readings" />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="w-full max-w-sm">
          <Skeleton height={42} />
        </div>
        <Chips
          labels={[
            'All',
            'High BP (≥140/90)',
            'Low BP (<90/60)',
            'Abnormal PP (<25 / >60)',
            'With symptoms',
            'No medicine',
          ]}
        />
      </div>
      <section className="card">
        <div className="overflow-x-auto">
          <SkeletonTable
            headers={[
              'Date & time',
              'Systolic',
              'Diastolic',
              'Pulse pressure',
              'Pulse (bpm)',
              'BP category',
              'Arm',
              'Medicine',
              'Symptoms',
              'Notes',
            ]}
            sample={[
              '2026-12-20 14:30',
              '128',
              '82',
              '46',
              '74',
              'High-normal',
              'Left',
              'Full - Amlodipine',
              '-',
              '-',
            ]}
            rows={TABLE_PAGE_SIZE}
            numeric={[0, 1, 2, 3, 4]}
          />
        </div>
        <div className="mt-4">
          <Skeleton height={38} />
        </div>
      </section>
    </>
  );
}

export function ReportsSkeleton() {
  return (
    <>
      <SkStatus />
      <Header title="Reports" action={<Skeleton height={40} width={190} />} />
      <div className="mb-5">
        <Chips labels={REPORT_RANGES.map((r) => r.label)} />
      </div>
      {/* The report is white paper in both themes. */}
      <section data-theme="light" className="card mx-auto max-w-4xl p-8 text-sm">
        <SkMask>
          <div className="mb-6 border-b border-border pb-4">
            <div className="text-xl font-bold">Blood pressure clinical report</div>
            <div className="mt-2 grid gap-y-0.5">
              {['Patient', 'Period', 'Readings', 'Generated'].map((label) => (
                <div key={label}>{label}</div>
              ))}
            </div>
          </div>
        </SkMask>
        <h2 className="mb-2 text-base font-bold">
          <SkText>Summary</SkText>
        </h2>
        <SkeletonTable
          headers={['Metric', 'Average', 'Range', 'Std dev', 'Median', 'Unit']}
          sample={['Pulse pressure', '46', '38 - 58', '6.2', '45', 'mmHg']}
          rows={4}
          numeric={[1, 2, 3, 4]}
        />
        <div className="my-6">
          <Skeleton height={82} />
        </div>
        <h2 className="mb-2 text-base font-bold">
          <SkText>Readings (newest first)</SkText>
        </h2>
        <SkeletonTable
          headers={['Date & time', 'Sys', 'Dia', 'PP', 'Pulse', 'Category', 'Arm', 'Medicine']}
          sample={['2026-12-20 14:30', '128', '82', '46', '74', 'High-normal', 'Left', 'Full']}
          rows={20}
          numeric={[1, 2, 3, 4]}
        />
      </section>
    </>
  );
}
