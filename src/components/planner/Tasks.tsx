'use client';
import { useMemo, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import { ArrowRight, CalendarDays, Check, CheckSquare, Plus, Repeat, Star, WandSparkles } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import type { AppData, PlannerEvent, Task } from '@/lib/types';
import { doneOn, movedTo, pastOpen, taskDay, tasksOn, toggleOn } from '@/lib/task-status';
import { fmtTime } from '@/lib/planner';
import { patchDay } from '@/lib/planner-habits';
import { parseLine, type Parsed } from '@/lib/planner-parse';
import type { Ctx } from './ctx';
import { WEEKDAY_NAMES } from './Supplements';
import { Card, Roll, SavedText, Title } from './bits';

const day = (ymd: string) => new Date(`${ymd}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
export const describe = (p: Parsed, today: string) => {
  const when = p.repeat ? (p.repeat.length === 7 ? 'every day' : `every ${p.repeat.map(d => WEEKDAY_NAMES[d].slice(0, 3)).join(', ')}`) : p.date === today ? 'today' : day(p.date);
  return `${when}${p.startMin != null ? `, ${fmtTime(p.startMin)} to ${fmtTime(p.endMin!)}` : p.allDay ? ', all day' : ''}`;
};

/** File parsed lines: those with a time go on the calendar, the rest become tasks. */
export function fileParsed(ctx: Ctx, items: Parsed[]): AppData {
  const events: PlannerEvent[] = [], tasks: Task[] = [];
  for (const p of items) {
    if (p.kind === 'event') events.push({ id: uuidv4(), title: p.title, date: p.date, startMin: p.startMin ?? 0, endMin: p.endMin ?? 60, kind: 'event', ...(p.allDay ? { allDay: true } : {}), ...(p.repeat ? { repeat: p.repeat } : {}) });
    else tasks.push({ id: uuidv4(), title: p.title, priority: 'Medium', completions: [], createdAt: new Date().toISOString(), ...(p.repeat ? { type: 'recurring', ongoing: true, startsOn: p.date } : { type: 'single', date: p.date }) });
  }
  return { ...ctx.data, tasks: [...ctx.data.tasks, ...tasks], planner: { ...ctx.planner, events: [...(ctx.planner.events ?? []), ...events] } };
}

export function KindIcon({ p }: { p: Parsed }) { const I = p.repeat ? Repeat : p.kind === 'event' ? CalendarDays : CheckSquare; return <I className="h-3.5 w-3.5 shrink-0" aria-hidden />; }

/** "dentist tue 4pm": shows how it reads while you type; Enter files it. */
export function TypeToAdd({ ctx, onAdded, examples }: { ctx: Ctx; onAdded?: (p: Parsed) => void; examples?: string[] }) {
  const [text, setText] = useState('');
  const parsed = useMemo(() => parseLine(text, ctx.today), [text, ctx.today]);
  return (
    <form onSubmit={e => { e.preventDefault(); if (!parsed) return; ctx.onDataChange(fileParsed(ctx, [parsed])); onAdded?.(parsed); setText(''); }}>
      <div className="flex gap-2">
        <input className="f-input" value={text} onChange={e => setText(e.target.value)} placeholder="Type it like you’d say it: dentist tue 4pm" aria-label="Add a task or event" />
        <button className="f-pill f-pill-primary pl-mini px-0" aria-label="Add" disabled={!parsed}><Plus className="h-5 w-5" aria-hidden /></button>
      </div>
      <div className="f-scroll-x mt-2 flex min-h-11 items-center gap-2 overflow-x-auto sm:flex-wrap" aria-live="polite">
        {parsed ? <motion.span key={parsed.kind} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="inline-flex items-center gap-1.5 rounded-full bg-[var(--f-soft)] px-3 py-1.5 text-sm font-medium text-[var(--f-deep)]"><KindIcon p={parsed} />{parsed.kind === 'event' ? 'Event' : 'Task'}: {parsed.title}, {describe(parsed, ctx.today)}</motion.span>
          : examples?.map(x => <button key={x} type="button" className="f-chip shrink-0 font-normal" onClick={() => setText(x)}>{x}</button>)}
      </div>
    </form>
  );
}

function Row({ task, on, onToggle, late }: { task: Task; on: boolean; onToggle: () => void; late?: string }) {
  return (
    <motion.li layoutId={`task-${task.id}`} transition={{ type: 'spring', stiffness: 210, damping: 24 }} exit={{ opacity: 0, x: 30 }}>
      <button type="button" role="checkbox" aria-checked={on} onClick={onToggle} className="flex min-h-12 w-full items-center gap-3 rounded-xl px-1 text-left hover:bg-[var(--f-tint)]">
        <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${on ? 'border-transparent bg-[var(--f-deep)] text-white dark:text-[#04201f]' : 'border-[var(--f-sec)]'}`}>{on && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 400, damping: 13 }}><Check className="h-4 w-4" strokeWidth={3} aria-hidden /></motion.span>}</span>
        <span className="min-w-0 flex-1"><span className={`relative inline-block max-w-full truncate align-bottom font-medium ${on ? 'f-muted' : ''}`}>{task.title}{on && <motion.i aria-hidden className="absolute left-0 top-1/2 h-px w-full origin-left bg-current" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} />}</span></span>
        {task.type !== 'single' && <Repeat className="f-muted h-3.5 w-3.5" aria-label="Repeats" />}
        {late ? <span className="text-sm font-medium text-[var(--f-coral)]">{day(late)}</span> : <span className="f-muted text-xs">{task.priority}</span>}
      </button>
    </motion.li>
  );
}

/** Today's tasks, with late ones on top until one tap brings them all to today. */
export function Tasks({ ctx }: { ctx: Ctx }) {
  const { data, today, now, onDataChange } = ctx;
  const past = pastOpen(data.tasks, now), late = [...past.overdue, ...past.yesterday];
  const mine = tasksOn(data.tasks, today).map(t => ({ t, on: doneOn(t, today) })).sort((a, b) => Number(a.on) - Number(b.on));
  const toggle = (task: Task, d: string) => {
    const r = toggleOn(task, d);
    onDataChange({ ...data, tasks: data.tasks.map(t => (t.id === task.id ? r.task : t)), userStats: { ...data.userStats, xp: data.userStats.xp + r.xpDelta } });
  };
  const moveAll = () => { const ids = new Set(late.map(t => t.id)); onDataChange({ ...data, tasks: data.tasks.map(t => (ids.has(t.id) ? movedTo(t, today) : t)) }); };
  return (
    <Card label="Tasks">
      <Title icon={CheckSquare} color="#4caf7d" hint={mine.length ? `${mine.filter(x => x.on).length} of ${mine.length} done` : 'Nothing planned yet'}>Today’s tasks</Title>
      <div className="mt-3"><TypeToAdd ctx={ctx} examples={['Buy flowers', 'Call the bank tomorrow 4pm']} /></div>
      <LayoutGroup id="tasks">
        <AnimatePresence initial={false}>
          {late.length > 0 && (
            <motion.div key="late" layout exit={{ opacity: 0, height: 0 }} className="mt-2 overflow-hidden rounded-2xl bg-[var(--f-coral-soft)] p-3">
              <div className="flex items-center justify-between gap-2"><h3 className="font-semibold">Late</h3>
                <button type="button" className="f-pill px-4 text-sm" onClick={moveAll} title="Each move costs a little of the task's XP, like Carry forward"><ArrowRight className="h-4 w-4" aria-hidden />Move all to today</button></div>
              <ul>{late.map(t => <Row key={t.id} task={t} on={false} late={taskDay(t.date)} onToggle={() => toggle(t, taskDay(t.date))} />)}</ul>
            </motion.div>
          )}
        </AnimatePresence>
        <motion.div layout className="mt-3">
          <h3 className="flex items-center justify-between font-semibold">Today<span className="f-muted text-sm"><Roll value={mine.length} /></span></h3>
          <ul className="mt-1 divide-y divide-[var(--f-line)]">{mine.map(({ t, on }) => <Row key={t.id} task={t} on={on} onToggle={() => toggle(t, today)} />)}</ul>
          {!mine.length && <p className="f-muted py-3 text-sm">Type a task above, or enjoy the space.</p>}
        </motion.div>
      </LayoutGroup>
    </Card>
  );
}

/** One thought per line; Sort it files each as a task or an event. */
export function ClearYourHead({ ctx }: { ctx: Ctx }) {
  const [text, setText] = useState(''), [sorted, setSorted] = useState('');
  const items = useMemo(() => text.split('\n').map(l => parseLine(l, ctx.today)).filter((p): p is Parsed => !!p), [text, ctx.today]);
  const sort = () => {
    const ev = items.filter(i => i.kind === 'event').length, tk = items.length - ev;
    ctx.onDataChange(fileParsed(ctx, items)); setText('');
    setSorted(`Sorted: ${[tk && `${tk} ${tk === 1 ? 'task' : 'tasks'}`, ev && `${ev} on the calendar`].filter(Boolean).join(', ')}.`);
  };
  return (
    <Card label="Clear your head">
      <Title icon={WandSparkles} color="#9b7fe0" hint="One thought per line. Lines with a time go on the calendar, the rest become tasks.">Clear your head</Title>
      <textarea className="f-input mt-3" rows={4} value={text} onChange={e => { setText(e.target.value); setSorted(''); }} aria-label="Thoughts, one per line" placeholder={'dentist tue 4pm\ngym every mon wed fri 7am\nbuy flowers'} />
      <ul className="mt-2 space-y-1">
        <AnimatePresence>{items.map((p, i) => (
          <motion.li key={i} layout initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 70, scale: .8, transition: { delay: i * .05 } }} className="flex items-center gap-2 rounded-xl bg-[var(--f-tint)] px-3 py-1.5 text-sm"><KindIcon p={p} /><span className="min-w-0 truncate font-medium">{p.title}</span><span className="f-muted ml-auto shrink-0 text-xs">{describe(p, ctx.today)}</span></motion.li>
        ))}</AnimatePresence>
      </ul>
      <button type="button" className="f-pill f-pill-primary mt-3 w-full" disabled={!items.length} onClick={sort}><WandSparkles className="h-4 w-4" aria-hidden />Sort it</button>
      <p className="f-good mt-1 min-h-5 text-center text-sm font-medium" aria-live="polite">{sorted}</p>
    </Card>
  );
}

const TOP = ['The one thing', 'Then this', 'And this'];
export function TopThree({ ctx, week }: { ctx: Ctx; week: string[] }) {
  const { planner, today, save } = ctx;
  const list = TOP.map((_, i) => planner.days?.[today]?.top3?.[i] ?? { text: '', done: false });
  const set = (i: number, p: Partial<(typeof list)[number]>) => save(patchDay(planner, today, { top3: list.map((x, k) => (k === i ? { ...x, ...p } : x)) }));
  const free = list.findIndex(x => !x.text);
  const ideas = week.filter(w => w && !list.some(x => x.text === w));
  return (
    <Card label="Top three">
      <Title icon={Star} color="#d8a93a" hint="If only three things get done, these.">Top three</Title>
      <ol className="mt-2">
        {list.map((x, i) => (
          <li key={i} className="flex items-center gap-2 border-b border-[var(--f-line)] last:border-0">
            <button type="button" role="checkbox" aria-checked={x.done} aria-label={x.text || TOP[i]} disabled={!x.text} onClick={() => set(i, { done: !x.done })} className="pl-mini flex shrink-0 items-center justify-center">
              <motion.span animate={{ scale: x.done ? [1, 1.35, 1] : 1 }} className={`flex h-6 w-6 items-center justify-center rounded-full border-2 ${x.done ? 'border-transparent bg-[var(--f-accent)] text-white' : 'border-[var(--f-sec)]'}`}>{x.done && <Check className="h-4 w-4" strokeWidth={3} aria-hidden />}</motion.span>
            </button>
            <SavedText value={x.text} onSave={text => set(i, { text, ...(text ? {} : { done: false }) })} placeholder={TOP[i]} aria-label={TOP[i]} className={`min-h-12 w-full bg-transparent font-medium outline-none placeholder:text-[var(--f-sec)] ${x.done ? 'f-muted line-through' : ''}`} />
          </li>
        ))}
      </ol>
      {ideas.length > 0 && free >= 0 && <div className="mt-2 flex flex-wrap gap-2"><span className="f-muted w-full text-xs">From your reviews</span>{ideas.map(w => <button key={w} type="button" className="f-chip" onClick={() => set(free, { text: w })}><Plus className="h-3 w-3" aria-hidden />{w}</button>)}</div>}
    </Card>
  );
}
