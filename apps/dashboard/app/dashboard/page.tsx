'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { OverviewSkeleton } from '@/components/page-skeletons';
import { useData } from '@/lib/data-context';
import { patientPath } from '@/lib/routes';

/**
 * `/dashboard` redirects straight to the caregiver's active/first patient URL
 * (`/dashboard/[patient]`) using the patient's readable name slug.
 */
export default function DashboardIndexPage() {
  const { isLoaded, patients, selectedPatientSlug, patientSlugs } = useData();
  const router = useRouter();

  useEffect(() => {
    if (!isLoaded) return;
    const firstId = patients[0]?.id;
    const targetSlug = selectedPatientSlug ?? (firstId ? patientSlugs[firstId] : null);
    if (targetSlug) {
      router.replace(patientPath(targetSlug));
    }
  }, [isLoaded, patients, selectedPatientSlug, patientSlugs, router]);

  return <OverviewSkeleton />;
}
