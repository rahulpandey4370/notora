'use client';
import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { format } from 'date-fns';
import { Flame, Leaf, MapPin, Moon, Mountain, Sparkles, Sunrise, Sunset } from 'lucide-react';
import { PLANNER_YEAR, fmtTime, overallProgress, unclaimedGifts } from '@/lib/planner';
import { dayProgress, daysBetween } from '@/lib/planner-habits';
import { doneOn, pastOpen, tasksOn } from '@/lib/task-status';
import { TYPICAL_SUN, drive, greeting, moonOn, motivate, skyAt, sunTimes } from '@/lib/sky';
import type { Ctx } from './ctx';
import { BlurIn, RingBar, Roll, SavedText, useRugged } from './bits';
import { TreeScene } from './TreePlant';

const span = (h: number) => { const m = Math.max(1, Math.round(h * 60)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };

/** The sky over your tree right now, a greeting, and a line about how today is going. */
export function Hero({ ctx }: { ctx: Ctx }) {
  const { data, planner, book, today, now, save } = ctx, rugged = useRugged();
  const [asking, setAsking] = useState(''); // what the location button last said
  const pct = useMemo(() => overallProgress(data, today), [data, today]), gifts = useMemo(() => unclaimedGifts(data), [data]);
  const hour = now.getHours() + now.getMinutes() / 60, real = planner.place ? sunTimes(planner.place, now) : null, sun = real ?? TYPICAL_SUN;
  const sky = skyAt(hour, sun, rugged), dark = sky.dark, moon = moonOn(now);
  const dayPct = dayProgress(data, book, today), c = book.count(today), past = pastOpen(data.tasks, now);
  const pulse = c.done + tasksOn(data.tasks, today).filter(t => doneOn(t, today)).length + (planner.supplementLog?.[today]?.length ?? 0);
  const year = Number(today.slice(0, 4)), dayNo = daysBetween(`${year}-01-01`, today), yearPct = (dayNo + 1) / daysBetween(`${year}-01-01`, `${year + 1}-01-01`);
  const toGo = daysBetween(today, `${PLANNER_YEAR}-01-01`);
  const line = (rugged ? drive : motivate)(sky.part, { hour, pct: dayPct, kept: book.state(today) === 'done', streak: book.streak, habitsLeft: c.due - c.done, late: past.overdue.length + past.yesterday.length, word: planner.yearWord, day: dayNo });
  const next = hour < sun.rise ? `Sunrise in ${span(sun.rise - hour)}` : hour < sun.set ? `Sunset in ${span(sun.set - hour)}` : '';

  const locate = () => {
    if (!navigator.geolocation) { setAsking('This browser can’t share a location.'); return; }
    setAsking('Finding your sky…');
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      const place = { lat: Math.round(coords.latitude * 10) / 10, lon: Math.round(coords.longitude * 10) / 10 };
      save({ place }); setAsking(sunTimes(place, new Date()) ? '' : 'No sunrise or sunset there today.');
    }, () => setAsking('Location wasn’t shared, so the sky uses typical times.'), { timeout: 15000, maximumAge: 36e5 });
  };

  return (
    <TreeScene pct={pct} pulse={pulse} gifts={gifts} now={now} sun={sun} onClaim={g => save({ gifts: planner.gifts.map(x => (x.id === g.id ? { ...x, claimedAt: new Date().toISOString() } : x)) })}>
      <div className={`min-h-[720px] p-5 sm:min-h-[480px] sm:p-7 ${dark ? 'text-white' : 'text-[#12302c]'}`}>
        <p className="font-semibold"><BlurIn text={format(now, 'EEEE, d MMMM')} /></p>
        <div role="group" aria-label="Planner theme" className="absolute right-2 top-2 z-10 flex rounded-full bg-black/30 sm:right-4 sm:top-4 sm:p-1 text-white backdrop-blur">
          {([['garden', 'Garden', Leaf], ['summit', 'Summit', Mountain]] as const).map(([id, name, Icon]) => { const on = (id === 'summit') === rugged; return (
            <button key={id} type="button" aria-label={`${name} theme`} title={name} aria-pressed={on} onClick={() => save({ theme: id })} className="relative flex h-11 w-11 items-center justify-center rounded-full">
              {on && <motion.span layoutId="planner-theme" className="absolute inset-0 rounded-full bg-white" transition={{ type: 'spring', stiffness: 380, damping: 28 }} />}
              <Icon className={`relative h-5 w-5 ${on ? 'text-[#12302c]' : ''}`} aria-hidden />
            </button>); })}
        </div>
        <h1 className="fit-display mt-4 text-[2.6rem] sm:mt-1 font-medium sm:text-6xl">
          <BlurIn text={`${greeting(hour)},`} key={greeting(hour)} />
          <SavedText aria-label="Your name" className="fit-display block w-full max-w-[9em] bg-transparent italic outline-none placeholder:text-current placeholder:opacity-40 focus:border-b focus:border-current" maxLength={20} placeholder="your name" value={planner.callMe ?? ''} onSave={v => save({ callMe: v.trim() || undefined })} />
        </h1>
        <div className="mt-2 min-h-[3.4rem] max-w-[21rem] sm:max-w-[25rem]" aria-live="polite"><AnimatePresence initial={false}><motion.p key={line} className="pl-hand text-[1.55rem] leading-tight" initial={{ opacity: 0, y: 10, filter: 'blur(6px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ duration: .7, delay: .5 }}>{line}</motion.p></AnimatePresence></div>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-semibold">
          {real && <><span className="flex items-center gap-1.5"><Sunrise className="h-4 w-4" aria-hidden /><span className="sr-only">Sunrise</span>{fmtTime(Math.round(sun.rise * 60))}</span><span className="flex items-center gap-1.5"><Sunset className="h-4 w-4" aria-hidden /><span className="sr-only">Sunset</span>{fmtTime(Math.round(sun.set * 60))}</span></>}
          <span className="flex items-center gap-1.5"><Moon className="h-4 w-4" aria-hidden />{moon.name}, {Math.round(moon.lit * 100)}% lit</span>
          {real && next && <span className="font-normal">{next}</span>}
        </div>
        <button type="button" onClick={locate} className="-ml-1 flex min-h-11 items-center gap-1.5 px-1 text-left text-xs font-medium underline decoration-current/40 underline-offset-4"><MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden /><span aria-live="polite">{asking || (real ? 'Update location' : 'Show sunrise and sunset where I am')}</span></button>

        <div className="mt-2 flex items-center gap-4">
          <RingBar pct={dayPct} size={78} stroke={8} color={rugged ? '#ff8a2a' : dark ? '#fff' : '#12605a'} track={dark ? 'rgb(255 255 255 / .28)' : 'rgb(255 255 255 / .6)'}><b><Roll value={`${Math.round(dayPct * 100)}%`} /></b></RingBar>
          <div className="text-sm font-medium"><p>of today done</p><p className="mt-1 flex items-center gap-3"><span className="flex items-center gap-1"><Flame className="h-4 w-4" aria-hidden />{book.streak} day streak</span><span className="flex items-center gap-1"><Sparkles className="h-4 w-4" aria-hidden />{data.userStats.xp} XP</span></p></div>
        </div>
        <div className="mt-4 flex max-w-[21rem] items-end gap-6">
          <div className="w-40 shrink-0">
            <div className="h-2 overflow-hidden rounded-full bg-white/45" role="img" aria-label={`${Math.round(yearPct * 100)}% of ${year} gone`}><motion.div className={`h-full rounded-full ${rugged ? 'bg-[#ff8a2a]' : dark ? 'bg-white' : 'bg-[#12605a]'}`} initial={{ width: 0 }} animate={{ width: `${yearPct * 100}%` }} transition={{ duration: 1.4, ease: [.23, 1, .32, 1], delay: .3 }} /></div>
            <p className="mt-1 text-xs font-medium">{Math.round(yearPct * 100)}% of {year}{toGo > 0 ? `, ${toGo} days to ${PLANNER_YEAR}` : ''}</p>
          </div>
          <label className="min-w-0 flex-1 text-xs font-medium">Word of the year<SavedText className="fit-display block w-full bg-transparent text-2xl italic outline-none placeholder:text-current placeholder:opacity-50 focus:border-b focus:border-current" maxLength={24} placeholder="Choose one" value={planner.yearWord ?? ''} onSave={v => save({ yearWord: v.trim() || undefined })} /></label>
        </div>
      </div>
    </TreeScene>
  );
}
