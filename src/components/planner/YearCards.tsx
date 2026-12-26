'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { addDays } from '@/lib/fitness';
import { PLANNER_YEAR, weekKeyOf } from '@/lib/planner';
import type { Ctx } from './ctx';
import { Card, Title } from './bits';

/** Every day as a square, darker the more of its habits were done. */
export function YearGrid({ ctx }: { ctx: Ctx }) {
  const { book, today } = ctx;
  const [span, setSpan] = useState<'recent' | 'year'>('recent');
  const scroller = useRef<HTMLDivElement>(null);
  const start = weekKeyOf(span === 'recent' ? addDays(today, -7 * 30) : `${PLANNER_YEAR}-01-01`), weeks = span === 'recent' ? 31 : 53;
  useEffect(() => { if (span === 'recent' && scroller.current) scroller.current.scrollLeft = 9999; }, [span]);
  const cells = useMemo(() => Array.from({ length: weeks * 7 }, (_, i) => { const d = addDays(start, i), c = book.count(d), s = book.state(d); return { d, s, level: d > today || d < book.firstDay || !c.due ? 0 : c.done / c.due }; }), [book, start, weeks, today]);
  const bloom = cells.filter(c => c.level > 0).length;
  return (
    <Card label="Consistency">
      <Title hint={`${bloom} ${bloom === 1 ? 'day' : 'days'} with something in bloom`} right={<div className="flex gap-1">{([['recent', '31 weeks'], ['year', String(PLANNER_YEAR)]] as const).map(([k, l]) => <button key={k} type="button" className="f-pill px-3 text-xs" data-on={span === k} aria-pressed={span === k} onClick={() => setSpan(k)}>{l}</button>)}</div>}>Consistency</Title>
      <div ref={scroller} className="mt-4 overflow-x-auto pb-1"><div className="flex w-full min-w-[620px] gap-[3px]" role="img" aria-label={`${bloom} active days`}>
        {Array.from({ length: weeks }, (_, w) => { const first = cells[w * 7].d, newMonth = cells.slice(w * 7, w * 7 + 7).find(c => c.d.endsWith('-01')); return (
          <motion.div key={first} className="min-w-0 flex-1" initial={{ opacity: 0, y: 8 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: w * .012 }}>
            <span className="f-muted block h-4 overflow-visible whitespace-nowrap text-[11px]">{newMonth ? new Date(`${newMonth.d}T12:00:00`).toLocaleDateString(undefined, { month: 'short' }) : ''}</span>
            {cells.slice(w * 7, w * 7 + 7).map(c => <span key={c.d} title={`${c.d}: ${c.s === 'rest' ? 'rest day' : `${Math.round(c.level * 100)}%`}`} className={`mb-[3px] block aspect-square rounded-[4px] ${c.d === today ? 'ring-2 ring-[var(--f-coral)]' : ''}`} style={{ background: c.s === 'rest' ? '#dca73a' : c.level ? `color-mix(in srgb, #2f9e62 ${20 + c.level * 80}%, var(--f-card))` : 'color-mix(in srgb, var(--f-ink) 7%, transparent)' }} />)}
          </motion.div>); })}
      </div></div>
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
      <Title hint="Drag a point or slide a bar." right={<span className="f-muted text-sm">Average {avg.toFixed(1)}</span>}>Life wheel</Title>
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
