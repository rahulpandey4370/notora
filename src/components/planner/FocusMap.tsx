'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, CornerDownRight, Maximize2, Minus, Plus, Trash2 } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import type { MapNode, PlannerFocusMap } from '@/lib/types';
import { PLANNER_YEAR } from '@/lib/planner';
import { COLORS } from '@/lib/planner-habits';
import type { Ctx } from './ctx';
import { Card, SavedText, Title } from './bits';

const START = ['Health', 'Work', 'Money', 'Travel', 'People'];
const count = (n: MapNode): number => n.children.reduce((s, c) => s + 1 + count(c), 0);
const update = (n: MapNode, id: string, f: (n: MapNode) => MapNode | null): MapNode | null => (n.id === id ? f(n) : { ...n, children: n.children.map(c => update(c, id, f)).filter((c): c is MapNode => !!c) });
const parentOf = (n: MapNode, id: string): MapNode | null => (n.children.some(c => c.id === id) ? n : n.children.map(c => parentOf(c, id)).find(Boolean) ?? null);

type Spot = { node: MapNode; x: number; y: number; side: 1 | -1; px: number; py: number; depth: number };
const COL = 178, ROW = 54;
/** First-level branches alternate right and left of the centre (all right on a phone); each subtree gets as many rows as it has leaves. */
function place(root: MapNode, oneSided: boolean): Spot[] {
  const rows = (n: MapNode): number => Math.max(1, n.children.reduce((s, c) => s + rows(c), 0)), out: Spot[] = [];
  const lay = (n: MapNode, side: 1 | -1, depth: number, top: number, px: number, py: number) => {
    const y = top + (rows(n) * ROW) / 2, x = side * depth * COL;
    out.push({ node: n, x, y, side, px, py, depth });
    let t = top; for (const c of n.children) { lay(c, side, depth + 1, t, x, y); t += rows(c) * ROW; }
  };
  for (const side of [1, -1] as const) {
    const mine = root.children.filter((_, i) => (i % 2 && !oneSided ? -1 : 1) === side);
    let top = (-mine.reduce((s, c) => s + rows(c), 0) * ROW) / 2;
    for (const c of mine) { lay(c, side, 1, top, 0, 0); top += rows(c) * ROW; }
  }
  return out;
}

function MindMap({ area, color, onChange, onBack }: { area: MapNode; color: string; onChange: (n: MapNode) => void; onBack: () => void }) {
  const [sel, setSel] = useState<string | null>(null), [text, setText] = useState('');
  const [cam, setCam] = useState({ x: 0, y: 0, z: 1 });
  const box = useRef<HTMLDivElement>(null), pan = useRef<{ x: number; y: number } | null>(null);
  const [narrow] = useState(() => window.innerWidth < 700); // only opened by a tap, so there is a window
  const spots = useMemo(() => place(area, narrow), [area, narrow]);
  const fit = () => {
    const b = box.current; if (!b) return;
    const x0 = Math.min(-80, ...spots.map(s => s.x - 90)), x1 = Math.max(80, ...spots.map(s => s.x + 90)), h = Math.max(200, ...spots.map(s => Math.abs(s.y) + 50)) * 1.05 * 2;
    const z = Math.max(.35, Math.min(1.1, b.clientWidth / (x1 - x0), b.clientHeight / h));
    setCam({ x: (-(x0 + x1) / 2) * z, y: 0, z });
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(fit, []); // once on opening: later edits keep your place
  useEffect(() => {
    const b = box.current; if (!b) return;
    // Pinch or ctrl+scroll zooms; a plain scroll still scrolls the page.
    const wheel = (e: WheelEvent) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); setCam(c => ({ ...c, z: Math.max(.35, Math.min(2, c.z * (1 - e.deltaY * .01))) })); };
    b.addEventListener('wheel', wheel, { passive: false }); return () => b.removeEventListener('wheel', wheel);
  }, []);

  const pick = (n: MapNode) => { setSel(n.id); setText(n.text); };
  /** The map with the open bubble's text written in; an empty bubble is dropped. */
  const written = () => (sel ? update(area, sel, n => (text.trim() ? { ...n, text: text.trim() } : null))! : area);
  const commit = () => { const next = written(); if (JSON.stringify(next) !== JSON.stringify(area)) onChange(next); setSel(null); };
  const addTo = (parent: string, after?: string) => {
    const base = written(), fresh: MapNode = { id: uuidv4(), text: '', children: [] };
    if (parent !== base.id && !parentOf(base, parent)) { commit(); return; }
    onChange(update(base, parent, n => { const i = after ? n.children.findIndex(c => c.id === after) : -1; const kids = [...n.children]; kids.splice(i < 0 ? kids.length : i + 1, 0, fresh); return { ...n, children: kids }; })!);
    pick(fresh);
  };
  const keys = (e: React.KeyboardEvent, n: MapNode) => {
    if (e.key === 'Enter') { e.preventDefault(); if (text.trim()) addTo((parentOf(area, n.id) ?? area).id, n.id); else commit(); }
    else if (e.key === 'Tab' && !e.shiftKey && text.trim()) { e.preventDefault(); addTo(n.id); }
    else if (e.key === 'Escape') commit();
  };
  const stay = (e: React.MouseEvent) => e.preventDefault(); // keep the input focused so its blur doesn't close the bubble first

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2"><button type="button" className="f-pill px-3 text-sm" onClick={() => { commit(); onBack(); }}><ArrowLeft className="h-4 w-4" aria-hidden />All five</button>
        <span className="ml-auto flex gap-1"><button type="button" className="f-icon-btn pl-mini" aria-label="Zoom out" onClick={() => setCam(c => ({ ...c, z: Math.max(.35, c.z / 1.2) }))}><Minus className="h-4 w-4" aria-hidden /></button><button type="button" className="f-icon-btn pl-mini" aria-label="Fit" onClick={fit}><Maximize2 className="h-4 w-4" aria-hidden /></button><button type="button" className="f-icon-btn pl-mini" aria-label="Zoom in" onClick={() => setCam(c => ({ ...c, z: Math.min(2, c.z * 1.2) }))}><Plus className="h-4 w-4" aria-hidden /></button></span></div>
      <div ref={box} className="relative mt-3 h-[62vh] min-h-[380px] cursor-grab touch-none overflow-hidden rounded-3xl bg-[var(--f-tint)] active:cursor-grabbing"
        onPointerDown={e => { if ((e.target as HTMLElement).closest('button,input')) return; pan.current = { x: e.clientX - cam.x, y: e.clientY - cam.y }; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={e => { if (pan.current) { const p = pan.current; setCam(c => ({ ...c, x: e.clientX - p.x, y: e.clientY - p.y })); } }} onPointerUp={() => { pan.current = null; }} onPointerCancel={() => { pan.current = null; }}>
        <div className="absolute left-1/2 top-1/2" style={{ transform: `translate(${cam.x}px, ${cam.y}px) scale(${cam.z})` }}>
          <svg className="absolute overflow-visible" width="1" height="1" aria-hidden>{spots.map(s => <motion.path key={s.node.id} initial={{ pathLength: 0, d: `M${s.px} ${s.py} C${s.px} ${s.py} ${s.px} ${s.py} ${s.px} ${s.py}` }} animate={{ pathLength: 1, d: `M${s.px} ${s.py} C${s.px + s.side * COL * .55} ${s.py} ${s.x - s.side * COL * .5} ${s.y} ${s.x} ${s.y}` }} transition={{ type: 'spring', stiffness: 140, damping: 20 }} fill="none" stroke={color} strokeWidth={Math.max(1.5, 4 - s.depth)} strokeOpacity=".65" strokeLinecap="round" />)}</svg>
          <div className="absolute flex h-32 w-32 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full p-3 text-center" style={{ background: 'var(--f-card)', boxShadow: `0 0 0 5px ${color}, 0 0 50px color-mix(in srgb, ${color} 55%, transparent)` }}>
            <span className="fit-display text-xl">{area.text}</span><button type="button" onMouseDown={stay} aria-label={`Add a branch to ${area.text}`} onClick={() => addTo(area.id)} className="absolute -bottom-5 flex h-11 w-11 items-center justify-center rounded-full text-white" style={{ background: color }}><Plus className="h-5 w-5" aria-hidden /></button></div>
          <AnimatePresence>{spots.map(s => (
            <motion.div key={s.node.id} className="absolute" initial={{ x: s.px, y: s.py, scale: 0 }} animate={{ x: s.x, y: s.y, scale: 1 }} exit={{ scale: 0, opacity: 0 }} transition={{ type: 'spring', stiffness: 190, damping: 18 }}>
              <div className="relative -translate-x-1/2 -translate-y-1/2">
                {sel === s.node.id ? <>
                  <input autoFocus className="h-11 w-[160px] rounded-full border-2 bg-[var(--f-card)] px-3 text-center text-sm font-semibold outline-none" style={{ borderColor: color }} value={text} aria-label="Bubble text" placeholder="Type here" onChange={e => setText(e.target.value)} onKeyDown={e => keys(e, s.node)} onBlur={commit} />
                  <span className="absolute left-1/2 top-12 z-10 flex -translate-x-1/2 gap-1"><button type="button" onMouseDown={stay} className="f-icon-btn pl-mini shadow" aria-label="Go a level deeper" disabled={!text.trim()} onClick={() => addTo(s.node.id)}><CornerDownRight className="h-4 w-4" aria-hidden /></button><button type="button" onMouseDown={stay} className="f-icon-btn pl-mini shadow" aria-label="Remove bubble" onClick={() => { onChange(update(area, s.node.id, () => null)!); setSel(null); }}><Trash2 className="h-4 w-4" aria-hidden /></button></span>
                </> : <button type="button" onClick={() => pick(s.node)} className={`max-w-[160px] truncate rounded-full border-2 px-4 font-semibold ${s.depth === 1 ? 'h-11 text-sm' : 'h-10 text-[13px]'}`} style={{ borderColor: color, background: s.depth === 1 ? `color-mix(in srgb, ${color} 22%, var(--f-card))` : 'var(--f-card)' }}>{s.node.text || '…'}</button>}
              </div>
            </motion.div>))}</AnimatePresence>
        </div>
        {!spots.length && <p className="f-muted absolute inset-x-0 bottom-6 text-center text-sm">Tap + to grow the first branch.</p>}
      </div>
      <p className="f-muted mt-2 text-xs">Enter adds the next one, Tab goes a level deeper. Tap a bubble to rename or remove it. Drag to move around.</p>
    </div>
  );
}

/** One centre, five areas for the year; each opens into its own mind map. */
export function FocusMap({ ctx }: { ctx: Ctx }) {
  const { planner, save } = ctx;
  const map: PlannerFocusMap = planner.focusMap ?? { title: `${PLANNER_YEAR} focus`, areas: START.map((text, i) => ({ id: `area-${i}`, text, children: [] })) };
  const [open, setOpen] = useState<string | null>(null), [naming, setNaming] = useState(false);
  const set = (p: Partial<PlannerFocusMap>) => save({ focusMap: { ...map, ...p } });
  const i = map.areas.findIndex(a => a.id === open), area = map.areas[i];
  const at = (k: number) => { const a = (k / map.areas.length) * Math.PI * 2 - Math.PI / 2; return { x: 50 + Math.cos(a) * 36, y: 50 + Math.sin(a) * 36 }; };
  return (
    <Card label="Focus map" className="mx-auto max-w-5xl overflow-hidden">
      <AnimatePresence mode="wait" initial={false}>
        {area ? <motion.div key={area.id} initial={{ opacity: 0, scale: .6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: .7 }} transition={{ duration: .3, ease: [.23, 1, .32, 1] }}><MindMap area={area} color={COLORS[i % COLORS.length]} onChange={n => set({ areas: map.areas.map(a => (a.id === n.id ? n : a)) })} onBack={() => setOpen(null)} /></motion.div>
          : <motion.div key="orbit" initial={{ opacity: 0, scale: 1.4 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.6 }} transition={{ duration: .3, ease: [.23, 1, .32, 1] }}>
            <Title hint="One centre, five areas. Open one to build its map." right={<button type="button" className="f-pill px-3 text-sm" aria-pressed={naming} onClick={() => setNaming(n => !n)}>{naming ? 'Done' : 'Rename'}</button>}>Focus map</Title>
            {naming ? <div className="mx-auto mt-5 grid max-w-md gap-2"><label className="f-muted text-xs font-semibold">Centre<SavedText className="f-input mt-1" value={map.title} onSave={t => t.trim() && set({ title: t.trim() })} /></label>{map.areas.map((a, k) => <label key={a.id} className="f-muted text-xs font-semibold">Area {k + 1}<SavedText className="f-input mt-1" value={a.text} onSave={t => t.trim() && set({ areas: map.areas.map(x => (x.id === a.id ? { ...x, text: t.trim() } : x)) })} /></label>)}</div>
              : <div className="relative mx-auto mt-2 aspect-square w-full max-w-[600px]">
                <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden><circle cx="50" cy="50" r="36" fill="none" stroke="var(--f-line)" strokeWidth=".3" />{map.areas.map((a, k) => { const p = at(k); return <path key={a.id} className="pl-dash" d={`M50 50 L${p.x} ${p.y}`} stroke={COLORS[k % COLORS.length]} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinecap="round" />; })}</svg>
                <motion.div className="absolute left-[34%] top-[34%] flex h-[32%] w-[32%] items-center justify-center rounded-full bg-[var(--f-card)] p-3 text-center" style={{ boxShadow: '0 0 0 6px var(--f-soft), 0 0 70px color-mix(in srgb, var(--f-accent) 55%, transparent)' }} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 130, damping: 12 }}><span className="fit-display text-xl font-semibold sm:text-3xl">{map.title}</span></motion.div>
                {map.areas.map((a, k) => { const p = at(k), n = count(a), c = COLORS[k % COLORS.length]; return (
                  <div key={a.id} className="absolute h-[23%] w-[23%] -translate-x-1/2 -translate-y-1/2" style={{ left: `${p.x}%`, top: `${p.y}%` }}><div className="pl-float h-full w-full" style={{ '--t': `${5 + k * .7}s`, '--d': `${-k * 1.3}s` } as React.CSSProperties}>
                    <motion.button type="button" initial={{ scale: 0 }} animate={{ scale: 1 }} whileHover={{ scale: 1.08 }} whileTap={{ scale: .94 }} transition={{ type: 'spring', stiffness: 170, damping: 13, delay: .12 + k * .07 }} onClick={() => setOpen(a.id)} className="relative flex h-full w-full flex-col items-center justify-center rounded-full border-[3px] px-1 text-center" style={{ borderColor: c, background: `color-mix(in srgb, ${c} 14%, var(--f-card))` }}>
                      <b className="text-xs leading-tight sm:text-base">{a.text}</b><span className="f-muted text-[11px] sm:text-xs">{n ? `${n} ${n === 1 ? 'branch' : 'branches'}` : 'Open to start'}</span>
                      {Array.from({ length: Math.min(n, 12) }, (_, d) => { const t = ((d - (Math.min(n, 12) - 1) / 2) * 13 - 90) * (Math.PI / 180); return <i key={d} className="absolute h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: `${50 + Math.cos(t) * 60}%`, top: `${50 + Math.sin(t) * 60}%`, background: c }} aria-hidden />; })}
                    </motion.button></div></div>); })}
              </div>}
          </motion.div>}
      </AnimatePresence>
    </Card>
  );
}
