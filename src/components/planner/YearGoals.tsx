'use client';
import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Plus, Trash2, Trophy } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import type { PlannerYearGoal } from '@/lib/types';
import { COLORS, daysBetween, habitsOf, tone, yearGoalProgress } from '@/lib/planner-habits';
import type { Ctx } from './ctx';
import { Card, Confetti, RingBar, Roll, Title } from './bits';

const money = (v: number, unit?: string) => (unit && unit.length <= 1 ? `${unit}${v.toLocaleString()}` : `${v.toLocaleString()}${unit ? ` ${unit}` : ''}`);

function Goal({ g, ctx, set, remove }: { g: PlannerYearGoal; ctx: Ctx; set: (p: Partial<PlannerYearGoal>) => void; remove: () => void }) {
  const [step, setStep] = useState('');
  const { value, target, pct } = yearGoalProgress(g, ctx.book, ctx.data);
  const left = g.due ? daysBetween(ctx.today, g.due) : null;
  const habit = habitsOf(ctx.data).find(h => h.id === g.habitId);
  return (
    <motion.li layout initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: .9 }} className="relative rounded-3xl border border-[var(--f-line)] p-4">
      <div className="flex items-center gap-3">
        <RingBar pct={pct} size={58} stroke={6} color={tone(g.color)}><b className="text-xs tabular-nums">{Math.round(pct * 100)}%</b></RingBar>
        <div className="min-w-0 flex-1"><h3 className="font-semibold leading-tight">{g.title}</h3>
          <p className="f-muted text-sm">{[g.area, g.from && g.from > ctx.today ? `starts in ${daysBetween(ctx.today, g.from)} days` : left == null ? null : left < 0 ? `${-left} days past` : left === 0 ? 'due today' : `${left} days left`].filter(Boolean).join(', ')}</p></div>
        <button type="button" className="f-icon-btn pl-mini border-0" aria-label={`Remove goal ${g.title}`} onClick={remove}><Trash2 className="f-muted h-4 w-4" aria-hidden /></button>
      </div>
      {g.type === 'milestones' ? (
        <ul className="mt-2">{(g.milestones ?? []).map(m => (
          <li key={m.id}><button type="button" role="checkbox" aria-checked={m.done} className="flex min-h-11 w-full items-center gap-2.5 text-left text-sm" onClick={() => set({ milestones: g.milestones!.map(x => (x.id === m.id ? { ...x, done: !x.done } : x)) })}>
            <span className="flex h-5 w-5 items-center justify-center rounded-full border-2 text-white" style={m.done ? { background: tone(g.color), borderColor: tone(g.color) } : { borderColor: 'var(--f-sec)' }}>{m.done && <Check className="h-3 w-3" strokeWidth={4} aria-hidden />}</span><span className={m.done ? 'f-muted line-through' : ''}>{m.text}</span></button></li>
        ))}
          <li><form onSubmit={e => { e.preventDefault(); if (step.trim()) { set({ milestones: [...(g.milestones ?? []), { id: uuidv4(), text: step.trim(), done: false }] }); setStep(''); } }}><input className="f-input !py-2 text-sm" placeholder="Add a milestone" aria-label={`Add a milestone to ${g.title}`} value={step} onChange={e => setStep(e.target.value)} /></form></li></ul>
      ) : g.type === 'amount' ? (
        <div className="mt-3 flex items-center gap-2"><p className="min-w-0 flex-1 text-xl font-bold"><Roll value={money(value, g.unit)} /> <span className="f-muted text-sm font-normal">of {money(target, g.unit)}</span></p>
          <form className="flex gap-1.5" onSubmit={e => { e.preventDefault(); const n = Number(step); if (n) { set({ current: Math.max(0, value + n) }); setStep(''); } }}><input className="f-input !w-24 !py-2 text-sm" inputMode="numeric" placeholder="Amount" aria-label={`Add to ${g.title}`} value={step} onChange={e => setStep(e.target.value)} /><button className="f-pill pl-mini px-0" aria-label="Add amount" disabled={!Number(step)}><Plus className="h-4 w-4" aria-hidden /></button></form></div>
      ) : g.type === 'weight' ? <p className="mt-3 text-xl font-bold"><Roll value={value} /> <span className="f-muted text-sm font-normal">{g.unit} now, from {g.current} to {target}</span></p>
      : g.type === 'books' ? <p className="mt-3 text-xl font-bold"><Roll value={value} /> <span className="f-muted text-sm font-normal">of {target} books finished</span></p>
      : <p className="mt-3 text-xl font-bold"><Roll value={value} /> <span className="f-muted text-sm font-normal">of {target} days{habit ? `, counted from “${habit.name}”` : '. Its habit was removed'}</span></p>}
      <div className="mt-3 h-2 overflow-hidden rounded-full" style={{ background: `color-mix(in srgb, ${tone(g.color)} 20%, transparent)` }}><motion.div className="h-full rounded-full" style={{ background: tone(g.color) }} initial={{ width: 0 }} whileInView={{ width: `${pct * 100}%` }} viewport={{ once: true }} key={value} transition={{ duration: 1, ease: [.23, 1, .32, 1] }} /></div>
      {pct >= 1 && <Confetti />}
    </motion.li>
  );
}

/** Year goals: milestones, an amount, or days of a habit, which count themselves. */
export function YearGoals({ ctx }: { ctx: Ctx }) {
  const { planner, save, data, today } = ctx;
  const goals = planner.yearGoals ?? [], habits = habitsOf(data).filter(h => !h.removedOn);
  const [open, setOpen] = useState(false), [type, setType] = useState<PlannerYearGoal['type']>('habit');
  const [f, setF] = useState({ title: '', area: '', due: '', target: '', unit: '', habitId: '' });
  const ok = f.title.trim() && (type === 'milestones' || Number(f.target) > 0);
  const add = (e: React.FormEvent) => {
    e.preventDefault(); if (!ok) return;
    save({ yearGoals: [...goals, { id: uuidv4(), title: f.title.trim(), area: f.area.trim() || undefined, due: f.due || undefined, color: COLORS[(goals.length + 4) % COLORS.length], type,
      ...(type === 'milestones' ? { milestones: [] } : { target: Number(f.target) }), ...(type === 'amount' ? { current: 0, unit: f.unit.trim() || undefined } : {}), ...(type === 'habit' ? { habitId: f.habitId || habits[0]?.id, from: today } : {}) }] });
    setF({ title: '', area: '', due: '', target: '', unit: '', habitId: '' }); setOpen(false);
  };
  const field = (k: keyof typeof f, placeholder: string, extra: object = {}) => <input className="f-input" placeholder={placeholder} aria-label={placeholder} value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} {...extra} />;
  return (
    <Card label="Year goals">
      <Title icon={Trophy} color="#4caf7d" hint="Filled in from your own numbers. Most count themselves; change or remove any." right={<button type="button" className="f-pill pl-mini px-3 text-sm" aria-expanded={open} onClick={() => setOpen(o => !o)}><Plus className="h-4 w-4" aria-hidden />Goal</button>}>Goals for the year</Title>
      <AnimatePresence>
        {open && (
          <motion.form onSubmit={add} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden"><div className="grid gap-2 p-1 pt-4 sm:grid-cols-2">
            <div className="flex gap-1.5 sm:col-span-2" role="group" aria-label="Goal type">{([['habit', 'Habit days'], ['amount', 'Amount'], ['milestones', 'Milestones']] as const).map(([id, l]) => <button key={id} type="button" className="f-pill flex-1 px-2 text-sm" data-on={type === id} aria-pressed={type === id} onClick={() => setType(id)}>{l}</button>)}</div>
            {field('title', 'Goal, e.g. Meditate 200 days')}{field('area', 'Area, e.g. Health (optional)')}
            {type === 'habit' && <select className="f-input" aria-label="Habit" value={f.habitId || habits[0]?.id} onChange={e => setF({ ...f, habitId: e.target.value })}>{habits.map(h => <option key={h.id} value={h.id}>{h.name}</option>)}</select>}
            {type !== 'milestones' && field('target', type === 'habit' ? 'Number of days' : 'Target amount', { inputMode: 'numeric' })}
            {type === 'amount' && field('unit', 'Unit, e.g. ₹ or km')}
            <label className="f-muted flex items-center gap-2 text-sm">By<input type="date" className="f-input" min={today} value={f.due} onChange={e => setF({ ...f, due: e.target.value })} /></label>
            <button className="f-pill f-pill-primary sm:col-span-2" disabled={!ok}>Add goal</button>
          </div></motion.form>
        )}
      </AnimatePresence>
      <ul className="mt-4 grid items-start gap-3 md:grid-cols-2 xl:grid-cols-3"><AnimatePresence>{goals.map(g => <Goal key={g.id} g={g} ctx={ctx} set={p => save({ yearGoals: goals.map(x => (x.id === g.id ? { ...x, ...p } : x)) })} remove={() => save({ yearGoals: goals.filter(x => x.id !== g.id) })} />)}</AnimatePresence></ul>
      {!goals.length && !open && <p className="f-muted mt-3 text-sm">Add your first one, like “Read on 200 nights”.</p>}
    </Card>
  );
}
