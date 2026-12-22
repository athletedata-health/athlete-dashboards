import { useEffect, useMemo, useState } from "react";
import { LANG, T, fmt, fmtClock, fmtDate, fmtGap, fmtPaceRaw } from "./i18n.js";
import { RUNS, haversineM } from "./data.js";
import { REDUCED } from "./theme.js";
import { Rows, Seg, WHead, useTip, useTipApi } from "./ui.jsx";

const HM = 21.0975;
const PRESETS = [{ k: "5", km: 5, label: "5 km" }, { k: "10", km: 10, label: "10 km" }, { k: "hm", km: HM, label: T.ghHalf }, { k: "custom", label: T.ghCustom }];
const MODES = [{ k: 3, label: T.ghMonths(3) }, { k: 6, label: T.ghMonths(6) }, { k: 12, label: T.ghMonths(12) }, { k: "pb", label: T.ghPb }];
const kmLabel = (km) => (Math.abs(km - HM) < 0.01 ? "21,1".replace(",", LANG === "en" ? "." : ",") : fmt(km, km % 1 ? 1 : 0));
const matchesFor = (km) => RUNS.filter((a) => Math.abs(a.distance_km - km) <= km * 0.05);
const normTime = (a, km) => (a.moving_time_s / a.distance_km) * km; // real pace, scaled to the exact target distance

function pick(km, mode) {
  const m = matchesFor(km);
  if (m.length < 2) return null;
  const today = m.at(-1), others = m.slice(0, -1);
  const ghost = mode === "pb"
    ? [...others].sort((a, b) => normTime(a, km) - normTime(b, km))[0]
    : [...others].sort((a, b) => Math.abs(a.di - (today.di - mode * 30.44)) - Math.abs(b.di - (today.di - mode * 30.44)))[0];
  const tMe = normTime(today, km), tGhost = normTime(ghost, km), d = haversineM(today, ghost);
  return { today, ghost, tMe, tGhost, gap: tMe - tGhost, days: today.di - ghost.di, same: d != null && d <= 200, n: m.length };
}
function closestPair(km) {
  const cands = [...new Set([5, 10, HM, ...RUNS.map((a) => Math.round(a.distance_km * 2) / 2)])].filter((c) => c > 0 && matchesFor(c).length >= 2);
  return cands.sort((a, b) => Math.abs(a - km) - Math.abs(b - km))[0] ?? null;
}
const ago = (days) => {
  if (days < 21) return LANG === "en" ? `You vs you ${days} ${days === 1 ? "day" : "days"} ago` : `Du gegen dich vor ${days} ${days === 1 ? "Tag" : "Tagen"}`;
  return T.ghVs(Math.max(1, Math.round(days / 30.44)));
};
const RANGES = [30, 60, 120, 180, 300, 600, 900, 1800, 3600];

// 0 -> 1 with a spring (slight overshoot), restarted whenever `key` changes
function useSpring(key, delay = 0) {
  const [v, setV] = useState(REDUCED ? 1 : 0);
  useEffect(() => {
    if (REDUCED) { setV(1); return; }
    let x = 0, vel = 0, raf = 0, last = 0;
    setV(0);
    const step = (t) => {
      const dt = last ? Math.min(0.032, (t - last) / 1000) : 0.016; last = t;
      vel += (110 * (1 - x) - 11 * vel) * dt; x += vel * dt;
      if (Math.abs(1 - x) < 0.0015 && Math.abs(vel) < 0.02) { setV(1); return; }
      setV(x); raf = requestAnimationFrame(step);
    };
    const to = setTimeout(() => { raf = requestAnimationFrame(step); }, delay);
    return () => { clearTimeout(to); cancelAnimationFrame(raf); };
  }, [key, delay]);
  return v;
}

const smooth = (pts) => {
  if (pts.length < 2) return "";
  let d = `M${pts[0][0].toFixed(2)} ${pts[0][1].toFixed(2)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    d += ` C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(2)} ${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(2)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(2)} ${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(2)} ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`;
  }
  return d;
};

function Gauge({ pair, p }) {
  const lead = -pair.gap; // seconds ahead of the ghost
  const R = RANGES.find((r) => r >= Math.abs(lead) * 1.15) ?? Math.abs(lead) * 1.2;
  const frac = Math.max(-1, Math.min(1, lead / R));
  const cx = 120, cy = 116, rad = 100;
  const pt = (f, r) => { const a = Math.PI / 2 - f * (Math.PI / 2); return [cx + Math.cos(a) * r, cy - Math.sin(a) * r]; };
  const cur = frac * p, col = lead >= 0 ? "var(--amber)" : "var(--bad)";
  const ticks = Array.from({ length: 61 }, (_, k) => {
    const f = (k - 30) / 30, major = k % 10 === 0, mid = k % 5 === 0;
    const [x1, y1] = pt(f, rad), [x2, y2] = pt(f, rad - (major ? 11 : mid ? 7.5 : 5));
    const lit = (cur >= 0 && f >= -0.001 && f <= cur + 0.001) || (cur < 0 && f <= 0.001 && f >= cur - 0.001);
    return <line key={k} x1={x1} y1={y1} x2={x2} y2={y2} stroke={lit ? col : "rgb(var(--ink-rgb) / " + (major ? 0.5 : 0.22) + ")"} strokeWidth={major ? 1.6 : 1} strokeLinecap="round" />;
  });
  const [nx1, ny1] = pt(cur, rad - 30), [nx2, ny2] = pt(cur, rad + 1);
  const shown = pair.gap * Math.max(0, Math.min(1, p));
  return (
    <svg className="gh-gauge" viewBox="0 0 240 132" role="img" aria-label={`${T.ghLead} ${fmtGap(pair.gap)}`}>
      {ticks}
      <line x1={nx1} y1={ny1} x2={nx2} y2={ny2} stroke={col} strokeWidth="2.6" strokeLinecap="round" style={{ filter: `drop-shadow(0 0 6px ${col})` }} />
      <circle cx={nx2} cy={ny2} r="3.2" fill={col} style={{ filter: `drop-shadow(0 0 8px ${col})` }} />
      <text x={cx} y={cy - 26} textAnchor="middle" className="gh-num num" fill="rgb(var(--ink-rgb) / 0.96)">{fmtGap(shown)}</text>
      <text x={cx} y={cy - 6} textAnchor="middle" className="gh-lbl" fill={col}>{Math.round(pair.gap) === 0 ? T.ghEven : lead >= 0 ? T.ghLead : T.ghBehind}</text>
      <text x={cx - rad} y={cy + 14} className="gh-end num">{T.ghSlower} {fmtClock(R)}</text>
      <text x={cx + rad} y={cy + 14} textAnchor="end" className="gh-end num">{fmtClock(R)} {T.ghFaster}</text>
    </svg>
  );
}

function Waves({ pair, km }) {
  const tip = useTipApi();
  const series = (a) => (a.splits_s_per_km?.length >= 2 ? { v: a.splits_s_per_km, real: true } : { v: [a.avg_pace_s_per_km, a.avg_pace_s_per_km], real: false });
  const me = series(pair.today), gh = series(pair.ghost);
  const all = [...me.v, ...gh.v], lo = Math.min(...all), hi = Math.max(...all), span = Math.max(8, hi - lo);
  const pts = (s) => s.v.map((v, i) => [(i / (s.v.length - 1)) * 100, 4 + ((v - lo) / span) * 32]); // faster = higher
  const at = (s, f) => (s.real ? s.v[Math.min(s.v.length - 1, Math.round(f * (s.v.length - 1)))] : s.v[0]);
  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect(), f = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    const n = Math.max(me.v.length, gh.v.length), k = Math.min(n, Math.round(f * (n - 1)) + 1);
    tip.show(<Rows title={`${T.ghPerKm}${me.real || gh.real ? ` · km ${k}` : ""}`} rows={[
      { k: `${T.ghMe} · ${fmtDate(pair.today.date)}`, v: `${fmtPaceRaw(at(me, f))} /km` },
      { k: `${T.ghGhost} · ${fmtDate(pair.ghost.date)}`, v: `${fmtPaceRaw(at(gh, f))} /km` },
    ]} foot={!me.real || !gh.real ? `${!me.real && !gh.real ? "" : (me.real ? T.ghGhost : T.ghMe) + " "}${T.ghNoSplits}` : T.ghNorm(kmLabel(km))} />, e.clientX, e.clientY);
  };
  return (
    <svg className="gh-wave" viewBox="0 0 100 40" preserveAspectRatio="none" onMouseMove={onMove} onMouseLeave={tip.hide}>
      <path d={smooth(pts(gh))} className={"gh-line ghost" + (gh.real ? "" : " flat")} />
      <path d={smooth(pts(me))} className={"gh-line me" + (me.real ? "" : " flat")} />
    </svg>
  );
}

function Race({ pair, onDone }) {
  const [t, setT] = useState(0); // 0..1 of the 10 s
  useEffect(() => {
    let raf, t0;
    const step = (now) => { t0 ??= now; const p = Math.min(1, (now - t0) / 10000); setT(p); if (p < 1) raf = requestAnimationFrame(step); else onDone?.(); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [pair, onDone]);
  const tMax = Math.max(pair.tMe, pair.tGhost), clock = t * tMax;
  const me = Math.min(1, clock / pair.tMe), gh = Math.min(1, clock / pair.tGhost);
  return (
    <div className="gh-race">
      <div className="gh-track">
        <i className="dot ghost" style={{ left: `${gh * 100}%` }} />
        <i className="dot me" style={{ left: `${me * 100}%` }} />
      </div>
      <div className="gh-race-row num">
        <span>{t >= 1 ? (pair.gap <= 0 ? T.ghWon : T.ghLost) : `${T.ghMe} ${fmt(me * 100)} %`}</span>
        <b>{fmtClock(clock)}</b>
        <span>{t >= 1 ? fmtGap(pair.gap) : `${T.ghGhost} ${fmt(gh * 100)} %`}</span>
      </div>
    </div>
  );
}

export function Ghost({ i }) {
  const bind = useTip();
  // start on 10 km, or on the closest distance this athlete has actually run twice
  const first = useMemo(() => (matchesFor(10).length > 1 ? 10 : closestPair(10) ?? 10), []);
  const [sel, setSel] = useState(PRESETS.find((p) => p.km === first)?.k ?? "custom");
  const [custom, setCustom] = useState(PRESETS.some((p) => p.km === first) ? 15 : first);
  const [mode, setMode] = useState(12);
  const [racing, setRacing] = useState(false);
  const km = sel === "custom" ? custom : PRESETS.find((p) => p.k === sel).km;
  const pair = useMemo(() => (km > 0 ? pick(km, mode) : null), [km, mode]);
  const p = useSpring(pair ? `${pair.today.id}|${pair.ghost.id}|${km}` : "none", 700);
  useEffect(() => setRacing(false), [km, mode]);
  const alt = !pair ? closestPair(km || 10) : null;
  const detail = (a, t) => [
    { k: T.distance, v: `${fmt(a.distance_km, 2)} km` }, { k: T.time, v: fmtClock(a.moving_time_s) },
    { k: T.pace, v: `${fmtPaceRaw(a.moving_time_s / a.distance_km)} /km` }, { k: T.ghNorm(kmLabel(km)), v: fmtClock(t) },
    a.avg_hr != null && { k: T.hr, v: `${fmt(a.avg_hr)} bpm` },
  ];

  return (
    <section className="glass lift enter widget ghost" style={{ "--i": i }}>
      <WHead icon="ghost" title={T.ghTitle}>
        <Seg small value={mode} onChange={setMode} options={MODES} tip={() => T.ghSelTip} />
      </WHead>
      <div className="chips">
        {PRESETS.map((c) => (
          <button key={c.k} type="button" className={"chip" + (sel === c.k ? " on" : "")} onClick={() => setSel(c.k)} {...bind(T.ghChipTip)}>
            {c.k === "custom" && sel === "custom"
              ? <><input className="num" type="number" min="1" max="60" step="0.5" value={custom} aria-label="km"
                  onChange={(e) => setCustom(Math.max(0, Math.min(60, Number(e.target.value) || 0)))} onClick={(e) => e.stopPropagation()} /> km</>
              : c.label}
          </button>
        ))}
      </div>
      {pair ? (
        <>
          <Gauge pair={pair} p={p} />
          <div className="gh-lower">
            {racing ? <Race pair={pair} /> : <Waves pair={pair} km={km} />}
          </div>
          <div className="gh-foot">
            <div className="gh-cap" tabIndex={0} {...bind(<>
              <Rows title={`${T.ghMe} · ${fmtDate(pair.today.date)}`} rows={detail(pair.today, pair.tMe)} />
              <div style={{ height: 10 }} />
              <Rows title={`${T.ghGhost} · ${fmtDate(pair.ghost.date)}`} rows={detail(pair.ghost, pair.tGhost)} foot={`${fmt(pair.n)} ${T.sportN.run} ±5 %`} />
            </>)}>
              <i className="k me" /><i className="k ghost" />
              {mode === "pb" ? T.ghVsPb : ago(pair.days)} · {kmLabel(km)} km{pair.same ? `, ${T.ghSame}` : ""}
            </div>
            <button type="button" className="btn sm" onClick={() => setRacing((r) => !r)} {...bind(T.ghRaceTip)}>{racing ? T.ghStop : T.ghRace}</button>
          </div>
        </>
      ) : (
        <div className="gh-empty">
          <div className="t">{km > 0 ? T.ghEmpty(kmLabel(km)) : T.ghEmptyNone}</div>
          {alt != null && <button type="button" className="btn" onClick={() => { const pre = PRESETS.find((x) => x.km === alt); if (pre) setSel(pre.k); else { setCustom(alt); setSel("custom"); } }}>{T.ghTry(kmLabel(alt))}</button>}
        </div>
      )}
    </section>
  );
}
