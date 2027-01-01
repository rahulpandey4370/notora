// What the Planner starts you with, and the one-time upgrade that brings it to a saved planner.
// Pure; checked by `npx tsx src/lib/planner-upgrade.check.ts`. Every id is fixed: this runs on each render until the first save.
import { findTracker } from '@/lib/fitness';
import { PLANNER_YEAR, WATER_ML, defaultGoals } from '@/lib/planner';
import { COLORS, habitsOf, setOptional, setWaterTarget } from '@/lib/planner-habits';
import type { AppData, PlannerGoal, PlannerHabit, PlannerState, PlannerSupplement, PlannerYearGoal } from '@/lib/types';

export const PLANNER_V = 4;
/** The day version 4 starts counting. Fixed, because the upgrade re-runs on each render until the first save. */
const V4_FROM = '2027-01-01';
/** The account that asked for the version 4 changes; others keep their habits as they are. */
const V4_OWNER = 'Rahul';

/** "rahul.pandey" or "Rahul Pandey" or an email: the first name, capitalised. */
export function firstName(username?: string): string {
  const w = (username ?? '').split('@')[0].split(/[\s._\-\d]+/).find(Boolean) ?? '';
  return w && w[0].toUpperCase() + w.slice(1);
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
/** Name as typed -> the same supplement under another spelling. */
const SUPPLEMENTS: (Pick<PlannerSupplement, 'id' | 'name' | 'slot' | 'color'> & { is: RegExp })[] = [
  { id: 'sup-omega', name: 'Omega 3', slot: 'morning', color: COLORS[2], is: /omega|fishoil/ },
  { id: 'sup-creatine', name: 'Creatine', slot: 'morning', color: COLORS[7], is: /creatine/ },
  { id: 'sup-whey', name: 'Whey protein', slot: 'midday', color: COLORS[5], is: /whey|proteinpowder/ },
  { id: 'sup-magnesium', name: 'Magnesium', slot: 'night', color: COLORS[3], is: /magn[ei]si?um/ },
];

function newHabits(data: AppData, today: string): PlannerHabit[] {
  const protein = findTracker(data, 'protein');
  return [
    { id: 'habit-light', name: 'Ten minutes of morning light', color: COLORS[5], source: 'manual', icon: 'sun', part: 'morning', since: today },
    { id: 'habit-supplements', name: 'Supplements', color: COLORS[4], source: 'supplements', since: today },
    { id: 'habit-workout', name: 'Work out', color: COLORS[2], source: 'gym', days: [0, 2, 4], since: today },
    ...(protein?.goal ? [{ id: 'habit-protein', name: 'Hit your protein', color: COLORS[6], source: 'tracker' as const, trackerId: protein.id, icon: 'protein', since: today }] : []),
    { id: 'habit-focus', name: 'An hour of deep work', color: COLORS[7], source: 'focus', since: today },
    { id: 'habit-pages', name: 'Read ten pages', color: COLORS[3], source: 'pages', part: 'evening', since: today },
    { id: 'habit-phone', name: 'Phone away by ten', color: COLORS[4], source: 'manual', icon: 'phone', part: 'evening', since: today },
  ];
}

/** Goals for the year, sized from your own numbers. */
function yearGoals(data: AppData, p: PlannerState, today: string): PlannerYearGoal[] {
  const start = `${PLANNER_YEAR}-01-01`, from = today > start ? today : start, due = `${PLANNER_YEAR}-12-31`;
  const monthly = (kind: PlannerGoal['kind'], or: number) => (p.goals.find(g => g.kind === kind)?.monthlyTarget ?? or) * 12;
  const w = findTracker(data, 'weight'), now = w?.logs.filter(l => l.value > 0).sort((a, b) => b.date.localeCompare(a.date))[0]?.value;
  const habit = (source: PlannerHabit['source']) => p.habits?.find(h => h.source === source && !h.removedOn)?.id;
  const workout = habit('gym'), water = habit('water'), workouts = Math.min(365, monthly('gym', 12)), books = monthly('books', 1);
  return [
    ...(w?.goal && now && w.goal !== now ? [{ id: 'year-weight', title: `Reach ${w.goal} ${w.unit}`, area: 'Body', color: COLORS[4], due, type: 'weight' as const, current: now, target: w.goal, unit: w.unit }] : []),
    ...(workout ? [{ id: 'year-workout', title: `Work out on ${workouts} days`, area: 'Body', color: COLORS[2], due, type: 'habit' as const, habitId: workout, target: workouts, from }] : []),
    ...(water ? [{ id: 'year-water', title: 'Hit your water on 300 days', area: 'Body', color: COLORS[0], due, type: 'habit' as const, habitId: water, target: 300, from }] : []),
    { id: 'year-books', title: `Finish ${books} books`, area: 'Mind', color: COLORS[3], due, type: 'books', target: books, from },
  ];
}

/** Weekly and monthly goals for someone who has never set any: the usual four, plus steps and weight they already aim for. */
function startingGoals(data: AppData): PlannerGoal[] {
  const steps = findTracker(data, 'steps')?.goal, weight = findTracker(data, 'weight')?.goal;
  return [
    ...defaultGoals(),
    ...(steps ? [{ id: 'goal-steps', kind: 'steps' as const, label: 'Steps', weeklyTarget: steps * 7, monthlyTarget: steps * 30 }] : []),
    ...(weight ? [{ id: 'goal-weight', kind: 'weight' as const, label: 'Weight', monthlyTarget: weight }] : []),
  ];
}

/**
 * The planner to show. A saved one from before version 3 gets the 3 L water target and the new habits, supplements and
 * year goals, once: what you change or remove afterwards stays that way. Everything added counts from today, so no
 * past day, streak or rest pass changes.
 */
export function openPlanner(data: AppData, today: string, owner = ''): PlannerState {
  if ((data.planner?.v ?? 0) >= PLANNER_V) return data.planner!;
  const p = upgrade3(data, today);
  return owner === V4_OWNER ? upgrade4({ ...data, planner: p }, p) : { ...p, v: PLANNER_V };
}

/** Gym four times a week on any days, plants every third day, calories logged daily, no journal habit, omega 3 and magnesium optional. */
function upgrade4(data: AppData, p: PlannerState): PlannerState {
  const habits = habitsOf(data).map(h => {
    if (h.removedOn) return h;
    if (h.source === 'journal') return { ...h, removedOn: V4_FROM };
    if (h.source !== 'gym' && !/\bgym\b|work ?out/i.test(h.name)) return h;
    const { days, ...rest } = h;
    return { ...rest, perWeek: 4, before: [...(h.before ?? []), { until: V4_FROM, days, target: h.target }] };
  });
  if (!habits.some(h => !h.removedOn && /plant/i.test(h.name))) habits.push({ id: 'habit-plants', name: 'Water the plants', color: COLORS[1], source: 'manual', icon: 'plant', every: 3, since: V4_FROM });
  if (!habits.some(h => !h.removedOn && h.source === 'food')) habits.push({ id: 'habit-food', name: 'Log your calories', color: COLORS[5], source: 'food', since: V4_FROM });
  return {
    ...p, v: PLANNER_V, habits,
    supplements: (p.supplements ?? []).map(s => (/omega|fishoil|magn[ei]si?um/.test(norm(s.name)) ? setOptional(s, true, V4_FROM) : s)),
    goals: p.goals.map(g => (g.kind === 'gym' && g.weeklyTarget === 3 && g.monthlyTarget === 12 ? { ...g, weeklyTarget: 4, monthlyTarget: 16 } : g)),
  };
}

function upgrade3(data: AppData, today: string): PlannerState {
  if ((data.planner?.v ?? 0) >= 3) return data.planner!;
  const saved = data.planner;
  // Before this version an unset goal meant 1.5 L (or 2.5 L with no water goal); those days keep it.
  const old = saved ? saved.goals.find(g => g.kind === 'water') : { weeklyTarget: 10500, monthlyTarget: 42000 };
  const was = old?.weeklyTarget ? Math.round(old.weeklyTarget / 7) : 2500;
  let p: PlannerState = saved ?? { goals: startingGoals(data), gifts: [], books: [], events: [] };
  if (saved && old?.weeklyTarget && was < WATER_ML) p = setWaterTarget(p, WATER_ML, today);
  else if (!saved || !old?.weeklyTarget) p = { ...p, waterBefore: [{ until: today, ml: was, weekly: old?.weeklyTarget, monthly: old?.monthlyTarget }] };

  const habits = habitsOf({ ...data, planner: p });
  const added = newHabits(data, today).filter(n => !habits.some(h => h.id === n.id || norm(h.name) === norm(n.name) || (n.source === 'pages' && /^read/i.test(h.name))
    || (n.source === 'tracker' ? h.trackerId === n.trackerId : n.source !== 'manual' && h.source === n.source)));
  const mine = p.supplements ?? [], has = mine.filter(s => !s.removedOn).map(s => norm(s.name));
  p = {
    ...p, v: 3, habits: [...habits, ...added],
    supplements: [...mine, ...SUPPLEMENTS.filter(s => !has.some(n => s.is.test(n))).map(({ is: _is, ...s }) => ({ ...s, since: today }))],
  };
  return p.yearGoals?.length ? p : { ...p, yearGoals: yearGoals(data, p, today) };
}

/** Points to levels: 100 for level 2, then 200 more, 300 more... */
export function levelOf(xp: number): { level: number; into: number; need: number } {
  const x = Math.max(0, xp), level = Math.floor((1 + Math.sqrt(1 + (8 * x) / 100)) / 2), base = 50 * level * (level - 1);
  return { level, into: x - base, need: level * 100 };
}
