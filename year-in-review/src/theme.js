// One live theme for CSS (custom properties) and every canvas (theme.cur), so
// Cinema Mode can re-colour the whole dashboard with one 800 ms transition.
export const DEFAULT = { bg: [11, 11, 13], a1: [245, 181, 68], a2: [242, 107, 58], a3: [229, 72, 77], ink: [255, 255, 255], tint: 0 };
export const GOOD = [76, 195, 138];
export const BAD = [229, 72, 77];
export const REDUCED = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

const clone = (t) => ({ bg: [...t.bg], a1: [...t.a1], a2: [...t.a2], a3: [...t.a3], ink: [...t.ink], tint: t.tint });
let cur = clone(DEFAULT), ver = 0, raf = 0;
export const theme = { get cur() { return cur; }, get ver() { return ver; } };

export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const rgba = (c, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;
export const hex = (c) => "#" + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("").toUpperCase();

function apply() {
  const s = document.documentElement.style;
  s.setProperty("--bg", rgba(cur.bg)); s.setProperty("--amber", rgba(cur.a1)); s.setProperty("--orange", rgba(cur.a2)); s.setProperty("--red", rgba(cur.a3));
  s.setProperty("--ink-rgb", cur.ink.map(Math.round).join(" "));
  // frosted glass, tinted toward the photo palette in Cinema Mode
  s.setProperty("--glass-a", rgba(mix(cur.ink, cur.a2, 0.6 * cur.tint), 0.06 + 0.05 * cur.tint));
  s.setProperty("--glass-b", rgba(mix(cur.ink, cur.a3, 0.6 * cur.tint), 0.025 + 0.04 * cur.tint));
}
export function setTheme(to, ms = 800) {
  cancelAnimationFrame(raf);
  const from = clone(cur), t0 = performance.now();
  const step = (now) => {
    const p = REDUCED || ms <= 0 ? 1 : Math.min(1, (now - t0) / ms), e = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
    cur = { bg: mix(from.bg, to.bg, e), a1: mix(from.a1, to.a1, e), a2: mix(from.a2, to.a2, e), a3: mix(from.a3, to.a3, e), ink: mix(from.ink, to.ink, e), tint: from.tint + (to.tint - from.tint) * e };
    ver++; apply();
    if (p < 1) raf = requestAnimationFrame(step);
  };
  step(t0);
}

// easy (dim, deep) -> hard (hot white-yellow), built from the live theme
let lut = null, lutVer = -1;
export function ramp(t) {
  if (lutVer !== ver) {
    const stops = [[0, mix(cur.a3, cur.bg, 0.5)], [0.34, cur.a3], [0.6, cur.a2], [0.82, cur.a1], [1, mix(cur.a1, [255, 255, 255], 0.72)]];
    lut = Array.from({ length: 65 }, (_, i) => {
      const x = i / 64; let k = 0;
      while (k < stops.length - 2 && x > stops[k + 1][0]) k++;
      const [x0, c0] = stops[k], [x1, c1] = stops[k + 1];
      return mix(c0, c1, Math.max(0, Math.min(1, (x - x0) / (x1 - x0))));
    });
    lutVer = ver;
  }
  return lut[Math.round(Math.max(0, Math.min(1, t)) * 64)];
}
