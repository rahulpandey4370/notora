// Run: npx tsx src/lib/planner-habits.check.ts
import assert from 'node:assert/strict';
import { addDays } from './fitness';
import { habitBook, dayProgress, moodOn, nextMark, reviewWeek, setSleep, slipped, toggleDose, toggleHabit, coverDay, weekNumbers, yearGoalProgress } from './planner-habits';
import type { AppData, PlannerState } from './types';
const T = '2026-12-26';
const back = (n: number) => addDays(T, -n);
const doc = (p: Partial<PlannerState>, more: Partial<AppData> = {}): AppData => ({
  tasks: [], noteBoards: [], userStats: { xp: 0 }, savedLinks: [], journalEntries: [], logTrackers: [],
  planner: { goals: [], gifts: [], books: [], ...p }, ...more,
});
const h = { id: 'h', name: 'Stretch', color: '#000', source: 'manual' as const };
const ticks = (...ago: number[]) => Object.fromEntries(ago.map(n => [back(n), ['h']]));

// A document from before these fields opens: starter habits, no ticks, no passes.
const old = habitBook(doc({}), T);
assert.deepEqual([old.habits.map(x => x.habit.id), old.streak, old.passes], [['habit-water', 'habit-journal'], 0, 0]);
assert.equal(habitBook({ ...doc({}), planner: undefined }, T).habits.length, 2);

// Reaching the water target ticks the habit by itself.
const water = (ml: number) => doc({}, { logTrackers: [{ id: 'w', name: 'Water', unit: 'ml', logs: [{ id: '1', date: T, value: ml }] }] });
assert.equal(habitBook(water(2999), T).habits[0].doneToday, false);
assert.equal(habitBook(water(3000), T).habits[0].doneToday, true);

// Four days, a miss, a day: the streak is 1; covering the miss makes it 5, not 6.
const missed = doc({ habits: [h], habitTicks: ticks(0, 2, 3, 4, 5) });
assert.equal(habitBook(missed, T).streak, 1);
assert.equal(habitBook(missed, T).state(back(1)), 'missed');
const covered = habitBook({ ...missed, planner: { ...missed.planner!, restDays: [back(1)] } }, T);
assert.deepEqual([covered.streak, covered.habits[0].streak, covered.state(back(1))], [5, 5, 'rest']);
// Today not done yet doesn't break anything.
assert.equal(habitBook(doc({ habits: [h], habitTicks: ticks(1, 2, 3) }), T).streak, 3);

// Seven in a row earn a pass; at most three are held.
assert.equal(habitBook(doc({ habits: [h], habitTicks: ticks(0, 1, 2, 3, 4, 5) }), T).passes, 0);
assert.equal(habitBook(doc({ habits: [h], habitTicks: ticks(0, 1, 2, 3, 4, 5, 6) }), T).passes, 1);
assert.equal(habitBook(doc({ habits: [h], habitTicks: ticks(...Array.from({ length: 40 }, (_, i) => i)) }), T).passes, 3);
// Spending one: on a miss only, only with a pass in hand, and an old day doesn't mint extra passes.
const seven = doc({ habits: [h], habitTicks: ticks(0, 1, 2, 3, 4, 5, 6, 8, 9) });
const b7 = habitBook(seven, T);
assert.equal(b7.passes, 1);
assert.equal(coverDay(seven.planner!, b7, back(3)), seven.planner, 'a done day is not covered');
const spent = coverDay(seven.planner!, b7, back(7));
assert.deepEqual(spent.restDays, [back(7)]);
const after = habitBook({ ...seven, planner: spent }, T);
assert.deepEqual([after.passes, after.streak], [0, 9]);
assert.equal(coverDay(missed.planner!, habitBook(missed, T), back(1)), missed.planner, 'no pass, no cover');

// Removing a habit leaves earlier days as they were.
const removed = habitBook(doc({ habits: [{ ...h, removedOn: T }], habitTicks: ticks(1, 2) }), T);
assert.deepEqual([removed.habits.length, removed.state(back(1))], [0, 'done']);

// Ticking pays XP and unticking takes it back.
const on = toggleHabit(missed, missed.planner!, 'h', back(1));
assert.equal(on.userStats.xp, 10);
assert.equal(toggleHabit(on, on.planner!, 'h', back(1)).userStats.xp, 0);

// Supplements: stock follows, undo restores, and a day off isn't a miss.
const sup = { id: 's', name: 'Vitamin D', slot: 'morning' as const, color: '#000', since: back(9), stock: 1 };
const p0 = doc({ supplements: [sup], habits: [{ id: 'x', name: 'Supplements', color: '#000', source: 'supplements' }] }).planner!;
const p1 = toggleDose(p0, 's', T);
assert.equal(p1.supplements![0].stock, 0);
assert.equal(habitBook(doc(p1), T).habits[0].doneToday, true);
assert.equal(toggleDose(p1, 's', T).supplements![0].stock, 1);
const satOnly = habitBook(doc({ ...p1, supplements: [{ ...sup, days: [5] }] }), T); // 26 Dec 2026 is a Saturday
assert.equal(satOnly.count(back(1)).due, 0);

// Goals count themselves, from their start day.
const g = { id: 'g', title: 'Stretch 10 days', color: '#000', type: 'habit' as const, habitId: 'h', target: 10, from: back(3) };
assert.deepEqual(yearGoalProgress(g, habitBook(missed, T)), { value: 3, target: 10, pct: 0.3 });
assert.equal(yearGoalProgress(g, habitBook(doc({ habits: [{ ...h, removedOn: T }], habitTicks: ticks(1, 2) }), T)).value, 2, 'removing the habit keeps the count');
assert.equal(yearGoalProgress({ ...g, type: 'milestones', milestones: [] }, old).pct, 0, 'no milestones is not NaN');

// Day card and review.
assert.equal(dayProgress(doc({ habits: [h], habitTicks: ticks(0) }), habitBook(doc({ habits: [h], habitTicks: ticks(0) }), T), T), 1);
assert.equal(moodOn(doc({}, { journalEntries: [{ id: 'j', date: `${T}T06:00:00.000Z`, content: '', mood: 'Happy' }] }), T), 4);
const slept = setSleep(doc({}), 7.5, T, () => 'n');
assert.equal(weekNumbers(slept, habitBook(slept, T), '2026-12-21', T).sleep, 7.5);
const synced = doc({}, { logTrackers: [{ id: 'z', name: 'Sleep', unit: 'hours', healthMetric: 'sleep', logs: [{ id: `fitbit-sleep-${T}`, date: T, value: 6 }] }] });
assert.equal(setSleep(synced, 9, T, () => 'n'), synced, 'Fitbit sleep is not overwritten');
assert.equal(reviewWeek(undefined, '2026-12-27'), '2026-12-21', 'Sunday reviews its own week');
assert.equal(reviewWeek(undefined, '2026-12-28'), '2026-12-21', 'Monday still offers last week');
assert.equal(nextMark(6), 7); assert.equal(nextMark(400), 730);
assert.deepEqual(slipped({ id: 'a', name: 'No sugar', since: back(13), best: 9 }, T), { id: 'a', name: 'No sugar', since: T, best: 13 });
console.log('planner-habits: ok');
