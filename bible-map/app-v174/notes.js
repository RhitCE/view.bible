// notes.js: the words shown on the map: a verse beside its place, a birth or a death on its small card, an event with no
// place out at sea. Each is set and placed ahead of its time, clear of the names called out, the journeys and the panels.
import * as S from "./story.js";
import * as CITY from "./city.js";
import {isWater} from "./map.js";
import {INK, lineWidth, drawRuns} from "./text.js";
import {hit, segBox, segX, area, off} from "./field.js";
import * as N from "./names.js";

const PAPER = "#f4ecda", EDGE = "#cdbf9f", RULE = "#1f4fa6", LAND = 10, GAP = 4;
export const CARD = {birth: {rule: "#2c6f73", mark: "#1f160d", list: "#2c6f73"}, death: {rule: "#8c7d6a", mark: "#6b5d4c", list: "#6b5d4c"}};
export function markPoints(kind, h) {                        // the star of a birth, the dagger of a death: its outline from x 0 on the baseline
  if (kind === "birth") { const R = h / (1 + Math.cos(Math.PI / 5)), r = R * .41, cy = -R * Math.cos(Math.PI / 5), w = R * Math.sin(2 * Math.PI / 5), p = [];
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r : R; p.push([w + q * Math.cos(a), cy + q * Math.sin(a)]); } return {p, w: 2 * w, gap: h * .48}; }
  const t = h * .14, hw = t / 2, gx = h * .26, top = -h * .93, bot = h * .07, g0 = top + h * .217, g1 = g0 + t;
  return {p: [[-hw, top], [hw, top], [hw, g0], [gx, g0], [gx, g1], [hw, g1], [0, bot], [-hw, g1], [-gx, g1], [-gx, g0], [-hw, g0]].map(q => [q[0] + gx, q[1]]), w: 2 * gx, gap: h * .17};
}
export const markSvg = (kind, h) => { const m = markPoints(kind, h); return {d: "M" + m.p.map(q => q[0].toFixed(2) + "," + q[1].toFixed(2)).join("L") + "Z", w: m.w}; };

// ---- a note's lines: its head line, then each verse in quotation marks with its reference, LORD as the NKJV prints it
const text = (t, fs, more) => { const out = []; for (const x of t.split(/(LORD)/)) if (x === "LORD") out.push({t: "L", size: fs, ...more}, {t: "ORD", size: fs * .78, ...more}); else if (x) out.push({t: x, size: fs, ...more}); return out; };
function verseRuns(ws, ref, first, last, fs) { const out = text((first ? "“" : "") + ws.join(" ") + (last && ws.length ? "”" : ""), fs); if (ref) out.push({t: (ws.length ? " " : "") + ref, size: fs, i: true, a: .75}); return out; }
function verseOf([w, ref, by], fs) {                          // a verse as the words its lines are broken at, who speaks first ("Abram to Sarai:", set as the references are), and the runs of the words i to k
  const a = by ? by.split(" ") : [], n = a.length, ws = [...a, ...w.split(" ")];
  return {ws, piece: (i, k, r = k === ws.length ? ref : null) => { const b = ws.slice(Math.max(i, n), k), who = i < n ? text(ws.slice(i, Math.min(k, n)).join(" ") + (b.length ? " " : ""), fs, {i: true, a: .75}) : []; return b.length || r ? who.concat(verseRuns(b, r, i <= n && b.length > 0, k === ws.length, fs)) : who; }};
}
function headRuns(ws, ref, last, fs) { const out = text(ws.join(" "), fs); if (last && ref) out.push({t: (ws.length ? " " : "") + ref, size: fs, i: true, a: .75}); return out; }
const splitHead = t => { const m = String(t).match(/^(.*\S)\s*(\([^()]*\))$/); return {ws: (m ? m[1] : String(t)).split(" "), ref: m ? m[2] : null}; };
function headLines(t, fs) { const {ws, ref} = splitHead(t), one = headRuns(ws, ref, true, fs), w1 = lineWidth(one); if (w1 <= fs * 20 || ws.length < 4) return {m: w1, L: [one]};
  let best = null; for (let i = 1; i < ws.length; i++) { const A = headRuns(ws.slice(0, i), ref, false, fs), B = headRuns(ws.slice(i), ref, true, fs), m = Math.max(lineWidth(A), lineWidth(B)); if (!best || m < best.m - .01) best = {m, L: [A, B]}; } return best; }
// a verse in as few lines as keep to a width, as even as that many lines come
function wrap(ws, piece, T) { const W = ws.map((w, k) => lineWidth(piece(k, k + 1))), sp = 2.9; let m = 0;
  const fill = t => { const at = [0]; let x = W[0]; for (let k = 1; k < ws.length; k++) if (x + sp + W[k] > t) { at.push(k); x = W[k]; } else x += sp + W[k]; return at; };
  let at = fill(T), lo = T * .4, hi = T; const n = at.length; for (let i = 0; i < 7; i++) { const c = (lo + hi) / 2, a = fill(c); if (a.length <= n) { hi = c; at = a; } else lo = c; }
  const L = at.map((k, i) => { const r = piece(k, at[i + 1] ?? ws.length); m = Math.max(m, lineWidth(r)); return r; }); return {m, L}; }
export function noteBlock(n, fit) {                          // n: {head, w, ref, by, w2, ref2, by2, more, wide}, or {heads}, several titles; fit: a width to keep to (a small screen)
  const fs = N.sizes().name * .75, L = [], gaps = []; let m = 0; const put = r => { if (L.length) gaps.push(L.length); L.push(...r.L); m = Math.max(m, r.m); };
  const vs = S.verses(n).map(v => verseOf(v, fs)), heads = n.heads || (n.head ? [n.head] : []);
  if (fit) { for (const t of heads) { const h = splitHead(t); put(wrap(h.ws, (i, k) => headRuns(h.ws.slice(i, k), h.ref, k === h.ws.length, fs), fit)); } for (const {ws, piece} of vs) put(wrap(ws, piece, fit)); }
  else {
    const Hs = heads.map(t => headLines(t, fs)), H = Hs[0] || null; let first = null, rest = vs;
    if (n.w) { const {ws, piece} = vs[0]; for (let i = 1; i <= ws.length; i++) { const A = piece(0, i, null), B = piece(i, ws.length), w = Math.max(lineWidth(A), lineWidth(B)); if (!first || w < first.m - .01) first = {m: w, L: [A, B]}; }
      const one = piece(0, ws.length), all = lineWidth(one); if (H && all <= H.m * 1.02) first = {m: all, L: [one]}; rest = vs.slice(1); }
    for (const h of Hs) put(h); if (first) put(first);
    rest.forEach(({ws, piece}, q) => { const one = lineWidth(piece(0, ws.length)), lim = n.wide && q === 0 ? Math.max(m, one / 3) * 1.5 : Math.max(m * 1.1, fs * 14); put(one <= lim ? {m: one, L: [piece(0, ws.length)]} : wrap(ws, piece, lim)); });
  }
  const lh = fs * 1.27, rule = fs * .2, px = fs * .467, py = fs * .2;
  return {kind: "word", L, gaps, fs, lh, rule, px, py, w: Math.ceil(rule + px + m + px), h: Math.ceil(2 * py + lh * L.length + lh * .4 * gaps.length), words: S.noteWords(n)};
}
export function halves(n) {                                   // a note too long for a small screen, in two: read one after the other
  const V = S.allVerses(n); if (V.length < 2) return null; const c = V.map(v => v[0].length), all = c.reduce((a, b) => a + b, 0); let i = 1, best = Infinity, s = 0; for (let k = 1; k < V.length; k++) { s += c[k - 1]; const d = Math.abs(all - 2 * s); if (d < best) { best = d; i = k; } }
  const of = (v, head) => ({head, w: v[0][0], ref: v[0][1], by: v[0][2], more: v.slice(1)}); return [of(V.slice(0, i), n.head), of(V.slice(i))];
}
export function cardBlock(ps, place) {                       // a birth's or a death's card, one line: the mark and the title, a family's in turn
  const fs = N.sizes().name * .75, lh = fs * 1.27, rule = fs * .2, px = fs * .467, py = fs * .2, mk = k => markPoints(k, fs * (k === "birth" ? .693 : .767)), t = p => place ? `${p.line} · ${place}` : p.line;
  const R = new Map(ps.map(p => { const h = S.telling.bare && splitHead(p.line); return [p, h && h.ref ? [...headRuns(h.ws, h.ref, true, fs), ...(place ? [{t: ` · ${place}`, size: fs}] : [])] : [{t: t(p), size: fs}]]; }));   // (told by the events alone: its reference with it)
  const m = Math.max(...ps.map(p => mk(p.kind).w + mk(p.kind).gap)), w = Math.max(...ps.map(p => lineWidth(R.get(p))));
  return {kind: "card", ps, runs: p => R.get(p), mk, fs, lh, rule, px, py, w: Math.ceil(rule + px + m + w + px), h: Math.ceil(2 * py + lh), words: ps[0].line};
}
export function drawPaper(D, x, y, p) { return ctx => {      // the paper, its edge, the rule down its left, the words
  ctx.fillStyle = PAPER; ctx.fillRect(x, y, D.w, D.h); ctx.strokeStyle = EDGE; ctx.lineWidth = 1; ctx.strokeRect(x + .5, y + .5, D.w - 1, D.h - 1);
  ctx.fillStyle = D.kind === "card" ? CARD[p.kind].rule : RULE; ctx.fillRect(x, y, D.rule, D.h); const x0 = x + D.rule + D.px;
  if (D.kind === "card") { const m = D.mk(p.kind), base = y + D.py + D.lh / 2 + .345 * D.fs; ctx.fillStyle = CARD[p.kind].mark; ctx.beginPath(); m.p.forEach((q, i) => i ? ctx.lineTo(x0 + q[0], base + q[1]) : ctx.moveTo(x0 + q[0], base + q[1])); ctx.closePath(); ctx.fill(); drawRuns(ctx, D.runs(p), x0 + m.w + m.gap, base, null); return; }
  D.L.forEach((l, i) => drawRuns(ctx, l, x0, y + D.py + D.lh * (i + .5 + .4 * D.gaps.filter(g => i >= g).length) + .345 * D.fs, null)); }; }

// ---- where the words go. A cost for every spot about the place, by what the paper and its leader would cover
const round = v => Math.round(v);
function cost(F, b, segs, at, o, lim = Infinity) {          // (no further than lim: a spot already dearer than the best is let go)
  if (!F.inside(b, 6)) return Infinity; let c = 0;
  for (const p of F.panels) { const a = area(b, [p[0] - 4, p[1] - 4, p[2] + 4, p[3] + 4]); if (a) c += a * 12 + 600; }
  if (c >= lim) return Infinity; for (const q of F.names) { const a = area(b, q.b); if (a) c += a * (q.hard ? 14 : .9) + (q.hard ? 260 : 26); }
  if (c >= lim) return Infinity; for (const s of F.segs) if (Math.max(s[0], s[2]) > b[0] - 2 && Math.min(s[0], s[2]) < b[2] + 2 && Math.max(s[1], s[3]) > b[1] - 2 && Math.min(s[1], s[3]) < b[3] + 2 && segBox(s, b, 2)) c += s.soft ? 30 : 320;
  for (const d of F.dots) if (d[0] > b[0] - d[2] - 2 && d[0] < b[2] + d[2] + 2 && d[1] > b[1] - d[2] - 2 && d[1] < b[3] + d[2] + 2) c += d[2] > 4 ? 700 : 18;
  if (c >= lim) return Infinity; const keep = o.keep && (o.keepS ||= o.keep.map(q => F.scr(q[0], q[1]))), path = o.path && (o.pathS ||= o.path.map(q => F.scr(q[0], q[1])));
  for (const p of keep || []) { if (p[0] > b[0] - 10 && p[0] < b[2] + 10 && p[1] > b[1] - 10 && p[1] < b[3] + 10) c += 800; }
  if (path) for (let i = 1; i < path.length; i++) if (segBox([...path[i - 1], ...path[i]], b, 5)) { c += 900; break; }
  if (F.near("way", b, 3)) c += 320; if (F.near("jl", b, 3)) c += 260; if (F.near("riv", b, 1)) c += 12; if (c >= lim) return Infinity;
  for (const s of segs) { for (const q of F.names) if (Math.max(s[0], s[2]) > q.b[0] - 1 && Math.min(s[0], s[2]) < q.b[2] + 1 && Math.max(s[1], s[3]) > q.b[1] - 1 && Math.min(s[1], s[3]) < q.b[3] + 1 && segBox(s, q.b, 1)) c += q.hard ? 420 : 40; for (const t of F.segs) if (Math.hypot(s[0] - t[0], s[1] - t[1]) < 14) { const g = Math.abs(Math.atan2(Math.sin(Math.atan2(s[3] - s[1], s[2] - s[0]) - Math.atan2(t[3] - t[1], t[2] - t[0])), Math.cos(Math.atan2(s[3] - s[1], s[2] - s[0]) - Math.atan2(t[3] - t[1], t[2] - t[0])))); if (g < .45) c += 300; }
    for (const t of F.segs) if (segX(s, t)) c += t.soft ? 220 : 420;   // its leader across another
    for (const d of F.dots) { const m = d[2] + 1.5; if (Math.hypot(d[0] - at[0], d[1] - at[1]) > d[2] + 6 && Math.max(s[0], s[2]) > d[0] - m && Math.min(s[0], s[2]) < d[0] + m && Math.max(s[1], s[3]) > d[1] - m && Math.min(s[1], s[3]) < d[1] + m && off(d[0], d[1], s) < m) c += d[2] > 4 || d[3] ? 340 : 60; }
    if (F.cross("way", s, 9)) c += 130; if (path) { const p = path; if (p.length > 1) { const g = Math.atan2(s[3] - s[1], s[2] - s[0]) - Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]); if (Math.abs(Math.atan2(Math.sin(g), Math.cos(g))) < .4) c += 300; } } }
  if (o.dry && segs.some(s => F.wetLine(s))) c += 500;
  if (o.lake) c += F.wet(b) * 5000;
  if (F.town) c += CITY.covered(F, b) * 260;
  return c;
}
function leadered(F, P, D, w, o) {                           // the paper at the end of a leader: w {sx, sy, L, a}
  const p = F.scr(P[0], P[1]), A = w.a * Math.PI / 180, q = [w.sx * w.L * Math.cos(A), w.sy * w.L * Math.sin(A)]; q[1] = Math.floor(p[1] + q[1]) + .5 - p[1];
  const r = q[0] + w.sx * LAND, x = round(p[0] + (w.sx > 0 ? r : r - D.w)) - p[0], y = round(p[1] + q[1] - D.h / 2) - p[1], rb = [x, y, x + D.w, y + D.h], up = D.h / 2 - D.py - D.lh / 2;
  if (up > 1) { const h = q[1] - up; if (Math.abs(h) >= 12 && Math.abs(h) >= Math.abs(q[0]) * .577 && Math.abs(h) <= Math.abs(q[0]) * 3.8) q[1] = h; else if (Math.abs(h) >= 12 && Math.abs(h) < Math.abs(q[0]) && Math.abs(q[0]) - Math.abs(h) > 0) { q[0] = w.sx * Math.abs(h); q[1] = h; } else { rb[1] += up; rb[3] += up; } }   // (the landing meets the box's first line: the box stands where it did and the leader comes up to it, never under 30 degrees; else the box comes down to the leader)
  const u = (o.from ?? 3.5) / Math.hypot(q[0], q[1]), rs = [[q[0] * u, q[1] * u, q[0], q[1]], [q[0], q[1], w.sx > 0 ? x : x + D.w, q[1]]];
  return {P, rb, rs, b: N.shift(rb, p), segs: rs.map(v => N.shift(v, p))};
}
function loose(F, P, D, o) {                                 // on no leader: over the whole map in view, where it covers the least
  const p = F.scr(P[0], P[1]); let best = null;
  const at = (x, y) => { const b = [x, y, x + D.w, y + D.h], c = cost(F, b, [], p, o, best ? best.cost : Infinity) + Math.hypot(x + D.w / 2 - p[0], y + D.h / 2 - p[1]) * .35 + (o.sea ? (1 - F.wet(b, 4)) * 900 : 0); if (c < Infinity && (!best || c < best.cost)) best = {cost: c, x, y}; };
  for (let y = 10; y < F.H - D.h - 6; y += 22) for (let x = 10; x < F.W - D.w - 6; x += 34) at(x, y);
  if (!best) return null; const b0 = best; for (const i of [-17, -8, 0, 8, 17]) for (const k of [-11, -5, 0, 5, 11]) at(round(b0.x + i), round(b0.y + k));
  const rb = [best.x - p[0], best.y - p[1], best.x - p[0] + D.w, best.y - p[1] + D.h]; return {P, rb, rs: [], b: N.shift(rb, p), segs: [], cost: best.cost};
}
export function placeNote(F, P, D, o = {}) {                 // o: {fix, path, keep, from}
  const p = F.scr(P[0], P[1]); o = {...o, lake: isWater(P[0], P[1]), dry: !isWater(P[0], P[1])}; let best = null;
  const test = (w, more = 0) => { const r = leadered(F, P, D, w, o), c = cost(F, r.b, r.segs, p, o, best ? best.cost : Infinity) + (w.sx > 0 ? 60 : 0) + w.L * .5 + more; if (c < Infinity && (!best || c < best.cost - 1e-6)) best = {...r, cost: c}; return c; };
  if (o.fix) { const c = test({...o.fix, a: Math.max(30, o.fix.a)}); if (c < 900) return finish(D, best); best = null; }
  for (const L of [70, 56, 84, 42, 104, 128, 150]) for (const a of [60, 45, 30, 75]) for (const sx of [-1, 1]) for (const sy of [-1, 1]) test({sx, sy, L, a});
  if (!best || best.cost > 700) for (const L of [200, 260, 330]) for (const a of [60, 45, 30]) for (const sx of [-1, 1]) for (const sy of [-1, 1]) test({sx, sy, L, a}, 60);
  if (!best || best.cost > 1500) { const r = loose(F, P, D, o); if (r && (!best || r.cost + 400 < best.cost)) best = r; }
  return best ? finish(D, best) : null;
}
const SEA = [70, 545];                                       // off Canaan's coast, where an event with no place is told
export function seaPoint(F) { const s = F.scr(SEA[0], SEA[1]), ix = Math.min(220, F.W * .3), iy = Math.min(130, F.H * .3), q = [Math.min(Math.max(s[0], ix), F.W - ix), Math.min(Math.max(s[1], iy), F.H - iy)]; return F.mp(q[0], q[1]); }
export function placeSea(F, D) {
  const P = seaPoint(F), p = F.scr(P[0], P[1]); let best = null; const spots = [[0, 0]]; for (let r = 24; r <= 300; r += 24) for (let i = 0; i < 12; i++) spots.push([r * Math.cos(i * Math.PI / 6), r * Math.sin(i * Math.PI / 6)]);
  for (const wet of [true, false]) { for (const [dx, dy] of spots) { const x = round(p[0] + dx - D.w / 2), y = round(p[1] + dy - D.h / 2), b = [x, y, x + D.w, y + D.h]; if (!F.inside(b, 8)) continue; if (wet && F.wet(b, 2) < .99) continue;
      const c = cost(F, b, [], p, {}) + Math.hypot(dx, dy) * .4 + (wet ? 0 : (1 - F.wet(b, 4)) * 900); if (!best || c < best.cost) best = {cost: c, x, y}; if (c < 60) break; } if (best && best.cost < 400) break; }
  const r = best && best.cost < 400 ? best : null; if (!r) { const l = loose(F, P, D, {sea: true}); if (!l) return null; if (!best || l.cost < best.cost) return finish(D, l); }
  const rb = [best.x - p[0], best.y - p[1], best.x - p[0] + D.w, best.y - p[1] + D.h]; return finish(D, {P, rb, rs: [], b: N.shift(rb, p), segs: [], cost: best.cost});
}
function finish(D, r) { r.kind = "note"; r.D = D; const set = p => ({...r, draw: drawPaper(D, r.rb[0], r.rb[1], p)}); if (D.kind === "card") r.pages = D.ps.map(set); r.draw = drawPaper(D, r.rb[0], r.rb[1], D.kind === "card" ? D.ps[0] : null); return r; }

// ---- a person's card on its place's name: over it, else under it; r: the name as placed
export function cardOn(F, r, D) {
  const p = F.scr(r.P[0], r.P[1]), al = r.sx === 0 || r.sx == null ? 0 : r.sx, x = v => v > 0 ? r.rb[0] : v < 0 ? r.rb[2] - D.w : (r.rb[0] + r.rb[2]) / 2 - D.w / 2; let best = null;
  for (const [a, k] of (al ? [[al, 0], [al, 1]] : [[0, 0], [0, 1], [1, 0], [-1, 0], [1, 1], [-1, 1]])) { const X = round(p[0] + x(a)) - p[0], Y = round(p[1] + (k ? r.rb[3] + 5 : r.rb[1] - 5 - D.h)) - p[1], rb = [X, Y, X + D.w, Y + D.h], b = N.shift(rb, p); if (!F.inside(b, 6)) continue;
    let c = cost(F, b, [], p, {}) + k * 20; if (hit(b, [p[0] - 6, p[1] - 6, p[0] + 6, p[1] + 6])) c += 600; if ((r.rs || []).some(s => segBox(N.shift(s, p), b, 1))) c += 500; if (!best || c < best.cost) best = {P: r.P, rb, rs: [], b, segs: [], cost: c}; }
  return best && best.cost < 500 ? finish(D, best) : null;
}
// how long the words are read
export const readTime = (D, least = 0) => Math.max(least, S.readMs(S.wordsIn(D.words)));
