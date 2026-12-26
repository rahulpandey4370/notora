'use client';
import { Fragment, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { v4 as uuidv4 } from 'uuid';
import { CalendarDays, ChevronLeft, ChevronRight, Clock, Plus, Trash2, X } from 'lucide-react';
import type { AppData, PlannerEvent } from '@/lib/types';
import { addDays } from '@/lib/fitness';
import { CAL_END_HOUR, CAL_START_HOUR, clampEvent, dayCompletion, eventsOn, fmtTime, periodDays, weekDays, weekKeyOf } from '@/lib/planner';
import { doneOn, tasksOn } from '@/lib/task-status';

const HOUR_PX = 48;
const hours = Array.from({ length: CAL_END_HOUR - CAL_START_HOUR + 1 }, (_, i) => CAL_START_HOUR + i);
const fmtDay = (ymd: string) => new Date(`${ymd}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
const timeOptions = Array.from({ length: (CAL_END_HOUR - CAL_START_HOUR) * 2 + 1 }, (_, i) => CAL_START_HOUR * 60 + i * 30);

type Draft = PlannerEvent & { isNew: boolean };
const blank = (date: string, startMin: number): Draft => ({ id: uuidv4(), title: '', date, startMin, endMin: startMin + 60, allDay: false, kind: 'event', isNew: true });

export function PlannerCalendar({ data, events, onEvents }: {
  data: AppData;
  events: PlannerEvent[];
  onEvents: (next: PlannerEvent[]) => void;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [view, setView] = useState<'week' | 'month'>('week');
  const [monday, setMonday] = useState(weekKeyOf(today));
  const [month, setMonth] = useState(today.slice(0, 7));
  const [draft, setDraft] = useState<Draft | null>(null);
  const days = useMemo(() => weekDays(monday), [monday]);
  const monthDays = useMemo(() => periodDays('month', month), [month]);
  const selected = days[Math.floor(days.length / 2)] ?? today;
  const eventsFor = (day: string) => eventsOn({ ...data, planner: { goals: [], gifts: [], books: [], events } }, day);

  const save = () => {
    if (!draft || !draft.title.trim()) return;
    const ev = clampEvent({ ...draft, title: draft.title.trim() });
    onEvents(draft.isNew ? [...events, ev] : events.map(e => (e.id === ev.id ? ev : e)));
    setDraft(null);
  };
  const remove = (id: string) => { onEvents(events.filter(e => e.id !== id)); setDraft(null); };

  return (
    <section className="f-card p-4 sm:p-5" aria-label="Calendar">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><CalendarDays className="h-5 w-5" aria-hidden />Calendar</h2>
        <span className="f-muted text-sm">{view === 'week' ? `${fmtDay(days[0])} – ${fmtDay(days[6])}` : new Date(`${month}-01T12:00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</span>
        <div className="ml-auto flex items-center gap-1">
          <button type="button" className="f-pill px-2 py-1.5" aria-label="Previous" onClick={() => view === 'week' ? setMonday(addDays(monday, -7)) : setMonth(new Date(Date.parse(`${month}-01T00:00:00Z`) - 86400_000 * 15).toISOString().slice(0, 7))}><ChevronLeft className="h-4 w-4" aria-hidden /></button>
          <button type="button" className="f-pill px-3 py-1.5" onClick={() => { setMonday(weekKeyOf(today)); setMonth(today.slice(0, 7)); }}>Today</button>
          <button type="button" className="f-pill px-2 py-1.5" aria-label="Next" onClick={() => view === 'week' ? setMonday(addDays(monday, 7)) : setMonth(new Date(Date.parse(`${month}-01T00:00:00Z`) + 86400_000 * 45).toISOString().slice(0, 7))}><ChevronRight className="h-4 w-4" aria-hidden /></button>
          <div className="flex gap-1" role="group" aria-label="Calendar view">
            {(['week', 'month'] as const).map(v => <button key={v} type="button" className="f-pill px-3 py-1.5 capitalize" data-on={view === v} onClick={() => setView(v)}>{v}</button>)}
          </div>
          <button type="button" className="f-pill f-pill-primary px-3 py-1.5" onClick={() => setDraft(blank(selected, 9 * 60))}><Plus className="h-4 w-4" aria-hidden />Event</button>
        </div>
      </div>

      {view === 'week' ? (
        <div className="mt-4 overflow-x-auto pb-1">
          <div className="min-w-[660px]">
            <div className="grid" style={{ gridTemplateColumns: '52px repeat(7, 1fr)' }}>
              <span />
              {days.map(d => (
                <button key={d} type="button" onClick={() => setMonday(weekKeyOf(d))} className="rounded-lg py-1.5 text-center" aria-label={d}>
                  <span className="f-muted block text-[11px] font-semibold uppercase">{new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short' })}</span>
                  <span className={`mx-auto flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${d === today ? 'bg-[var(--f-deep)] text-white' : ''}`}>{d.slice(8)}</span>
                </button>
              ))}
              <span className="flex items-center px-1 text-[11px] font-semibold uppercase text-[var(--f-sec)]">All-day</span>
              {days.map(d => (
                <div key={`ad-${d}`} className="space-y-1 border-b border-[var(--f-line)] px-1 py-1.5">
                  {eventsFor(d).filter(e => e.allDay).map(e => (
                    <button key={e.id} type="button" onClick={() => setDraft({ ...e, isNew: false })} className={`block w-full truncate rounded px-1.5 py-1 text-left text-[11px] font-medium ${e.kind === 'block' ? 'bg-[var(--f-coral-soft)] text-[var(--f-coral)]' : 'bg-[var(--f-soft)] text-[var(--f-deep)]'}`}>▮ {e.title}</button>
                  ))}
                  {tasksOn(data.tasks, d).length > 0 && <span className="block truncate px-1.5 text-[11px] text-[var(--f-sec)]">✓ {tasksOn(data.tasks, d).filter(t => doneOn(t, d)).length}/{tasksOn(data.tasks, d).length} tasks</span>}
                </div>
              ))}
              {hours.map(h => (
                <Fragment key={h}>
                  <span key={`lbl-${h}`} className="relative text-right text-[11px] text-[var(--f-sec)]"><span className="absolute -top-2 right-1 tabular-nums">{h === CAL_END_HOUR ? '' : fmtTime(h * 60)}</span></span>
                  {days.map(d => (
                    <button key={`${d}-${h}`} type="button" onClick={() => setDraft(blank(d, h * 60))}
                      className="relative border-l border-t border-[var(--f-line)] text-left focus:bg-[var(--f-tint)]" style={{ height: HOUR_PX }} aria-label={`Add event on ${d} at ${fmtTime(h * 60)}`}>
                      {eventsFor(d).filter(e => !e.allDay && Math.floor(e.startMin / 60) === h).map(e => (
                        <span key={e.id} role="button" tabIndex={0} onClick={ev => { ev.stopPropagation(); setDraft({ ...e, isNew: false }); }}
                          className={`absolute left-1 right-1 overflow-hidden rounded-lg border-l-4 px-1.5 py-1 text-[11px] font-medium leading-tight ${e.kind === 'block' ? 'border-[var(--f-coral)] bg-[var(--f-coral-soft)] text-[var(--f-coral)]' : 'border-[var(--f-accent)] bg-[var(--f-tint)] text-[var(--f-deep)]'}`}
                          style={{ top: ((e.startMin % 60) / 60) * HOUR_PX + 2, height: Math.max(20, ((e.endMin - e.startMin) / 60) * HOUR_PX - 4) }}>
                          {e.title}<span className="block font-normal opacity-80">{fmtTime(e.startMin)}–{fmtTime(e.endMin)}</span>
                        </span>
                      ))}
                    </button>
                  ))}
                </Fragment>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-7 gap-1 text-center text-xs">
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <span key={i} className="f-muted font-semibold">{d}</span>)}
          {Array.from({ length: (new Date(Date.parse(`${month}-01T00:00:00Z`)).getUTCDay() + 6) % 7 }).map((_, i) => <span key={`b${i}`} />)}
          {monthDays.map(d => {
            const pct = dayCompletion(data, d);
            const evs = eventsFor(d);
            return (
              <button key={d} type="button" onClick={() => { setMonday(weekKeyOf(d)); setView('week'); }}
                className={`min-h-[64px] rounded-lg border border-[var(--f-line)] p-1 text-left align-top ${d === today ? 'ring-2 ring-[var(--f-accent)]' : ''}`}
                aria-label={`${d}, ${pct ?? 0}% tasks done, ${evs.length} events`}>
                <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${pct === 100 ? 'bg-green-500 text-white' : ''}`}>{d.slice(8)}</span>
                {evs.slice(0, 2).map(e => <span key={e.id} className="mt-0.5 block truncate rounded px-1 py-0.5 text-[10px] font-medium bg-[var(--f-tint)] text-[var(--f-deep)]">{e.allDay ? '▮ ' : fmtTime(e.startMin) + ' '}{e.title}</span>)}
                {evs.length > 2 && <span className="f-muted block px-1 text-[10px]">+{evs.length - 2} more</span>}
              </button>
            );
          })}
        </div>
      )}

      <AnimatePresence>
        {draft && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} transition={{ duration: .2 }}
            className="fixed inset-x-3 bottom-28 z-[60] mx-auto max-h-[calc(100dvh-8rem)] max-w-md overflow-y-auto rounded-3xl border border-[var(--f-line)] bg-[var(--f-card)] p-4 shadow-2xl sm:bottom-6" role="dialog" aria-label="Edit event">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">{draft.isNew ? 'New event' : 'Edit event'}</h3>
              <button type="button" className="f-pill px-2 py-1" aria-label="Close" onClick={() => setDraft(null)}><X className="h-4 w-4" aria-hidden /></button>
            </div>
            <div className="mt-3 space-y-2">
              <input className="f-input" placeholder="Title" value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })} autoFocus />
              <input className="f-input" type="date" value={draft.date} onChange={e => setDraft({ ...draft, date: e.target.value })} aria-label="Date" />
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.allDay} onChange={e => setDraft({ ...draft, allDay: e.target.checked })} /> All day</label>
              {!draft.allDay && (
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-xs font-semibold">Start<select className="f-input mt-1" value={draft.startMin} onChange={e => setDraft({ ...draft, startMin: Number(e.target.value) })}>{timeOptions.map(m => <option key={m} value={m}>{fmtTime(m)}</option>)}</select></label>
                  <label className="text-xs font-semibold">End<select className="f-input mt-1" value={draft.endMin} onChange={e => setDraft({ ...draft, endMin: Number(e.target.value) })}>{timeOptions.map(m => <option key={m} value={m}>{fmtTime(m)}</option>)}</select></label>
                </div>
              )}
              <div className="flex gap-2" role="group" aria-label="Event type">
                <button type="button" className="f-pill flex-1" data-on={draft.kind === 'event'} onClick={() => setDraft({ ...draft, kind: 'event' })}>Event</button>
                <button type="button" className="f-pill flex-1" data-on={draft.kind === 'block'} onClick={() => setDraft({ ...draft, kind: 'block' })}>🚫 Block time</button>
              </div>
              <textarea className="f-input" rows={2} placeholder="Notes (optional)" value={draft.notes ?? ''} onChange={e => setDraft({ ...draft, notes: e.target.value })} />
            </div>
            <div className="mt-4 flex gap-2">
              <button type="button" className="f-pill f-pill-primary flex-1 py-2" onClick={save} disabled={!draft.title.trim()}><Clock className="mr-1 inline h-4 w-4" aria-hidden />Save</button>
              {!draft.isNew && <button type="button" className="f-pill px-3 py-2" onClick={() => remove(draft.id)}><Trash2 className="h-4 w-4" aria-hidden /></button>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
