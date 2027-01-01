'use client';
import { useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { Plus, Trash2, Target, Gift } from 'lucide-react';
import type { AppData, PlannerGoal, PlannerGoalKind } from '@/lib/types';
import { format } from 'date-fns';
import { addDays } from '@/lib/fitness';
import { monthEnd, monthKeyOf, weekKeyOf } from '@/lib/planner';
import { setGoals } from '@/lib/planner-habits';
import { useAuth } from '@/hooks/use-auth';
import { firstName, openPlanner } from '@/lib/planner-upgrade';

const KINDS: { id: PlannerGoalKind; label: string; unit: string }[] = [
  { id: 'water', label: 'Water intake', unit: 'ml' },
  { id: 'gym', label: 'Gym sessions', unit: 'days' },
  { id: 'tasks', label: 'Tasks done', unit: '% done' },
  { id: 'books', label: 'Books finished', unit: 'books' },
  { id: 'steps', label: 'Steps', unit: 'steps' },
  { id: 'weight', label: 'Weight', unit: 'kg' },
  { id: 'journal', label: 'Journal entries', unit: 'entries' },
  { id: 'links', label: 'Links saved', unit: 'links' },
  { id: 'notes', label: 'Sticky notes', unit: 'notes' },
  { id: 'tracker', label: 'Any tracker…', unit: 'units' },
];

const num = (v: string) => { const n = Number(v); return v === '' || Number.isNaN(n) ? undefined : n; };

/** Planner goals and gifts — set here on the Profile page; the Planner page reads them. */
export function PlannerSettings({ data, onDataChange }: { data: AppData; onDataChange: (d: AppData) => void }) {
  const { user } = useAuth();
  const today = format(new Date(), 'yyyy-MM-dd'), planner = openPlanner(data, today, firstName(user?.username));
  const save = (plannerPatch: Partial<typeof planner>) =>
    onDataChange({ ...data, planner: { ...planner, ...plannerPatch } });

  const [kind, setKind] = useState<PlannerGoalKind>('water');
  const [label, setLabel] = useState('');
  const [weekly, setWeekly] = useState('');
  const [monthly, setMonthly] = useState('');
  const [trackerId, setTrackerId] = useState('');

  const [giftPeriod, setGiftPeriod] = useState(1); // index into `periods`; next week by default
  const [giftGoalId, setGiftGoalId] = useState('');
  const [giftText, setGiftText] = useState('');

  const periods = [
    { period: 'week', key: weekKeyOf(today), label: 'this week' }, { period: 'week', key: weekKeyOf(addDays(today, 7)), label: 'next week' },
    { period: 'month', key: monthKeyOf(today), label: 'this month' }, { period: 'month', key: monthKeyOf(addDays(monthEnd(monthKeyOf(today)), 1)), label: 'next month' },
  ] as const;
  const when = periods[giftPeriod];

  const addGoal = () => {
    if (!weekly && !monthly) return;
    const goal: PlannerGoal = { id: uuidv4(), kind, label: label.trim() || (KINDS.find(k => k.id === kind)?.label ?? kind), weeklyTarget: num(weekly), monthlyTarget: num(monthly), ...(kind === 'tracker' || kind === 'water' ? { trackerId: trackerId || undefined } : {}) };
    save(setGoals(planner, [...planner.goals, goal], today));
    setLabel(''); setWeekly(''); setMonthly('');
  };
  const addGift = () => {
    if (!giftText.trim() || !planner.goals.length) return;
    save({ gifts: [...planner.gifts, { id: uuidv4(), period: when.period, periodKey: when.key, goalId: giftGoalId || planner.goals[0].id, text: giftText.trim() }] });
    setGiftText('');
  };

  return (
    <div id="planner" className="space-y-6 scroll-mt-24">
      <p className="f-muted text-sm">Goals and gifts for the Planner. A gift drops into the scene when its goal is hit in that week or month.</p>

      <div>
        <h3 className="flex items-center gap-2 font-semibold"><Target className="h-4 w-4" aria-hidden />Goals</h3>
        <ul className="mt-2 space-y-2">
          {planner.goals.map(g => (
            <li key={g.id} className="f-row flex items-center gap-2 text-sm">
              <span className="min-w-0 flex-1 truncate font-medium">{g.label}</span>
              <span className="f-muted tabular-nums">{g.weeklyTarget != null && `wk ${g.weeklyTarget}`}{g.weeklyTarget != null && g.monthlyTarget != null && ' · '}{g.monthlyTarget != null && `mo ${g.monthlyTarget}`}</span>
              <button type="button" className="f-pill px-2 py-1 text-xs" aria-label={`Remove goal ${g.label}`} onClick={() => save(setGoals(planner, planner.goals.filter(x => x.id !== g.id), today))}><Trash2 className="h-3.5 w-3.5" aria-hidden /></button>
            </li>
          ))}
          {!planner.goals.length && <li className="f-muted text-sm">No goals yet — add one below.</li>}
        </ul>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <select className="f-input" value={kind} onChange={e => setKind(e.target.value as PlannerGoalKind)} aria-label="Goal type">
            {KINDS.map(k => <option key={k.id} value={k.id}>{k.label}</option>)}
          </select>
          <input className="f-input" placeholder="Label (optional)" value={label} onChange={e => setLabel(e.target.value)} />
          <input className="f-input" inputMode="decimal" placeholder="Weekly target" value={weekly} onChange={e => setWeekly(e.target.value)} />
          <input className="f-input" inputMode="decimal" placeholder="Monthly target" value={monthly} onChange={e => setMonthly(e.target.value)} />
          {(kind === 'tracker' || kind === 'water') && (
            <select className="f-input sm:col-span-2" value={trackerId} onChange={e => setTrackerId(e.target.value)} aria-label="Tracker">
              <option value="">{kind === 'water' ? 'Tracker named “Water”' : 'Pick a tracker'}</option>
              {data.logTrackers.map(t => <option key={t.id} value={t.id}>{t.name} ({t.unit})</option>)}
            </select>
          )}
          <button type="button" className="f-pill f-pill-primary sm:col-span-2" onClick={addGoal} disabled={!weekly && !monthly}><Plus className="h-4 w-4" aria-hidden />Add goal</button>
        </div>
      </div>

      <div>
        <h3 className="flex items-center gap-2 font-semibold"><Gift className="h-4 w-4" aria-hidden />Gifts</h3>
        <ul className="mt-2 space-y-2">
          {[...planner.gifts].reverse().map(g => (
            <li key={g.id} className="f-row flex items-center gap-2 text-sm">
              <span className="min-w-0 flex-1 truncate font-medium">🎁 {g.text}</span>
              <span className="f-muted">{g.period} {g.periodKey}{g.claimedAt ? ' · claimed ✓' : ''}</span>
              <button type="button" className="f-pill px-2 py-1 text-xs" aria-label={`Remove gift ${g.text}`} onClick={() => save({ gifts: planner.gifts.filter(x => x.id !== g.id) })}><Trash2 className="h-3.5 w-3.5" aria-hidden /></button>
            </li>
          ))}
          {!planner.gifts.length && <li className="f-muted text-sm">No gifts yet. Set a treat for {when.label}.</li>}
        </ul>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <select className="f-input" value={giftPeriod} onChange={e => setGiftPeriod(Number(e.target.value))} aria-label="When the gift is for">
            {periods.map((p, i) => <option key={p.label} value={i}>For {p.label}</option>)}
          </select>
          <select className="f-input" value={giftGoalId} onChange={e => setGiftGoalId(e.target.value)} aria-label="Gift goal" disabled={!planner.goals.length}>
            {planner.goals.map(g => <option key={g.id} value={g.id}>{g.label}</option>)}
          </select>
          <input className="f-input sm:col-span-2" placeholder="Your treat, e.g. A milkshake" value={giftText} onChange={e => setGiftText(e.target.value)} onKeyDown={e => e.key === 'Enter' && addGift()} />
          <button type="button" className="f-pill f-pill-primary sm:col-span-2" onClick={addGift} disabled={!giftText.trim() || !planner.goals.length}><Plus className="h-4 w-4" aria-hidden />Add gift for {when.label}</button>
        </div>
      </div>
    </div>
  );
}
