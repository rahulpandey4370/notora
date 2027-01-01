import type { AppData, PlannerState } from '@/lib/types';
import type { HabitBook } from '@/lib/planner-habits';

export type Tab = 'today' | 'calendar' | 'health' | 'goals' | 'money' | 'vision' | 'year' | 'review';

/** What every Planner card gets. `data.planner` is always set (defaults filled in), so the rules can read it. */
export type Ctx = {
  data: AppData & { planner: PlannerState };
  planner: PlannerState;
  today: string;
  now: Date;
  book: HabitBook;
  /** Task and hand-tick XP plus what logged data has earned. */
  xp: number;
  /** First name from the signed-in account. */
  name: string;
  /** The showcase: nothing is saved and there is no session. */
  demo: boolean;
  /** Link prefix: '' or '/showcase'. */
  base: string;
  save: (patch: Partial<PlannerState>) => void;
  onDataChange: (d: AppData) => void;
  /** Open a page of the Planner, at a card if one is named. */
  go: (tab: Tab, card?: string) => void;
};
