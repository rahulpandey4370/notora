// Plan my day: fits what's open into the free time left today. On the device, no AI call.
// Pure; checked by `npx tsx src/lib/planner-day.check.ts`. Times are minutes from midnight.
import type { PlannerEvent, Task } from '@/lib/types';

export type Wish = { title: string; minutes: number; /** Try not to start before this. */ after?: number; why: string };
export type Block = { title: string; startMin: number; endMin: number; why: string };
export type DayPlan = { blocks: Block[]; left: string[]; tired: boolean };

const LENGTH: Record<Task['priority'], number> = { Hard: 75, Medium: 45, Easy: 20 };
export const DAY_START = 7 * 60, DAY_END = 21 * 60 + 30;
const TIRED_BELOW = 6; // hours of sleep
const up = (m: number, by = 15) => Math.ceil(m / by) * by;

/** Free stretches between `from` and `to` around the day's timed events. */
export function freeTime(events: PlannerEvent[], from: number, to: number): { from: number; to: number }[] {
  const out: { from: number; to: number }[] = [];
  let at = from;
  for (const e of events.filter(x => !x.allDay).sort((a, b) => a.startMin - b.startMin)) {
    if (e.startMin > at) out.push({ from: at, to: Math.min(e.startMin, to) });
    at = Math.max(at, e.endMin);
  }
  if (at < to) out.push({ from: at, to });
  return out.filter(g => g.to > g.from);
}

/**
 * First your top three, then tasks from hard to easy, then the wishes (a walk, a workout, reading) near the hour they
 * suit. Each goes in the first gap it fits, with a breather around it. After a short night, sessions are capped at 45
 * minutes with longer breathers. What doesn't fit is named, never squeezed in.
 */
export function planDay({ tasks, top3 = [], wishes = [], events, nowMin, sleep }: { tasks: Task[]; top3?: string[]; wishes?: Wish[]; events: PlannerEvent[]; nowMin: number; sleep?: number }): DayPlan {
  const tired = sleep != null && sleep < TIRED_BELOW, rest = tired ? 15 : 10, start = up(Math.max(nowMin, DAY_START));
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const order = { Hard: 0, Medium: 1, Easy: 2 };
  const all: Wish[] = [
    ...top3.filter(Boolean).map(title => ({ title, minutes: LENGTH[tasks.find(t => same(t.title, title))?.priority ?? 'Medium'], why: 'In your top three' })),
    ...[...tasks].sort((a, b) => order[a.priority] - order[b.priority]).map(t => ({ title: t.title, minutes: LENGTH[t.priority], why: t.priority === 'Hard' ? 'Hard one, so it goes early' : t.priority === 'Easy' ? 'A quick one' : 'On today’s list' })),
    ...wishes,
  ];
  const todo = all.filter((w, i) => all.findIndex(x => same(x.title, w.title)) === i && !events.some(e => same(e.title, w.title)));
  const blocks: Block[] = [], left: string[] = [];
  for (const w of todo) {
    const minutes = tired ? Math.min(45, w.minutes) : w.minutes;
    const busy = [...events, ...blocks.map(b => ({ ...b, id: '', date: '', kind: 'block' as const }))];
    const fit = (from: number) => freeTime(busy, from, DAY_END).map(g => {
      // A breather after whatever ends here and before whatever starts next.
      const at = up(g.from === from ? g.from : g.from + rest, 5);
      return at + minutes + (g.to === DAY_END ? 0 : rest) <= g.to ? at : null;
    }).find(x => x != null);
    const at = (w.after != null && w.after > start ? fit(w.after) : undefined) ?? fit(start);
    if (at == null) left.push(w.title); else blocks.push({ title: w.title, startMin: at, endMin: at + minutes, why: w.why });
  }
  return { blocks: blocks.sort((a, b) => a.startMin - b.startMin), left, tired };
}
