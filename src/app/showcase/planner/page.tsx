'use client';

import PlannerRoute from '@/app/planner/page';
import { ShowcaseProvider } from '@/contexts/showcase-context';

export default function ShowcasePlannerPage() {
  return (
    <ShowcaseProvider>
      <PlannerRoute showcase={true} />
    </ShowcaseProvider>
  );
}
