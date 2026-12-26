import type { AppData, PlannerState } from '@/lib/types';
import type { HabitBook } from '@/lib/planner-habits';

/** What every Planner card gets. `data.planner` is always set (defaults filled in), so the rules can read it. */
export type Ctx = {
  data: AppData & { planner: PlannerState };
  planner: PlannerState;
  today: string;
  now: Date;
  book: HabitBook;
  save: (patch: Partial<PlannerState>) => void;
  onDataChange: (d: AppData) => void;
};
