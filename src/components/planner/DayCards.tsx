'use client';
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Minus, Pause, Play, Plus, Trash2 } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import { addDays, findTracker, fmtSleep, valueOn } from '@/lib/fitness';
import { nextMark, patchDay, setSleep, sinceDays, sleepIsSynced, slipped } from '@/lib/planner-habits';
import type { Ctx } from './ctx';
import { FACES, Card, Confetti, Face, RingBar, Roll, SavedText, Title } from './bits';

const letter = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { weekday: 'narrow' });
const last7 = (today: string) => Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));

function Bars({ ctx, value, goal, color, label }: { ctx: Ctx; value: (d: string) => number; goal: number; color: string; label: string }) {
  const days = last7(ctx.today), max = Math.max(goal * 1.15, ...days.map(value));
  return (
    <div className="relative mt-3 flex h-20 gap-1.5" role="img" aria-label={label}>
      <span className="absolute inset-x-0 border-t border-dashed border-[var(--f-sec)] opacity-60" style={{ bottom: `calc(${(goal / max) * 60}px + 18px)` }} aria-hidden />
      {days.map(d => <span key={d} className="flex flex-1 flex-col justify-end text-center"><motion.span className="block rounded-md" style={{ background: color, opacity: d === ctx.today ? 1 : .45 }} initial={{ height: 0 }} animate={{ height: Math.max(3, (value(d) / max) * 60) }} transition={{ type: 'spring', stiffness: 170, damping: 17 }} /><span className="f-muted h-[18px] text-[11px]">{letter(d)}</span></span>)}
    </div>
  );
}

export function Sleep({ ctx }: { ctx: Ctx }) {
  const { data, today, onDataChange } = ctx;
  const t = findTracker(data, 'sleep'), of = (d: string) => valueOn(t, d) ?? 0, h = of(today), synced = sleepIsSynced(data, today);
  const nights = last7(today).map(of).filter(Boolean), avg = nights.length ? nights.reduce((a, b) => a + b, 0) / nights.length : null;
  const step = (by: number) => onDataChange(setSleep(data, (h || (by > 0 ? 7 : 0)) + (h ? by : 0), today, uuidv4));
  return (
    <Card label="Sleep">
      <Title hint={avg == null ? 'How long did you sleep?' : `7-night average ${fmtSleep(avg)}`}>Sleep</Title>
      <div className="mt-2 flex items-center justify-between"><p className="text-3xl font-bold">{h ? <Roll value={fmtSleep(h)} /> : '—'}</p>
        {synced ? <span className="f-muted text-xs">From Fitbit</span> : <span className="flex gap-1.5"><button type="button" className="f-icon-btn pl-mini" aria-label="15 minutes less" disabled={!h} onClick={() => step(-.25)}><Minus className="h-4 w-4" aria-hidden /></button><button type="button" className="f-icon-btn pl-mini" aria-label="15 minutes more" onClick={() => step(.25)}><Plus className="h-4 w-4" aria-hidden /></button></span>}</div>
      <Bars ctx={ctx} value={of} goal={t?.goal ?? 8} color="var(--f-sleep)" label="Sleep over the last seven nights" />
    </Card>
  );
}

/** Focus timer. The start time is saved, so it keeps counting through a reload. */
export function Focus({ ctx }: { ctx: Ctx }) {
  const { planner, today, save } = ctx;
  const started = planner.focusStartedAt ? Date.parse(planner.focusStartedAt) : null;
  const [, tick] = useState(0);
  useEffect(() => { if (!started) return; const t = setInterval(() => tick(n => n + 1), 1000); return () => clearInterval(t); }, [started]);
  const secs = started ? Math.max(0, Math.floor((Date.now() - started) / 1000)) : 0, done = planner.days?.[today]?.focusMin ?? 0;
  const add = (m: number) => patchDay(planner, today, { focusMin: Math.max(0, done + m) });
  // A timer left running overnight counts for at most four hours.
  const stop = () => save({ days: add(Math.min(240, Math.round(secs / 60))).days, focusStartedAt: undefined });
  return (
    <Card label="Focus">
      <Title hint="Two hours is a good day.">Focus</Title>
      <div className="mt-3 flex items-center gap-4">
        <RingBar pct={(done + secs / 60) / 120} size={104} stroke={10} color="var(--f-coral)"><span className="block text-center">{started ? <b className="text-lg tabular-nums">{`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`}</b> : <b className="text-2xl"><Roll value={done} /></b>}<span className="f-muted block text-xs">{started ? 'running' : 'min'}</span></span></RingBar>
        <div className="min-w-0 flex-1 space-y-2">
          <button type="button" className={`f-pill w-full px-2 text-sm ${started ? '' : 'f-pill-primary'}`} onClick={() => (started ? stop() : save({ focusStartedAt: new Date().toISOString() }))}>{started ? <><Pause className="h-4 w-4" aria-hidden />Stop</> : <><Play className="h-4 w-4" aria-hidden />Start</>}</button>
          <div className="flex gap-1.5">{[-10, 25].map(m => <button key={m} type="button" className="f-pill flex-1 px-1 text-sm" disabled={m < 0 && !done} aria-label={`${m > 0 ? 'Add' : 'Take off'} ${Math.abs(m)} minutes`} onClick={() => save(add(m))}>{m > 0 ? `+${m}` : m}</button>)}</div>
        </div>
      </div>
    </Card>
  );
}

export function Reading({ ctx }: { ctx: Ctx }) {
  const { planner, today, save } = ctx;
  const goal = planner.pagesGoal ?? 20, pages = planner.days?.[today]?.pages ?? 0, week = last7(today).reduce((s, d) => s + (planner.days?.[d]?.pages ?? 0), 0);
  const book = planner.books.find(b => b.status === 'reading');
  return (
    <Card label="Reading">
      <Title hint={book ? book.title : 'Add a book under 2027'}>Reading</Title>
      <p className="mt-2 text-3xl font-bold"><Roll value={pages} /> <span className="f-muted text-sm font-normal">of {goal} pages</span></p>
      <div className="relative mt-3 flex h-12 items-end gap-[3px] border-b-4 border-[#8a6446]" aria-hidden>
        {Array.from({ length: 20 }, (_, i) => { const on = i < Math.round((pages / goal) * 20); return <motion.span key={i} className="flex-1 rounded-t-[3px]" style={{ height: `${62 + ((i * 37) % 38)}%`, background: ['#9b7fe0', '#e0905a', '#4caf7d', '#3b9ed8', '#e07a98'][i % 5] }} initial={false} animate={{ opacity: on ? 1 : .14, y: on ? 0 : 3, rotate: on && i % 7 === 3 ? 4 : 0 }} transition={{ type: 'spring', stiffness: 260, damping: 15, delay: on ? (i % 5) * .03 : 0 }} />; })}
      </div>
      <p className="f-muted mt-2 text-xs">{week} pages this past week</p>
      <div className="mt-2 flex gap-1.5">{[-1, 1, 5, 10].map(n => <button key={n} type="button" className="f-pill flex-1 px-1 text-sm" disabled={n < 0 && !pages} aria-label={`${n > 0 ? 'Add' : 'Take off'} ${Math.abs(n)} pages`} onClick={() => save(patchDay(planner, today, { pages: Math.max(0, pages + n) }))}>{n > 0 ? `+${n}` : n}</button>)}</div>
    </Card>
  );
}

const ENERGY = ['Empty', 'Low', 'Steady', 'High', 'Full'];
export function CheckIn({ ctx }: { ctx: Ctx }) {
  const { planner, today, save } = ctx, d = planner.days?.[today] ?? {};
  return (
    <Card label="Check-in">
      <Title>Check-in</Title>
      <p className="f-muted mt-2 text-sm">Mood{d.mood ? `: ${FACES[d.mood - 1]}` : ''}</p>
      <div className="flex justify-between" role="radiogroup" aria-label="Mood">{FACES.map((f, i) => <motion.button key={f} type="button" role="radio" aria-checked={d.mood === i + 1} aria-label={f} whileTap={{ scale: .8 }} animate={{ scale: d.mood === i + 1 ? 1.15 : 1 }} className="pl-mini flex items-center justify-center" onClick={() => save(patchDay(planner, today, { mood: d.mood === i + 1 ? undefined : i + 1 }))}><Face level={i + 1} on={!d.mood || d.mood === i + 1} /></motion.button>)}</div>
      <p className="f-muted mt-3 text-sm">Energy{d.energy ? `: ${ENERGY[d.energy - 1]}` : ''}</p>
      <div className="flex h-14 items-end gap-1.5" role="radiogroup" aria-label="Energy">{ENERGY.map((f, i) => <button key={f} type="button" role="radio" aria-checked={d.energy === i + 1} aria-label={f} className="flex h-full min-w-0 flex-1 items-end" onClick={() => save(patchDay(planner, today, { energy: d.energy === i + 1 ? undefined : i + 1 }))}><motion.span className="w-full rounded-lg" style={{ height: `${28 + i * 18}%` }} animate={{ background: i < (d.energy ?? 0) ? '#f5c542' : 'rgba(130,150,150,.22)' }} transition={{ delay: i * .04 }} /></button>)}</div>
    </Card>
  );
}

export function OneLine({ ctx }: { ctx: Ctx }) {
  const { planner, today, save } = ctx;
  const old = Object.entries(planner.days ?? {}).filter(([d, x]) => d < today && x.line).sort(([a], [b]) => b.localeCompare(a)).slice(0, 3);
  return (
    <Card label="One line a day">
      <Title hint="What is worth remembering about today?">One line a day</Title>
      <SavedText rows={2} className="pl-ruled pl-hand mt-3 block" aria-label="One line about today" placeholder="Rain on the roof…" value={planner.days?.[today]?.line ?? ''} onSave={line => save(patchDay(planner, today, { line: line.trim() || undefined }))} />
      <ul className="mt-3 space-y-1">{old.map(([d, x]) => <li key={d} className="flex gap-3 text-sm"><span className="f-muted w-12 shrink-0 pt-1 text-xs">{new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' })}</span><span className="pl-hand">{x.line}</span></li>)}</ul>
    </Card>
  );
}

/** Things you're staying off: days since, the next mark, and the best run. */
export function DaysSince({ ctx }: { ctx: Ctx }) {
  const { planner, today, save } = ctx, list = planner.since ?? [];
  const [name, setName] = useState('');
  return (
    <Card label="Days since">
      <Title hint="Things you’re leaving behind.">Days since</Title>
      <ul className="mt-2"><AnimatePresence initial={false}>{list.map(s => {
        const n = sinceDays(s, today), mark = nextMark(n), best = Math.max(n, s.best);
        return (
          <motion.li key={s.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, x: 40 }} className="relative flex items-center gap-3 border-b border-[var(--f-line)] py-3 last:border-0">
            <span className="w-12 text-center"><b className="fit-display text-3xl"><Roll value={n} /></b><span className="f-muted block text-[11px]">{n === 1 ? 'day' : 'days'}</span></span>
            <span className="min-w-0 flex-1"><b className="block truncate text-sm">{s.name}</b><span className="my-1.5 block h-1.5 overflow-hidden rounded-full bg-[var(--f-tint)]"><motion.span className="block h-full rounded-full bg-[var(--f-accent)]" initial={{ width: 0 }} animate={{ width: `${(n / mark) * 100}%` }} /></span><span className="f-muted text-xs">{mark - n} to go to {mark}, best {best}</span></span>
            <button type="button" className="f-pill px-3 text-xs" onClick={() => save({ since: list.map(x => (x.id === s.id ? slipped(x, today) : x)) })} disabled={!n}>Slipped</button>
            <button type="button" className="pl-mini f-muted -ml-2 flex items-center justify-center" aria-label={`Remove ${s.name}`} onClick={() => save({ since: list.filter(x => x.id !== s.id) })}><Trash2 className="h-4 w-4" aria-hidden /></button>
            {n > 0 && [7, 30, 100, 365].includes(n) && <Confetti count={14} />}
          </motion.li>);
      })}</AnimatePresence></ul>
      <form className="mt-2 flex gap-2" onSubmit={e => { e.preventDefault(); if (!name.trim()) return; save({ since: [...list, { id: uuidv4(), name: name.trim(), since: today, best: 0 }] }); setName(''); }}><input className="f-input" value={name} onChange={e => setName(e.target.value)} placeholder="No phone at dinner" aria-label="Something to stay off" /><button className="f-pill" disabled={!name.trim()}>Add</button></form>
    </Card>
  );
}
