'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { addDays } from '@/lib/fitness';
import { PLANNER_YEAR, periodDays } from '@/lib/planner';
import { moodOn } from '@/lib/planner-habits';
import type { Ctx } from './ctx';
import { Check, Compass, Grip, X } from 'lucide-react';
import { Card, FACES, Seg, Title } from './bits';

const MOOD = ['#b9b4d6', '#8fb4d9', '#e3c56f', '#6fb57b', '#f0956a'];
/** The year as dots, a row a month, coloured by habits kept or by mood. Tap one to read that day. */
export function YearDots({ ctx }: { ctx: Ctx }) {
  const { book, today, data, planner } = ctx, thisYear = today.slice(0, 4);
  const [year, setYear] = useState(thisYear), [by, setBy] = useState<'habits' | 'mood'>('habits'), [day, setDay] = useState(today);
  const years = [...new Set([book.firstDay.slice(0, 4), thisYear, String(PLANNER_YEAR)])].sort();
  const months = useMemo(() => Array.from({ length: 12 }, (_, m) => periodDays('month', `${year}-${String(m + 1).padStart(2, '0')}`).map(d => { const c = book.count(d), known = d >= book.firstDay && d <= today; return { d, rest: book.state(d) === 'rest', level: known && c.due ? c.done / c.due : 0, mood: moodOn(data, d) }; })), [book, data, today, year]);
  const active = months.flat().filter(c => (by === 'mood' ? c.mood : c.level)).length;
  const c = book.count(day), mood = moodOn(data, day), line = planner.days?.[day]?.line, open = day >= book.firstDay && day <= today;
  return (
    <Card label="Year in dots">
      <Title icon={Grip} color="#9b7fe0" hint={`${active} ${active === 1 ? 'day' : 'days'} filled in ${year}`}>Year in dots</Title>
      <div className="mt-3 flex flex-wrap gap-2"><Seg id="dots-by" label="Colour by" value={by} onChange={setBy} options={[['habits', 'Habits'], ['mood', 'Mood']]} />{years.length > 1 && <Seg id="dots-year" label="Year" value={year} onChange={setYear} options={years.map(y => [y, y] as const)} />}</div>
      <div className="mt-4 space-y-[3px]">{months.map((list, m) => (
        <motion.div key={`${year}-${m}`} className="flex items-center gap-1" initial={{ opacity: 0, x: -10 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: m * .03 }}>
          <span className="f-muted w-7 shrink-0 text-[11px] font-semibold sm:w-9">{new Date(Number(year), m, 1).toLocaleDateString(undefined, { month: 'short' })}</span>
          <span className="grid flex-1 grid-cols-[repeat(31,minmax(0,1fr))]">{list.map(x => { const color = by === 'mood' ? (x.mood ? MOOD[x.mood - 1] : null) : x.rest ? '#dca73a' : x.level ? `color-mix(in srgb, var(--f-accent) ${25 + x.level * 75}%, var(--f-card))` : null; return (
            <button key={x.d} type="button" tabIndex={x.d === day ? 0 : -1} aria-label={x.d} aria-pressed={x.d === day} onClick={() => setDay(x.d)} onKeyDown={e => { const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (by) { e.preventDefault(); const n = addDays(x.d, by); setDay(n); (e.currentTarget.closest('section')?.querySelector(`[aria-label="${n}"]`) as HTMLElement | null)?.focus(); } }} className="flex aspect-square items-center justify-center p-[8%]"><span className={`block h-full max-h-5 w-full max-w-5 rounded-full transition-transform hover:scale-125 ${x.d === today ? 'ring-2 ring-[var(--f-coral)]' : x.d === day ? 'ring-2 ring-[var(--f-ink)]' : ''}`} style={{ background: color ?? 'color-mix(in srgb, var(--f-ink) 10%, transparent)' }} /></button>); })}</span>
        </motion.div>))}</div>
      <p className="mt-4 rounded-2xl bg-[var(--f-tint)] px-4 py-3 text-sm" aria-live="polite"><b>{new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</b> {open ? `${c.done} of ${c.due} habits${mood ? `, felt ${FACES[mood - 1].toLowerCase()}` : ''}.` : day > today ? 'Still to come.' : 'Nothing logged.'} {line && <span className="pl-hand">{line}</span>}</p>
      {open && <ul aria-label="Habits that day" className="mt-2 grid gap-x-4 gap-y-1 px-4 text-sm sm:grid-cols-2">{book.on(day).map(({ habit, done }) => (
        <li key={habit.id} className="flex items-center gap-2">{done ? <Check className="h-4 w-4 shrink-0 text-[var(--f-accent)]" strokeWidth={3} aria-hidden /> : <X className="f-muted h-4 w-4 shrink-0" aria-hidden />}<span className={done ? '' : 'f-muted'}>{habit.name}</span><span className="sr-only">{done ? 'done' : 'not done'}</span></li>))}</ul>}
    </Card>
  );
}

const AREAS = ['Body', 'Mind', 'Work', 'Money', 'Love', 'Family', 'Fun', 'Growth'];
/** Eight areas out of ten: drag a point or slide a bar. */
export function LifeWheel({ ctx }: { ctx: Ctx }) {
  const { planner, save } = ctx, saved = planner.wheel;
  const [v, setV] = useState<Record<string, number>>(() => saved ?? {});
  const latest = useRef(v), grab = useRef<number | null>(null), svg = useRef<SVGSVGElement>(null);
  latest.current = v;
  useEffect(() => { if (saved) setV(saved); }, [saved]);
  const of = (a: string) => v[a] ?? 5;
  const commit = () => { if (JSON.stringify(latest.current) !== JSON.stringify(saved ?? {})) save({ wheel: Object.fromEntries(AREAS.map(a => [a, latest.current[a] ?? 5])) }); };
  const at = (i: number, r: number) => { const a = (i / 8) * Math.PI * 2 - Math.PI / 2; return [150 + Math.cos(a) * r, 150 + Math.sin(a) * r] as const; };
  const pts = AREAS.map((a, i) => at(i, of(a) * 10));
  const low = [...AREAS].sort((a, b) => of(a) - of(b))[0], avg = AREAS.reduce((s, a) => s + of(a), 0) / 8;
  const pull = (e: React.PointerEvent) => {
    if (grab.current == null) return;
    const b = svg.current!.getBoundingClientRect(), a = (grab.current / 8) * Math.PI * 2 - Math.PI / 2;
    const x = ((e.clientX - b.left) / b.width) * 300 - 150, y = ((e.clientY - b.top) / b.height) * 300 - 150;
    const score = Math.max(0, Math.min(10, Math.round((x * Math.cos(a) + y * Math.sin(a)) / 10)));
    setV(p => ({ ...p, [AREAS[grab.current!]]: score }));
  };
  return (
    <Card label="Life wheel">
      <Title icon={Compass} color="#3fb3a8" hint="Drag a point or slide a bar." right={<span className="f-muted text-sm">Average {avg.toFixed(1)}</span>}>Life wheel</Title>
      <div className="mt-2 grid items-center gap-4 sm:grid-cols-2">
        <svg ref={svg} viewBox="0 0 300 300" className="mx-auto w-full max-w-[320px]" aria-hidden onPointerMove={pull} onPointerUp={() => { if (grab.current != null) { grab.current = null; commit(); } }} onPointerCancel={() => { grab.current = null; }}>
          {[2, 4, 6, 8, 10].map(r => <polygon key={r} points={AREAS.map((_, i) => at(i, r * 10).join()).join(' ')} fill="none" stroke="var(--f-line)" />)}
          {AREAS.map((a, i) => { const [x, y] = at(i, 100), [lx, ly] = at(i, 126); return <g key={a}><path d={`M150 150 L${x} ${y}`} stroke="var(--f-line)" /><text x={lx} y={ly + 4} textAnchor="middle" fontSize="12.5" fontWeight={a === low ? 700 : 500} fill={a === low ? 'var(--f-coral)' : 'var(--f-sec)'}>{a} {of(a)}</text></g>; })}
          <motion.polygon initial={false} animate={{ points: pts.map(p => p.join()).join(' ') }} transition={{ type: 'spring', stiffness: 300, damping: 24 }} fill="color-mix(in srgb, var(--f-accent) 35%, transparent)" stroke="var(--f-accent)" strokeWidth="2.5" strokeLinejoin="round" />
          {pts.map(([x, y], i) => <g key={i} className="cursor-grab" style={{ touchAction: 'none' }} onPointerDown={e => { grab.current = i; svg.current!.setPointerCapture(e.pointerId); }}><circle cx={x} cy={y} r="17" fill="transparent" /><circle cx={x} cy={y} r="6.5" fill="var(--f-card)" stroke={AREAS[i] === low ? 'var(--f-coral)' : 'var(--f-accent)'} strokeWidth="3" /></g>)}
        </svg>
        <div>{AREAS.map(a => <label key={a} className="flex min-h-9 items-center gap-3 text-sm"><span className="w-14">{a}</span><input type="range" min={0} max={10} value={of(a)} className="h-6 min-w-0 flex-1 accent-[var(--f-accent)]" onChange={e => { const n = Number(e.target.value); setV(p => ({ ...p, [a]: n })); }} onPointerUp={commit} onKeyUp={commit} /><b className="w-5 text-right tabular-nums">{of(a)}</b></label>)}</div>
      </div>
      <p className="mt-3 text-sm">{saved || Object.keys(v).length ? <>Lowest right now: <b>{low}</b>. Start there.</> : 'Score each area as it feels today.'}</p>
    </Card>
  );
}
