'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { useApp } from '@/hooks/use-app';
import { pageGate } from '@/lib/page-gate';
import LoadFailed from '@/components/notora/LoadFailed';
import { Skeleton } from '@/components/ui/skeleton';
import AppLayout from '@/components/notora/AppLayout';
import { PlannerPage } from '@/components/planner/PlannerPage';

export default function PlannerRoute() {
  const router = useRouter();
  const app = useApp();
  const auth = useAuth();

  useEffect(() => {
    if (!auth.loading && !auth.user) router.push('/login');
  }, [auth.loading, auth.user, router]);

  if (pageGate({ loading: auth.loading || app.loading, user: auth.user, data: app.data, loadFailed: app.loadFailed }).kind === 'failed') {
    return <AppLayout data={app.data}><LoadFailed onRetry={app.retryLoad} /></AppLayout>;
  }
  if (app.loading || !app.data || !auth.user) {
    return (
      <AppLayout data={app.data}>
        <div className="mx-auto max-w-6xl space-y-4 p-4 md:p-8">
          <Skeleton className="h-40 w-full rounded-[26px]" />
          <Skeleton className="h-64 w-full rounded-[22px]" />
        </div>
      </AppLayout>
    );
  }
  return (
    <AppLayout data={app.data}>
      <PlannerPage data={app.data} onDataChange={app.handleDataChange} />
    </AppLayout>
  );
}
