'use client';
import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Leaf, PiggyBank, Plus, Scale, Trash2, Wallet } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import type { PlannerMoney } from '@/lib/types';
import { dowOf, periodDays } from '@/lib/planner';
import { COLORS, tone } from '@/lib/planner-habits';
import { addEntry, fillJar, monthMoney, spentOn, startMoney, toggleNoSpend } from '@/lib/planner-money';
import type { Ctx } from './ctx';
import { Card, Confetti, Roll, SavedText, Title, WAVE } from './bits';

const inr = (n: number) => `${n < 0 ? '-' : ''}₹${Math.abs(Math.round(n)).toLocaleString('en-IN')}`;
const amount = (s: string) => { const n = Math.round(Number(s.replace(/[,₹\s]/g, ''))); return Number.isFinite(n) && n > 0 ? n : 0; };
const shift = (ym: string, n: number) => { const [y, m] = ym.split('-').map(Number); return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7); };

export function MoneyTab({ ctx }: { ctx: Ctx }) {
  const { planner, today, save } = ctx, m = planner.money ?? startMoney(), put = (next: PlannerMoney) => save({ money: next });
  const [ym, setYm] = useState(today.slice(0, 7)), [jarAdd, setJarAdd] = useState(''), [cheer, setCheer] = useState(0);
  const [f, setF] = useState({ name: '', amount: '', category: m.budgets[0]?.name ?? '' }), [cat, setCat] = useState('');
  const mo = monthMoney(m, ym), pct = m.jar.goal > 0 ? Math.min(1, m.jar.saved / m.jar.goal) : 0, days = periodDays('month', ym), calm = days.filter(d => m.noSpend.includes(d)).length;
  const pour = (by: number) => { if (m.jar.saved < m.jar.goal && m.jar.saved + by >= m.jar.goal) setCheer(c => c + 1); put(fillJar(m, by)); };
  // An entry lands on today, or on the last day of a month you are looking back at.
  const entryDay = ym === today.slice(0, 7) ? today : ym < today.slice(0, 7) ? days[days.length - 1] : days[0];
  const add = (e: React.FormEvent) => { e.preventDefault(); const n = amount(f.amount); if (!n) return; put(addEntry(m, { id: uuidv4(), date: entryDay, name: f.name.trim() || f.category || 'Money in', amount: n, ...(f.category ? { category: f.category } : {}) })); setF({ ...f, name: '', amount: '' }); };
  const label = new Date(`${ym}-15T12:00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2"><button type="button" className="f-icon-btn pl-mini" aria-label="Previous month" onClick={() => setYm(shift(ym, -1))}><ChevronLeft className="h-4 w-4" aria-hidden /></button><h2 className="fit-display min-w-[9.5rem] text-center text-2xl">{label}</h2><button type="button" className="f-icon-btn pl-mini" aria-label="Next month" onClick={() => setYm(shift(ym, 1))}><ChevronRight className="h-4 w-4" aria-hidden /></button></div>
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[1fr_1.7fr]">
        <Card label="Savings jar" className="relative">
          <Title icon={PiggyBank} color="#d8a93a" hint={<SavedText className="w-full bg-transparent outline-none focus:border-b focus:border-current" aria-label="What the jar is for" value={m.jar.name} maxLength={40} onSave={v => put({ ...m, jar: { ...m.jar, name: v.trim() || 'Savings' } })} />}>Savings jar</Title>
          <svg viewBox="0 0 200 210" className="mx-auto mt-2 w-full max-w-[200px]" role="img" aria-label={`${inr(m.jar.saved)} of ${inr(m.jar.goal)} saved`}>
            <defs><clipPath id="pl-jar"><path d="M52 44 H148 Q168 54 168 78 V176 Q168 198 146 198 H54 Q32 198 32 176 V78 Q32 54 52 44Z" /></clipPath></defs>
            <ellipse cx="100" cy="201" rx="66" ry="6" fill="var(--f-ink)" opacity=".1" />
            <g clipPath="url(#pl-jar)"><rect x="30" y="40" width="140" height="160" fill="#d8a93a" opacity=".1" />
              <motion.g initial={{ y: 200 }} animate={{ y: 198 - pct * 142 }} transition={{ type: 'spring', stiffness: 46, damping: 10 }}><g className="pl-wave"><path d={WAVE} fill="#e2b13f" /></g>{Array.from({ length: 24 }, (_, i) => <g key={i} transform={`translate(${44 + (i * 47) % 116} ${14 + Math.floor(i / 5) * 27 + (i % 3) * 5})`}><circle r="9" fill="#f6cf5a" stroke="#c8912a" strokeWidth="1.500" /><path d="M-3 -3.500 H3 M-3 -.5 H3 M-2 -3.500 Q3 -2 -2 -.5 L2.500 4.500" fill="none" stroke="#a87418" strokeWidth="1.200" /></g>)}</motion.g></g>
            <path d="M52 44 H148 Q168 54 168 78 V176 Q168 198 146 198 H54 Q32 198 32 176 V78 Q32 54 52 44Z" fill="none" stroke="color-mix(in srgb, #d8a93a 45%, var(--f-line))" strokeWidth="4" /><path d="M44 78 V168" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".5" /><rect x="46" y="26" width="108" height="19" rx="7" fill="#b98a4f" /><path d="M56 33 H144" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".3" />
          </svg>
          {cheer > 0 && <Confetti key={cheer} colors={['#f6cf5a', '#e2b13f', '#fff0c2']} />}
          <p className="mt-2 text-center text-3xl font-bold"><Roll value={inr(m.jar.saved)} /></p>
          <p className="f-muted flex items-center justify-center gap-1 text-sm">{Math.round(pct * 100)}% of ₹<SavedText className="w-24 border-b border-dashed border-current bg-transparent outline-none" inputMode="numeric" aria-label="Jar goal" value={m.jar.goal.toLocaleString('en-IN')} onSave={v => amount(v) && put({ ...m, jar: { ...m.jar, goal: amount(v) } })} /></p>
          <div className="mt-3 flex gap-1.5">{[500, 1000, 5000].map(n => <button key={n} type="button" className="f-pill flex-1 px-1 text-sm" onClick={() => pour(n)}>+{n.toLocaleString('en-IN')}</button>)}</div>
          <form className="mt-2 flex gap-1.5" onSubmit={e => { e.preventDefault(); if (amount(jarAdd)) pour(amount(jarAdd)); setJarAdd(''); }}><input className="f-input min-w-0" inputMode="numeric" placeholder="Amount" aria-label="Amount for the jar" value={jarAdd} onChange={e => setJarAdd(e.target.value)} /><button className="f-pill f-pill-primary px-4" disabled={!amount(jarAdd)}>Add</button><button type="button" className="f-pill px-3 text-sm" disabled={!amount(jarAdd) || !m.jar.saved} onClick={() => { pour(-amount(jarAdd)); setJarAdd(''); }}>Take out</button></form>
        </Card>

        <Card label="This month">
          <Title icon={Wallet} color="#4caf7d" hint={mo.into || mo.out ? (mo.left >= 0 ? 'You’re ahead this month.' : 'More has gone out than come in.') : 'Add what comes in and what goes out.'}>Money in and out</Title>
          <div className="mt-4 grid grid-cols-3 gap-2">{[['In', mo.into, '#4caf7d'], ['Out', mo.out, '#e0905a'], ['Left', mo.left, mo.left < 0 ? '#e8604f' : '#3b9ed8']].map(([k, v, c]) => <div key={k as string} className="rounded-2xl p-3 sm:p-3.5" style={{ background: `color-mix(in srgb, ${c} 14%, var(--f-card))` }}><p className="f-muted text-sm">{k}</p><p className="text-base font-bold sm:text-xl"><Roll value={inr(v as number)} /></p></div>)}</div>
          <form onSubmit={add} className="mt-4 grid gap-2 sm:grid-cols-[1fr_8rem_9rem_auto]"><input className="f-input" placeholder={f.category ? 'What was it?' : 'Salary, refund…'} aria-label="What it was" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /><input className="f-input" inputMode="numeric" placeholder="₹" aria-label="Amount in rupees" value={f.amount} onChange={e => setF({ ...f, amount: e.target.value })} />
            <select className="f-input" aria-label="Kind" value={f.category} onChange={e => setF({ ...f, category: e.target.value })}><option value="">Money in</option>{m.budgets.map(b => <option key={b.name} value={b.name}>Out: {b.name}</option>)}</select><button className="f-pill f-pill-primary" disabled={!amount(f.amount)}>Add</button></form>
          <ul className="mt-3 max-h-72 overflow-y-auto"><AnimatePresence initial={false}>{[...mo.entries].reverse().sort((a, b) => b.date.localeCompare(a.date)).map(e => <motion.li key={e.id} layout initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 30 }} className="flex min-h-12 items-center gap-3 border-b border-[var(--f-line)] text-sm last:border-0"><span className="f-muted w-12 shrink-0 text-xs">{new Date(`${e.date}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span><span className="min-w-0 flex-1 truncate font-medium">{e.name}{e.category && e.category !== e.name && <span className="f-muted ml-2 text-xs font-normal">{e.category}</span>}</span><b className={e.category ? '' : 'f-good'}>{e.category ? '' : '+'}{inr(e.amount)}</b><button type="button" className="pl-mini f-muted flex items-center justify-center" aria-label={`Remove ${e.name}`} onClick={() => put({ ...m, entries: m.entries.filter(x => x.id !== e.id) })}><Trash2 className="h-4 w-4" aria-hidden /></button></motion.li>)}</AnimatePresence></ul>
        </Card>
      </div>
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card label="Budget">
          <Title icon={Scale} color="#7c93c9" hint="Tap a category to log against it. Type a limit on the right.">Budget</Title>
          <ul className="mt-3 space-y-1">{m.budgets.map((b, i) => { const spent = mo.spent.get(b.name) ?? 0, over = b.limit > 0 && spent > b.limit, c = over ? 'var(--f-coral)' : tone(COLORS[i % COLORS.length]); return (
            <li key={b.name} className="flex items-center gap-2"><button type="button" aria-pressed={f.category === b.name} className={`min-h-12 min-w-0 flex-1 rounded-2xl px-3 py-2 text-left ${f.category === b.name ? 'bg-[var(--f-tint)]' : ''}`} onClick={() => setF({ ...f, category: b.name })}><span className="flex justify-between text-sm"><b>{b.name}</b><span className={over ? 'font-semibold text-[var(--f-coral)]' : 'f-muted'}>{inr(spent)}{over ? `, ${inr(spent - b.limit)} over` : ''}</span></span><span className="mt-1.5 block h-2 overflow-hidden rounded-full" style={{ background: `color-mix(in srgb, ${c} 18%, transparent)` }}><motion.span className="block h-full rounded-full" style={{ background: c }} initial={{ width: 0 }} animate={{ width: `${b.limit ? Math.min(100, (spent / b.limit) * 100) : 0}%` }} transition={{ type: 'spring', stiffness: 90, damping: 18 }} /></span></button>
              <SavedText className="f-input !w-24 !py-2 text-right text-sm" inputMode="numeric" placeholder="Limit" aria-label={`${b.name}: monthly limit`} value={b.limit ? b.limit.toLocaleString('en-IN') : ''} onSave={v => put({ ...m, budgets: m.budgets.map(x => (x === b ? { ...x, limit: amount(v) } : x)) })} />
              <button type="button" className="pl-mini f-muted flex items-center justify-center" aria-label={`Remove ${b.name}`} disabled={m.entries.some(e => e.category === b.name)} style={{ opacity: m.entries.some(e => e.category === b.name) ? .25 : 1 }} onClick={() => put({ ...m, budgets: m.budgets.filter(x => x !== b) })}><Trash2 className="h-4 w-4" aria-hidden /></button></li>); })}</ul>
          <form className="mt-2 flex gap-2" onSubmit={e => { e.preventDefault(); const name = cat.trim(); if (name && !m.budgets.some(b => b.name.toLowerCase() === name.toLowerCase())) put({ ...m, budgets: [...m.budgets, { name, limit: 0 }] }); setCat(''); }}><input className="f-input" placeholder="Another category" aria-label="New category" value={cat} onChange={e => setCat(e.target.value)} /><button className="f-pill pl-mini px-0" aria-label="Add category" disabled={!cat.trim()}><Plus className="h-4 w-4" aria-hidden /></button></form>
        </Card>
        <Card label="No-spend days">
          <Title icon={Leaf} color="#3fb3a8" hint={calm ? `${calm} this month` : 'Tap a day you spent nothing extra.'}>No-spend days</Title>
          <div className="mt-3 grid grid-cols-7 gap-1.5">{Array.from({ length: dowOf(days[0]) }, (_, i) => <span key={i} />)}{days.map(d => { const on = m.noSpend.includes(d), spent = spentOn(m, d); return <motion.button key={d} type="button" whileTap={{ scale: .85 }} animate={{ scale: on ? [1, 1.15, 1] : 1 }} disabled={d > today || spent} aria-pressed={on} aria-label={`${new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}${spent ? ', spent' : on ? ', no spending' : ''}`} onClick={() => put(toggleNoSpend(m, d))} className={`flex aspect-square min-h-9 items-center justify-center rounded-full text-sm font-semibold ${on ? 'bg-[#3fb3a8] text-[#06201d]' : spent ? 'f-muted border border-dashed border-[var(--f-sec)]' : d > today ? 'opacity-30' : 'bg-[var(--f-tint)]'} ${d === today ? 'ring-2 ring-[var(--f-coral)]' : ''}`}>{on ? <Leaf className="h-4 w-4" aria-hidden /> : Number(d.slice(8))}</motion.button>; })}</div>
          <p className="f-muted mt-3 text-xs">A dashed day has spending logged.</p>
        </Card>
      </div>
    </div>
  );
}
