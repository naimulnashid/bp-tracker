'use client';

import {
  classifyMeasurement,
  classifyMeasurementPulse,
  classifyPulsePressure,
} from '@bp-tracker/analytics';
import {
  ARM_USED_LABELS,
  MEDICINE_DOSE_LABELS,
  SYMPTOM_LABELS,
  medicineWasTaken,
  type Measurement,
} from '@bp-tracker/schema';
import { useSearchParams } from 'next/navigation';
import { Fragment, Suspense, useMemo, useState } from 'react';
import { BpBadge } from '@/components/bp-category';
import { Pager } from '@/components/onyx/Pager';
import { clampPage, pageCount, TABLE_PAGE_SIZE } from '@/components/onyx/pagerRules';
import { SortHeader } from '@/components/onyx/SortHeader';
import { parseSort, sortParam, sortRows, type Sort } from '@/components/onyx/tableRules';
import { MeasurementsSkeleton } from '@/components/page-skeletons';
import { PulseBadge } from '@/components/pulse-category';
import { ChipGroup, EmptyState, PageHeader } from '@/components/ui';
import { useData } from '@/lib/data-context';
import { formatDateTime } from '@/lib/format';
import { patientPath } from '@/lib/routes';

type SortKey =
  | 'datetime'
  | 'systolic'
  | 'diastolic'
  | 'pulsePressure'
  | 'pulse'
  | 'bpCategory'
  | 'arm'
  | 'medicine'
  | 'symptoms'
  | 'notes';

const SORT_KEYS: readonly SortKey[] = [
  'datetime',
  'systolic',
  'diastolic',
  'pulsePressure',
  'pulse',
  'bpCategory',
  'arm',
  'medicine',
  'symptoms',
  'notes',
];

const DEFAULT_SORT: Sort<SortKey> = { key: 'datetime', dir: 'desc' };

type QuickFilter = 'all' | 'high' | 'low' | 'abnormalPp' | 'symptoms' | 'missedMed';

const QUICK_FILTERS: { value: QuickFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'high', label: 'High BP (≥140/90)' },
  { value: 'low', label: 'Low BP (<90/60)' },
  { value: 'abnormalPp', label: 'Abnormal PP (<25 / >60)' },
  { value: 'symptoms', label: 'With symptoms' },
  { value: 'missedMed', label: 'No medicine' },
];

function symptomText(m: Measurement): string {
  const real = m.symptoms.filter((s) => s !== 'none');
  return real.length === 0 ? '' : real.map((s) => SYMPTOM_LABELS[s]).join(', ');
}

/**
 * Sync the URL without a server round trip. Filtering and sorting are entirely
 * client-side, and Next keeps `useSearchParams` in step with `replaceState`;
 * `router.replace` would refetch the route on every keystroke.
 */
function replaceUrl(url: string) {
  window.history.replaceState(null, '', url);
}

function medicineText(m: Measurement): string {
  if (!medicineWasTaken(m.medicineDose)) return 'None';
  const name = m.medicineName.trim();
  return name
    ? `${MEDICINE_DOSE_LABELS[m.medicineDose]} - ${name}`
    : MEDICINE_DOSE_LABELS[m.medicineDose];
}

function MeasurementsContent() {
  const { measurements, isLoaded, selectedPatientSlug } = useData();
  const searchParams = useSearchParams();

  const initialQuery = searchParams.get('q') ?? '';
  const [query, setQuery] = useState(initialQuery);
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('all');
  const [sortAnnouncement, setSortAnnouncement] = useState('');

  const sort = parseSort<SortKey>(searchParams.get('sort'), SORT_KEYS, DEFAULT_SORT);
  const basePath = selectedPatientSlug
    ? patientPath(selectedPatientSlug, 'measurements')
    : '/dashboard';

  const indexed = useMemo(
    () =>
      measurements.map((m) => {
        const bpCat = classifyMeasurement(m);
        const pulseCat = classifyMeasurementPulse(m);
        const pulsePressure = m.systolic - m.diastolic;
        const pulsePressureBand = classifyPulsePressure(pulsePressure);
        const med = medicineText(m);
        const sym = symptomText(m);
        return {
          m,
          bpCat,
          pulseCat,
          pulsePressure,
          pulsePressureBand,
          med,
          sym,
          ts: new Date(m.datetime).getTime(),
          haystack: [
            formatDateTime(m.datetime),
            `${m.systolic}/${m.diastolic}`,
            `${m.systolic} / ${m.diastolic}`,
            pulsePressureBand !== 'normal' ? `${pulsePressureBand} pulse pressure` : '',
            `${m.pulse}`,
            bpCat.label,
            pulseCat.label,
            ARM_USED_LABELS[m.armUsed],
            med,
            sym,
            m.notes,
          ]
            .join(' ')
            .toLowerCase(),
        };
      }),
    [measurements],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return indexed.filter((item) => {
      if (quickFilter === 'high') {
        if (
          item.bpCat.id !== 'grade1' &&
          item.bpCat.id !== 'grade2' &&
          item.bpCat.id !== 'grade3'
        ) {
          return false;
        }
      } else if (quickFilter === 'low') {
        if (item.bpCat.id !== 'hypotension') return false;
      } else if (quickFilter === 'abnormalPp') {
        if (item.pulsePressureBand === 'normal') return false;
      } else if (quickFilter === 'symptoms') {
        if (!item.sym) return false;
      } else if (quickFilter === 'missedMed') {
        if (medicineWasTaken(item.m.medicineDose)) return false;
      }
      return !q || item.haystack.includes(q);
    });
  }, [indexed, query, quickFilter]);

  const sorted = useMemo(() => {
    return sortRows(
      filtered,
      (row) => {
        switch (sort.key) {
          case 'datetime':
            return row.ts;
          case 'systolic':
            return row.m.systolic;
          case 'diastolic':
            return row.m.diastolic;
          case 'pulsePressure':
            return row.pulsePressure;
          case 'pulse':
            return row.m.pulse;
          case 'bpCategory':
            return row.bpCat.order;
          case 'arm':
            return ARM_USED_LABELS[row.m.armUsed];
          case 'medicine':
            return row.med === 'None' ? '' : row.med;
          case 'symptoms':
            return row.sym;
          case 'notes':
            return row.m.notes;
        }
      },
      sort.dir,
    );
  }, [filtered, sort]);

  const total = sorted.length;
  const pages = pageCount(total, TABLE_PAGE_SIZE);
  const currentPage = clampPage(searchParams.get('page'), pages);
  const pageStart = (currentPage - 1) * TABLE_PAGE_SIZE;
  const visible = sorted.slice(pageStart, pageStart + TABLE_PAGE_SIZE);

  const sharedParams: Record<string, string | undefined> = {
    q: query.trim() || undefined,
    sort:
      sort.key === DEFAULT_SORT.key && sort.dir === DEFAULT_SORT.dir ? undefined : sortParam(sort),
  };

  function buildUrl(nextSort: Sort<SortKey>): string {
    const q = new URLSearchParams();
    if (query.trim()) q.set('q', query.trim());
    if (nextSort.key !== DEFAULT_SORT.key || nextSort.dir !== DEFAULT_SORT.dir) {
      q.set('sort', sortParam(nextSort));
    }
    const qs = q.toString();
    return `${basePath}${qs ? `?${qs}` : ''}`;
  }

  function handleSortChange(next: Sort<SortKey>) {
    const dirWord = next.dir === 'asc' ? 'ascending' : 'descending';
    setSortAnnouncement(`Sorted by ${next.key}, ${dirWord}, ${total} readings`);
    replaceUrl(buildUrl(next));
  }

  if (!isLoaded) return <MeasurementsSkeleton />;

  return (
    <>
      <PageHeader
        title="Measurements"
        description={`${filtered.length.toLocaleString()} of ${measurements.length.toLocaleString()} readings`}
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={query}
          onChange={(e) => {
            const val = e.target.value;
            setQuery(val);
            const q = new URLSearchParams();
            if (val.trim()) q.set('q', val.trim());
            if (sharedParams.sort) q.set('sort', sharedParams.sort);
            const qs = q.toString();
            replaceUrl(`${basePath}${qs ? `?${qs}` : ''}`);
          }}
          placeholder="Search readings, medicine, symptoms, notes..."
          aria-label="Search readings"
          className="field-input w-full max-w-sm"
        />
        <ChipGroup
          label="Quick clinical filter"
          options={QUICK_FILTERS}
          value={quickFilter}
          onChange={setQuickFilter}
        />
      </div>

      <span className="sr-only" role="status">
        {sortAnnouncement}
      </span>

      {measurements.length === 0 ? (
        <EmptyState
          title="No data yet"
          message="Readings appear here after the patient's phone syncs."
        />
      ) : filtered.length === 0 ? (
        <EmptyState title="No matches" message="No readings match your current filter or search." />
      ) : (
        <section className="card">
          <div
            className="readings-wrap overflow-x-auto"
            role="region"
            aria-labelledby="measurements-table-caption"
            tabIndex={0}
          >
            <table className="table readings-table">
              <caption id="measurements-table-caption" className="sr-only">
                Blood pressure measurements
              </caption>
              <thead>
                <tr>
                  <SortHeader
                    column="datetime"
                    label="Date & time"
                    sort={sort}
                    numeric
                    onSort={handleSortChange}
                  />
                  <SortHeader
                    column="systolic"
                    label="Sys"
                    sort={sort}
                    numeric
                    onSort={handleSortChange}
                  />
                  <SortHeader
                    column="diastolic"
                    label="Dia"
                    sort={sort}
                    numeric
                    onSort={handleSortChange}
                  />
                  <SortHeader
                    column="pulsePressure"
                    label="PP"
                    sort={sort}
                    numeric
                    onSort={handleSortChange}
                  />
                  <SortHeader
                    column="pulse"
                    label="Pulse"
                    sort={sort}
                    numeric
                    onSort={handleSortChange}
                  />
                  <SortHeader
                    column="bpCategory"
                    label="BP category"
                    sort={sort}
                    onSort={handleSortChange}
                  />
                  <SortHeader column="arm" label="Arm" sort={sort} onSort={handleSortChange} />
                  <SortHeader
                    column="medicine"
                    label="Medicine"
                    sort={sort}
                    onSort={handleSortChange}
                  />
                  <SortHeader
                    column="symptoms"
                    label="Symptoms"
                    sort={sort}
                    onSort={handleSortChange}
                  />
                  <SortHeader column="notes" label="Notes" sort={sort} onSort={handleSortChange} />
                </tr>
              </thead>
              <tbody>
                {visible.map(({ m, med, sym, pulseCat, pulsePressure, pulsePressureBand }) => (
                  <Fragment key={m.id}>
                    <tr>
                      <td className="num">
                        <time dateTime={m.datetime}>{formatDateTime(m.datetime)}</time>
                      </td>
                      <td className="num font-semibold" style={{ color: 'var(--systolic)' }}>
                        {m.systolic}
                      </td>
                      <td className="num font-semibold" style={{ color: 'var(--diastolic)' }}>
                        {m.diastolic}
                      </td>
                      <td
                        className="num font-semibold"
                        style={
                          pulsePressureBand !== 'normal' ? { color: 'var(--danger)' } : undefined
                        }
                      >
                        <span className="inline-flex items-center justify-end gap-1.5">
                          <span>{pulsePressure}</span>
                          {pulsePressureBand !== 'normal' ? (
                            <span className="rounded-pill border border-current px-1.5 py-0.5 text-xs font-semibold leading-none">
                              {pulsePressureBand === 'wide' ? 'Wide' : 'Narrow'}
                            </span>
                          ) : null}
                        </span>
                      </td>
                      <td className="num">
                        <span className="inline-flex items-center justify-end gap-1.5">
                          <span>{m.pulse}</span>
                          {pulseCat.id !== 'normal' ? (
                            <PulseBadge pulse={m.pulse} size="sm" />
                          ) : null}
                        </span>
                      </td>
                      <td>
                        <BpBadge systolic={m.systolic} diastolic={m.diastolic} size="sm" />
                      </td>
                      <td>{m.armUsed === 'left' ? 'Left' : 'Right'}</td>
                      <td className="cell-medicine" title={med}>
                        {med}
                      </td>
                      <td className="cell-symptoms text-text-dim" title={sym || undefined}>
                        {sym || '-'}
                      </td>
                      <td className="cell-notes text-text-dim" title={m.notes || undefined}>
                        {m.notes || '-'}
                      </td>
                    </tr>
                    {sym || m.notes ? (
                      <tr className="reading-detail">
                        <td colSpan={8}>
                          {sym ? <span className="font-semibold text-text">{sym}</span> : null}
                          {sym && m.notes ? ' · ' : null}
                          {m.notes}
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>

          <Pager
            page={currentPage}
            total={total}
            path={basePath}
            params={sharedParams}
            pageSize={TABLE_PAGE_SIZE}
            noun="readings"
            order="time"
          />
        </section>
      )}
    </>
  );
}

export default function PatientMeasurementsPage() {
  return (
    <Suspense fallback={<MeasurementsSkeleton />}>
      <MeasurementsContent />
    </Suspense>
  );
}
