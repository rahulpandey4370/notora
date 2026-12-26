process.env.TZ = 'Asia/Kolkata';
import assert from 'node:assert/strict';
import { greeting, moonOn, moonPath, motivate, skyAt, sunTimes, TYPICAL_SUN, drive } from './sky';

const near = (a: number, h: number, m: number, slack = 5) => assert.ok(Math.abs(a * 60 - (h * 60 + m)) <= slack, `${(a * 60).toFixed(0)} min vs ${h}:${m}`);
// Equinox at the equator on the zone's own meridian: about 6 and 18, whatever the formula's details.
const eq = sunTimes({ lat: 0, lon: 82.5 }, new Date(2027, 2, 20, 12))!; near(eq.rise, 6, 4, 6); near(eq.set, 18, 11, 6);
// Bengaluru: late December days run about 11 h 22 min, late June about 12 h 53 min.
const blr = { lat: 12.97, lon: 77.59 };
const win = sunTimes(blr, new Date(2026, 11, 26, 12))!, sum = sunTimes(blr, new Date(2026, 5, 21, 12))!;
near(win.rise, 6, 39); near(win.set, 18, 0); near(sum.rise, 5, 54); near(sum.set, 18, 48);
assert.equal(sunTimes({ lat: 80, lon: 82.5 }, new Date(2026, 11, 26)), null, 'polar night');
assert.equal(sunTimes({ lat: 40, lon: -74 }, new Date(2026, 11, 26)), null, 'a place that does not match the clock');

// Known moons: full 2024-01-25 17:54 UTC, new 2024-04-08 18:21 UTC, first quarter 2024-01-18 03:53 UTC.
assert.equal(moonOn(new Date('2024-01-25T17:54Z')).name, 'Full moon');
assert.equal(moonOn(new Date('2024-04-08T18:21Z')).name, 'New moon');
assert.equal(moonOn(new Date('2024-01-18T03:53Z')).name, 'First quarter');
assert.equal(moonOn(new Date('2024-01-15T12:00Z')).name, 'Waxing crescent'); assert.equal(moonOn(new Date('2024-01-30T00:00Z')).name, 'Waning gibbous');
assert.ok(moonOn(new Date('2024-01-25T17:54Z')).lit > .98 && moonOn(new Date('2024-04-08T18:21Z')).lit < .02);
assert.match(moonPath(.1, 20), /0 0 1 0 20 .* 0 0 0 0 -20Z/, 'waxing crescent: lit right, edge curves back');
assert.match(moonPath(.4, 20), /0 0 1 0 20 .* 0 0 1 0 -20Z/, 'waxing gibbous: edge bulges left');
assert.match(moonPath(.9, 20), /0 0 0 0 20 .* 0 0 1 0 -20Z/, 'waning crescent: lit left');

const parts = (h: number) => skyAt(h, TYPICAL_SUN);
assert.deepEqual([2, 6.3, 12, 18, 22].map(h => parts(h).part), ['night', 'dawn', 'day', 'dusk', 'night']);
assert.equal(parts(0).night, 1); assert.equal(parts(12).night, 0); assert.equal(parts(23.99).night, 1);
assert.ok(parts(22).dark && !parts(12).dark && parts(18.3).dark);
for (let h = 0; h < 24; h += .1) assert.ok(parts(h).colors.every(c => /^#[0-9a-f]{6}$/.test(c)), `colours at ${h}`);
for (let h = 0; h < 24; h += .1) assert.ok(skyAt(h, TYPICAL_SUN, true).dark, `Summit sky takes white text at ${h}`);

for (const part of ['night', 'dawn', 'day', 'dusk'] as const) for (const hour of [2, 22]) for (const pct of [0, .3, .6, 1]) for (const kept of [true, false]) for (let day = 0; day < 6; day++)
  for (const say of [motivate, drive]) assert.ok(say(part, { hour, pct, kept, streak: 0, habitsLeft: 0, late: 0, day }), 'always has a line');
assert.match(motivate('dusk', { hour: 18, pct: .2, kept: false, streak: 3, habitsLeft: 1, late: 0, day: 0 }), /^1 habit left/);
assert.equal(greeting(2), 'Still up'); assert.equal(greeting(17), 'Good evening');
console.log('sky: ok');
