// field.js: the room on the map at one resting camera: what is already placed, and whether a name, a leader or a note fits.
import {isWater} from "./map.js";
export const hit = (a, b, m = 0) => a[0] < b[2] + m && a[2] > b[0] - m && a[1] < b[3] + m && a[3] > b[1] - m;
export function segBox(s, b, m = 0) {                        // does a line [x0, y0, x1, y1] touch a box grown by m
  const x0 = b[0] - m, y0 = b[1] - m, x1 = b[2] + m, y1 = b[3] + m, dx = s[2] - s[0], dy = s[3] - s[1]; let t0 = 0, t1 = 1;
  for (const [p, q] of [[-dx, s[0] - x0], [dx, x1 - s[0]], [-dy, s[1] - y0], [dy, y1 - s[1]]]) {
    if (Math.abs(p) < 1e-9) { if (q < 0) return false; } else { const r = q / p; if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; } } }
  return true;
}
export function segX(a, b) { const c = (p, q, r, s, t, u) => (r - p) * (u - q) - (s - q) * (t - p);
  const d1 = c(b[0], b[1], b[2], b[3], a[0], a[1]), d2 = c(b[0], b[1], b[2], b[3], a[2], a[3]), d3 = c(a[0], a[1], a[2], a[3], b[0], b[1]), d4 = c(a[0], a[1], a[2], a[3], b[2], b[3]); return d1 * d2 < 0 && d3 * d4 < 0; }
export const off = (p, q, s) => { const dx = s[2] - s[0], dy = s[3] - s[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p - s[0]) * dx + (q - s[1]) * dy) / l)) : 0; return Math.hypot(s[0] + dx * t - p, s[1] + dy * t - q); };
export const segGap = (a, b) => segX(a, b) ? 0 : Math.min(off(a[0], a[1], b), off(a[2], a[3], b), off(b[0], b[1], a), off(b[2], b[3], a));   // how near two lines come
export function inRings(R, x, y) { let c = false; for (const r of R) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if (a[1] > y !== b[1] > y && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
export const area = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
const CELL = 4;
// does a box lie on a ring [x, y, r, open]: anywhere in it, or (open) only across its line
export function onRing(b, r) { const dx = Math.max(b[0] - r[0], 0, r[0] - b[2]), dy = Math.max(b[1] - r[1], 0, r[1] - b[3]); if (Math.hypot(dx, dy) >= r[2] + 1) return false; return !r[3] || Math.hypot(Math.max(Math.abs(b[0] - r[0]), Math.abs(b[2] - r[0])), Math.max(Math.abs(b[1] - r[1]), Math.abs(b[3] - r[1]))) > r[2] - 1; }
export class Field {
  constructor(cam, peek = 0, panels = []) { this.c = cam; this.z = cam.w / cam.cw; this.W = cam.cw; this.H = cam.ch - peek; this.names = []; this.dots = []; this.segs = []; this.rounds = []; this.panels = panels; this.nx = Math.ceil(cam.cw / CELL) + 1; this.ny = Math.ceil(cam.ch / CELL) + 1; this.grid = {}; }
  scr(x, y) { return [(x - this.c.x) / this.z + this.W / 2, (y - this.c.y) / this.z + this.c.ch / 2]; }
  mp(x, y) { return [(x - this.W / 2) * this.z + this.c.x, (y - this.c.ch / 2) * this.z + this.c.y]; }
  line(kind, pts) {                                          // a line on the map (a river, a journey), kept clear of
    const G = this.grid[kind] ||= new Uint8Array(this.nx * this.ny); G.sum = null; let a = this.scr(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) { const b = this.scr(pts[i][0], pts[i][1]); let dx = b[0] - a[0], dy = b[1] - a[1], t0 = 0, t1 = 1, out = false;
      for (const [p, q] of [[-dx, a[0] + 8], [dx, this.W + 8 - a[0]], [-dy, a[1] + 8], [dy, this.c.ch + 8 - a[1]]]) { if (Math.abs(p) < 1e-9) { if (q < 0) out = true; } else { const r = q / p; if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r); } }
      if (!out && t0 <= t1) { const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) * (t1 - t0) / 2)); for (let k = 0; k <= n; k++) { const t = t0 + (t1 - t0) * k / n, x = Math.floor((a[0] + dx * t) / CELL), y = Math.floor((a[1] + dy * t) / CELL); if (x >= 0 && y >= 0 && x < this.nx && y < this.ny) G[y * this.nx + x] = 1; } }
      a = b; }
  }
  near(kind, b, m = 0) {                                     // does the line of that kind run within m px of a box: by sums of the squares it runs through, made once
    const G = this.grid[kind]; if (!G) return false; const w = this.nx + 1; let A = G.sum; if (!A) { A = G.sum = new Int32Array(w * (this.ny + 1)); for (let y = 0; y < this.ny; y++) { let r = 0; for (let x = 0; x < this.nx; x++) { r += G[y * this.nx + x]; A[(y + 1) * w + x + 1] = A[y * w + x + 1] + r; } } }
    const x0 = Math.max(0, Math.floor((b[0] - m) / CELL)), x1 = Math.min(this.nx - 1, Math.floor((b[2] + m) / CELL)) + 1, y0 = Math.max(0, Math.floor((b[1] - m) / CELL)), y1 = Math.min(this.ny - 1, Math.floor((b[3] + m) / CELL)) + 1; return x1 > x0 && y1 > y0 && A[y1 * w + x1] - A[y0 * w + x1] - A[y1 * w + x0] + A[y0 * w + x0] > 0; }
  cross(kind, s, skip = 0) { const G = this.grid[kind]; if (!G) return false; const L = Math.hypot(s[2] - s[0], s[3] - s[1]), n = Math.max(1, Math.ceil(L / 2)), on = (x, y) => { const i = Math.floor(x / CELL), j = Math.floor(y / CELL); return i >= 0 && j >= 0 && i < this.nx && j < this.ny && G[j * this.nx + i]; };   // (with a hair about it, so no line slips between two squares)
    for (let k = 0; k <= n; k++) { const t = k / n; if (t * L < skip) continue; const x = s[0] + (s[2] - s[0]) * t, y = s[1] + (s[3] - s[1]) * t; if (on(x - 1.2, y - 1.2) || on(x + 1.2, y - 1.2) || on(x - 1.2, y + 1.2) || on(x + 1.2, y + 1.2)) return true; } return false; }
  sameWater(a, b) { const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5)); for (let k = 0; k <= n; k++) { const q = this.mp(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n); if (!isWater(q[0], q[1])) return false; } return true; }   // over water all the way: the same sea or lake
  inside(b, m = 8) { return b[0] >= m && b[1] >= m && b[2] <= this.W - m && b[3] <= this.H - m; }
  onMap(p, m = 0) { return p[0] >= m && p[1] >= m && p[0] <= this.W - m && p[1] <= this.H - m; }
  wet(b, m = 0) { let n = 0, w = 0; for (let j = 0; j <= 3; j++) for (let i = 0; i <= 10; i++) { const q = this.mp(b[0] - m + (b[2] - b[0] + 2 * m) * i / 10, b[1] - m + (b[3] - b[1] + 2 * m) * j / 3); n++; if (isWater(q[0], q[1])) w++; } return w / n; }
  wetLine(s) { for (let k = 0; k <= 6; k++) { const q = this.mp(s[0] + (s[2] - s[0]) * k / 6, s[1] + (s[3] - s[1]) * k / 6); if (isWater(q[0], q[1])) return true; } return false; }
  // is a box clear: of names (n px apart, v above and below; the map's own names give way to a caption but not to each other: firm), leaders, dots (but the one at its own point), the panels; and, where asked, of lines
  clear(b, o = {}) {
    const n = o.n ?? 5, v = o.v ?? n, at = o.at, d = o.d ?? 2, h = b[3] - b[1];
    for (const q of this.names) { if (q === o.skip) continue; const c = q.b, g = q.soft && !o.firm ? 4 : 99, a = o.apart && q.apart || 0, x = Math.max(q.hard && o.v ? 12 : Math.min(n, g), a), y = Math.max(Math.min(v, g), q.v && o.v ? q.v : 0, a * .6); if (b[1] >= c[3] + y || b[3] <= c[1] - y || b[2] <= c[0] - Math.max(12, a) || b[0] >= c[2] + Math.max(12, a)) continue;
      if (b[0] < c[2] + x && b[2] > c[0] - x) return false; if (o.v && Math.min(b[3], c[3]) - Math.max(b[1], c[1]) > .5 * Math.min(h, c[3] - c[1])) return false; }   // (on one line, wider apart, so two are not read as one)
    for (const s of this.segs) if (Math.max(s[0], s[2]) > b[0] - 3 && Math.min(s[0], s[2]) < b[2] + 3 && Math.max(s[1], s[3]) > b[1] - 3 && Math.min(s[1], s[3]) < b[3] + 3 && segBox(s, b, 3)) return false;
    const g0 = Math.max(d, 0); for (const q of this.dots) if ((d >= 0 || q[3]) && !(q[4] > o.upto) && !(at && Math.hypot(q[0] - at[0], q[1] - at[1]) < 6) && b[0] < q[0] + q[2] + g0 && b[2] > q[0] - q[2] - g0 && b[1] < q[1] + q[2] + g0 && b[3] > q[1] - q[2] - g0) return false;   // (d under 0: the small dots of places not named may be written over, never a named one's; upto: those of lesser towns may)
    for (const r of this.rounds) if (onRing(b, r)) return false;
    for (const p of this.panels) if (hit(b, p, 4)) return false;
    for (const [k, m] of Object.entries(o.lines || {})) if (this.near(k, b, m)) return false;
    return true;
  }
  free(b, segs = []) {                                       // clear of all but the map's own lettering, which stands as the map itself has it
    if (this.names.some(q => hit(b, q.b, q.own ? -2 : 1)) || this.segs.some(s => !s.own && segBox(s, b, 1)) || this.dots.some(q => q[3] && hit(b, [q[0] - q[2], q[1] - q[2], q[0] + q[2], q[1] + q[2]])) || this.panels.some(p => hit(b, p, 2))) return false;
    return segs.every(s => !this.names.some(q => !q.own && segBox(s, q.b, 1)) && !this.panels.some(p => segBox(s, p, 1))); }
  clearLine(s, o = {}) {                                     // and a leader
    const x0 = Math.min(s[0], s[2]), x1 = Math.max(s[0], s[2]), y0 = Math.min(s[1], s[3]), y1 = Math.max(s[1], s[3]), at = o.at;
    for (const q of this.names) { const b = q.b; if (x1 > b[0] - 2 && x0 < b[2] + 2 && y1 > b[1] - 2 && y0 < b[3] + 2 && segBox(s, b, 2)) return false; }
    for (const q of this.dots) { const m = q[2] + 1; if (!(q[4] > o.upto) && x1 > q[0] - m && x0 < q[0] + m && y1 > q[1] - m && y0 < q[1] + m && !(at && Math.hypot(q[0] - at[0], q[1] - at[1]) < 6) && segBox(s, [q[0] - m, q[1] - m, q[0] + m, q[1] + m])) return false; }
    for (const t of this.segs) if (x1 > Math.min(t[0], t[2]) - 5 && x0 < Math.max(t[0], t[2]) + 5 && y1 > Math.min(t[1], t[3]) - 5 && y0 < Math.max(t[1], t[3]) + 5 && segGap(s, t) < 4.5) return false;
    for (const r of this.rounds) if (!r[3] && Math.hypot(s[0] - r[0], s[1] - r[1]) > r[2] && off(r[0], r[1], s) < r[2] + 1) return false;
    for (const p of this.panels) if (x1 > p[0] - 2 && x0 < p[2] + 2 && y1 > p[1] - 2 && y0 < p[3] + 2 && segBox(s, p, 2)) return false;
    for (const k of o.lines || []) if (this.cross(k, s, 7)) return false;
    return true;
  }
  add(b, segs = [], more = {}) { this.names.push({b, ...more}); if (more.soft) for (const s of segs) s.soft = true; this.segs.push(...segs); }
  mid() { const f = this.hard(); f.segs = this.segs; return f; }   // without the map's own names, but clear of their leaders
  hard() { const f = this.copy(); f.names = f.names.filter(n => !n.soft); f.segs = f.segs.filter(s => !s.soft); return f; }   // without the map's own names, which give way
  dot(p, r = 2.5, hard = false) { this.dots.push([p[0], p[1], r, hard]); }
  copy() { const f = Object.create(Field.prototype); Object.assign(f, this); f.names = this.names.slice(); f.dots = this.dots.slice(); f.segs = this.segs.slice(); f.rounds = this.rounds.slice(); f.panels = this.panels.slice(); f.grid = {...this.grid}; return f; }
}
