'use client';

/**
 * Pending caregiver invitations. Shown as a banner above the dashboard (so an
 * existing caregiver can accept new invites) and as the main content when a
 * caregiver has invites but no accepted patients yet. Renders nothing when
 * there are no pending invites.
 */
import { useState } from 'react';
import { useData } from '@/lib/data-context';

export function Invitations() {
  const { invites, acceptInvite } = useData();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (invites.length === 0) return null;

  const onAccept = async (grantId: string) => {
    setBusyId(grantId);
    setError(null);
    try {
      await acceptInvite(grantId);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not accept the invitation.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="mb-6 rounded-card border border-accent/40 bg-accent-dim p-5">
      <h2 className="mb-1 text-base font-bold">
        {invites.length === 1 ? 'Pending invitation' : `Pending invitations (${invites.length})`}
      </h2>
      <p className="mb-4 text-sm text-text-dim">
        A patient has invited you to view their blood-pressure records. Accept to gain access.
      </p>
      {error ? (
        <p className="mb-3 rounded-control border border-border bg-surface px-3 py-2 text-sm font-semibold">
          {error}
        </p>
      ) : null}
      <ul className="flex flex-col gap-2">
        {invites.map((invite) => (
          <li
            key={invite.grantId}
            className="flex items-center justify-between gap-3 rounded-control border border-border bg-surface px-4 py-3"
          >
            <div className="min-w-0">
              <div className="truncate font-semibold">{invite.patientName}</div>
              {invite.patientEmail ? (
                <div className="truncate text-xs text-text-dim">{invite.patientEmail}</div>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => void onAccept(invite.grantId)}
              disabled={busyId !== null}
              className="shrink-0 rounded-control bg-accent-fill px-4 py-2 text-sm font-semibold text-on-accent transition-all duration-(--dur) ease-(--ease) hover:-translate-y-px hover:shadow-[0_0_18px_var(--accent-glow)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busyId === invite.grantId ? 'Accepting…' : 'Accept'}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
