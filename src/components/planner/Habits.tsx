'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import { Check, Flame, Moon, Plus, Sparkles, X, Zap } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import type { HabitSource, PlannerHabit } from '@/lib/types';
import { addDays } from '@/lib/fitness';
import { COLORS, DAYS_PER_PASS, HABIT_UNIT, MAX_PASSES, changeHabit, coverDay, habitsOf, patchDay, toggleHabit, tone, wantedOn, type HabitView } from '@/lib/planner-habits';
import type { Ctx } from './ctx';
import { Card, Confetti, RingBar, Roll, Seg, Title, WAVE } from './bits';
import { logWater } from '@/lib/planner';
import { IDEAS, habitIcon } from './icons';
import { DayPicker } from './Supplements';

const SOURCES: { id: HabitSource; label: string }[] = [
  { id: 'manual', label: 'I tick it myself' }, { id: 'water', label: 'Water target reached' }, { id: 'supplements', label: 'All supplements taken' }, { id: 'steps', label: 'Steps' },
  { id: 'gym', label: 'A workout logged' }, { id: 'food', label: 'Food logged' }, { id: 'journal', label: 'A journal entry written' }, { id: 'sleep', label: 'Hours slept' }, { id: 'pages', label: 'Pages read' }, { id: 'focus', label: 'Focus minutes' }, { id: 'tracker', label: 'Any log tracker' },
];
const n = (v: number) => (Math.round(v * 10) / 10).toLocaleString();
const PARTS = [['morning', 'Morning'], [undefined, 'Any time'], ['evening', 'Evening']] as const;

/** What a tap does: tick a by-hand habit, or do the next bit of one that counts itself. */
type Act = { hint: string; run: () => void };

function Tile({ view, act, ctx, onRemove, onEdit, editing }: { view: HabitView; act: Act; ctx: Ctx; onRemove: () => void; onEdit: () => void; editing: boolean }) {
  const { habit, doneToday, value, target, streak, done, weekDone } = view, color = tone(habit.color), Icon = habitIcon(habit);
  const [cheer, setCheer] = useState(0), was = useRef(doneToday);
  useEffect(() => { if (doneToday && !was.current) setCheer(c => c + 1); was.current = doneToday; }, [doneToday]);
  const manual = habit.source === 'manual', p = doneToday ? 1 : Math.min(.96, target ? value / target : 0);
  const off = !wantedOn(habit, ctx.today, done) && !doneToday;
  const progress = !manual && (target > 1 || habit.source === 'supplements') ? `${n(value)} of ${n(target)} ${HABIT_UNIT[habit.source] ?? ''}`.trim() : act.hint;
  const status = habit.perWeek ? `${doneToday ? 'Done, ' : ''}${weekDone} of ${habit.perWeek} this week` : doneToday ? 'Done' : off ? (habit.every ? 'Not due yet' : 'Rest day') : progress;
  return (
    <motion.li layout className="relative" initial={{ opacity: 0, scale: .9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: .8 }}>
      <motion.button type="button" whileTap={{ scale: .96 }} aria-pressed={manual && !editing ? doneToday : undefined} aria-label={editing ? `Edit habit ${habit.name}` : `${habit.name}, ${status}, ${streak} day streak${manual ? '' : `. ${act.hint}`}`} title={editing ? 'Tap to edit' : act.hint} className="pl-tile" data-done={doneToday} style={{ '--c': color } as React.CSSProperties} onClick={editing ? onEdit : act.run}>
        {!doneToday && p > 0 && <span className="pl-liquid -z-10" style={{ '--p': .06 + p * .94 } as React.CSSProperties} aria-hidden><svg viewBox="0 -10 400 280" preserveAspectRatio="none" className="h-full w-full"><g className="pl-wave"><path d={WAVE} fill={color} opacity=".3" /></g></svg></span>}
        <span className="flex w-full items-start justify-between">
          <span className="flex h-10 w-10 items-center justify-center rounded-[13px]" style={{ background: doneToday ? 'rgb(255 255 255 / .6)' : `color-mix(in srgb, ${color} 24%, var(--f-card))`, color: doneToday ? '#101a2b' : `color-mix(in srgb, ${color} 75%, var(--f-ink))` }}><Icon className="h-5 w-5" aria-hidden /></span>
          {!editing && (doneToday
            ? <motion.span initial={{ scale: 0, rotate: -60 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 13 }} className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#101a2b]"><Check className="h-4 w-4" strokeWidth={3.4} aria-hidden /></motion.span>
            : manual ? <span className="h-8 w-8 rounded-full border-2" style={{ borderColor: `color-mix(in srgb, ${color} 60%, transparent)` }} aria-hidden />
              : <RingBar pct={p} size={32} stroke={4} color={color}><Zap className="h-3.5 w-3.5" style={{ color }} aria-hidden /></RingBar>)}
        </span>
        <span className="mt-auto block font-semibold leading-tight">{habit.name}</span>
        <span className="mt-0.5 block truncate text-xs opacity-75">{editing ? 'Tap to edit' : status}</span>
        <span className="mt-2 flex items-center justify-between text-xs font-semibold"><span className="flex items-center gap-1"><Flame className="h-3.5 w-3.5" aria-hidden /><Roll value={streak} /></span>
          <span className="flex gap-1" aria-hidden>{Array.from({ length: 7 }, (_, i) => addDays(ctx.today, i - 6)).map(d => <i key={d} className="h-1.5 w-1.5 rounded-full" style={{ background: doneToday ? '#101a2b' : color, opacity: done.has(d) ? 1 : .24 }} />)}</span></span>
      </motion.button>
      {cheer > 0 && doneToday && <Confetti key={cheer} count={16} />}
      {editing && <button type="button" onClick={onRemove} aria-label={`Remove habit ${habit.name}`} className="f-icon-btn pl-mini absolute right-1 top-1 z-10"><X className="h-4 w-4" aria-hidden /></button>}
    </motion.li>
  );
}

/** Habits by part of the day. Most tick themselves; a tap on those does the next bit (pours a glass, adds pages). */
export function Habits({ ctx }: { ctx: Ctx }) {
  const { book, planner, data, today, save, onDataChange, go } = ctx, router = useRouter();
  const [editing, setEditing] = useState(false), [adding, setAdding] = useState(false), [show, setShow] = useState<'all' | 'todo' | 'done'>('all');
  const [name, setName] = useState(''), [source, setSource] = useState<HabitSource>('manual'), [target, setTarget] = useState(''), [trackerId, setTrackerId] = useState(''), [part, setPart] = useState<'' | 'morning' | 'evening'>(''), [days, setDays] = useState<number[]>([]);
  const [repeat, setRepeat] = useState<'daily' | 'days' | 'week' | 'every'>('daily'), [count, setCount] = useState(''), [editId, setEditId] = useState<string | null>(null);
  const c = book.count(today), numeric = ['steps', 'sleep', 'tracker', 'pages', 'focus'].includes(source);
  const all = habitsOf(data), have = new Set(all.filter(h => !h.removedOn).map(h => h.name.toLowerCase()));
  const put = (h: Omit<PlannerHabit, 'id' | 'color' | 'since'>) => save({ habits: [...all, { ...h, id: uuidv4(), color: COLORS[all.length % COLORS.length], since: today }] });

  const reset = () => { setName(''); setTarget(''); setSource('manual'); setDays([]); setPart(''); setRepeat('daily'); setCount(''); setEditId(null); };
  const edit = (h: PlannerHabit) => {
    setEditId(h.id); setName(h.name); setSource(h.source); setTrackerId(h.trackerId ?? ''); setTarget(h.target ? String(h.target) : ''); setPart(h.part ?? ''); setDays(h.days ?? []);
    setRepeat(h.every ? 'every' : h.perWeek ? 'week' : h.days?.length ? 'days' : 'daily'); setCount(String(h.every ?? h.perWeek ?? '')); setAdding(true);
  };
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || (source === 'tracker' && !trackerId)) return;
    const goal = Number(target), times = Math.round(Number(count)) || (repeat === 'week' ? 4 : 3);
    const fields = {
      name: name.trim(), part: part || undefined, target: numeric && goal > 0 ? goal : undefined,
      days: repeat === 'days' && days.length && days.length < 7 ? [...days].sort() : undefined,
      perWeek: repeat === 'week' ? Math.max(1, Math.min(7, times)) : undefined,
      every: repeat === 'every' ? Math.max(2, times) : undefined,
    };
    if (editId) save({ habits: all.map(h => (h.id === editId ? changeHabit(h, fields, today) : h)) });
    else put({ ...fields, source, ...(source === 'tracker' ? { trackerId } : {}) });
    reset(); if (editId) setAdding(false);
  };
  const act = (v: HabitView): Act => {
    const d = planner.days?.[today];
    switch (v.habit.source) {
      case 'manual': return { hint: 'Tap when done', run: () => onDataChange(toggleHabit(data, planner, v.habit.id, today)) };
      case 'water': return { hint: 'Tap to pour a glass', run: () => onDataChange(logWater(data, planner.glassMl ?? 250, today, uuidv4)) };
      case 'pages': return { hint: 'Tap to add 5 pages', run: () => save(patchDay(planner, today, { pages: (d?.pages ?? 0) + 5 })) };
      case 'focus': return { hint: 'Open the focus timer', run: () => go('health', 'Focus') };
      case 'supplements': return { hint: 'Open your supplements', run: () => go('today', 'Supplements') };
      case 'steps': return { hint: 'See your steps', run: () => go('health', 'Steps') };
      case 'sleep': return { hint: 'See your sleep', run: () => go('health', 'Sleep') };
      case 'gym': return { hint: 'Log a workout', run: () => go('health', 'Workouts') };
      case 'food': return { hint: 'Log what you ate', run: () => router.push(`${ctx.base}/logs`) };
      case 'journal': return { hint: 'Open the journal', run: () => router.push(`${ctx.base}/journal`) };
      default: return { hint: 'Open your logs', run: () => router.push(`${ctx.base}/logs`) };
    }
  };
  const seen = book.habits.filter(v => show === 'all' || (show === 'done') === v.doneToday);

  return (
    <Card label="Habits">
      <Title icon={Sparkles} color="#e0905a" hint={`${c.done} of ${c.due} done today`}
        right={<button type="button" className="f-pill pl-mini px-3 text-sm" aria-pressed={editing} onClick={() => { if (editing && editId) { reset(); setAdding(false); } setEditing(e => !e); }}>{editing ? 'Done' : 'Edit'}</button>}>Habits</Title>
      <Seg id="habits" label="Show" className="mt-4" value={show} onChange={setShow} options={[['all', 'All'], ['todo', 'To do'], ['done', 'Done']]} />
      {PARTS.map(([id, label]) => { const list = seen.filter(v => v.habit.part === id); return !list.length ? null : (
        <section key={label} aria-label={label}>
          <h3 className="f-muted mb-2 mt-4 text-sm font-semibold">{label}</h3>
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-4">
            <AnimatePresence mode="popLayout" initial={false}>{list.map(v => <Tile key={v.habit.id} view={v} act={act(v)} ctx={ctx} editing={editing} onEdit={() => edit(v.habit)} onRemove={() => save({ habits: all.map(h => (h.id === v.habit.id ? { ...h, removedOn: today } : h)) })} />)}</AnimatePresence>
          </ul>
        </section>); })}
      {!seen.length && <p className="f-muted mt-4 text-sm">{show === 'todo' ? 'Nothing left. Enjoy the rest of the day.' : show === 'done' ? 'Nothing yet. Start with the smallest one.' : 'Add your first habit below.'}</p>}
      <button type="button" aria-expanded={adding} onClick={() => { if (editId) reset(); setAdding(a => !a); }} className="f-muted mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[var(--f-line)] text-sm font-semibold hover:border-[var(--f-accent)]"><Plus className={`h-4 w-4 transition-transform ${adding ? 'rotate-45' : ''}`} aria-hidden />{adding ? 'Close' : 'Add a habit'}</button>
      <AnimatePresence>
        {adding && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <p className="f-muted pt-4 text-sm">{editId ? 'Changes to days and targets count from today.' : 'Tap one to add it, or write your own.'}</p>
            {!editId && IDEAS.map(g => { const list = g.list.filter(i => !have.has(i.name.toLowerCase()) && (i.source === 'manual' || !all.some(h => h.source === i.source && !h.removedOn))); return list.length > 0 && (
              <div key={g.group} className="mt-3 flex flex-wrap items-center gap-2"><b className="w-16 text-sm max-sm:w-full">{g.group}</b>{list.map(i => { const Icon = habitIcon({ ...i, id: '', color: '' }); return <button key={i.name} type="button" className="f-chip" onClick={() => put(i)}><Icon className="h-3.5 w-3.5" aria-hidden />{i.name}</button>; })}</div>); })}
            <form onSubmit={add} className="grid gap-2 p-1 pt-5 sm:grid-cols-2">
              <input className="f-input" placeholder="Your own habit" aria-label="Habit name" value={name} onChange={e => setName(e.target.value)} />
              <select className="f-input" aria-label="How it gets ticked" value={source} disabled={!!editId} onChange={e => setSource(e.target.value as HabitSource)}>{SOURCES.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}</select>
              {source === 'tracker' && <select className="f-input" aria-label="Tracker" value={trackerId} disabled={!!editId} onChange={e => setTrackerId(e.target.value)}><option value="">Pick a tracker</option>{data.logTrackers.map(t => <option key={t.id} value={t.id}>{t.name} ({t.unit})</option>)}</select>}
              {numeric && <input className="f-input" inputMode="decimal" placeholder="Daily target (optional)" aria-label="Daily target" value={target} onChange={e => setTarget(e.target.value)} />}
              <select className="f-input" aria-label="Part of the day" value={part} onChange={e => setPart(e.target.value as typeof part)}><option value="">Any time</option><option value="morning">Morning</option><option value="evening">Evening</option></select>
              <select className="f-input" aria-label="How often" value={repeat} onChange={e => { setRepeat(e.target.value as typeof repeat); setCount(''); }}><option value="daily">Every day</option><option value="days">On set weekdays</option><option value="week">A number of times a week</option><option value="every">Every few days</option></select>
              {repeat === 'days' && <DayPicker value={days} onChange={setDays} />}
              {(repeat === 'week' || repeat === 'every') && <input className="f-input" inputMode="numeric" value={count} onChange={e => setCount(e.target.value)} placeholder={repeat === 'week' ? 'Times a week (4)' : 'Every how many days (3)'} aria-label={repeat === 'week' ? 'Times a week' : 'Every how many days'} />}
              <button className="f-pill f-pill-primary sm:col-span-2" disabled={!name.trim() || (source === 'tracker' && !trackerId)}>{editId ? 'Save changes' : 'Add habit'}</button>
            </form>
          </motion.div>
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
