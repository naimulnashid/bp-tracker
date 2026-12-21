'use client';

/**
 * Unified shell for BP Tracker web:
 * - `/` renders the Onyx public showcase directly (unique URL, never collides with dashboard).
 * - `/login` renders the dedicated login page directly.
 * - `/dashboard` and `/dashboard/[patientId]/*` are gated by auth; opening a bookmarked
 *   patient URL while signed out preserves that exact URL across Email or Google sign-in.
 */
import { HeartPulse } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ThemeToggle } from '@/components/onyx/ThemeToggle';
import { useAuth } from '@/lib/auth-context';
import { useData } from '@/lib/data-context';
import { sanitizeNextPath } from '@/lib/routes';
import { AuthCard } from './auth-card';
import { Invitations } from './invitations';
import { TopNav } from './top-nav';

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen items-center justify-center bg-canvas p-6">
      <div className="fixed top-4 right-4 print:hidden">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-md rounded-card border border-border bg-surface p-8 text-center shadow-(--shadow-card)">
        {children}
      </div>
    </div>
  );
}

function Brand() {
  return (
    <div className="mb-5 flex items-center justify-center gap-2.5 text-accent">
      <HeartPulse size={28} aria-hidden />
      <span className="text-xl font-bold tracking-[-0.02em] text-text">BP Tracker</span>
    </div>
  );
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { loading, session, email, signOut } = useAuth();
  const { status, error, patients, patientNotFound, invites, refresh } = useData();

  // Public routes render directly without the dashboard chrome.
  if (pathname === '/' || pathname === '/login') {
    return <>{children}</>;
  }

  if (loading) {
    return (
      <Centered>
        <Brand />
        <div className="text-sm text-text-dim" role="status">
          Loading...
        </div>
      </Centered>
    );
  }

  if (!session) {
    const nextPath = sanitizeNextPath(pathname);
    return <AuthCard showBackHome nextPath={nextPath} />;
  }

  if (status === 'error') {
    return (
      <Centered>
        <Brand />
        <h1 className="mb-2 text-lg font-bold">Could not load data</h1>
        <p className="mb-6 text-sm text-text-dim">{error ?? 'Please try again.'}</p>
        <div className="flex items-center justify-center gap-3">
          <button type="button" onClick={refresh} className="btn btn--primary">
            Try again
          </button>
          <button type="button" onClick={() => void signOut()} className="btn">
            Sign out
          </button>
        </div>
      </Centered>
    );
  }

  if (status === 'ready' && patients.length === 0) {
    if (invites.length > 0) {
      return (
        <Centered>
          <Brand />
          <Invitations />
          <button
            type="button"
            onClick={() => void signOut()}
            className="mt-2 text-sm font-semibold text-accent-bright hover:underline"
          >
            Sign out
          </button>
        </Centered>
      );
    }
    return (
      <Centered>
        <Brand />
        <h1 className="mb-2 text-lg font-bold">No patients yet</h1>
        <p className="mb-6 text-sm text-text-dim">
          <span className="text-text">{email}</span> has not been given access to anyone yet. Ask
          the patient to add this email in BP Tracker Settings, then refresh.
        </p>
        <div className="flex items-center justify-center gap-3">
          <Link href="/" className="btn">
            Home
          </Link>
          <button type="button" onClick={() => void signOut()} className="btn">
            Sign out
          </button>
        </div>
      </Centered>
    );
  }

  if (patientNotFound) {
    return (
      <Centered>
        <Brand />
        <h1 className="mb-2 text-lg font-bold">Patient not found</h1>
        <p className="mb-6 text-sm text-text-dim">
          This patient bookmark is invalid or you no longer have caregiver access to this patient.
        </p>
        <Link href="/dashboard" className="btn btn--primary">
          Go to dashboard
        </Link>
      </Centered>
    );
  }

  const year = new Date().getFullYear();

  return (
    <div className="onyx-root flex min-h-screen flex-col bg-canvas">
      <TopNav />

      <main className="container">
        <Invitations />
        {children}
      </main>

      <footer className="footer mx-auto w-full max-w-(--content-max) print:hidden">
        <span>BP Tracker</span>
        <div className="flex items-center gap-4">
          <Link href="/" className="hover:text-text">
            Home
          </Link>
          <span>&copy; {year} Naimul Nashid</span>
        </div>
      </footer>
    </div>
  );
}
