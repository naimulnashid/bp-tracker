'use client';

import { SkStatus, SkText, Skeleton, SkeletonTable } from '@/components/onyx/Skeleton';

export function OverviewSkeleton() {
  return (
    <>
      <SkStatus />
      <header className="mb-7">
        <h1 className="onyx-h1">
          <SkText>Overview</SkText>
        </h1>
      </header>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card">
          <div className="onyx-label">
            <SkText>Latest reading</SkText>
          </div>
          <div className="mt-2">
            <Skeleton height={52} width="70%" />
          </div>
          <div className="mt-3 flex gap-2">
            <Skeleton height={28} width={110} round />
            <Skeleton height={28} width={96} round />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4 lg:col-span-2">
          {['7-day avg BP', '30-day avg BP', 'Pulse pressure (30d)', 'Time in range (30d)'].map(
            (label) => (
              <div key={label} className="score-card">
                <div className="score-label onyx-label">
                  <SkText>{label}</SkText>
                </div>
                <div className="mt-2">
                  <Skeleton height={44} width="55%" />
                </div>
              </div>
            ),
          )}
        </div>
      </div>
      <div className="card mt-4">
        <div className="card-head">
          <h2>
            <SkText>Blood pressure (last 30 days)</SkText>
          </h2>
        </div>
        <Skeleton height={280} />
      </div>
      <div className="card mt-4">
        <div className="card-head">
          <h2>
            <SkText>Blood pressure severity</SkText>
          </h2>
        </div>
        <Skeleton height={220} />
      </div>
    </>
  );
}

export function AnalysisSkeleton() {
  return (
    <>
      <SkStatus />
      <header className="mb-7">
        <h1 className="onyx-h1">
          <SkText>Analysis</SkText>
        </h1>
      </header>
      <div className="mb-6 flex gap-2">
        <Skeleton height={36} width={92} round />
        <Skeleton height={36} width={96} round />
        <Skeleton height={36} width={96} round />
        <Skeleton height={36} width={96} round />
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {['Systolic', 'Diastolic', 'Pulse'].map((t) => (
          <div key={t} className="card">
            <div className="card-head">
              <h2>
                <SkText>{t}</SkText>
              </h2>
            </div>
            <Skeleton height={130} />
          </div>
        ))}
      </div>
      <div className="card mt-4">
        <div className="card-head">
          <h2>
            <SkText>Blood pressure trend</SkText>
          </h2>
        </div>
        <Skeleton height={300} />
      </div>
    </>
  );
}

export function ChartsSkeleton() {
  return (
    <>
      <SkStatus />
      <header className="mb-7">
        <h1 className="onyx-h1">
          <SkText>Charts</SkText>
        </h1>
      </header>
      <div className="mb-6 flex gap-2">
        <Skeleton height={36} width={78} round />
        <Skeleton height={36} width={84} round />
        <Skeleton height={36} width={92} round />
      </div>
      <div className="grid gap-4">
        <div className="card">
          <div className="card-head">
            <h2>
              <SkText>Blood pressure</SkText>
            </h2>
          </div>
          <Skeleton height={300} />
        </div>
        <div className="card">
          <div className="card-head">
            <h2>
              <SkText>Pulse</SkText>
            </h2>
          </div>
          <Skeleton height={300} />
        </div>
      </div>
    </>
  );
}

export function CalendarSkeleton() {
  return (
    <>
      <SkStatus />
      <header className="mb-7">
        <h1 className="onyx-h1">
          <SkText>Calendar</SkText>
        </h1>
      </header>
      <div className="card">
        <div className="mb-4 flex items-center justify-between">
          <Skeleton height={36} width={88} />
          <Skeleton height={28} width={150} />
          <Skeleton height={36} width={88} />
        </div>
        <Skeleton height={360} />
      </div>
    </>
  );
}

export function HeatmapSkeleton() {
  return (
    <>
      <SkStatus />
      <header className="mb-7">
        <h1 className="onyx-h1">
          <SkText>Activity map</SkText>
        </h1>
      </header>
      <div className="card">
        <Skeleton height={180} />
        <div className="mt-6">
          <Skeleton height={180} />
        </div>
      </div>
    </>
  );
}

export function StatisticsSkeleton() {
  return (
    <>
      <SkStatus />
      <header className="mb-7">
        <h1 className="onyx-h1">
          <SkText>Statistics</SkText>
        </h1>
      </header>
      <div className="grid gap-4 md:grid-cols-3">
        {['Systolic', 'Diastolic', 'Pulse'].map((t) => (
          <div key={t} className="card">
            <div className="card-head">
              <h2>
                <SkText>{t}</SkText>
              </h2>
            </div>
            <Skeleton height={150} />
          </div>
        ))}
      </div>
    </>
  );
}

export function MeasurementsSkeleton() {
  return (
    <>
      <SkStatus />
      <header className="mb-7">
        <h1 className="onyx-h1">
          <SkText>Measurements</SkText>
        </h1>
      </header>
      <div className="mb-4">
        <Skeleton height={42} width={360} />
      </div>
      <div className="card overflow-x-auto p-0">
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
            'Normal',
            'Left',
            'Full - Amlodipine',
            '-',
            '-',
          ]}
          rows={10}
          numeric={[1, 2, 3, 4]}
        />
      </div>
    </>
  );
}

export function ReportsSkeleton() {
  return (
    <>
      <SkStatus />
      <header className="mb-7">
        <h1 className="onyx-h1">
          <SkText>Reports</SkText>
        </h1>
      </header>
      <div className="mb-4 flex gap-2">
        <Skeleton height={36} width={96} round />
        <Skeleton height={36} width={96} round />
        <Skeleton height={36} width={160} />
      </div>
      <div className="mx-auto max-w-3xl">
        <Skeleton height={520} />
      </div>
    </>
  );
}
