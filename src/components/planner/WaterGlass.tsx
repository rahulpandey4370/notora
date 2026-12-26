'use client';
import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Droplets, Plus } from 'lucide-react';

/**
 * Water as a glass you fill, glass by glass. The slider sets how much one
 * glass is (100–500 ml, like a brightness dial); adding a glass pours it in.
 */
export function WaterGlass({ today, target, onAdd }: { today: number; target: number; onAdd: (ml: number) => void }) {
  const [glassSize, setGlassSize] = useState(250);
  const [pouring, setPouring] = useState(false);
  const pourTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (pourTimer.current) clearTimeout(pourTimer.current); }, []);
  const fill = Math.min(1, target ? today / target : 0);
  const glasses = Math.floor(today / glassSize);

  const add = () => {
    if (pouring) return;
    setPouring(true);
    onAdd(glassSize);
    pourTimer.current = setTimeout(() => setPouring(false), 700);
  };

  return (
    <div className="f-card p-4">
      <h3 className="flex items-center gap-2 font-semibold"><Droplets className="h-4 w-4 text-sky-600" aria-hidden />Water today</h3>
      <div className="mt-3 flex items-end gap-4">
        <motion.div
          animate={pouring ? { rotate: [-8, 4, -2, 0], x: [0, -3, 1, 0] } : { rotate: 0, x: 0 }}
          transition={{ duration: .7, ease: 'easeInOut' }}
          className="relative h-32 w-20 shrink-0"
          aria-hidden
        >
          <svg viewBox="0 0 80 128" className="h-full w-full">
            <defs>
              <clipPath id="glass-clip"><path d="M12 8 L68 8 L60 120 Q59 126 53 126 L27 126 Q21 126 20 120 Z" /></clipPath>
            </defs>
            <path d="M12 8 L68 8 L60 120 Q59 126 53 126 L27 126 Q21 126 20 120 Z" fill="none" stroke="var(--f-line)" strokeWidth="3" />
            <g clipPath="url(#glass-clip)">
              <motion.rect x="8" y={126 - 118 * fill} width="64" height={118 * fill} fill="#38bdf8"
                initial={false} animate={{ y: 0 }} transition={{ duration: .7, ease: 'easeOut' }} />
              <motion.ellipse cx="40" cy={126 - 118 * fill} rx="28" ry="4" fill="#7dd3fc"
                initial={false} animate={{ cy: 126 - 118 * fill }} transition={{ duration: .7, ease: 'easeOut' }} />
              {pouring && <motion.rect x="36" y="-10" width="8" height="40" fill="#7dd3fc" initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 1, 0], y: [0, 8, 16, 24] }} transition={{ duration: .6 }} />}
            </g>
            <line x1="20" y1="40" x2="60" y2="40" stroke="var(--f-line)" strokeWidth="1" />
            <line x1="22" y1="72" x2="58" y2="72" stroke="var(--f-line)" strokeWidth="1" />
            <line x1="24" y1="104" x2="56" y2="104" stroke="var(--f-line)" strokeWidth="1" />
          </svg>
          <AnimatePresence>
            {pouring && (
              <motion.span key="drop" initial={{ opacity: 1, y: -6 }} animate={{ opacity: 0, y: 30 }} exit={{ opacity: 0 }} transition={{ duration: .6 }} className="absolute left-1/2 top-2 h-2 w-2 -translate-x-1/2 rounded-full bg-sky-400" />
            )}
          </AnimatePresence>
        </motion.div>
        <div className="min-w-0 flex-1">
          <p className="text-2xl font-bold tabular-nums">{today.toLocaleString()} <span className="text-sm font-normal f-muted">/ {target.toLocaleString()} ml</span></p>
          <p className="f-muted text-sm">{glasses} glass{glasses === 1 ? '' : 'es'} of {glassSize} ml · {Math.min(100, Math.round(fill * 100))}% of target</p>
          <div className="mt-3 flex gap-1" aria-hidden>
            {Array.from({ length: Math.max(glasses, Math.ceil(target / glassSize)) }).slice(0, 12).map((_, i) => (
              <span key={i} className={`h-4 flex-1 rounded-sm ${i < glasses ? 'bg-sky-400' : 'bg-[var(--f-tint)]'}`} />
            ))}
          </div>
        </div>
      </div>
      <label className="mt-4 block text-xs font-semibold">
        Glass size: <span className="tabular-nums">{glassSize} ml</span>
        <input type="range" min={100} max={500} step={25} value={glassSize} onChange={e => setGlassSize(Number(e.target.value))}
          className="mt-1 h-2 w-full cursor-pointer appearance-none rounded-full bg-gradient-to-r from-sky-200 to-sky-500 accent-sky-500" aria-label="Glass size in millilitres" />
        <span className="f-muted font-normal">100 ml ······ 500 ml — drag like a brightness dial</span>
      </label>
      <button type="button" className="f-pill f-pill-primary mt-3 flex w-full items-center justify-center gap-1 py-2" onClick={add} disabled={pouring}>
        <Plus className="h-4 w-4" aria-hidden />{pouring ? 'Pouring…' : `Add a glass · ${glassSize} ml`}
      </button>
    </div>
  );
}
