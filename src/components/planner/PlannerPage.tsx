'use client';
import '@/components/fit/fit.css';
import './planner.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import Link from 'next/link';
import { format } from 'date-fns';
import { v4 as uuidv4 } from 'uuid';
import { CalendarDays, Droplets, Flame, Leaf, ListChecks, Orbit, Redo2, Settings2, Sparkles, Trash2, Trophy } from 'lucide-react';
import type { AppData, PlannerBook, PlannerState } from '@/lib/types';
import { cn } from '@/lib/utils';
import { useFitLook } from '@/components/fit/Looks';
import { fitSerif, handFont } from '@/components/fit/font';
import { ensurePlanner, goalProgressFor, monthKeyOf, overallProgress, setBookStatus, setWater, unclaimedGifts, waterOn, weekKeyOf, PLANNER_YEAR } from '@/lib/planner';
import { dayProgress, daysBetween, habitBook, waterTargetMl, yearGoalProgress } from '@/lib/planner-habits';
import { addDays, valueOn } from '@/lib/fitness';
import { series } from '@/lib/tracker-stats';
import { doneOn, pastOpen, tasksOn } from '@/lib/task-status';
import type { Ctx } from './ctx';
import { BlurIn, Card, RingBar, Roll, SavedText, Title } from './bits';
import { TreeScene, skyOf } from './TreePlant';
import { WaterGlass } from './WaterGlass';
import { Supplements } from './Supplements';
import { Habits, Streak } from './Habits';
import { ClearYourHead, Tasks, TopThree } from './Tasks';
import { CheckIn, DaysSince, Focus, OneLine, Reading, Sleep } from './DayCards';
import { YearGoals } from './YearGoals';
import { LifeWheel, YearGrid } from './YearCards';
import { FocusMap } from './FocusMap';
import { WeeklyReview } from './WeeklyReview';
import { PlannerCalendar } from './PlannerCalendar';
import { PlannerCharts } from './PlannerCharts';

const TABS = [
  { id: 'today', label: 'Today', icon: Leaf }, { id: 'calendar', label: 'Calendar', icon: CalendarDays }, { id: 'year', label: String(PLANNER_YEAR), icon: Trophy },
  { id: 'map', label: 'Focus map', icon: Orbit }, { id: 'review', label: 'Review', icon: ListChecks },
] as const;
type Tab = (typeof TABS)[number]['id'];

/** The clock, once a minute: moves the now-line and the sky, and turns the page over at midnight. */
function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000), wake = () => !document.hidden && setNow(new Date());
    document.addEventListener('visibilitychange', wake);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', wake); };
  }, []);
  return now;
}

export function PlannerPage({ data, onDataChange, base = '' }: { data: AppData; onDataChange: (d: AppData) => void; base?: string }) {
  useFitLook(data);
  const now = useNow(), today = format(now, 'yyyy-MM-dd');
  const [tab, setTab] = useState<Tab>('today');
  const tabs = useRef<HTMLElement>(null);
  const ctx = useMemo((): Ctx => {
    const planner = ensurePlanner(data).planner, d = { ...data, planner };
    return { data: d, planner, today, now, book: habitBook(d, today), onDataChange, save: (patch: Partial<PlannerState>) => onDataChange({ ...d, planner: { ...planner, ...patch } }) };
  }, [data, today, now, onDataChange]);
  const { data: d, planner, book, save } = ctx;

  const pct = useMemo(() => overallProgress(d, today), [d, today]);
  const gifts = useMemo(() => unclaimedGifts(d), [d]);
  const dayPct = dayProgress(d, book, today), c = book.count(today);
  const pulse = c.done + tasksOn(d.tasks, today).filter(t => doneOn(t, today)).length + (planner.supplementLog?.[today]?.length ?? 0);
  const year = Number(today.slice(0, 4)), yearPct = (daysBetween(`${year}-01-01`, today) + 1) / (daysBetween(`${year}-01-01`, `${year + 1}-01-01`));
  const toGo = daysBetween(today, `${PLANNER_YEAR}-01-01`);
  const dark = ['night', 'dusk'].includes(skyOf(now.getHours() + now.getMinutes() / 60));
  const hour = now.getHours();
  const reviewed = planner.reviews?.[weekKeyOf(today)]?.closedAt, sunday = now.getDay() === 0 && !reviewed;
  const openTab = (t: Tab) => { setTab(t); tabs.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }); };

  return (
    <MotionConfig reducedMotion="user">
      <div className={cn('fit-ui pl min-h-full', fitSerif.variable, handFont.variable)}>
        <div className="mx-auto w-full max-w-6xl space-y-4 p-3 pb-16 sm:p-6">
          <header>
            <TreeScene pct={pct} pulse={pulse} gifts={gifts} now={now} onClaim={g => save({ gifts: planner.gifts.map(x => (x.id === g.id ? { ...x, claimedAt: new Date().toISOString() } : x)) })}>
              <div className={`min-h-[550px] p-5 sm:min-h-[400px] sm:p-7 ${dark ? 'text-white' : 'text-[#12302c]'}`}>
                <p className="font-semibold">{hour < 5 ? 'Still up' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'}</p>
                <h1 className="fit-display text-5xl font-medium sm:text-7xl"><BlurIn text={format(now, 'd MMMM')} /></h1>
                <div className="mt-5 flex items-center gap-4">
                  <RingBar pct={dayPct} size={86} stroke={9} color={dark ? '#fff' : '#12605a'} track={dark ? 'rgb(255 255 255 / .28)' : 'rgb(255 255 255 / .6)'}><b className="text-lg"><Roll value={`${Math.round(dayPct * 100)}%`} /></b></RingBar>
                  <div className="text-sm font-medium"><p>of today done</p><p className="mt-1 flex items-center gap-1"><Flame className="h-4 w-4" aria-hidden />{book.streak} day streak</p><p className="flex items-center gap-1"><Sparkles className="h-4 w-4" aria-hidden />{d.userStats.xp} XP</p></div>
                </div>
                <div className="mt-5 w-56 max-w-full">
                  <div className="h-2 overflow-hidden rounded-full bg-white/45" role="img" aria-label={`${Math.round(yearPct * 100)}% of ${year} gone`}><motion.div className={`h-full rounded-full ${dark ? 'bg-white' : 'bg-[#12605a]'}`} initial={{ width: 0 }} animate={{ width: `${yearPct * 100}%` }} transition={{ duration: 1.4, ease: [.23, 1, .32, 1], delay: .3 }} /></div>
                  <p className="mt-1 text-xs font-medium">{Math.round(yearPct * 100)}% of {year}{toGo > 0 ? `, ${toGo} days to ${PLANNER_YEAR}` : ''}</p>
                </div>
                <label className="mt-4 block w-56 max-w-full text-xs font-medium">Word of the year<SavedText className="fit-display block w-full bg-transparent text-3xl italic outline-none placeholder:text-current placeholder:opacity-50 focus:border-b focus:border-current" maxLength={24} placeholder="Choose one" value={planner.yearWord ?? ''} onSave={v => save({ yearWord: v.trim() || undefined })} /></label>
              </div>
            </TreeScene>
          </header>

          <nav ref={tabs} className="f-scroll-x flex scroll-mt-3 gap-1 overflow-x-auto" role="tablist" aria-label="Planner">
            {TABS.map(({ id, label, icon: Icon }) => (
              <button key={id} type="button" role="tab" id={`tab-${id}`} aria-selected={tab === id} aria-controls="planner-panel" onClick={() => setTab(id)} className={`relative flex min-h-12 shrink-0 items-center gap-2 rounded-full px-4 font-semibold ${tab === id ? 'text-white dark:text-[#04201f]' : 'f-muted'}`}>
                {tab === id && <motion.span layoutId="planner-tab" className="absolute inset-0 rounded-full bg-[var(--f-deep)]" transition={{ type: 'spring', stiffness: 320, damping: 28 }} />}
                <Icon className="relative h-4 w-4" aria-hidden /><span className="relative">{label}</span>{id === 'review' && sunday && <span className="relative h-2 w-2 rounded-full bg-[var(--f-coral)]" aria-label="ready" />}
              </button>
            ))}
            <Link href={`${base}/profile#planner`} className="f-muted flex min-h-12 shrink-0 items-center gap-2 px-4 text-sm font-semibold sm:ml-auto"><Settings2 className="h-4 w-4" aria-hidden />Goals &amp; gifts</Link>
          </nav>

            {/* Enter only: waiting for the old tab's exit could leave a blank page when something inside it held the exit up. */}
            <motion.div key={tab} id="planner-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .25 }}>
              {tab === 'today' && <TodayTab ctx={ctx} sunday={sunday} onTab={openTab} />}
              {tab === 'calendar' && <PlannerCalendar ctx={ctx} />}
              {tab === 'year' && <YearTab ctx={ctx} />}
              {tab === 'map' && <FocusMap ctx={ctx} />}
              {tab === 'review' && <WeeklyReview ctx={ctx} />}
            </motion.div>
        </div>
      </div>
    </MotionConfig>
  );
}

/** The five things a 2027 planner should do, each with where it stands; a tap goes there. */
function FiveThings({ ctx, onTab }: { ctx: Ctx; onTab: (t: Tab) => void }) {
  const { data, planner, book, today, now } = ctx;
  const past = pastOpen(data.tasks, now), late = past.overdue.length + past.yesterday.length;
  const goals = planner.yearGoals ?? [], met = goals.filter(g => yearGoalProgress(g, book).pct >= 1).length;
  const to = (card: string) => () => document.querySelector(`#planner-panel [aria-label="${card}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  const five = [
    { icon: Droplets, color: '#3b9ed8', name: 'Water', now: `${Math.min(100, Math.round((waterOn(data, today) / waterTargetMl(data)) * 100))}%`, go: to('Water') },
    { icon: Flame, color: '#e0905a', name: 'Streak', now: `${book.streak} ${book.streak === 1 ? 'day' : 'days'}, ${book.passes} ${book.passes === 1 ? 'pass' : 'passes'}`, go: to('Streak') },
    { icon: Redo2, color: '#e07a98', name: 'Late tasks', now: late ? `${late} to move` : 'None', go: to('Tasks') },
    { icon: Trophy, color: '#4caf7d', name: 'Goals', now: goals.length ? `${met} of ${goals.length} met` : 'Set one', go: () => onTab('year') },
    { icon: ListChecks, color: '#9b7fe0', name: 'Sunday review', now: planner.reviews?.[weekKeyOf(today)]?.closedAt ? 'Closed' : 'Open', go: () => onTab('review') },
  ];
  return (
    <ul className="f-scroll-x flex gap-2 overflow-x-auto pb-1 pt-1 lg:grid lg:grid-cols-5 lg:!pr-0 lg:![mask-image:none]">
      {five.map(({ icon: Icon, color, name, now, go }, i) => (
        <motion.li key={name} className="shrink-0" initial={{ opacity: 0, y: -50, rotate: i % 2 ? 9 : -9 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ type: 'spring', stiffness: 170, damping: 14, delay: i * .07 }}>
          <button type="button" onClick={go} className="f-card flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full" style={{ color, background: `color-mix(in srgb, ${color} 18%, transparent)` }}><Icon className="h-5 w-5" aria-hidden /></span><span className="min-w-0"><b className="block text-sm">{name}</b><span className="f-muted block truncate text-xs">{now}</span></span></button>
        </motion.li>
      ))}
    </ul>
  );
}

function TodayTab({ ctx, sunday, onTab }: { ctx: Ctx; sunday: boolean; onTab: (t: Tab) => void }) {
  const { data, planner, today, save, onDataChange } = ctx;
  const thisWeek = planner.reviews?.[addDays(weekKeyOf(today), -7)]?.next ?? [];
  return (
    <div className="space-y-4">
      {sunday && <button type="button" onClick={() => onTab('review')} className="f-hero flex w-full items-center justify-between gap-3 p-4 text-left"><span><b className="fit-display block text-xl">It’s Sunday. Close the week?</b><span className="f-muted text-sm">Five short steps, and you start Monday clean.</span></span><span className="f-pill f-pill-primary shrink-0">Start</span></button>}
      <FiveThings ctx={ctx} onTab={onTab} />
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[1.35fr_1fr]">
        <div className="grid min-w-0 grid-cols-1 gap-4"><Habits ctx={ctx} /><Tasks ctx={ctx} /><ClearYourHead ctx={ctx} /><div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2"><TopThree ctx={ctx} week={thisWeek} /><CheckIn ctx={ctx} /><OneLine ctx={ctx} /><DaysSince ctx={ctx} /></div></div>
        <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <WaterGlass today={waterOn(data, today)} target={waterTargetMl(data)} glassMl={planner.glassMl ?? 250} onSet={ml => onDataChange(setWater(data, ml, today, uuidv4))} onGlass={glassMl => save({ glassMl })} />
          <Supplements ctx={ctx} /><Streak ctx={ctx} />
        </div>
      </div>
      <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-3"><Sleep ctx={ctx} /><Focus ctx={ctx} /><Reading ctx={ctx} /></div>
    </div>
  );
}

function YearTab({ ctx }: { ctx: Ctx }) {
  const { data, planner, today, save } = ctx;
  const [title, setTitle] = useState(''), [author, setAuthor] = useState('');
  const inYear = (s?: string) => s?.slice(0, 4) === String(PLANNER_YEAR);
  const read = planner.books.filter(b => b.status === 'finished' && inYear(b.finishedAt)).length;
  const gym = new Set([...Object.entries(data.fitnessDays ?? {}).filter(([, x]) => x.activities?.length).map(([k]) => k), ...Object.entries(data.fitbitWorkouts ?? {}).filter(([, w]) => w.length).map(([k]) => k)].filter(inYear)).size;
  const journal = data.journalEntries.filter(e => inYear(e.date)).length;
  const addBook = (e: React.FormEvent) => {
    e.preventDefault(); if (!title.trim()) return;
    const book: PlannerBook = { id: uuidv4(), title: title.trim(), author: author.trim() || undefined, status: 'reading', startedAt: new Date(`${today}T12:00:00`).toISOString() };
    save({ books: [...planner.books, book] }); setTitle(''); setAuthor('');
  };
  return (
    <div className="space-y-4">
      <YearGoals ctx={ctx} /><YearGrid ctx={ctx} />
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <LifeWheel ctx={ctx} />
        <Card label="Books">
          <Title hint={`${read} finished in ${PLANNER_YEAR}`}>Books</Title>
          <form onSubmit={addBook} className="mt-3 flex flex-wrap gap-2"><input className="f-input !w-auto min-w-[150px] flex-1" placeholder="Title" aria-label="Book title" value={title} onChange={e => setTitle(e.target.value)} /><input className="f-input !w-auto min-w-[120px] flex-1" placeholder="Author (optional)" aria-label="Author" value={author} onChange={e => setAuthor(e.target.value)} /><button className="f-pill f-pill-primary" disabled={!title.trim()}>Add</button></form>
          <ul className="mt-3"><AnimatePresence initial={false}>{[...planner.books].sort((a, b) => (b.finishedAt ?? b.startedAt ?? '').localeCompare(a.finishedAt ?? a.startedAt ?? '')).map(b => (
            <motion.li key={b.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex items-center gap-2 border-b border-[var(--f-line)] py-2 last:border-0">
              <span className="min-w-0 flex-1"><b className="block truncate text-sm">{b.title}</b><span className="f-muted block truncate text-xs">{[b.author, b.status === 'finished' ? 'finished' : 'reading'].filter(Boolean).join(', ')}</span></span>
              <button type="button" className="f-pill px-3 text-xs" onClick={() => save({ books: planner.books.map(x => (x.id === b.id ? setBookStatus(x, b.status === 'finished' ? 'reading' : 'finished', today) : x)) })}>{b.status === 'finished' ? 'Reopen' : 'Finish'}</button>
              <button type="button" className="pl-mini f-muted flex items-center justify-center" aria-label={`Remove ${b.title}`} onClick={() => save({ books: planner.books.filter(x => x.id !== b.id) })}><Trash2 className="h-4 w-4" aria-hidden /></button>
            </motion.li>))}</AnimatePresence></ul>
          {!planner.books.length && <p className="f-muted mt-3 text-sm">Add the book you’re reading now.</p>}
        </Card>
      </div>
      <Card label="Weekly and monthly goals">
        <Title hint="These grow your tree.">This week and month</Title>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{planner.goals.map(g => { const w = goalProgressFor(data, g, 'week', weekKeyOf(today)), m = goalProgressFor(data, g, 'month', monthKeyOf(today)); return (
          <li key={g.id} className="flex items-center gap-3 rounded-2xl bg-[var(--f-tint)] p-3"><RingBar pct={m.pct} size={58} stroke={5}><RingBar pct={w.pct} size={40} stroke={5} color="var(--f-coral)" /></RingBar><span className="min-w-0 text-xs"><b className="block truncate text-sm">{g.label}</b><span className="f-muted block">Week {w.value.toLocaleString()}{w.target != null && ` / ${w.target.toLocaleString()}`}</span><span className="f-muted block">Month {m.value.toLocaleString()}{m.target != null && ` / ${m.target.toLocaleString()}`}</span></span></li>); })}</ul>
        <p className="f-muted mt-3 text-sm">{PLANNER_YEAR} so far: {gym} gym {gym === 1 ? 'day' : 'days'}, {journal} journal {journal === 1 ? 'entry' : 'entries'}, {read} {read === 1 ? 'book' : 'books'}.</p>
      </Card>
      <PlannerCharts data={data} today={today} />
      <Card label="Log trackers">
        <Title hint="Live from the Logs page, last seven days.">Your trackers</Title>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{data.logTrackers.map(t => { const pts = series(data, t, today, 7), max = Math.max(1, ...pts.map(p => p.value ?? 0)), v = valueOn(t, today); return (
          <div key={t.id} className="rounded-2xl border border-[var(--f-line)] p-3"><div className="flex items-baseline justify-between gap-2"><h3 className="truncate text-sm font-semibold">{t.name}</h3><span className="shrink-0 text-sm font-bold tabular-nums">{v == null ? '—' : Math.round(v * 10) / 10} <span className="f-muted text-xs font-normal">{t.unit}{t.goal ? ` / ${t.goal}` : ''}</span></span></div>
            <div className="mt-2 flex h-8 items-end gap-1" aria-hidden>{pts.map(p => <motion.span key={p.date} className="flex-1 rounded-sm bg-[var(--f-accent)]" initial={{ height: 0 }} whileInView={{ height: `${p.value ? Math.max(8, (p.value / max) * 100) : 8}%` }} viewport={{ once: true }} style={{ opacity: p.value ? 1 : .25 }} />)}</div></div>); })}</div>
        {!data.logTrackers.length && <p className="f-muted mt-2 text-sm">Create a tracker on the Logs page and it appears here.</p>}
      </Card>
    </div>
  );
}
