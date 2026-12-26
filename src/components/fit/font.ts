import { Barlow_Condensed, Caveat, Newsreader } from 'next/font/google';

/** Display serif for the Logs page (same face as FinWise split). */
export const fitSerif = Newsreader({ subsets: ['latin'], style: ['normal', 'italic'], variable: '--font-fit-serif' });

/** Handwriting for the Planner's written lines. */
export const handFont = Caveat({ subsets: ['latin'], variable: '--font-hand' });

/** Condensed headings for the Planner's Summit theme. */
export const ruggedFont = Barlow_Condensed({ subsets: ['latin'], weight: ['600', '700'], variable: '--font-rugged' });
