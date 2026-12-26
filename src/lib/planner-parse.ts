// Typed entry for the Planner: "dentist tue 4pm", "gym every mon wed fri 7am", "run 7am for 45 min", "buy flowers".
// Runs on the device, no AI. Pure; checked by `npx tsx src/lib/planner-parse.check.ts`.
// The screen shows the result before it is saved, so an unclear line can be corrected.
import { addDays } from '@/lib/fitness';
import { dowOf } from '@/lib/planner';

export type Parsed = { title: string; date: string; startMin?: number; endMin?: number; allDay?: boolean; repeat?: number[]; kind: 'event' | 'task' };

const DOW: Record<string, number> = { mon: 0, tue: 1, wed: 2, thu: 3, fri: 4, sat: 5, sun: 6 };
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DAY = '(?:mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)';
const MONTH = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const CLOCK = '(\\d{1,2})(?:[:.](\\d{2}))?\\s*(am|pm)?';
const dow = (w: string) => DOW[w.slice(0, 3).toLowerCase()];

/** Minutes from midnight. Without am/pm, 1-6 reads as the afternoon. */
function minutes(h: string, m: string | undefined, ap: string | undefined): number | null {
  let hour = Number(h); const min = Number(m ?? 0);
  if (min > 59 || hour > 23 || (ap && (hour > 12 || hour < 1))) return null;
  if (ap) hour = (hour % 12) + (ap.toLowerCase() === 'pm' ? 12 : 0);
  else if (hour >= 1 && hour <= 6) hour += 12;
  return hour * 60 + min;
}

export function parseLine(input: string, today: string): Parsed | null {
  let s = ` ${input.trim().replace(/\s+/g, ' ')} `;
  if (!s.trim()) return null;
  /** Match, cut it out of the title, and hand back the groups. */
  const take = (re: string): RegExpExecArray | null => {
    const m = new RegExp(re, 'i').exec(s);
    if (m) s = `${s.slice(0, m.index)} ${s.slice(m.index + m[0].length)}`;
    return m;
  };
  const E = '(?=[\\s,]|$)';
  let date: string | undefined, repeat: number[] | undefined, start: number | null = null, end: number | null = null, m: RegExpExecArray | null = null;

  if (take(`\\s(?:every ?day|daily)${E}`)) repeat = [0, 1, 2, 3, 4, 5, 6];
  else if (take(`\\s(?:every weekday|on weekdays)${E}`)) repeat = [0, 1, 2, 3, 4];
  else if ((m = take(`\\severy ((?:${DAY}(?:\\s*,\\s*|\\s+and\\s+|\\s+)?)+)${E}`))) repeat = [...new Set((m[1].match(new RegExp(DAY, 'gi')) ?? []).map(dow))].sort();

  const long = take(`\\sfor (?:(\\d+(?:\\.\\d+)?) ?h(?:(?:ou)?rs?)?)? ?(?:(\\d+) ?m(?:in(?:ute)?s?)?)?${E}`);
  const length = long && (long[1] || long[2]) ? Math.round(Number(long[1] ?? 0) * 60) + Number(long[2] ?? 0) : null;
  if (long && !length) s = ` ${input.trim().replace(/\s+/g, ' ')} `; // "for" with no length: not ours to cut

  if (take(`\\stoday${E}`)) date = today;
  else if (take(`\\s(?:tomorrow|tmrw|tmr)${E}`)) date = addDays(today, 1);
  else if ((m = take(`\\sin (\\d{1,3}) days?${E}`))) date = addDays(today, Number(m[1]));
  else if ((m = take(`\\s(?:on )?(?:(${MONTH}) (\\d{1,2})|(\\d{1,2}) (${MONTH}))(?:st|nd|rd|th)?${E}`))) {
    const month = MONTHS.indexOf((m[1] ?? m[4]).slice(0, 3).toLowerCase()) + 1, day = Number(m[2] ?? m[3]);
    const inYear = (y: number) => `${y}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const y = Number(today.slice(0, 4)), pick = inYear(y) < today ? inYear(y + 1) : inYear(y);
    if (day >= 1 && !Number.isNaN(Date.parse(pick)) && new Date(`${pick}T00:00:00Z`).getUTCDate() === day) date = pick;
    else return { title: input.trim(), date: today, kind: 'task' };
  } else if (!repeat && (m = take(`\\s(next |on |this )?(${DAY})(?=\\s*$|\\s+(?:at\\s+)?\\d|\\s+(?:at )?noon|,)`))) {
    // A short day name counts only before a time or at the end: "buy sun cream" keeps its sun.
    const ahead = (dow(m[2]) - dowOf(today) + 7) % 7;
    date = addDays(today, ahead + (/next/i.test(m[1] ?? '') && ahead === 0 ? 7 : 0));
    // "fri 12": a bare number right after the day is an hour.
    if (!new RegExp(`\\s\\d{1,2}(?:[:.]\\d{2})?\\s*(?:am|pm)|\\s\\d{1,2}[:.]\\d{2}|\\sat \\d`, 'i').test(s) && (m = take(`\\s(\\d{1,2})\\s*$`))) start = minutes(m[1], undefined, undefined);
  }

  if (start == null && (m = take(`\\s(?:at |from )?${CLOCK}\\s*(?:-|–|to)\\s*${CLOCK}${E}`)) && (m[3] || m[6] || m[2] || m[5])) {
    end = minutes(m[4], m[5], m[6]);
    start = minutes(m[1], m[2], m[3] ?? m[6]);
    if (start != null && end != null && start >= end && !m[3]) start = minutes(m[1], m[2], 'am');
  } else if (m && start == null) s = ` ${s.trim()} ${m[0].trim()} `;
  if (start == null && (m = take(`\\s(?:at )?(\\d{1,2})(?:[:.](\\d{2}))?\\s*(am|pm)${E}`) ?? take(`\\s(?:at )?(\\d{1,2})[:.](\\d{2})${E}`) ?? take(`\\sat (\\d{1,2})${E}`))) start = minutes(m[1], m[2], m[3]);
  if (start == null && take(`\\s(?:at )?noon${E}`)) start = 12 * 60;

  const title = s.replace(/\s+/g, ' ').replace(/^[\s,]+|[\s,]+$/g, '') || input.trim();
  const from = date ?? (repeat ? nextOf(repeat, today) : today);
  const base = { title, date: from, ...(repeat ? { repeat } : {}) };
  if (start != null) return { ...base, kind: 'event', startMin: start, endMin: Math.min(24 * 60, end != null && end > start ? end : start + (length || 60)) };
  if (/\b(birthday|anniversary)\b/i.test(title) || (repeat && repeat.length < 7)) return { ...base, kind: 'event', allDay: true };
  return { ...base, kind: 'task' };
}
const nextOf = (days: number[], today: string) => { let d = today; while (!days.includes(dowOf(d))) d = addDays(d, 1); return d; };
