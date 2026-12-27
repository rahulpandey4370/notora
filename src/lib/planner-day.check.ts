// Run: npx tsx src/lib/planner-day.check.ts
import assert from 'node:assert/strict';
import { DAY_END, freeTime, planDay } from './planner-day';
import { addEntry, fillJar, monthMoney, startMoney, toggleNoSpend } from './planner-money';
import type { PlannerEvent, Task } from './types';
const ev = (title: string, startMin: number, endMin: number, more: Partial<PlannerEvent> = {}): PlannerEvent => ({ id: title, title, date: 'd', startMin, endMin, kind: 'event', ...more });
const task = (title: string, priority: Task['priority']): Task => ({ id: title, title, priority, type: 'single', completions: [], createdAt: '' });

assert.deepEqual(freeTime([ev('b', 600, 660), ev('a', 540, 620), ev('all', 0, 60, { allDay: true })], 480, 720), [{ from: 480, to: 540 }, { from: 660, to: 720 }], 'overlaps merge, all-day is ignored');

const events = [ev('Call', 600, 660)];
const p = planDay({ tasks: [task('Mail', 'Easy'), task('Report', 'Hard')], top3: ['Pay rent'], events, nowMin: 541 });
assert.deepEqual(p.blocks.map(b => b.title)[0], 'Mail', 'a small gap takes what fits it');
assert.equal(p.left.length, 0);
for (const plan of [p, planDay({ tasks: Array.from({ length: 30 }, (_, i) => task(`T${i}`, 'Hard')), events, nowMin: 600, sleep: 5 })]) {
  const all = [...plan.blocks, ...events].sort((a, b) => a.startMin - b.startMin);
  all.forEach((b, i) => { if (i) assert.ok(b.startMin >= all[i - 1].endMin, 'nothing overlaps'); assert.ok(b.endMin <= DAY_END); });
}
const busy = planDay({ tasks: Array.from({ length: 30 }, (_, i) => task(`T${i}`, 'Hard')), events, nowMin: 600, sleep: 5 });
assert.ok(busy.tired && busy.left.length > 0 && busy.blocks.every(b => b.endMin - b.startMin <= 45), 'a short night means shorter sessions; the rest is named');
assert.equal(busy.blocks.length + busy.left.length, 30);
assert.deepEqual(planDay({ tasks: [task('Call', 'Easy')], events, nowMin: 480 }).blocks, [], 'already on the calendar');
assert.equal(planDay({ tasks: [task('Pay rent', 'Hard')], top3: ['pay rent'], events, nowMin: 480 }).blocks.length, 1, 'top three and task are one thing');
assert.equal(planDay({ tasks: [], wishes: [{ title: 'Walk', minutes: 20, after: 1050, why: '' }], events, nowMin: 480 }).blocks[0].startMin, 1050);
assert.deepEqual(planDay({ tasks: [task('X', 'Easy')], events: [], nowMin: 1400 }), { blocks: [], left: ['X'], tired: false }, 'too late today');

let m = toggleNoSpend(startMoney(), '2027-01-02');
assert.deepEqual(m.noSpend, ['2027-01-02']);
m = addEntry(addEntry(m, { id: '1', date: '2027-01-02', name: 'Lunch', amount: 300, category: 'Food' }), { id: '2', date: '2027-01-01', name: 'Salary', amount: 1000 });
assert.deepEqual(m.noSpend, [], 'spending clears the mark'); assert.equal(toggleNoSpend(m, '2027-01-02'), m);
const jan = monthMoney(m, '2027-01');
assert.deepEqual([jan.into, jan.out, jan.left, jan.spent.get('Food'), monthMoney(m, '2027-02').into], [1000, 300, 700, 300, 0]);
assert.equal(fillJar(fillJar(m, 50), -80).jar.saved, 0);
console.log('planner-day: ok');
