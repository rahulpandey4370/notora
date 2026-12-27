// Run: npx tsx src/lib/planner.check.ts — Planner periods, metrics, gifts, tree.
import assert from 'node:assert/strict';
import type { AppData } from './types';
import { climbStage, defaultGoals, dayCompletion, giftStatus, goalProgressFor, goalValue, logWater, monthEnd, overallProgress, periodDays, treeStage, weekKeyOf } from './planner';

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

const water = goalProgressFor({ ...base, logTrackers: [{ ...base.logTrackers[0], logs: [{ id: 'w', date: '2026-12-21', value: 21000 }] }] }, defaultGoals()[0], 'week', '2026-12-21');
assert.equal(water.met, true, 'weekly water target met');
assert.equal(water.pct, 1);

const gift = { id: 'g1', period: 'week' as const, periodKey: '2026-12-21', goalId: 'goal-water', text: 'A milkshake' };
assert.equal(giftStatus({ ...base, planner: { ...base.planner!, gifts: [gift] } }, gift), 'pending');
assert.equal(giftStatus({ ...base, logTrackers: [{ ...base.logTrackers[0], logs: [{ id: 'w', date: '2026-12-21', value: 21000 }] }], planner: { ...base.planner!, gifts: [gift] } }, gift), 'earned');
const claimedGift = { ...gift, claimedAt: '2026-12-22T00:00:00.000Z' };
assert.equal(giftStatus({ ...base, planner: { ...base.planner!, gifts: [claimedGift] } }, claimedGift), 'claimed');

assert.deepEqual([0, .25, .5, .75, 1].map(climbStage), ['base camp', 'camp one', 'camp two', 'high camp', 'summit']);
assert.equal(treeStage(0), 'seed'); assert.equal(treeStage(0.5), 'sapling'); assert.equal(treeStage(1), 'blooming');
assert.ok(overallProgress(base, '2026-12-22') > 0 && overallProgress(base, '2026-12-22') <= 1);

const logged = logWater(base, 250, '2026-12-22', () => 'x');
assert.equal(logged.logTrackers[0].logs.find(l => l.date === '2026-12-22')?.value, 250, 'quick-log creates entry');
assert.equal(logWater(logged, 250, '2026-12-22', () => 'x').logTrackers[0].logs.find(l => l.date === '2026-12-22')?.value, 500, 'quick-log sums same day');

console.log('planner.check: ok');

// Weight counts down to its target and is full once met (it used to read 0 at the target).
import { goalProgress, setWater, waterOn, clampEvent, dowOf, eventsOn, fmtTime, layoutDay, moveEvent, weekDays } from './planner';
import type { PlannerEvent } from './types';
assert.equal(goalProgress(70, 70, 'weight'), 1);
assert.equal(goalProgress(68, 70, 'weight'), 1);
assert.ok(goalProgress(80, 70, 'weight') > 0.8 && goalProgress(80, 70, 'weight') < 1);
assert.equal(goalProgress(0, 70, 'weight'), 0, 'no reading');

// Water goes to the tracker the goal points at, can be taken back, and never goes below 0.
const other: AppData = { ...base, logTrackers: [...base.logTrackers, { id: 'bottle', name: 'Bottle', unit: 'ml', logs: [] }], planner: { ...base.planner!, goals: [{ ...defaultGoals()[0], trackerId: 'bottle' }] } };
const poured = logWater(other, 250, '2026-12-22', () => 'x');
assert.equal(poured.logTrackers[1].logs[0].value, 250);
assert.equal(poured.logTrackers[0].logs.length, 1, 'the Water tracker is untouched');
assert.equal(waterOn(logWater(poured, -400, '2026-12-22', () => 'x'), '2026-12-22'), 0);
assert.equal(waterOn(setWater(poured, 900, '2026-12-22', () => 'x'), '2026-12-22'), 900);

// Calendar events
const ev = (p: Partial<PlannerEvent>): PlannerEvent => ({ id: 'e', title: 'E', date: '2026-12-21', startMin: 540, endMin: 600, kind: 'event', ...p });
const evs = [ev({ id: 'b', startMin: 780, endMin: 840 }), ev({ id: 'a' })];
assert.deepEqual(eventsOn(evs, '2026-12-21').map(e => e.id), ['a', 'b']);
assert.equal(eventsOn(evs, '2026-12-22').length, 0);
assert.equal(eventsOn(undefined, '2026-12-22').length, 0);
assert.equal(weekDays('2026-12-21')[6], '2026-12-27');
assert.equal(dowOf('2026-12-21'), 0); assert.equal(dowOf('2026-12-27'), 6);
assert.equal(fmtTime(540), '09:00');
assert.deepEqual([clampEvent(ev({ startMin: 1430, endMin: 0 })).startMin, clampEvent(ev({ startMin: 1430, endMin: 0 })).endMin], [1425, 1440], 'stays inside the day');

const gym = ev({ id: 'gym', repeat: [0, 2, 4] });
assert.equal(eventsOn([gym], '2026-12-23')[0].date, '2026-12-23', 'Wednesday');
assert.equal(eventsOn([gym], '2026-12-22').length, 0, 'not Tuesday');
assert.equal(eventsOn([gym], '2026-12-18').length, 0, 'not before it starts');
const movedOne = moveEvent([gym], 'gym', '2026-12-23', '2026-12-24', 600, () => 'new');
assert.equal(eventsOn(movedOne, '2026-12-23').length, 0, 'that day moved');
assert.deepEqual(eventsOn(movedOne, '2026-12-24').map(e => [e.id, e.startMin, e.endMin]), [['new', 600, 660]]);
assert.equal(eventsOn(movedOne, '2026-12-25')[0].id, 'gym', 'the other days stay');
assert.equal(moveEvent([ev({})], 'e', '2026-12-21', '2026-12-22', 1430, () => 'n')[0].endMin, 1440, 'a move keeps its length inside the day');

const lay = layoutDay([ev({ id: '1' }), ev({ id: '2', startMin: 570, endMin: 630 }), ev({ id: '3', startMin: 600, endMin: 660 }), ev({ id: '4', startMin: 700, endMin: 760 })]);
assert.deepEqual([lay.get('1'), lay.get('2'), lay.get('3'), lay.get('4')], [{ col: 0, cols: 2 }, { col: 1, cols: 2 }, { col: 0, cols: 2 }, { col: 0, cols: 1 }]);
console.log('planner calendar checks: ok');
