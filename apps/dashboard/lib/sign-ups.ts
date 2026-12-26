/**
 * Whether this Supabase project lets anybody create an account. The sign-in card
 * offers "Create account" only while it does, so the button never leads to a
 * refusal and comes back by itself when sign-ups are opened.
 */

/** True or false when the project says so, null when it could not be asked. */
export async function fetchSignUpsOpen(
  url: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL,
  anonKey: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
): Promise<boolean | null> {
  if (!url || !anonKey) return null;
  try {
    const res = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: anonKey } });
    if (!res.ok) return null;
    const settings = (await res.json()) as { disable_signup?: unknown };
    return typeof settings.disable_signup === 'boolean' ? !settings.disable_signup : null;
  } catch {
    return null;
  }
}

/** Google sends a newcomer back with this code when sign-ups are closed. */
export function isSignUpRefused(href: string): boolean {
  const { search, hash } = new URL(href);
  return [search, hash.replace(/^#/, '?')].some(
    (part) => new URLSearchParams(part).get('error_code') === 'signup_disabled',
  );
}
