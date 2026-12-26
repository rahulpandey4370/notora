/** The Planner's sky: sun times for a place, moon phase for a date, colours for a time of day, and a line to go with it. */
export type SunTimes = { rise: number; set: number };
/** Used for the look of the sky until a place is known; never shown as times. */
export const TYPICAL_SUN: SunTimes = { rise: 6.25, set: 18.25 };

const rad = Math.PI / 180;
/** Sunrise and sunset in local hours (NOAA's short formula, good to a couple of minutes). Null in a polar day or night, or when the place doesn't fit the clock's time zone. */
export function sunTimes(place: { lat: number; lon: number }, now: Date): SunTimes | null {
  const day = Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(now.getFullYear(), 0, 1)) / 864e5);
  const g = (2 * Math.PI / 365) * day;
  const eq = 229.18 * (.000075 + .001868 * Math.cos(g) - .032077 * Math.sin(g) - .014615 * Math.cos(2 * g) - .040849 * Math.sin(2 * g));
  const decl = .006918 - .399912 * Math.cos(g) + .070257 * Math.sin(g) - .006758 * Math.cos(2 * g) + .000907 * Math.sin(2 * g) - .002697 * Math.cos(3 * g) + .00148 * Math.sin(3 * g);
  const cos = Math.cos(90.833 * rad) / (Math.cos(place.lat * rad) * Math.cos(decl)) - Math.tan(place.lat * rad) * Math.tan(decl);
  if (!(Math.abs(cos) <= 1)) return null;
  const half = Math.acos(cos) / rad, noon = 720 - 4 * place.lon - eq - now.getTimezoneOffset();
  const rise = (noon - 4 * half) / 60, set = (noon + 4 * half) / 60;
  return rise >= 0 && set <= 24 ? { rise, set } : null;
}

const MOONS = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];
/** phase: 0 new, .5 full. lit: share of the face in light. */
export function moonOn(now: Date): { phase: number; lit: number; name: string } {
  const days = (now.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 864e5, phase = (((days / 29.530588853) % 1) + 1) % 1;
  // New, full and the quarters get about a day either side; the rest is crescent or gibbous.
  const q = phase * 4, near = Math.round(q);
  return { phase, lit: (1 - Math.cos(2 * Math.PI * phase)) / 2, name: Math.abs(q - near) < .14 ? MOONS[(near * 2) % 8] : MOONS[Math.floor(q) * 2 + 1] };
}
/** The lit part of a moon of radius r, as an SVG path (northern view: a waxing moon is lit on the right). */
export function moonPath(phase: number, r: number): string {
  const waxing = phase <= .5, p = waxing ? phase : 1 - phase, rx = Math.abs(Math.cos(2 * Math.PI * p)) * r, limb = waxing ? 1 : 0;
  return `M0 ${-r} A${r} ${r} 0 0 ${limb} 0 ${r} A${rx.toFixed(2)} ${r} 0 0 ${p < .25 ? 1 - limb : limb} 0 ${-r}Z`;
}

const NIGHT = ['#0c1a34', '#23395e', '#3b5674'], DAWN = ['#6f86b8', '#f0b8a0', '#fbe3c0'], DAY = ['#7cc0e4', '#b9e0ee', '#e9f6ef'], DUSK = ['#46457f', '#c96f7c', '#f5b98a'];
const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a: string, b: string, t: number) => `#${rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
const light = (h: string) => { const [r, g, b] = rgb(h).map(v => (v / 255 <= .04045 ? v / 255 / 12.92 : ((v / 255 + .055) / 1.055) ** 2.4)); return .2126 * r + .7152 * g + .0722 * b; };

export type Part = 'night' | 'dawn' | 'day' | 'dusk';
/** The sky at an hour. night: 0 to 1, how far the stars are out. dark: text on it should be white. moody: the Summit theme's heavier sky, always dark. */
export function skyAt(hour: number, sun: SunTimes, moody = false): { colors: string[]; night: number; dark: boolean; part: Part } {
  const { rise, set } = sun;
  const keys: [number, string[]][] = [[-9, NIGHT], [rise - 1.2, NIGHT], [rise, DAWN], [rise + 1.6, DAY], [set - 1.8, DAY], [set, DUSK], [set + 1.2, NIGHT], [33, NIGHT]];
  const i = Math.max(1, keys.findIndex(k => k[0] > hour)), [t0, a] = keys[i - 1], [t1, b] = keys[i], t = Math.min(1, Math.max(0, (hour - t0) / (t1 - t0)));
  const colors = a.map((c, k) => mix(c, b[k], t)).map(c => (moody ? mix(c, '#141c26', .52) : c));
  const night = Math.min(1, Math.max(0, hour < (rise + set) / 2 ? (rise - hour) / 1.2 : (hour - set) / 1.2));
  return { colors, night, dark: light(colors[0]) + light(colors[1]) < .46, part: hour < rise - 1.2 || hour >= set + 1.2 ? 'night' : hour < rise + 1.6 ? 'dawn' : hour < set - 1.8 ? 'day' : 'dusk' };
}

export const greeting = (hour: number) => (hour < 4 ? 'Still up' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening');

/** One line for this moment, drawn from how the day is really going. `day` varies it from one day to the next. */
export function motivate(part: Part, f: { hour: number; pct: number; kept: boolean; streak: number; habitsLeft: number; late: number; word?: string; day: number }): string {
  const pick = (lines: (string | false | undefined)[]) => { const l = lines.filter(Boolean) as string[]; return l[f.day % l.length]; };
  const n = f.habitsLeft, habits = `${n} ${n === 1 ? 'habit' : 'habits'}`;
  if (f.pct >= 1) return pick(['Everything you planned is done. Enjoy the rest of it.', 'A full day, every bit of it. Be proud of this one.']);
  if (part === 'night' && f.hour < 12) return pick(['The day hasn’t started yet. Rest a little more.', 'The sun is on its way. Nothing needs you until then.']);
  if (part === 'dawn') return pick(['A new sun and a clean page. Pick one thing and begin.', f.streak > 0 && !f.kept && `Day ${f.streak + 1} of your streak starts now. Begin small.`, f.word && `“${f.word}.” Carry your word into today.`, 'You get this morning once. Give the first hour to something you love.']);
  if (part === 'day') return f.pct >= .5 ? pick(['More than half done. Keep this pace.', 'Look at you go. The rest is downhill.'])
    : pick([f.late > 0 && 'Clear the late pile in one tap, then the day is yours.', f.pct > 0 ? 'You’ve started, and that’s the hard part.' : 'There’s plenty of light left. One small thing gets you moving.', f.word && `“${f.word}.” What would that look like in the next hour?`]);
  if (part === 'dusk') return f.kept ? pick(['Today already counts. Anything more is a bonus.', 'The sun can set on this one. You did well.'])
    : pick([n > 0 && `${habits} left as the light goes. Pick the easiest one.`, 'There’s still time to save today. Ten minutes is enough.']);
  return f.kept ? pick(['Today counts. Sleep well.', 'You showed up today. Let the moon take the next shift.'])
    : f.pct > 0 ? pick(['Some of today got done, and that’s enough. Rest now.', n > 0 && `${habits} left. Do one, or let it go and sleep.`])
      : pick(['A quiet day. The sun comes up tomorrow either way, and so can you.', 'Even the moon has nights it doesn’t show. Tomorrow is new.']);
}

/** The same moments in the Summit theme's voice: short and direct. */
export function drive(part: Part, f: Parameters<typeof motivate>[1]): string {
  const pick = (lines: (string | false | undefined)[]) => { const l = lines.filter(Boolean) as string[]; return l[f.day % l.length]; };
  const n = f.habitsLeft, habits = `${n} ${n === 1 ? 'habit' : 'habits'}`;
  if (f.pct >= 1) return pick(['Job done. All of it.', 'Nothing left on the board. Good work.']);
  if (part === 'night' && f.hour < 12) return pick(['Sleep is training. Get back to it.', 'Early start or late night, make it count.']);
  if (part === 'dawn') return pick(['Boots on. First job, first hour.', f.streak > 0 && !f.kept && `Day ${f.streak + 1}. Hold the line.`, f.word && `“${f.word}.” Prove it today.`]);
  if (part === 'day') return f.pct >= .5 ? pick(['Past halfway. Don’t ease off.', 'Good pace. Finish strong.'])
    : pick([f.late > 0 && 'Clear the late jobs first. Then move up.', f.pct > 0 ? 'You’re moving. Next hold.' : 'One rep. One page. One call. Start.', f.word && `“${f.word}.” Show it in the next hour.`]);
  if (part === 'dusk') return f.kept ? pick(['Today is banked. Push on or rest up.', 'Work done before dark. Solid.'])
    : pick([n > 0 && `${habits} left before dark. Take the nearest one.`, 'Ten minutes still counts. Go.']);
  return f.kept ? pick(['Today is banked. Recover well.', 'You did the work. Lights out.'])
    : f.pct > 0 ? pick(['Ground gained today. Rest, then go again.', n > 0 && `${habits} left. Finish one, then sleep.`])
      : pick(['No ground gained today. Reset and go at first light.', 'Bad day on the hill. You climb again tomorrow.']);
}
