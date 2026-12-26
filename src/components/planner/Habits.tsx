'use client';
import { useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import { Check, Flame, Moon, Plus, X } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import type { HabitSource } from '@/lib/types';
import { addDays } from '@/lib/fitness';
import { COLORS, DAYS_PER_PASS, HABIT_UNIT, HABIT_XP, MAX_PASSES, coverDay, habitsOf, toggleHabit, tone, type HabitView } from '@/lib/planner-habits';
import type { Ctx } from './ctx';
import { Card, Flower, RingBar, Roll, Title, WAVE } from './bits';

const SOURCES: { id: HabitSource; label: string }[] = [
  { id: 'manual', label: 'I tick it myself' }, { id: 'water', label: 'Water target reached' }, { id: 'supplements', label: 'All supplements taken' }, { id: 'steps', label: 'Steps' },
  { id: 'gym', label: 'A workout logged' }, { id: 'journal', label: 'A journal entry written' }, { id: 'sleep', label: 'Hours slept' }, { id: 'tracker', label: 'Any log tracker' },
];
const n = (v: number) => (Math.round(v * 10) / 10).toLocaleString();

function Tile({ view, onTick, onRemove, editing }: { view: HabitView; onTick: () => void; onRemove: () => void; editing: boolean }) {
  const { doneToday, value, target, streak } = view, habit = { ...view.habit, color: tone(view.habit.color) };
  const [xp, setXp] = useState(0);
  const manual = habit.source === 'manual', p = doneToday ? 1 : Math.min(.96, target ? value / target : 0);
  const status = doneToday ? 'Done' : target > 1 || habit.source === 'supplements' ? `${n(value)} / ${n(target)} ${HABIT_UNIT[habit.source] ?? ''}` : 'Not yet';
  const body = (
    <>
      <span className="pl-liquid" style={{ '--p': .06 + p * .94 } as React.CSSProperties} aria-hidden>
        <svg viewBox="0 -10 400 280" preserveAspectRatio="none" className="h-full w-full"><g className="pl-wave" style={{ animationPlayState: doneToday ? 'paused' : undefined }}><path d={WAVE} fill={habit.color} opacity={doneToday ? .5 : .34} /></g></svg>
      </span>
      <span className="relative flex items-center gap-2">
        <RingBar pct={p} size={42} stroke={4} color={habit.color}>{doneToday
          ? <motion.span initial={{ scale: 0, rotate: -60 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 13 }} className="flex h-7 w-7 items-center justify-center rounded-full text-white" style={{ background: habit.color }}><Check className="h-4 w-4" strokeWidth={3.4} aria-hidden /></motion.span>
          : <span className="text-[11px] font-bold tabular-nums">{Math.round(p * 100)}%</span>}</RingBar>
        <span className="flex items-center gap-1 text-lg font-bold"><Flame className="h-4 w-4" aria-hidden /><Roll value={streak} /><span className="sr-only"> day streak</span></span>
      </span>
      <Flower bloom={p} color={habit.color} className="absolute bottom-0 right-1.5 h-[76px] w-[52px]" />
      <span className="relative mt-auto block max-w-[72%]"><span className="block font-semibold leading-tight">{habit.name}</span><span className="block text-sm opacity-75">{status}</span></span>
      <AnimatePresence>{xp > 0 && <motion.span key={xp} className="absolute right-4 top-14 text-sm font-bold" initial={{ opacity: 0, y: 12 }} animate={{ opacity: [0, 1, 1, 0], y: -30 }} transition={{ duration: 1.3 }}>+{HABIT_XP} XP</motion.span>}</AnimatePresence>
    </>
  );
  const cls = 'relative isolate flex h-[152px] w-full flex-col overflow-hidden rounded-3xl p-3.5 text-left';
  const style = { background: `color-mix(in srgb, ${habit.color} 15%, var(--f-card))` };
  return (
    <motion.li layout className="relative" initial={{ opacity: 0, scale: .9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: .8 }}>
      {manual
        ? <motion.button type="button" whileTap={{ scale: .96 }} aria-pressed={doneToday} aria-label={`${habit.name}, ${status}, ${streak} day streak`} className={cls} style={style} onClick={() => { if (!doneToday) setXp(x => x + 1); onTick(); }}>{body}</motion.button>
        : <div className={cls} style={style}>{body}</div>}
      {editing && <button type="button" onClick={onRemove} aria-label={`Remove habit ${habit.name}`} className="f-icon-btn pl-mini absolute right-1 top-1 z-10"><X className="h-4 w-4" aria-hidden /></button>}
    </motion.li>
  );
}

/** Habits that tick themselves from what you log, and the streak that a rest pass can save. */
export function Habits({ ctx }: { ctx: Ctx }) {
  const { book, planner, data, today, save, onDataChange } = ctx;
  const [editing, setEditing] = useState(false), [adding, setAdding] = useState(false);
  const [name, setName] = useState(''), [source, setSource] = useState<HabitSource>('manual'), [target, setTarget] = useState(''), [trackerId, setTrackerId] = useState('');
  const done = book.habits.filter(h => h.doneToday).length;
  const numeric = source === 'steps' || source === 'sleep' || source === 'tracker';

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || (source === 'tracker' && !trackerId)) return;
    const all = habitsOf(data), goal = Number(target);
    save({ habits: [...all, { id: uuidv4(), name: name.trim(), color: COLORS[all.length % COLORS.length], source, since: today, ...(source === 'tracker' ? { trackerId } : {}), ...(numeric && goal > 0 ? { target: goal } : {}) }] });
    setName(''); setTarget(''); setSource('manual'); setAdding(false);
  };

  return (
    <Card label="Habits">
      <Title hint={`${done} of ${book.habits.length} done. Water, steps and other logged habits tick themselves.`}
        right={<button type="button" className="f-pill pl-mini px-3 text-sm" aria-pressed={editing} onClick={() => setEditing(e => !e)}>{editing ? 'Done' : 'Edit'}</button>}>Habits</Title>
      <ul className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
        <AnimatePresence mode="popLayout" initial={false}>
          {book.habits.map(v => <Tile key={v.habit.id} view={v} editing={editing} onTick={() => onDataChange(toggleHabit(data, planner, v.habit.id, today))}
            onRemove={() => save({ habits: habitsOf(data).map(h => (h.id === v.habit.id ? { ...h, removedOn: today } : h)) })} />)}
        </AnimatePresence>
        <li><button type="button" aria-expanded={adding} onClick={() => setAdding(a => !a)} className="f-muted flex h-[152px] w-full flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-[var(--f-line)] text-sm font-semibold hover:border-[var(--f-accent)]"><Plus className="h-5 w-5" aria-hidden />New habit</button></li>
      </ul>
      <AnimatePresence>
        {adding && (
          <motion.form onSubmit={add} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="grid gap-2 p-1 pt-4 sm:grid-cols-2">
              <input className="f-input" autoFocus placeholder="Habit, e.g. Phone down by 10" aria-label="Habit name" value={name} onChange={e => setName(e.target.value)} />
              <select className="f-input" aria-label="How it gets ticked" value={source} onChange={e => setSource(e.target.value as HabitSource)}>{SOURCES.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}</select>
              {source === 'tracker' && <select className="f-input" aria-label="Tracker" value={trackerId} onChange={e => setTrackerId(e.target.value)}><option value="">Pick a tracker</option>{data.logTrackers.map(t => <option key={t.id} value={t.id}>{t.name} ({t.unit})</option>)}</select>}
              {numeric && <input className="f-input" inputMode="decimal" placeholder="Daily target (optional)" aria-label="Daily target" value={target} onChange={e => setTarget(e.target.value)} />}
              <button className="f-pill f-pill-primary sm:col-span-2" disabled={!name.trim() || (source === 'tracker' && !trackerId)}>Add habit</button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </Card>
  );
}

function Ticket({ id, small }: { id: string; small?: boolean }) {
  return (
    <motion.span layoutId={id} transition={{ type: 'spring', stiffness: 140, damping: 16 }} className={`pl-ticket flex items-center rounded-xl ${small ? 'h-full w-full justify-center' : 'gap-3 py-2.5 pl-5 pr-4'}`}>
      {!small && <span className="text-left"><b className="block text-[15px] leading-tight">Rest pass</b><span className="text-xs">Covers one missed day</span></span>}
      {!small && <span className="h-9 border-l-2 border-dotted border-white/70" aria-hidden />}
      <Moon className="h-5 w-5" aria-hidden />
    </motion.span>
  );
}

/** The streak: a missed day can be covered with a pass, and seven days in a row earn the next one. */
export function Streak({ ctx }: { ctx: Ctx }) {
  const { book, planner, today, save } = ctx;
  const [used, setUsed] = useState<string | null>(null);
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const missed = days.filter(d => book.state(d) === 'missed');
  const cover = (d: string) => { setUsed(d); save(coverDay(planner, book, d)); };
  return (
    <Card label="Streak" className="text-center">
      <p className="fit-display text-7xl font-semibold"><Roll value={book.streak} /></p>
      <p className="f-muted text-sm font-semibold">day streak{book.best > book.streak ? `, best ${book.best}` : ''}</p>
      <LayoutGroup id="passes">
        <ol className="mt-4 grid grid-cols-7 gap-1.5">
          {days.map((d, i) => {
            const s = book.state(d), can = s === 'missed' && book.passes > 0;
            const label = `${new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })}: ${{ done: 'kept', rest: 'rest day', missed: 'missed', today: 'today, not kept yet', upcoming: '', none: 'nothing due' }[s]}`;
            const face = s === 'done' ? <Check className="h-5 w-5" strokeWidth={3} aria-hidden /> : s === 'rest' ? (used === d ? <Ticket id={`pass-${book.passes}`} small /> : <Moon className="h-5 w-5" aria-hidden />) : s === 'missed' ? <X className="h-5 w-5" strokeWidth={3} aria-hidden /> : null;
            const cls = `flex aspect-square w-full items-center justify-center overflow-hidden rounded-[30%] ${s === 'done' ? 'bg-[var(--f-deep)] text-white dark:text-[#04201f]' : s === 'rest' ? 'bg-[#dca73a] text-[#3a2706]' : s === 'missed' ? 'border-2 border-[var(--f-coral)] text-[var(--f-coral)]' : s === 'today' ? 'border-2 border-dashed border-[var(--f-accent)]' : 'bg-[var(--f-tint)]'}`;
            return (
              <motion.li key={d} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 14, delay: .1 + i * .07 }}>
                {can ? <button type="button" className={cls} aria-label={`${label}. Use a rest pass`} onClick={() => cover(d)}>{face}</button> : <span className={cls} role="img" aria-label={label}>{face}</span>}
                <span className="f-muted text-[11px]" aria-hidden>{new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { weekday: 'narrow' })}</span>
              </motion.li>
            );
          })}
        </ol>
        <div className="mt-3 grid min-h-[60px] place-items-center">
          <AnimatePresence>
            {book.passes > 0 ? Array.from({ length: book.passes }, (_, i) => (
              <motion.span key={i} exit={{ opacity: 0 }} className="col-start-1 row-start-1" style={{ zIndex: 3 - i, rotate: i * 5, x: i * 10, filter: `brightness(${1 - i * .14})` }}><Ticket id={`pass-${i}`} /></motion.span>
            )) : <p className="f-muted text-sm">{DAYS_PER_PASS - book.towardsPass} more {DAYS_PER_PASS - book.towardsPass === 1 ? 'day' : 'days'} in a row earn a rest pass.</p>}
          </AnimatePresence>
        </div>
      </LayoutGroup>
      <p className="f-muted mt-2 text-xs">{missed.length && book.passes ? 'Tap the missed day to cover it.' : `A day counts when half your habits are done.${book.passes ? ` ${book.passes} of ${MAX_PASSES} passes held.` : ''}`}</p>
    </Card>
  );
}
