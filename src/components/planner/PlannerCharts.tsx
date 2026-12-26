'use client';
import { useMemo } from 'react';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { AppData } from '@/lib/types';
import { addDays, findTracker, valueOn } from '@/lib/fitness';
import { waterTracker } from '@/lib/planner';

const dayLabel = (ymd: string) => new Date(`${ymd}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' });

function Panel({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="f-card p-4">
      <h3 className="font-semibold">{title}</h3>
      {hint && <p className="f-muted text-xs">{hint}</p>}
      <div className="mt-2 h-52">{children}</div>
    </div>
  );
}

/** Visualisations from the same data the Planner already reads — last 14 days. */
export function PlannerCharts({ data, today }: { data: AppData; today: string }) {
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => addDays(today, i - 13)), [today]);
  const water = useMemo(() => {
    const t = waterTracker(data);
    return days.map(d => ({ day: dayLabel(d), ml: valueOn(t, d) ?? 0 }));
  }, [data, days]);
  const steps = useMemo(() => {
    const t = findTracker(data, 'steps');
    return days.map(d => ({ day: dayLabel(d), steps: valueOn(t, d) ?? 0 }));
  }, [data, days]);
  const weight = useMemo(() => {
    const t = findTracker(data, 'weight');
    return days.map(d => ({ day: dayLabel(d), kg: valueOn(t, d) ?? null }));
  }, [data, days]);
  const gym = useMemo(() => days.map(d => ({
    day: dayLabel(d),
    sessions: (data.fitnessDays?.[d]?.activities?.length ?? 0) + (data.fitbitWorkouts?.[d]?.length ?? 0),
  })), [data, days]);

  const chartProps = { data: [] as never[], margin: { top: 8, right: 8, bottom: 0, left: -16 } };
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Visualisations">
      <Panel title="💧 Water — last 14 days" hint="ml per day, from your Water tracker">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart {...chartProps} data={water}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="day" fontSize={11} interval={2} /><YAxis fontSize={11} /><Tooltip />
            <Bar dataKey="ml" fill="#38bdf8" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </Panel>
      <Panel title="👟 Steps — last 14 days" hint="Fitbit sync or manual entries">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart {...chartProps} data={steps}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="day" fontSize={11} interval={2} /><YAxis fontSize={11} /><Tooltip />
            <Line type="monotone" dataKey="steps" stroke="#0f9d99" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </Panel>
      <Panel title="⚖️ Weight — last 14 days" hint="Latest weigh-in per day">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart {...chartProps} data={weight}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="day" fontSize={11} interval={2} /><YAxis fontSize={11} domain={['dataMin - 1', 'dataMax + 1']} /><Tooltip />
            <Line type="monotone" dataKey="kg" stroke="#e8604f" strokeWidth={2} dot={false} connectNulls />
          </LineChart>
        </ResponsiveContainer>
      </Panel>
      <Panel title="🏋️ Gym sessions — last 14 days" hint="Days with a workout (activities + Fitbit)">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart {...chartProps} data={gym}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="day" fontSize={11} interval={2} /><YAxis fontSize={11} allowDecimals={false} /><Tooltip />
            <Bar dataKey="sessions" fill="#f5c542" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </Panel>
    </div>
  );
}
