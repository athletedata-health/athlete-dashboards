# Athlete dashboards

Three pages your AI fills with your own training data: **Today** (readiness, race plan, workouts, health), **Year in review** and **Wrapped 2026** (your year as a scrolling story with a share card).

**There is no athlete data in this repository.** It holds the design and the code. The numbers come from your own [athletedata](https://athletedata.health) connection when your AI builds the page, and they stay in the `data/` and `dist/` folders, which git ignores.

## Build yours

1. Copy the prompt for your dashboard:
   - Today: https://www.athletedata.health/mcp/dashboard-2027
   - Year in review: https://www.athletedata.health/mcp/dashboard-2026
   - Wrapped 2026: https://www.athletedata.health/mcp/wrapped-2026
2. Paste it into your AI. It asks you a few questions and helps you connect your watch and apps with an athletedata free trial.
3. You get one HTML file you can open in any browser.

## For the AI

Follow [AGENTS.md](AGENTS.md). File formats are in [SCHEMA.md](SCHEMA.md).

```
node build.mjs today    # dist/today.html
node build.mjs year     # dist/year-in-review.html
node build.mjs wrapped  # dist/wrapped-2026.html
```

Node 18 or newer. No install step, no network, no tracking.

## Privacy

Your built page contains your training and health data. Keep it on your computer, or think before you publish it: anyone with the link can read it. Exact GPS positions are never written into the page. The first and last 500 m of a route are cut off. The Wrapped share card carries training totals only: no sleep, heart rate, weight, race names, places or workout titles, and no name unless you ask for it.

## Credits

Background photos from Unsplash: Daniel Lerman, Ilia Bronskiy, Jordan Self, Elvis Gomez. App logos belong to their owners and only show which apps an athlete connected. `year-in-review/app.bundle.js` is built from `year-in-review/src` and contains React (MIT). `wrapped-2026/` is built from athletedata's own recap page and contains React and Motion (MIT) and the Geist typefaces (SIL Open Font License, `wrapped-2026/OFL.txt`).
