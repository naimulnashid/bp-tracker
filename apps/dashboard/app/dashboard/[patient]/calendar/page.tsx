'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect } from 'react';
import { OverviewSkeleton } from '@/components/page-skeletons';
import { useData } from '@/lib/data-context';
import { patientPath } from '@/lib/routes';

function CalendarRedirectContent() {
  const { isLoaded, selectedPatientSlug } = useData();
  const router = useRouter();
  const searchParams = useSearchParams();
  const date = searchParams.get('date');

  useEffect(() => {
    if (!isLoaded) return;
    const base = selectedPatientSlug ? patientPath(selectedPatientSlug) : '/dashboard';
    router.replace(date ? `${base}?date=${encodeURIComponent(date)}` : base);
  }, [isLoaded, selectedPatientSlug, date, router]);

  return <OverviewSkeleton />;
}

export default function PatientCalendarRedirectPage() {
  return (
    <Suspense fallback={<OverviewSkeleton />}>
      <CalendarRedirectContent />
    </Suspense>
  );
}
