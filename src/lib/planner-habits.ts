// Planner habits, streaks with rest passes, supplements, year goals and the weekly review's numbers.
// Pure; checked by `npx tsx src/lib/planner-habits.check.ts`. Dates are 'yyyy-MM-dd'.
// A habit's ticks are worked out from logged data; only hand ticks, rest days and doses taken are stored.
import { addDays, findTracker, isFitbitEntry, valueOn } from '@/lib/fitness';
import { WATER_ML, dowOf, periodDays, waterTracker, weekKeyOf } from '@/lib/planner';
import { doneOn, taskDay, tasksOn } from '@/lib/task-status';
import type { AppData, HabitSource, LogTracker, Mood, PlannerDay, PlannerHabit, PlannerSince, PlannerState, PlannerSupplement, PlannerYearGoal, SupplementSlot } from '@/lib/types';

export const HABIT_XP = 10;
export const MAX_PASSES = 3;
export const DAYS_PER_PASS = 7;
export const COLORS = ['#3b9ed8', '#4caf7d', '#e0905a', '#9b7fe0', '#e07a98', '#d8a93a', '#3fb3a8', '#7c93c9'];
/** A saved colour as drawn: a theme can restyle it (--tone-0 to 7 in planner.css) without touching what's saved. */
export const tone = (c: string) => (COLORS.includes(c) ? `var(--tone-${COLORS.indexOf(c)}, ${c})` : c);
export const SLOTS: { id: SupplementSlot; label: string }[] = [
  { id: 'morning', label: 'Morning' }, { id: 'midday', label: 'Midday' }, { id: 'evening', label: 'Evening' }, { id: 'night', label: 'Night' },
];

const live = (x: { since?: string; removedOn?: string }, day: string) => (!x.since || day >= x.since) && (!x.removedOn || day < x.removedOn);

// --- Supplements ------------------------------------------------------------------------------
export const dueSupplements = (p: PlannerState | undefined, day: string): PlannerSupplement[] =>
  (p?.supplements ?? []).filter(s => live(s, day) && (!s.days?.length || s.days.includes(dowOf(day))));
export const takenOn = (p: PlannerState | undefined, day: string, id: string) => !!p?.supplementLog?.[day]?.includes(id);
/** Take a dose, or take it back. The stock count follows, and never goes below 0. */
export function toggleDose(p: PlannerState, id: string, day: string): PlannerState {
  const had = takenOn(p, day, id), list = p.supplementLog?.[day] ?? [];
  return {
    ...p,
    supplementLog: { ...p.supplementLog, [day]: had ? list.filter(x => x !== id) : [...list, id] },
    supplements: (p.supplements ?? []).map(s => (s.id === id && s.stock != null ? { ...s, stock: Math.max(0, s.stock + (had ? 1 : -1)) } : s)),
  };
}

// --- Habits -----------------------------------------------------------------------------------
export const waterTargetMl = (data: AppData) => {
  const weekly = data.planner?.goals.find(g => g.kind === 'water')?.weeklyTarget;
  return weekly ? Math.round(weekly / 7) : WATER_ML;
};
/** The target a past day was lived under. */
export const waterTargetOn = (data: AppData, day: string) => data.planner?.waterBefore?.find(b => day < b.until)?.ml ?? waterTargetMl(data);
/** Change the goals. If that moves the water target, earlier days keep the old one, so their ticks and streaks stay as they were. */
export function setGoals(p: PlannerState, goals: PlannerState['goals'], today: string): PlannerState {
  const water = (g: PlannerState['goals']) => g.find(x => x.kind === 'water'), ml = (g: PlannerState['goals']) => { const w = water(g)?.weeklyTarget; return w ? Math.round(w / 7) : WATER_ML; };
  const old = water(p.goals), was = ml(p.goals), before = p.waterBefore ?? [];
  return was === ml(goals) || before.some(b => b.until === today) ? { ...p, goals }
    : { ...p, goals, waterBefore: [...before, { until: today, ml: was, weekly: old?.weeklyTarget, monthly: old?.monthlyTarget }] };
}
/** Set the day's water target. */
export function setWaterTarget(p: PlannerState, ml: number, today: string): PlannerState {
  const old = p.goals.find(g => g.kind === 'water'), to = { weeklyTarget: ml * 7, monthlyTarget: ml * 30 };
  if ((old?.weeklyTarget ? Math.round(old.weeklyTarget / 7) : WATER_ML) === ml) return p;
  return setGoals(p, old ? p.goals.map(g => (g === old ? { ...g, ...to } : g)) : [...p.goals, { id: 'goal-water', kind: 'water', label: 'Water intake', ...to }], today);
}
/** The starter habits: only ones this document already has data for, plus water. */
export function defaultHabits(data: AppData): PlannerHabit[] {
  const steps = findTracker(data, 'steps'), sleep = findTracker(data, 'sleep');
  return [
    { id: 'habit-water', name: 'Drink water', color: COLORS[0], source: 'water' },
    ...(steps ? [{ id: 'habit-steps', name: 'Walk', color: COLORS[1], source: 'steps' as const }] : []),
    ...(sleep ? [{ id: 'habit-sleep', name: 'Sleep well', color: COLORS[3], source: 'sleep' as const }] : []),
    { id: 'habit-journal', name: 'Journal', color: COLORS[2], source: 'journal' },
  ];
}
export const habitsOf = (data: AppData): PlannerHabit[] => data.planner?.habits ?? defaultHabits(data);

const habitTracker = (data: AppData, h: PlannerHabit): LogTracker | undefined =>
  h.source === 'water' ? waterTracker(data, data.planner?.goals.find(g => g.kind === 'water'))
    : h.source === 'steps' ? findTracker(data, 'steps')
      : h.source === 'sleep' ? findTracker(data, 'sleep')
        : h.source === 'tracker' ? data.logTrackers.find(t => t.id === h.trackerId) : undefined;

/** The number a habit needs in a day; 1 for yes/no habits. */
export function habitTarget(data: AppData, h: PlannerHabit): number {
  if (h.target) return h.target;
  if (h.source === 'water') return waterTargetMl(data);
  if (h.source === 'steps') return habitTracker(data, h)?.goal ?? 8000;
  if (h.source === 'sleep') return 7;
  if (h.source === 'pages') return 10;
  if (h.source === 'focus') return 60;
  if (h.source === 'tracker') return habitTracker(data, h)?.goal ?? 1;
  return 1;
}
export const HABIT_UNIT: Partial<Record<HabitSource, string>> = { water: 'ml', steps: 'steps', sleep: 'h', pages: 'pages', focus: 'min' };
const DAY_FIELD = { pages: 'pages', focus: 'focusMin' } as const;

/** Every day this habit was done, from the data it follows. */
function doneDays(data: AppData, h: PlannerHabit): Set<string> {
  const p = data.planner, out = new Set<string>();
  switch (h.source) {
    case 'manual':
      for (const [d, ids] of Object.entries(p?.habitTicks ?? {})) if (ids.includes(h.id)) out.add(d);
      break;
    case 'journal':
      for (const e of data.journalEntries ?? []) out.add(taskDay(e.date));
      break;
    case 'gym':
      for (const [d, x] of Object.entries(data.fitnessDays ?? {})) if (x.activities?.length) out.add(d);
      for (const [d, x] of Object.entries(data.fitbitWorkouts ?? {})) if (x.length) out.add(d);
      break;
    case 'supplements':
      for (const d of Object.keys(p?.supplementLog ?? {})) { const due = dueSupplements(p, d); if (due.length && due.every(s => takenOn(p, d, s.id))) out.add(d); }
      break;
    case 'pages': case 'focus':
      for (const [d, x] of Object.entries(p?.days ?? {})) if ((x[DAY_FIELD[h.source]] ?? 0) >= habitTarget(data, h)) out.add(d);
      break;
    default: {
      const sums = new Map<string, number>(), target = habitTarget(data, h);
      for (const l of habitTracker(data, h)?.logs ?? []) sums.set(l.date, (sums.get(l.date) ?? 0) + l.value);
      for (const [d, v] of sums) if (v >= (h.source === 'water' && !h.target ? waterTargetOn(data, d) : target)) out.add(d);
    }
  }
  return out;
}

export type HabitView = { habit: PlannerHabit; done: Set<string>; streak: number; doneToday: boolean; value: number; target: number };
export type DayState = 'done' | 'rest' | 'missed' | 'today' | 'upcoming' | 'none';
export type HabitBook = {
  habits: HabitView[];
  /** Every done day of a habit, removed ones included, so a goal keeps its count. */
  doneDays: (id: string) => string[];
  /** Habits done and due on a day. */
  count: (day: string) => { done: number; due: number };
  state: (day: string) => DayState;
  streak: number; best: number;
  /** Rest passes in hand, and days of the current seven towards the next. */
  passes: number; towardsPass: number;
  firstDay: string;
};

/**
 * Everything the page needs about habits, worked out once. A day is kept when at least half of its habits are done.
 * A rest day covers the whole day: it neither adds to nor breaks any streak. Seven kept days in a row earn a pass;
 * three can be held. A pass may cover a day before the one that earned it, so the count can dip below 0 on the way.
 */
export function habitBook(data: AppData, today: string): HabitBook {
  const p = data.planner, rest = new Set(p?.restDays ?? []);
  const dueOn = (h: PlannerHabit, day: string) => live(h, day) && (h.source !== 'supplements' || dueSupplements(p, day).length > 0) && (!h.days?.length || h.days.includes(dowOf(day)));
  const all = habitsOf(data).map(habit => ({ habit, done: doneDays(data, habit) }));
  const floor = addDays(today, -730);
  let firstDay = today;
  for (const { done, habit } of all) for (const d of done) if (d && d < firstDay && d >= floor && d >= (habit.since ?? '')) firstDay = d;

  const count = (day: string) => {
    let done = 0, due = 0;
    for (const x of all) {
      const did = x.done.has(day) && live(x.habit, day);
      if (dueOn(x.habit, day) || (did && x.habit.days?.length)) { due++; if (did) done++; }
    }
    return { done, due };
  };
  const kept = (day: string) => { const c = count(day); return c.due > 0 && c.done * 2 >= c.due; };
  const state = (day: string): DayState => {
    if (day > today) return 'upcoming';
    if (kept(day)) return 'done';
    if (rest.has(day)) return 'rest';
    if (day === today) return 'today';
    return day < firstDay || !count(day).due ? 'none' : 'missed';
  };

  let run = 0, best = 0, passes = 0;
  for (let d = firstDay; d <= today; d = addDays(d, 1)) {
    const s = state(d);
    if (s === 'done') { run++; best = Math.max(best, run); if (run % DAYS_PER_PASS === 0) passes = Math.min(MAX_PASSES, passes + 1); }
    else if (s === 'rest') passes--;
    else if (s === 'missed') run = 0;
  }

  const habits = all.filter(x => live(x.habit, today)).map(({ habit, done }): HabitView => {
    let streak = done.has(today) ? 1 : 0;
    for (let d = addDays(today, -1); d >= floor; d = addDays(d, -1)) {
      if (done.has(d)) streak++; else if (!rest.has(d) && (d < (habit.since ?? '') || dueOn(habit, d))) break;
    }
    const doneToday = done.has(today), target = habitTarget(data, habit), t = habitTracker(data, habit);
    const doses = dueSupplements(p, today);
    return habit.source === 'supplements'
      ? { habit, done, streak, doneToday, value: doses.filter(s => takenOn(p, today, s.id)).length, target: doses.length }
      : { habit, done, streak, doneToday, target, value: habit.source === 'pages' || habit.source === 'focus' ? p?.days?.[today]?.[DAY_FIELD[habit.source]] ?? 0 : t ? t.logs.filter(l => l.date === today).reduce((s, l) => s + l.value, 0) : doneToday ? 1 : 0 };
  });
  const daysOf = (id: string) => { const x = all.find(a => a.habit.id === id); return x ? [...x.done].filter(d => !x.habit.removedOn || d < x.habit.removedOn) : []; };
  return { habits, doneDays: daysOf, count, state, streak: run, best, passes: Math.max(0, passes), towardsPass: run % DAYS_PER_PASS, firstDay };
}

/** Tick or untick a by-hand habit, with its XP. */
export function toggleHabit(data: AppData, planner: PlannerState, id: string, day: string): AppData {
  const list = planner.habitTicks?.[day] ?? [], had = list.includes(id);
  return {
    ...data,
    planner: { ...planner, habitTicks: { ...planner.habitTicks, [day]: had ? list.filter(x => x !== id) : [...list, id] } },
    userStats: { ...data.userStats, xp: data.userStats.xp + (had ? -HABIT_XP : HABIT_XP) },
  };
}
/** Cover a missed day. Returns the same planner when there is no pass or the day wasn't missed. */
export const coverDay = (planner: PlannerState, book: HabitBook, day: string): PlannerState =>
  book.passes > 0 && book.state(day) === 'missed' ? { ...planner, restDays: [...(planner.restDays ?? []), day] } : planner;

/** How far today has got: habits, tasks and doses together, 0-1. */
export function dayProgress(data: AppData, book: HabitBook, day: string): number {
  const h = book.count(day), tasks = tasksOn(data.tasks, day), doses = dueSupplements(data.planner, day);
  const due = h.due + tasks.length + doses.length;
  return due ? (h.done + tasks.filter(t => doneOn(t, day)).length + doses.filter(s => takenOn(data.planner, day, s.id)).length) / due : 0;
}

// --- Year goals -------------------------------------------------------------------------------
export function yearGoalProgress(g: PlannerYearGoal, book: HabitBook, data?: AppData): { value: number; target: number; pct: number } {
  if (g.type === 'weight') {
    const start = g.current ?? 0, target = g.target ?? 0, value = findTracker(data ?? ({} as AppData), 'weight')?.logs.filter(l => l.value > 0).sort((a, b) => b.date.localeCompare(a.date))[0]?.value ?? start;
    return { value, target, pct: start === target ? 0 : Math.max(0, Math.min(1, (start - value) / (start - target))) };
  }
  const [value, target] = g.type === 'milestones' ? [(g.milestones ?? []).filter(m => m.done).length, (g.milestones ?? []).length]
    : g.type === 'amount' ? [g.current ?? 0, g.target ?? 0]
      : g.type === 'books' ? [(data?.planner?.books ?? []).filter(b => b.status === 'finished' && (b.finishedAt ?? '').slice(0, 10) >= (g.from ?? '')).length, g.target ?? 0]
      : [book.doneDays(g.habitId ?? '').filter(d => d >= (g.from ?? '')).length, g.target ?? 0];
  return { value, target, pct: target > 0 ? Math.max(0, Math.min(1, value / target)) : 0 };
}
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400_000);

// --- The day card -----------------------------------------------------------------------------
export const patchDay = (p: PlannerState, day: string, patch: Partial<PlannerDay>): PlannerState =>
  ({ ...p, days: { ...p.days, [day]: { ...p.days?.[day], ...patch } } });
const MOOD_LEVEL: Record<Mood, number> = { Angry: 1, Sad: 2, Neutral: 3, Happy: 4, Ecstatic: 5 };
/** The day's mood 1-5: from the check-in, else from a journal entry. */
export function moodOn(data: AppData, day: string): number | undefined {
  const mood = data.planner?.days?.[day]?.mood;
  if (mood) return mood;
  const entry = (data.journalEntries ?? []).find(e => e.mood && taskDay(e.date) === day);
  return entry?.mood ? MOOD_LEVEL[entry.mood] : undefined;
}
/** Is the day's sleep measured by Fitbit? Then it isn't set by hand. */
export const sleepIsSynced = (data: AppData, day: string) => !!findTracker(data, 'sleep')?.logs.some(l => l.date === day && isFitbitEntry(l.id));
export function setSleep(data: AppData, hours: number, day: string, newId: () => string): AppData {
  if (sleepIsSynced(data, day)) return data;
  const value = Math.max(0, Math.min(24, hours)), t = findTracker(data, 'sleep');
  const base: LogTracker = t ?? { id: newId(), name: 'Sleep', unit: 'hours', goal: 8, healthMetric: 'sleep', logs: [] };
  const next = { ...base, logs: [...base.logs.filter(l => l.date !== day), { id: `planner-sleep-${day}`, date: day, value }] };
  return { ...data, logTrackers: t ? data.logTrackers.map(x => (x.id === t.id ? next : x)) : [...data.logTrackers, next] };
}

// --- Days since -------------------------------------------------------------------------------
export const sinceDays = (s: PlannerSince, today: string) => Math.max(0, daysBetween(s.since, today));
export const nextMark = (days: number) => [1, 3, 7, 14, 30, 60, 90, 180, 365].find(m => m > days) ?? (Math.floor(days / 365) + 1) * 365;
export const slipped = (s: PlannerSince, today: string): PlannerSince => ({ ...s, best: Math.max(s.best, sinceDays(s, today)), since: today });

// --- Weekly review ----------------------------------------------------------------------------
export type WeekNumbers = { habitsPct: number | null; tasks: number; focusMin: number; sleep: number | null };
export function weekNumbers(data: AppData, book: HabitBook, monday: string, today: string): WeekNumbers {
  const days = periodDays('week', monday).filter(d => d <= today);
  let done = 0, due = 0, focusMin = 0;
  for (const d of days) {
    if (d >= book.firstDay) { const c = book.count(d); done += c.done; due += c.due; }
    focusMin += data.planner?.days?.[d]?.focusMin ?? 0;
  }
  const sleeps = days.map(d => valueOn(findTracker(data, 'sleep'), d)).filter((v): v is number => v != null);
  return {
    habitsPct: due ? Math.round((done / due) * 100) : null, focusMin,
    tasks: data.tasks.reduce((n, t) => n + (t.completions ?? []).filter(c => days.includes(taskDay(c))).length, 0),
    sleep: sleeps.length ? sleeps.reduce((a, b) => a + b, 0) / sleeps.length : null,
  };
}
/** The week to review: this one from Friday on, otherwise last week if it is still open. */
export function reviewWeek(p: PlannerState | undefined, today: string): string {
  const monday = weekKeyOf(today), last = addDays(monday, -7);
  return dowOf(today) >= 4 || p?.reviews?.[last]?.closedAt ? monday : last;
}
