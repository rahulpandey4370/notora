'use client';
import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { BringToFront, Image as ImageIcon, Minus, Plus, RotateCw, Shuffle, StickyNote, Trash2, Type } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import type { BoardItem } from '@/lib/types';
import { deleteProgressPhoto, progressPhotoUrls, uploadProgressPhoto } from '@/lib/progress-photos';
import { downscale } from '@/components/fit/LogSheet';
import type { Ctx } from './ctx';
import { Card, Title } from './bits';

const STICKERS = ['⭐', '❤️', '🌙', '☀️', '✈️', '🏔️', '🌴', '🏋️', '📚', '💍', '🏡', '🚗', '🎧', '📷', '💸', '🧘', '🐶', '👑'];
const PAPERS = ['#fde68a', '#fbcfe8', '#bfdbfe', '#bbf7d0', '#ddd6fe', '#fed7aa'];
const SCENES = { sea: 'By the sea', peak: 'A mountain', city: 'A new city', forest: 'Into the forest', dunes: 'Desert sunrise', lights: 'Northern lights' } as const;
type Scene = keyof typeof SCENES;

/** Little postcards, so the board has pictures before you add your own. */
function Postcard({ scene }: { scene: Scene }) {
  const art: Record<Scene, React.ReactNode> = {
    sea: <><path d="M0 0H100V46H0Z" fill="#9ed8ee" /><circle cx="76" cy="17" r="9" fill="#ffe08a" /><path d="M0 44H100V80H0Z" fill="#2f9bc1" /><path d="M0 62 Q25 54 50 62 T100 60V80H0Z" fill="#f6dfae" /><path d="M33 44V20L48 44Z" fill="#fff" /><path d="M31 44V26L22 44Z" fill="#f38b6b" /><path d="M20 46H50L45 52H25Z" fill="#7b4a2f" /></>,
    peak: <><path d="M0 0H100V80H0Z" fill="#d6c7ee" /><path d="M0 66L30 26L46 48L66 14L100 64V80H0Z" fill="#7f78b4" /><path d="M66 14L78 32L70 30L64 38L58 28Z M30 26L38 37L30 35L23 36Z" fill="#fff" /><path d="M0 70Q50 56 100 70V80H0Z" fill="#6fa57e" /></>,
    city: <><path d="M0 0H100V80H0Z" fill="#23305e" /><circle cx="78" cy="16" r="7" fill="#fdf3c7" /><path d="M6 80V42H20V80Z M24 80V24H40V80Z M46 80V50H60V80Z M64 80V32H76V80Z M80 80V46H96V80Z" fill="#101a3d" /><path d="M28 30H31V34H28Z M34 38H37V42H34Z M28 48H31V52H28Z M10 48H13V52H10Z M68 38H71V42H68Z M68 54H71V58H68Z M50 56H53V60H50Z M85 52H88V56H85Z M34 60H37V64H34Z" fill="#ffd36b" /></>,
    forest: <><path d="M0 0H100V80H0Z" fill="#cfe9dc" /><path d="M0 52Q40 36 100 50V80H0Z" fill="#83bb98" /><path d="M20 22L34 58H6Z M50 12L68 62H32Z M80 24L94 60H66Z" fill="#2f6e54" /><path d="M0 62Q50 54 100 64V80H0Z" fill="#255642" /></>,
    dunes: <><path d="M0 0H100V80H0Z" fill="#fbc493" /><circle cx="50" cy="34" r="14" fill="#fff0c0" /><path d="M0 50Q30 28 62 50T100 44V80H0Z" fill="#e08a55" /><path d="M0 66Q40 46 100 62V80H0Z" fill="#b95e3b" /></>,
    lights: <><path d="M0 0H100V80H0Z" fill="#0d1b3e" /><path d="M8 0Q26 26 12 56L30 54Q40 24 26 0Z" fill="#5ff0b8" opacity=".55" /><path d="M46 0Q62 22 50 54L72 52Q82 22 66 0Z" fill="#9a8bff" opacity=".55" /><path d="M0 60L24 46L46 60L72 42L100 60V80H0Z" fill="#070f26" /></>,
  };
  return <svg viewBox="0 0 100 80" className="block w-full" aria-hidden>{art[scene]}</svg>;
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const nameOf = (i: BoardItem) => (i.kind === 'scene' ? `Postcard: ${i.text}` : i.kind === 'photo' ? `Photo: ${i.text || 'untitled'}` : i.kind === 'tape' ? 'Tape' : `${i.kind === 'word' ? 'Word' : i.kind === 'note' ? 'Note' : 'Sticker'}: ${i.text}`);

/** A corkboard for the year: drag things anywhere, tilt them, stack them. */
export function VisionBoard({ ctx }: { ctx: Ctx }) {
  const { planner, save, demo } = ctx, items = planner.board ?? [], board = useRef<HTMLDivElement>(null), file = useRef<HTMLInputElement>(null);
  const [sel, setSel] = useState<string | null>(null), [drag, setDrag] = useState<{ id: string; x: number; y: number; dx: number; dy: number } | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({}), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  // The upload finishes later, so it must add to the board as it is by then.
  const live = useRef({ items, save }); live.current = { items, save };
  const put = (board: BoardItem[]) => save({ board });
  const change = (id: string, p: Partial<BoardItem>) => put(items.map(i => (i.id === id ? { ...i, ...p } : i)));
  const make = (kind: BoardItem['kind'], size: number, more: Partial<BoardItem> = {}): BoardItem => { const n = live.current.items.length; return { id: uuidv4(), kind, x: 26 + (n * 23) % 50, y: 28 + (n * 17) % 44, rot: ((n * 5) % 11) - 5, size, ...more }; };
  const add = (i: BoardItem) => { live.current.save({ board: [...live.current.items, i] }); setSel(i.id); };
  const on = items.find(i => i.id === sel);

  // Links to private photos last ten minutes, so they are asked for when the board opens or a photo is added.
  const wanted = items.flatMap(i => (i.path && !urls[i.path] ? [i.path] : [])).join('|');
  useEffect(() => { if (demo || !wanted) return; let gone = false; progressPhotoUrls(wanted.split('|')).then(r => { if (!gone) setUrls(u => ({ ...u, ...r })); }).catch(() => setMsg('Couldn’t load your photos. Reload to try again.')); return () => { gone = true; }; }, [wanted, demo]);

  const upload = async (f: File) => {
    setBusy(true); setMsg('');
    try {
      const pic = await downscale(f), r = demo ? { ok: true as const, path: `demo/${uuidv4()}` } : await uploadProgressPhoto(pic);
      if (!r.ok) setMsg(r.error); else { setUrls(u => ({ ...u, [r.path]: pic })); add(make('photo', 22, { path: r.path, text: '' })); }
    } catch (e) { setMsg(e instanceof Error ? e.message : 'That photo didn’t upload. Try again.'); }
    setBusy(false);
  };
  const remove = (i: BoardItem) => { put(items.filter(x => x.id !== i.id)); setSel(null); if (i.path && !demo) void deleteProgressPhoto(i.path).catch(() => {}); };
  /** A first board from what you've already told the Planner: your word, your goals, a few postcards. */
  const start = () => {
    const goals = (planner.yearGoals ?? []).slice(0, 3);
    put([
      ...(['peak', 'sea', 'dunes'] as const).map((s, i) => ({ id: uuidv4(), kind: 'scene' as const, x: [17, 48, 82][i], y: [30, 27, 31][i], rot: [-5, 3, 5][i], size: 21, color: s, text: SCENES[s] })),
      { id: uuidv4(), kind: 'word', x: 50, y: 62, rot: -2, size: 34, text: planner.yearWord ?? '2027' },
      ...goals.map((g, i) => ({ id: uuidv4(), kind: 'note' as const, x: [18, 50, 82][i], y: [73, 84, 73][i], rot: [4, -2, -4][i], size: 17, text: g.title, color: PAPERS[i] })),
      { id: uuidv4(), kind: 'sticker', x: 32, y: 17, rot: 8, size: 6, text: '⭐' }, { id: uuidv4(), kind: 'sticker', x: 67, y: 45, rot: -8, size: 6, text: '🏋️' },
    ]);
  };
  const shuffle = () => { const n = items.length, cols = Math.ceil(Math.sqrt(n * 1.6)), order = [...items.keys()].sort(() => Math.random() - .5), rows = Math.ceil(n / cols); put(items.map((i, k) => ({ ...i, x: clamp(((order[k] % cols) + .5) / cols * 92 + 4 + (Math.random() - .5) * 6, 8, 92), y: clamp((Math.floor(order[k] / cols) + .5) / rows * 84 + 8 + (Math.random() - .5) * 6, 12, 88), rot: Math.round((Math.random() - .5) * 14) }))); };
  const at = (e: React.PointerEvent) => { const b = board.current!.getBoundingClientRect(); return { x: ((e.clientX - b.left) / b.width) * 100, y: ((e.clientY - b.top) / b.height) * 100 }; };

  const face = (i: BoardItem) => {
    if (i.kind === 'scene') return <div className="pl-photo"><Postcard scene={(i.color as Scene) in SCENES ? (i.color as Scene) : 'peak'} /><p className="pl-hand truncate pt-[4%] text-center" style={{ fontSize: '2.1cqw', lineHeight: 1.3 }}>{i.text}</p></div>;
    if (i.kind === 'photo') return <div className="pl-photo">{urls[i.path!] ? <img src={urls[i.path!]} alt={i.text || 'Your photo'} draggable={false} className="block aspect-[5/4] w-full object-cover" /> : <div className="aspect-[5/4] w-full animate-pulse bg-black/10" />}<p className="pl-hand truncate pt-[4%] text-center" style={{ fontSize: '2.1cqw', lineHeight: 1.3, minHeight: '1.3em' }}>{i.text}</p></div>;
    if (i.kind === 'note') return <div className="pl-hand flex aspect-square items-center justify-center p-[9%] text-center text-[#2a2a33] shadow-lg" style={{ background: i.color, fontSize: '2.2cqw', lineHeight: 1.15, borderRadius: '2px 2px 14px 2px' }}>{i.text}</div>;
    if (i.kind === 'word') return <div className="fit-display text-center italic" style={{ fontSize: `${i.size * .2}cqw`, lineHeight: 1 }}>{i.text}</div>;
    if (i.kind === 'tape') return <div className="opacity-80" style={{ height: '2.6cqw', background: `repeating-linear-gradient(45deg, ${i.color} 0 8px, color-mix(in srgb, ${i.color} 70%, #fff) 8px 16px)` }} />;
    return <div className="text-center" style={{ fontSize: `${i.size * .8}cqw`, lineHeight: 1.1, filter: 'drop-shadow(0 3px 3px rgb(0 0 0 / .25))' }}>{i.text}</div>;
  };

  return (
    <Card label="Vision board">
      <Title icon={ImageIcon} color="#e07a98" hint={items.length ? 'Drag anything. Tap it to edit, tilt or stack.' : 'What should 2027 look like?'} right={items.length > 1 && <button type="button" className="f-pill px-4 text-sm" onClick={shuffle}><Shuffle className="h-4 w-4" aria-hidden />Shuffle</button>}>Vision board</Title>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="f-pill f-pill-primary px-4 text-sm" disabled={busy} onClick={() => file.current?.click()}><ImageIcon className="h-4 w-4" aria-hidden />{busy ? 'Adding…' : 'Photo'}</button><input ref={file} type="file" accept="image/*" hidden onChange={e => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ''; }} />
        <button type="button" className="f-pill px-4 text-sm" onClick={() => add(make('note', 16, { text: 'Write here', color: PAPERS[items.length % PAPERS.length] }))}><StickyNote className="h-4 w-4" aria-hidden />Note</button>
        <button type="button" className="f-pill px-4 text-sm" onClick={() => add(make('word', 26, { text: planner.yearWord ?? 'Begin' }))}><Type className="h-4 w-4" aria-hidden />Word</button>
        <button type="button" className="f-pill px-4 text-sm" onClick={() => add(make('tape', 14, { color: PAPERS[(items.length + 1) % PAPERS.length] }))}>Tape</button>
        <select className="f-input !w-auto text-sm" aria-label="Add a postcard" value="" onChange={e => { const s = e.target.value as Scene; if (s) add(make('scene', 21, { color: s, text: SCENES[s] })); }}><option value="">Postcard…</option>{Object.entries(SCENES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      </div>
      <div className="f-scroll-x mt-2 flex overflow-x-auto">{STICKERS.map(s => <button key={s} type="button" className="pl-mini shrink-0 text-2xl transition-transform hover:scale-125" aria-label={`Add sticker ${s}`} onClick={() => add(make('sticker', 6, { text: s }))}>{s}</button>)}</div>
      {msg && <p className="mt-2 text-sm font-medium text-[var(--f-coral)]" role="alert">{msg}</p>}

      <div className="mt-1 flex min-h-12 flex-wrap items-center gap-2">
        {on ? <>
          {on.kind !== 'tape' && on.kind !== 'sticker' && <input key={on.id} className="f-input !w-auto min-w-[10rem] flex-1" aria-label={on.kind === 'photo' || on.kind === 'scene' ? 'Caption' : 'Text'} placeholder="Caption" maxLength={80} defaultValue={on.text ?? ''} onBlur={e => e.target.value !== (on.text ?? '') && change(on.id, { text: e.target.value })} onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()} />}
          {(on.kind === 'note' || on.kind === 'tape') && PAPERS.map((c, i) => <button key={c} type="button" className="flex h-11 w-7 items-center justify-center" aria-label={`Colour ${i + 1}`} aria-pressed={on.color === c} onClick={() => change(on.id, { color: c })}><span className={`h-6 w-6 rounded-full border border-black/20 ${on.color === c ? 'ring-2 ring-[var(--f-accent)]' : ''}`} style={{ background: c }} /></button>)}
          <button type="button" className="f-icon-btn pl-mini" aria-label="Smaller" onClick={() => change(on.id, { size: Math.max(4, on.size * .87) })}><Minus className="h-4 w-4" aria-hidden /></button><button type="button" className="f-icon-btn pl-mini" aria-label="Bigger" onClick={() => change(on.id, { size: Math.min(60, on.size * 1.15) })}><Plus className="h-4 w-4" aria-hidden /></button>
          <button type="button" className="f-icon-btn pl-mini" aria-label="Tilt" onClick={() => change(on.id, { rot: on.rot >= 12 ? -12 : on.rot + 4 })}><RotateCw className="h-4 w-4" aria-hidden /></button><button type="button" className="f-icon-btn pl-mini" aria-label="Bring to front" onClick={() => put([...items.filter(x => x.id !== on.id), on])}><BringToFront className="h-4 w-4" aria-hidden /></button>
          <button type="button" className="f-icon-btn pl-mini" aria-label={on.kind === 'photo' ? 'Delete photo' : 'Delete'} onClick={() => remove(on)}><Trash2 className="h-4 w-4" aria-hidden /></button>
        </> : <p className="f-muted text-sm">{items.length ? 'Tap something on the board to change it.' : ''}</p>}
      </div>
      <div className="mt-3 overflow-x-auto rounded-3xl">
        <div ref={board} className="pl-board relative aspect-[16/10] min-w-[640px] overflow-hidden rounded-3xl" style={{ containerType: 'inline-size' }} onPointerDown={e => e.target === e.currentTarget && setSel(null)}>
          {!items.length && <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center"><p className="fit-display text-3xl">An empty wall, a whole year.</p><button type="button" className="f-pill f-pill-primary px-6" onClick={start}>Start with my goals</button></div>}
          {items.map(i => { const d = drag?.id === i.id ? drag : null; return (
            <motion.button key={i.id} type="button" aria-label={`${nameOf(i)}. Arrow keys move it`} aria-pressed={sel === i.id} className={`absolute cursor-grab touch-none select-none rounded-sm ${sel === i.id ? 'outline outline-2 outline-offset-4 outline-[var(--f-accent)]' : ''}`}
              style={{ width: `${i.size}%`, x: '-50%', y: '-50%' }} initial={{ left: `${i.x}%`, top: `${i.y}%`, scale: .4, opacity: 0, rotate: i.rot + 20 }} animate={{ left: `${d ? d.x : i.x}%`, top: `${d ? d.y : i.y}%`, rotate: d ? 0 : i.rot, scale: d ? 1.07 : 1, opacity: 1 }} transition={d ? { duration: 0, scale: { duration: .15 }, rotate: { duration: .15 } } : { type: 'spring', stiffness: 170, damping: 19 }}
              onPointerDown={e => { const p = at(e); e.currentTarget.setPointerCapture(e.pointerId); setSel(i.id); setDrag({ id: i.id, x: i.x, y: i.y, dx: p.x - i.x, dy: p.y - i.y }); }}
              onPointerMove={e => { if (d) { const p = at(e); setDrag({ ...d, x: clamp(p.x - d.dx, 3, 97), y: clamp(p.y - d.dy, 4, 96) }); } }}
              onPointerUp={() => { if (d && (d.x !== i.x || d.y !== i.y)) change(i.id, { x: Math.round(d.x * 10) / 10, y: Math.round(d.y * 10) / 10 }); setDrag(null); }} onPointerCancel={() => setDrag(null)} onFocus={() => setSel(i.id)}
              onKeyDown={e => { const by = { ArrowUp: [0, -2], ArrowDown: [0, 2], ArrowLeft: [-2, 0], ArrowRight: [2, 0] }[e.key]; if (by) { e.preventDefault(); change(i.id, { x: clamp(i.x + by[0], 3, 97), y: clamp(i.y + by[1], 4, 96) }); } else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(i); } }}>{face(i)}</motion.button>); })}
        </div>
      </div>
    </Card>
  );
}
