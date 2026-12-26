/**
 * Testable HTTP handlers for the caregiver dashboard API routes.
 *
 * All database access runs through a per-request RLS-enforced Supabase client
 * on the `bp_tracker` schema (no `service_role` key, no `listUsers(1000)`).
 * Every error response hides raw Postgres/PostgREST internals and carries
 * `Cache-Control: no-store, private`.
 */
import {
  AcceptInviteInputSchema,
  CaregiverDataQuerySchema,
  type CaregiverInvite,
  type Measurement,
} from '@bp-tracker/schema';
import { rowToMeasurement, type MeasurementRow, type Patient } from './caregiver';
import {
  authenticate,
  jsonResponse,
  readEnv,
  syncOwnProfile,
  userClient,
  type BpTrackerClient,
  type Caregiver,
  type Env,
} from './caregiver-server';

const MEASUREMENT_COLUMNS =
  'id, user_id, datetime, systolic, diastolic, pulse, arm_used, medicine_dose, medicine_name, symptoms, notes, created_at, updated_at';

const FETCH_PAGE_SIZE = 500;

export interface HandlerDeps {
  readEnv?: () => Env | null;
  authenticate?: (request: Request, env: Env) => Promise<Caregiver | Response>;
  createUserClient?: (env: Env, token: string) => BpTrackerClient;
  syncProfile?: (client: BpTrackerClient, caregiver: Caregiver) => Promise<void>;
}

interface ProfileRow {
  id: string;
  display_name: string | null;
  email: string | null;
}

interface PendingGrantRow {
  id: string;
  patient_id: string;
  created_at: string;
}

function resolveDeps(deps: HandlerDeps = {}) {
  return {
    readEnv: deps.readEnv ?? readEnv,
    authenticate: deps.authenticate ?? authenticate,
    createUserClient: deps.createUserClient ?? userClient,
    syncProfile: deps.syncProfile ?? syncOwnProfile,
  };
}

/**
 * Paginated read over `bp_tracker.measurements` so PostgREST's 1,000-row cap
 * never truncates patient history silently.
 */
async function fetchMeasurements(
  client: BpTrackerClient,
  patientIds: string[],
  filters: { from?: string; to?: string; page?: number; pageSize?: number },
): Promise<{ rows: MeasurementRow[]; hasMore: boolean }> {
  const buildQuery = () => {
    let q = client
      .from('measurements')
      .select(MEASUREMENT_COLUMNS)
      .in('user_id', patientIds)
      .is('deleted_at', null)
      .order('datetime', { ascending: false })
      .order('id', { ascending: false });
    if (filters.from) q = q.gte('datetime', filters.from);
    if (filters.to) q = q.lte('datetime', filters.to);
    return q;
  };

  if (filters.page !== undefined || filters.pageSize !== undefined) {
    const page = filters.page ?? 1;
    const pageSize = filters.pageSize ?? 50;
    const start = (page - 1) * pageSize;
    // Request pageSize + 1 to detect whether another page exists without a COUNT(*).
    const { data, error } = await buildQuery().range(start, start + pageSize);
    if (error) throw error;
    const raw = (data ?? []) as MeasurementRow[];
    const hasMore = raw.length > pageSize;
    return { rows: hasMore ? raw.slice(0, pageSize) : raw, hasMore };
  }

  const all: MeasurementRow[] = [];
  for (let offset = 0; ; offset += FETCH_PAGE_SIZE) {
    const { data, error } = await buildQuery().range(offset, offset + FETCH_PAGE_SIZE - 1);
    if (error) throw error;
    const chunk = (data ?? []) as MeasurementRow[];
    all.push(...chunk);
    if (chunk.length < FETCH_PAGE_SIZE) break;
  }
  return { rows: all, hasMore: false };
}

export async function handleCaregiverDataGet(
  request: Request,
  deps?: HandlerDeps,
): Promise<Response> {
  const d = resolveDeps(deps);
  const env = d.readEnv();
  if (!env) return jsonResponse({ error: 'not_configured' }, 503);

  const caregiver = await d.authenticate(request, env);
  if (caregiver instanceof Response) return caregiver;

  const url = new URL(request.url);
  const parsedQuery = CaregiverDataQuerySchema.safeParse({
    patientId: url.searchParams.get('patientId') ?? undefined,
    from: url.searchParams.get('from') ?? undefined,
    to: url.searchParams.get('to') ?? undefined,
    page: url.searchParams.get('page') ?? undefined,
    pageSize: url.searchParams.get('pageSize') ?? undefined,
  });
  if (!parsedQuery.success) {
    return jsonResponse({ error: 'bad_request' }, 400);
  }
  const query = parsedQuery.data;

  try {
    const client = d.createUserClient(env, caregiver.token);

    // Grants never depend on the caller's own profile row, so both run at once.
    // The profile is still written before `profiles` is read below.
    const [{ data: grantRows, error: grantsErr }] = await Promise.all([
      // Scoped strictly to accepted grants bound to this caregiver's user ID.
      client
        .from('caregiver_grants')
        .select('patient_id')
        .eq('caregiver_user_id', caregiver.userId)
        .eq('status', 'accepted'),
      d.syncProfile(client, caregiver),
    ]);
    if (grantsErr) throw grantsErr;

    const grantedIds = ((grantRows ?? []) as { patient_id: string }[]).map((r) => r.patient_id);
    const allowedSet = new Set([...grantedIds, caregiver.userId]);

    if (query.patientId && !allowedSet.has(query.patientId)) {
      return jsonResponse({ error: 'forbidden' }, 403);
    }

    const targetIds = query.patientId ? [query.patientId] : Array.from(allowedSet);

    const [{ rows, hasMore }, profilesRes] = await Promise.all([
      fetchMeasurements(client, targetIds, query),
      client.from('profiles').select('id, display_name, email').in('id', Array.from(allowedSet)),
    ]);
    if (profilesRes.error) throw profilesRes.error;

    const profileById = new Map(((profilesRes.data ?? []) as ProfileRow[]).map((p) => [p.id, p]));

    const byPatient: Record<string, Measurement[]> = {};
    for (const row of rows) {
      (byPatient[row.user_id] ??= []).push(rowToMeasurement(row));
    }

    const patients: Patient[] = Array.from(allowedSet)
      .map((id): Patient => {
        const readings = byPatient[id] ?? [];
        const profile = profileById.get(id);
        const displayName = profile?.display_name?.trim() || null;
        const email = profile?.email ?? (id === caregiver.userId ? caregiver.email : null);
        const fallbackName =
          id === caregiver.userId ? caregiver.displayName || caregiver.email : 'Patient';
        return {
          id,
          name: displayName ?? email ?? fallbackName,
          email,
          count: readings.length,
          lastReadingAt: readings[0]?.datetime ?? null,
        };
      })
      .filter((p) => p.count > 0)
      .sort((a, b) => a.name.localeCompare(b.name));

    const body =
      query.page !== undefined || query.pageSize !== undefined
        ? {
            patients,
            byPatient,
            pagination: {
              page: query.page ?? 1,
              pageSize: query.pageSize ?? 50,
              hasMore,
            },
          }
        : { patients, byPatient };

    return jsonResponse(body, 200);
  } catch (err) {
    console.error('[bp-tracker] GET /api/caregiver-data failed:', err);
    return jsonResponse({ error: 'internal_error' }, 500);
  }
}

export async function handleCaregiverInvitesGet(
  request: Request,
  deps?: HandlerDeps,
): Promise<Response> {
  const d = resolveDeps(deps);
  const env = d.readEnv();
  if (!env) return jsonResponse({ error: 'not_configured' }, 503);

  const caregiver = await d.authenticate(request, env);
  if (caregiver instanceof Response) return caregiver;

  try {
    // The dashboard always loads caregiver-data alongside this route, and that
    // route syncs the caller's profile, so a second write here is redundant.
    const client = d.createUserClient(env, caregiver.token);

    const { data: grants, error } = await client
      .from('caregiver_grants')
      .select('id, patient_id, created_at')
      .eq('caregiver_email', caregiver.email)
      .eq('status', 'pending')
      .order('created_at', { ascending: true });
    if (error) throw error;

    const rows = (grants ?? []) as PendingGrantRow[];
    if (rows.length === 0) return jsonResponse({ invites: [] }, 200);

    const patientIds = Array.from(new Set(rows.map((r) => r.patient_id)));
    const { data: profiles, error: profErr } = await client
      .from('profiles')
      .select('id, display_name, email')
      .in('id', patientIds);
    if (profErr) throw profErr;

    const byId = new Map(((profiles ?? []) as ProfileRow[]).map((p) => [p.id, p]));

    const invites: CaregiverInvite[] = rows.map((row) => {
      const patient = byId.get(row.patient_id);
      const displayName = patient?.display_name?.trim() || null;
      return {
        grantId: row.id,
        patientId: row.patient_id,
        patientName: displayName ?? patient?.email ?? 'A patient',
        patientEmail: patient?.email ?? null,
        createdAt: row.created_at,
      };
    });

    return jsonResponse({ invites }, 200);
  } catch (err) {
    console.error('[bp-tracker] GET /api/caregiver-invites failed:', err);
    return jsonResponse({ error: 'internal_error' }, 500);
  }
}

export async function handleAcceptInvitePost(
  request: Request,
  deps?: HandlerDeps,
): Promise<Response> {
  const d = resolveDeps(deps);
  const env = d.readEnv();
  if (!env) return jsonResponse({ error: 'not_configured' }, 503);

  const caregiver = await d.authenticate(request, env);
  if (caregiver instanceof Response) return caregiver;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonResponse({ error: 'bad_request' }, 400);
  }

  const parsed = AcceptInviteInputSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonResponse({ error: 'bad_request' }, 400);
  }

  try {
    const client = d.createUserClient(env, caregiver.token);
    await d.syncProfile(client, caregiver);

    const { data, error } = await client
      .from('caregiver_grants')
      .update({
        status: 'accepted',
        caregiver_user_id: caregiver.userId,
        accepted_at: new Date().toISOString(),
      })
      .eq('id', parsed.data.grantId)
      .eq('caregiver_email', caregiver.email)
      .eq('status', 'pending')
      .select('id');
    if (error) throw error;
    if (!data || data.length === 0) {
      return jsonResponse({ error: 'not_found' }, 404);
    }

    return jsonResponse({ ok: true }, 200);
  } catch (err) {
    console.error('[bp-tracker] POST /api/caregiver-invites/accept failed:', err);
    return jsonResponse({ error: 'internal_error' }, 500);
  }
}
