'use client';
import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Gift } from 'lucide-react';
import type { TreeStage } from '@/lib/planner';
import type { PlannerGift as GiftType } from '@/lib/types';
import { treeStage } from '@/lib/planner';

/** Growth stages: seed → sprout → sapling → tree → blooming. */
export function TreeSvg({ stage, fruit }: { stage: TreeStage; fruit: number }) {
  const canopy = stage === 'seed' || stage === 'sprout' ? 0 : stage === 'sapling' ? 1 : 2;
  return (
    <svg viewBox="0 0 200 220" className="h-full w-full" aria-hidden>
      <ellipse cx="100" cy="205" rx="70" ry="10" fill="var(--f-line)" opacity=".6" />
      {stage === 'seed' && <ellipse cx="100" cy="190" rx="14" ry="10" fill="#c08552" />}
      {stage !== 'seed' && (
        <>
          <motion.path d={stage === 'sprout' ? 'M100 190 C98 170 98 160 100 148' : 'M100 195 C96 160 96 130 100 90'}
            fill="none" stroke="#8a5a2b" strokeWidth={stage === 'sprout' ? 5 : 9} strokeLinecap="round"
            initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: .8, ease: 'easeOut' }} />
          {canopy > 0 && (
            <>
              <motion.path d="M100 150 C80 140 70 128 66 112" fill="none" stroke="#8a5a2b" strokeWidth={5} strokeLinecap="round" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: .3 }} />
              <motion.path d="M100 150 C122 138 132 126 136 110" fill="none" stroke="#8a5a2b" strokeWidth={5} strokeLinecap="round" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: .3 }} />
              <circle cx="100" cy="86" r={canopy === 1 ? 34 : 48} fill="#4caf50" />
              <circle cx="66" cy="112" r={canopy === 1 ? 20 : 32} fill="#66bb6a" />
              <circle cx="136" cy="110" r={canopy === 1 ? 20 : 32} fill="#66bb6a" />
              {stage === 'blooming' && (
                <>
                  <circle cx="82" cy="72" r="7" fill="#f48fb1" /><circle cx="118" cy="68" r="7" fill="#f48fb1" />
                  <circle cx="100" cy="52" r="6" fill="#f8bbd0" /><circle cx="60" cy="104" r="6" fill="#f48fb1" />
                  <circle cx="142" cy="102" r="6" fill="#f8bbd0" />
                </>
              )}
              {/* Earned gifts hang as fruit; each is one unclaimed reward. */}
              {Array.from({ length: Math.min(fruit, 6) }).map((_, i) => (
                <circle key={i} cx={[82, 118, 100, 64, 138, 100][i]} cy={[96, 92, 112, 122, 120, 66][i]} r="6" fill="#e8604f" stroke="#fff" strokeWidth="2" />
              ))}
            </>
          )}
          {stage === 'sprout' && <path d="M100 148 C90 136 84 132 76 130 M100 148 C112 134 120 130 128 128" fill="none" stroke="#4caf50" strokeWidth="4" strokeLinecap="round" />}
        </>
      )}
    </svg>
  );
}

export function TreePlant({ pct, gifts, onClaim }: { pct: number; gifts: GiftType[]; onClaim: (g: GiftType) => void }) {
  const [falling, setFalling] = useState<GiftType | null>(null);
  const stage = treeStage(pct);
  const shaking = gifts.length > 0;

  useEffect(() => {
    if (!shaking || falling) return;
    const t = setTimeout(() => setFalling(gifts[0]), 900);
    return () => clearTimeout(t);
  }, [shaking, gifts, falling]);

  return (
    <div className="relative flex flex-col items-center" aria-live="polite">
      <motion.div
        className="h-56 w-52 sm:h-64 sm:w-60"
        animate={shaking ? { rotate: [0, -3.5, 3.5, -3, 3, -1.5, 0], x: [0, -3, 3, -2, 2, 0] } : { rotate: [0, 1.2, 0, -1.2, 0] }}
        transition={shaking ? { duration: 1.1, repeat: Infinity, repeatDelay: 1.4, ease: 'easeInOut' } : { duration: 6, repeat: Infinity, ease: 'easeInOut' }}
      >
        <TreeSvg stage={stage} fruit={gifts.length} />
      </motion.div>
      <p className="f-muted mt-1 text-sm capitalize">{stage} · {Math.round(Math.min(pct, 1) * 100)}% of this week &amp; month’s goals</p>
      <AnimatePresence>
        {falling && (
          <motion.div
            key={falling.id}
            initial={{ y: -120, rotate: 0, opacity: 0 }}
            animate={{ y: 8, rotate: 12, opacity: 1 }}
            exit={{ opacity: 0, scale: .9 }}
            transition={{ type: 'spring', stiffness: 120, damping: 16, delay: .15 }}
            className="absolute top-16 flex flex-col items-center"
          >
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--f-coral)] text-white shadow-xl">
              <Gift className="h-8 w-8" aria-hidden />
            </span>
            <span className="mt-2 max-w-[220px] text-center text-sm font-semibold">{falling.text}</span>
            <button type="button" className="f-pill f-pill-primary mt-2 px-4 py-1.5 text-sm" onClick={() => { onClaim(falling); setFalling(null); }}>
              Claim your treat
            </button>
          </motion.div>
        )}
      </AnimatePresence>
      {gifts.length > 0 && !falling && (
        <p className="mt-2 text-sm font-semibold text-[var(--f-coral)]" role="status">🎁 A gift is ready — shake complete!</p>
      )}
    </div>
  );
}
