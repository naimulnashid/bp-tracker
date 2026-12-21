/**
 * URL helpers for patient-scoped dashboard routes using readable name slugs:
 * - `/`                             -> Public showcase
 * - `/login`                        -> Sign in / Create account
 * - `/dashboard`                    -> Redirects to active/first patient
 * - `/dashboard/[patient]`          -> Overview for that patient (e.g. `/dashboard/abdul-karim`)
 * - `/dashboard/[patient]/charts`   -> Charts for that patient (etc.)
 *
 * Raw patient UUIDs are also accepted on lookup so existing bookmarks stay valid.
 */

export const DASHBOARD_SECTIONS = ['analysis', 'measurements', 'reports'] as const;

export type DashboardSection = (typeof DASHBOARD_SECTIONS)[number];

const SECTION_SET = new Set<string>(DASHBOARD_SECTIONS);

export interface PatientSlugTarget {
  id: string;
  name: string;
}

export interface ParsedDashboardRoute {
  isDashboard: boolean;
  /** Readable patient slug (or legacy UUID) from `/dashboard/[patient]`. */
  patientSegment: string | null;
  section: DashboardSection | null;
}

/** Converts a patient display name into a clean lowercase URL slug. */
export function slugifyPatientName(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Assigns a deterministic, collision-free URL slug to each granted patient.
 * Unique names get plain slugs (`abdul-karim`); duplicate names append a short
 * stable ID suffix (`rahman-a1b2c3`) so bookmarks never swap if grants change.
 */
export function buildPatientSlugs(patients: readonly PatientSlugTarget[]): Record<string, string> {
  const baseById = new Map<string, string>();
  const counts = new Map<string, number>();

  for (const p of patients) {
    const raw = slugifyPatientName(p.name);
    const base = raw || `patient-${p.id.slice(0, 8).toLowerCase()}`;
    baseById.set(p.id, base);
    counts.set(base, (counts.get(base) ?? 0) + 1);
  }

  const out: Record<string, string> = {};
  for (const p of patients) {
    const base = baseById.get(p.id)!;
    if ((counts.get(base) ?? 0) > 1) {
      const suffix = p.id
        .replace(/[^a-zA-Z0-9]/g, '')
        .slice(0, 6)
        .toLowerCase();
      out[p.id] = `${base}-${suffix}`;
    } else {
      out[p.id] = base;
    }
  }
  return out;
}

/** Resolves a URL segment (readable slug or legacy UUID) to the matching patient. */
export function resolvePatientBySegment<T extends PatientSlugTarget>(
  patients: readonly T[],
  segment: string | null,
  slugs: Record<string, string> = buildPatientSlugs(patients),
): T | null {
  if (!segment) return null;
  const target = segment.trim().toLowerCase();
  if (!target) return null;
  return (
    patients.find((p) => (slugs[p.id] ?? '').toLowerCase() === target) ??
    patients.find((p) => p.id.toLowerCase() === target) ??
    null
  );
}

export function patientPath(patientSlug: string, section?: DashboardSection | null): string {
  const base = `/dashboard/${encodeURIComponent(patientSlug)}`;
  return section ? `${base}/${section}` : base;
}

export function parseDashboardPathname(pathname: string): ParsedDashboardRoute {
  if (pathname === '/dashboard' || pathname === '/dashboard/') {
    return { isDashboard: true, patientSegment: null, section: null };
  }
  if (!pathname.startsWith('/dashboard/')) {
    return { isDashboard: false, patientSegment: null, section: null };
  }
  const rest = pathname.slice('/dashboard/'.length).split('/').filter(Boolean);
  const rawSegment = rest[0] ?? null;
  if (!rawSegment) {
    return { isDashboard: true, patientSegment: null, section: null };
  }
  let patientSegment = rawSegment;
  try {
    patientSegment = decodeURIComponent(rawSegment);
  } catch {
    patientSegment = rawSegment;
  }
  const rawSection = rest[1] ?? null;
  const section =
    rawSection && SECTION_SET.has(rawSection) ? (rawSection as DashboardSection) : null;
  return { isDashboard: true, patientSegment, section };
}

/**
 * Validates a post-login redirect target so open redirects are impossible.
 * Allows only relative `/dashboard` paths (including query strings).
 */
export function sanitizeNextPath(raw: string | null | undefined): string {
  if (!raw) return '/dashboard';
  if (!raw.startsWith('/dashboard') || raw.startsWith('//') || raw.includes('\\')) {
    return '/dashboard';
  }
  return raw;
}
