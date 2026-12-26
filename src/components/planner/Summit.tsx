'use client';
import { type CSSProperties } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

const vars = (v: Record<string, string>) => v as CSSProperties;
const ROUTE: [number, number][] = [[520, 316], [566, 292], [538, 258], [588, 232], [566, 196], [606, 178], [597, 146], [618, 120], [632, 84]];
const LEGS = ROUTE.slice(1).map(([x, y], i) => Math.hypot(x - ROUTE[i][0], y - ROUTE[i][1])), LENGTH = LEGS.reduce((a, b) => a + b, 0);
const line = `M${ROUTE.map(p => p.join(' ')).join(' L')}`;

/** Where you are after climbing share `t` (0 to 1) of the route, and which way you face. */
function along(t: number) {
  let left = Math.min(1, Math.max(0, t)) * LENGTH, i = 0;
  while (i < LEGS.length - 1 && left > LEGS[i]) left -= LEGS[i++];
  const [a, b] = [ROUTE[i], ROUTE[i + 1]], k = left / LEGS[i];
  return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, face: b[0] < a[0] ? -1 : 1 };
}

const PINES = [[398, 330, 1], [420, 338, 1.35], [548, 342, .8], [574, 336, 1.15], [604, 344, .9], [668, 338, 1.1], [694, 344, 1.5], [728, 338, 1.15], [756, 344, 1.6], [786, 338, 1.25], [30, 338, 1.3], [66, 344, 1], [104, 338, 1.5], [150, 344, 1.1], [318, 344, 1.2], [352, 338, .9]];

/** The Summit scene's land: week and month goals move the climber up the route; each thing done today feeds the fire. */
export function Summit({ full, pulse, burst, night, dim, crates, snowing }: { full: number; pulse: number; burst: number; night: boolean; dim: string; crates: number; snowing: boolean }) {
  const me = along(full), top = full >= 1, fire = .75 + Math.min(8, pulse) * .09, shade = { filter: `brightness(${dim})` };
  return (
    <>
      <defs>
        <linearGradient id="pl-rock" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#74838f" /><stop offset="1" stopColor="#3b4751" /></linearGradient>
        <radialGradient id="pl-fire"><stop stopColor="#ff9a3c" stopOpacity=".6" /><stop offset="1" stopColor="#ff6a1f" stopOpacity="0" /></radialGradient>
        <linearGradient id="pl-beam" x1="0" x2="1"><stop stopColor="#fff1c2" stopOpacity=".7" /><stop offset="1" stopColor="#fff1c2" stopOpacity="0" /></linearGradient>
      </defs>
      <g style={shade}>
        <path d="M-60 300 L40 214 L92 250 L168 172 L222 226 L282 188 L348 246 L420 178 L470 220 L540 168 L640 236 L716 160 L770 206 L860 150 V360 H-60Z" fill="#647988" opacity=".6" />
        <path d="M-60 326 L30 268 L104 296 L196 236 L262 284 L338 250 L420 300 L520 262 L640 290 L740 232 L860 282 V360 H-60Z" fill="#4a5b67" opacity=".9" />
        <path d="M430 340 L500 262 L528 232 L560 176 L584 158 L606 112 L632 84 L652 104 L672 150 L700 176 L724 226 L760 262 L830 340Z" fill="url(#pl-rock)" />
        <path d="M632 84 L652 104 L672 150 L700 176 L724 226 L760 262 L830 340 H646 L660 268 L634 214 L648 164 L628 122Z" fill="#2b353e" opacity=".85" />
        <path d="M560 176 L574 206 L556 236 M606 178 L612 214 L592 252 L604 286 M700 176 L690 214 L712 250 M528 232 L522 268 L540 300" fill="none" stroke="#27313a" strokeWidth="2" strokeLinejoin="bevel" opacity=".6" />
        <path d="M632 84 L606 112 L588 150 L603 142 L612 158 L624 138 L628 122Z" fill="#e6edf2" /><path d="M632 84 L628 122 L642 160 L652 144 L664 164 L672 150 L652 104Z" fill="#a5b5c2" />
      </g>

      {/* the route: dotted ahead, solid behind you */}
      <path d={line} fill="none" stroke="#fff" strokeWidth="1.8" strokeDasharray="1 6" strokeLinecap="round" opacity=".75" />
      <path d={line} className="pl-route" pathLength={1} fill="none" stroke="#ff8a2a" strokeWidth="3" strokeLinejoin="round" style={{ strokeDasharray: `${full} 2` }} opacity={full > 0 ? 1 : 0} />
      {[.25, .5, .75].map(t => { const p = along(t), on = full >= t; return <g key={t} transform={`translate(${p.x} ${p.y})`}><path d="M-9 3 L0 -10 L9 3Z" fill={on ? '#ff8a2a' : '#1f2930'} stroke={on ? '#ffd2a1' : '#93a2ae'} strokeWidth="1.3" strokeLinejoin="round" /><path d="M-2.5 3 L0 -4 L2.5 3Z" fill={on ? '#fff0cf' : '#93a2ae'} /></g>; })}
      <g transform="translate(632 84)"><path d="M0 0 V-26" stroke={top ? '#fff' : '#c3ced6'} strokeWidth="2" strokeLinecap="round" /><path className="pl-flag" d="M0 -26 C8 -30 13 -21 23 -25 V-13 C13 -9 8 -18 0 -14Z" fill={top ? '#ff7a1a' : '#5f6e7a'} /></g>
      <g className="pl-climb" style={{ transform: `translate(${me.x.toFixed(1)}px, ${me.y.toFixed(1)}px)` }}>
        <g transform={`scale(${me.face * 1.25} 1.25)`}>
          {night && <path d="M5 -21 L62 -36 V-4Z" fill="url(#pl-beam)" />}
          <g className="pl-step" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path d="M0 -10 L5 -5 L4 0 M0 -10 L-3 -5 L-6 0" stroke="#11181d" strokeWidth="3" /><path d="M-1 -10 L1 -17" stroke="#ff7a1a" strokeWidth="6" /><path d="M-6 -11 L-4 -18" stroke="#1d5f7a" strokeWidth="5" />
            <path d="M2 -16 L9 -14 M9 -1 L9 -20 M5 -20 Q9 -22 13 -18" stroke="#e9eff3" strokeWidth="1.8" /><circle cx="3" cy="-22" r="3.6" fill="#d8a27a" /><path d="M-.8 -22.5 A3.9 3.9 0 0 1 6.8 -23Z" fill="#c8402c" />
          </g>
        </g>
      </g>

      <g style={shade}>
        <path d="M-60 336 C120 316 260 344 420 326 C560 314 690 336 860 322 V364 H-60Z" fill="#1f282f" />
        {PINES.map(([x, y, s], i) => <g key={i} transform={`translate(${x} ${y}) scale(${s})`}><path className="pl-sway" d="M0 -44 L8 -28 H4 L12 -14 H6 L15 2 H-15 L-6 -14 H-12 L-4 -28 H-8Z" fill={i % 3 ? '#131b20' : '#1a252b'} style={{ ...vars({ '--a': '.9deg', '--t': `${4 + (i % 4) * .7}s`, '--d': `${-i * .6}s` }), transformBox: 'fill-box', transformOrigin: 'bottom' }} /></g>)}
      </g>

      {/* camp */}
      <circle cx="488" cy="326" r={62 * fire} fill="url(#pl-fire)" className="pl-glow" opacity={night ? 1 : .55} />
      <path d="M432 336 L456 304 L480 336Z" fill="#8f4c18" /><path d="M456 304 L480 336 H466Z" fill="#5e3110" /><path d="M450 336 L456 314 L461 336Z" fill={night ? '#ffc36b' : '#20160d'} />
      {Array.from({ length: Math.min(4, crates) }, (_, i) => <g key={i} transform={`translate(${512 + (i % 2) * 17 + (i > 1 ? 4 : 0)} ${322 - (i > 1 ? 15 : 0)})`}><rect width="16" height="14" rx="1.5" fill="#8a5a2b" stroke="#4a2e13" strokeWidth="1.4" /><path d="M0 7 H16 M8 0 V14" stroke="#4a2e13" strokeWidth="1.4" /></g>)}
      <g transform="translate(488 338)">
        <path d="M-13 0 L12 -6 M13 0 L-12 -6" stroke="#4b2f1b" strokeWidth="5" strokeLinecap="round" />
        <g className="pl-grow" style={{ transform: `scale(${fire.toFixed(2)})` }}>
          <path className="pl-flame" d="M0 -3 C-15 -8 -10 -22 -4 -28 C-3 -21 1 -23 1 -38 C10 -28 16 -12 0 -3Z" fill="#ff6a1f" /><path className="pl-flame" d="M0 -3 C-9 -7 -6 -15 -2 -19 C-1 -15 2 -17 3 -25 C9 -17 9 -7 0 -3Z" fill="#ffc04a" style={vars({ '--t': '.55s' })} />
        </g>
        {Array.from({ length: 9 }, (_, i) => <circle key={i} className="pl-ember" r={1 + (i % 3) * .5} cy="-24" fill="#ffb052" style={vars({ '--t': `${2.4 + (i % 4) * .6}s`, '--d': `${-i * .5}s`, '--x': `${(i % 2 ? 1 : -1) * (6 + (i * 7) % 26)}px` })} />)}
      </g>
      {snowing && Array.from({ length: 18 }, (_, i) => <g key={i} transform={`translate(${390 + (i * 67) % 400} ${20 + (i * 41) % 90})`}><circle className="pl-fall" r={1.2 + (i % 3) * .5} fill="#fff" style={vars({ '--t': `${6 + (i % 5) * 1.4}s`, '--d': `${-i * 1.1}s`, '--x': `${-40 - (i * 13) % 50}px` })} /></g>)}

      <AnimatePresence>
        {burst > 0 && (
          <motion.g key={burst} initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: .4, delay: 1.1 }}>
            {Array.from({ length: 26 }, (_, i) => { const a = -Math.PI * (.12 + .76 * (i / 25)), d = 60 + (i * 37) % 90; return (
              <motion.circle key={i} r={1.4 + (i % 3) * .7} fill={['#fff0cf', '#ffb052', '#ff6a1f'][i % 3]} initial={{ cx: 488, cy: 318 }} animate={{ cx: 488 + Math.cos(a) * d, cy: [318, 318 + Math.sin(a) * d, 326 + Math.sin(a) * d * .5] }} transition={{ duration: 1.3, ease: 'easeOut' }} />); })}
          </motion.g>
        )}
      </AnimatePresence>
    </>
  );
}
