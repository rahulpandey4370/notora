'use client';
import { useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import { Check, Pencil, Pill as PillIcon, Plus, Trash2 } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import type { PlannerSupplement, SupplementSlot } from '@/lib/types';
import { addDays } from '@/lib/fitness';
import { COLORS, SLOTS, dueSupplements, habitsOf, requiredSupplements, setOptional, takenOn, toggleDose, tone } from '@/lib/planner-habits';
import type { Ctx } from './ctx';
import { Card, Confetti, SavedText, Title } from './bits';

export const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
export const WEEKDAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** Each kind has its own shape: a scoop for powders, a round tablet, a clear softgel, or a capsule. */
function Pill({ name, color, id }: { name: string; color: string; id: string }) {
  const kind = /creatine|whey|protein|powder|collagen|electrolyte/i.test(name) ? 'scoop' : /omega|fish|d3|vitamin d|vitamin e/i.test(name) ? 'gel' : /magn|zinc|iron|calcium|tablet|multi/i.test(name) ? 'tablet' : 'capsule';
  return (
    <motion.svg layoutId={`cap-${id}`} viewBox="0 0 44 28" className="h-7 w-11 shrink-0 drop-shadow" aria-hidden transition={{ type: 'spring', stiffness: 150, damping: 15 }}>
      {kind === 'scoop' ? <><path d="M23 14 H41" stroke={color} strokeWidth="4.5" strokeLinecap="round" /><path d="M5 11 Q14 -1 23 11Z" fill="#fffaf0" stroke="#e3d9c6" /><path d="M3 11 H25 L23 22 Q22.500 25 19.500 25 H8.500 Q5.500 25 5 22Z" fill={color} /><path d="M7 14 L8 21" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".6" /></>
        : kind === 'tablet' ? <><circle cx="22" cy="14" r="11.500" fill="#fdfaf3" stroke={color} strokeWidth="2.200" /><path d="M14 14 H30" stroke={color} strokeWidth="2.200" strokeLinecap="round" /><path d="M15 8.500 Q18 5.500 22 5.500" fill="none" stroke={color} strokeWidth="1.600" strokeLinecap="round" opacity=".5" /></>
          : kind === 'gel' ? <><ellipse cx="22" cy="14" rx="18" ry="9.500" fill={color} /><ellipse cx="22" cy="14" rx="18" ry="9.500" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="1.500" /><ellipse cx="16" cy="10" rx="8" ry="2.600" fill="#fff" opacity=".7" /></>
            : <><rect x="1" y="5" width="42" height="18" rx="9" fill="#fdf8ee" stroke={color} strokeWidth="1.400" /><path d="M22 5 H34 A9 9 0 0 1 34 23 H22Z" fill={color} /><rect x="7" y="8" width="26" height="3.400" rx="1.700" fill="#fff" opacity=".6" /></>}
    </motion.svg>
  );
}

/** Your supplements for today: tap one and its capsule drops into that part of the day's tray. A full tray shuts. */
export function Supplements({ ctx }: { ctx: Ctx }) {
  const { planner, today, save, onDataChange, data } = ctx;
  const [editing, setEditing] = useState(false);
  const [cheer, setCheer] = useState(0);
  const mine = (planner.supplements ?? []).filter(s => !s.removedOn);
  const due = dueSupplements(planner, today);
  const required = requiredSupplements(planner, today);
  const taken = required.filter(s => takenOn(planner, today, s.id));
  const extra = due.filter(s => s.optional && takenOn(planner, today, s.id)).length;
  const full = required.length > 0 && taken.length === required.length;
  const low = mine.filter(s => s.stock != null && s.stock <= 5);

  const toggle = (s: PlannerSupplement) => {
    if (!s.optional && !takenOn(planner, today, s.id) && taken.length + 1 === required.length) setCheer(c => c + 1);
    onDataChange({ ...data, planner: toggleDose(planner, s.id, today) });
  };
  const add = (s: Omit<PlannerSupplement, 'id' | 'since' | 'color'>) => {
    const habits = habitsOf(data);
    save({
      supplements: [...(planner.supplements ?? []), { ...s, id: uuidv4(), since: today, color: COLORS[(planner.supplements ?? []).length % COLORS.length] }],
      // The first supplement brings its habit along, so finishing the tray counts by itself.
      ...(habits.some(h => h.source === 'supplements') ? {} : { habits: [...habits, { id: uuidv4(), name: 'Supplements', color: COLORS[4], source: 'supplements' as const, since: today }] }),
    });
  };

  return (
    <Card label="Supplements" className="relative">
      <Title icon={PillIcon} color="#e07a98" hint={due.length ? `${taken.length} of ${required.length} taken today${extra ? `, +${extra} bonus` : ''}` : mine.length ? 'Nothing due today' : 'Add what you take and when.'}
        right={<button type="button" className="f-pill pl-mini px-3 text-sm" aria-expanded={editing} onClick={() => setEditing(e => !e)}>{editing ? 'Done' : <><Pencil className="h-3.5 w-3.5" aria-hidden />Edit</>}</button>}>Supplements</Title>

      <LayoutGroup id="supplements">
        {due.length > 0 && (
          <div className="pl-tray relative mt-4 grid grid-cols-4 gap-1.5 rounded-2xl border border-[var(--f-line)] bg-[var(--f-tint)] p-1.5" role="img" aria-label={`Today's tray: ${taken.length} of ${required.length} required doses in`}>
            {SLOTS.map(slot => (
              <div key={slot.id} className="flex min-h-[86px] flex-col items-center justify-end gap-1 rounded-xl bg-[var(--f-card)] px-1 pb-1.5 shadow-[inset_0_2px_6px_rgb(0_0_0/.07)]">
                {due.filter(s => s.slot === slot.id && takenOn(planner, today, s.id)).map(s => <Pill key={s.id} id={s.id} name={s.name} color={tone(s.color)} />)}
                <span className="f-muted text-[11px] font-semibold">{slot.label}</span>
              </div>
            ))}
            <AnimatePresence>
              {full && <motion.div className="pl-lid pointer-events-none absolute inset-0 rounded-2xl border border-white/60 backdrop-blur-[1px]" initial={{ rotateX: -110, opacity: 0 }} animate={{ rotateX: 0, opacity: 1 }} exit={{ rotateX: -110, opacity: 0 }} style={{ transformPerspective: 500 }} transition={{ type: 'spring', stiffness: 120, damping: 13, delay: .45 }} />}
            </AnimatePresence>
            {cheer > 0 && full && <Confetti key={cheer} />}
          </div>
        )}
        <ul className="mt-3 space-y-1">
          {SLOTS.flatMap(slot => due.filter(s => s.slot === slot.id)).map(s => {
            const on = takenOn(planner, today, s.id);
            return (
              <li key={s.id}>
                <button type="button" aria-pressed={on} onClick={() => toggle(s)} className="flex min-h-12 w-full items-center gap-3 rounded-2xl px-2 text-left transition-colors hover:bg-[var(--f-tint)]">
                  <span className="flex h-7 w-11 items-center justify-center">
                    {on ? <motion.span initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }} className="flex h-7 w-7 items-center justify-center rounded-full text-white" style={{ background: tone(s.color) }}><Check className="h-4 w-4" strokeWidth={3} aria-hidden /></motion.span> : <Pill id={s.id} name={s.name} color={tone(s.color)} />}
                  </span>
                  <span className={`min-w-0 flex-1 truncate font-semibold ${on ? 'f-muted line-through' : ''}`}>{s.name}{s.dose && <span className="f-muted ml-2 text-sm font-normal">{s.dose}</span>}{s.optional && <span className="f-muted ml-2 text-xs font-normal">optional</span>}</span>
                  <span className="f-muted text-xs">{SLOTS.find(x => x.id === s.slot)!.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </LayoutGroup>

      {low.length > 0 && <p className="mt-2 rounded-xl bg-[var(--f-coral-soft)] px-3 py-2 text-sm font-medium text-[var(--f-coral)]">Running low: {low.map(s => `${s.name} (${s.stock} left)`).join(', ')}</p>}
      {mine.length > 0 && (
        <div className="mt-3 flex justify-between gap-1" role="img" aria-label="Last seven days of supplements">
          {Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)).map(d => {
            const list = requiredSupplements(planner, d), n = list.filter(s => takenOn(planner, d, s.id)).length, pct = list.length ? n / list.length : 0;
            return <span key={d} className="flex flex-1 flex-col items-center gap-1"><span className="relative h-9 w-4 overflow-hidden rounded-full bg-[var(--f-tint)] ring-1 ring-[var(--f-line)]"><motion.span className="absolute inset-x-0 bottom-0 rounded-full bg-[var(--f-accent)]" initial={{ height: 0 }} animate={{ height: `${pct * 100}%` }} transition={{ type: 'spring', stiffness: 90, damping: 14 }} /></span><span className="f-muted text-[11px]">{new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { weekday: 'narrow' })}</span></span>;
          })}
        </div>
      )}

      {(editing || !mine.length) && (
        <div className="mt-4 border-t border-[var(--f-line)] pt-3">
          {mine.map(s => (
            <div key={s.id} className="flex flex-wrap items-center gap-2 border-b border-[var(--f-line)] py-2 text-sm last:border-0">
              <span className="h-3 w-3 rounded-full" style={{ background: tone(s.color) }} aria-hidden /><b className="min-w-0 flex-1 basis-[60%] truncate font-semibold">{s.name}</b>
              <SavedText className="f-input !w-24 flex-1 !py-1 text-sm" value={s.dose ?? ''} placeholder="Dose" aria-label={`${s.name}: dose`} onSave={v => save({ supplements: planner.supplements!.map(x => (x.id === s.id ? { ...x, dose: v.trim() || undefined } : x)) })} />
              <select className="f-input !w-auto !py-1 text-sm" aria-label={`${s.name}: time of day`} value={s.slot} onChange={e => save({ supplements: planner.supplements!.map(x => (x.id === s.id ? { ...x, slot: e.target.value as SupplementSlot } : x)) })}>{SLOTS.map(x => <option key={x.id} value={x.id}>{x.label}</option>)}</select>
              <label className="f-muted flex items-center gap-1 text-xs">Left<input className="f-input !w-20 !py-1 text-sm" inputMode="numeric" defaultValue={s.stock ?? ''} placeholder="—" aria-label={`${s.name}: doses left`}
                onBlur={e => { const n = e.target.value.trim() === '' ? undefined : Math.max(0, Math.round(Number(e.target.value))); if (!Number.isNaN(n) && n !== s.stock) save({ supplements: planner.supplements!.map(x => (x.id === s.id ? { ...x, stock: n } : x)) }); }} /></label>
              <label className="f-muted flex items-center gap-1 text-xs"><input type="checkbox" checked={!!s.optional} onChange={e => save({ supplements: planner.supplements!.map(x => (x.id === s.id ? setOptional(x, e.target.checked, today) : x)) })} />Optional</label>
              <button type="button" className="f-icon-btn pl-mini" aria-label={`Remove ${s.name}`} onClick={() => save({ supplements: planner.supplements!.map(x => (x.id === s.id ? { ...x, removedOn: today } : x)) })}><Trash2 className="h-4 w-4" aria-hidden /></button>
            </div>
          ))}
          <AddForm onAdd={add} />
        </div>
      )}
    </Card>
  );
}

function AddForm({ onAdd }: { onAdd: (s: Omit<PlannerSupplement, 'id' | 'since' | 'color'>) => void }) {
  const [name, setName] = useState(''), [dose, setDose] = useState(''), [stock, setStock] = useState('');
  const [slot, setSlot] = useState<SupplementSlot>('morning');
  const [days, setDays] = useState<number[]>([]), [optional, setOptionalNew] = useState(false);
  return (
    <form className="mt-2 grid grid-cols-2 gap-2" onSubmit={e => {
      e.preventDefault(); if (!name.trim()) return;
      const left = stock.trim() === '' ? NaN : Math.max(0, Math.round(Number(stock)));
      onAdd({ name: name.trim(), dose: dose.trim() || undefined, slot, ...(optional ? { optional } : {}), ...(days.length && days.length < 7 ? { days: [...days].sort() } : {}), ...(Number.isNaN(left) ? {} : { stock: left }) });
      setName(''); setDose(''); setStock(''); setDays([]); setOptionalNew(false);
    }}>
      <input className="f-input col-span-2" placeholder="Name" aria-label="Supplement name" value={name} onChange={e => setName(e.target.value)} />
      <input className="f-input" placeholder="Dose (optional)" aria-label="Dose" value={dose} onChange={e => setDose(e.target.value)} />
      <input className="f-input" placeholder="Doses left (optional)" aria-label="Doses left" inputMode="numeric" value={stock} onChange={e => setStock(e.target.value)} />
      <select className="f-input" aria-label="Time of day" value={slot} onChange={e => setSlot(e.target.value as SupplementSlot)}>{SLOTS.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}</select>
      <DayPicker value={days} onChange={setDays} />
      <label className="col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={optional} onChange={e => setOptionalNew(e.target.checked)} />Optional, counts as a bonus</label>
      <button className="f-pill f-pill-primary col-span-2" disabled={!name.trim()}><Plus className="h-4 w-4" aria-hidden />Add supplement</button>
    </form>
  );
}

/** Weekday toggles. None picked = every day. */
export function DayPicker({ value, onChange }: { value: number[]; onChange: (d: number[]) => void }) {
  return (
    <div className="flex items-center gap-0.5" role="group" aria-label="Days (none = every day)">
      {WEEKDAYS.map((d, i) => (
        <button key={i} type="button" aria-label={WEEKDAY_NAMES[i]} aria-pressed={value.includes(i)} onClick={() => onChange(value.includes(i) ? value.filter(x => x !== i) : [...value, i])}
          className={`h-11 min-w-0 flex-1 rounded-lg text-xs font-bold transition-colors ${value.includes(i) ? 'bg-[var(--f-deep)] text-white dark:text-[#04201f]' : 'bg-[var(--f-tint)] f-muted'}`}>{d}</button>
      ))}
    </div>
  );
}
