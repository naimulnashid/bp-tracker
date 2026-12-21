'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { AnalysisSkeleton } from '@/components/page-skeletons';
import { useData } from '@/lib/data-context';
import { patientPath } from '@/lib/routes';

export default function PatientStatisticsRedirectPage() {
  const { isLoaded, selectedPatientSlug } = useData();
  const router = useRouter();

  useEffect(() => {
    if (!isLoaded) return;
    router.replace(
      selectedPatientSlug ? patientPath(selectedPatientSlug, 'analysis') : '/dashboard',
    );
  }, [isLoaded, selectedPatientSlug, router]);

  return <AnalysisSkeleton />;
}
