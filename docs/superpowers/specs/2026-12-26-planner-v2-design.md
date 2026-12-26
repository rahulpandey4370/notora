# Planner 2027 v2: design (approved 2026-12-26 ("Build it"), built)

## Intent
Take the first version of `/planner` further, using 50 screenshots as reference for features, not as a look to copy. Add the "5 things a 2027 planner should do", and make the tree, calendar, water and supplement tracking feel like modern motion graphics.

## Screenshot notes
Source: two Instagram reels, numbered in the order they were sent.

### Reel A: Manas OS, the five non-negotiables (01-37)
| Shots | What it shows | To do in Notora |
|---|---|---|
| 01, 02, 05, 18 | Closing joke: "If yours can't do that, it's a notebook with a battery" | No feature. Keep the word-by-word blur-in heading and the slight physical tilt |
| 19, 23 | **1. You drink your water**: glass with ice, tick marks, drag handle, minus, "Pour a glass"; a cup tips over the rim, bubbles rise | Rebuild the water glass with all of these |
| 22, 37 | **"The habit ticks itself"** at 8/8 glasses; habit cards with streaks, some with photos | Habits that complete from logged data |
| 14-17 | **2. You miss a day, the streak can survive**: day chips (done, missed, rest, upcoming); 4 ticks + rest + 1 tick = 5 | Streak that skips rest days; four chip states |
| 24, 34, 35 | "7 days earn a rest pass", gold ticket, "Covers one missed day" | Earned rest passes; ticket reveal |
| 28-31, 33, 36 | **3. Late tasks, one tap**: Late group, "Move all to today", today's list, typed quick add | Late group and one-tap move, items slide into Today |
| 25-27 | **4. Goals count themselves**: milestone, amount with + button, habit-day count; days left, ring and bar | Year goals of these three types |
| 12, 13, 32 | "...from habits you already do": tile fills with a wave, bud blooms, streak 17 to 18, "+20 XP" floats up; dashed add tile | Habit tile interaction |
| 09-11 | **5. It walks you through Sunday**, step 1: day rings with mood, four stats against last week, gratitude lines | Weekly review: Look back |
| 08 | Step 2: proud of / felt heavy / do differently, handwritten on ruled lines | Weekly review: Put it into words |
| 07 | Step 3: "Nothing left open. A clean start is waiting." | Weekly review: Loose ends |
| 06 | Step 4: three things for next week, seven-day load strip | Weekly review: The week ahead |
| 03, 04 | Step 5: mood for the week, flower blooms, "This week is closed." | Weekly review: Close |
| 20, 21 | All five as cards, plus a consistency heatmap; cards fly in tilted and settle | Overview strip, heatmap, settle entrance |

### Reel B: Not Another Planner (38-50)
| Shots | What it shows | To do in Notora |
|---|---|---|
| 38, 40, 42, 44 | Week calendar: "dentist tue 4pm" typed in, drag with ghost and dashed landing spot, now-line, today lit, overlaps side by side, done events struck through, weekly repeat, earlier/later hours | Calendar upgrade with all of these |
| 39, 43, 48 | Clear your head: one thought per line, "Sort it"; Top 3 | Brain dump and Top 3 |
| 39, 41 | Sleep stepper with 7-night bars and average; minutes ring | Sleep card, focus timer |
| 39, 43 | Reading pages (+1/+5); mood and energy check-in; one line a day; word of the year | Reading pages, check-in, one line, year word |
| 43, 48 | Days-since streaks: "1 to go to 7", best, Slipped | Days-since streaks |
| 48, 50 | Water 2/8 to 3/8: a drop falls, the day ring updates at once | Day ring fed by every log |
| 45-47 | Five focus areas orbiting a centre; each opens a mind map (Enter adds, Tab goes deeper, drag, zoom) | Focus map |
| 49 | Life wheel: 8 areas out of 10, drag points or slide bars, "Lowest right now: Fun. Start there."; year grid | Life wheel, year grid |

Supplements are in neither reel; that design is ours.

## Problems in the current planner to fix along the way
- The calendar and planner settings take "today" from UTC, so in India they show yesterday until 5:30 am. The rest of the page uses local time.
- A weight goal shows 0% at the moment it is met, so it holds the tree back.
- Water poured on the Planner always goes to the tracker named Water, even when the goal points to another one. A wrong tap can't be undone.
- Overlapping events are drawn on top of each other, and events can't be reached properly by keyboard.
- Year totals count a gym day twice when it has both a logged and a Fitbit workout.
- The page never loads its serif heading font.
- Motion ignores the system's reduced-motion setting.

## Approaches
1. **Extend the existing page and `planner` data, on framer-motion and SVG already installed** (chosen). No new storage or dependencies; every number still comes from data Notora has.
2. 3D or Lottie for the tree and water. Richer in theory, but adds a large dependency and art files, and can't react to live values as easily.
3. A separate planner app or tables. Rejected: duplicates tasks, trackers and the save flow.

## Design
**Layout.** Tabs in `/planner`: Today, Calendar, 2027, Focus map, Review. The existing cards move into these.

**Habits.** A habit has a name, colour and source: by hand, water, supplements, steps, gym, journal, sleep, or any tracker with a target. Completion is worked out from data for every source except by hand. Stored: hand ticks, rest days used, review answers, supplements taken.

**Streaks.** A rest day neither adds to nor breaks a streak. Seven done days in a row earn one pass, at most three held. You choose which missed day to cover.

**Late tasks.** Uses the existing `pastOpen` rule, with yesterday's open tasks included. Move all to today counts as one carry per task, with the same XP cost as today's Carry forward, however many days late it is.

**Year goals.** Milestones, an amount, or a count of habit days, with an optional deadline.

**Weekly review.** The five steps above; opens on Sunday and can be reopened for any week.

**Typed entry.** Parsed on the device: weekday, date, time, duration, "every mon wed fri". No AI call, so it is instant and free. A line with a time becomes an event; one without becomes a task.

**Supplements.** Your own list: name, dose text, time of day (morning, midday, evening, night), days of the week, optional stock count. No advice or suggested doses.

**Motion.**
- Tree: branches grow with real progress, leaves sway in wind, light and season follow the date, petals on bloom, fruit for gifts, fireflies at night, leaves burst on each new tick.
- Water: moving two-layer surface, tipping cup and stream, splash, bubbles, ice, draggable level.
- Calendar: glowing drag, week slide, events that drop in, month zooming into week, live now-line.
- Supplements: a capsule tips from its slot, drops into a tray and turns into a tick; a full day seals the tray.
- All of it respects reduced motion and pauses off screen.

**Demo page.** `/showcase/planner` with sample data, so it can be tested without a sign-in or touching real logs.

## Not included
Photo proof on habits, dictation, and the reel's own Notes and Me tabs (Notora has Notes and Profile).

## Build order
1. Fixes above, habits, supplements, demo page.
2. The five non-negotiables.
3. Motion for tree, water, supplements and calendar, with the calendar features.
4. Reel B extras: brain dump, Top 3, sleep, focus timer, reading pages, check-in, one line, days-since, year word, life wheel, year grid, focus map.

Rules go in `lib/planner*.ts` with runnable checks. Each stage ends with the checks, no new type errors beyond the 15 already there, and a look at the demo page on desktop and phone sizes.
