// text.js: the map's lettering. Each name, note or card is set once, at the screen's own sharpness, as a small picture
// (a sprite) that the map then draws with everything else in the same frame.
export const FACE = 'Domitian,"Palatino Linotype","Book Antiqua",Palatino,serif';
export const INK = "#1f160d", HALO = "#e8ddb8";
const pad = document.createElement("canvas").getContext("2d");
const SPACED = "letterSpacing" in pad;
const seen = new Map();

export const fontOf = r => `${r.i ? "italic " : ""}${r.b ? "700 " : ""}${r.size}px ${FACE}`;
export function widthOf(t, r) {                    // a run's width in css px, its letter spacing with it (none after the last letter)
  const k = fontOf(r) + "|" + (r.sp || 0) + "|" + t; let w = seen.get(k);
  if (w === undefined) { pad.font = fontOf(r); if (SPACED) pad.letterSpacing = "0px"; w = pad.measureText(t).width + (r.sp || 0) * Math.max(0, [...t].length - 1); seen.set(k, w); }
  return w;
}
export const lineWidth = runs => runs.reduce((s, r) => s + widthOf(r.t, r), 0);
export function clearWidths() { seen.clear(); }

function letters(ctx, t, x, y, sp, stroke) {       // letters set one by one where the browser has no letter spacing of its own
  const a = [...t]; let s = "";
  a.forEach((c, i) => { const at = x + ctx.measureText(s).width + sp * i; stroke ? ctx.strokeText(c, at, y) : ctx.fillText(c, at, y); s += c; });
}
export const figs = {only: false, seen: false};     // a name's figure (a run with fig) is left out as the name is drawn and drawn alone on a picture of its own, so that it can fade by itself
export const halos = {only: null};                  // a name on dark ground (names.js, tone) is drawn twice: "glow", its glow alone, and "rest", all but the edge the glow stands in place of
const GLOW = 7, passes = (halo, h, i) => halos.only === "glow" ? (halo && halo.g ? [h] : []) : halo && !(halos.only && halo.g) ? [h, i] : [i], edge = (ctx, halo) => { const g = halos.only === "glow"; ctx.lineJoin = "round"; ctx.lineWidth = g ? GLOW : halo.w; ctx.strokeStyle = halo.c || HALO; ctx.globalAlpha = g ? 1 : halo.a; };
export function drawRuns(ctx, runs, x, y, halo) {  // one line, its halo first: x its left, y its baseline
  for (const pass of passes(halo, "halo", "ink")) {
    let at = x;
    for (const r of runs) {
      if (r.fig) figs.seen = true; if (!!r.fig !== figs.only) { at += widthOf(r.t, r); continue; }
      ctx.font = fontOf(r); const sp = r.sp || 0;
      if (SPACED) ctx.letterSpacing = sp + "px";
      if (pass === "halo") { edge(ctx, halo);
        SPACED || !sp ? ctx.strokeText(r.t, at, y) : letters(ctx, r.t, at, y, sp, true); }
      else { ctx.fillStyle = r.c || INK; ctx.globalAlpha = r.a ?? 1;
        SPACED || !sp ? ctx.fillText(r.t, at, y) : letters(ctx, r.t, at, y, sp, false); }
      at += widthOf(r.t, r);
    }
  }
  ctx.globalAlpha = 1; if (SPACED) ctx.letterSpacing = "0px";
}
// a sprite: w by h css px drawn by draw(ctx) at the screen's dots, its place given by ox, oy from the map point it stands by
export function sprite(w, h, ox, oy, draw) {
  const d = window.devicePixelRatio || 1, W = Math.max(1, Math.ceil(w * d)), H = Math.max(1, Math.ceil(h * d));
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const x = c.getContext("2d"); x.scale(d, d); draw(x);
  return {canvas: c, w: W / d, h: H / d, ox, oy, o: 0, x: 0, y: 0};
}
// a block of lines, each its runs: al the side it is set from (0 left, .5 middle, 1 right); lh the lines' heights
export function blockSize(lines, lh) {
  return {w: Math.max(...lines.map(lineWidth)), h: lh.reduce((a, b) => a + b, 0)};
}
export function drawBlock(ctx, lines, lh, al, x, y, halo) {   // x, y: the block's top left
  const W = Math.max(...lines.map(lineWidth)); let top = y;
  lines.forEach((l, i) => { const size = Math.max(...l.map(r => r.size)); drawRuns(ctx, l, x + (W - lineWidth(l)) * al, top + lh[i] / 2 + size * .33, halo); top += lh[i]; });
}
// a name set along a line of points (a river's), its middle at the share u of the line's length
export function alongPath(ctx, t, r, pts, u, halo, dy = 0) {
  const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = L[L.length - 1], w = widthOf(t, r), s0 = total * u - w / 2, at = s => { s = Math.max(0, Math.min(total, s)); let k = 1; while (k < L.length - 1 && L[k] < s) k++;
    const f = (s - L[k - 1]) / ((L[k] - L[k - 1]) || 1), a = pts[k - 1], b = pts[k]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, Math.atan2(b[1] - a[1], b[0] - a[0])]; };
  ctx.font = fontOf(r); if (SPACED) ctx.letterSpacing = "0px"; ctx.textAlign = "center";
  const a = [...t]; let s = "";
  const set = a.map((c, i) => { const cw = widthOf(c, {...r, sp: 0}), x0 = widthOf(s, {...r, sp: 0}) + (r.sp || 0) * i; s += c; const m = s0 + x0 + cw / 2, p = at(m), q = at(m - cw / 2), z = at(m + cw / 2);
    return [c, p[0], p[1], Math.atan2(z[1] - q[1], z[0] - q[0]) || p[2]]; });
  for (const pass of passes(halo, 0, 1)) for (const [c, x, y, g] of set) { ctx.save(); ctx.translate(x, y); ctx.rotate(g);
    if (!pass) { edge(ctx, halo); ctx.strokeText(c, 0, dy); } else { ctx.fillStyle = r.c || INK; ctx.globalAlpha = r.a ?? 1; ctx.fillText(c, 0, dy); }
    ctx.restore(); }
  ctx.textAlign = "left";
}
