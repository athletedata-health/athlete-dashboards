// Turns the rows in data/ into what the wrapped page shows. The counting itself is
// in wrapped-2026/recap.mjs, the same code athletedata's own recap page runs.
// Workout names, places and ids never leave this file: a name is only read to tell the sport.
import { recapSport, summarizeYear, summarizePersonal, PERSONAL_RULES, viewYearRecap, fmtHead, fmtHours, fmtInt, fmtKm } from "../wrapped-2026/recap.mjs";

export const WRAPPED_YEAR = 2026;
const LATE_START_DAYS = 14; // a first session later than this means the history starts there, not on 1 January
const pos = (n) => (typeof n === "number" && Number.isFinite(n) && n > 0 ? n : null);
const NAMES = { run: "Run", ride: "Ride", swim: "Swim", walk: "Walk", hike: "Hike", row: "Row", ski: "Ski" };

export function deriveWrapped({ profile, activities, daily }) {
  const checks = [];
  const year = WRAPPED_YEAR, first = `${year}-01-01`, last = `${year}-12-31`;
  if (profile.pulled_at < first) return { checks, error: `profile.json: pulled_at ${profile.pulled_at} is before ${first}. This page is for ${year}` };
  const through = profile.pulled_at < last ? profile.pulled_at : last;

  // One session per date and sport. Two rows whose times overlap by more than half of the shorter one are the same
  // session listed twice (Apple Health keeps the copies other apps wrote): the row with the longer distance stays.
  // Rows with no start time are the same session when they are equally long.
  const clock = (t) => { const m = /^(\d{1,2}):(\d{2})/.exec(t || ""); return m ? +m[1] * 60 + +m[2] : null; };
  const byDay = new Map(), kept = [];
  let outside = 0;
  for (const a of activities) {
    if (a.date < first || a.date > through) { outside++; continue; }
    const bySport = recapSport(a.sport), s = bySport === "other" ? recapSport(a.name) : bySport;
    const start = clock(a.start_time), len = pos(a.minutes) ?? 0;
    const day = byDay.get(`${a.date}|${s}`) ?? [];
    byDay.set(`${a.date}|${s}`, day);
    const twin = day.find((k) => (start != null && k.start != null
      ? k.start === start || Math.min(k.start + k.len, start + len) - Math.max(k.start, start) > Math.min(k.len, len) / 2
      : start == null && k.start == null && Math.round(k.len) === Math.round(len)));
    if (twin) {
      checks.push(`activities: line ${a._line} is the same session as line ${twin.a._line} (${a.date}, ${a.sport}, ${a.start_time || Math.round(a.minutes) + " min"}). It is counted once`);
      if ((pos(a.km) ?? 0) > (pos(twin.a.km) ?? 0)) Object.assign(twin, { a, start, len });
      continue;
    }
    const row = { a, s, start, len };
    day.push(row);
    kept.push(row);
  }
  const acts = kept.map(({ a, s }) => {
    const km = pos(a.km);
    return { d: a.date, s, km: km == null ? null : Math.round(km * 100) / 100, t: pos(a.minutes) == null ? null : Math.round(a.minutes * 60), el: km != null && typeof a.elevation_m === "number" ? Math.round(a.elevation_m) : null, vol: pos(a.volume_kg) };
  });
  if (outside) checks.push(`activities: ${outside} rows are outside ${first} to ${through} and are not counted`);
  acts.sort((x, y) => (x.d < y.d ? -1 : x.d > y.d ? 1 : 0));
  if (!acts.length) return { checks, error: `no activities between ${first} and ${through}` };

  const late = (Date.parse(acts[0].d) - Date.parse(first)) / 864e5 > LATE_START_DAYS;
  if (late) checks.push(`activities: the first session is on ${acts[0].d}. If the athlete trained before that, pull the earlier months too. Otherwise the page says "since" that month`);
  const firstName = profile.show_name === true && typeof profile.name === "string" ? profile.name.trim().split(/\s+/)[0].slice(0, 24) : "";
  const payload = summarizeYear(acts, { year, through, since: late ? acts[0].d : undefined, firstName: firstName || undefined });

  // Sleep, resting heart rate, HRV, weight and races: on the athlete's own page only, never on the share card.
  const days = daily.filter((r) => r.date >= first && r.date <= last).map((r) => ({ d: r.date, sleepMin: r.sleep_min, rhr: r.rhr, hrv: r.hrv, kg: r.weight_kg }));
  // One weight on every day it appears is a profile value copied across the year, not weigh-ins.
  const kgs = days.map((r) => r.kg).filter((x) => typeof x === "number");
  if (kgs.length >= PERSONAL_RULES.weighDays && new Set(kgs).size === 1) {
    for (const r of days) r.kg = null;
    checks.push(`daily: weight_kg is ${kgs[0]} on all ${kgs.length} days it is filled. That is a profile weight, not weigh-ins, so the weight chapter is left out. Fill weight_kg only on days it was measured`);
  }
  const races = new Map();
  for (const g of [...(profile.goals || []), ...(profile.races_done || [])]) if (g && typeof g.name === "string" && g.name.trim() && g.date >= first && g.date <= last) races.set(`${g.date}|${g.name.trim().toLowerCase()}`, { name: g.name, d: g.date });
  const personal = summarizePersonal(days, [...races.values()], { from: payload.from, through, year });

  const v = viewYearRecap(payload);
  if (v.tier === "empty") return { checks, error: `no activities between ${first} and ${through}` };
  const km = {};
  for (const a of acts) if (a.km != null && NAMES[a.s]) km[a.s] = (km[a.s] || 0) + a.km;
  const head = `${fmtHead(v.head)} ${v.head.kind === "km" ? "km" : v.head.unit}`;
  const priv = personal ? Object.keys(personal).map((k) => ({ sleep: `sleep (${personal.sleep?.nights} nights)`, heart: "resting heart rate and HRV", body: `weight (${personal.body?.days} weigh-ins)`, races: `races (${personal.races?.length})` })[k]).join(", ") : "none (not enough daily data)";
  const totals = [
    `${fmtInt(payload.n)} sessions, ${payload.from} to ${payload.through}. ${Object.entries(km).map(([s, x]) => `${NAMES[s]} ${fmtKm(x)} km`).join(", ") || "No distance"}. ${fmtHours(payload.sec / 3600)} hours on ${fmtInt(payload.activeDays)} days.`,
    `The page opens with: "${v.head.say} ${head}". Private chapters: ${priv}.`,
  ];
  return { checks, payload, personal, totals };
}
