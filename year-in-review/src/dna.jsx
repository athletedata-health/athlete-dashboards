import { useRef } from "react";
import { T, fmt, fmtDate, fmtDayShort, fmtSigned } from "./i18n.js";
import { MAX_HR, PMC, THRESHOLD_HR, isoOfDay } from "./data.js";
import { BAD, GOOD, REDUCED, mix, rgba, theme } from "./theme.js";
import { ICON, Icon, Rows, WHead, useCanvasLoop, useTip, useTipApi } from "./ui.jsx";

const TAU = Math.PI * 2, TURNS = 3, SUB = 4;
const { ctl, atl, tsb, load, from, vis } = PMC;
const VMAX = Math.max(1, ...ctl.slice(from), ...atl.slice(from));
const formCol = (v, th) => (v > 5 ? GOOD : v >= -10 ? mix(th.ink, th.bg, 0.45) : v >= -30 ? th.a2 : BAD);

export function Dna({ i }) {
  const bind = useTip(), tip = useTipApi();
  const cv = useRef(null);
  const S = useRef({ hover: -1, phase: 0, last: 0 }).current;

  useCanvasLoop(cv, (ctx, W, H, el, now) => {
    const dt = S.last ? Math.min(64, now - S.last) : 0; S.last = now;
    if (S.hover < 0 && !REDUCED) S.phase += (dt / 8000) * TAU; // 8 s per turn, paused on hover
    const th = theme.cur, pad = 8, cy = H / 2, amp = H / 2 - 7, n = vis;
    const xOf = (k) => pad + (k / (n - 1)) * (W - 2 * pad);
    const at = (k) => { // k may be fractional (sub-steps between days)
      const i0 = Math.min(n - 1, Math.floor(k)), i1 = Math.min(n - 1, i0 + 1), f = k - i0;
      const c = ctl[from + i0] + (ctl[from + i1] - ctl[from + i0]) * f, a = atl[from + i0] + (atl[from + i1] - atl[from + i0]) * f;
      const ang = (k / (n - 1)) * TAU * TURNS - S.phase, s = Math.sin(ang), z = Math.cos(ang);
      return { x: xOf(k), y1: cy - (c / VMAX) * amp * s, y2: cy + (a / VMAX) * amp * s, z };
    };
    const reveal = REDUCED ? 1 : Math.max(0, Math.min(1, (el - 500) / 1300));
    ctx.clearRect(0, 0, W, H);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, pad + reveal * (W - pad), H); ctx.clip();
    ctx.fillStyle = rgba(th.ink, 0.07); ctx.fillRect(pad, Math.round(cy), W - 2 * pad, 1);

    const pts = []; for (let k = 0; k <= (n - 1) * SUB; k++) pts.push(at(k / SUB));
    ctx.lineCap = "round";
    const strand = (key, col, front) => {
      for (let k = 0; k < pts.length - 1; k++) {
        const a = pts[k], b = pts[k + 1], z = (key === "y1" ? 1 : -1) * (a.z + b.z) / 2;
        if ((z >= 0) !== front) continue;
        const d = (z + 1) / 2;
        if (front) { ctx.strokeStyle = rgba(col, 0.13); ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(a.x, a[key]); ctx.lineTo(b.x, b[key]); ctx.stroke(); }
        ctx.strokeStyle = rgba(col, front ? 0.55 + 0.45 * d : 0.2 + 0.25 * d); ctx.lineWidth = front ? 1.5 + 1.5 * d : 1.3;
        ctx.beginPath(); ctx.moveTo(a.x, a[key]); ctx.lineTo(b.x, b[key]); ctx.stroke();
      }
    };
    strand("y1", th.a1, false); strand("y2", th.a3, false);
    // base-pair rungs every 2 days, coloured by form (TSB)
    ctx.lineWidth = 1;
    for (let k = 0; k < n; k += 2) {
      const p = at(k);
      ctx.strokeStyle = rgba(formCol(tsb[from + k], th), S.hover >= 0 && Math.abs(S.hover - k) > 1 ? 0.3 : 0.62);
      ctx.beginPath(); ctx.moveTo(p.x, p.y1); ctx.lineTo(p.x, p.y2); ctx.stroke();
    }
    strand("y1", th.a1, true); strand("y2", th.a3, true);
    ctx.restore();

    if (S.hover >= 0) {
      const p = at(S.hover);
      ctx.strokeStyle = rgba(th.ink, 0.35); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(p.x, 2); ctx.lineTo(p.x, H - 2); ctx.stroke();
      for (const [y, col] of [[p.y1, th.a1], [p.y2, th.a3]]) {
        ctx.fillStyle = rgba(col, 1); ctx.strokeStyle = rgba(th.bg, 1); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(p.x, y, 4.5, 0, TAU); ctx.fill(); ctx.stroke();
      }
    }
  });

  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect(), f = (e.clientX - r.left - 8) / (r.width - 16);
    const k = Math.max(0, Math.min(vis - 1, Math.round(f * (vis - 1)))), d = from + k;
    S.hover = k;
    tip.show(<Rows title={fmtDayShort(isoOfDay(d))} rows={[
      { k: T.dLoadDay, v: fmt(load[d]) },
      { k: `${T.dFit} (CTL)`, v: fmt(ctl[d], 1) }, { k: `${T.dFat} (ATL)`, v: fmt(atl[d], 1) }, { k: `${T.dForm} (TSB)`, v: fmtSigned(tsb[d], 1) },
    ]} />, e.clientX, e.clientY);
  };
  const onLeave = () => { S.hover = -1; tip.hide(); };

  const last = ctl.length - 1;
  return (
    <section className="glass lift enter widget dna" style={{ "--i": i }}>
      <WHead icon="dna" title={T.dTitle} sub={T.dSub}>
        <button type="button" className="icon-btn" aria-label={T.dMethod} {...bind(<>
          <h4>{T.dMethod}</h4>
          <p>{T.dM1}</p>{MAX_HR && <p>{T.dM2(fmt(THRESHOLD_HR), fmt(MAX_HR))}</p>}<p>{T.dM3}</p><p>{T.dM4(fmtDate(isoOfDay(0)), fmt(PMC.nHrTss))}</p>
          <div className="foot">{T.dRung}: {T.dRungK.join(" · ")}</div>
        </>)}><Icon d={ICON.info} plain /></button>
      </WHead>
      <div className="dna-keys num">
        <span><i style={{ background: "var(--amber)" }} />{T.dFit} <b>{fmt(ctl[last])}</b></span>
        <span><i style={{ background: "var(--red)" }} />{T.dFat} <b>{fmt(atl[last])}</b></span>
      </div>
      <canvas ref={cv} className="dna-canvas" onMouseMove={onMove} onMouseLeave={onLeave} aria-label={T.dTitle} />
      <div className="dna-foot">
        <div className="dna-form" tabIndex={0} {...bind(<Rows title={`${T.dForm} (TSB)`} rows={[
          { k: `${T.dFit} (CTL)`, v: fmt(ctl[last], 1) }, { k: `${T.dFat} (ATL)`, v: fmt(atl[last], 1) }, { k: T.dForm, v: fmtSigned(PMC.form, 1) },
        ]} foot={T.dM3} />)}>
          <span className="l">{T.dForm}</span><span className="v num">{fmtSigned(PMC.form)}</span>
        </div>
        <div className="dna-meta">
          <span className="trend num">{T.dTrend(fmtSigned(PMC.slope4))}</span>
          <span className={"verdict " + PMC.verdict}>{T.dVerdict[PMC.verdict]}</span>
        </div>
      </div>
    </section>
  );
}
