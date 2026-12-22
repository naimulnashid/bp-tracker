'use client';

/**
 * The caregiver's authentication (Email + Password and Google OAuth). Access to
 * any patient data is additionally gated server-side by per-patient grants (the
 * `caregiver_grants` table) and `email_confirmed_at` inside the API routes.
 */
import { type Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { getBrowserClient } from './supabase-browser';

export interface EmailAuthResult {
  error?: string;
  needsConfirmation?: boolean;
}

interface AuthValue {
  /** False when Supabase env vars are missing (setup incomplete). */
  configured: boolean;
  session: Session | null;
  loading: boolean;
  accessToken: string | null;
  userId: string | null;
  email: string | null;
  signInWithGoogle: (nextPath?: string) => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<EmailAuthResult>;
  signUpWithEmail: (email: string, password: string, fullName?: string) => Promise<EmailAuthResult>;
  resetPasswordForEmail: (email: string) => Promise<EmailAuthResult>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

function friendlySupabaseError(message: string, fallback: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) return 'Incorrect email or password.';
  if (lower.includes('email not confirmed')) {
    return 'Please confirm your email address before signing in.';
  }
  if (lower.includes('user already registered')) {
    return 'An account with that email already exists. Try signing in instead.';
  }
  return message || fallback;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const client = getBrowserClient();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!client) {
      setLoading(false);
      return;
    }
    void client.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data: sub } = client.auth.onAuthStateChange((_event, next) => {
      setSession(next);
    });
    return () => sub.subscription.unsubscribe();
  }, [client]);

  const value = useMemo<AuthValue>(
    () => ({
      configured: client !== null,
      session,
      loading,
      accessToken: session?.access_token ?? null,
      userId: session?.user.id ?? null,
      email: session?.user.email ?? null,
      signInWithGoogle: async (nextPath?: string) => {
        if (!client) return;
        const safeNext =
          nextPath && nextPath.startsWith('/dashboard') && !nextPath.startsWith('//')
            ? nextPath
            : '/dashboard';
        await client.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: `${window.location.origin}${safeNext}` },
        });
      },
      signInWithEmail: async (rawEmail, password) => {
        if (!client) return { error: 'Dashboard is not configured.' };
        const { error } = await client.auth.signInWithPassword({
          email: rawEmail.trim().toLowerCase(),
          password,
        });
        if (error) {
          return { error: friendlySupabaseError(error.message, 'Could not sign in.') };
        }
        return {};
      },
      signUpWithEmail: async (rawEmail, password, fullName) => {
        if (!client) return { error: 'Dashboard is not configured.' };
        const trimmedName = fullName?.trim() ?? '';
        const { data, error } = await client.auth.signUp({
          email: rawEmail.trim().toLowerCase(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/dashboard`,
            data: trimmedName ? { full_name: trimmedName } : undefined,
          },
        });
        if (error) {
          return { error: friendlySupabaseError(error.message, 'Could not create account.') };
        }
        return { needsConfirmation: !data.session };
      },
      resetPasswordForEmail: async (rawEmail) => {
        if (!client) return { error: 'Dashboard is not configured.' };
        const { error } = await client.auth.resetPasswordForEmail(rawEmail.trim().toLowerCase(), {
          redirectTo: `${window.location.origin}/login`,
        });
        if (error) {
          return {
            error: friendlySupabaseError(error.message, 'Could not send password reset email.'),
          };
        }
        return {};
      },
      signOut: async () => {
        if (!client) return;
        await client.auth.signOut();
      },
    }),
    [client, session, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
