'use client';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/** True in the Summit theme. */
export const Rugged = createContext(false);
export const useRugged = () => useContext(Rugged);

/** A card that settles in from a slight tilt, and pauses its own loops while off screen (see planner.css). */
export function Card({ children, className, label, id }: { children: ReactNode; className?: string; label: string; id?: string }) {
  const ref = useRef<HTMLElement>(null), rugged = useRugged();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { el.dataset.off = String(!e.isIntersecting); }, { rootMargin: '80px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <motion.section ref={ref} id={id} aria-label={label} className={cn('f-card pl-card p-4 sm:p-5', className)}
      initial={rugged ? { opacity: 0, y: 34, rotate: 0, scale: 1 } : { opacity: 0, y: 26, rotate: -1.2, scale: .985 }} whileInView={{ opacity: 1, y: 0, rotate: 0, scale: 1 }}
      viewport={{ once: true, margin: '-30px' }} transition={rugged ? { type: 'spring', stiffness: 260, damping: 26 } : { type: 'spring', stiffness: 110, damping: 17 }}>
      {children}
    </motion.section>
  );
}

export function Title({ children, hint, right, icon: Icon, color = 'var(--f-accent)' }: { children: ReactNode; hint?: ReactNode; right?: ReactNode; icon?: LucideIcon; color?: string }) {
  return (
    <div className="flex items-start gap-3">
      {Icon && <span className="pl-badge" style={{ '--c': color } as React.CSSProperties}><Icon className="h-5 w-5" aria-hidden /></span>}
      <div className="min-w-0 flex-1">
        <h2 className="fit-display text-[1.45rem]">{children}</h2>
        {hint && <p className="f-muted mt-0.5 text-sm">{hint}</p>}
      </div>
      {right && <div className="shrink-0">{right}</div>}
    </div>
  );
}

/** One of a few: a sliding highlight behind the picked one. */
export function Seg<T extends string>({ id, value, options, onChange, label, className }: { id: string; value: T; options: readonly (readonly [T, ReactNode])[]; onChange: (v: T) => void; label: string; className?: string }) {
  return (
    <div role="group" aria-label={label} className={cn('pl-seg inline-flex max-w-full rounded-full p-1', className)}>
      {options.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)} className={`relative min-h-10 flex-1 whitespace-nowrap rounded-full px-3.5 text-sm font-semibold ${v === value ? '' : 'f-muted'}`}>
          {v === value && <motion.span layoutId={`seg-${id}`} className="pl-seg-on absolute inset-0 rounded-full" transition={{ type: 'spring', stiffness: 380, damping: 30 }} />}
          <span className="relative">{text}</span>
        </button>
      ))}
    </div>
  );
}

/** Words that sharpen into place one after another. */
export function BlurIn({ text, className }: { text: string; className?: string }) {
  return (
    <span className={className} aria-label={text}>
      {text.split(' ').map((w, i) => (
        <motion.span key={`${w}-${i}`} aria-hidden className="inline-block whitespace-pre"
          initial={{ opacity: 0, y: 14, filter: 'blur(10px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{ duration: .55, delay: .12 + i * .09, ease: [.23, 1, .32, 1] }}>{w} </motion.span>
      ))}
    </span>
  );
}

/** A number whose digits roll when it changes. */
export function Roll({ value, className }: { value: string | number; className?: string }) {
  const s = String(value);
  return (
    <span className={cn('inline-flex overflow-hidden tabular-nums', className)} aria-label={s}>
      <AnimatePresence mode="popLayout" initial={false}>
        {[...s].map((c, i) => (
          <motion.span key={`${s.length - i}-${c}`} aria-hidden className="inline-block whitespace-pre"
            initial={{ y: '70%', opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: '-70%', opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}>{c}</motion.span>
        ))}
      </AnimatePresence>
    </span>
  );
}

export function RingBar({ pct, size = 64, stroke = 7, color = 'var(--f-accent)', children, track }: { pct: number; size?: number; stroke?: number; color?: string; children?: ReactNode; track?: string }) {
  const r = (size - stroke) / 2;
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} stroke={track ?? `color-mix(in srgb, ${color} 20%, transparent)`} />
        <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} stroke={color} strokeLinecap="round"
          initial={{ pathLength: 0 }} animate={{ pathLength: Math.min(1, Math.max(0, pct)) }} transition={{ duration: 1, ease: [.23, 1, .32, 1] }} opacity={pct > 0 ? 1 : 0} />
      </svg>
      <span className="relative">{children}</span>
    </span>
  );
}

/** Two stacked waves, 200 wide per period, drawn at y = 0. Scrolled by planner.css. */
export const WAVE = 'M0 0 C25 -7 75 -7 100 0 S175 7 200 0 S275 -7 300 0 S375 7 400 0 S475 -7 500 0 S575 7 600 0 V400 H0 Z';

/** A flower that opens as `bloom` goes 0 to 1: a closed bud, then petals unfolding one by one. */
export function Flower({ bloom, color, className }: { bloom: number; color: string; className?: string }) {
  const open = bloom >= 1;
  if (useRugged()) return <Torch lit={bloom} className={className} />;
  return (
    <svg viewBox="0 0 60 90" className={className} aria-hidden>
      <g className="pl-sway" style={{ transformOrigin: '30px 88px' }}>
        <path d="M30 88 C28 70 31 58 30 38" fill="none" stroke="#5d9b6c" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M30 72 C20 70 15 62 14 55 C24 56 29 63 30 72Z M30 64 C40 62 45 54 46 47 C36 48 31 55 30 64Z" fill="#74b283" />
        <g transform="translate(30 34)">
          {open && <motion.circle r="25" fill={color} initial={{ opacity: 0, scale: .4 }} animate={{ opacity: .22, scale: 1 }} transition={{ duration: .7 }} />}
          {Array.from({ length: 8 }, (_, i) => (
            <g key={i} transform={`rotate(${open ? i * 45 : (i - 3.5) * 5})`}>
              <motion.path d="M0 0 C-7 -6 -6 -17 0 -21 C6 -17 7 -6 0 0Z" fill={i % 2 ? color : `color-mix(in srgb, ${color} 70%, white)`}
                initial={false} animate={{ scale: open ? 1 : .42 + bloom * .3 }} transition={{ type: 'spring', stiffness: 170, damping: 11, delay: open ? i * .035 : 0 }} style={{ originX: .5, originY: 1 }} />
            </g>
          ))}
          <motion.circle r="4.6" fill="#f6cf5a" initial={false} animate={{ scale: open ? 1 : 0 }} transition={{ type: 'spring', stiffness: 260, damping: 12, delay: open ? .28 : 0 }} />
        </g>
      </g>
    </svg>
  );
}

/** The Summit theme's flower: a coal in an iron brazier that burns up to a full flame as `lit` goes 0 to 1. */
function Torch({ lit, className }: { lit: number; className?: string }) {
  return (
    <svg viewBox="0 0 60 90" className={className} aria-hidden>
      <motion.g initial={false} animate={{ scale: lit >= 1 ? 1.15 : .3 + lit * .6 }} transition={{ type: 'spring', stiffness: 190, damping: 11 }} style={{ originX: .5, originY: 1 }}>
        <path className="pl-flame" d="M30 60 C8 53 14 34 22 24 C24 34 29 30 29 8 C44 22 52 48 30 60Z" fill="#f0641e" /><path className="pl-flame" d="M30 60 C17 55 20 44 26 37 C28 43 32 40 33 28 C42 38 43 54 30 60Z" fill="#ffc04a" style={{ '--t': '.55s' } as React.CSSProperties} />
      </motion.g>
      {lit >= 1 && [0, 1, 2, 3].map(i => <circle key={i} className="pl-ember" cx="30" cy="34" r="1.6" fill="#ff9a3c" style={{ '--t': `${1.8 + i * .4}s`, '--d': `${-i * .6}s`, '--x': `${(i % 2 ? 1 : -1) * (6 + i * 4)}px` } as React.CSSProperties} />)}
      <path d="M12 56 H48 L42 70 H18Z" fill="#39434c" /><path d="M10 54 H50 V59 H10Z" fill="#5a6772" /><path d="M27 70 H33 V86 H27Z M18 86 H42 V90 H18Z" fill="#39434c" />
    </svg>
  );
}

/** Paper pieces thrown up and out from the middle of the nearest positioned parent. */
export function Confetti({ colors = ['#f6cf5a', '#e07a98', '#4caf7d', '#3b9ed8', '#9b7fe0'], count = 26 }: { colors?: string[]; count?: number }) {
  const rugged = useRugged();
  if (rugged) colors = ['#ffc04a', '#ff8a2a', '#f0641e', '#fff0cf']; // sparks off steel
  return (
    <span className="pointer-events-none absolute left-1/2 top-1/2 z-20" aria-hidden>
      {Array.from({ length: count }, (_, i) => {
        const a = (i / count) * Math.PI * 2, d = 70 + ((i * 37) % 70);
        return <motion.i key={i} className={`absolute block rounded-[1px] ${rugged ? 'h-0.5 w-4' : 'h-2.5 w-1.5'}`} style={{ background: colors[i % colors.length] }}
          initial={{ x: 0, y: 0, opacity: 1, rotate: rugged ? (a * 180) / Math.PI : 0 }} animate={{ x: Math.cos(a) * d, y: [0, Math.sin(a) * d - 50, Math.sin(a) * d + 60], opacity: [1, 1, 0], rotate: rugged ? (a * 180) / Math.PI : 200 + i * 40 }}
          transition={{ duration: rugged ? .75 : 1.15, ease: 'easeOut' }} />;
      })}
    </span>
  );
}

/** Text saved when you leave the field, not on every key (each save redraws the page). */
export function SavedText({ value, onSave, rows, className, ...rest }: { value: string; onSave: (v: string) => void } & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'>) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const commit = () => { if (text !== value) onSave(text); };
  return rows
    ? <textarea {...rest} rows={rows} className={className} value={text} onChange={e => setText(e.target.value)} onBlur={commit} />
    : <input {...(rest as object)} className={className} value={text} onChange={e => setText(e.target.value)} onBlur={commit} onKeyDown={e => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />;
}

export const FACES = ['Rough', 'Low', 'Okay', 'Good', 'Great'];
const FACE_COLOR = ['#b9b4d6', '#a9c3dd', '#e3cf94', '#7dbb87', '#f0a878'];
/** A mood face, 1-5. Unpicked faces are faded. */
export function Face({ level, on = true, size = 34 }: { level: number; on?: boolean; size?: number }) {
  const mouth = ['M11 24 Q17 18 23 24', 'M12 23 Q17 20 22 23', 'M12 22 H22', 'M11 20 Q17 26 23 20', 'M10 19 Q17 29 24 19 Z'][level - 1];
  return (
    <svg viewBox="0 0 34 34" width={size} height={size} aria-hidden style={{ opacity: on ? 1 : .42, transition: 'opacity .2s' }}>
      <circle cx="17" cy="17" r="16" fill={FACE_COLOR[level - 1]} />
      <g fill="none" stroke="#23322f" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {level === 5 ? <path d="M9 14 Q11.5 11 14 14 M20 14 Q22.5 11 25 14" /> : <path d="M12 13.5 v.6 M22 13.5 v.6" strokeWidth="3" />}
        {level === 1 && <path d="M9 9.5 L14 11.5 M25 9.5 L20 11.5" />}
        <path d={mouth} fill={level === 5 ? '#23322f' : 'none'} />
      </g>
    </svg>
  );
}
