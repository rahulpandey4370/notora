import { Apple, BedDouble, BookOpen, Brain, Cookie, Droplets, Dumbbell, Flame, Footprints, HandHeart, Languages, Moon, NotebookPen, Phone, PhoneOff, Pill, ScanLine, Sparkles, Sprout, Sun, Target, Timer, Trash2, UtensilsCrossed, Wallet, Wind, type LucideIcon } from 'lucide-react';
import type { PlannerHabit } from '@/lib/types';

const ICONS: Record<string, LucideIcon> = {
  sun: Sun, phone: PhoneOff, call: Phone, protein: UtensilsCrossed, breathe: Wind, stretch: ScanLine, fruit: Apple, sugar: Cookie, language: Languages, kind: HandHeart, tidy: Trash2, money: Wallet, brain: Brain, bed: BedDouble, target: Target, book: BookOpen, walk: Footprints, gym: Dumbbell, plant: Sprout,
};
const BY_SOURCE: Partial<Record<PlannerHabit['source'], LucideIcon>> = { water: Droplets, supplements: Pill, steps: Footprints, gym: Dumbbell, food: UtensilsCrossed, journal: NotebookPen, sleep: Moon, pages: BookOpen, focus: Timer, tracker: Target };
/** A habit's icon: the one it was given, its source's, or a guess from its name. */
export function habitIcon(h: PlannerHabit): LucideIcon {
  if (h.icon && ICONS[h.icon]) return ICONS[h.icon];
  if (BY_SOURCE[h.source]) return BY_SOURCE[h.source]!;
  const n = h.name.toLowerCase();
  return /read|book|page/.test(n) ? BookOpen : /stretch|yoga|mobil/.test(n) ? ScanLine : /walk|run/.test(n) ? Footprints : /medit|breath/.test(n) ? Wind : /sleep|bed/.test(n) ? BedDouble : /cold|sweat/.test(n) ? Flame : Sparkles;
}

type Idea = Pick<PlannerHabit, 'name' | 'source' | 'icon' | 'part' | 'target' | 'days' | 'perWeek' | 'every'>;
const m = (name: string, icon: string, part?: PlannerHabit['part']): Idea => ({ name, icon, source: 'manual', ...(part ? { part } : {}) });
/** Habits to pick from. Small and concrete, so there is no doubt whether one was done. */
export const IDEAS: { group: string; list: Idea[] }[] = [
  { group: 'Morning', list: [m('Ten minutes of morning light', 'sun', 'morning'), m('Water before coffee', 'fruit', 'morning'), m('Make the bed', 'bed', 'morning'), m('No phone for the first 30 minutes', 'phone', 'morning'), m('Pick the one thing for today', 'target', 'morning')] },
  { group: 'Body', list: [{ name: 'Work out', source: 'gym', perWeek: 4 }, { name: 'Log your calories', source: 'food' }, m('Five minutes of mobility', 'stretch'), m('Walk after dinner', 'walk', 'evening'), m('Two servings of fruit', 'fruit'), m('No added sugar', 'sugar'), m('Cook at home', 'protein')] },
  { group: 'Mind', list: [{ name: 'An hour of deep work', source: 'focus', target: 60 }, m('Ten slow breaths', 'breathe'), m('Meditate ten minutes', 'brain'), m('Learn for twenty minutes', 'language'), { name: 'Read ten pages', source: 'pages', target: 10, part: 'evening' }] },
  { group: 'Life', list: [{ ...m('Water the plants', 'plant'), every: 3 }, m('Call someone you love', 'call'), m('Do one kind thing', 'kind'), m('Clear one surface', 'tidy'), m('Write down what you spent', 'money', 'evening')] },
  { group: 'Evening', list: [m('Phone away by ten', 'phone', 'evening'), m('Kitchen closed by nine', 'protein', 'evening'), m('Set out tomorrow’s clothes', 'tidy', 'evening'), m('Lights out by eleven', 'bed', 'evening'), { name: 'Write in your journal', source: 'journal', part: 'evening' }] },
];
