'use client';
import '@/components/fit/fit.css';
import './planner.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import Link from 'next/link';
import { format } from 'date-fns';
import { v4 as uuidv4 } from 'uuid';
import { BookOpen, CalendarDays, Droplets, Flame, Gauge, Grip, HeartPulse, Images, Leaf, ListChecks, Mountain, Redo2, Settings2, Target, Trash2, Trophy, Wallet, type LucideIcon } from 'lucide-react';
import type { AppData, PlannerBook, PlannerState } from '@/lib/types';
import { cn } from '@/lib/utils';
import { useFitLook } from '@/components/fit/Looks';
import { fitSerif, handFont, ruggedFont } from '@/components/fit/font';
import { levelOf, openPlanner } from '@/lib/planner-upgrade';
import { TYPICAL_SUN, skyAt, sunTimes } from '@/lib/sky';
import { goalProgressFor, monthKeyOf, setBookStatus, setWater, waterOn, weekKeyOf, PLANNER_YEAR } from '@/lib/planner';
import { habitBook, totalXp, setWaterTarget, waterTargetMl, tone, yearGoalProgress } from '@/lib/planner-habits';
import { addDays, valueOn } from '@/lib/fitness';
import { series } from '@/lib/tracker-stats';
import { pastOpen } from '@/lib/task-status';
import type { Ctx, Tab } from './ctx';
import { BlurIn, Card, RingBar, Rugged, Seg, Title } from './bits';
import { Hero, sceneHour } from './Hero';
import { DayLine, NowCard } from './Now';
import { HealthTab } from './Health';
import { MoneyTab } from './Money';
import { VisionBoard } from './Board';
import { MonthReset } from './MonthReset';
import { WaterGlass } from './WaterGlass';
import { Supplements } from './Supplements';
import { Habits, Streak } from './Habits';
import { ClearYourHead, Tasks, TopThree } from './Tasks';
import { YearGoals } from './YearGoals';
import { LifeWheel, YearDots } from './YearCards';
import { FocusMap } from './FocusMap';
import { WeeklyReview } from './WeeklyReview';
import { PlannerCalendar } from './PlannerCalendar';
import { PlannerCharts } from './PlannerCharts';

const PAGES: { id: Tab; label: string; icon: LucideIcon; title: string; hint: string }[] = [
  { id: 'today', label: 'Today', icon: Leaf, title: '', hint: '' },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays, title: 'Calendar', hint: 'Type it, drag it, done.' },
  { id: 'health', label: 'Health', icon: HeartPulse, title: 'Body and mind', hint: 'Water, sleep, movement and how you feel.' },
  { id: 'goals', label: 'Goals', icon: Trophy, title: 'Goals', hint: 'What this year is for.' },
  { id: 'money', label: 'Money', icon: Wallet, title: 'Money', hint: 'In, out, and what you keep.' },
  { id: 'vision', label: 'Vision', icon: Images, title: 'Vision', hint: 'The year, in pictures and branches.' },
  { id: 'year', label: 'Year', icon: Grip, title: 'Your year', hint: 'Every day counts for a dot.' },
  { id: 'review', label: 'Review', icon: ListChecks, title: 'Review', hint: 'Close the week or the month, and start clean.' },
];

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

export function PlannerPage({ data, onDataChange, name, base = '' }: { data: AppData; onDataChange: (d: AppData) => void; name: string; base?: string }) {
  useFitLook(data);
  const now = useNow(), today = format(now, 'yyyy-MM-dd');
  const [tab, setTab] = useState<Tab>('today'), aim = useRef<string>();
  const frame = useRef<HTMLDivElement>(null);
  // The page is kept in the address (#health), so a reload or a saved link opens it.
  useEffect(() => { const h = window.location.hash.slice(1); if (PAGES.some(p => p.id === h)) setTab(h as Tab); }, []);
  const go = useCallback((t: Tab, card?: string) => {
    aim.current = card; setTab(t);
    window.history.replaceState(window.history.state, '', `#${t}`);
    // Next frame: the page being opened has to be there first.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const el = card ? frame.current?.querySelector(`#planner-panel [aria-label="${card}"]`) : frame.current;
      const top = el?.getBoundingClientRect().top ?? 0;
      if (card) el?.scrollIntoView({ block: 'center', behavior: 'smooth' }); else if (top < 0) el?.scrollIntoView({ block: 'start' });
    }));
  }, []);
  // On a phone the row of pages scrolls: keep the open one in view.
  useEffect(() => { const row = frame.current?.querySelector<HTMLElement>('[aria-label="Planner pages"]'), on = row?.querySelector<HTMLElement>('[aria-selected="true"]'); if (row && on) row.scrollTo({ left: on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2, behavior: 'smooth' }); }, [tab]);
  const ctx = useMemo((): Ctx => {
    const planner = openPlanner(data, today, name), d = { ...data, planner };
    return { data: d, planner, today, now, name, demo: !!base, base, go, book: habitBook(d, today), xp: totalXp(d), onDataChange, save: (patch: Partial<PlannerState>) => onDataChange({ ...d, planner: { ...planner, ...patch } }) };
  }, [data, today, now, onDataChange, name, base, go]);
  const { planner } = ctx, rugged = planner.theme === 'summit', page = PAGES.find(p => p.id === tab)!;
  const sun = (planner.place && sunTimes(planner.place, now)) || TYPICAL_SUN, sky = skyAt(sceneHour(now.getHours() + now.getMinutes() / 60, planner.sky, sun), sun, rugged).colors;
  const sunday = now.getDay() === 0 && !planner.reviews?.[weekKeyOf(today)]?.closedAt, lv = levelOf(ctx.xp);

  const link = (p: (typeof PAGES)[number], side: boolean) => { const Icon = rugged && p.id === 'today' ? Mountain : p.icon, on = p.id === tab; return (
    <button key={p.id} type="button" role="tab" id={side ? `tab-${p.id}` : undefined} aria-selected={on} aria-controls="planner-panel" onClick={() => go(p.id)} className={`relative flex min-h-11 shrink-0 items-center gap-2.5 rounded-full px-3.5 text-sm font-semibold transition-colors ${side ? 'w-full' : ''} ${on ? 'text-white dark:text-[#04201f]' : 'f-muted hover:text-[var(--f-ink)]'}`}>
      {on && <motion.span layoutId={side ? 'planner-side' : 'planner-tab'} className="absolute inset-0 rounded-full bg-[var(--f-deep)]" transition={{ type: 'spring', stiffness: 340, damping: 30 }} />}
      <Icon className="relative h-[18px] w-[18px]" aria-hidden /><span className="relative">{p.label}</span>{p.id === 'review' && sunday && <span className="relative ml-auto h-2 w-2 rounded-full bg-[var(--f-coral)]" aria-label="ready" />}
    </button>); };
  const settings = <Link href={`${base}/profile#planner`} className="f-muted flex min-h-11 shrink-0 items-center gap-2.5 px-3.5 text-sm font-semibold hover:text-[var(--f-ink)]"><Settings2 className="h-[18px] w-[18px]" aria-hidden />Goals &amp; gifts</Link>;

  return (
    <MotionConfig reducedMotion="user">
      <Rugged.Provider value={rugged}>
      <div ref={frame} data-theme={rugged ? 'summit' : undefined} style={{ '--sky-a': sky[0], '--sky-b': sky[1], '--sky-c': sky[2] } as React.CSSProperties} className={cn('fit-ui pl min-h-full', fitSerif.variable, handFont.variable, ruggedFont.variable)}>
        <div className="mx-auto grid w-full max-w-[1320px] grid-cols-[minmax(0,1fr)] gap-4 p-3 pb-16 sm:p-6 lg:grid-cols-[196px_minmax(0,1fr)] lg:gap-6">
          <aside className="max-lg:hidden">
            <nav className="pl-nav f-card sticky top-24 !rounded-[26px] p-3" aria-label="Planner">
              <p className="fit-display px-3 pt-2 text-3xl">{PLANNER_YEAR}</p><p className="f-muted px-3 pb-3 text-sm">{planner.yearWord ?? 'Your year'}</p>
              <div role="tablist" aria-orientation="vertical" aria-label="Pages">{PAGES.map(p => link(p, true))}</div>
              <div className="mt-2 border-t border-[var(--f-line)] pt-2">{settings}</div>
              <div className="mt-2 rounded-2xl bg-[var(--f-tint)] p-3"><p className="flex justify-between text-xs font-semibold"><span>Level {lv.level}</span><span className="f-muted">{ctx.xp.toLocaleString()} XP</span></p><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--f-accent)_20%,transparent)]" role="img" aria-label={`${lv.need - lv.into} XP to level ${lv.level + 1}`}><motion.div className="h-full rounded-full bg-[var(--f-accent)]" initial={{ width: 0 }} animate={{ width: `${(lv.into / lv.need) * 100}%` }} transition={{ type: 'spring', stiffness: 80, damping: 18 }} /></div></div>
            </nav>
          </aside>
          <div className="min-w-0 space-y-4">
            <div className="f-scroll-x relative flex gap-1 overflow-x-auto lg:hidden" role="tablist" aria-label="Planner pages">{PAGES.map(p => link(p, false))}{settings}</div>
            {tab === 'today' ? <header><Hero ctx={ctx} /></header> : <header className="px-1 pt-1"><h1 className="fit-display text-4xl sm:text-5xl"><BlurIn key={tab} text={page.title} /></h1><p className="f-muted mt-1">{page.hint}</p></header>}
            {/* Enter only: waiting for the old tab's exit could leave a blank page when something inside it held the exit up. */}
            <motion.div key={tab} id="planner-panel" role="tabpanel" aria-label={page.label} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .25 }}>
              {tab === 'today' && <TodayTab ctx={ctx} sunday={sunday} />}
              {tab === 'calendar' && <PlannerCalendar ctx={ctx} />}
              {tab === 'health' && <HealthTab ctx={ctx} water={<Water ctx={ctx} />} />}
              {tab === 'goals' && <GoalsTab ctx={ctx} />}
              {tab === 'money' && <MoneyTab ctx={ctx} />}
              {tab === 'vision' && <VisionTab ctx={ctx} />}
              {tab === 'year' && <YearTab ctx={ctx} />}
              {tab === 'review' && <ReviewTab ctx={ctx} />}
            </motion.div>
          </div>
        </div>
      </div>
      </Rugged.Provider>
    </MotionConfig>
  );
}

const Water = ({ ctx: { data, planner, today, save, onDataChange } }: { ctx: Ctx }) => (
  <WaterGlass today={waterOn(data, today)} target={waterTargetMl(data)} glassMl={planner.glassMl ?? 250} onSet={ml => onDataChange(setWater(data, ml, today, uuidv4))} onGlass={glassMl => save({ glassMl })} onTarget={ml => save(setWaterTarget(planner, ml, today))} />
);

function VisionTab({ ctx }: { ctx: Ctx }) {
  const [view, setView] = useState<'board' | 'map'>('board');
  return <div className="space-y-4"><Seg id="vision" label="View" value={view} onChange={setView} options={[['board', 'Vision board'], ['map', 'Focus map']]} />{view === 'board' ? <VisionBoard ctx={ctx} /> : <FocusMap ctx={ctx} />}</div>;
}
function ReviewTab({ ctx }: { ctx: Ctx }) {
  const [view, setView] = useState<'week' | 'month'>('week');
  return <div className="space-y-4 text-center"><Seg id="review" label="Review" value={view} onChange={setView} options={[['week', 'The week'], ['month', 'The month']]} /><div className="text-left">{view === 'week' ? <WeeklyReview ctx={ctx} /> : <MonthReset ctx={ctx} />}</div></div>;
}

/** The five things a 2027 planner should do, each with where it stands; a tap goes there. */
function FiveThings({ ctx }: { ctx: Ctx }) {
  const { data, planner, book, today, now } = ctx;
  const past = pastOpen(data.tasks, now), late = past.overdue.length + past.yesterday.length;
  const goals = planner.yearGoals ?? [], met = goals.filter(g => yearGoalProgress(g, book, data).pct >= 1).length;
  const to = (card: string) => () => ctx.go('today', card);
  const five = [
    { icon: Droplets, color: '#3b9ed8', name: 'Water', now: `${Math.min(100, Math.round((waterOn(data, today) / waterTargetMl(data)) * 100))}%`, go: to('Water') },
    { icon: Flame, color: '#e0905a', name: 'Streak', now: `${book.streak} ${book.streak === 1 ? 'day' : 'days'}, ${book.passes} ${book.passes === 1 ? 'pass' : 'passes'}`, go: to('Streak') },
    { icon: Redo2, color: '#e07a98', name: 'Late tasks', now: late ? `${late} to move` : 'None', go: to('Tasks') },
    { icon: Trophy, color: '#4caf7d', name: 'Goals', now: goals.length ? `${met} of ${goals.length} met` : 'Set one', go: () => ctx.go('goals') },
    { icon: ListChecks, color: '#9b7fe0', name: 'Sunday review', now: planner.reviews?.[weekKeyOf(today)]?.closedAt ? 'Closed' : 'Open', go: () => ctx.go('review') },
  ];
  return (
    <ul className="f-scroll-x flex gap-2 overflow-x-auto pb-1 pt-1 lg:grid lg:grid-cols-5 lg:!pr-0 lg:![mask-image:none]">
      {five.map(({ icon: Icon, color: saved, name, now, go }, i) => { const color = tone(saved); return (
        <motion.li key={name} className="shrink-0" initial={{ opacity: 0, y: -50, rotate: i % 2 ? 9 : -9 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ type: 'spring', stiffness: 170, damping: 14, delay: i * .07 }}>
          <button type="button" onClick={go} className="f-card flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full" style={{ color, background: `color-mix(in srgb, ${color} 18%, transparent)` }}><Icon className="h-5 w-5" aria-hidden /></span><span className="min-w-0"><b className="block text-sm">{name}</b><span className="f-muted block truncate text-xs">{now}</span></span></button>
        </motion.li>
      ); })}
    </ul>
  );
}

function TodayTab({ ctx, sunday }: { ctx: Ctx; sunday: boolean }) {
  const { planner, today } = ctx, last = planner.resets?.[addDays(`${today.slice(0, 7)}-01`, -1).slice(0, 7)];
  const ideas = [...(planner.reviews?.[addDays(weekKeyOf(today), -7)]?.next ?? []), ...(last?.begin ?? [])];
  return (
    <div className="space-y-4">
      <FiveThings ctx={ctx} />
      {sunday && <button type="button" onClick={() => ctx.go('review')} className="f-card flex w-full items-center justify-between gap-3 !rounded-[22px] p-4 text-left"><span><b className="fit-display block text-xl">It’s Sunday. Close the week?</b><span className="f-muted text-sm">Five short steps, and you start Monday clean.</span></span><span className="f-pill f-pill-primary shrink-0">Start</span></button>}
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[1.5fr_1fr]">
        <div className="grid min-w-0 grid-cols-1 gap-4"><NowCard ctx={ctx} /><Habits ctx={ctx} /><Tasks ctx={ctx} /><ClearYourHead ctx={ctx} /></div>
        <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-1"><DayLine ctx={ctx} /><TopThree ctx={ctx} week={[...new Set(ideas)]} /><Water ctx={ctx} /><Supplements ctx={ctx} /><Streak ctx={ctx} /></div>
      </div>
    </div>
  );
}

function GoalsTab({ ctx }: { ctx: Ctx }) {
  const { data, planner, today } = ctx;
  return (
    <div className="space-y-4">
      <YearGoals ctx={ctx} />
      <Card label="Weekly and monthly goals">
        <Title icon={Target} color="#e8604f" hint={planner.theme === 'summit' ? 'These move you up the mountain. Inner ring is the week, outer the month.' : 'These grow your tree. Inner ring is the week, outer the month.'}>This week and month</Title>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">{planner.goals.map(g => { const w = goalProgressFor(data, g, 'week', weekKeyOf(today)), m = goalProgressFor(data, g, 'month', monthKeyOf(today)); return (
          <li key={g.id} className="flex items-center gap-4 rounded-3xl bg-[var(--f-tint)] p-4"><RingBar pct={m.pct} size={68} stroke={6}><RingBar pct={w.pct} size={46} stroke={6} color="var(--f-coral)" /></RingBar><span className="min-w-0 text-sm"><b className="block truncate text-base">{g.label}</b>{([['Week', w], ['Month', m]] as const).filter(([, x]) => x.target != null).map(([l, x]) => <span key={l} className="f-muted block">{l} {g.kind === 'water' ? `${(x.value / 1000).toLocaleString(undefined, { maximumFractionDigits: 1 })} of ${x.target! / 1000} L` : `${x.value.toLocaleString()} of ${x.target!.toLocaleString()}`}</span>)}</span></li>); })}</ul>
      </Card>
      <LifeWheel ctx={ctx} />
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
      <YearDots ctx={ctx} />
        <Card label="Books">
          <Title icon={BookOpen} color="#9b7fe0" hint={`${read} finished in ${PLANNER_YEAR}. ${gym} gym ${gym === 1 ? 'day' : 'days'} and ${journal} journal ${journal === 1 ? 'entry' : 'entries'} so far.`}>Books</Title>
          <form onSubmit={addBook} className="mt-3 flex flex-wrap gap-2"><input className="f-input !w-auto min-w-[150px] flex-1" placeholder="Title" aria-label="Book title" value={title} onChange={e => setTitle(e.target.value)} /><input className="f-input !w-auto min-w-[120px] flex-1" placeholder="Author (optional)" aria-label="Author" value={author} onChange={e => setAuthor(e.target.value)} /><button className="f-pill f-pill-primary" disabled={!title.trim()}>Add</button></form>
          <ul className="mt-3"><AnimatePresence initial={false}>{[...planner.books].sort((a, b) => (b.finishedAt ?? b.startedAt ?? '').localeCompare(a.finishedAt ?? a.startedAt ?? '')).map(b => (
            <motion.li key={b.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex items-center gap-2 border-b border-[var(--f-line)] py-2 last:border-0">
              <span className="min-w-0 flex-1"><b className="block truncate text-sm">{b.title}</b><span className="f-muted block truncate text-xs">{[b.author, b.status === 'finished' ? 'finished' : 'reading'].filter(Boolean).join(', ')}</span></span>
              <button type="button" className="f-pill px-3 text-xs" onClick={() => save({ books: planner.books.map(x => (x.id === b.id ? setBookStatus(x, b.status === 'finished' ? 'reading' : 'finished', today) : x)) })}>{b.status === 'finished' ? 'Reopen' : 'Finish'}</button>
              <button type="button" className="pl-mini f-muted flex items-center justify-center" aria-label={`Remove ${b.title}`} onClick={() => save({ books: planner.books.filter(x => x.id !== b.id) })}><Trash2 className="h-4 w-4" aria-hidden /></button>
            </motion.li>))}</AnimatePresence></ul>
          {!planner.books.length && <p className="f-muted mt-3 text-sm">Add the book you’re reading now.</p>}
        </Card>
      <PlannerCharts data={data} today={today} />
      <Card label="Log trackers">
        <Title icon={Gauge} color="#3b9ed8" hint="Live from the Logs page, last seven days.">Your trackers</Title>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{data.logTrackers.map(t => { const pts = series(data, t, today, 7), max = Math.max(1, ...pts.map(p => p.value ?? 0)), v = valueOn(t, today); return (
          <div key={t.id} className="rounded-2xl border border-[var(--f-line)] p-3"><div className="flex items-baseline justify-between gap-2"><h3 className="truncate text-sm font-semibold">{t.name}</h3><span className="shrink-0 text-sm font-bold tabular-nums">{v == null ? '—' : Math.round(v * 10) / 10} <span className="f-muted text-xs font-normal">{t.unit}{t.goal ? ` / ${t.goal}` : ''}</span></span></div>
            <div className="mt-2 flex h-8 items-end gap-1" aria-hidden>{pts.map(p => <motion.span key={p.date} className="flex-1 rounded-sm bg-[var(--f-accent)]" initial={{ height: 0 }} whileInView={{ height: `${p.value ? Math.max(8, (p.value / max) * 100) : 8}%` }} viewport={{ once: true }} style={{ opacity: p.value ? 1 : .25 }} />)}</div></div>); })}</div>
        {!data.logTrackers.length && <p className="f-muted mt-2 text-sm">Create a tracker on the Logs page and it appears here.</p>}
      </Card>
    </div>
  );
}
