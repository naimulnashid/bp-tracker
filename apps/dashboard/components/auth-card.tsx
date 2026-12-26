'use client';

import { ArrowLeft, Eye, EyeOff, HeartPulse } from 'lucide-react';
import Link from 'next/link';
import { type FormEvent, useEffect, useState } from 'react';
import { ThemeToggle } from '@/components/onyx/ThemeToggle';
import { useAuth } from '@/lib/auth-context';
import { fetchSignUpsOpen, isSignUpRefused } from '@/lib/sign-ups';
import { ChipGroup } from './ui';

type AuthMode = 'signin' | 'signup';

const AUTH_MODES: { value: AuthMode; label: string }[] = [
  { value: 'signin', label: 'Sign in' },
  { value: 'signup', label: 'Create account' },
];

export function AuthCard({
  showBackHome = true,
  nextPath = '/dashboard',
}: {
  showBackHome?: boolean;
  nextPath?: string;
}) {
  const { configured, signInWithGoogle, signInWithEmail, signUpWithEmail, resetPasswordForEmail } =
    useAuth();
  const [mode, setMode] = useState<AuthMode>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [signUpsOpen, setSignUpsOpen] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    const refused = isSignUpRefused(window.location.href);
    void fetchSignUpsOpen().then((open) => {
      if (!active) return;
      setSignUpsOpen(open);
      if (refused) setError('There is no account for that Google address.');
    });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      if (mode === 'signin') {
        const res = await signInWithEmail(email, password);
        if (res.error) setError(res.error);
      } else {
        const res = await signUpWithEmail(email, password, fullName);
        if (res.error) setError(res.error);
        else if (res.needsConfirmation) {
          setInfo('Account created. Check your email to confirm your address, then sign in.');
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const handleForgotPassword = async () => {
    setError(null);
    setInfo(null);
    if (!email.trim()) {
      setError('Enter your email address first to reset your password.');
      return;
    }
    setBusy(true);
    try {
      const res = await resetPasswordForEmail(email);
      if (res.error) setError(res.error);
      else setInfo(`Password reset link sent to ${email.trim().toLowerCase()}.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-canvas p-6">
      <div className="fixed top-4 right-4 print:hidden">
        <ThemeToggle />
      </div>
      {showBackHome ? (
        <div className="fixed top-4 left-4 print:hidden">
          <Link href="/" className="btn">
            <ArrowLeft size={16} aria-hidden /> Back
          </Link>
        </div>
      ) : null}

      <div className="w-full max-w-md rounded-card border border-border bg-surface p-8 shadow-(--shadow-card)">
        <div className="mb-5 flex items-center justify-center gap-2.5 text-accent">
          <HeartPulse size={28} aria-hidden />
          <span className="text-xl font-bold tracking-[-0.02em] text-text">BP Tracker</span>
        </div>

        {!configured ? (
          <div className="text-center">
            <h1 className="mb-2 text-lg font-bold">Dashboard not configured</h1>
            <p className="text-sm text-text-dim">
              Set <code className="text-text">NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
              <code className="text-text">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in{' '}
              <code className="text-text">.env.local</code>, then restart.
            </p>
          </div>
        ) : (
          <>
            <h1 className="mb-4 text-center text-lg font-semibold">
              {mode === 'signin' ? 'Caregiver sign-in' : 'Create caregiver account'}
            </h1>

            {signUpsOpen ? (
              <div className="mb-5 flex justify-center">
                <ChipGroup
                  label="Sign in method"
                  options={AUTH_MODES}
                  value={mode}
                  onChange={(next) => {
                    setMode(next);
                    setError(null);
                    setInfo(null);
                  }}
                />
              </div>
            ) : null}

            <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4 text-left">
              {mode === 'signup' ? (
                <div className="field">
                  <label htmlFor="full-name" className="field-label">
                    Full name (optional)
                  </label>
                  <input
                    id="full-name"
                    name="full-name"
                    type="text"
                    autoComplete="name"
                    enterKeyHint="next"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    disabled={busy}
                    className="field-input"
                  />
                </div>
              ) : null}

              <div className="field">
                <label htmlFor="email" className="field-label">
                  Email
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  spellCheck={false}
                  enterKeyHint="next"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={busy}
                  className="field-input"
                />
              </div>

              <div className="field">
                <label htmlFor="password" className="field-label">
                  {mode === 'signup' ? 'Password (8+ characters)' : 'Password'}
                </label>
                <div className="relative flex items-center">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    enterKeyHint="done"
                    minLength={mode === 'signup' ? 8 : 6}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={busy}
                    className="field-input w-full pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    className="icon-btn absolute right-1"
                  >
                    {showPassword ? (
                      <EyeOff size={18} aria-hidden />
                    ) : (
                      <Eye size={18} aria-hidden />
                    )}
                  </button>
                </div>
              </div>

              {error ? (
                <p
                  role="alert"
                  className="rounded-control border border-danger bg-danger-dim px-3 py-2 text-sm text-text"
                >
                  {error}
                </p>
              ) : null}

              {info ? (
                <p
                  role="status"
                  className="rounded-control border border-accent bg-accent-dim px-3 py-2 text-sm text-text"
                >
                  {info}
                </p>
              ) : null}

              <button type="submit" disabled={busy} className="btn btn--primary w-full">
                {busy ? 'Please wait...' : mode === 'signin' ? 'Sign in' : 'Create account'}
              </button>

              {mode === 'signin' ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleForgotPassword()}
                  className="self-center text-sm font-medium text-accent-bright hover:underline"
                >
                  Forgot password?
                </button>
              ) : null}
            </form>

            <div className="my-5 flex items-center gap-3 text-xs text-text-faint">
              <span className="h-px flex-1 bg-border" />
              <span>or</span>
              <span className="h-px flex-1 bg-border" />
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() => void signInWithGoogle(nextPath)}
              className="btn w-full"
            >
              Continue with Google
            </button>

            {signUpsOpen === false ? (
              <p className="mt-5 text-center text-sm text-text-dim">
                Accounts are by invitation.
                <br />
                <Link href="/#install" className="text-accent-bright hover:underline">
                  Set up your own
                </Link>{' '}
                with a free Supabase project.
              </p>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
