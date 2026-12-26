// Planner 2027 rules: period bounds, goal metrics, gift earning and tree growth.
// Pure; checked by `npx tsx src/lib/planner.check.ts`. Dates are 'yyyy-MM-dd'.
import { addDays } from '@/lib/fitness';
import { doneOn, tasksOn } from '@/lib/task-status';
import type { AppData, PlannerBook, PlannerEvent, PlannerGoal, PlannerGoalKind, PlannerGift, PlannerState } from '@/lib/types';

export const PLANNER_YEAR = 2027;

export const weekKeyOf = (ymd: string) => {
  const d = new Date(`${ymd}T00:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7; // Monday = 0
  return addDays(ymd, -dow);
};
export const monthKeyOf = (ymd: string) => ymd.slice(0, 7);
/** Last day of a yyyy-MM month, locale-free. */
export const monthEnd = (ym: string) => {
  const [y, m] = ym.split('-').map(Number);
  return `${ym}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, '0')}`;
};
export const periodEnd = (period: PlannerGift['period'], key: string) => (period === 'week' ? addDays(key, 6) : monthEnd(key));
export const periodDays = (period: PlannerGift['period'], key: string): string[] => {
  const [s, e] = [key === '' ? '' : period === 'week' ? key : `${key}-01`, periodEnd(period, key)];
  const out: string[] = [];
  for (let d = s; d <= e; d = addDays(d, 1)) out.push(d);
  return out;
};

/** Planner slice with defaults when a document predates the Planner. Callers save only on edit. */
export function ensurePlanner(data: AppData): { data: AppData; planner: PlannerState } {
  if (data.planner) return { data, planner: data.planner };
  return { data, planner: { goals: defaultGoals(), gifts: [], books: [], events: [] } };
}
export const defaultGoals = (): PlannerGoal[] => [
  { id: 'goal-water', kind: 'water', label: 'Water intake', weeklyTarget: 10500, monthlyTarget: 42000 },
  { id: 'goal-gym', kind: 'gym', label: 'Gym sessions', weeklyTarget: 3, monthlyTarget: 12 },
  { id: 'goal-tasks', kind: 'tasks', label: 'Tasks done', weeklyTarget: 80, monthlyTarget: 80 },
  { id: 'goal-books', kind: 'books', label: 'Books finished', weeklyTarget: 1, monthlyTarget: 2 },
];

export function waterTracker(data: AppData, goal?: PlannerGoal): AppData['logTrackers'][number] | undefined {
  if (goal?.trackerId) return data.logTrackers.find(t => t.id === goal.trackerId);
  return data.logTrackers.find(t => t.name.trim().toLowerCase() === 'water');
}

/** Set the day's water to `ml` (one entry per day) on the tracker the water goal points at. Creates "Water" if missing. */
export function setWater(data: AppData, ml: number, day: string, newId: () => string): AppData {
  const existing = waterTracker(data, data.planner?.goals.find(g => g.kind === 'water'));
  const tracker = existing ?? { id: newId(), name: 'Water', unit: 'ml', logs: [] as AppData['logTrackers'][number]['logs'] };
  const value = Math.max(0, Math.round(ml));
  const [first, ...extra] = tracker.logs.filter(l => l.date === day);
  const logs = first
    ? tracker.logs.filter(l => !extra.includes(l)).map(l => (l === first ? { ...l, value } : l))
    : [...tracker.logs, { id: `planner-water-${day}`, date: day, value }];
  const next = { ...tracker, logs };
  return { ...data, logTrackers: existing ? data.logTrackers.map(t => (t.id === existing.id ? next : t)) : [...data.logTrackers, next] };
}
export const waterOn = (data: AppData, day: string): number =>
  (waterTracker(data, data.planner?.goals.find(g => g.kind === 'water'))?.logs ?? []).filter(l => l.date === day).reduce((s, l) => s + l.value, 0);
/** Add `ml` (negative takes back) to the day's water. */
export const logWater = (data: AppData, ml: number, day: string, newId: () => string) => setWater(data, waterOn(data, day) + ml, day, newId);

const inRange = (d: string, from: string, to: string) => d >= from && d <= to;
const sumTracker = (_data: AppData, t: AppData['logTrackers'][number] | undefined, from: string, to: string) =>
  t ? t.logs.filter(l => inRange(l.date, from, to)).reduce((s, l) => s + l.value, 0) : 0;
const latestTracker = (_data: AppData, t: AppData['logTrackers'][number] | undefined, from: string, to: string) =>
  t?.logs.filter(l => inRange(l.date, from, to)).sort((a, b) => b.date.localeCompare(a.date))[0]?.value;

/** Metric for a goal over [from, to]. Weight is the latest reading; tasks are % done; gym counts days with a workout. */
export function goalValue(data: AppData, goal: PlannerGoal, from: string, to: string): number {
  switch (goal.kind) {
    case 'water': return sumTracker(data, waterTracker(data, goal), from, to);
    case 'gym': {
      const days = new Set<string>();
      for (const [d, day] of Object.entries(data.fitnessDays ?? {})) if (inRange(d, from, to) && day.activities?.length) days.add(d);
      for (const [d, ws] of Object.entries(data.fitbitWorkouts ?? {})) if (inRange(d, from, to) && ws.length) days.add(d);
      return days.size;
    }
    case 'tasks': {
      let shown = 0, done = 0;
      for (let d = from; d <= to; d = addDays(d, 1)) {
        for (const t of tasksOn(data.tasks, d)) { shown++; if (doneOn(t, d)) done++; }
      }
      return shown ? Math.round((done / shown) * 100) : 0;
    }
    case 'books': return (data.planner?.books ?? []).filter(b => b.status === 'finished' && b.finishedAt && inRange(b.finishedAt.slice(0, 10), from, to)).length;
    case 'steps': {
      const t = data.logTrackers.find(x => x.healthMetric === 'steps') ?? data.logTrackers.find(x => x.name === 'Steps');
      return sumTracker(data, t, from, to);
    }
    case 'weight': return latestTracker(data, data.logTrackers.find(x => x.healthMetric === 'weight') ?? data.logTrackers.find(x => x.name === 'Weight'), from, to) ?? 0;
    case 'tracker': return sumTracker(data, data.logTrackers.find(x => x.id === goal.trackerId), from, to);
    case 'journal': return (data.journalEntries ?? []).filter(e => inRange(e.date.slice(0, 10), from, to)).length;
    case 'links': return (data.savedLinks ?? []).filter(l => inRange(l.dateAdded.slice(0, 10), from, to)).length;
    case 'notes': return (data.noteBoards ?? []).flatMap(b => b.notes).filter(n => n.title || n.content).length;
  }
}

/** Progress 0..1+ for a target. Weight counts down to its target: 1 once the latest reading is at or below it. */
export function goalProgress(value: number, target: number | undefined, kind: PlannerGoalKind): number {
  if (!target || target <= 0) return 0;
  if (kind === 'weight') return value > 0 ? Math.min(1, target / value) : 0;
  return value / target;
}
export const goalMet = (value: number, target: number | undefined, kind: PlannerGoalKind) =>
  target != null && target > 0 && (kind === 'weight' ? value > 0 && value <= target : value >= target);

export type GoalProgress = { goal: PlannerGoal; value: number; target?: number; pct: number; met: boolean };
export function goalProgressFor(data: AppData, goal: PlannerGoal, period: 'week' | 'month', key: string): GoalProgress {
  const from = period === 'week' ? key : `${key}-01`;
  const value = goalValue(data, goal, from, periodEnd(period, key));
  const target = period === 'week' ? goal.weeklyTarget : goal.monthlyTarget;
  return { goal, value, target, pct: goalProgress(value, target, goal.kind), met: goalMet(value, target, goal.kind) };
}

export type GiftStatus = 'earned' | 'claimed' | 'pending';
export function giftStatus(data: AppData, gift: PlannerGift): GiftStatus {
  if (gift.claimedAt) return 'claimed';
  const goal = data.planner?.goals.find(g => g.id === gift.goalId);
  if (!goal) return 'pending';
  const { met } = goalProgressFor(data, goal, gift.period, gift.periodKey);
  return met ? 'earned' : 'pending';
}
export const unclaimedGifts = (data: AppData) => (data.planner?.gifts ?? []).filter(g => giftStatus(data, g) === 'earned');

/** The Summit theme's names for the same progress. */
export const climbStage = (pct: number) => (pct >= 1 ? 'summit' : pct >= .75 ? 'high camp' : pct >= .5 ? 'camp two' : pct >= .25 ? 'camp one' : 'base camp');

/** Tree grows with mean week+month goal progress (capped at 100% each). */
export type TreeStage = 'seed' | 'sprout' | 'sapling' | 'tree' | 'blooming';
export function treeStage(pct: number): TreeStage {
  return pct >= 1 ? 'blooming' : pct >= 0.75 ? 'tree' : pct >= 0.5 ? 'sapling' : pct >= 0.25 ? 'sprout' : 'seed';
}
export function overallProgress(data: AppData, today: string): number {
  const goals = data.planner?.goals ?? defaultGoals();
  if (!goals.length) return 0;
  const parts = [
    ...goals.map(g => goalProgressFor(data, g, 'week', weekKeyOf(today)).pct),
    ...goals.map(g => goalProgressFor(data, g, 'month', monthKeyOf(today)).pct),
  ];
  return parts.reduce((s, p) => s + Math.min(p, 1), 0) / parts.length;
}

/** Task completion % for a day (0–100), null when nothing is on the day. */
export function dayCompletion(data: AppData, day: string): number | null {
  const ts = tasksOn(data.tasks, day);
  if (!ts.length) return null;
  return Math.round((ts.filter(t => doneOn(t, day)).length / ts.length) * 100);
}

export const setBookStatus = (book: PlannerBook, status: PlannerBook['status'], today: string): PlannerBook =>
  status === 'finished' ? { ...book, status, finishedAt: new Date(`${today}T12:00:00`).toISOString() } : { ...book, status, finishedAt: undefined };

// --- Calendar events (Google-style week view) ------------------------------------------------
export const DAY_MIN = 24 * 60;
/** Weekday of a day, Monday = 0. */
export const dowOf = (ymd: string) => (new Date(`${ymd}T00:00:00Z`).getUTCDay() + 6) % 7;
export const eventShowsOn = (e: PlannerEvent, day: string) =>
  e.repeat?.length ? day >= e.date && e.repeat.includes(dowOf(day)) && !e.skipOn?.includes(day) : e.date === day;
/** The day's events, all-day first. A repeating event comes back dated `day`. */
export const eventsOn = (events: PlannerEvent[] | undefined, day: string): PlannerEvent[] =>
  (events ?? []).filter(e => eventShowsOn(e, day)).map(e => ({ ...e, date: day }))
    .sort((a, b) => (a.allDay ? -1 : a.startMin) - (b.allDay ? -1 : b.startMin));
export const weekDays = (monday: string) => Array.from({ length: 7 }, (_, i) => addDays(monday, i));
export const fmtTime = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
/** Keep an event inside its day and at least 15 minutes long. */
export const clampEvent = (e: PlannerEvent): PlannerEvent => {
  const startMin = Math.max(0, Math.min(DAY_MIN - 15, e.startMin));
  return { ...e, startMin, endMin: Math.max(startMin + 15, Math.min(DAY_MIN, e.endMin > e.startMin ? e.endMin : startMin + 60)) };
};
/** Move an event seen on `from` to `day` at `startMin`, same length. One day of a repeating event moves alone. */
export function moveEvent(events: PlannerEvent[], id: string, from: string, day: string, startMin: number, newId: () => string): PlannerEvent[] {
  return events.flatMap(e => {
    if (e.id !== id) return [e];
    const start = Math.max(0, Math.min(DAY_MIN - (e.endMin - e.startMin), startMin));
    const moved = { ...e, date: day, startMin: start, endMin: start + e.endMin - e.startMin };
    if (!e.repeat?.length) return [moved];
    if (day === from && start === e.startMin) return [e];
    const { repeat: _r, skipOn: _s, doneOn: _d, ...once } = moved;
    return [{ ...e, skipOn: [...(e.skipOn ?? []), from] }, { ...once, id: newId() }];
  });
}
/** Side-by-side columns for timed events that overlap: each event's column and how many share its cluster. */
export function layoutDay(events: PlannerEvent[]): Map<string, { col: number; cols: number }> {
  const out = new Map<string, { col: number; cols: number }>();
  let cluster: PlannerEvent[] = [], ends: number[] = [], until = -1;
  const close = () => { for (const e of cluster) out.get(e.id)!.cols = ends.length; cluster = []; ends = []; };
  for (const e of events.filter(x => !x.allDay).sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin)) {
    if (e.startMin >= until) close();
    let col = ends.findIndex(end => end <= e.startMin);
    if (col < 0) col = ends.length;
    ends[col] = e.endMin; until = Math.max(until, e.endMin);
    out.set(e.id, { col, cols: 1 }); cluster.push(e);
  }
  close();
  return out;
}
