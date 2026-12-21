/**
 * Server-only helpers shared by the caregiver API routes.
 *
 * Security model (Phase 1):
 * - Every request verifies the caller's Bearer JWT via `auth.getUser(token)`
 *   and requires a confirmed email (`email_confirmed_at`).
 * - All database queries run with a per-request Supabase client carrying the
 *   caller's own Bearer JWT against the `bp_tracker` schema, so PostgreSQL
 *   Row-Level Security enforces access control directly without needing a
 *   `service_role` key at runtime.
 */
import { createClient } from '@supabase/supabase-js';

if (typeof window !== 'undefined') {
  throw new Error('caregiver-server must never be imported in client components.');
}

export const BP_TRACKER_SCHEMA = 'bp_tracker' as const;

export const NO_STORE_HEADERS: Record<string, string> = {
  'cache-control': 'no-store, private',
  pragma: 'no-cache',
};

export interface Env {
  url: string;
  anonKey: string;
}

/** Resolve the required Supabase env vars, or null when setup is incomplete. */
export function readEnv(): Env | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  return { url, anonKey };
}

export interface Caregiver {
  email: string;
  userId: string;
  displayName: string;
  token: string;
}

/** JSON response with strict `Cache-Control: no-store, private` headers. */
export function jsonResponse(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: NO_STORE_HEADERS });
}

/**
 * Verify the caller's Supabase access token and confirmed email, returning
 * their identity or a ready-to-return 401/403 Response.
 */
export async function authenticate(
  request: Request,
  env: Env,
  clientFactory: typeof createClient = createClient,
): Promise<Caregiver | Response> {
  const header = request.headers.get('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) return jsonResponse({ error: 'unauthorized' }, 401);

  const anon = clientFactory(env.url, env.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await anon.auth.getUser(token);
  const user = data?.user;
  const email = user?.email?.toLowerCase().trim() ?? '';
  if (error || !user || !email) {
    return jsonResponse({ error: 'unauthorized' }, 401);
  }
  if (!user.email_confirmed_at) {
    return jsonResponse({ error: 'email_not_verified' }, 403);
  }
  const fullName =
    typeof user.user_metadata?.full_name === 'string' ? user.user_metadata.full_name.trim() : '';
  return { email, userId: user.id, displayName: fullName, token };
}

/**
 * Per-request RLS-enforced client bound to the verified caller's JWT and the
 * dedicated `bp_tracker` schema. Never uses `service_role`.
 */
export function userClient(env: Env, token: string) {
  return createClient(env.url, env.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    db: { schema: BP_TRACKER_SCHEMA },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
}

export type BpTrackerClient = ReturnType<typeof userClient>;

/** Best-effort upsert of the signed-in user's display name and email in `bp_tracker.profiles`. */
export async function syncOwnProfile(client: BpTrackerClient, caregiver: Caregiver): Promise<void> {
  const { error } = await client.from('profiles').upsert(
    {
      id: caregiver.userId,
      email: caregiver.email,
      display_name: caregiver.displayName.slice(0, 120),
    },
    { onConflict: 'id' },
  );
  if (error) {
    console.error('[bp-tracker] profile upsert failed:', error.code ?? 'unknown');
  }
}
