# Planner v3: design (2026-12-27)

## Intent
Make the Planner feel finished and worth opening each day: it already knows who you are, says what to do next, and looks polished. References: 8 screenshots (one "Bloom" planner reel) and 10 planner sites. Take ideas, not looks.

## What the references gave us
| Source | Idea | What we do, and what is ours |
|---|---|---|
| Screenshots: Today | Side menu, scene, streak, points and level, sky switcher, gradient habit cards with 7 dots and All / To do / Done | Same functions. Ours: the page itself is lit by the time of day |
| Screenshots: Health | Water, sleep dial, steps with shoes, workout logger, week of tubes | Same, but Fitbit days are read-only so a hand edit never fights a sync |
| Screenshots: Finances | Savings jar, in / out, budgets, no-spend days | Same, in rupees. Ours: a day with spending can't be marked no-spend |
| Screenshots: Vision board | Photos, notes, words, tape, stickers, shuffle, bring to front | Same. Photos go to the private photo store; only the path is saved |
| Screenshots: Year in dots, Monthly reset, Content | Menu names only, the pages are not shown | Year in dots (habits or mood) and a monthly reset are our own designs. Content is not built |
| Motion, Trevor AI, Morgen, Reclaim, Akiflow, Amie | Draft a day plan, preview before it applies | Plan my day: works on the device, looks at last night's sleep, steps and habits as well as tasks; every block can be left out |
| Structured, Tiimo | One visual timeline of the day | "Your day" timeline with a now-line and free gaps |
| Saner.AI, Sunsama | Morning brief, end-of-day shutdown | One card that changes with the hour: start the day, what's next, close the day |
| Tiimo | Routines by time of day | Habits grouped morning / any time / evening |

## Your saved planner
One upgrade, run once (`planner.v`), saved with the next edit:
- Water goal becomes 3 L a day (21 L a week). A goal already above that stays. Days before today keep the old target, so past ticks and streaks don't change.
- New habits and supplements count from today only. Nothing you already have is doubled or removed.
- Supplements: creatine, whey protein, magnesium, omega 3. No doses are suggested; you type your own.
- Year goals are filled from your own numbers only when you have none.
- Your name comes from the signed-in account and is not saved unless you type another.

## Layout
Side menu on wide screens, a scrolling row on phones: Today, Calendar, Health, Goals, Money, Vision, Year, Review. The scene is on Today only; other pages get a slim header. Garden and Summit themes both stay.

## Not built
Content page (nothing shown to work from), calendar sync with Google or Outlook, chat, widgets.

## Approaches considered
1. Extend the current page and `planner` data, rules on the device (chosen). 2. An AI call for the day plan: slower, costs money, can't run in the demo. 3. Separate pages per area: loses the single place to open.
