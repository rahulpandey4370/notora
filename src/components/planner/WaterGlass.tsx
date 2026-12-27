'use client';
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Droplets, Minus, Plus } from 'lucide-react';
import { Card, Confetti, Roll, Title, WAVE, useRugged } from './bits';

const TOP = 46, BOTTOM = 206, SPAN = BOTTOM - TOP;
const litres = (ml: number) => `${(ml / 1000).toLocaleString(undefined, { maximumFractionDigits: 2 })} L`;

/** Water as a glass you fill: pour a glass, take one back, or drag the water line. Full glass = the day's target. */
export function WaterGlass({ today, target, glassMl, onSet, onGlass, onTarget }: { today: number; target: number; glassMl: number; onSet: (ml: number) => void; onTarget: (ml: number) => void; onGlass: (ml: number) => void }) {
  const svg = useRef<SVGSVGElement>(null), rugged = useRugged();
  const body = rugged ? 'M66 22 V33 Q38 38 38 64 V194 Q38 208 52 208 H148 Q162 208 162 194 V64 Q162 38 134 33 V22' : 'M34 28 L46 198 Q47 208 57 208 H143 Q153 208 154 198 L166 28';
  const rim = rugged ? '#8896a2' : 'color-mix(in srgb, #7cb6dc 60%, var(--f-card))';
  const [pour, setPour] = useState(0);
  const [drag, setDrag] = useState<number | null>(null);
  const [size, setSize] = useState(glassMl);
  const [won, setWon] = useState(false);
  const before = useRef(today);
  useEffect(() => setSize(glassMl), [glassMl]);
  useEffect(() => {
    const reached = before.current < target && today >= target;
    before.current = today;
    if (!reached) return;
    setWon(true);
    const t = setTimeout(() => setWon(false), 2600);
    return () => clearTimeout(t);
  }, [today, target]);

  const shown = drag ?? today;
  const y = BOTTOM - SPAN * Math.min(1, shown / target);
  const glasses = Math.round((shown / glassMl) * 10) / 10, needed = Math.ceil(target / glassMl);

  const add = () => { setPour(p => p + 1); onSet(today + glassMl); };
  const fromPointer = (clientY: number) => {
    const box = svg.current!.getBoundingClientRect();
    const at = ((clientY - box.top) / box.height) * 230;
    return Math.max(0, Math.min(target, Math.round((((BOTTOM - at) / SPAN) * target) / 50) * 50));
  };
  const nudge = (ml: number) => onSet(Math.max(0, today + ml));

  return (
    <Card label="Water" className="relative overflow-hidden">
      <Title icon={Droplets} color="#3b9ed8" hint={<><b className="text-[var(--f-ink)]">{glasses}</b> of {needed} glasses, {litres(shown)} of {litres(target)}</>} right={<span className="text-2xl font-bold text-[#2f86c4] dark:text-[#7cc4f2]"><Roll value={`${Math.round((shown / target) * 100)}%`} /></span>}>Water</Title>

      <div className="relative mx-auto mt-2 w-full max-w-[210px]">
        <svg ref={svg} viewBox="0 0 200 230" className="w-full overflow-visible">
          <defs>
            <clipPath id="pl-glass"><path d={`${body}Z`} /></clipPath>
            <linearGradient id="pl-water" x1="0" x2="0" y1="0" y2="1" gradientUnits="userSpaceOnUse" gradientTransform="scale(1 170)"><stop stopColor={rugged ? '#4d9ccb' : '#74bdec'} /><stop offset="1" stopColor={rugged ? '#12436a' : '#2f7fc0'} /></linearGradient>
          </defs>
          <ellipse cx="100" cy="212" rx="64" ry="7" fill="var(--f-ink)" opacity=".09" />
          <g clipPath="url(#pl-glass)">
            <motion.g initial={{ y: BOTTOM }} animate={{ y }} transition={drag != null ? { duration: 0 } : { type: 'spring', stiffness: 46, damping: 9, delay: pour ? .35 : 0 }}>
              <g className="pl-wave-b" opacity=".45"><path d={WAVE} fill="#8fd0f5" transform="translate(-60 -3)" /></g>
              <g className="pl-wave"><path d={WAVE} fill="url(#pl-water)" /></g>
              {shown > target * .12 && [[62, 0], [92, .9], [122, .4]].map(([x, d]) => (
                <g key={x} transform={`translate(${x} -7)`}><g className="pl-bob" style={{ '--d': `${-d}s` } as React.CSSProperties}><rect width="20" height="20" rx="5" fill="#fff" opacity=".5" /><rect x="3.5" y="3.5" width="7" height="6" rx="2.5" fill="#fff" opacity=".65" /></g></g>
              ))}
            </motion.g>
            {shown > 0 && [70, 88, 108, 126, 140].map((x, i) => <circle key={x} className="pl-bubble" cx={x} cy="202" r={1.6 + (i % 3)} fill="#fff" style={{ '--t': `${3 + i * .7}s`, '--d': `${-i * 1.1}s`, opacity: 0 } as React.CSSProperties} />)}
          </g>
          <path d={body} fill="rgb(255 255 255 / .06)" stroke={rim} strokeWidth={rugged ? 7 : 4} strokeLinejoin="round" />
          {rugged ? <><ellipse cx="100" cy="22" rx="34" ry="5" fill="none" stroke={rim} strokeWidth="6" /><path d="M35 190 H165 M35 74 H165" stroke="#66737e" strokeWidth="7" />{[46, 154].flatMap(x => [74, 190].map(b => <circle key={`${x}-${b}`} cx={x} cy={b} r="2" fill="#c5d0d8" />))}</>
            : <ellipse cx="100" cy="28" rx="66" ry="7" fill="none" stroke={rim} strokeWidth="4" />}
          <path d="M48 44 L56 180" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".45" />
          {[.25, .5, .75, 1].map(f => <path key={f} d={`M${rugged ? 157 : 150 + f * 7} ${BOTTOM - SPAN * f} h-${f % .5 ? 9 : 15}`} stroke="color-mix(in srgb, #7cb6dc 70%, white)" strokeWidth="2.6" strokeLinecap="round" />)}

          <AnimatePresence>
            {pour > 0 && (
              <motion.g key={pour} initial={{ opacity: 0, x: 26, y: -12 }} animate={{ opacity: [0, 1, 1, 0], x: [26, 0, 0, 22], y: [-12, 0, 0, -10] }} transition={{ duration: 1.35, times: [0, .18, .75, 1] }}>
                <motion.path d={`M112 12 Q104 14 103 30 V${Math.max(40, y)}`} fill="none" stroke="#74bdec" strokeWidth="8" strokeLinecap="round" initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: [0, 1, 1], opacity: [0, 1, 0] }} transition={{ duration: 1, delay: .22, times: [0, .35, 1] }} />
                <motion.g style={{ transformOrigin: '118px 14px' }} initial={{ rotate: 0 }} animate={{ rotate: [0, -62, -62, 0] }} transition={{ duration: 1.3, times: [0, .22, .72, 1] }}>
                  <path d="M116 -22 H156 L152 16 Q152 20 148 20 H124 Q120 20 120 16Z" fill="rgb(255 255 255 / .55)" stroke="#8fbfde" strokeWidth="3" /><path d="M118 -6 H154 L152 16 Q152 20 148 20 H124 Q120 20 120 16Z" fill="#74bdec" /><path d="M154 -14 q15 2 11 14 q-3 9 -13 8" fill="none" stroke="#8fbfde" strokeWidth="3.4" />
                </motion.g>
                {[-1, 1, -2, 2].map(k => <motion.circle key={k} r="3" fill="#a9dbf7" initial={{ cx: 103, cy: y, opacity: 0 }} animate={{ cx: 103 + k * 13, cy: [y, y - 20 - Math.abs(k) * 5, y + 4], opacity: [0, 1, 0] }} transition={{ duration: .6, delay: .55 }} />)}
              </motion.g>
            )}
          </AnimatePresence>

          <g className="pl-handle" role="slider" tabIndex={0} aria-label="Water today" aria-valuemin={0} aria-valuemax={target} aria-valuenow={Math.min(shown, target)} aria-valuetext={`${shown} of ${target} ml`}
            transform={`translate(182 ${y})`}
            onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); setDrag(fromPointer(e.clientY)); }}
            onPointerMove={e => { if (drag != null) setDrag(fromPointer(e.clientY)); }}
            onPointerUp={() => { if (drag != null && drag !== today) onSet(drag); setDrag(null); }}
            onPointerCancel={() => setDrag(null)}
            onKeyDown={e => { const d = { ArrowUp: 50, ArrowRight: 50, ArrowDown: -50, ArrowLeft: -50 }[e.key]; if (d) { e.preventDefault(); nudge(d); } }}>
            <circle r="24" fill="transparent" /><circle r="14" fill="var(--f-card)" stroke="var(--f-line)" /><path d="M-4 -3 L0 -7 L4 -3 M-4 3 L0 7 L4 3" fill="none" stroke="#2f86c4" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </svg>
        {won && <Confetti colors={['#74bdec', '#2f7fc0', '#bfe5fa', '#f6cf5a']} />}
      </div>

      <div className="mt-1 flex flex-wrap justify-center gap-1" aria-hidden>
        {Array.from({ length: Math.min(needed, 20) }, (_, i) => (
          <motion.svg key={i} viewBox="0 0 12 16" className="h-4 w-3" initial={false} animate={{ scale: i < Math.floor(glasses) ? [1, 1.45, 1] : 1 }}><path d="M6 1 C9 6 11 8 11 11 A5 5 0 0 1 1 11 C1 8 3 6 6 1Z" fill={i < Math.floor(glasses) ? '#3b9ed8' : 'var(--f-line)'} /></motion.svg>
        ))}
      </div>
      <p className="mt-2 min-h-5 text-center text-sm font-semibold text-[#2f86c4] dark:text-[#7cc4f2]" aria-live="polite">{today >= target ? 'Target reached. The habit ticked itself.' : ''}</p>

      <div className="mt-2 flex gap-2">
        <button type="button" className="f-pill pl-mini px-0" aria-label={`Take back ${glassMl} ml`} onClick={() => nudge(-glassMl)} disabled={!today}><Minus className="h-4 w-4" aria-hidden /></button>
        <motion.button type="button" whileTap={{ scale: .97 }} className="f-pill flex-1 !border-transparent !bg-[#2673b0] !text-white" onClick={add}><Plus className="h-4 w-4" aria-hidden />Pour a glass</motion.button>
      </div>
      <div className="f-muted mt-3 flex items-center gap-2 text-xs font-semibold"><span className="flex-1">Daily goal: <b className="text-[var(--f-ink)]">{litres(target)}</b></span>
        <button type="button" className="f-icon-btn pl-mini" aria-label="Lower the goal by a quarter litre" disabled={target <= 1000} onClick={() => onTarget(target - 250)}><Minus className="h-3.5 w-3.5" aria-hidden /></button>
        <button type="button" className="f-icon-btn pl-mini" aria-label="Raise the goal by a quarter litre" disabled={target >= 6000} onClick={() => onTarget(target + 250)}><Plus className="h-3.5 w-3.5" aria-hidden /></button></div>
      <label className="f-muted mt-1 flex items-center gap-3 text-xs font-semibold"><span className="w-24 shrink-0 tabular-nums">Glass: {size} ml</span>
        <input type="range" min={100} max={600} step={25} value={size} onChange={e => setSize(Number(e.target.value))} onPointerUp={() => size !== glassMl && onGlass(size)} onKeyUp={() => size !== glassMl && onGlass(size)} className="h-6 min-w-0 flex-1 accent-[#3b9ed8]" />
      </label>
    </Card>
  );
}
