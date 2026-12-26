'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Loader2, RefreshCw, Watch } from 'lucide-react';
import { useFitbit } from '@/components/fit/FitbitChip';
import { cn } from '@/lib/utils';

/** Fitbit in the top bar, on every page but the demo. Nothing while it isn't connected. */
export default function FitbitNav() {
  return usePathname().startsWith('/showcase') ? null : <Connected />;
}

function Connected() {
  const { status, busy, ago, sync } = useFitbit();
  if (!status || status.state === 'disconnected') return null;
  return <FitbitPill reconnect={status.state === 'reconnect'} busy={busy} ago={ago} onSync={sync} />;
}

/** A watch icon that opens to "synced 5 min ago" on hover, keyboard focus or a first tap; a click while open syncs. */
export function FitbitPill({ reconnect, busy, ago, onSync }: { reconnect: boolean; busy: boolean; ago: string; onSync: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);
  const show = (on: boolean) => { clearTimeout(timer.current); setOpen(on); };
  /** A tap has no "leave", so it closes by itself. */
  const showBriefly = () => { show(true); timer.current = setTimeout(() => setOpen(false), 5000); };

  const wide = open || busy;
  const short = ago.replace(/ seconds?/, ' sec').replace(/ minutes?/, ' min').replace(/ hours?/, ' hr');
  const label = reconnect ? 'Reconnect Fitbit' : busy ? 'Syncing Fitbit' : `Fitbit synced ${ago}. Sync now`;
  return (
    <button type="button" aria-label={label} aria-busy={busy} title={label}
      className={cn('inline-flex h-11 min-w-11 items-center justify-center rounded-md border border-input bg-background px-3 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 md:h-10 md:min-w-10', reconnect && 'border-destructive/60 text-destructive')}
      onPointerEnter={e => e.pointerType === 'mouse' && show(true)} onPointerLeave={e => e.pointerType === 'mouse' && show(false)}
      onFocus={e => e.currentTarget.matches(':focus-visible') && show(true)} onBlur={() => show(false)}
      onClick={() => {
        if (busy) return;
        if (!open) return showBriefly();
        if (reconnect) { window.location.href = '/api/health/connect'; return; }
        void onSync();
      }}>
      <Watch className="h-[1.1rem] w-[1.1rem] shrink-0" aria-hidden />
      <span className={cn('grid transition-[grid-template-columns,opacity] duration-300 ease-out motion-reduce:transition-none', wide ? 'grid-cols-[1fr] opacity-100' : 'grid-cols-[0fr] opacity-0')} aria-hidden>
        <span className="flex min-w-0 items-center gap-1.5 overflow-hidden whitespace-nowrap">
          <span className="pl-2">{reconnect ? 'Reconnect' : busy ? 'Syncing…' : <><span className="hidden md:inline">Fitbit · </span>{short}</>}</span>
          {!reconnect && (busy ? <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5 shrink-0" />)}
        </span>
      </span>
    </button>
  );
}
