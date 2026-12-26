import { describe, expect, it, vi } from 'vitest';
import {
  handleAcceptInvitePost,
  handleCaregiverDataGet,
  handleCaregiverInvitesGet,
} from '../caregiver-handlers';
import { authenticate, type BpTrackerClient, type Caregiver, type Env } from '../caregiver-server';

const ENV: Env = { url: 'https://example.supabase.co', anonKey: 'test-anon-key' };
const CAREGIVER_ID = '01948c8a-0000-7000-8000-000000000001';
const PATIENT_ID = '01948c8a-0000-7000-8000-000000000002';
const OTHER_ID = '01948c8a-0000-7000-8000-000000000099';
const GRANT_ID = '01948c8a-0000-7000-8000-000000000010';

const CAREGIVER: Caregiver = {
  userId: CAREGIVER_ID,
  email: 'caregiver@example.com',
  displayName: 'Family Caregiver',
  token: 'valid-jwt',
};

function makeMeasurementRow(index: number, userId = PATIENT_ID) {
  const id = `01948c8a-0000-7000-8000-${String(index).padStart(12, '0')}`;
  return {
    id,
    user_id: userId,
    datetime: '2026-12-20T08:00:00.000Z',
    systolic: 120,
    diastolic: 80,
    pulse: 72,
    arm_used: 'left',
    medicine_dose: 'full',
    medicine_name: 'Amlodipine',
    symptoms: ['none'],
    notes: '',
    created_at: '2026-12-20T08:00:00.000Z',
    updated_at: '2026-12-20T08:00:00.000Z',
    server_updated_at: '2026-12-20T08:00:00.000Z',
  };
}

/** Minimal chainable mock for Supabase PostgREST queries. */
function makeMockClient(handlers: {
  grantsSelect?: () => Promise<{ data: unknown; error: unknown }>;
  grantsUpdate?: () => Promise<{ data: unknown; error: unknown }>;
  profilesSelect?: () => Promise<{ data: unknown; error: unknown }>;
  measurementsRange?: (from: number, to: number) => Promise<{ data: unknown; error: unknown }>;
}): BpTrackerClient {
  return {
    from(table: string) {
      if (table === 'caregiver_grants') {
        const selectChain = {
          eq() {
            return this;
          },
          order() {
            return handlers.grantsSelect
              ? handlers.grantsSelect()
              : Promise.resolve({ data: [], error: null });
          },
          then(resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) {
            const p = handlers.grantsSelect
              ? handlers.grantsSelect()
              : Promise.resolve({ data: [], error: null });
            return p.then(resolve, reject);
          },
        };
        const updateChain = {
          eq() {
            return this;
          },
          select() {
            return handlers.grantsUpdate
              ? handlers.grantsUpdate()
              : Promise.resolve({ data: [], error: null });
          },
        };
        return {
          select: () => selectChain,
          update: () => updateChain,
        };
      }
      if (table === 'profiles') {
        return {
          select: () => ({
            in: () =>
              handlers.profilesSelect
                ? handlers.profilesSelect()
                : Promise.resolve({ data: [], error: null }),
          }),
          upsert: () => Promise.resolve({ error: null }),
        };
      }
      if (table === 'measurements') {
        const chain = {
          select() {
            return this;
          },
          in() {
            return this;
          },
          is() {
            return this;
          },
          gte() {
            return this;
          },
          lte() {
            return this;
          },
          order() {
            return this;
          },
          range(from: number, to: number) {
            return handlers.measurementsRange
              ? handlers.measurementsRange(from, to)
              : Promise.resolve({ data: [], error: null });
          },
        };
        return chain;
      }
      throw new Error(`Unexpected table: ${table}`);
    },
  } as unknown as BpTrackerClient;
}

describe('authenticate', () => {
  it('rejects missing Bearer token with 401 and no-store header', async () => {
    const req = new Request('http://localhost/api/caregiver-data');
    const res = await authenticate(req, ENV);
    expect(res).toBeInstanceOf(Response);
    const response = res as Response;
    expect(response.status).toBe(401);
    expect(response.headers.get('cache-control')).toBe('no-store, private');
  });

  it('rejects unverified email accounts with 403', async () => {
    const fakeFactory = vi.fn(
      () =>
        ({
          auth: {
            getUser: vi.fn(async () => ({
              data: {
                user: {
                  id: CAREGIVER_ID,
                  email: 'unverified@example.com',
                  email_confirmed_at: null,
                  user_metadata: {},
                },
              },
              error: null,
            })),
          },
        }) as unknown as BpTrackerClient,
    );
    const req = new Request('http://localhost/api/caregiver-data', {
      headers: { authorization: 'Bearer test-token' },
    });
    const res = await authenticate(req, ENV, fakeFactory as never);
    expect(res).toBeInstanceOf(Response);
    expect((res as Response).status).toBe(403);
    expect(await (res as Response).json()).toEqual({ error: 'email_not_verified' });
  });
});

describe('handleCaregiverDataGet', () => {
  it('returns 503 with no-store when env is unconfigured', async () => {
    const res = await handleCaregiverDataGet(new Request('http://localhost/api/caregiver-data'), {
      readEnv: () => null,
    });
    expect(res.status).toBe(503);
    expect(res.headers.get('cache-control')).toBe('no-store, private');
  });

  it('returns 400 for invalid patientId query param', async () => {
    const res = await handleCaregiverDataGet(
      new Request('http://localhost/api/caregiver-data?patientId=not-a-uuid'),
      { readEnv: () => ENV, authenticate: async () => CAREGIVER },
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'bad_request' });
  });

  it('returns 403 when requesting a patientId outside accepted grants', async () => {
    const client = makeMockClient({
      grantsSelect: async () => ({ data: [{ patient_id: PATIENT_ID }], error: null }),
    });
    const res = await handleCaregiverDataGet(
      new Request(`http://localhost/api/caregiver-data?patientId=${OTHER_ID}`),
      {
        readEnv: () => ENV,
        authenticate: async () => CAREGIVER,
        createUserClient: () => client,
        syncProfile: async () => {},
      },
    );
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: 'forbidden' });
  });

  it('paginates across 500-row chunks to fetch >1,000 rows without truncation', async () => {
    const allRows = Array.from({ length: 1205 }, (_, i) => makeMeasurementRow(i + 1));
    const rangeCalls: [number, number][] = [];
    const client = makeMockClient({
      grantsSelect: async () => ({ data: [{ patient_id: PATIENT_ID }], error: null }),
      profilesSelect: async () => ({
        data: [{ id: PATIENT_ID, display_name: 'Patient One', email: 'p1@example.com' }],
        error: null,
      }),
      measurementsRange: async (from, to) => {
        rangeCalls.push([from, to]);
        return { data: allRows.slice(from, to + 1), error: null };
      },
    });

    const res = await handleCaregiverDataGet(new Request('http://localhost/api/caregiver-data'), {
      readEnv: () => ENV,
      authenticate: async () => CAREGIVER,
      createUserClient: () => client,
      syncProfile: async () => {},
    });

    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store, private');
    expect(rangeCalls).toEqual([
      [0, 499],
      [500, 999],
      [1000, 1499],
    ]);
    const body = (await res.json()) as {
      patients: { id: string; count: number; name: string }[];
      byPatient: Record<string, unknown[]>;
    };
    expect(body.patients).toHaveLength(1);
    expect(body.patients[0]!.count).toBe(1205);
    expect(body.byPatient[PATIENT_ID]).toHaveLength(1205);
  });

  it('syncs the own profile before reading profiles', async () => {
    const events: string[] = [];
    const client = makeMockClient({
      profilesSelect: async () => {
        events.push('profiles read');
        return { data: [], error: null };
      },
    });
    const res = await handleCaregiverDataGet(new Request('http://localhost/api/caregiver-data'), {
      readEnv: () => ENV,
      authenticate: async () => CAREGIVER,
      createUserClient: () => client,
      syncProfile: async () => {
        await new Promise((resolve) => setTimeout(resolve, 5));
        events.push('profile synced');
      },
    });
    expect(res.status).toBe(200);
    expect(events).toEqual(['profile synced', 'profiles read']);
  });

  it('hides raw database error messages on HTTP 500', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const client = makeMockClient({
      grantsSelect: async () => ({
        data: null,
        error: new Error('permission denied for schema bp_tracker_secret'),
      }),
    });
    const res = await handleCaregiverDataGet(new Request('http://localhost/api/caregiver-data'), {
      readEnv: () => ENV,
      authenticate: async () => CAREGIVER,
      createUserClient: () => client,
      syncProfile: async () => {},
    });
    spy.mockRestore();

    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'internal_error' });
  });
});

describe('handleCaregiverInvitesGet', () => {
  it('resolves pending invites from bp_tracker.profiles without listing auth users', async () => {
    const client = makeMockClient({
      grantsSelect: async () => ({
        data: [{ id: GRANT_ID, patient_id: PATIENT_ID, created_at: '2026-12-20T00:00:00Z' }],
        error: null,
      }),
      profilesSelect: async () => ({
        data: [{ id: PATIENT_ID, display_name: 'Patient One', email: 'p1@example.com' }],
        error: null,
      }),
    });

    const res = await handleCaregiverInvitesGet(
      new Request('http://localhost/api/caregiver-invites'),
      {
        readEnv: () => ENV,
        authenticate: async () => CAREGIVER,
        createUserClient: () => client,
        syncProfile: async () => {},
      },
    );

    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store, private');
    expect(await res.json()).toEqual({
      invites: [
        {
          grantId: GRANT_ID,
          patientId: PATIENT_ID,
          patientName: 'Patient One',
          patientEmail: 'p1@example.com',
          createdAt: '2026-12-20T00:00:00Z',
        },
      ],
    });
  });
});

describe('handleAcceptInvitePost', () => {
  it('returns 400 for non-UUID grantId before touching the database', async () => {
    const createClientSpy = vi.fn();
    const res = await handleAcceptInvitePost(
      new Request('http://localhost/api/caregiver-invites/accept', {
        method: 'POST',
        body: JSON.stringify({ grantId: 'not-a-uuid' }),
      }),
      {
        readEnv: () => ENV,
        authenticate: async () => CAREGIVER,
        createUserClient: createClientSpy as never,
      },
    );
    expect(res.status).toBe(400);
    expect(createClientSpy).not.toHaveBeenCalled();
  });

  it('returns 404 when no matching pending invite exists', async () => {
    const client = makeMockClient({
      grantsUpdate: async () => ({ data: [], error: null }),
    });
    const res = await handleAcceptInvitePost(
      new Request('http://localhost/api/caregiver-invites/accept', {
        method: 'POST',
        body: JSON.stringify({ grantId: GRANT_ID }),
      }),
      {
        readEnv: () => ENV,
        authenticate: async () => CAREGIVER,
        createUserClient: () => client,
        syncProfile: async () => {},
      },
    );
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'not_found' });
  });

  it('accepts a valid pending invite with 200 and no-store header', async () => {
    const client = makeMockClient({
      grantsUpdate: async () => ({ data: [{ id: GRANT_ID }], error: null }),
    });
    const res = await handleAcceptInvitePost(
      new Request('http://localhost/api/caregiver-invites/accept', {
        method: 'POST',
        body: JSON.stringify({ grantId: GRANT_ID }),
      }),
      {
        readEnv: () => ENV,
        authenticate: async () => CAREGIVER,
        createUserClient: () => client,
        syncProfile: async () => {},
      },
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store, private');
    expect(await res.json()).toEqual({ ok: true });
  });
});
