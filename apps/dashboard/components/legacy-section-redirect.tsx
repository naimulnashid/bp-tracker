'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { OverviewSkeleton } from '@/components/page-skeletons';
import { useData } from '@/lib/data-context';
import { patientPath, type DashboardSection } from '@/lib/routes';

/** Forwards legacy top-level routes (e.g. `/charts`) to `/dashboard/[patient]/...`. */
export function LegacySectionRedirect({ section = null }: { section?: DashboardSection | null }) {
  const { isLoaded, patients, selectedPatientSlug, patientSlugs } = useData();
  const router = useRouter();

  useEffect(() => {
    if (!isLoaded) return;
    const firstId = patients[0]?.id;
    const targetSlug = selectedPatientSlug ?? (firstId ? patientSlugs[firstId] : null);
    if (targetSlug) {
      router.replace(patientPath(targetSlug, section));
    } else {
      router.replace('/dashboard');
    }
  }, [isLoaded, patients, selectedPatientSlug, patientSlugs, section, router]);

  return <OverviewSkeleton />;
}
