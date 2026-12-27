# Data files

All files go in `data/`. CSV files have a header row and use a comma. Put quotes around text that contains a comma. Leave a cell empty when there is no value: never write 0, "null" or a guess. You can leave out columns you have no data for.

## activities.csv (required)

`date,sport,name,minutes,km,avg_hr,max_hr,elevation_m,load,start_time,splits,volume_kg`

| Column | Format |
|---|---|
| `date` | required, local date, YYYY-MM-DD |
| `sport` | required: Run, Ride, Swim, Strength, Crossfit, HIIT or another name |
| `name` | the workout's title |
| `minutes` | required, moving time in minutes, decimals allowed |
| `km` | distance in kilometres (convert metres) |
| `avg_hr`, `max_hr` | bpm |
| `elevation_m` | metres climbed |
| `load` | training load from the app, if it has one |
| `start_time` | local time, HH:MM |
| `splits` | runs only, optional: seconds per km, separated by a vertical bar |
| `volume_kg` | wrapped only, optional, strength sessions: reps times kg, added up over all sets |

## daily.csv (today, and optional for wrapped)

One row per day. Wrapped reads only `sleep_min`, `rhr`, `hrv` and `weight_kg`, for every day of 2026 you have.

`date,ctl,atl,tsb,load,rhr,hrv,hrv_baseline,rhr_baseline,sleep_min,sleep_score,deep_min,rem_min,light_min,awake_min,sleep_need_min,sleep_debt_min,readiness,verdict,steps,acwr,stress,battery_charged,battery_drained,sleep_source,hrv_source,rhr_source,weight_kg`

| From `get_daily_metrics` | Column |
|---|---|
| `ctl`, `atl`, `tsb`, `acwr`, `steps`, `hrv` | same name |
| `dailyLoad`, `restingHr` | `load`, `rhr` |
| `hrvBaseline60d`, `rhrBaseline60d` | `hrv_baseline`, `rhr_baseline` |
| `sleepDurationMin`, `sleepScore`, `sleepNeedMin`, `sleepDebtMin` | `sleep_min`, `sleep_score`, `sleep_need_min`, `sleep_debt_min` |
| `recoveryScore`, or else `readinessScoreV2`, or else `readinessScore` | `readiness` (use the same one for all days) |
| `readinessVerdict` | `verdict`: go_hard, steady, easy or rest |
| `sleepSource`, `hrvSource`, `restingHrSource` | `sleep_source`, `hrv_source`, `rhr_source` |

Sleep stages come from the sleep tools, stress and body battery from the wearable's own tools. `weight_kg` (wrapped only) is the body weight in kilograms on the days it was measured, from the scale's own tool (`withings_get_measurements`, or the app's `..._get_body_composition`).

## stream.csv (today only, optional)

`sec,hr,pace,elev,km,lat,lng` with one row every 30 to 60 seconds. `sec` is required and counts from the start. `pace` is seconds per km. Include `lat` and `lng` only if the athlete said yes. The build turns them into a shape without positions and cuts 500 m at both ends.

## profile.json (required)

Only `pulled_at` is required. Leave out what you do not have.

| Field | Format |
|---|---|
| `pulled_at` | the athlete's local date today, YYYY-MM-DD |
| `name`, `initials` | text, initials up to 3 letters |
| `show_name` | wrapped only: `true` puts the first word of `name` on the page and the share card. Without it the page shows no name |
| `accent` | hex colour. Default `#6B93FF` |
| `tabs` | list of tabs to show: today, strength, race, calendar, workouts, analyzer, health, nutrition, year, memory, wearables. Leave out for all tabs that have data |
| `activity_source` | the app the activities came from: Garmin, Strava, ... |
| `garmin_device` | Garmin model, if the data comes from one. Adds the attribution Garmin requires |
| `goals` | list of `{name, short, date, target, best, km, sport, target_ctl, main}`. Times as H:MM:SS. `main: true` on one |
| `races_done` | list of `{name, date, result, prior, target}`. `prior` is the best time before that race |
| `phases` | list of `{name, from, to, stored: true}`, only phases from the athlete's plan. Without it the build suggests phases and labels them as suggested |
| `plan` | list of `{date, sport, title, min, load, status}` from `get_planned_workouts`. Status: planned, completed, skipped, moved |
| `checklist` | list of up to 6 short texts |
| `memory` | list of `{k, t}` from `get_athlete_context`. `k`: goal, pref, note or plan. Leave out anything medical or about other people |
| `thresholds` | `{lthr_bpm_run, threshold_pace_sec_per_km}` |
| `integrations` | list of `{id, name, state, days, first, last, what}` from `get_connection_status` and `get_data_coverage`. `id` such as garmin, strava, apple_health, intervals, wahoo, trainingpeaks |
| `devices` | list of `{name, what}` |
| `strength` | `{sessions, next}`. Session: `{date, title, exercises: [{name, muscles, sets: [[reps, kg]]}]}`. Next: `{title, when, min, exercises: [[name, prescription]]}` |
| `nutrition` | `{targets, days, meals_today, sources}`. Targets and days: `kcal, protein, carbs, fat`, days also `date`. Meals also `name`. Sources: `{app: number of logs}` |
| `featured_workout` | `{date, name, sec}` for the workout in `stream.csv` |

Muscle ids: quads, glutes, hamstrings, calves, abs, obliques, lowerBack, lats, traps, chest, shoulders, triceps, biceps, forearms.

`data/background.jpg` (optional) is the athlete's own background photo for the Today dashboard. Keep it under 500 KB.
