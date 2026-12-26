# Planner 2027 — design

## Intent
A new `/planner` page: a whole-year (2027) dashboard, distinct from the home dashboard. Existing pages are untouched; the Planner reads the same `AppData` document. The user sets goals and weekly/monthly gifts (Profile page); hitting a goal shakes the tree and drops the gift.

## Goals / non-goals
- Goals: water, gym, task calendar, books read, and everything else already tracked (steps, weight, journal, links, notes, XP, all log trackers) on one animated page. Tree growth from goal progress; gifts claimable, persisted.
- Non-goals: AI features, new backend/storage, changing task/fitness rules, showcase demo data for Planner (Planner page is signed-in only, like Profile without showcase).

## Approaches considered
1. **Planner as pure view over existing data + one new `planner` slice in `AppData`** (chosen). No schema change: `AppData.planner` (JSONB document, same whole-document save/version flow). Metrics reuse `lib/tasks`, `lib/task-status`, `lib/fitness`, `lib/tracker-stats`.
2. Planner as a separate Supabase table / API. Rejected: whole-document storage is the app's rule; a side table would need version/conflict handling for no benefit.
3. Planner goals synced from tracker `goal` fields only. Rejected: user asked to set Planner goals/gifts themselves (Profile), and tracker goals are single numbers, not weekly vs monthly.

## How it works
- **Types** (`src/lib/types.ts`): `PlannerGoal { id, kind, label, trackerId?, weeklyTarget?, monthlyTarget? }`, `PlannerGift { id, period: 'week'|'month', periodKey, goalId, text, claimedAt? }`, `PlannerBook { id, title, author?, status: 'reading'|'finished', startedAt?, finishedAt? }`, `PlannerState { goals, gifts, books }`, `AppData.planner?`.
- **Pure rules** (`src/lib/planner.ts`, checked by `planner.check.ts`): period bounds (Mon–Sun week, calendar month), metric per kind, goal progress/met (weight: latest ≤ target), gift earned (metric ≥ target for the gift's period), tree stage from mean week+month progress, day task-completion %, water-tracker lookup/quick-log, default goals.
- **Settings**: `PlannerSettings` section in `ProfilePage` — add/edit/delete goals (kind, label, weekly/monthly targets, tracker for `tracker`/`water`), add gifts (period, next week/month, goal, text), list/claim-state of gifts. Planner page links to `/profile#planner`.
- **Page** (`src/app/planner/page.tsx` + `src/components/planner/*`): hero (year, XP, streaks), animated SVG tree + falling gift (framer-motion; shake while an unclaimed earned gift exists; Claim persists `claimedAt`), Today cards (water quick-log +250/+500, gym today, tasks today, steps, weight), goal progress bars (week/month), 12-month 2027 calendar (day tinted by completion %, click → task list, tick with existing `toggleOn` + XP), books (add, finish, remove), trackers grid (today value, goal, 7-day sparkline), year totals.
- **Nav**: Planner added to `SidebarContent` and `Dock` (CalendarRange icon).
- Defaults on first open (no save until first edit): water 10,500 ml/week & 42,000 ml/month, gym 3/week & 12/month, tasks 80% week & month, books 2/month. Book/water etc. are all editable in Profile.

## Left to builder
Visual details, exact animations, sparkline rendering, empty states.
