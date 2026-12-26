// Run: npx tsx src/lib/planner-parse.check.ts
import assert from 'node:assert/strict';
import { parseLine } from './planner-parse';
const T = '2026-12-17'; // a Thursday
const eq = (line: string, want: object) => assert.deepEqual(parseLine(line, T), want, line);
const ev = (title: string, date: string, h: number, len = 60, extra = {}) => ({ title, date, kind: 'event', startMin: h * 60, endMin: h * 60 + len, ...extra });
eq('dentist tue 4pm', ev('dentist', '2026-12-22', 16));
eq('Pickle ball fri 12', ev('Pickle ball', '2026-12-18', 12));
eq('gym every mon wed fri 7am', ev('gym', '2026-12-18', 7, 60, { repeat: [0, 2, 4] }));
eq('walk every day 6pm', ev('walk', T, 18, 60, { repeat: [0, 1, 2, 3, 4, 5, 6] }));
eq('run 7am for 45 min', ev('run', T, 7, 45));
eq('date night sat 7:30pm', ev('date night', '2026-12-19', 19.5));
eq('call Mom sat 10am', ev('call Mom', '2026-12-19', 10));
eq('Call the bank tomorrow 4pm', ev('Call the bank', '2026-12-18', 16));
eq('standup 9-10am', ev('standup', T, 9));
eq('lunch 11-1pm', ev('lunch', T, 11, 120));
eq('meeting at 3', ev('meeting', T, 15));
eq('lunch with Sam noon', ev('lunch with Sam', T, 12));
eq("mom's birthday jan 20", { title: "mom's birthday", date: '2027-01-20', kind: 'event', allDay: true });
eq('water plants every sunday', { title: 'water plants', date: '2026-12-20', kind: 'event', allDay: true, repeat: [6] });
// Tasks: nothing here may be mistaken for a day or a time.
for (const line of ['buy flowers', 'buy sun cream', 'sit down', 'buy 12 eggs', 'pay for parking', 'read 1984', 'chapters 3-4', 'march for climate', 'may call Sam'])
  eq(line, { title: line, date: T, kind: 'task' });
eq('renew passport tomorrow', { title: 'renew passport', date: '2026-12-18', kind: 'task' });
eq('rent 1 jan', { title: 'rent', date: '2027-01-01', kind: 'task' });
eq('party feb 30', { title: 'party feb 30', date: T, kind: 'task' });
eq('stretch daily', { title: 'stretch', date: T, kind: 'task', repeat: [0, 1, 2, 3, 4, 5, 6] });
assert.equal(parseLine('   ', T), null);
assert.equal(parseLine('late 11:30pm for 2h', T)!.endMin, 1440, 'stays inside the day');
console.log('planner-parse: ok');
