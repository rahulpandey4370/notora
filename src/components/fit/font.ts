import { Caveat, Newsreader } from 'next/font/google';

/** Display serif for the Logs page (same face as FinWise split). */
export const fitSerif = Newsreader({ subsets: ['latin'], style: ['normal', 'italic'], variable: '--font-fit-serif' });

/** Handwriting for the Planner's written lines. */
export const handFont = Caveat({ subsets: ['latin'], variable: '--font-hand' });
