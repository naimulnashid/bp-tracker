/**
 * A stand-in for the parts of Supabase the dashboard uses, for `npm run demo` only: sign-in
 * (password, Google, sign-up, reset) and the three bp_tracker tables, with the row rules the real
 * database has. Everything lives in memory and is gone when the demo stops.
 *
 * The app is not changed and holds no demo code. It talks to this because the demo gives it this
 * address as its Supabase project.
 */
import { createHash, randomUUID } from 'node:crypto';
import { CAREGIVER, DEMO_PASSWORD, demoWorld } from './demo-data.ts';

const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');

/** The user record and session Supabase gives back. Also used to open a page already signed in. */
export function sessionFor(user) {
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    sub: user.id,
    email: user.email,
    role: 'authenticated',
    iat: now,
    exp: now + 86_400,
  };
  return {
    access_token: `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(claims)}.ZGVtbw`,
    token_type: 'bearer',
    expires_in: 86_400,
    expires_at: now + 86_400,
    refresh_token: `demo-${user.id}`,
    user: authUser(user),
  };
}

const authUser = (user) => ({
  id: user.id,
  aud: 'authenticated',
  role: 'authenticated',
  email: user.email,
  email_confirmed_at: '2026-01-01T00:00:00Z',
  app_metadata: { provider: 'email', providers: ['email'] },
  user_metadata: { full_name: user.name },
  identities: [{ id: user.id, provider: 'email' }],
  created_at: '2026-01-01T00:00:00Z',
});

async function readJson(request) {
  let text = '';
  for await (const chunk of request) text += chunk;
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
}

/** PostgREST's filters, as far as the dashboard uses them. An unknown one is an error, not a pass. */
function matches(row, column, condition) {
  const dot = condition.indexOf('.');
  const operator = condition.slice(0, dot);
  const value = condition.slice(dot + 1);
  const cell = row[column];
  if (operator === 'eq') return String(cell) === value;
  if (operator === 'is' && value === 'null') return cell === null;
  if (operator === 'in') return value.slice(1, -1).replaceAll('"', '').split(',').includes(cell);
  if (operator === 'gte') return new Date(cell) >= new Date(value);
  if (operator === 'lte') return new Date(cell) <= new Date(value);
  throw new Error(`the demo does not know the filter ${column}=${condition}`);
}

const RESERVED = new Set(['select', 'order', 'limit', 'offset', 'on_conflict', 'columns']);

function query(rows, params) {
  let out = rows.filter((row) =>
    [...params].every(([key, value]) => RESERVED.has(key) || matches(row, key, value)),
  );
  const order = (params.get('order') ?? '').split(',').filter(Boolean);
  out = [...out].sort((a, b) => {
    for (const part of order) {
      const [column, direction] = part.split('.');
      if (a[column] === b[column]) continue;
      return (a[column] < b[column] ? -1 : 1) * (direction === 'desc' ? -1 : 1);
    }
    return 0;
  });
  const start = Number(params.get('offset') ?? 0);
  // Supabase never gives more than 1,000 rows at once, so neither does this.
  out = out.slice(start, start + Math.min(Number(params.get('limit') ?? 1000), 1000));
  const columns = (params.get('select') ?? '*').split(',').map((c) => c.trim());
  if (columns.includes('*')) return out;
  return out.map((row) => Object.fromEntries(columns.map((c) => [c, row[c] ?? null])));
}

/** Answers a request for /auth/v1 or /rest/v1. Returns false for anything else. */
export function createFakeSupabase({ now } = {}) {
  const world = demoWorld(now);
  const users = world.users.map((u) => ({ ...u, password: DEMO_PASSWORD }));
  const profiles = world.users.map((u) => ({ id: u.id, email: u.email, display_name: u.name }));
  const { grants, readings } = world;
  const codes = new Map();

  const userOf = (request) => {
    const token = (request.headers.authorization ?? '').replace(/^Bearer /, '');
    try {
      const { sub } = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
      return users.find((u) => u.id === sub);
    } catch {
      return undefined;
    }
  };

  /** What the signed-in user may read, as the row-level policies decide it. */
  const visible = (table, me) => {
    const mine = (g) => g.caregiver_user_id === me.id || g.caregiver_email === me.email;
    const granted = new Set(
      grants.filter((g) => mine(g) && g.status === 'accepted').map((g) => g.patient_id),
    );
    const known = new Set(grants.filter(mine).map((g) => g.patient_id));
    if (table === 'caregiver_grants') {
      return grants.filter((g) => mine(g) || g.patient_id === me.id);
    }
    if (table === 'profiles') return profiles.filter((p) => p.id === me.id || known.has(p.id));
    if (table === 'measurements') {
      return readings.filter((m) => m.user_id === me.id || granted.has(m.user_id));
    }
    return null;
  };

  return async function answer(request, response) {
    const url = new URL(request.url, 'http://127.0.0.1');
    if (!/^\/(auth|rest)\/v1\//.test(url.pathname)) return false;
    const send = (status, body) => {
      // The version header is what makes supabase-js read `code` from an error.
      response.writeHead(status, {
        'content-type': 'application/json',
        'x-supabase-api-version': '2024-01-01',
      });
      response.end(body === undefined ? '' : JSON.stringify(body));
      return true;
    };
    const route = `${request.method} ${url.pathname}`;

    if (route === 'GET /auth/v1/settings') {
      return send(200, { disable_signup: false, external: { email: true, google: true } });
    }
    if (route === 'POST /auth/v1/token') {
      const body = await readJson(request);
      const grant = url.searchParams.get('grant_type');
      if (grant === 'password') {
        const user = users.find((u) => u.email === body.email && u.password === body.password);
        return user
          ? send(200, sessionFor(user))
          : send(400, { code: 'invalid_credentials', msg: 'Invalid login credentials' });
      }
      if (grant === 'refresh_token') {
        const user = users.find((u) => `demo-${u.id}` === body.refresh_token);
        return user
          ? send(200, sessionFor(user))
          : send(400, { code: 'refresh_token_not_found', msg: 'Invalid Refresh Token' });
      }
      const wanted = codes.get(body.auth_code);
      const got = createHash('sha256').update(String(body.code_verifier)).digest('base64url');
      codes.delete(body.auth_code);
      return wanted === got
        ? send(200, sessionFor(CAREGIVER))
        : send(404, { code: 'flow_state_not_found', msg: 'invalid flow state' });
    }
    if (route === 'GET /auth/v1/authorize') {
      // "Continue with Google" signs in the demo caregiver; Google is never asked.
      const back = new URL(
        url.searchParams.get('redirect_to') ?? '/',
        `http://${request.headers.host}`,
      );
      if (back.host !== request.headers.host) return send(400, { msg: 'redirect not allowed' });
      const code = randomUUID();
      codes.set(code, url.searchParams.get('code_challenge'));
      back.searchParams.set('code', code);
      response.writeHead(302, { location: back.href });
      response.end();
      return true;
    }
    if (route === 'POST /auth/v1/signup') {
      const body = await readJson(request);
      if (users.some((u) => u.email === body.email)) {
        return send(422, { code: 'user_already_exists', msg: 'User already registered' });
      }
      const user = {
        id: randomUUID(),
        email: body.email,
        name: body.data?.full_name ?? '',
        password: body.password,
      };
      users.push(user);
      console.log(`demo: ${user.email} can sign in now; no email was sent`);
      return send(200, { ...authUser(user), email_confirmed_at: null });
    }
    if (route === 'POST /auth/v1/recover') {
      console.log('demo: no reset email was sent');
      return send(200, {});
    }
    if (route === 'POST /auth/v1/logout') return send(204);

    const me = userOf(request);
    if (!me) return send(401, { code: 'bad_jwt', msg: 'invalid token' });
    if (route === 'GET /auth/v1/user') return send(200, authUser(me));

    const table = url.pathname.replace('/rest/v1/', '');
    const rows = visible(table, me);
    if (!rows) return send(404, { message: `the demo has no table ${table}` });
    try {
      if (request.method === 'GET') return send(200, query(rows, url.searchParams));
      if (request.method === 'POST' && table === 'profiles') {
        const body = [await readJson(request)].flat()[0];
        if (body.id !== me.id) return send(403, { message: 'not your profile' });
        const own = profiles.find((p) => p.id === me.id);
        if (own) Object.assign(own, body);
        else profiles.push(body);
        return send(201);
      }
      if (request.method === 'PATCH' && table === 'caregiver_grants') {
        const filters = new URLSearchParams(
          [...url.searchParams].filter(([key]) => !RESERVED.has(key)),
        );
        const body = await readJson(request);
        const found = query(rows, filters);
        for (const grant of found) Object.assign(grant, body);
        return send(200, found);
      }
    } catch (error) {
      console.error(`demo: ${error.message}`);
      return send(400, { message: error.message });
    }
    return send(405, { message: `the demo does not answer ${route}` });
  };
}
