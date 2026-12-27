'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { useApp } from '@/hooks/use-app';
import { useShowcase } from '@/contexts/showcase-context';
import { pageGate } from '@/lib/page-gate';
import LoadFailed from '@/components/notora/LoadFailed';
import { Skeleton } from '@/components/ui/skeleton';
import AppLayout from '@/components/notora/AppLayout';
import { firstName } from '@/lib/planner-upgrade';
import { PlannerPage } from '@/components/planner/PlannerPage';

/** Same data wiring as the Logs page: the signed-in user's data, or the showcase's demo data (kept in memory only). */
function usePlannerData(isShowcase: boolean) {
  if (isShowcase) {
    const s = useShowcase();
    return { data: s.data, loading: !s.data, user: s.demoUser, handleDataChange: s.handleDataChange, loadFailed: false, retryLoad: undefined };
  }
  const app = useApp();
  const auth = useAuth();
  return { data: app.data, loading: auth.loading || app.loading, user: auth.user, handleDataChange: app.handleDataChange, loadFailed: app.loadFailed, retryLoad: app.retryLoad };
}

export default function PlannerRoute({ showcase = false }: { showcase?: boolean }) {
  const router = useRouter();
  const { data, loading, user, handleDataChange, loadFailed, retryLoad } = usePlannerData(showcase);

  useEffect(() => {
    if (!showcase && !loading && !user) router.push('/login');
  }, [loading, user, router, showcase]);

  if (pageGate({ loading, user, data, loadFailed }).kind === 'failed') {
    return <AppLayout data={data}><LoadFailed onRetry={retryLoad} /></AppLayout>;
  }
  if (loading || !data || !user) {
    return (
      <AppLayout data={data}>
        <div className="mx-auto max-w-6xl space-y-4 p-4 md:p-8">
          <Skeleton className="h-72 w-full rounded-[26px]" />
          <Skeleton className="h-64 w-full rounded-[22px]" />
        </div>
      </AppLayout>
    );
  }
  return (
    <AppLayout data={data}>
      <PlannerPage data={data} onDataChange={handleDataChange} name={firstName(user.username)} base={showcase ? '/showcase' : ''} />
    </AppLayout>
  );
}
