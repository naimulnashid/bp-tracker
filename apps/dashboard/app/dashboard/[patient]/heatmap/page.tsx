'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { OverviewSkeleton } from '@/components/page-skeletons';
import { useData } from '@/lib/data-context';
import { patientPath } from '@/lib/routes';

export default function PatientHeatmapRedirectPage() {
  const { isLoaded, selectedPatientSlug } = useData();
  const router = useRouter();

  useEffect(() => {
    if (!isLoaded) return;
    router.replace(selectedPatientSlug ? patientPath(selectedPatientSlug) : '/dashboard');
  }, [isLoaded, selectedPatientSlug, router]);

  return <OverviewSkeleton />;
}
