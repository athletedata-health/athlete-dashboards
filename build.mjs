#!/usr/bin/env node
// node build.mjs today   -> dist/today.html
// node build.mjs year    -> dist/year-in-review.html
// node build.mjs wrapped -> dist/wrapped-2026.html
// Reads the CSV and JSON files in data/ (see SCHEMA.md). Needs Node 18 or newer, no npm install, no network.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadData } from "./lib/load.mjs";
import { deriveToday, deriveYear } from "./lib/derive.mjs";

const ROOT = path.dirname(fileURLToPath(import.meta.url)), at = (...p) => path.join(ROOT, ...p);
const which = process.argv[2], dataDir = path.resolve(process.argv[3] || at("data")), outDir = path.resolve(process.argv[4] || at("dist"));
if (!["today", "year", "wrapped"].includes(which)) { console.error("Usage: node build.mjs today|year|wrapped"); process.exit(2); }

const { errors, warnings, ...data } = loadData(dataDir);
for (const w of warnings) console.log("CHECK  " + w);
if (errors.length) {
  for (const e of errors.slice(0, 40)) console.error("ERROR  " + e);
  if (errors.length > 40) console.error(`... and ${errors.length - 40} more`);
  console.error("\nNothing was built. Fix the files in data/ and run this again. Do not edit the template to get past an error.");
  process.exit(1);
}

const json = (o) => JSON.stringify(o).replace(/</g, "\\u003c").replace(/\u2028|\u2029/g, " ");
const uri = (f, mime) => `data:${mime};base64,${fs.readFileSync(f).toString("base64")}`;
let html, file, totals;

if (which === "today") {
  const logo = (f) => uri(at("today/logos", f), f.endsWith(".svg") ? "image/svg+xml" : "image/png");
  const LOGOS = { strava: logo("strava.png"), trainingpeaks: logo("trainingpeaks.png"), wahoo: logo("wahoo.png"), intervals: logo("intervals.png"), apple_health: logo("apple-health.png"), "google-calendar": logo("google-calendar.svg"), zwift: logo("zwift.png"), garmin: logo("garmin-connect-badge.png") };
  const photos = JSON.parse(fs.readFileSync(at("today/photos/photos.json"), "utf8"));
  const PHOTOS = Object.fromEntries(photos.map((p) => [p.id, uri(at("today/photos", p.id + ".jpg"), "image/jpeg")]));
  const own = path.join(dataDir, "background.jpg"); // optional: the athlete's own background photo
  if (fs.existsSync(own)) { photos.unshift({ id: "own", name: "Mine", title: "Your own photo" }); PHOTOS.own = uri(own, "image/jpeg"); }
  const fill = { __DATA__: json({ ...deriveToday(data), photos }), __LOGOS__: json(LOGOS), __PHOTOS__: json(PHOTOS) };
  html = fs.readFileSync(at("today/template.html"), "utf8").replace(/__(DATA|LOGOS|PHOTOS)__/g, (k) => fill[k]);
  file = "today.html";
} else if (which === "wrapped") {
  const { deriveWrapped } = await import("./lib/wrapped.mjs");
  const w = deriveWrapped(data);
  for (const c of w.checks) console.log("CHECK  " + c);
  if (w.error) { console.error("ERROR  " + w.error); process.exit(1); }
  const { renderWrapped } = await import("./wrapped-2026/render.mjs");
  const rd = (f) => fs.readFileSync(at("wrapped-2026", f), "utf8");
  const page = { payload: w.payload, personal: w.personal };
  const fill = { __WRAPPED_TITLE__: `Your ${w.payload.y} in training`, __WRAPPED_STYLES__: rd("styles.css"), __WRAPPED_HTML__: renderWrapped(page), __WRAPPED_DATA__: json(page), __WRAPPED_BUNDLE__: rd("app.bundle.js") };
  html = rd("template.html").replace(/__WRAPPED_(TITLE|STYLES|HTML|DATA|BUNDLE)__/g, (k) => fill[k]);
  file = "wrapped-2026.html";
  totals = w.totals;
} else {
  const { META, ACTIVITIES } = deriveYear(data);
  if (!ACTIVITIES.length) { console.error(`ERROR  no activities between ${META.from} and ${META.to}`); process.exit(1); }
  const rd = (f) => fs.readFileSync(at("year-in-review", f), "utf8");
  html = `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${META.year} Year in review</title>\n<style>\n${rd("src/styles.css")}\n</style>\n</head>\n<body>\n<div id="root"></div>\n<script>\nconst META = ${json(META)};\nconst ACTIVITIES = ${json(ACTIVITIES)};\n</script>\n<script>\n${rd("app.bundle.js")}\n</script>\n</body>\n</html>\n`;
  file = "year-in-review.html";
}
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, file), html);

// The numbers below are for checking against the athlete's own app before showing the page.
const A = data.activities, dates = A.map((a) => a.date).sort(), km = {};
for (const a of A) if (a.km) km[a.sport] = (km[a.sport] || 0) + a.km;
console.log(`Built ${path.join(outDir, file)} (${(html.length / 1e6).toFixed(1)} MB)`);
if (totals) for (const t of totals) console.log(t);
else console.log(`${A.length} activities, ${dates[0]} to ${dates.at(-1)}. ${Object.entries(km).map(([s, v]) => `${s} ${Math.round(v)} km`).join(", ")}. ${data.daily.length} days of daily metrics.`);
