'use client';

import { useEffect } from 'react';

export default function DashboardError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    console.error('[bp-tracker] Route error:', error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <div className="w-full max-w-md rounded-card border border-border bg-surface p-8 text-center shadow-(--shadow-card)">
        <h1 className="mb-2 text-lg font-bold">Something went wrong</h1>
        <p className="mb-6 text-sm text-text-dim">
          An unexpected error occurred while rendering this view.
        </p>
        <button
          type="button"
          onClick={() => unstable_retry()}
          className="rounded-control bg-accent-fill px-4 py-2 text-sm font-semibold text-on-accent transition-all duration-(--dur) ease-(--ease) hover:-translate-y-px hover:shadow-[0_0_18px_var(--accent-glow)]"
        >
          Try again
        </button>
      </div>
    </div>
  );
}
