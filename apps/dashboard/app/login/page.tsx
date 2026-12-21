'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect } from 'react';
import { AuthCard } from '@/components/auth-card';
import { useAuth } from '@/lib/auth-context';
import { sanitizeNextPath } from '@/lib/routes';

function LoginContent() {
  const { session, loading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = sanitizeNextPath(searchParams.get('next'));

  useEffect(() => {
    if (!loading && session) {
      router.replace(nextPath);
    }
  }, [loading, session, router, nextPath]);

  return <AuthCard showBackHome nextPath={nextPath} />;
}

export default function LoginPage() {
  return (
    <Suspense fallback={<AuthCard showBackHome />}>
      <LoginContent />
    </Suspense>
  );
}
