// Run: npx tsx src/lib/planner.check.ts — Planner periods, metrics, gifts, tree.
import assert from 'node:assert/strict';
import type { AppData } from './types';
import { defaultGoals, dayCompletion, giftStatus, goalProgressFor, goalValue, logWater, monthEnd, overallProgress, periodDays, treeStage, weekKeyOf } from './planner';

const base: AppData = {
  tasks: [
    { id: 't1', title: 'Run', priority: 'Medium', type: 'single', completions: ['2026-12-21'], createdAt: '2026-12-20T09:00:00.000Z', date: '2026-12-21' },
    { id: 't2', title: 'Read', priority: 'Easy', type: 'single', completions: [], createdAt: '2026-12-20T09:00:00.000Z', date: '2026-12-21' },
  ],
  noteBoards: [], userStats: { xp: 0 }, savedLinks: [], journalEntries: [],
  logTrackers: [{ id: 'water', name: 'Water', unit: 'ml', logs: [{ id: 'w1', date: '2026-12-21', value: 1000 }] }],
  fitnessDays: { '2026-12-21': { meals: [], activities: [{ id: 'a', name: 'Gym', minutes: 60, kcal: 400, stepBased: false }] } },
  planner: { goals: defaultGoals(), gifts: [], books: [{ id: 'b1', title: 'Dune', status: 'finished', finishedAt: '2026-12-21T12:00:00.000Z' }] },
};

assert.equal(weekKeyOf('2026-12-22'), '2026-12-21', 'Tuesday -> Monday');
assert.equal(weekKeyOf('2026-12-20'), '2026-12-14', 'Sunday -> previous Monday');
assert.equal(monthEnd('2027-02'), '2027-02-28');
assert.equal(periodDays('week', '2026-12-21').length, 7);
assert.equal(periodDays('month', '2027-02').length, 28);

assert.equal(goalValue(base, defaultGoals()[0], '2026-12-21', '2026-12-21'), 1000, 'water sum');
assert.equal(goalValue(base, defaultGoals()[1], '2026-12-21', '2026-12-21'), 1, 'gym days');
assert.equal(goalValue(base, defaultGoals()[2], '2026-12-21', '2026-12-21'), 50, 'tasks %');
assert.equal(goalValue(base, defaultGoals()[3], '2026-12-21', '2026-12-21'), 1, 'books finished');
assert.equal(dayCompletion(base, '2026-12-21'), 50);
assert.equal(dayCompletion(base, '2026-12-22'), null, 'no tasks that day');

const water = goalProgressFor({ ...base, logTrackers: [{ ...base.logTrackers[0], logs: [{ id: 'w', date: '2026-12-21', value: 10500 }] }] }, defaultGoals()[0], 'week', '2026-12-21');
assert.equal(water.met, true, 'weekly water target met');
assert.equal(water.pct, 1);

const gift = { id: 'g1', period: 'week' as const, periodKey: '2026-12-21', goalId: 'goal-water', text: 'A milkshake' };
assert.equal(giftStatus({ ...base, planner: { ...base.planner!, gifts: [gift] } }, gift), 'pending');
assert.equal(giftStatus({ ...base, logTrackers: [{ ...base.logTrackers[0], logs: [{ id: 'w', date: '2026-12-21', value: 10500 }] }], planner: { ...base.planner!, gifts: [gift] } }, gift), 'earned');
const claimedGift = { ...gift, claimedAt: '2026-12-22T00:00:00.000Z' };
assert.equal(giftStatus({ ...base, planner: { ...base.planner!, gifts: [claimedGift] } }, claimedGift), 'claimed');

assert.equal(treeStage(0), 'seed'); assert.equal(treeStage(0.5), 'sapling'); assert.equal(treeStage(1), 'blooming');
assert.ok(overallProgress(base, '2026-12-22') > 0 && overallProgress(base, '2026-12-22') <= 1);

const logged = logWater(base, 250, '2026-12-22', () => 'x');
assert.equal(logged.logTrackers[0].logs.find(l => l.date === '2026-12-22')?.value, 250, 'quick-log creates entry');
assert.equal(logWater(logged, 250, '2026-12-22', () => 'x').logTrackers[0].logs.find(l => l.date === '2026-12-22')?.value, 500, 'quick-log sums same day');

console.log('planner.check: ok');

// Calendar events
import { CAL_START_HOUR, clampEvent, eventsOn, weekDays, fmtTime } from './planner';
const evData: AppData = { ...base, planner: { ...base.planner!, events: [{ id: 'e1', title: 'Deep work', date: '2026-12-21', startMin: 540, endMin: 600, kind: 'block' }, { id: 'e2', title: 'Lunch', date: '2026-12-21', startMin: 780, endMin: 840, kind: 'event' }] } };
assert.equal(eventsOn(evData, '2026-12-21').length, 2);
assert.equal(eventsOn(evData, '2026-12-22').length, 0);
assert.equal(weekDays('2026-12-21').length, 7);
assert.equal(weekDays('2026-12-21')[6], '2026-12-27');
assert.equal(fmtTime(540), '09:00');
assert.equal(clampEvent({ id: 'x', title: 'Late', date: '2026-12-21', startMin: 23 * 60 + 30, endMin: 0, kind: 'event' }).endMin, 23 * 60 + 15, 'clamped to cal end');
assert.ok(CAL_START_HOUR < 23);
console.log('planner calendar checks: ok');
