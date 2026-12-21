'use client';

import { classifyMeasurement } from '@bp-tracker/analytics';
import {
  BACKUP_SCHEMA_VERSION,
  csvCell,
  type BackupFile,
  type CaregiverInvite,
  type Measurement,
} from '@bp-tracker/schema';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './auth-context';
import { type CaregiverData, type Patient } from './caregiver';
import {
  buildPatientSlugs,
  parseDashboardPathname,
  patientPath,
  resolvePatientBySegment,
} from './routes';

const APP_VERSION = 'dashboard-2.1.0';

export type DataStatus = 'idle' | 'loading' | 'ready' | 'error' | 'unconfigured';

interface DataContextValue {
  /** Readings for the currently active patient, newest first. */
  measurements: Measurement[];
  /** True once data is loaded and ready to render. */
  isLoaded: boolean;
  status: DataStatus;
  error: string | null;
  patients: Patient[];
  /** Active patient ID (resolved strictly from `/dashboard/[patient]` when on a patient URL). */
  selectedPatientId: string | null;
  /** Readable URL slug for the active patient (e.g. `abdul-karim`). */
  selectedPatientSlug: string | null;
  /** Map of patient ID -> readable URL slug. */
  patientSlugs: Record<string, string>;
  /** True when the URL names a patient that is not in this caregiver's granted patients. */
  patientNotFound: boolean;
  selectPatient: (id: string) => void;
  /** Pending invitations addressed to this caregiver. */
  invites: CaregiverInvite[];
  /** Accept a pending invite, then refresh data + invites. */
  acceptInvite: (grantId: string) => Promise<void>;
  refresh: () => void;
  exportJson: () => void;
  exportCsv: () => void;
}

const DataContext = createContext<DataContextValue | null>(null);

function download(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function toCsv(measurements: Measurement[]): string {
  const header = [
    'datetime',
    'systolic',
    'diastolic',
    'pulse',
    'bpCategory',
    'armUsed',
    'medicineDose',
    'medicineName',
    'symptoms',
    'notes',
  ];
  const rows = measurements.map((m) =>
    [
      m.datetime,
      m.systolic,
      m.diastolic,
      m.pulse,
      classifyMeasurement(m).label,
      m.armUsed,
      m.medicineDose,
      m.medicineName,
      m.symptoms.join('; '),
      m.notes,
    ]
      .map(csvCell)
      .join(','),
  );
  return [header.join(','), ...rows].join('\n');
}

export function DataProvider({ children }: { children: React.ReactNode }) {
  const { accessToken, configured } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const parsedRoute = useMemo(() => parseDashboardPathname(pathname), [pathname]);

  const [data, setData] = useState<CaregiverData>({ patients: [], byPatient: {} });
  const [invites, setInvites] = useState<CaregiverInvite[]>([]);
  const [fallbackPatientId, setFallbackPatientId] = useState<string | null>(null);
  const [status, setStatus] = useState<DataStatus>('idle');
  const [error, setError] = useState<string | null>(null);

  const refreshInvites = useCallback(async () => {
    if (!accessToken) return;
    try {
      const res = await fetch('/api/caregiver-invites', {
        headers: { authorization: `Bearer ${accessToken}` },
      });
      if (!res.ok) return;
      const json = (await res.json()) as { invites: CaregiverInvite[] };
      setInvites(json.invites ?? []);
    } catch {
      // Non-fatal: invites are supplementary to the main data view.
    }
  }, [accessToken]);

  const refresh = useCallback(async () => {
    if (!configured) {
      setStatus('unconfigured');
      return;
    }
    if (!accessToken) {
      setStatus('idle');
      return;
    }
    setStatus('loading');
    setError(null);
    try {
      const res = await fetch('/api/caregiver-data', {
        headers: { authorization: `Bearer ${accessToken}` },
      });
      if (res.status === 503) return setStatus('unconfigured');
      if (!res.ok) {
        setError(`Request failed (${res.status})`);
        return setStatus('error');
      }
      const json = (await res.json()) as CaregiverData;
      setData(json);
      setFallbackPatientId((prev) =>
        prev && json.patients.some((p) => p.id === prev) ? prev : (json.patients[0]?.id ?? null),
      );
      await refreshInvites();
      setStatus('ready');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Network error');
      setStatus('error');
    }
  }, [accessToken, configured, refreshInvites]);

  const acceptInvite = useCallback(
    async (grantId: string) => {
      if (!accessToken) return;
      const res = await fetch('/api/caregiver-invites/accept', {
        method: 'POST',
        headers: {
          authorization: `Bearer ${accessToken}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ grantId }),
      });
      if (!res.ok) throw new Error(`Could not accept invite (${res.status})`);
      await refresh();
    },
    [accessToken, refresh],
  );

  useEffect(() => {
    let active = true;
    void (async () => {
      await Promise.resolve();
      if (active) await refresh();
    })();
    return () => {
      active = false;
    };
  }, [refresh]);

  const patientSlugs = useMemo(() => buildPatientSlugs(data.patients), [data.patients]);

  // URL segment (readable slug or legacy UUID) always wins on `/dashboard/[patient]/*`.
  const routeSegment = parsedRoute.patientSegment;
  const resolvedRoutePatient = useMemo(
    () => resolvePatientBySegment(data.patients, routeSegment, patientSlugs),
    [data.patients, routeSegment, patientSlugs],
  );
  const patientNotFound = status === 'ready' && routeSegment !== null && !resolvedRoutePatient;

  const selectedPatientId = routeSegment ? (resolvedRoutePatient?.id ?? null) : fallbackPatientId;
  const selectedPatientSlug = selectedPatientId ? (patientSlugs[selectedPatientId] ?? null) : null;

  const selectPatient = useCallback(
    (id: string) => {
      setFallbackPatientId(id);
      const slug = patientSlugs[id] ?? id;
      if (parsedRoute.isDashboard) {
        router.push(patientPath(slug, parsedRoute.section));
      }
    },
    [parsedRoute.isDashboard, parsedRoute.section, patientSlugs, router],
  );

  const measurements = useMemo(
    () => (selectedPatientId ? (data.byPatient[selectedPatientId] ?? []) : []),
    [data, selectedPatientId],
  );

  const exportStem = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return selectedPatientSlug
      ? `bp-tracker-${selectedPatientSlug}-${today}`
      : `bp-tracker-${today}`;
  }, [selectedPatientSlug]);

  const exportJson = useCallback(() => {
    const backup: BackupFile = {
      schemaVersion: BACKUP_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      appVersion: APP_VERSION,
      measurements,
    };
    download(`${exportStem}.json`, JSON.stringify(backup, null, 2), 'application/json');
  }, [exportStem, measurements]);

  const exportCsv = useCallback(() => {
    download(`${exportStem}.csv`, toCsv(measurements), 'text/csv');
  }, [exportStem, measurements]);

  const value = useMemo<DataContextValue>(
    () => ({
      measurements,
      isLoaded: status === 'ready',
      status,
      error,
      patients: data.patients,
      selectedPatientId,
      selectedPatientSlug,
      patientSlugs,
      patientNotFound,
      selectPatient,
      invites,
      acceptInvite,
      refresh: () => void refresh(),
      exportJson,
      exportCsv,
    }),
    [
      measurements,
      status,
      error,
      data.patients,
      selectedPatientId,
      selectedPatientSlug,
      patientSlugs,
      patientNotFound,
      selectPatient,
      invites,
      acceptInvite,
      refresh,
      exportJson,
      exportCsv,
    ],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used within a DataProvider');
  return ctx;
}
