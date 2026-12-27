'use client';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { PlannerReset } from '@/lib/types';
import { fmtSleep, valueOn, findTracker } from '@/lib/fitness';
import { goalValue, monthEnd, periodDays } from '@/lib/planner';
import { doneOn, tasksOn } from '@/lib/task-status';
import type { Ctx } from './ctx';
import { Card, Confetti, Flower, Roll, SavedText } from './bits';

const shift = (ym: string, n: number) => { const [y, m] = ym.split('-').map(Number); return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7); };
const nameOf = (ym: string) => new Date(`${ym}-15T12:00:00`).toLocaleDateString(undefined, { month: 'long' });

/** One page to close a month: what the numbers say, what to keep and leave, and three things to begin. */
export function MonthReset({ ctx }: { ctx: Ctx }) {
  const { data, planner, today, book, save } = ctx, thisMonth = today.slice(0, 7);
  // In the first week it is still last month's reset you want.
  const [ym, setYm] = useState(() => (Number(today.slice(8)) <= 7 && !planner.resets?.[shift(thisMonth, -1)]?.closedAt ? shift(thisMonth, -1) : thisMonth));
  const [cheer, setCheer] = useState(0), [thing, setThing] = useState('');
  const r = planner.resets?.[ym] ?? {}, begin = r.begin ?? [], set = (p: Partial<PlannerReset>) => save({ resets: { ...planner.resets, [ym]: { ...r, ...p } } });
  const numbers = (m: string) => {
    const days = periodDays('month', m).filter(d => d <= today), sleep = findTracker(data, 'sleep'), s = days.map(d => valueOn(sleep, d)).filter((v): v is number => !!v);
    let done = 0, due = 0; for (const d of days) if (d >= book.firstDay) { const c = book.count(d); done += c.done; due += c.due; }
    return [due ? Math.round((done / due) * 100) : null, days.reduce((n, d) => n + tasksOn(data.tasks, d).filter(t => doneOn(t, d)).length, 0), goalValue(data, { id: '', kind: 'gym', label: '' }, `${m}-01`, monthEnd(m)), s.length ? s.reduce((a, b) => a + b, 0) / s.length : null];
  };
  const now = numbers(ym), was = numbers(shift(ym, -1)), show: [string, (v: number) => string][] = [['of habits', v => `${v}%`], ['tasks done', String], ['workout days', String], ['sleep a night', fmtSleep]];
  return (
    <Card label="Monthly reset" className="relative mx-auto max-w-3xl overflow-hidden">
      <div className="flex items-center gap-1"><button type="button" className="f-icon-btn pl-mini" aria-label="Previous month" onClick={() => setYm(shift(ym, -1))}><ChevronLeft className="h-4 w-4" aria-hidden /></button><h2 className="fit-display px-2 text-2xl">{nameOf(ym)} {ym.slice(0, 4)}</h2><button type="button" className="f-icon-btn pl-mini" aria-label="Next month" disabled={ym >= thisMonth} onClick={() => setYm(shift(ym, 1))}><ChevronRight className="h-4 w-4" aria-hidden /></button>{r.closedAt && <span className="f-good ml-auto text-sm font-semibold">Closed</span>}</div>
      <motion.div key={ym} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }}>
        <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">{show.map(([l, f], i) => { const v = now[i], w = was[i], up = v != null && w != null ? Math.sign(Math.round((v - w) * 10)) : null; return <div key={l} className="rounded-2xl bg-[var(--f-tint)] p-3"><p className="text-xl font-bold">{v == null ? '—' : <Roll value={f(v)} />}</p><p className="f-muted text-sm">{v === 1 ? l.replace('tasks', 'task').replace('days', 'day') : l}</p><p className="f-muted mt-1 flex items-center gap-1 text-xs">{up == null ? 'nothing before it' : up === 0 ? 'same as before' : <>{up > 0 ? <ArrowUp className="h-3 w-3" aria-label="up" /> : <ArrowDown className="h-3 w-3" aria-label="down" />}was {f(w!)}</>}</p></div>; })}</div>
        <div className="mt-6 grid gap-5 sm:grid-cols-2">{([['word', `${nameOf(ym)} in one word`], ['keep', 'Worth keeping'], ['leave', 'Leave it behind']] as const).map(([k, q]) => <label key={k} className={`block text-sm font-semibold ${k === 'word' ? 'sm:col-span-2' : ''}`}>{q}<SavedText {...(k === 'word' ? { maxLength: 24 } : { rows: 2 })} className={k === 'word' ? 'fit-display mt-1 block w-full border-b border-[var(--f-line)] bg-transparent text-3xl italic outline-none focus:border-[var(--f-accent)]' : 'pl-ruled pl-hand mt-1 block font-normal'} value={r[k] ?? ''} onSave={v => set({ [k]: v.trim() || undefined })} /></label>)}</div>
        <h3 className="mt-6 text-sm font-semibold">Three things to begin in {nameOf(shift(ym, 1))}</h3>
        <ol className="mt-2 space-y-2">{begin.map((t, i) => <motion.li key={t} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-3 rounded-2xl bg-[var(--f-tint)] py-1 pl-4 pr-1"><b className="f-muted">{i + 1}</b><span className="min-w-0 flex-1 font-medium">{t}</span><button type="button" className="pl-mini flex items-center justify-center" aria-label={`Remove ${t}`} onClick={() => set({ begin: begin.filter(x => x !== t) })}><X className="h-4 w-4" aria-hidden /></button></motion.li>)}</ol>
        {begin.length < 3 && <form className="mt-2 flex gap-2" onSubmit={e => { e.preventDefault(); const v = thing.trim(); if (v && !begin.includes(v)) set({ begin: [...begin, v] }); setThing(''); }}><input className="f-input" aria-label="Something to begin" value={thing} onChange={e => setThing(e.target.value)} /><button className="f-pill" disabled={!thing.trim()}>Add</button></form>}
        <div className="mt-6 flex flex-col items-center"><Flower bloom={r.closedAt ? 1 : [r.word, r.keep, r.leave, begin.length].filter(Boolean).length * .22} color="#e07a98" className="h-32 w-24" />{cheer > 0 && <Confetti key={cheer} count={30} />}
          {r.closedAt ? <button type="button" className="f-pill mt-2 text-sm" onClick={() => set({ closedAt: undefined })}>Open it again</button> : <button type="button" className="f-pill f-pill-primary mt-3 px-8" onClick={() => { set({ closedAt: new Date().toISOString() }); setCheer(c => c + 1); }}>Close {nameOf(ym)}</button>}</div>
      </motion.div>
    </Card>
  );
}
