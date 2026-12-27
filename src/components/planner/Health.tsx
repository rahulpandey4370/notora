'use client';
import { useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Dumbbell, Footprints, Minus, Moon, Plus, Waves } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import { addDays, applyDraft, findTracker, fmtSleep, isFitbitEntry, valueOn, weightOn } from '@/lib/fitness';
import { waterOn, weekDays, weekKeyOf } from '@/lib/planner';
import { setSleep, sleepIsSynced, waterTargetOn } from '@/lib/planner-habits';
import type { Ctx } from './ctx';
import { Card, RingBar, Roll, Title } from './bits';
import { CheckIn, DaysSince, Focus, OneLine, Reading } from './DayCards';

const LO = 3, HI = 12;
/** A dial from 3 to 12 hours. Drag it, unless Fitbit measured the night. */
function Sleep({ ctx }: { ctx: Ctx }) {
  const { data, today, onDataChange } = ctx, t = findTracker(data, 'sleep'), saved = valueOn(t, today) ?? 0, synced = sleepIsSynced(data, today), goal = t?.goal ?? 8;
  const svg = useRef<SVGSVGElement>(null), [drag, setDrag] = useState<number | null>(null), h = drag ?? saved;
  const nights = Array.from({ length: 7 }, (_, i) => valueOn(t, addDays(today, -i))).filter((v): v is number => !!v), avg = nights.length ? nights.reduce((a, b) => a + b, 0) / nights.length : null;
  const share = (v: number) => (Math.min(HI, Math.max(LO, v)) - LO) / (HI - LO), at = (s: number, r = 80) => [100 - Math.cos(s * Math.PI) * r, 100 - Math.sin(s * Math.PI) * r];
  const arc = (r: number) => `M${100 - r} 100 A${r} ${r} 0 0 1 ${100 + r} 100`, [kx, ky] = at(share(h || goal)), [gx, gy] = at(share(goal), 96);
  const read = (e: React.PointerEvent) => { const b = svg.current!.getBoundingClientRect(), x = ((e.clientX - b.left) / b.width) * 200 - 100, y = 100 - ((e.clientY - b.top) / b.height) * 122; return Math.round((LO + (1 - Math.min(1, Math.max(0, Math.atan2(Math.max(0, y), x) / Math.PI))) * (HI - LO)) * 4) / 4; };
  const set = (v: number) => onDataChange(setSleep(data, Math.min(HI, Math.max(LO, v)), today, uuidv4));
  return (
    <Card label="Sleep">
      <Title icon={Moon} color="#6d5bd0" hint={synced ? 'Measured by Fitbit' : h ? 'Drag the dial to change it' : 'Drag the dial to set it'}>Sleep</Title>
      <div className="relative mx-auto mt-3 max-w-[260px]">
        <svg ref={svg} viewBox="0 0 200 122" className="w-full overflow-visible">
          <path d={arc(80)} fill="none" stroke="color-mix(in srgb, var(--f-sleep) 18%, transparent)" strokeWidth="16" strokeLinecap="round" />
          {h > 0 && <motion.path d={arc(80)} fill="none" stroke="var(--f-sleep)" strokeWidth="16" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: Math.max(.001, share(h)) }} transition={drag != null ? { duration: 0 } : { type: 'spring', stiffness: 90, damping: 18 }} />}
          <circle cx={gx} cy={gy} r="2.5" fill="var(--f-sec)" /><text x="20" y="120" textAnchor="middle" fontSize="10" fill="var(--f-sec)">{LO} h</text><text x="180" y="120" textAnchor="middle" fontSize="10" fill="var(--f-sec)">{HI} h</text>
          {!synced && <g role="slider" tabIndex={0} aria-label="Hours slept" aria-valuemin={LO} aria-valuemax={HI} aria-valuenow={h || goal} aria-valuetext={h ? fmtSleep(h) : 'Not set'} transform={`translate(${kx} ${ky})`} className="cursor-grab" style={{ touchAction: 'none' }}
            onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); setDrag(read(e)); }} onPointerMove={e => drag != null && setDrag(read(e))} onPointerUp={() => { if (drag != null) set(drag); setDrag(null); }} onPointerCancel={() => setDrag(null)}
            onKeyDown={e => { const by = { ArrowUp: .25, ArrowRight: .25, ArrowDown: -.25, ArrowLeft: -.25 }[e.key]; if (by) { e.preventDefault(); set((h || goal) + by); } }}><circle r="22" fill="transparent" /><circle r="12" fill="#fff" stroke="var(--f-sleep)" strokeWidth="4" /></g>}
        </svg>
        <p className="pointer-events-none absolute inset-x-0 bottom-3 text-center"><b className="block text-3xl">{h ? <Roll value={fmtSleep(h)} /> : '—'}</b><span className="f-muted text-xs">goal {fmtSleep(goal)}</span></p>
      </div>
      <p className="f-muted mt-2 text-center text-sm">{avg == null ? 'No nights logged this week' : `7-night average ${fmtSleep(avg)}`}</p>
    </Card>
  );
}

const FEET = 14;
/** Footprints fill towards the flag. Buttons show only when no Fitbit is feeding the steps. */
function Steps({ ctx }: { ctx: Ctx }) {
  const { data, today, onDataChange } = ctx, t = findTracker(data, 'steps'), v = valueOn(t, today) ?? 0, goal = t?.goal ?? 8000, pct = v / goal;
  const synced = !!t?.logs.some(l => isFitbitEntry(l.id) && l.date >= addDays(today, -14)), week = Array.from({ length: 7 }, (_, i) => valueOn(t, addDays(today, -i)) ?? 0), best = Math.max(...week);
  const add = (by: number) => { if (t) onDataChange(applyDraft(data, { date: today, meals: [], activities: [], values: [{ trackerId: t.id, value: Math.max(0, v + by) }] }, uuidv4)); else onDataChange({ ...data, logTrackers: [...data.logTrackers, { id: uuidv4(), name: 'Steps', unit: 'steps', goal, logs: [{ id: uuidv4(), date: today, value: Math.max(0, by) }] }] }); };
  const walked = Math.min(FEET, Math.round(pct * FEET));
  return (
    <Card label="Steps">
      <Title icon={Footprints} color="#4caf7d" hint={synced ? 'From Fitbit' : 'Add them by hand'}>Steps</Title>
      <div className="mt-3 flex items-center gap-4"><RingBar pct={pct} size={116} stroke={11} color="#4caf7d"><span className="block text-center"><b className="text-xl"><Roll value={v.toLocaleString()} /></b><span className="f-muted block text-xs">of {goal.toLocaleString()}</span></span></RingBar>
        <div className="min-w-0 flex-1 text-sm">{pct >= 1 ? <b>Goal reached</b> : <><b>{(goal - v).toLocaleString()} to go</b><span className="f-muted block">about {Math.max(1, Math.round((goal - v) / 110))} min of walking</span></>}<span className="f-muted mt-2 block">Best this week {best.toLocaleString()}</span>
          {!synced && <span className="mt-2 flex gap-1.5"><button type="button" className="f-icon-btn pl-mini" aria-label="Take off 1,000 steps" disabled={!v} onClick={() => add(-1000)}><Minus className="h-4 w-4" aria-hidden /></button><button type="button" className="f-pill flex-1 px-2 text-sm" onClick={() => add(1000)}>+1,000</button></span>}</div></div>
      <svg viewBox="0 0 300 40" className="mt-4 w-full overflow-visible" aria-hidden>
        {Array.from({ length: FEET }, (_, i) => <motion.g key={i} initial={{ opacity: 0 }} animate={{ opacity: i < walked ? 1 : .2 }} transition={{ delay: i < walked ? i * .06 : 0 }} transform={`translate(${10 + i * 19} ${i % 2 ? 28 : 16}) rotate(90)`} fill={i < walked ? '#4caf7d' : 'var(--f-sec)'}><ellipse rx="3.4" ry="5.6" /><ellipse cy="8" rx="2.5" ry="2.7" /></motion.g>)}
        <path d="M284 34 V6" stroke="var(--f-sec)" strokeWidth="2" strokeLinecap="round" /><path className="pl-flag" style={{ transformOrigin: '284px 12px' }} d="M284 6 L299 11 L284 17Z" fill={pct >= 1 ? '#4caf7d' : 'var(--f-coral)'} />
      </svg>
    </Card>
  );
}

/** Rough effort per kind (METs), for the calorie estimate the Logs page also keeps. */
const KINDS: [string, number, boolean?][] = [['Gym', 5], ['Walk', 3.5, true], ['Run', 9, true], ['Cycle', 7], ['Yoga', 2.8], ['Swim', 7], ['Sport', 7], ['Other', 4]];
function Workouts({ ctx }: { ctx: Ctx }) {
  const { data, today, planner, onDataChange } = ctx, [kind, setKind] = useState(0), [mins, setMins] = useState(45);
  const days = weekDays(weekKeyOf(today)), goal = planner.goals.find(g => g.kind === 'gym')?.weeklyTarget ?? 3;
  const list = days.flatMap(d => [...(data.fitnessDays?.[d]?.activities ?? []).map(a => ({ d, id: a.id, name: a.name, minutes: a.minutes })), ...(data.fitbitWorkouts?.[d] ?? []).map(w => ({ d, id: w.id, name: w.name, minutes: w.minutes }))]);
  const active = new Set(list.map(x => x.d)).size;
  const [name, met, stepBased] = KINDS[kind], kg = useMemo(() => weightOn(data, today) ?? 70, [data, today]), kcal = Math.round((met * kg * mins) / 60);
  return (
    <Card label="Workouts" className="sm:col-span-2">
      <Title icon={Dumbbell} color="#e0905a" hint={`Goal: ${goal} days a week. Shows on your Logs page too.`}>Workouts</Title>
      <div className="mt-4 grid items-center gap-5 sm:grid-cols-[auto_1fr]">
        <RingBar pct={active / goal} size={116} stroke={11} color="#e0905a"><span className="block text-center"><b className="text-3xl"><Roll value={active} /></b><span className="f-muted block text-xs">{active === 1 ? 'day' : 'days'} this week</span></span></RingBar>
        <div><div className="flex flex-wrap gap-1.5" role="group" aria-label="Kind">{KINDS.map(([k], i) => <button key={k} type="button" className="f-chip" data-on={i === kind} aria-pressed={i === kind} onClick={() => setKind(i)}>{k}</button>)}</div>
          <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Minutes">{[15, 30, 45, 60, 90].map(m => <button key={m} type="button" className="f-chip" data-on={m === mins} aria-pressed={m === mins} onClick={() => setMins(m)}>{m} min</button>)}</div>
          <button type="button" className="f-pill f-pill-primary mt-3 w-full sm:w-auto" onClick={() => onDataChange(applyDraft(data, { date: today, meals: [], values: [], activities: [{ name, minutes: mins, kcal, stepBased: !!stepBased }] }, uuidv4))}>Log it, about {kcal} kcal</button></div>
      </div>
      {list.length > 0 && <ul className="mt-4 flex flex-wrap gap-2">{list.map(x => <motion.li key={x.id} initial={{ scale: .6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="rounded-full bg-[var(--f-tint)] px-3 py-1.5 text-sm font-medium"><b>{new Date(`${x.d}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short' })}</b> {x.name}, {x.minutes} min</motion.li>)}</ul>}
    </Card>
  );
}

/** Seven days as tubes: how full each day's water, sleep and steps were. */
function Week({ ctx }: { ctx: Ctx }) {
  const { data, today } = ctx, sleep = findTracker(data, 'sleep'), steps = findTracker(data, 'steps');
  const rows = [
    { name: 'Water', color: '#3b9ed8', of: (d: string) => waterOn(data, d) / waterTargetOn(data, d) }, { name: 'Sleep', color: 'var(--f-sleep)', of: (d: string) => (valueOn(sleep, d) ?? 0) / (sleep?.goal ?? 8) }, { name: 'Steps', color: '#4caf7d', of: (d: string) => (valueOn(steps, d) ?? 0) / (steps?.goal ?? 8000) },
  ];
  return (
    <Card label="This week">
      <Title icon={Waves} color="#3fb3a8" hint="A full tube is a goal met.">Last seven days</Title>
      <div className="mt-4 flex justify-between gap-1">{Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)).map((d, k) => (
        <div key={d} className="flex flex-col items-center gap-1.5" role="img" aria-label={`${new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long' })}: ${rows.map(r => `${r.name} ${Math.round(r.of(d) * 100)}%`).join(', ')}`}>
          <span className="flex gap-[3px]">{rows.map(r => <span key={r.name} title={`${r.name} ${Math.round(r.of(d) * 100)}%`} className="relative h-28 w-2.5 overflow-hidden rounded-full" style={{ background: `color-mix(in srgb, ${r.color} 16%, transparent)` }}><motion.span className="absolute inset-x-0 bottom-0 rounded-full" style={{ background: r.color }} initial={{ height: 0 }} whileInView={{ height: `${Math.min(1, r.of(d)) * 100}%` }} viewport={{ once: true }} transition={{ type: 'spring', stiffness: 80, damping: 15, delay: k * .05 }} /></span>)}</span>
          <span className={`text-xs ${d === today ? 'font-bold' : 'f-muted'}`}>{new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { weekday: 'narrow' })}</span></div>))}</div>
      <p className="f-muted mt-3 flex justify-center gap-4 text-xs">{rows.map(r => <span key={r.name} className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full" style={{ background: r.color }} />{r.name}</span>)}</p>
    </Card>
  );
}

export function HealthTab({ ctx, water }: { ctx: Ctx; water: React.ReactNode }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 xl:grid-cols-3">{water}<div className="grid gap-4"><Sleep ctx={ctx} /><Steps ctx={ctx} /></div><div className="grid gap-4 sm:max-xl:col-span-2 sm:max-xl:grid-cols-2"><Week ctx={ctx} /><CheckIn ctx={ctx} /></div></div>
      <Workouts ctx={ctx} />
      <h2 className="fit-display px-1 pt-3 text-2xl">Mind</h2>
      <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2"><div className="grid gap-4"><Reading ctx={ctx} /><OneLine ctx={ctx} /></div><div className="grid gap-4"><Focus ctx={ctx} /><DaysSince ctx={ctx} /></div></div>
    </div>
  );
}
