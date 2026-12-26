'use client';
import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { PlannerReview, Task } from '@/lib/types';
import { addDays, fmtSleep } from '@/lib/fitness';
import { dowOf, eventsOn, weekDays, weekKeyOf } from '@/lib/planner';
import { moodOn, reviewWeek, weekNumbers } from '@/lib/planner-habits';
import { doneOn, movedTo, skipOn, skippedOn, taskDay, tasksOn } from '@/lib/task-status';
import type { Ctx } from './ctx';
import { FACES, Card, Confetti, Face, Flower, RingBar, Roll, SavedText } from './bits';

const STEPS = ['Look back', 'Put it into words', 'Loose ends', 'The week ahead', 'Close'];
const PROMPTS = [['proud', 'What are you proud of?'], ['heavy', 'What felt heavy?'], ['differently', 'What will you do differently?']] as const;
const short = (d: string, o: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) => new Date(`${d}T12:00:00`).toLocaleDateString(undefined, o);
const mins = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`);

/** Five steps that close a week: look back, write, tidy up, plan the next one, rate it. */
export function WeeklyReview({ ctx }: { ctx: Ctx }) {
  const { planner, data, today, book, save, onDataChange } = ctx;
  const [monday, setMonday] = useState(() => reviewWeek(planner, today));
  const review = planner.reviews?.[monday] ?? {};
  const [step, setStep] = useState(review.closedAt ? 4 : 0), [dir, setDir] = useState(1), [cheer, setCheer] = useState(0), [thing, setThing] = useState('');
  const days = weekDays(monday), next = addDays(monday, 7), nextDays = weekDays(next);
  const set = (p: Partial<PlannerReview>) => save({ reviews: { ...planner.reviews, [monday]: { ...review, ...p } } });
  const go = (i: number) => { setDir(i > step ? 1 : -1); setStep(i); };
  const week = (n: number) => { const m = addDays(monday, n * 7); if (m > weekKeyOf(today)) return; setMonday(m); setDir(n); setStep(planner.reviews?.[m]?.closedAt ? 4 : 0); setCheer(0); };

  const nowN = weekNumbers(data, book, monday, today), was = weekNumbers(data, book, addDays(monday, -7), today);
  const stats = [
    { label: 'of habits', v: nowN.habitsPct, w: was.habitsPct, f: (x: number) => `${x}%` }, { label: 'tasks done', v: nowN.tasks, w: was.tasks, f: String },
    { label: 'focused', v: nowN.focusMin, w: was.focusMin, f: mins }, { label: 'sleep a night', v: nowN.sleep, w: was.sleep, f: fmtSleep },
  ];
  const lines = days.map(d => planner.days?.[d]?.line).filter(Boolean);
  // Left open: one-off tasks from this week whose day has come, not done and not already let go.
  const loose = data.tasks.filter(t => { const d = t.type === 'single' ? taskDay(t.date) : ''; return d >= monday && d <= days[6] && d <= today && !doneOn(t, d) && !skippedOn(t, d); });
  const change = (id: string, f: (t: Task) => Task) => onDataChange({ ...data, tasks: data.tasks.map(t => (t.id === id ? f(t) : t)) });
  const things = review.next ?? [];

  return (
    <Card label="Weekly review" className="mx-auto max-w-3xl overflow-hidden">
      <div className="flex items-center gap-1">
        <button type="button" className="f-icon-btn pl-mini" aria-label="Previous week" onClick={() => week(-1)}><ChevronLeft className="h-4 w-4" aria-hidden /></button>
        <h2 className="fit-display px-2 text-2xl">{short(monday)} to {short(days[6])}</h2>
        <button type="button" className="f-icon-btn pl-mini" aria-label="Next week" disabled={next > weekKeyOf(today)} style={{ opacity: next > weekKeyOf(today) ? .3 : 1 }} onClick={() => week(1)}><ChevronRight className="h-4 w-4" aria-hidden /></button>
        {review.closedAt && <span className="f-good ml-auto text-sm font-semibold">Closed</span>}
      </div>

      <ol className="relative mt-5 grid grid-cols-5">
        <span className="absolute left-[10%] right-[10%] top-[21px] h-0.5 bg-[var(--f-line)]" aria-hidden><motion.span className="block h-full origin-left bg-[var(--f-accent)]" animate={{ scaleX: step / 4 }} transition={{ type: 'spring', stiffness: 120, damping: 20 }} /></span>
        {STEPS.map((s, i) => {
          const done = i < step || !!review.closedAt;
          return <li key={s} className="relative text-center"><button type="button" aria-current={i === step ? 'step' : undefined} aria-label={`Step ${i + 1}: ${s}`} onClick={() => go(i)} className="mx-auto flex h-11 w-11 items-center justify-center">
            <motion.span animate={{ scale: i === step ? 1.15 : 1 }} className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold transition-colors ${i === step ? 'bg-[var(--f-deep)] text-white dark:text-[#04201f]' : done ? 'bg-[var(--f-soft)] text-[var(--f-deep)]' : 'border border-[var(--f-line)] bg-[var(--f-card)] f-muted'}`}>{done && i !== step ? <Check className="h-4 w-4" strokeWidth={3} aria-hidden /> : i + 1}</motion.span></button>
            <span className={`block text-xs leading-tight ${i === step ? 'font-semibold' : 'f-muted'} max-sm:sr-only`}>{s}</span></li>;
        })}
      </ol>

      <AnimatePresence mode="wait" custom={dir} initial={false}>
        <motion.div key={`${monday}-${step}`} custom={dir} variants={{ in: (d: number) => ({ opacity: 0, x: 60 * d }), on: { opacity: 1, x: 0 }, out: (d: number) => ({ opacity: 0, x: -60 * d }) }} initial="in" animate="on" exit="out" transition={{ duration: .26, ease: [.23, 1, .32, 1] }} className="mt-6 min-h-[340px]">
          {step === 0 && <>
            <h3 className="fit-display text-xl">What the week held</h3>
            <div className="mt-3 grid grid-cols-7 gap-1">{days.map((d, i) => { const c = book.count(d), m = moodOn(data, d); return (
              <motion.div key={d} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 15, delay: i * .05 }} className="flex flex-col items-center gap-1" role="img" aria-label={`${short(d, { weekday: 'long' })}: ${c.done} of ${c.due} habits${m ? `, mood ${FACES[m - 1]}` : ''}`}>
                <RingBar pct={d <= today && c.due ? c.done / c.due : 0} size={42} stroke={4}>{m ? <Face level={m} size={26} /> : <span className="f-muted text-xs">{Number(d.slice(8))}</span>}</RingBar><span className="f-muted text-xs">{short(d, { weekday: 'short' })}</span></motion.div>); })}</div>
            <div className="mt-4 grid grid-cols-2 gap-2">{stats.map(s => { const up = s.v != null && s.w != null ? Math.sign(Math.round((s.v - s.w) * 100)) : null; return (
              <div key={s.label} className="rounded-2xl bg-[var(--f-tint)] p-3"><p className="text-xl font-bold">{s.v == null ? '—' : <Roll value={s.f(s.v)} />}</p><p className="f-muted text-sm">{s.label}</p>
                <p className="f-muted mt-1 flex items-center gap-1 text-xs">{up == null ? 'nothing to compare yet' : up === 0 ? 'same as before' : <>{up > 0 ? <ArrowUp className="h-3 w-3" aria-label="up" /> : <ArrowDown className="h-3 w-3" aria-label="down" />}was {s.f(s.w!)}</>}</p></div>); })}</div>
            {lines.length > 0 && <p className="pl-hand mt-4 flex flex-wrap gap-x-6">{lines.map((l, i) => <motion.span key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .3 + i * .12 }}>{l}</motion.span>)}</p>}
          </>}
          {step === 1 && <><h3 className="fit-display text-xl">Put it into words</h3>{PROMPTS.map(([k, q]) => <label key={k} className="mt-4 block text-sm"><span className="f-muted">{q}</span><SavedText rows={2} className="pl-ruled pl-hand mt-1 block" value={review[k] ?? ''} onSave={v => set({ [k]: v })} /></label>)}</>}
          {step === 2 && (loose.length ? <><h3 className="fit-display text-xl">{loose.length} left open</h3><p className="f-muted text-sm">Bring it along, or let it go.</p>
            <ul className="mt-3 space-y-2"><AnimatePresence>{loose.map(t => (
              <motion.li key={t.id} layout exit={{ opacity: 0, x: 120 }} className="flex flex-wrap items-center gap-2 rounded-2xl bg-[var(--f-tint)] p-3"><span className="min-w-0 flex-1 font-medium">{t.title}<span className="f-muted block text-xs">{short(taskDay(t.date), { weekday: 'long' })}</span></span>
                <button type="button" className="f-pill px-3 text-sm" onClick={() => change(t.id, x => movedTo(x, next > today ? next : today))}>To {next > today ? 'next Monday' : 'today'}</button><button type="button" className="f-pill px-3 text-sm" onClick={() => change(t.id, x => skipOn(x, taskDay(x.date)))}>Let it go</button></motion.li>))}</AnimatePresence></ul></>
            : <div className="flex flex-col items-center pt-10 text-center"><motion.span initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 160, damping: 11 }} className="flex h-20 w-20 items-center justify-center rounded-full bg-[var(--f-soft)] text-[var(--f-deep)]"><Check className="h-9 w-9" aria-hidden /></motion.span><h3 className="fit-display mt-4 text-2xl">Nothing left open</h3><p className="f-muted">A clean start is waiting.</p></div>)}
          {step === 3 && <><h3 className="fit-display text-xl">Three things for next week</h3>
            <ol className="mt-3 space-y-2"><AnimatePresence>{things.map((t, i) => <motion.li key={t} layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex items-center gap-3 rounded-2xl bg-[var(--f-tint)] py-1 pl-4 pr-1"><b className="f-muted">{i + 1}</b><span className="min-w-0 flex-1 font-medium">{t}</span><button type="button" className="pl-mini flex items-center justify-center" aria-label={`Remove ${t}`} onClick={() => set({ next: things.filter(x => x !== t) })}><X className="h-4 w-4" aria-hidden /></button></motion.li>)}</AnimatePresence></ol>
            {things.length < 3 && <form className="mt-2 flex gap-2" onSubmit={e => { e.preventDefault(); const v = thing.trim(); if (v && !things.includes(v)) set({ next: [...things, v] }); setThing(''); }}><input className="f-input" value={thing} onChange={e => setThing(e.target.value)} placeholder={['The most important thing', 'And then', 'One more'][things.length]} aria-label="A thing for next week" /><button className="f-pill" disabled={!thing.trim()}>Add</button></form>}
            <div className="mt-4 grid grid-cols-7 gap-1.5">{nextDays.map(d => { const load = [...eventsOn(planner.events, d).map(e => (e.kind === 'block' ? 'var(--f-coral)' : 'var(--f-accent)')), ...tasksOn(data.tasks, d).map(() => 'var(--f-sun)')]; return (
              <div key={d} className="flex min-h-[92px] flex-col items-center rounded-xl bg-[var(--f-tint)] px-1.5 py-2" role="img" aria-label={`${short(d, { weekday: 'long' })}: ${load.length} planned`}><b className="text-xs">{short(d, { weekday: 'narrow' })}</b><span className="f-muted text-xs">{Number(d.slice(8))}</span>{load.slice(0, 5).map((c, i) => <motion.i key={i} className="mt-1 h-1 w-full origin-left rounded-full" style={{ background: c }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: .1 + dowOf(d) * .05 + i * .05 }} />)}{load.length > 5 && <span className="f-muted text-[11px]">+{load.length - 5}</span>}</div>); })}</div>
          </>}
          {step === 4 && <div className="relative flex flex-col items-center text-center">
            <Flower bloom={review.closedAt ? 1 : review.mood ? .7 : .25} color="#a884dc" className="h-44 w-32" />{cheer > 0 && <Confetti key={cheer} count={34} />}
            <h3 className="fit-display mt-2 text-2xl">How was this week?</h3>
            <div className="mt-4 flex gap-1 sm:gap-3" role="radiogroup" aria-label="Mood for the week">{FACES.map((f, i) => <motion.button key={f} type="button" role="radio" aria-checked={review.mood === i + 1} aria-label={f} whileHover={{ y: -4 }} whileTap={{ scale: .85 }} animate={{ scale: review.mood === i + 1 ? 1.18 : 1 }} onClick={() => set({ mood: i + 1 })} className="flex h-14 w-14 items-center justify-center rounded-full"><Face level={i + 1} on={!review.mood || review.mood === i + 1} size={44} /></motion.button>)}</div>
            {review.closedAt ? <><p className="f-muted mt-5" aria-live="polite">This week is closed.</p><button type="button" className="f-pill mt-2 text-sm" onClick={() => set({ closedAt: undefined })}>Open it again</button></>
              : <button type="button" className="f-pill f-pill-primary mt-6 px-8" disabled={!review.mood} onClick={() => { set({ closedAt: new Date().toISOString() }); setCheer(c => c + 1); }}>Close the week</button>}
          </div>}
        </motion.div>
      </AnimatePresence>
      <div className="mt-5 flex justify-between">
        {step > 0 ? <button type="button" className="f-pill" onClick={() => go(step - 1)}><ArrowLeft className="h-4 w-4" aria-hidden />Back</button> : <span />}
        {step < 4 && <button type="button" className="f-pill f-pill-primary" onClick={() => go(step + 1)}>{STEPS[step + 1]}<ArrowRight className="h-4 w-4" aria-hidden /></button>}
      </div>
    </Card>
  );
}
