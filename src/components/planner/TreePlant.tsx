'use client';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { PlannerGift } from '@/lib/types';
import { climbStage, treeStage } from '@/lib/planner';
import { moonOn, moonPath, skyAt, type SunTimes } from '@/lib/sky';
import { Confetti, useRugged } from './bits';
import { Summit } from './Summit';

type Branch = { angle: number; len: number; w: number; depth: number; kids: Branch[]; leaves: { x: number; y: number; r: number; s: number; c: number }[]; t: number };
const DEPTH = 6;

/** The same tree every time: a fixed seed, so growing shows more of one tree, not a new one. */
function plant(): Branch {
  let seed = 41;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const make = (depth: number, angle: number, len: number, w: number): Branch => {
    const n = depth >= DEPTH ? 0 : depth === 0 ? 3 : 2;
    const spread = depth === 0 ? 38 : 27;
    return {
      angle, len, w, depth, t: rnd(),
      kids: Array.from({ length: n }, (_, i) => make(depth + 1, (i - (n - 1) / 2) * spread * (n === 2 ? 1.75 : 1) + (rnd() - .5) * 18, len * (depth === 0 ? .62 : .76 + rnd() * .1), w * .66)),
      leaves: depth < 4 ? [] : Array.from({ length: depth === DEPTH ? 4 : 2 }, () => ({ x: (rnd() - .5) * 20, y: -len * rnd() - 2, r: rnd() * 360, s: .75 + rnd() * .7, c: Math.floor(rnd() * 3) })),
    };
  };
  return make(0, 0, 84, 17);
}

const SEASONS = {
  winter: { leaf: ['#5f9c8c', '#7db7a4', '#a5d0c0'], bloom: '#eef7ff', falls: '#ffffff', ground: ['#c9dcd9', '#a9c6c1'] },
  spring: { leaf: ['#6db36a', '#8cc97f', '#b2dd98'], bloom: '#f6a9c4', falls: '#f9bfd3', ground: ['#a5cf8e', '#82b673'] },
  summer: { leaf: ['#3f8f56', '#57a866', '#7cc07a'], bloom: '#ffd873', falls: '#8cc97f', ground: ['#8fc17d', '#6aa564'] },
  autumn: { leaf: ['#d9843b', '#e6a344', '#c9593a'], bloom: '#ffd873', falls: '#e08b3f', ground: ['#cbb377', '#a99158'] },
} as const;
const seasonOf = (month: number) => (month <= 1 || month === 11 ? 'winter' : month <= 4 ? 'spring' : month <= 8 ? 'summer' : 'autumn');

const vars = (v: Record<string, string>) => v as CSSProperties;

function BranchSvg({ b, grown, leaf, bloom }: { b: Branch; grown: number; leaf: readonly string[]; bloom: string | null }) {
  const s = Math.max(0, Math.min(1, grown - b.depth)); // each level opens once the one below is nearly out
  const tuft = Math.max(0, Math.min(1, b.depth + 2 - grown));
  const bend = (b.t - .5) * b.len * .3;
  return (
    <g transform={`rotate(${b.angle.toFixed(1)})`}>
      <g className={b.depth > 0 && b.depth < 5 ? 'pl-sway' : undefined} style={vars({ '--a': `${(.5 + b.depth * .55).toFixed(2)}deg`, '--t': `${(3.4 + b.t * 2.6).toFixed(2)}s`, '--d': `${(-b.t * 5).toFixed(2)}s` })}>
        <g className="pl-grow" style={{ transform: `scale(${s.toFixed(3)})` }}>
          <path d={`M${-b.w / 2} 2 Q${bend - b.w * .36} ${-b.len / 2} ${-b.w * .33} ${-b.len} L${b.w * .33} ${-b.len} Q${bend + b.w * .36} ${-b.len / 2} ${b.w / 2} 2Z`} fill={b.depth < 2 ? 'url(#pl-bark)' : '#8a6446'} />
          {b.leaves.map((l, i) => (
            <g key={i} transform={`translate(${l.x.toFixed(1)} ${l.y.toFixed(1)}) rotate(${l.r.toFixed(0)}) scale(${l.s.toFixed(2)})`}>
              {bloom && i === 0 && b.t > .45
                ? <g fill={bloom}>{[0, 72, 144, 216, 288].map(r => <ellipse key={r} cy="-4" rx="2.8" ry="4" transform={`rotate(${r})`} />)}<circle r="1.8" fill="#f2b33d" /></g>
                : <path d="M0 8 C-7 3 -6 -5 0 -10 C6 -5 7 3 0 8Z" fill={leaf[l.c]} />}
            </g>
          ))}
          {/* Young growth: the tip carries leaves until its own branches are out, so a small tree is never bare. */}
          {b.depth < 4 && tuft > 0 && <g className="pl-grow" style={{ transform: `translate(0, ${-b.len}px) scale(${(tuft * (1.9 - b.depth * .2)).toFixed(3)})` }}>{[-78, 74, -36, 38, 0].map((r, i) => <path key={r} d="M0 0 C-9 -6 -8 -18 0 -25 C8 -18 9 -6 0 0Z" transform={`rotate(${r})`} fill={leaf[i % 3]} />)}</g>}
          <g transform={`translate(0 ${-b.len + 1})`}>{b.kids.map((k, i) => <BranchSvg key={i} b={k} grown={grown} leaf={leaf} bloom={bloom} />)}</g>
        </g>
      </g>
    </g>
  );
}

const spot = (i: number, n: number) => ({ x: ((i * 73) % 97) / 97 * n, d: ((i * 31) % 50) / 10 });

/**
 * The year as a living scene. The tree grows with goal progress, the light follows the clock, leaves follow the
 * season, and every new thing done today (`pulse`) shakes a few leaves loose. An earned gift drops to the grass.
 */
export function TreeScene({ pct, pulse, gifts, now, sun, onClaim, children }: { sun: SunTimes; pct: number; pulse: number; gifts: PlannerGift[]; now: Date; onClaim: (g: PlannerGift) => void; children: ReactNode }) {
  const tree = useMemo(plant, []), rugged = useRugged();
  const ref = useRef<HTMLDivElement>(null);
  const [burst, setBurst] = useState(0);
  const [opening, setOpening] = useState<string | null>(null);
  const last = useRef(pulse), timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => { if (pulse > last.current) setBurst(b => b + 1); last.current = pulse; }, [pulse]);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => { el.dataset.off = String(!e.isIntersecting); });
    io.observe(el); return () => io.disconnect();
  }, []);

  const hour = now.getHours() + now.getMinutes() / 60;
  const sky = skyAt(hour, sun, rugged), night = sky.night > .5, season = SEASONS[seasonOf(now.getMonth())];
  const full = Math.min(1, pct), blooming = full >= .7;
  const grown = 1.3 + full * (DEPTH - .3); // a sapling even at 0, every twig out at 1
  // The sun climbs from behind the hills at sunrise and sinks behind them at sunset; the moon takes the hours between.
  const day = (hour - sun.rise) / (sun.set - sun.rise), dark = ((hour - sun.set + 24) % 24) / (24 - sun.set + sun.rise);
  const at = (t: number) => ({ x: 385 + t * 385, y: 262 - Math.sin(Math.max(-.12, Math.min(1.12, t)) * Math.PI) * 196 });
  const sunAt = at(day), moonAt = at(dark), sunUp = day > -.12 && day < 1.12, moonUp = dark > .02 && dark < .98 && (day < 0 || day > 1);
  const low = Math.max(0, 1 - Math.sin(Math.max(0, Math.min(1, day)) * Math.PI) * 2.2); // 1 at the horizon, 0 once it is well up
  const moon = moonOn(now), dim = (1 - .58 * Math.max(sky.night, sky.dark && !rugged ? .6 : 0)).toFixed(2);
  const gift = gifts[0], stage = rugged ? climbStage(full) : treeStage(full), box = rugged ? ['#8a5a2b', '#a87139', '#2b2f33'] : ['#e8604f', '#f27a69', '#ffe3a8'];

  const claim = () => { if (!gift || opening) return; setOpening(gift.id); timer.current = setTimeout(() => { onClaim(gift); setOpening(null); }, 1300); };

  return (
    <div ref={ref} className="pl-scene" style={{ background: `linear-gradient(${sky.colors.join(',')})` }}>
      <svg viewBox="0 0 800 360" preserveAspectRatio="xMaxYMax slice" className={`absolute inset-x-0 bottom-0 -z-10 w-full overflow-visible sm:h-full ${rugged ? 'h-[290px]' : 'h-[330px]'}`} aria-hidden>
        <defs>
          <linearGradient id="pl-bark" x1="0" x2="1"><stop stopColor="#6d4a30" /><stop offset=".55" stopColor="#93694a" /><stop offset="1" stopColor="#7a5439" /></linearGradient>
          <radialGradient id="pl-glow"><stop stopColor={low > .4 ? '#ffd9a0' : '#fff3c4'} stopOpacity=".9" /><stop offset="1" stopColor="#ffc27a" stopOpacity="0" /></radialGradient>
          <radialGradient id="pl-moonglow"><stop stopColor="#dfe9ff" stopOpacity=".55" /><stop offset="1" stopColor="#dfe9ff" stopOpacity="0" /></radialGradient>
          <radialGradient id="pl-haze"><stop stopColor="#ffb46b" stopOpacity=".85" /><stop offset="1" stopColor="#ff8f70" stopOpacity="0" /></radialGradient>
          <linearGradient id="pl-sun" x1="0" x2="0" y1="0" y2="1"><stop stopColor={low > .4 ? '#ffe7a3' : '#fff6cf'} /><stop offset="1" stopColor={low > .4 ? '#ff9d5c' : '#ffe08a'} /></linearGradient>
          <clipPath id="pl-above"><path d="M-900 -900 H1700 V236 H800 C660 262 540 240 390 262 C260 282 140 246 0 292 H-900Z" /></clipPath>
        </defs>
        {sky.night > 0 && <g opacity={sky.night}>{Array.from({ length: 38 }, (_, i) => <circle key={i} className="pl-star" cx={(i * .7549 % 1) * 800} cy={(i * .5698 % 1) * 190} r={i % 5 ? 1 : 1.8} fill="#fff" style={vars({ '--d': `${-spot(i, 1).d}s` })} />)}
          <path className="pl-shoot" d="M640 30 l-54 22" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" /></g>}
        <path d={Array.from({ length: 25 }, (_, i) => { const p = at(i / 24); return `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`; }).join(' ')} fill="none" stroke="#fff" strokeWidth="1.2" strokeDasharray="1 7" strokeLinecap="round" opacity=".55" />
        {low > 0 && sunUp && <ellipse cx={sunAt.x} cy="262" rx="250" ry="66" fill="url(#pl-haze)" opacity={low} />}
        <g clipPath="url(#pl-above)">
          {sunUp && <g transform={`translate(${sunAt.x.toFixed(1)} ${sunAt.y.toFixed(1)})`}>
            <circle r="92" fill="url(#pl-glow)" />
            {!rugged && <g className="pl-rays" stroke={low > .4 ? '#ffd08a' : '#fff1b8'} strokeWidth="2.6" strokeLinecap="round" opacity=".75">{Array.from({ length: 12 }, (_, i) => <path key={i} d={`M0 ${i % 2 ? -34 : -32} V${i % 2 ? -41 : -48}`} transform={`rotate(${i * 30})`} />)}</g>}
            <circle r="24" fill="url(#pl-sun)" />
          </g>}
          {moonUp && <g transform={`translate(${moonAt.x.toFixed(1)} ${moonAt.y.toFixed(1)})`}>
            <circle r="78" fill="url(#pl-moonglow)" opacity={.35 + moon.lit * .65} /><circle r="22" fill="#33466b" />
            <g transform="rotate(-18)"><path d={moonPath(moon.phase, 22)} fill="#f4f6ff" /><g fill="#c3cde6" opacity=".45"><circle cx="8" cy="-7" r="4" /><circle cx="-7" cy="-3" r="3" /><circle cx="3" cy="9" r="5" /><circle cx="-9" cy="9" r="2.2" /></g></g>
          </g>}
        </g>
        {low > 0 && sunUp && [0, 1, 2, 3].map(i => <g key={i} className="pl-bird" style={vars({ '--t': `${26 + i * 3}s`, '--d': `${-i * 1.7 - 9}s` })}><path d={`M${i * 17} ${104 + (i % 2) * 11} q4 -6 8 0 q4 -6 8 0`} fill="none" stroke={sky.dark ? '#2b2745' : '#4d5a78'} strokeWidth="1.8" strokeLinecap="round" /></g>)}
        {!night && [0, 1, 2].map(i => (
          <g key={i} className="pl-cloud" style={vars({ '--t': `${70 + i * 26}s`, '--d': `${-20 - i * 34}s` })} fill={rugged ? '#b4c0c9' : '#fff'} opacity={(.75 - i * .15) * (rugged ? .45 : 1)}>
            <g transform={`translate(0 ${44 + i * 36}) scale(${1 - i * .2})`}><ellipse cx="50" cy="20" rx="50" ry="14" /><circle cx="38" cy="12" r="17" /><circle cx="62" cy="9" r="21" /></g>
          </g>
        ))}
        {rugged ? <Summit full={full} pulse={pulse} burst={burst} night={night} dim={dim} crates={gifts.length} snowing={season === SEASONS.winter} /> : <>
        <path d="M0 292 C140 246 260 282 390 262 C540 240 660 262 800 236 V360 H0Z" fill={season.ground[1]} opacity=".55" style={{ filter: `brightness(${dim})` }} />
        <path d="M0 322 C170 290 330 326 480 306 C620 288 720 312 800 298 V360 H0Z" fill={season.ground[0]} style={{ filter: `brightness(${dim})` }} />

        <g transform="translate(400 0)" style={{ filter: night ? 'brightness(.78)' : undefined }}>
          <ellipse cx="200" cy="322" rx={40 + full * 90} ry="9" fill="#000" opacity=".16" />
          <g className={gift && !opening ? 'pl-shake' : undefined}>
            <g transform="translate(200 324)"><g className="pl-grow" style={{ transform: `scale(${(.55 + full * .45).toFixed(3)})` }}><BranchSvg b={tree} grown={grown} leaf={season.leaf} bloom={blooming ? season.bloom : null} /></g></g>
            {gifts.slice(1, 5).map((g, i) => (
              <g key={g.id} transform={`translate(${[140, 262, 176, 232][i]} ${[150, 146, 118, 176][i]})`}><g className="pl-sway" style={vars({ '--a': '9deg', '--t': '1.6s', '--d': `${-i * .4}s` })}>
                <path d="M0 0 V16" stroke="#fff" strokeWidth="1.2" /><rect x="-9" y="16" width="18" height="16" rx="3" fill="#e8604f" /><path d="M0 16 V32 M-9 22 H9" stroke="#ffe3a8" strokeWidth="2.6" />
              </g></g>
            ))}
          </g>
          {Array.from({ length: 11 }, (_, i) => <path key={i} className="pl-sway" d={`M${40 + i * 31} 338 q-3 -10 -7 -16 M${40 + i * 31} 338 q1 -12 3 -20 M${40 + i * 31} 338 q5 -8 9 -12`} fill="none" stroke={season.ground[1]} strokeWidth="2.4" strokeLinecap="round"
            style={{ ...vars({ '--a': '3deg', '--t': `${2.2 + (i % 4) * .5}s`, '--d': `${-i * .3}s` }), transformBox: 'fill-box', transformOrigin: 'bottom' }} />)}
          {(blooming || full > .35) && Array.from({ length: blooming ? 12 : 5 }, (_, i) => (
            <g key={i} transform={`translate(${110 + (i * 53) % 190} ${64 + (i * 29) % 70})`}><path className="pl-fall" d="M0 4 C-4 1 -3 -3 0 -5 C3 -3 4 1 0 4Z" fill={season.falls} style={vars({ '--t': `${7 + (i % 5) * 1.6}s`, '--d': `${-i * 1.3}s`, '--x': `${(i % 2 ? 1 : -1) * (30 + (i * 17) % 60)}px` })} /></g>
          ))}
          {night && Array.from({ length: 12 }, (_, i) => <g key={i} transform={`translate(${30 + (i * 61) % 340} ${210 + (i * 37) % 100})`}><circle className="pl-fly" r="2.3" fill="#fff2a0" style={{ ...vars({ '--t': `${4 + (i % 4)}s`, '--d': `${-i * .9}s`, '--x': `${(i % 2 ? 1 : -1) * 26}px` }), filter: 'drop-shadow(0 0 5px #ffe96b)' }} /></g>)}
          <AnimatePresence>
            {burst > 0 && (
              <motion.g key={burst} initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: .5, delay: 1.5 }}>
                {Array.from({ length: 18 }, (_, i) => {
                  const a = (i / 18) * Math.PI * 2;
                  return <motion.path key={i} d="M0 7 C-6 3 -5 -4 0 -8 C5 -4 6 3 0 7Z" fill={i % 4 ? season.leaf[i % 3] : season.bloom}
                    initial={{ x: 200, y: 160, scale: 0, rotate: 0 }} animate={{ x: 200 + Math.cos(a) * (80 + (i % 4) * 22), y: [160, 150 + Math.sin(a) * 90, 260 + (i % 5) * 14], scale: 1.1, rotate: 180 + i * 50 }} transition={{ duration: 1.9, ease: 'easeOut' }} />;
                })}
              </motion.g>
            )}
          </AnimatePresence>
        </g>
        </>}
      </svg>

      {/* Keeps the words readable over every sky. */}
      <div className="absolute inset-0 -z-10" style={{ background: `linear-gradient(100deg, ${sky.dark ? 'rgb(14 18 48 / .55)' : 'rgb(255 255 255 / .42)'}, transparent 58%)` }} aria-hidden />
      {children}

      <p className="absolute bottom-3 right-4 inline-block rounded-full bg-black/35 px-3 py-1 text-xs font-semibold text-white first-letter:uppercase backdrop-blur" role="img" aria-label={`${rugged ? 'You are at' : 'Your tree is a'} ${stage}: ${Math.round(full * 100)}% of this week and month's goals`}>
        {stage} · {Math.round(full * 100)}% of week &amp; month goals
      </p>

      <div aria-live="polite">
        <AnimatePresence>
          {gift && (
            <motion.div key={gift.id} className="z-10 flex max-sm:mx-5 sm:absolute sm:bottom-12 sm:right-4 sm:max-w-[260px] lg:left-[36%] lg:right-auto items-center gap-3 rounded-3xl bg-[var(--f-card)] p-3 pr-4 text-[var(--f-ink)] shadow-2xl"
              initial={{ y: -240, rotate: -14, opacity: 0 }} animate={{ y: 0, rotate: 0, opacity: 1 }} exit={{ opacity: 0, scale: .7, y: 20 }} transition={{ type: 'spring', stiffness: 130, damping: 10, delay: .8 }}>
              <span className="relative h-14 w-14 shrink-0" aria-hidden>
                <svg viewBox="0 0 56 56" className="h-full w-full overflow-visible">
                  <rect x="8" y="24" width="40" height="28" rx={rugged ? 2 : 5} fill={box[0]} /><path d="M28 24 V52" stroke={box[2]} strokeWidth="7" />
                  <motion.g animate={opening ? { y: -26, rotate: -28, opacity: 0 } : { y: 0, rotate: 0 }} transition={{ duration: .6 }}>
                    <rect x="4" y="15" width="48" height="12" rx={rugged ? 2 : 4} fill={box[1]} /><path d="M28 15 V27" stroke={box[2]} strokeWidth="7" />{!rugged && <path d="M28 15 C18 2 8 10 28 15 C38 2 48 10 28 15Z" fill="#ffe3a8" />}
                  </motion.g>
                </svg>
                {opening && <Confetti />}
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold leading-snug">{gift.text}</span>
                <button type="button" className="f-pill f-pill-primary mt-2 text-sm" onClick={claim} disabled={!!opening}>{opening ? 'Enjoy it!' : 'Claim your treat'}</button>
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {/* On a phone the tree or the mountain gets its own room under the words. */}
      <div className={`sm:hidden ${rugged ? 'h-[270px]' : 'h-[310px]'}`} aria-hidden />
    </div>
  );
}
