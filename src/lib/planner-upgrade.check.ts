// Run: npx tsx src/lib/planner-upgrade.check.ts
import assert from 'node:assert/strict';
import { addDays } from './fitness';
import { giftStatus } from './planner';
import { habitBook, setGoals, setWaterTarget, waterTargetMl, waterTargetOn, yearGoalProgress } from './planner-habits';
import { firstName, levelOf, openPlanner } from './planner-upgrade';
import type { AppData, PlannerState } from './types';
const T = '2026-12-27', back = (n: number) => addDays(T, -n);
const logs = (n: number, value: number, from = 0) => Array.from({ length: n }, (_, i) => ({ id: `l${i}`, date: back(i + from), value }));
const doc = (planner?: PlannerState): AppData => ({
  tasks: [], noteBoards: [], userStats: { xp: 0 }, savedLinks: [], journalEntries: [], planner,
  logTrackers: [{ id: 'w', name: 'Water', unit: 'ml', logs: logs(20, 1600, 1) }, { id: 'kg', name: 'Weight', unit: 'kg', goal: 80, logs: logs(1, 90) }],
});
const OLD: PlannerState = { goals: [{ id: 'goal-water', kind: 'water', label: 'Water', weeklyTarget: 10500, monthlyTarget: 42000 }], gifts: [], books: [] };
const open = (p?: PlannerState, day = T): AppData => { const d = doc(p); return { ...d, planner: openPlanner(d, day) }; };

// Saved at the old defaults: 3 L from today, and not one past day changes.
const before = habitBook(doc({ ...OLD, habits: [{ id: 'habit-water', name: 'Drink water', color: '#000', source: 'water' }] }), T);
const d = open({ ...OLD, habits: [{ id: 'habit-water', name: 'Drink water', color: '#000', source: 'water' }] }), after = habitBook(d, T);
assert.equal(before.streak, 20);
assert.deepEqual([after.streak, after.best, after.passes], [before.streak, before.best, before.passes], 'streak and passes survive');
for (let i = 1; i < 25; i++) assert.deepEqual([after.state(back(i)), after.count(back(i))], [before.state(back(i)), before.count(back(i))]);
assert.deepEqual([waterTargetMl(d), waterTargetOn(d, T), waterTargetOn(d, back(1))], [3000, 3000, 1500]);
assert.deepEqual(d.planner!.supplements!.map(s => s.name), ['Omega 3', 'Creatine', 'Whey protein', 'Magnesium']);
assert.ok(d.planner!.supplements!.every(s => s.since === T && !s.dose), 'from today, no dose suggested');
assert.equal(openPlanner(d, addDays(T, 5)), d.planner, 'runs once');
assert.deepEqual(open(OLD).planner, open(OLD).planner, 'same every render');

// A gift earned last week under the old target stays earned.
const gift = { id: 'g', period: 'week' as const, periodKey: '2026-12-14', goalId: 'goal-water', text: 'x' };
assert.equal(giftStatus(open({ ...OLD, gifts: [gift] }), gift), 'earned');

// Never opened, and never kept.
assert.equal(waterTargetMl(open()), 3000); assert.equal(waterTargetOn(open(), back(1)), 1500);
assert.ok(open().planner!.goals.some(g => g.kind === 'weight' && g.monthlyTarget === 80));

// Later choices stay: a removed supplement, 2 L, no year goals.
const edited = { ...setWaterTarget(d.planner!, 2000, T), supplements: [], yearGoals: [] };
assert.equal(openPlanner({ ...d, planner: edited }, addDays(T, 1)), edited);
assert.equal(waterTargetOn({ ...d, planner: edited }, back(1)), 1500, 'the first old target wins for earlier days');
// Nothing is doubled; a higher target is left alone.
const own = open({ ...OLD, goals: [{ ...OLD.goals[0], weeklyTarget: 24500 }], supplements: [{ id: 'm', name: 'MAGNESIUM glycinate', slot: 'night', color: '#000', since: back(9) }], habits: [{ id: 'z', name: 'Gym', color: '#000', source: 'gym' }] });
assert.equal(waterTargetMl(own), 3500);
assert.equal(own.planner!.supplements!.filter(s => /magn/i.test(s.name)).length, 1);
assert.equal(own.planner!.habits!.filter(h => h.source === 'gym').length, 1);

// A habit with set days isn't missed on the others, but still counts when done.
const mwf = doc({ ...OLD, habits: [{ id: 'x', name: 'X', color: '#000', source: 'manual', days: [0] }], habitTicks: { [back(1)]: ['x'], [back(6)]: ['x'] } });
const b = habitBook(mwf, T);
assert.deepEqual([b.count(back(2)).due, b.count(back(1)), b.habits[0].streak], [0, { done: 1, due: 1 }, 2]);

// A habit added today over old data: its streak is the real run up to today, not every day it was ever done.
const late = doc({ ...OLD, habits: [{ id: 'x', name: 'X', color: '#000', source: 'manual', since: T }], habitTicks: { [back(1)]: ['x'], [back(2)]: ['x'], [back(9)]: ['x'] } });
assert.equal(habitBook(late, T).habits[0].streak, 2);
assert.equal(habitBook(late, T).firstDay, T);

// Changing the water goal from the settings page leaves past days on their old target too.
const g0 = d.planner!, cut = setGoals({ ...g0, waterBefore: [] }, g0.goals.filter(g => g.kind !== 'water').concat({ id: 'n', kind: 'water', label: 'W', weeklyTarget: 28000 }), T);
assert.deepEqual([waterTargetOn({ ...d, planner: cut }, back(1)), waterTargetOn({ ...d, planner: cut }, T)], [3000, 4000]);

// Year goals read live numbers.
const kg = d.planner!.yearGoals!.find(g => g.type === 'weight')!;
assert.equal(yearGoalProgress(kg, after, d).pct, 0);
assert.equal(yearGoalProgress(kg, after, { ...d, logTrackers: [{ ...d.logTrackers[1], logs: logs(1, 85) }] }).pct, .5);

assert.deepEqual(['Rahul Pandey', 'rahul.pandey', 'rahul_p92', 'asha@x.com', '', undefined].map(firstName), ['Rahul', 'Rahul', 'Rahul', 'Asha', '', '']);
assert.deepEqual([0, 99, 100, 299, 300].map(x => levelOf(x).level), [1, 1, 2, 2, 3]);
assert.deepEqual(levelOf(125), { level: 2, into: 25, need: 200 });
// Version 4, for the account that asked for it only.
const J = '2027-01-01';
const saved3: PlannerState = { ...d.planner!, v: 3, habits: [...d.planner!.habits!, { id: 'habit-journal', name: 'Journal', color: '#000', source: 'journal' }] };
const theirs = openPlanner(doc(saved3), J, 'Shivangi');
assert.deepEqual([theirs.habits, theirs.supplements, theirs.goals], [saved3.habits, saved3.supplements, saved3.goals], 'others keep what they had');
const v4 = openPlanner(doc(saved3), J, 'Rahul'), by = (id: string) => v4.habits!.find(h => h.id === id)!;
assert.deepEqual([by('habit-workout').perWeek, by('habit-workout').days, by('habit-journal').removedOn, by('habit-plants').every], [4, undefined, J, 3]);
assert.equal(by('habit-food').source, 'food');
assert.deepEqual(v4.supplements!.filter(s => s.optional).map(s => s.name), ['Omega 3', 'Magnesium']);
assert.deepEqual(openPlanner(doc(saved3), J, 'Rahul'), v4, 'same every render');
assert.equal(openPlanner({ ...doc(saved3), planner: v4 }, J, 'Rahul'), v4, 'runs once');
// A version 3 planner keeps what was changed after that upgrade.
const chose: PlannerState = { ...setWaterTarget(d.planner!, 2000, T), v: 3, supplements: d.planner!.supplements!.map(s => ({ ...s, removedOn: J })), yearGoals: [] };
for (const who of ['Shivangi', 'Rahul']) {
  const p = openPlanner(doc(chose), J, who);
  assert.equal(waterTargetMl({ ...doc(), planner: p }), 2000);
  assert.deepEqual([p.supplements!.length, p.supplements!.every(s => s.removedOn === J), p.yearGoals], [4, true, []]);
}
console.log('planner-upgrade: ok');
