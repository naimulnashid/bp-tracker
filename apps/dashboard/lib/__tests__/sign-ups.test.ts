import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchSignUpsOpen, isSignUpRefused } from '../sign-ups';

const answer = (body: unknown, status = 200) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify(body), { status })),
  );

describe('sign-ups', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('follows the project setting', async () => {
    answer({ disable_signup: true });
    expect(await fetchSignUpsOpen('https://x.supabase.co', 'key')).toBe(false);
    answer({ disable_signup: false });
    expect(await fetchSignUpsOpen('https://x.supabase.co', 'key')).toBe(true);
  });

  it('says it does not know when the project cannot be asked', async () => {
    answer({}, 200);
    expect(await fetchSignUpsOpen('https://x.supabase.co', 'key')).toBeNull();
    answer({ disable_signup: false }, 500);
    expect(await fetchSignUpsOpen('https://x.supabase.co', 'key')).toBeNull();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Promise.reject(new Error('offline'))),
    );
    expect(await fetchSignUpsOpen('https://x.supabase.co', 'key')).toBeNull();
    expect(await fetchSignUpsOpen('', '')).toBeNull();
  });

  it('recognises a Google newcomer who was turned away', () => {
    const base = 'https://example.test/dashboard';
    expect(isSignUpRefused(`${base}?error=access_denied&error_code=signup_disabled`)).toBe(true);
    expect(isSignUpRefused(`${base}#error=access_denied&error_code=signup_disabled`)).toBe(true);
    expect(isSignUpRefused(`${base}?error_code=bad_oauth_state`)).toBe(false);
    expect(isSignUpRefused(base)).toBe(false);
  });
});
