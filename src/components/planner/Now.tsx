'use client';
import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Check, Coffee, Compass, Moon, Play, Plus, Sunrise, WandSparkles, X } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import type { PlannerEvent } from '@/lib/types';
import { addDays, findTracker, fmtSleep, valueOn } from '@/lib/fitness';
import { dowOf, eventsOn, fmtTime, weekKeyOf } from '@/lib/planner';
import { DAY_END, planDay, type Block, type Wish } from '@/lib/planner-day';
import { patchDay } from '@/lib/planner-habits';
import { doneOn, movedTo, pastOpen, tasksOn } from '@/lib/task-status';
import type { Ctx } from './ctx';
import { Card, Confetti, FACES, Face, Roll, SavedText, Title } from './bits';

const span = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`);
const many = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
const nowMinOf = (now: Date) => now.getHours() * 60 + now.getMinutes();

/** Save the first of a day's top three without touching the other two. */
const setFirst = (ctx: Ctx, day: string, text: string) => {
  const old = ctx.planner.days?.[day]?.top3 ?? [];
  ctx.save(patchDay(ctx.planner, day, { top3: [{ text, done: false }, old[1] ?? { text: '', done: false }, old[2] ?? { text: '', done: false }] }));
};

function OneThing({ ctx, day, label, ideas }: { ctx: Ctx; day: string; label: string; ideas: string[] }) {
  const [text, setText] = useState('');
  return (
    <form className="mt-4" onSubmit={e => { e.preventDefault(); if (text.trim()) { setFirst(ctx, day, text.trim()); setText(''); } }}>
      <label className="text-sm font-semibold">{label}<span className="mt-1.5 flex gap-2"><input className="f-input" value={text} onChange={e => setText(e.target.value)} /><button className="f-pill f-pill-primary shrink-0 whitespace-nowrap" disabled={!text.trim()}>Set it</button></span></label>
      {ideas.length > 0 && <span className="mt-2 flex flex-wrap gap-2">{ideas.slice(0, 3).map(i => <button key={i} type="button" className="f-chip" onClick={() => setFirst(ctx, day, i)}><Plus className="h-3 w-3" aria-hidden />{i}</button>)}</span>}
    </form>
  );
}

/** One card that changes with the hour: start the day, what's on now, close the day. */
export function NowCard({ ctx }: { ctx: Ctx }) {
  const { data, planner, today, now, book, save, onDataChange, go } = ctx, min = nowMinOf(now), tomorrow = addDays(today, 1);
  const [cheer, setCheer] = useState(0);
  const d = planner.days?.[today] ?? {}, evs = eventsOn(planner.events, today), timed = evs.filter(e => !e.allDay);
  const cur = timed.find(e => e.startMin <= min && e.endMin > min), next = timed.find(e => e.startMin > min);
  const tasks = tasksOn(data.tasks, today), open = tasks.filter(t => !doneOn(t, today)), c = book.count(today), one = d.top3?.[0];
  const past = pastOpen(data.tasks, now), late = [...past.overdue, ...past.yesterday];
  const ideas = [...new Set([...(planner.reviews?.[addDays(weekKeyOf(today), -7)]?.next ?? []), ...open.map(t => t.title), ...late.map(t => t.title)])];
  const slept = valueOn(findTracker(data, 'sleep'), today);
  const memory = useMemo(() => [365, 30, 7].map(n => ({ n, line: planner.days?.[addDays(today, -n)]?.line })).find(x => x.line)
    ?? Object.entries(planner.days ?? {}).filter(([k, x]) => x.line && k < today).sort(([a], [b]) => b.localeCompare(a)).map(([k, x]) => ({ n: Math.round((Date.parse(today) - Date.parse(k)) / 864e5), line: x.line }))[0], [planner.days, today]);

  if (now.getHours() < 11 && !one?.text) return (
    <Card label="Right now">
      <Title icon={Sunrise} color="#e0905a" hint="Here is what today looks like.">Start the day</Title>
      <ul className="mt-3 flex flex-wrap gap-2 text-sm font-semibold">{[slept && `Slept ${fmtSleep(slept)}`, evs.length ? `${many(evs.length, 'event')}${timed[0] ? `, first at ${fmtTime(timed[0].startMin)}` : ''}` : 'Nothing on the calendar', `${many(open.length, 'task')} open`, `${many(c.due - c.done, 'habit')} to go`].filter(Boolean).map((x, i) => <motion.li key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .15 + i * .08 }} className="rounded-full bg-[var(--f-tint)] px-3 py-1.5">{x}</motion.li>)}</ul>
      {memory && <p className="mt-3 text-sm"><span className="f-muted">{memory.n >= 365 ? 'A year ago' : memory.n === 1 ? 'Yesterday' : `${memory.n} days ago`} you wrote: </span><span className="pl-hand">{memory.line}</span></p>}
      <OneThing ctx={ctx} day={today} label="What would make today a good day?" ideas={ideas} />
    </Card>
  );

  if (now.getHours() >= 18) {
    const next1 = planner.days?.[tomorrow]?.top3?.[0]?.text, first = eventsOn(planner.events, tomorrow).find(e => !e.allDay), movable = open.filter(t => t.type === 'single');
    if (d.closedAt) return (
      <Card label="Right now" className="relative">
        <Title icon={Moon} color="#7c93c9" hint={`${next1 ? `Tomorrow: ${next1}.` : 'Tomorrow is open.'}${first ? ` ${first.title} at ${fmtTime(first.startMin)}.` : ''}`} right={<button type="button" className="f-pill px-3 text-sm" onClick={() => save(patchDay(planner, today, { closedAt: undefined }))}>Reopen</button>}>The day is closed. Rest well.</Title>
        {cheer > 0 && <Confetti key={cheer} />}
      </Card>
    );
    return (
      <Card label="Right now">
        <Title icon={Moon} color="#7c93c9" hint={`${many(c.done, 'habit')}, ${many(tasks.length - open.length, 'task')} and ${span(d.focusMin ?? 0)} of focus today.`}>Close the day</Title>
        {movable.length > 0 && <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl bg-[var(--f-tint)] p-3 text-sm"><span className="min-w-0 flex-1"><b>{many(movable.length, 'task')} still open</b><span className="f-muted block truncate">{movable.map(t => t.title).join(', ')}</span></span><button type="button" className="f-pill px-4 text-sm" title="Each move costs a little of the task's XP, like Carry forward" onClick={() => { const ids = new Set(movable.map(t => t.id)); onDataChange({ ...data, tasks: data.tasks.map(t => (ids.has(t.id) ? movedTo(t, tomorrow) : t)) }); }}>Move to tomorrow<ArrowRight className="h-4 w-4" aria-hidden /></button></div>}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1"><span className="text-sm font-semibold">How was it?</span><span className="flex" role="radiogroup" aria-label="Mood today">{FACES.map((f, i) => <motion.button key={f} type="button" role="radio" aria-checked={d.mood === i + 1} aria-label={f} title={f} whileTap={{ scale: .8 }} animate={{ scale: d.mood === i + 1 ? 1.15 : 1 }} className="pl-mini flex items-center justify-center" onClick={() => save(patchDay(planner, today, { mood: i + 1 }))}><Face level={i + 1} on={!d.mood || d.mood === i + 1} /></motion.button>)}</span></div>
        <label className="mt-2 block text-sm font-semibold">One line to remember it by<SavedText className="pl-ruled pl-hand mt-1 block font-normal" value={d.line ?? ''} onSave={line => save(patchDay(planner, today, { line: line.trim() || undefined }))} /></label>
        {next1 ? <p className="mt-4 flex items-center gap-2 text-sm font-semibold"><Check className="f-good h-4 w-4" aria-hidden />First thing tomorrow: {next1}</p> : <OneThing ctx={ctx} day={tomorrow} label="First thing tomorrow" ideas={ideas} />}
        <button type="button" className="f-pill f-pill-primary mt-4 w-full" onClick={() => { save(patchDay(planner, today, { closedAt: new Date().toISOString() })); setCheer(x => x + 1); }}>Close the day</button>
      </Card>
    );
  }

  const running = !!planner.focusStartedAt;
  return (
    <Card label="Right now">
      <Title icon={Compass} color="#3fb3a8" hint={cur ? `Until ${fmtTime(cur.endMin)}${next ? `, then ${next.title}` : ''}` : next ? `Free for ${span(next.startMin - min)}, then ${next.title} at ${fmtTime(next.startMin)}` : 'Nothing else on the calendar today'}
        right={<button type="button" className={`f-pill px-4 text-sm ${running ? '' : 'f-pill-primary'}`} onClick={() => { if (!running) save({ focusStartedAt: new Date().toISOString() }); go('health', 'Focus'); }}>{running ? 'Focus running' : <><Play className="h-4 w-4" aria-hidden />Focus</>}</button>}>{cur?.title ?? (one?.text && !one.done ? one.text : open[0]?.title ?? 'You’re clear')}</Title>
      {cur && <div className="mt-4 h-2 overflow-hidden rounded-full bg-[var(--f-tint)]" role="img" aria-label={`${span(cur.endMin - min)} left`}><motion.div className="h-full rounded-full bg-[var(--f-accent)]" animate={{ width: `${((min - cur.startMin) / (cur.endMin - cur.startMin)) * 100}%` }} /></div>}
      {!one?.text && <OneThing ctx={ctx} day={today} label="What would make today a good day?" ideas={ideas} />}
    </Card>
  );
}

type Row = { at: number; key: string; event?: PlannerEvent; draft?: Block; free?: number; now?: boolean };

/** The day as one line of time, and the planner that fills its gaps. Nothing is added until you say so. */
export function DayLine({ ctx }: { ctx: Ctx }) {
  const { data, planner, today, now, book, save, go } = ctx;
  // Late in the evening there is nothing left to plan today, so it plans tomorrow.
  const late = nowMinOf(now) > DAY_END - 90, day = late ? addDays(today, 1) : today, min = late ? 0 : nowMinOf(now);
  const [draft, setDraft] = useState<{ day: string; blocks: Block[]; left: string[]; tired: boolean } | null>(null), [skip, setSkip] = useState<string[]>([]), [added, setAdded] = useState(0);
  const evs = eventsOn(planner.events, day), timed = evs.filter(e => !e.allDay), plan = draft?.day === day ? draft : null;

  const make = () => {
    const due = book.habits.filter(v => (late || !v.doneToday) && (!v.habit.days?.length || v.habit.days.includes(dowOf(day)))), has = (s: string) => due.some(v => v.habit.source === s);
    const wishes: Wish[] = [
      ...(has('gym') ? [{ title: 'Work out', minutes: 45, after: 1050, why: 'Your workout habit is due' }] : []),
      ...(has('steps') && !has('gym') ? [{ title: 'Walk', minutes: 25, after: 1020, why: 'Your steps are short of the goal' }] : []),
      ...(has('pages') ? [{ title: 'Read', minutes: 20, after: 1260, why: 'For your reading habit' }] : []),
    ];
    const top3 = (planner.days?.[day]?.top3 ?? []).filter(x => x.text && !x.done).map(x => x.text);
    setDraft({ day, ...planDay({ tasks: tasksOn(data.tasks, day).filter(t => !doneOn(t, day)), top3, wishes, events: evs, nowMin: min, sleep: late ? undefined : valueOn(findTracker(data, 'sleep'), today) }) });
    setSkip([]); setAdded(0);
  };
  const keep = plan?.blocks.filter(b => !skip.includes(b.title)) ?? [];
  const accept = () => { save({ events: [...(planner.events ?? []), ...keep.map(b => ({ id: uuidv4(), title: b.title, date: day, startMin: b.startMin, endMin: b.endMin, kind: 'block' as const }))] }); setAdded(keep.length); setDraft(null); };
  const tick = (e: PlannerEvent) => save({ events: (planner.events ?? []).map(x => (x.id !== e.id ? x : { ...x, doneOn: x.doneOn?.includes(day) ? x.doneOn.filter(d => d !== day) : [...(x.doneOn ?? []), day] })) });

  const items = [...timed.map(e => ({ at: e.startMin, end: e.endMin, key: e.id, event: e })), ...(plan?.blocks ?? []).map(b => ({ at: b.startMin, end: b.endMin, key: `d-${b.title}`, draft: b }))].sort((a, b) => a.at - b.at);
  const rows: Row[] = []; let end = 0, marked = late;
  for (const i of items) {
    if (!marked && i.at > min) { rows.push({ at: min, key: 'now', now: true }); marked = true; end = Math.max(end, min); }
    if (marked && !plan && end && i.at - end >= 45) rows.push({ at: end, key: `free-${end}`, free: i.at - end });
    rows.push(i); end = Math.max(end, i.end);
  }
  if (!marked) rows.push({ at: min, key: 'now', now: true });

  return (
    <Card label="Your day">
      <Title icon={WandSparkles} color="#3b9ed8" hint={late ? 'Set tomorrow up tonight.' : 'Fits your tasks and habits around the calendar.'}
        right={!plan && <button type="button" className="f-pill f-pill-primary px-4 text-sm" onClick={make}>{late ? 'Plan it' : 'Plan my day'}</button>}>{late ? 'Tomorrow' : 'Your day'}</Title>
      {evs.filter(e => e.allDay).map(e => <p key={e.id} className="mt-3 inline-block rounded-full bg-[var(--f-soft)] px-3 py-1 text-sm font-semibold text-[var(--f-deep)]">{e.title}</p>)}
      <ol className="relative mt-4 space-y-2 before:absolute before:bottom-2 before:left-[3.85rem] before:top-2 before:w-px before:bg-[var(--f-line)]">
        <AnimatePresence initial={false}>
          {rows.map((r, i) => {
            if (r.now) return <motion.li key="now" layout className="flex items-center gap-3 text-xs font-bold text-[var(--f-coral)]"><span className="w-11 text-right tabular-nums">{fmtTime(min)}</span><span className="pl-now relative h-0.5 flex-1 rounded-full bg-[var(--f-coral)]" /><span>Now</span></motion.li>;
            if (r.free) return <motion.li key={r.key} layout className="f-muted flex items-center gap-3 text-xs"><span className="w-11" /><Coffee className="relative ml-[-1px] h-4 w-4 rounded-full bg-[var(--f-card)]" aria-hidden />{span(r.free)} free</motion.li>;
            const x = r.event ?? r.draft!, off = !!r.draft && skip.includes(x.title), did = !!r.event?.doneOn?.includes(day), gone = !late && x.endMin <= min;
            return (
              <motion.li key={r.key} layout initial={{ opacity: 0, x: -18 }} animate={{ opacity: off || (gone && !did) ? .5 : 1, x: 0 }} exit={{ opacity: 0, x: 30 }} transition={{ type: 'spring', stiffness: 260, damping: 26, delay: r.draft ? i * .05 : 0 }} className="flex items-center gap-3">
                <span className="f-muted w-11 shrink-0 text-right text-xs font-semibold tabular-nums">{fmtTime(x.startMin)}</span>
                <span className="relative h-2.5 w-2.5 shrink-0 rounded-full ring-4 ring-[var(--f-card)]" style={{ background: r.draft ? 'var(--f-sun)' : r.event!.kind === 'block' ? 'var(--f-coral)' : 'var(--f-accent)' }} aria-hidden />
                <button type="button" aria-pressed={r.draft ? !off : did} aria-label={`${x.title}, ${fmtTime(x.startMin)} to ${fmtTime(x.endMin)}. ${r.draft ? (off ? 'Left out' : 'Suggested, tap to leave out') : did ? 'Done' : 'Tap when done'}`} onClick={() => (r.draft ? setSkip(s => (off ? s.filter(t => t !== x.title) : [...s, x.title])) : tick(r.event!))}
                  className={`flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-2xl px-3 py-2 text-left ${r.draft ? 'border-2 border-dashed border-[var(--f-sun)]' : 'bg-[var(--f-tint)]'}`}>
                  <span className="min-w-0 flex-1"><b className={`block truncate text-sm ${did || off ? 'line-through' : ''}`}>{x.title}</b><span className="f-muted block truncate text-xs">{span(x.endMin - x.startMin)}{r.draft ? `. ${r.draft.why}` : ''}</span></span>
                  {r.draft ? (off ? <Plus className="h-4 w-4" aria-hidden /> : <X className="h-4 w-4" aria-hidden />) : did && <Check className="f-good h-4 w-4" strokeWidth={3} aria-hidden />}
                </button>
              </motion.li>);
          })}
        </AnimatePresence>
      </ol>
      {!timed.length && !plan && <p className="f-muted mt-3 text-sm">{added ? '' : 'Nothing booked. Let the planner suggest a shape for it.'}</p>}
      {plan && <div className="mt-4" aria-live="polite">
        {plan.tired && <p className="mb-2 text-sm">You slept under six hours, so sessions are shorter with longer breaks.</p>}
        {plan.left.length > 0 && <p className="mb-2 text-sm">No room for: {plan.left.join(', ')}.</p>}
        {plan.blocks.length ? <div className="flex gap-2"><button type="button" className="f-pill" onClick={() => setDraft(null)}>Discard</button><button type="button" className="f-pill f-pill-primary flex-1" disabled={!keep.length} onClick={accept}>Add <Roll value={keep.length} /> to my {late ? 'day' : 'calendar'}</button></div>
          : <p className="text-sm">{plan.left.length ? 'Move one, or plan tomorrow instead.' : 'Nothing left to place. The rest of the day is yours.'} <button type="button" className="font-semibold underline underline-offset-4" onClick={() => setDraft(null)}>Close</button></p>}
      </div>}
      {added > 0 && !plan && <p className="f-good mt-3 text-sm font-semibold" aria-live="polite">Added. Move them around on the <button type="button" className="underline underline-offset-4" onClick={() => go('calendar')}>calendar</button>.</p>}
    </Card>
  );
}
