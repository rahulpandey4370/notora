'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { v4 as uuidv4 } from 'uuid';
import { Ban, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Plus, Repeat, Trash2, X } from 'lucide-react';
import type { PlannerEvent } from '@/lib/types';
import { addDays } from '@/lib/fitness';
import { DAY_MIN, clampEvent, dayCompletion, dowOf, eventsOn, fmtTime, layoutDay, moveEvent, periodDays, weekDays, weekKeyOf } from '@/lib/planner';
import { doneOn, tasksOn } from '@/lib/task-status';
import type { Ctx } from './ctx';
import { DayPicker } from './Supplements';
import { TypeToAdd } from './Tasks';
import { Card } from './bits';

const HOUR_PX = 52;
const HOLD_MS = 260; // touch: hold this long to pick an event up, so a swipe still scrolls
const EXAMPLES = ['run 7am for 45 min', 'date night sat 7:30pm', 'gym every mon wed fri 7am', 'mom’s birthday jan 20'];
const LENGTHS = [15, 30, 45, 60, 90, 120, 180, 240, 360, 480];
const lengthLabel = (m: number) => (m < 60 ? `${m} min` : `${m / 60} hour${m === 60 ? '' : 's'}`);
const fmt = (d: string, o: Intl.DateTimeFormatOptions) => new Date(`${d}T12:00:00`).toLocaleDateString(undefined, o);
const shiftMonth = (ym: string, n: number) => { const [y, m] = ym.split('-').map(Number); return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7); };

type View = 'day' | 'week' | 'month';
/** `from`: the day it was opened on (a repeating event is edited as a whole, but done and moved per day). */
type Draft = PlannerEvent & { isNew: boolean; from: string };
type Drag = { ev: PlannerEvent; x0: number; y0: number; dx: number; dy: number; grab: number; day: string; start: number };

export function PlannerCalendar({ ctx }: { ctx: Ctx }) {
  const { data, planner, today, now, save } = ctx;
  const events = useMemo(() => planner.events ?? [], [planner.events]);
  const [view, setView] = useState<View>(() => (typeof window !== 'undefined' && window.innerWidth < 700 ? 'day' : 'week'));
  const [day, setDay] = useState(today), [dir, setDir] = useState(1);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [extra, setExtra] = useState({ before: 0, after: 0 });
  const [fresh, setFresh] = useState<string | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const grid = useRef<HTMLDivElement>(null), press = useRef<{ timer?: ReturnType<typeof setTimeout>; ev: PlannerEvent; x: number; y: number; grab: number } | null>(null);
  const dragging = useRef(false), justDragged = useRef(false);
  const opener = useRef<HTMLElement | null>(null);

  const month = day.slice(0, 7), days = useMemo(() => (view === 'day' ? [day] : weekDays(weekKeyOf(day))), [view, day]);
  const byDay = useMemo(() => new Map(days.map(d => [d, eventsOn(events, d)])), [days, events]);
  const timed = [...byDay.values()].flat().filter(e => !e.allDay);
  // 7:00 to 22:00, wider when something sits outside it or you ask for more.
  const h0 = Math.max(0, Math.min(7, ...timed.map(e => Math.floor(e.startMin / 60))) - extra.before);
  const h1 = Math.min(24, Math.max(22, ...timed.map(e => Math.ceil(e.endMin / 60))) + extra.after);
  const hours = Array.from({ length: h1 - h0 }, (_, i) => h0 + i);
  const top = (min: number) => ((min - h0 * 60) / 60) * HOUR_PX;
  const nowMin = now.getHours() * 60 + now.getMinutes();

  const go = (n: number) => { setDir(n); setDay(view === 'month' ? `${shiftMonth(month, n)}-01` : addDays(day, n * (view === 'day' ? 1 : 7))); };
  const jump = (d: string) => { setDir(d >= day ? 1 : -1); setDay(d); };
  const set = (next: PlannerEvent[]) => save({ events: next });
  const open = (d: Draft) => { opener.current = document.activeElement as HTMLElement; setDraft(d); };
  const close = () => { setDraft(null); opener.current?.focus?.(); };
  const blank = (d: string, startMin: number): Draft => ({ id: uuidv4(), title: '', date: d, from: d, startMin, endMin: Math.min(DAY_MIN, startMin + 60), kind: 'event', isNew: true });
  useEffect(() => { if (!fresh) return; const t = setTimeout(() => setFresh(null), 1800); return () => clearTimeout(t); }, [fresh]);

  // --- drag to move -----------------------------------------------------------------------------
  const land = (p: { ev: PlannerEvent; x: number; y: number; grab: number }, x: number, y: number): Drag => {
    const box = grid.current!.getBoundingClientRect();
    const col = Math.max(0, Math.min(days.length - 1, Math.floor(((x - box.left) / box.width) * days.length)));
    const len = p.ev.endMin - p.ev.startMin, raw = ((y - box.top) / HOUR_PX) * 60 + h0 * 60 - p.grab;
    return { ev: p.ev, x0: p.x, y0: p.y, grab: p.grab, dx: x - p.x, dy: y - p.y, day: days[col], start: Math.max(0, Math.min(DAY_MIN - len, Math.round(raw / 15) * 15)) };
  };
  const down = (e: React.PointerEvent<HTMLElement>, ev: PlannerEvent) => {
    if (e.button !== 0) return;
    const box = grid.current!.getBoundingClientRect();
    const p = { ev, x: e.clientX, y: e.clientY, grab: ((e.clientY - box.top) / HOUR_PX) * 60 + h0 * 60 - ev.startMin };
    press.current = p; justDragged.current = false;
    const el = e.currentTarget, id = e.pointerId;
    if (e.pointerType === 'mouse') el.setPointerCapture(id); // now, or a quick flick leaves the event before its first move
    else press.current.timer = setTimeout(() => { if (press.current !== p) return; dragging.current = true; try { el.setPointerCapture(id); } catch { /* finger already up */ } setDrag(land(p, p.x, p.y)); }, HOLD_MS);
  };
  const move = (e: React.PointerEvent<HTMLElement>) => {
    const p = press.current; if (!p) return;
    const far = Math.hypot(e.clientX - p.x, e.clientY - p.y) > 5;
    if (!dragging.current) {
      if (!far) return;
      if (e.pointerType !== 'mouse') { cancel(); return; }
      dragging.current = true;
    }
    setDrag(land(p, e.clientX, e.clientY));
  };
  const cancel = () => { clearTimeout(press.current?.timer); press.current = null; dragging.current = false; setDrag(null); };
  const up = (e: React.PointerEvent) => {
    const p = press.current;
    if (p && dragging.current) {
      const d = land(p, e.clientX, e.clientY); justDragged.current = true;
      if (d.day !== p.ev.date || d.start !== p.ev.startMin) { const id = uuidv4(); set(moveEvent(events, p.ev.id, p.ev.date, d.day, d.start, () => id)); setFresh(p.ev.repeat?.length ? id : p.ev.id); }
    }
    cancel();
  };
  // Once an event is picked up by touch, the page must not scroll under it.
  useEffect(() => {
    const el = grid.current; if (!el) return;
    const stop = (e: TouchEvent) => { if (dragging.current) e.preventDefault(); };
    el.addEventListener('touchmove', stop, { passive: false });
    return () => el.removeEventListener('touchmove', stop);
  }, [view, day]);

  const saveDraft = () => {
    if (!draft?.title.trim()) return;
    const { isNew, from: _f, ...rest } = draft;
    const ev = clampEvent({ ...rest, title: draft.title.trim() });
    if (!ev.repeat?.length) { delete ev.repeat; delete ev.skipOn; }
    set(isNew ? [...events, ev] : events.map(e => (e.id === ev.id ? ev : e)));
    setFresh(ev.id); if (!ev.repeat) jump(ev.date); close();
  };
  const edit = (ev: PlannerEvent) => { const real = events.find(e => e.id === ev.id)!; open({ ...real, isNew: false, from: ev.date }); };
  const isDone = (e: PlannerEvent) => !!e.doneOn?.includes(e.date);

  const block = (e: PlannerEvent) => (e.kind === 'block'
    ? 'border-[var(--f-coral)] bg-[var(--f-coral-soft)] text-[color-mix(in_srgb,var(--f-coral)_60%,var(--f-ink))]' : 'border-[var(--f-accent)] bg-[var(--f-soft)] text-[var(--f-deep)]');

  return (
    <Card label="Calendar" className="!rounded-[28px]">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="fit-display mr-auto text-[1.7rem]">{view === 'month' ? fmt(`${month}-01`, { month: 'long', year: 'numeric' }) : view === 'day' ? fmt(day, { weekday: 'long', day: 'numeric', month: 'short' }) : `${fmt(days[0], { day: 'numeric', month: 'short' })} to ${fmt(days[6], { day: 'numeric', month: 'short' })}`}</h2>
        <div className="flex rounded-full bg-[var(--f-tint)] p-1" role="group" aria-label="Calendar view">
          {(['day', 'week', 'month'] as const).map(v => <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className="relative min-h-10 rounded-full px-3.5 text-sm font-semibold capitalize">{view === v && <motion.span layoutId="cal-view" className="absolute inset-0 rounded-full bg-[var(--f-card)] shadow-sm" transition={{ type: 'spring', stiffness: 350, damping: 30 }} />}<span className="relative">{v}</span></button>)}
        </div>
        <div className="flex items-center gap-1">
          <button type="button" className="f-icon-btn pl-mini" aria-label="Previous" onClick={() => go(-1)}><ChevronLeft className="h-4 w-4" aria-hidden /></button>
          <button type="button" className="f-pill px-3 text-sm" onClick={() => jump(today)}>Today</button>
          <button type="button" className="f-icon-btn pl-mini" aria-label="Next" onClick={() => go(1)}><ChevronRight className="h-4 w-4" aria-hidden /></button>
        </div>
        <button type="button" className="f-pill f-pill-primary px-4 text-sm" onClick={() => open(blank(view === 'week' && !days.includes(day) ? days[0] : day, 9 * 60))}><Plus className="h-4 w-4" aria-hidden />Event</button>
      </div>
      <div className="mt-3"><TypeToAdd ctx={ctx} examples={EXAMPLES} onAdded={p => { jump(p.date); if (view === 'month') setView(window.innerWidth < 700 ? 'day' : 'week'); }} /></div>

      <div className="overflow-hidden">
        <AnimatePresence mode="wait" initial={false} custom={dir}>
          <motion.div key={view === 'month' ? month : `${view}-${days[0]}`} custom={dir}
            initial={{ opacity: 0, x: 50 * dir, scale: .97 }} animate={{ opacity: 1, x: 0, scale: 1 }} exit={{ opacity: 0, x: -50 * dir, scale: view === 'month' ? 1.12 : .97 }} transition={{ duration: .24, ease: [.23, 1, .32, 1] }}>
            {view === 'month' ? (
              <div className="grid grid-cols-7 gap-1 pt-2 sm:gap-1.5">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => <span key={d} className="f-muted pb-1 text-center text-xs font-semibold">{d}</span>)}
                {Array.from({ length: dowOf(`${month}-01`) }, (_, i) => <span key={`b${i}`} />)}
                {periodDays('month', month).map((d, i) => {
                  const evs = eventsOn(events, d), pct = dayCompletion(data, d), isToday = d === today;
                  return (
                    <motion.button key={d} type="button" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * .009 }} whileHover={{ y: -3 }} onClick={() => { jump(d); setView('day'); }}
                      aria-label={`${fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })}, ${evs.length} events${pct == null ? '' : `, ${pct}% of tasks done`}`}
                      className={`relative flex min-h-[60px] flex-col overflow-hidden rounded-xl border p-1.5 text-left sm:min-h-[92px] ${isToday ? 'border-[var(--f-accent)] bg-[var(--f-tint)]' : 'border-[var(--f-line)]'}`}>
                      {pct != null && <span className="absolute inset-x-0 bottom-0 bg-[var(--f-accent)] opacity-15" style={{ height: `${pct}%` }} aria-hidden />}
                      <span className={`relative text-sm font-bold ${isToday ? 'text-[var(--f-deep)]' : ''}`}>{Number(d.slice(8))}</span>
                      <span className="relative mt-1 hidden w-full space-y-0.5 sm:block">{evs.slice(0, 2).map(e => <span key={e.id} className={`block truncate rounded border-l-2 px-1 text-[11px] font-medium ${block(e)}`}>{e.title}</span>)}{evs.length > 2 && <span className="f-muted block text-[11px]">{evs.length - 2} more</span>}</span>
                      <span className="relative mt-auto flex gap-0.5 sm:hidden">{evs.slice(0, 4).map(e => <i key={e.id} className="h-1.5 w-1.5 rounded-full" style={{ background: e.kind === 'block' ? 'var(--f-coral)' : 'var(--f-accent)' }} />)}</span>
                    </motion.button>
                  );
                })}
              </div>
            ) : (
              <div className={view === 'week' ? 'overflow-x-auto' : ''}><div className={view === 'week' ? 'min-w-[680px]' : ''}>
                {view === 'day' && <div className="mb-2 grid grid-cols-7 gap-1">{weekDays(weekKeyOf(day)).map(d => <button key={d} type="button" aria-pressed={d === day} aria-label={fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })} onClick={() => jump(d)} className="relative flex min-h-14 flex-col items-center justify-center rounded-2xl">{d === day && <motion.span layoutId="cal-day" className="absolute inset-0 rounded-2xl bg-[var(--f-deep)]" />}<span className={`relative text-[11px] ${d === day ? 'text-white dark:text-[#04201f]' : 'f-muted'}`}>{fmt(d, { weekday: 'narrow' })}</span><span className={`relative font-bold ${d === day ? 'text-white dark:text-[#04201f]' : d === today ? 'text-[var(--f-coral)]' : ''}`}>{Number(d.slice(8))}</span></button>)}</div>}
                <div className="grid" style={{ gridTemplateColumns: `46px repeat(${days.length}, minmax(0, 1fr))` }}>
                  <span />
                  {days.map(d => { const ts = tasksOn(data.tasks, d); return (
                    <div key={d} className="min-w-0 px-0.5 pb-2 text-center">
                      {view === 'week' && <button type="button" className="mx-auto flex min-h-14 w-full flex-col items-center justify-center rounded-2xl hover:bg-[var(--f-tint)]" onClick={() => { jump(d); setView('day'); }} aria-label={`Open ${fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })}`}><span className="f-muted text-xs">{fmt(d, { weekday: 'short' })}</span><span className={`fit-display text-2xl ${d === today ? 'font-semibold text-[var(--f-coral)]' : ''}`}>{Number(d.slice(8))}</span></button>}
                      {byDay.get(d)!.filter(e => e.allDay).map(e => <button key={e.id} type="button" onClick={() => edit(e)} className={`mb-1 block min-h-7 w-full truncate rounded-lg border-l-4 px-1.5 text-left text-xs font-semibold ${block(e)} ${isDone(e) ? 'line-through opacity-60' : ''}`}>{e.title}</button>)}
                      {ts.length > 0 && <span className="f-muted flex items-center justify-center gap-1 text-[11px]"><Check className="h-3 w-3" aria-hidden />{ts.filter(t => doneOn(t, d)).length}/{ts.length} tasks</span>}
                    </div>); })}
                </div>
                <div className="flex">
                  <div className="relative w-[46px] shrink-0" style={{ height: hours.length * HOUR_PX }} aria-hidden>{hours.map(h => <span key={h} className="f-muted absolute right-2 -translate-y-1/2 text-[11px] tabular-nums" style={{ top: (h - h0) * HOUR_PX }}>{h === h0 ? '' : fmtTime(h * 60)}</span>)}</div>
                  <div ref={grid} className="relative grid min-w-0 flex-1" style={{ height: hours.length * HOUR_PX, gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
                    {days.map(d => {
                      const list = byDay.get(d)!.filter(e => !e.allDay), cols = layoutDay(list), isToday = d === today;
                      return (
                        <div key={d} className={`relative border-l border-[var(--f-line)] ${isToday && view === 'week' ? 'bg-[color-mix(in_srgb,var(--f-accent)_10%,transparent)]' : ''}`}
                          style={{ backgroundImage: 'linear-gradient(var(--f-line) 1px, transparent 1px)', backgroundSize: `100% ${HOUR_PX}px` }}
                          onClick={e => { if (e.target !== e.currentTarget) return; const y = e.clientY - e.currentTarget.getBoundingClientRect().top; open(blank(d, Math.min(DAY_MIN - 60, h0 * 60 + Math.floor((y / HOUR_PX) * 2) * 30))); }}>
                          {list.map(e => {
                            const l = cols.get(e.id)!, h = Math.max(24, ((e.endMin - e.startMin) / 60) * HOUR_PX - 3), held = drag?.ev.id === e.id && drag.ev.date === e.date;
                            const gone = d < today || (isToday && e.endMin <= nowMin);
                            return (
                              <motion.button key={e.id} type="button" initial={fresh === e.id ? { scale: .5, opacity: 0, y: -40 } : false} animate={{ scale: 1, opacity: held ? .3 : isDone(e) ? .55 : gone ? .72 : 1, y: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 17 }}
                                onPointerDown={ev => down(ev, e)} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} onContextMenu={ev => { if (dragging.current) ev.preventDefault(); }}
                                onClick={ev => { ev.stopPropagation(); if (justDragged.current) { justDragged.current = false; return; } edit(e); }}
                                aria-label={`${e.title}, ${fmt(d, { weekday: 'long' })} ${fmtTime(e.startMin)} to ${fmtTime(e.endMin)}${isDone(e) ? ', done' : ''}. Edit`}
                                className={`absolute select-none overflow-hidden rounded-xl border-l-4 px-1.5 py-1 text-left text-xs font-semibold leading-tight ${block(e)} ${fresh === e.id ? 'pl-lift !cursor-pointer' : 'cursor-grab'}`}
                                style={{ top: top(e.startMin) + 1, height: h, left: `calc(${(l.col / l.cols) * 100}% + 2px)`, width: `calc(${100 / l.cols}% - 4px)`, WebkitTouchCallout: 'none' }}>
                                <span className={`block truncate ${isDone(e) ? 'line-through' : ''}`}>{e.title}</span>
                                {h > 34 && <span className="flex items-center gap-1 font-normal opacity-80">{fmtTime(e.startMin)}{e.repeat?.length ? <Repeat className="h-2.5 w-2.5" aria-hidden /> : null}</span>}
                              </motion.button>
                            );
                          })}
                          {isToday && nowMin >= h0 * 60 && nowMin <= h1 * 60 && <span className="pl-now pointer-events-none absolute inset-x-0 z-10 h-0.5 bg-[var(--f-coral)]" style={{ top: top(nowMin) }} aria-hidden />}
                        </div>
                      );
                    })}
                    {drag && (() => {
                      const h = ((drag.ev.endMin - drag.ev.startMin) / 60) * HOUR_PX - 3, w = 100 / days.length, i = days.indexOf(drag.day), i0 = days.indexOf(drag.ev.date);
                      return <>
                        <motion.span className="pointer-events-none absolute z-20 rounded-xl border-2 border-dashed border-[var(--f-accent)] bg-[color-mix(in_srgb,var(--f-accent)_14%,transparent)]" initial={false} animate={{ left: `${i * w}%`, top: top(drag.start) + 1 }} transition={{ type: 'spring', stiffness: 500, damping: 36 }} style={{ width: `${w}%`, height: h }} />
                        <span className={`pl-lift pointer-events-none absolute z-30 rounded-xl border-l-4 px-2 py-1 text-xs font-semibold ${block(drag.ev)}`} style={{ left: `calc(${i0 * w}% + 2px)`, top: top(drag.ev.startMin) + 1, width: `calc(${w}% - 4px)`, height: h, transform: `translate(${drag.dx}px, ${drag.dy}px) rotate(1.5deg) scale(1.03)` }}>{drag.ev.title}<span className="block font-normal">{fmtTime(drag.start)}</span></span>
                      </>;
                    })()}
                  </div>
                </div>
              </div>
                <div className="f-muted mt-2 flex flex-wrap items-center justify-between gap-2 text-xs"><span>Tap an empty spot to add. Drag an event to move it (hold first on a phone).</span>
                  <span className="flex gap-1">{h0 > 0 && <button type="button" className="f-chip" onClick={() => setExtra(x => ({ ...x, before: x.before + 3 }))}><ChevronUp className="h-3.5 w-3.5" aria-hidden />Earlier</button>}{h1 < 24 && <button type="button" className="f-chip" onClick={() => setExtra(x => ({ ...x, after: x.after + 2 }))}><ChevronDown className="h-3.5 w-3.5" aria-hidden />Later</button>}</span></div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {draft && <>
          <motion.div key="shade" className="fixed inset-0 z-[59] bg-black/30" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close} aria-hidden />
          <motion.form key="sheet" onSubmit={e => { e.preventDefault(); saveDraft(); }} onKeyDown={e => e.key === 'Escape' && close()} role="dialog" aria-modal="true" aria-label={draft.isNew ? 'New event' : 'Edit event'}
            initial={{ opacity: 0, y: 40, scale: .95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 40, scale: .95 }} transition={{ type: 'spring', stiffness: 260, damping: 24 }}
            className="fixed inset-x-3 bottom-24 z-[60] mx-auto max-h-[calc(100dvh-7rem)] max-w-md space-y-3 overflow-y-auto rounded-3xl border border-[var(--f-line)] bg-[var(--f-card)] p-4 shadow-2xl">
            <div className="flex items-center gap-2"><input className="f-input font-semibold" placeholder="What is it?" aria-label="Title" value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })} autoFocus /><button type="button" className="f-icon-btn pl-mini shrink-0" aria-label="Close" onClick={close}><X className="h-4 w-4" aria-hidden /></button></div>
            <div className="grid grid-cols-2 gap-2">
              <label className="f-muted text-xs font-semibold">{draft.repeat?.length ? 'Starts on' : 'Day'}<input className="f-input mt-1" type="date" required value={draft.date} onChange={e => e.target.value && setDraft({ ...draft, date: e.target.value })} /></label>
              <label className="flex items-end gap-2 pb-3 text-sm font-semibold"><input type="checkbox" className="h-5 w-5 accent-[var(--f-accent)]" checked={!!draft.allDay} onChange={e => setDraft({ ...draft, allDay: e.target.checked })} />All day</label>
              {!draft.allDay && <>
                <label className="f-muted text-xs font-semibold">Starts<input className="f-input mt-1" type="time" step={300} required value={fmtTime(draft.startMin)} onChange={e => { const [h, m] = e.target.value.split(':').map(Number); if (!Number.isNaN(h) && !Number.isNaN(m)) { const startMin = h * 60 + m; setDraft({ ...draft, startMin, endMin: startMin + draft.endMin - draft.startMin }); } }} /></label>
                <label className="f-muted text-xs font-semibold">Length<select className="f-input mt-1" value={draft.endMin - draft.startMin} onChange={e => setDraft({ ...draft, endMin: draft.startMin + Number(e.target.value) })}>{[...new Set([...LENGTHS, draft.endMin - draft.startMin])].sort((a, b) => a - b).map(m => <option key={m} value={m}>{lengthLabel(m)}</option>)}</select></label></>}
            </div>
            <div><p className="f-muted mb-1 text-xs font-semibold">Repeats every</p><DayPicker value={draft.repeat ?? []} onChange={d => setDraft({ ...draft, repeat: d.length ? [...d].sort() : undefined })} /></div>
            <div className="flex gap-2" role="group" aria-label="Type">{([['event', 'Event'], ['block', 'Block time']] as const).map(([k, l]) => <button key={k} type="button" className="f-pill flex-1 text-sm" data-on={draft.kind === k} aria-pressed={draft.kind === k} onClick={() => setDraft({ ...draft, kind: k })}>{k === 'block' && <Ban className="h-4 w-4" aria-hidden />}{l}</button>)}</div>
            <textarea className="f-input" rows={2} placeholder="Notes (optional)" aria-label="Notes" value={draft.notes ?? ''} onChange={e => setDraft({ ...draft, notes: e.target.value })} />
            <button className="f-pill f-pill-primary w-full" disabled={!draft.title.trim()}>Save</button>
            {!draft.isNew && <div className="flex flex-wrap gap-2">
              <button type="button" className="f-pill flex-1 px-3 text-sm" onClick={() => { const on = draft.doneOn?.includes(draft.from); set(events.map(e => (e.id === draft.id ? { ...e, doneOn: on ? e.doneOn!.filter(x => x !== draft.from) : [...(e.doneOn ?? []), draft.from] } : e))); close(); }}><Check className="h-4 w-4" aria-hidden />{draft.doneOn?.includes(draft.from) ? 'Not done' : 'Done'}</button>
              {!!events.find(e => e.id === draft.id)?.repeat?.length && <button type="button" className="f-pill flex-1 px-3 text-sm" onClick={() => { set(events.map(e => (e.id === draft.id ? { ...e, skipOn: [...(e.skipOn ?? []), draft.from] } : e))); close(); }}>Skip this day</button>}
              <button type="button" className="f-pill flex-1 px-3 text-sm text-[var(--f-coral)]" onClick={() => { set(events.filter(e => e.id !== draft.id)); close(); }}><Trash2 className="h-4 w-4" aria-hidden />Delete{events.find(e => e.id === draft.id)?.repeat?.length ? ' all' : ''}</button>
            </div>}
          </motion.form></>}
      </AnimatePresence>
    </Card>
  );
}
