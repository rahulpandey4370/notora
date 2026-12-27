'use client';

import { createContext, useState, useCallback, useContext, type ReactNode, useEffect } from 'react';
import { useToast } from '@/hooks/use-toast';
import type { AppData, PlannerState, User } from '@/lib/types';
import { v4 as uuidv4 } from 'uuid';
import { format, subDays } from 'date-fns';

const demoUser: User = {
  username: 'Demo User',
  email: 'demo@example.com',
  avatarUrl: 'https://placehold.co/100x100/A9A9A9/FFFFFF.png?text=D',
};

/** 60 days of believable fitness data for the showcase Logs page (deterministic: no Math.random). */
function demoFitness(): Pick<AppData, 'logTrackers' | 'fitnessProfile' | 'fitnessDays' | 'fitbitWorkouts'> {
  const today = new Date();
  const days = Array.from({ length: 60 }, (_, i) => ({ i, date: format(subDays(today, 59 - i), 'yyyy-MM-dd') }));
  const wave = (i: number, a: number, b = 1) => Math.sin(i * 1.7 * b) * a + Math.cos(i * 0.9 * b) * a * 0.5;
  const series = (id: string, fn: (i: number) => number | null) =>
    days.flatMap(({ i, date }) => { const v = fn(i); return v == null ? [] : [{ id: `${id}-${date}`, date, value: v }]; });
  const todayYmd = days[59].date;
  return {
    fitnessProfile: { sex: 'male', birthYear: today.getFullYear() - 31, heightCm: 176 },
    logTrackers: [
      { id: 'demo-weight', name: 'Weight', unit: 'kg', goal: 85, logs: series('w', i => (i % 3 === 2 ? null : Math.round((95 - i * 0.045 + wave(i, 0.35)) * 10) / 10)) },
      { id: 'demo-steps', name: 'Steps', unit: 'steps', goal: 10000, healthMetric: 'steps', logs: series('fitbit-steps', i => Math.round(9000 + wave(i, 2600, 1.3))) },
      { id: 'demo-protein', name: 'Protein Intake', unit: 'g', goal: 150, logs: series('p', i => (i === 59 ? null : Math.round(125 + wave(i, 22, 0.7)))) },
      { id: 'demo-intake', name: 'Daily Calorie Intake', unit: 'kcal', goal: 2200, logs: series('c', i => (i === 59 ? null : Math.round(2150 + wave(i, 280, 1.1)))) },
      { id: 'demo-burned', name: 'Calories Burned', unit: 'kcal', logs: [] },
      { id: 'demo-sleep', name: 'Sleep', unit: 'hours', goal: 8, healthMetric: 'sleep', logs: series('fitbit-sleep', i => Math.round((7 + wave(i, 0.7, 0.8)) * 10) / 10) },
      { id: 'demo-rhr', name: 'Resting heart rate', unit: 'bpm', goal: 60, healthMetric: 'restingHr', logs: series('fitbit-restingHr', i => Math.round(61 - i * 0.03 + wave(i, 1.5))) },
    ].map(t => (t.id === 'demo-protein' ? { ...t, logs: [...t.logs, { id: `auto-protein-${todayYmd}`, date: todayYmd, value: 54 }] }
      : t.id === 'demo-intake' ? { ...t, logs: [...t.logs, { id: `auto-intake-${todayYmd}`, date: todayYmd, value: 1180 }] } : t)) as AppData['logTrackers'],
    fitbitWorkouts: {
      [todayYmd]: [{ id: 'fw1', name: 'Morning walk', type: 'WALKING', minutes: 32, kcal: 150, distanceKm: 2.6, avgHr: 108, start: '07:10' }],
    },
    fitnessDays: {
      // A few earlier days, so "Same as yesterday" and the usual picks show up.
      ...Object.fromEntries([1, 2, 3, 4].map(back => [days[59 - back].date, {
        meals: [
          back % 2 ? { id: `pm-b${back}`, name: 'Oats with milk and banana', kcal: 360, proteinG: 14, carbsG: 58, fatG: 8, fiberG: 7, slot: 'breakfast' as const }
            : { id: `pm-b${back}`, name: '3 egg omelette, 2 toast', kcal: 420, proteinG: 26, carbsG: 30, fatG: 20, fiberG: 3, slot: 'breakfast' as const },
          { id: `pm-l${back}`, name: 'Steamed white rice, 150 g', kcal: 195, proteinG: 4, carbsG: 42, fatG: 0.5, fiberG: 0.6, slot: 'lunch' as const, foodId: 'demo-rice', grams: 150 },
          { id: `pm-d${back}`, name: 'Dal tadka, 1 katori', kcal: 220, proteinG: 11, carbsG: 26, fatG: 8, fiberG: 6, slot: 'lunch' as const },
          { id: `pm-s${back}`, name: 'Whey protein × 1 (33 g)', kcal: 130, proteinG: 26, carbsG: 3, fatG: 2, fiberG: 0, slot: 'eveningSnack' as const, foodId: 'demo-whey', grams: 33 },
          { id: `pm-n${back}`, name: 'Paneer bhurji, 2 rotis', kcal: 610, proteinG: 32, carbsG: 46, fatG: 32, fiberG: 7, slot: 'dinner' as const },
        ],
        activities: [],
      }])),
      [todayYmd]: {
        meals: [
          { id: 'dm1', name: 'Poha with peanuts, 1 plate', kcal: 380, proteinG: 10, carbsG: 58, fatG: 12, fiberG: 4, slot: 'breakfast' },
          { id: 'dm2', name: '2 rotis, dal, sabzi', kcal: 640, proteinG: 26, carbsG: 88, fatG: 20, fiberG: 14, slot: 'lunch' },
          { id: 'dm3', name: 'Greek yogurt, 150 g', kcal: 160, proteinG: 18, carbsG: 8, fatG: 6, fiberG: 0, slot: 'eveningSnack' },
        ],
        activities: [
          { id: 'da1', name: 'Evening walk', minutes: 40, kcal: 190, stepBased: true },
          { id: 'da2', name: 'Strength training', minutes: 45, kcal: 260, stepBased: false },
        ],
      },
    },
  };
}

/** A lived-in Planner for the showcase: habits with a missed day to cover, supplements, goals, reviews and a week of events. */
function demoPlanner(): PlannerState {
  const now = new Date();
  const ymd = (back: number) => format(subDays(now, back), 'yyyy-MM-dd');
  const monday = (now.getDay() + 6) % 7; // days since this week's Monday
  const at = (offset: number) => ymd(monday - offset);
  const past = Array.from({ length: 58 }, (_, i) => i + 1);
  return {
    goals: [
      { id: 'goal-water', kind: 'water', label: 'Water intake', weeklyTarget: 14000, monthlyTarget: 56000 },
      { id: 'goal-steps', kind: 'steps', label: 'Steps', weeklyTarget: 56000, monthlyTarget: 240000 },
      { id: 'goal-tasks', kind: 'tasks', label: 'Tasks done', weeklyTarget: 80, monthlyTarget: 80 },
      { id: 'goal-books', kind: 'books', label: 'Books finished', weeklyTarget: 1, monthlyTarget: 2 },
    ],
    gifts: [{ id: 'gift-1', period: 'month', periodKey: ymd(0).slice(0, 7), goalId: 'goal-books', text: 'A long lunch and a new novel' }],
    books: [
      { id: 'b1', title: 'Atomic Habits', author: 'James Clear', status: 'reading', startedAt: subDays(now, 9).toISOString() },
      { id: 'b2', title: 'Project Hail Mary', author: 'Andy Weir', status: 'finished', startedAt: subDays(now, 40).toISOString(), finishedAt: now.toISOString() },
      { id: 'b3', title: 'The Psychology of Money', author: 'Morgan Housel', status: 'finished', startedAt: subDays(now, 30).toISOString(), finishedAt: now.toISOString() },
    ],
    habits: [
      { id: 'habit-water', name: 'Drink water', color: '#3b9ed8', source: 'water' },
      { id: 'habit-supplements', name: 'Supplements', color: '#e0905a', source: 'supplements' },
      { id: 'habit-steps', name: 'Walk', color: '#4caf7d', source: 'steps', target: 8000 },
      { id: 'habit-read', name: 'Read before bed', color: '#9b7fe0', source: 'manual', part: 'evening' },
      { id: 'habit-stretch', name: 'Stretch', color: '#e07a98', source: 'manual', part: 'morning' },
    ],
    habitTicks: Object.fromEntries(past.filter(i => i !== 2).map(i => [ymd(i), [...(i % 6 ? ['habit-read'] : []), ...(i % 4 ? ['habit-stretch'] : [])]])),
    supplements: [
      { id: 's1', name: 'Vitamin D3', dose: '1 softgel', slot: 'morning', color: '#d8a93a', since: ymd(58), stock: 24 },
      { id: 's2', name: 'Omega 3', dose: '1 capsule', slot: 'morning', color: '#e0905a', since: ymd(58), stock: 4 },
      { id: 's3', name: 'Creatine', dose: '5 g', slot: 'midday', color: '#7c93c9', since: ymd(58) },
      { id: 's4', name: 'Magnesium', dose: '1 tablet', slot: 'night', color: '#9b7fe0', since: ymd(58), stock: 41 },
    ],
    supplementLog: { ...Object.fromEntries(past.filter(i => i !== 2).map(i => [ymd(i), i % 9 ? ['s1', 's2', 's3', 's4'] : ['s1', 's3']])), [ymd(0)]: ['s1'] },
    events: [
      { id: 'e1', title: 'Gym', date: at(-28), startMin: 420, endMin: 480, kind: 'event', repeat: [0, 2, 4] },
      { id: 'e2', title: 'Deep work', date: at(-28), startMin: 540, endMin: 660, kind: 'block', repeat: [0, 1, 2, 3, 4] },
      { id: 'e3', title: 'Team call', date: at(2), startMin: 630, endMin: 690, kind: 'event', doneOn: [at(2)] },
      { id: 'e4', title: 'Dentist', date: at(4), startMin: 960, endMin: 1020, kind: 'event' },
      { id: 'e5', title: 'Walk with Sam', date: ymd(0), startMin: 1050, endMin: 1110, kind: 'event' },
      { id: 'e6', title: 'Family dinner', date: at(6), startMin: 1170, endMin: 1290, kind: 'event' },
      { id: 'e7', title: 'Mum’s birthday', date: at(5), startMin: 0, endMin: 60, allDay: true, kind: 'event' },
    ],
    yearGoals: [
      { id: 'y1', title: 'Run a half marathon', area: 'Health', color: '#e07a98', type: 'milestones', due: ymd(-58), milestones: [{ id: 'm1', text: '5 km without stopping', done: true }, { id: 'm2', text: '10 km', done: true }, { id: 'm3', text: '16 km long run', done: false }, { id: 'm4', text: 'Race day', done: false }] },
      { id: 'y2', title: 'Save for a rainy day', area: 'Money', color: '#d8a93a', type: 'amount', current: 82000, target: 100000, unit: '₹' },
      { id: 'y3', title: 'Read on 200 nights', area: 'Mind', color: '#9b7fe0', type: 'habit', habitId: 'habit-read', target: 200, from: ymd(58) },
    ],
    days: {
      ...Object.fromEntries(past.slice(0, 30).map(i => [ymd(i), { mood: 3 + (i % 3) - (i % 5 === 0 ? 1 : 0), energy: 2 + (i % 4), focusMin: (i * 37) % 95, pages: (i * 7) % 24 }])),
      [ymd(1)]: { mood: 4, energy: 3, focusMin: 80, pages: 18, line: 'Rain on the roof, nowhere to be' },
      [ymd(3)]: { mood: 4, energy: 4, focusMin: 65, pages: 12, line: 'An honest talk over chai' },
      [ymd(0)]: { top3: [{ text: 'Finish the slides', done: true }, { text: 'Call the bank', done: false }, { text: '', done: false }] },
    },
    since: [{ id: 'q1', name: 'No scrolling in bed', since: ymd(6), best: 9 }, { id: 'q2', name: 'No sugar on weekdays', since: ymd(13), best: 13 }],
    yearWord: 'Steady',
    focusMap: { title: '2027 focus', areas: [
      { id: 'a1', text: 'Health', children: [{ id: 'a11', text: 'Half marathon', children: [{ id: 'a111', text: 'Shoes', children: [] }, { id: 'a112', text: 'Three runs a week', children: [] }] }, { id: 'a12', text: 'Sleep', children: [{ id: 'a121', text: 'Phone out of the room', children: [] }] }, { id: 'a13', text: 'Cook at home', children: [] }] },
      { id: 'a2', text: 'Work', children: [{ id: 'a21', text: 'Ship Notora 2', children: [] }] }, { id: 'a3', text: 'Money', children: [] }, { id: 'a4', text: 'Travel', children: [{ id: 'a41', text: 'Japan', children: [] }, { id: 'a42', text: 'Hampi', children: [] }] }, { id: 'a5', text: 'People', children: [] },
    ] },
    wheel: { Body: 6, Mind: 5, Work: 8, Money: 6, Love: 8, Family: 7, Fun: 4, Growth: 6 },
    glassMl: 250,
    money: {
      jar: { name: 'Rainy day', goal: 100000, saved: 82000 }, noSpend: [ymd(1), ymd(4), ymd(6)],
      budgets: [{ name: 'Home', limit: 30000 }, { name: 'Food', limit: 12000 }, { name: 'Travel', limit: 6000 }, { name: 'Fun', limit: 5000 }, { name: 'Health', limit: 4000 }],
      entries: [
        { id: 'c1', date: ymd(8), name: 'Salary', amount: 90000 }, { id: 'c2', date: ymd(7), name: 'Rent', amount: 28000, category: 'Home' }, { id: 'c3', date: ymd(5), name: 'Groceries', amount: 4200, category: 'Food' },
        { id: 'c4', date: ymd(3), name: 'Dinner out', amount: 1850, category: 'Fun' }, { id: 'c5', date: ymd(2), name: 'Train to Mysuru', amount: 940, category: 'Travel' }, { id: 'c6', date: ymd(0), name: 'Vegetables', amount: 380, category: 'Food' },
      ],
    },
  };
}

const getDefaultDemoData = (): AppData => {
 const fitness = demoFitness();
 return {
  ...fitness,
  planner: demoPlanner(),
  logTrackers: [...fitness.logTrackers, {
    id: 'demo-water', name: 'Water', unit: 'ml', goal: 2000,
    logs: Array.from({ length: 60 }, (_, i) => ({ id: `water-${i}`, date: format(subDays(new Date(), i), 'yyyy-MM-dd'), value: i === 0 ? 1250 : i === 2 ? 900 : i % 5 ? 2000 + (i % 3) * 250 : 1500 })),
  }],
  tasks: [
    {
      id: uuidv4(),
      title: 'Check out the Dashboard page',
      priority: 'Easy',
      type: 'single',
      completions: [format(new Date(), 'yyyy-MM-dd')],
      createdAt: new Date().toISOString(),
      date: new Date().toISOString(),
    },
    {
      id: uuidv4(),
      title: 'Explore the AI features on the Notes page',
      priority: 'Medium',
      type: 'single',
      completions: [],
      createdAt: new Date().toISOString(),
      date: new Date().toISOString(),
    },
    {
        id: uuidv4(),
        title: 'Try carrying this task forward',
        priority: 'Hard',
        type: 'single',
        completions: [],
        createdAt: subDays(new Date(), 1).toISOString(),
        date: subDays(new Date(), 1).toISOString(),
        carryForwardCount: 0,
    }
  ],
  noteBoards: [
    {
      id: 'board-1',
      title: 'Demo Board',
      notes: [
        { 
          id: 'note-1', 
          title: 'Welcome to the Showcase! ✨',
          content: 'This is a fully interactive demo. Feel free to add tasks, edit notes, and try the AI features. Your changes are temporary and will reset when you leave.',
          position: { x: 50, y: 50 }, 
          theme: 'yellow',
          history: { past: [], present: { title: 'Welcome to the Showcase! ✨', content: 'This is a fully interactive demo. Feel free to add tasks, edit notes, and try the AI features. Your changes are temporary and will reset when you leave.' }, future: [] }
        },
      ]
    }
  ],
  userStats: {
    xp: 125,
  },
  savedLinks: [
    {
        id: uuidv4(),
        url: 'https://react.dev/',
        title: 'React - A JavaScript library for building user interfaces',
        summary: 'The official website for the React JavaScript library. Learn about components, hooks, and more.',
        category: 'Article',
        dateAdded: new Date().toISOString(),
    }
  ],
  journalEntries: [
    {
        id: uuidv4(),
        date: new Date().toISOString(),
        content: `This is a sample journal entry for today. You can edit this or create new entries for any date. The editor supports Markdown for formatting!\n\n## Ideas\n- Build a cool new feature\n- Learn a new skill\n\n## Gratitude\nI'm grateful for the opportunity to learn and build things.`,
        mood: 'Happy',
    },
    {
        id: uuidv4(),
        date: subDays(new Date(), 1).toISOString(),
        content: `Yesterday was a bit challenging, but I pushed through.`,
        mood: 'Sad',
    }
  ],
 };
};


interface ShowcaseContextType {
  data: AppData | null;
  demoUser: User | null;
  handleDataChange: (newData: AppData) => void;
  toast: ReturnType<typeof useToast>['toast'];
}

const ShowcaseContext = createContext<ShowcaseContextType | undefined>(undefined);

export function ShowcaseProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    // Generate data on the client side only to prevent hydration errors
    setData(getDefaultDemoData());
  }, []);

  const handleDataChange = (newData: AppData) => {
    // In demo mode, we just update the local state. No data is saved.
    setData(newData);
  };

  return (
    <ShowcaseContext.Provider value={{ data, demoUser, handleDataChange, toast }}>
      {children}
    </ShowcaseContext.Provider>
  );
}

export function useShowcase() {
    const context = useContext(ShowcaseContext);
    if (context === undefined) {
      throw new Error('useShowcase must be used within a ShowcaseProvider');
    }
    return context;
  }
