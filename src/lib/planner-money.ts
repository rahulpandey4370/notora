// The Planner's money page. Pure; checked by `npx tsx src/lib/planner-day.check.ts`. Months are 'yyyy-MM'.
import type { MoneyEntry, PlannerMoney } from '@/lib/types';

export const startMoney = (): PlannerMoney => ({
  jar: { name: 'Rainy day', goal: 100000, saved: 0 }, entries: [], noSpend: [],
  budgets: ['Home', 'Food', 'Travel', 'Fun', 'Health'].map(name => ({ name, limit: 0 })),
});
export function monthMoney(m: PlannerMoney, ym: string) {
  const mine = m.entries.filter(e => e.date.startsWith(ym)), sum = (l: MoneyEntry[]) => l.reduce((s, e) => s + e.amount, 0);
  const into = sum(mine.filter(e => !e.category)), out = sum(mine.filter(e => e.category));
  const spent = new Map<string, number>();
  for (const e of mine) if (e.category) spent.set(e.category, (spent.get(e.category) ?? 0) + e.amount);
  return { into, out, left: into - out, spent, entries: mine };
}
/** Spending on a day clears its no-spend mark. */
export const addEntry = (m: PlannerMoney, e: MoneyEntry): PlannerMoney => ({ ...m, entries: [...m.entries, e], noSpend: e.category ? m.noSpend.filter(d => d !== e.date) : m.noSpend });
export const spentOn = (m: PlannerMoney, day: string) => m.entries.some(e => e.category && e.date === day);
/** Mark a day no-spend, or take it back. A day with spending can't be marked. */
export const toggleNoSpend = (m: PlannerMoney, day: string): PlannerMoney =>
  m.noSpend.includes(day) ? { ...m, noSpend: m.noSpend.filter(d => d !== day) } : spentOn(m, day) ? m : { ...m, noSpend: [...m.noSpend, day] };
/** Move money in or out of the jar; it never goes below 0. */
export const fillJar = (m: PlannerMoney, by: number): PlannerMoney => ({ ...m, jar: { ...m.jar, saved: Math.max(0, m.jar.saved + by) } });
