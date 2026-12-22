// Small CSV reader: header row, quoted fields, empty cell = null.
export function parseCsv(text) {
  const rows = []; let row = [], cell = "", q = false;
  const s = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const filled = rows.map((r, i) => ({ r, line: i + 1 })).filter((x) => x.r.some((c) => c.trim()));
  if (!filled.length) return { cols: [], rows: [] };
  const cols = filled[0].r.map((c) => c.trim());
  return { cols, rows: filled.slice(1).map(({ r, line }) => {
    const o = { _line: line, _cells: r.length };
    cols.forEach((c, i) => { const v = (r[i] ?? "").trim(); o[c] = v === "" || v === "null" ? null : v; });
    return o;
  }) };
}
