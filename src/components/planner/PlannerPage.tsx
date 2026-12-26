'use client';
import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { v4 as uuidv4 } from 'uuid';
import { BookOpen, CalendarDays, Dumbbell, Flame, Link2, NotebookPen, Settings2, Sparkles, StickyNote, Trophy, Weight } from 'lucide-react';
import type { AppData, PlannerBook } from '@/lib/types';
import { ensurePlanner, goalProgressFor, logWater, monthKeyOf, overallProgress, setBookStatus, unclaimedGifts, waterTracker, weekKeyOf, PLANNER_YEAR } from '@/lib/planner';
import { doneOn, tasksOn } from '@/lib/task-status';
import { findTracker, stepsStreak, valueOn } from '@/lib/fitness';
import { series } from '@/lib/tracker-stats';
import { TreePlant } from './TreePlant';
import { WaterGlass } from './WaterGlass';
import { PlannerCalendar } from './PlannerCalendar';
import { PlannerCharts } from './PlannerCharts';

const todayYmd = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const fade = { initial: { opacity: 0, y: 14 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-40px' }, transition: { duration: .45, ease: 'easeOut' as const } };

function Bar({ pct, label }: { pct: number; label: string }) {
  return (
    <div>
      <div className="flex justify-between text-xs"><span>{label}</span><span className="font-semibold tabular-nums">{Math.min(100, Math.round(pct * 100))}%</span></div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-[var(--f-tint)]">
        <motion.div className="h-full rounded-full bg-[var(--f-accent)]" initial={{ width: 0 }} animate={{ width: `${Math.min(100, pct * 100)}%` }} transition={{ duration: .7, ease: 'easeOut' }} />
      </div>
    </div>
  );
}

export function PlannerPage({ data, onDataChange }: { data: AppData; onDataChange: (d: AppData) => void }) {
  const today = todayYmd();
  const { data: d, planner } = ensurePlanner(data);
  const [bookTitle, setBookTitle] = useState('');
  const [bookAuthor, setBookAuthor] = useState('');

  const savePlanner = (patch: Partial<typeof planner>) => onDataChange({ ...d, planner: { ...planner, ...patch } });
  const gifts = useMemo(() => unclaimedGifts(d), [d]);
  const pct = useMemo(() => overallProgress(d, today), [d, today]);

  const waterGoal = planner.goals.find(g => g.kind === 'water');
  const waterToday = valueOn(waterTracker(d, waterGoal), today) ?? 0;
  const waterTarget = waterGoal?.weeklyTarget ? Math.round(waterGoal.weeklyTarget / 7) : 2500;
  const gymToday = (d.fitnessDays?.[today]?.activities?.length ?? 0) + (d.fitbitWorkouts?.[today]?.length ?? 0);
  const todaysTasks = tasksOn(d.tasks, today);
  const doneToday = todaysTasks.filter(t => doneOn(t, today)).length;
  const steps = findTracker(d, 'steps');
  const stepsToday = valueOn(steps, today);
  const weight = findTracker(d, 'weight');
  const weightToday = valueOn(weight, today);

  const year = useMemo(() => {
    const inYear = (s: string) => s.slice(0, 4) === String(PLANNER_YEAR);
    return {
      books: planner.books.filter(b => b.status === 'finished' && b.finishedAt && inYear(b.finishedAt)).length,
      gymDays: Object.keys(d.fitnessDays ?? {}).filter(k => inYear(k) && d.fitnessDays![k].activities?.length).length
        + Object.keys(d.fitbitWorkouts ?? {}).filter(k => inYear(k) && d.fitbitWorkouts![k].length).length,
      journal: d.journalEntries.filter(e => inYear(e.date)).length,
      links: d.savedLinks.filter(l => inYear(l.dateAdded)).length,
      notes: d.noteBoards.flatMap(b => b.notes).length,
    };
  }, [d, planner.books]);

  const addBook = () => {
    if (!bookTitle.trim()) return;
    const book: PlannerBook = { id: uuidv4(), title: bookTitle.trim(), author: bookAuthor.trim() || undefined, status: 'reading', startedAt: new Date(`${today}T12:00:00`).toISOString() };
    savePlanner({ books: [...planner.books, book] }); setBookTitle(''); setBookAuthor('');
  };


  return (
    <div className="fit-ui mx-auto w-full max-w-6xl space-y-4 p-4 pb-28 md:p-8">
      <motion.header {...fade} className="f-hero p-5 sm:p-6">
        <p className="text-sm font-semibold tracking-wide uppercase text-[var(--f-deep)]">🌿 Planner · {PLANNER_YEAR}</p>
        <h1 className="fit-display mt-1 text-3xl sm:text-4xl">Your year, growing.</h1>
        <p className="f-muted mt-1 text-sm">Everything you track, one place. Hit a goal and your tree shakes a gift loose.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <span className="f-chip"><Sparkles className="h-3.5 w-3.5" aria-hidden /> {d.userStats.xp} XP</span>
          <span className="f-chip"><Flame className="h-3.5 w-3.5" aria-hidden /> {stepsStreak(d, today)}-day step streak</span>
          <span className="f-chip"><Trophy className="h-3.5 w-3.5" aria-hidden /> {year.books} books · {year.gymDays} gym days in {PLANNER_YEAR}</span>
          <Link href="/profile#planner" className="f-chip"><Settings2 className="h-3.5 w-3.5" aria-hidden /> Goals &amp; gifts</Link>
        </div>
      </motion.header>

      <motion.section {...fade} className="f-card grid gap-2 p-5 sm:grid-cols-[1fr_240px]">
        <div>
          <h2 className="text-lg font-semibold">🌳 Your progress tree</h2>
          <p className="f-muted text-sm">Grows as your weekly and monthly goals come in. When a gift is earned, the tree shakes and one falls.</p>
          <div className="mt-4 space-y-3">
            <Bar pct={pct} label="Overall (week + month)" />
            {planner.goals.map(g => (
              <Bar key={g.id} pct={Math.min(1, (goalProgressFor(d, g, 'week', weekKeyOf(today)).pct + goalProgressFor(d, g, 'month', monthKeyOf(today)).pct) / 2)} label={g.label} />
            ))}
          </div>
        </div>
        <TreePlant pct={pct} gifts={gifts} onClaim={g => savePlanner({ gifts: planner.gifts.map(x => (x.id === g.id ? { ...x, claimedAt: new Date().toISOString() } : x)) })} />
      </motion.section>

      <motion.section {...fade} aria-label="Today" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <WaterGlass today={waterToday} target={waterTarget} onAdd={ml => onDataChange(logWater(d, ml, today, uuidv4))} />
        <div className="f-card p-4">
          <h3 className="flex items-center gap-2 font-semibold"><Dumbbell className="h-4 w-4" aria-hidden />Gym today</h3>
          <p className="mt-2 text-2xl font-bold tabular-nums">{gymToday} <span className="text-sm font-normal f-muted">workout{gymToday === 1 ? '' : 's'} logged</span></p>
          <Link href="/logs" className="f-chip mt-3 inline-flex">Open Logs →</Link>
        </div>
        <div className="f-card p-4">
          <h3 className="flex items-center gap-2 font-semibold"><CalendarDays className="h-4 w-4" aria-hidden />Tasks today</h3>
          <p className="mt-2 text-2xl font-bold tabular-nums">{doneToday} / {todaysTasks.length} <span className="text-sm font-normal f-muted">done</span></p>
          <Link href="/tasks" className="f-chip mt-3 inline-flex">Open Tasks →</Link>
        </div>
        <div className="f-card p-4">
          <h3 className="flex items-center gap-2 font-semibold"><Flame className="h-4 w-4" aria-hidden />Steps &amp; weight</h3>
          <p className="mt-2 text-2xl font-bold tabular-nums">{stepsToday?.toLocaleString() ?? '—'} <span className="text-sm font-normal f-muted">steps</span></p>
          <p className="f-muted text-sm">{weightToday ? `${weightToday} kg` : 'No weigh-in today'}</p>
        </div>
      </motion.section>

      <motion.section {...fade}><PlannerCalendar data={d} events={planner.events ?? []} onEvents={next => savePlanner({ events: next })} /></motion.section>

      <motion.section {...fade}><PlannerCharts data={d} today={today} /></motion.section>

      <div className="grid gap-4 lg:grid-cols-2">
        <motion.section {...fade} className="f-card p-5" aria-label="Books">
          <h2 className="flex items-center gap-2 text-lg font-semibold"><BookOpen className="h-5 w-5" aria-hidden />Books — {year.books} finished in {PLANNER_YEAR}</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            <input className="f-input min-w-[160px] flex-1" placeholder="Title" value={bookTitle} onChange={e => setBookTitle(e.target.value)} onKeyDown={e => e.key === 'Enter' && addBook()} />
            <input className="f-input min-w-[120px] flex-1" placeholder="Author (optional)" value={bookAuthor} onChange={e => setBookAuthor(e.target.value)} onKeyDown={e => e.key === 'Enter' && addBook()} />
            <button type="button" className="f-pill f-pill-primary" onClick={addBook}>Add book</button>
          </div>
          <ul className="mt-4 space-y-2">
            {[...planner.books].sort((a, b) => (b.finishedAt ?? b.startedAt ?? '').localeCompare(a.finishedAt ?? a.startedAt ?? '')).map(b => (
              <li key={b.id} className="f-row flex items-center gap-2 text-sm">
                <span className="min-w-0 flex-1 truncate font-medium">{b.title}{b.author && <span className="f-muted font-normal"> · {b.author}</span>}</span>
                <span className={`text-xs font-semibold ${b.status === 'finished' ? 'text-green-600' : 'text-amber-600'}`}>{b.status === 'finished' ? '✓ Finished' : '📖 Reading'}</span>
                <button type="button" className="f-pill px-2 py-1 text-xs" onClick={() => savePlanner({ books: planner.books.map(x => (x.id === b.id ? setBookStatus(x, b.status === 'finished' ? 'reading' : 'finished', today) : x)) })}>
                  {b.status === 'finished' ? 'Reopen' : 'Finished'}
                </button>
                <button type="button" className="f-pill px-2 py-1 text-xs" aria-label={`Remove ${b.title}`} onClick={() => savePlanner({ books: planner.books.filter(x => x.id !== b.id) })}>✕</button>
              </li>
            ))}
            {!planner.books.length && <li className="f-muted text-sm">No books yet — start your {PLANNER_YEAR} reading list above.</li>}
          </ul>
        </motion.section>

        <motion.section {...fade} className="f-card p-5" aria-label="Your trackers">
          <h2 className="text-lg font-semibold">Your log trackers</h2>
          <p className="f-muted text-sm">Live from the Logs page — today’s value, goal, and the last week.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {d.logTrackers.map(t => {
              const pts = series(d, t, today, 7);
              const v = valueOn(t, today);
              return (
                <div key={t.id} className="rounded-2xl border border-[var(--f-line)] p-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="truncate text-sm font-semibold">{t.name}</h3>
                    <span className="text-sm font-bold tabular-nums">{v ?? '—'} <span className="f-muted font-normal text-xs">{t.unit}{t.goal ? ` / ${t.goal}` : ''}</span></span>
                  </div>
                  <div className="mt-2 flex h-8 items-end gap-1" aria-hidden>
                    {pts.map(p => (
                      <span key={p.date} className="flex-1 rounded-sm bg-[var(--f-accent)]" style={{ height: `${p.value && Math.max(...pts.map(x => x.value ?? 0)) ? Math.max(8, (p.value / Math.max(...pts.map(x => x.value ?? 0))) * 100) : 8}%`, opacity: p.value ? 1 : .25 }} />
                    ))}
                  </div>
                </div>
              );
            })}
            {!d.logTrackers.length && <p className="f-muted text-sm sm:col-span-2">No trackers yet — create one on the Logs page and it appears here.</p>}
          </div>
          <div className="mt-4 flex flex-wrap gap-2 text-sm">
            <span className="f-chip"><NotebookPen className="h-3.5 w-3.5" aria-hidden /> {d.journalEntries.length} journal entries</span>
            <span className="f-chip"><Link2 className="h-3.5 w-3.5" aria-hidden /> {d.savedLinks.length} links</span>
            <span className="f-chip"><StickyNote className="h-3.5 w-3.5" aria-hidden /> {year.notes} sticky notes</span>
            <span className="f-chip"><Weight className="h-3.5 w-3.5" aria-hidden /> {weightToday ? `${weightToday} kg today` : 'Weight: —'}</span>
          </div>
        </motion.section>
      </div>

      <motion.section {...fade} className="f-card p-5" aria-label="Goal detail">
        <h2 className="text-lg font-semibold">Goal detail</h2>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {planner.goals.map(g => {
            const wk = goalProgressFor(d, g, 'week', weekKeyOf(today));
            const mo = goalProgressFor(d, g, 'month', monthKeyOf(today));
            return (
              <li key={g.id} className="rounded-2xl border border-[var(--f-line)] p-3 text-sm">
                <p className="font-semibold">{g.label}</p>
                <p className="f-muted mt-1 tabular-nums">This week: {wk.value}{wk.target != null ? ` / ${wk.target}` : ''} {wk.met && '✓'} · This month: {mo.value}{mo.target != null ? ` / ${mo.target}` : ''} {mo.met && '✓'}</p>
              </li>
            );
          })}
          {!planner.goals.length && <li className="f-muted text-sm">Set your first goal on the Profile page.</li>}
        </ul>
      </motion.section>
    </div>
  );
}
