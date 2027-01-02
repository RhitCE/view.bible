// names.js: which names stand on the map in a year and a view, and where each one goes. Everything is placed ahead for the
// camera the map will rest at, most important first, each clear of all placed before it; a name with no clear spot is left
// out, and before the Gospels its dot with it. Nothing here moves: the clock shows what this has worked out.
import * as S from "./story.js";
import {isWater, refs, inNear, quiet} from "./map.js";
import {INK, HALO, widthOf, lineWidth, drawRuns, sprite, alongPath, fontOf, figs, halos} from "./text.js";
import {Field, hit, segBox, segX, inRings, area} from "./field.js";
import * as SPOTS from "./spots.js";
import * as CITY from "./city.js";

const H = {name: {w: 2.4, a: .9}, land: {w: 2.8, a: .55, g: 1}, note: {w: 2, a: .85}, none: null};
// The color of each kind of name (at the owner's word, 01/02/2027): the peoples and the kingdoms orange; the lands, the provinces and the islands brown; the wildernesses, the plains and
// the valleys brown too, in lower case, smaller and set wider; the mountains and their ranges near black, slanted, in lower case; Israel's household blue, as its tribes are; the seas softer than the land's names.
// "small" and "wide": a lower case name's size to the capitals of a land's, and the space between its letters
const BROWN = "#5c3f22", FOLK = "#8f4e12", NAVY = "#1b3370", SEA = "#556362", WILD = /^(wilderness|plain|valley)$/, LOW = {wild: {small: 1.12, wide: .16, c: BROWN}, mount: {small: 1.15, wide: .03, c: INK}};
const sortBy = (kind, name) => WILD.test(kind) || (!kind && /\b(wilderness|plains?|valley)\b/i.test(name)) ? "wild" : /^(range|mountain|hill)$/.test(kind) || (!kind && /^(the )?(mount|mountains?|hills?)\b/i.test(name)) ? "mount" : "land";
const LAND = 10, GAP = 4, STOP = 3.5, LEAD = 1.25, DOT = 2.25;
export const set = {large: false, mode: "year"};             // Names: large or normal; names in their years, all, or none
const rem = () => (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16) / 16;
let R1 = 0; export const sizes = () => { R1 ||= rem(); const k = R1 * (set.large ? 1.2 : 1); return {name: 15 * k, note: 11.7 * k, via: 13 * k, region: 13 * k, anchor: 13 * R1 + (set.large ? 2 : 0), tribe: 11.5 * k}; };
export const newSizes = () => { R1 = 0; };

// ---- the years before the Gospels (at the owner's word, 12/30/2026). Near: the peoples, the tribes, the towns, the ranges and the peaks,
// and no land's name; far: the lands, the peoples and the great towns. A town's name stands right of its dot, else left of it, else on a
// leader, and a dot stands only with its name; no king is named, but his town. The letters are the earlier ones (at the owner's word,
// 01/01/2027): the story's names as in the other years, the map's own as its drawing has them. TOWN and LOOK are no letters now but the room
// each name is given, by which it has its place. (The Gospel and Acts years keep their own: D060, D064.)
export const early = y => !S.fresh(y);
const NIGH = .87, REACH = [99, 99, 1, NIGH, .45], TOWN = [15, 15, 13.5, 12.5, 12];   // near: closer than this share of the land's own scale; how far out a town of each rank is named (0: a town the story's own areas are drawn for), and its room
const LOOK = {people: {z: 13, b: true, sp: .12}, land: {z: 13, sp: .3}, wild: {z: 13, i: true, sp: .3}, range: {z: 14.5, i: true, sp: .03}, peak: {z: 12.5, i: true}};
const unit = () => { R1 ||= rem(); return R1 * (set.large ? 1.2 : 1); }, nigh = c => c.w / c.cw * (c.big || 1) / refs().z;
export const townSize = () => TOWN[2] * unit(), named = (s, y) => (s.labs || []).some(l => S.bitOn("L", S.nameRow(y), l.n) && l.kind !== "spot height");   // (a dot with a name in that year)
export const look = (kind, t, more) => { const o = LOOK[kind], size = o.z * unit(); return {t, size, b: !!o.b, i: !!o.i, sp: (o.sp || 0) * size, ...more}; };
const drawnAt = (F, L) => { const o = F.c.only, top = o ? Math.max(11, Math.min(15, L.fs * L.T[2] / o.z)) : 17; return Math.max(L.caps ? 9 : 10, Math.min(top, L.fs * L.T[2] / F.z)) / L.fs; };   // how many times its drawing's size the map's own lettering has here: no smaller than 10 css px (capitals 9), no larger than 17
const lowSize = (q, k) => q.low ? Math.max(LEAST, q.size * k - TWO) * q.low.small : q.size * k, ownLine = (q, t, k) => { const size = lowSize(q, k); return {runs: [{t, fig: q.fig, size, b: q.b, i: q.i, sp: q.low ? q.low.wide * size : q.sp * k, c: q.c}], fs: size, lh: size * 1.12, halo: q.h && {...q.h, w: Math.max(1.6, q.h.w * k)}}; };   // a line of it in its own letters
const mix = (hex, w, t) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), a = p(hex), b = p(w); return "#" + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, "0")).join(""); };
const norm = s => String(s || "").toLowerCase().replace(/[*‡]/g, "").replace(/^the\s+/, "").replace(/\s+/g, " ").trim();

// ---- the Base Map's own names and dots, read once
const STYLE = {Ltown: {c: INK, b: 1, h: {w: 1.6, a: .9}}, Lsite: {c: "#2a1f14", i: 1, h: {w: 1.3, a: .85}}, Lnote: {c: "#2a1f14", i: 1, h: {w: 1.1, a: .85}}, Lregion: {c: BROWN, h: {w: 2.2, a: .55, g: 1}}, Lheight: {c: INK, h: {w: 1.1, a: .85}}, Lmountain: {c: INK, i: 1, h: {w: 1.6, a: .6}}, water: {c: "#4a5b5c", i: 1, h: null}};
const WET = new Set(["water", "river", "brook", "sea", "lake"]), LANDS = new Set(["region", "wilderness", "plain", "valley", "range"]);
export let LAB = [], SYM = []; let RIV = [], TRI = [], MORE = [];
const sp = (v, size) => v ? (/em$/.test(v) ? parseFloat(v) * size : parseFloat(v)) : 0;
export function build() {
  const N = S.T.names; LAB = []; SYM = [];
  for (const w of N.windows) {
    const T = w.tr, by = new Map();
    for (const s of w.symbols) { const p = s.parts[0], a = p.a, o = {id: s.id, n: s.n, kind: s.kind, win: w.key, k: T[2]}; by.set(s.id, o); SYM.push(o);
      if (p.e === "circle") { let r = +a.r; if ((w.key === "t" || w.key === "o") && r > 1.71) r = 1.7008; Object.assign(o, {x: T[0] + a.cx * T[2], y: T[1] + a.cy * T[2], r: r * T[2], fill: a.fill, stroke: a.stroke, sw: (+a["stroke-width"] || 0) * T[2]}); }
      else { const q = a.points.trim().split(/\s+/).map(v => v.split(",").map(Number)).map(v => [T[0] + v[0] * T[2], T[1] + v[1] * T[2]]); Object.assign(o, {tri: q, x: (Math.min(...q.map(v => v[0])) + Math.max(...q.map(v => v[0]))) / 2, y: (Math.min(...q.map(v => v[1])) + Math.max(...q.map(v => v[1]))) / 2, r: 2.4 * T[2], fill: a.fill}); } }
    for (const l of w.labels) {
      const L = {id: l.id, n: l.n, kind: l.kind, text: l.text, caps: l.caps, fs: l.fs, pid: l.pid, place: l.place, role: l.role, of: l.of, kg: l.kg, weight: l.weight || 0, up: l.up, line: l.line, figure: l.fig, win: w.key, T, sym: by.get(l.sym) || null, wet: WET.has(l.kind), land: LANDS.has(l.kind) || (l.caps && !WET.has(l.kind) && l.kind !== "settlement"), parts: [], lead: null, nb: !!l.nb};
      for (const p of l.parts) {
        if (p.e === "polyline") { if (l.pid !== LAKE) L.lead = p.a.points.trim().split(/\s+/).map(v => v.split(",").map(Number)); continue; }
        const cls = (p.c || "").split(" ").pop(), st = STYLE[cls] || STYLE.Lnote, size = parseFloat(p.a["font-size"]) || 8, s = p.s || {}, q = {size, sp: sp(s["letter-spacing"], size), c: st.c, b: !!st.b, i: s["font-style"] ? s["font-style"] === "italic" : !!st.i, h: st.h, cls, an: p.a["text-anchor"] || "start", x: +p.a.x || 0, y: +p.a.y || 0};
        const tp = (p.k || []).find(k => k.e === "textPath");
        if (tp) { const u = (tp.k || [])[0]; q.path = (tp.a.href || "").slice(1); q.u = /%$/.test(tp.a.startOffset || "") ? parseFloat(tp.a.startOffset) / 100 : null; q.s0 = q.u == null ? parseFloat(tp.a.startOffset) || 0 : 0; q.an = tp.a["text-anchor"] || "start"; q.dy = u && u.a ? parseFloat(u.a.dy) || 0 : 0; q.t = u ? u.t : tp.t; }
        else { q.t = p.t || ""; if ((p.k || []).some(k => k.t === "*")) q.star = true; const r = /rotate\(([-\d.]+)[ ,]+([-\d.]+)[ ,]+([-\d.]+)\)/.exec(p.a.transform || ""); if (r && Math.abs(+r[1]) > .5) q.rot = r.slice(1).map(Number); }
        if (/^\(also|^\(/.test(q.t) && /^the great sea$/i.test(l.text)) continue;
        q.fig = /^\s*\(?(\d+%|under 10%)\)?\s*$/.test(q.t); L.parts.push(q);
      }
      if (!L.parts.length) continue; const low = L.caps && (WILD.test(L.kind) ? LOW.wild : L.kind === "range" ? LOW.mount : null); if (low) { L.low = true; for (const q of L.parts) if (q.cls === "Lregion" && !q.fig) Object.assign(q, {low, c: low.c, i: true}); }   // (its words in lower case: labText)
      if (!L.sym && L.kind === "settlement" && !/^\d+$/.test(L.text)) {      // a town whose dot the map does not name: the dot its line points to, else the one its letters stand by; the place's own where two lie there
        const b = l.box, off = v => Math.hypot(Math.max(b[0] - v[0], 0, v[0] - b[2]), Math.max(b[1] - v[1], 0, v[1] - b[3])), g = L.lead, e = g && (off(g[0]) > off(g[g.length - 1]) ? g[0] : g[g.length - 1]), at = o => [(o.x - T[0]) / T[2], (o.y - T[1]) / T[2]], d = S.dotOf(L.pid), own = d && at({x: d[0], y: d[1]});
        let best = null; for (const o of by.values()) { if (o.kind !== "settlement") continue; const q = at(o), m = e ? Math.hypot(q[0] - e[0], q[1] - e[1]) : off(q); if (m > (e ? 3.3 : 4)) continue; const v = own ? Math.hypot(q[0] - own[0], q[1] - own[1]) : m; if (!best || v < best.v - .01) best = {o, v}; } if (best) L.sym = best.o; }
      const p0 = L.parts[0]; let P = L.sym ? [(L.sym.x - T[0]) / T[2], (L.sym.y - T[1]) / T[2]] : null;
      if (!P && p0.path) { const g = path(p0.path); P = g ? mid(g, p0.u ?? .5) : [0, 0]; }
      if (!P) { const W = L.parts.map(q => widthOf(q.t, {...q})), x = L.parts.map((q, i) => q.x + (q.an === "middle" ? 0 : q.an === "end" ? -W[i] / 2 : W[i] / 2)); P = [x.reduce((a, b) => a + b, 0) / x.length, (Math.min(...L.parts.map(q => q.y - q.size * .7)) + Math.max(...L.parts.map(q => q.y))) / 2]; }
      L.p = P; L.P = [T[0] + P[0] * T[2], T[1] + P[1] * T[2]]; LAB.push(L); if (L.sym) (L.sym.labs ||= []).push(L);
    }
  }
  MORE = (N.near || []).filter(e => e.line ? true : inNear(e.x, e.y)).map((e, i) => { const tri = e.k === "peak", none = /^(river|water|valley)$/.test(e.k), blue = e.k === "spring", P = [e.x, e.y], kind = {town: "settlement", peak: "mountain"}[e.k] || e.k, line = e.line && Array.from({length: e.line.length / 2}, (_, j) => [e.line[2 * j], e.line[2 * j + 1]]);
    const s = none ? null : {id: e.id, n: i, kind, win: "j", k: tri ? .7 : 1, x: e.x, y: e.y, r: tri ? 2.4 : blue ? 1.25 : 1.35, ...(tri ? {tri: true, hollow: !!e.open} : blue ? {fill: "#f4f1e6", stroke: "#4d6f86", sw: .7} : {fill: e.open ? "#efe1c2" : "#3a2c1c", stroke: e.open ? "#3a2c1c" : null, sw: .5})};
    return {...e, P, kind, line, s, lab: {id: e.id, text: e.t, kind, pid: e.pid, place: e.t, figure: e.f, sym: s, P, win: "j", T: [0, 0, .1], fs: 10, parts: []}}; });
  RIV = S.T.places.rivers || []; TRI = SYM.filter(s => s.tri);
}
const paths = new Map();
function path(id) { if (!paths.has(id)) { const p = S.T.names.paths[id]; let o = null; if (p) { o = []; for (let i = 0; i + 1 < p.p.length; i += 2) o.push([p.p[i], p.p[i + 1]]); } paths.set(id, o); } return paths.get(id); }
function mid(g, u) { let s = 0; const L = [0]; for (let i = 1; i < g.length; i++) L.push(s += Math.hypot(g[i][0] - g[i - 1][0], g[i][1] - g[i - 1][1])); const t = s * u; let k = 1; while (k < L.length - 1 && L[k] < t) k++; const f = (t - L[k - 1]) / ((L[k] - L[k - 1]) || 1); return [g[k - 1][0] + (g[k][0] - g[k - 1][0]) * f, g[k - 1][1] + (g[k][1] - g[k - 1][1]) * f]; }

// ---- which of the map's drawings letters a camera, and how strongly
const O = {x: -2078.74, y: -2078.74, w: 7940, h: 4540}, smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function ops(c, y) {
  const f = refs(), cz = c.w / c.cw * (c.big || 1), z = cz / f.z, s = cz / f.o, h = c.w * c.ch / c.cw, e = -.5, on = smooth(1.45, 1.6, s), free = c.free || 0;
  const out = c.x - c.w / 2 < O.x + e || c.y - h / 2 < O.y + e || c.x + c.w / 2 > O.x + O.w - e || c.y + h / 2 > O.y + O.h - e;
  if (S.inActs(y)) { const near = cz < 2, l = near ? 1 - smooth(1.5, 1.9, z) : 0; return {t: 1, o: 0, m: 0, d: l, c: l, j: 1 - smooth(.42, .6, z), full: true, acts: true, near, k: Math.min(1, cz / 5.2), dot: free ? dotSize(cz, free) : null}; }
  const north = smooth(0, 130, FACE.m[1] - c.y), s1 = 1 - north;   // north of the nearer drawings (Haran, seen near): the overview's names, however near
  const op = {t: out ? 1 : on, o: Math.max(smooth(2.6, 3, z), north) * (1 - on), m: smooth(1.5, 1.9, z) * (1 - smooth(2.6, 3, z)) * s1, d: (1 - smooth(1.5, 1.9, z)) * s1, c: (1 - smooth(1.5, 1.9, z)) * s1, j: 1 - smooth(.42, .6, z), full: on >= .5, k: 1, read: !out || 9.88 * 5 / cz >= 10};
  if (free) { const near = 1 - smooth(1.5, 1.9, z), far = smooth(2.6, 3, z), small = 9.88 * 5 / cz < 10; op.dot = dotSize(cz, free);   // in the reader's hand each place is lettered and dotted by the nearest drawing that holds it, wherever the map stands
    op.at = (w, x, y, letters) => { if (w === "j") return op.j; const was = w === "t" && !op.full && (!letters || op.read !== false) && inO(x, y) || (letters && w === "o" && op.read === false) ? 0 : op[w], inN = faced("c", x, y) || faced("d", x, y), inM = faced("m", x, y);
      const now = w === "c" || w === "d" ? near : w === "m" ? (inN ? 1 - near : 1) * (1 - far) : w === "o" ? letters && small ? 0 : (inM ? far : 1) * (1 - on) : inO(x, y) ? letters && small ? 1 : on : 1; return was + (now - was) * free; }; }
  const own = Math.max(188.98 / c.cw, 236.22 / c.ch); if (S.fresh(y) && cz < own) op.dot = Object.fromEntries(Object.keys(FULL).map(w => [w, Math.min(op.dot ? op.dot[w] : 1, cz / own)]));   // nearer than the near views of Galilee and Jerusalem the marks grow no more
  return op;
}
const FULL = {t: 5.2, o: 2.6, m: 1.3, d: .35, c: .35, j: .35}, dotSize = (cz, free) => Object.fromEntries(Object.entries(FULL).map(([w, v]) => [w, 1 + (Math.min(1, cz / v) - 1) * free]));   // the scale at which a drawing's dots are as large as they come: nearer they keep that size
const lets = (op, l) => op.at ? op.at(l.win, l.P[0], l.P[1], true) : l.win === "t" && !op.full && op.read !== false && inO(l.P[0], l.P[1]) ? 0 : op[l.win];   // how strongly a camera has a name of the map's own
const inO = (x, y) => x > O.x && x < O.x + O.w && y > O.y && y < O.y + O.h;
const FACE = {d: [-1322.83, 566.93, 944.88, 1133.86], c: [0, 0, 755.91, 944.88], m: [-2078.74, -566.93, 3402.5, 3025]};
const faced = (w, x, y) => { const f = FACE[w]; return !f || (x >= f[0] - 1 && y >= f[1] - 1 && x <= f[0] + f[2] + 1 && y <= f[1] + f[3] + 1); };

// a town Scripture tells the end of is off the map from the year after, until it stands again (names.json, gone; the owner, 01/02/2027). The story's own names are not asked
const gone = (pid, y) => !!pid && (S.T.names.gone || []).some(g => g[0] === pid && y >= g[1] + 1 && (g[2] == null || y < g[2]));
// the dots of a year: each with its strength; drawn every frame at the camera of that frame
export function dotsOf(y) {
  const i = S.nameRow(y), all = set.mode === "all", fr = S.fresh(y);
  const D = SYM.filter(s => (all || S.bitOn("S", i, s.n)) && !(s.labs && s.labs.every(l => gone(l.pid, y)))).map(s => ({s, o: !all && S.bitOn("SD", i, s.n) ? .38 : 1}));
  if (S.inActs(y)) { const t = D.filter(d => d.s.win === "t" && d.s.kind === "settlement"); for (const d of D) if (/[cd]/.test(d.s.win) && t.some(q => Math.hypot(q.s.x - d.s.x, q.s.y - d.s.y) < 8)) d.twin = true; }
  return D;
}
export function closer(D, only) {                            // at a battle seen close: no mountains' marks; closer still, its own towns' alone. They are marked in full, though the map has them pale from their burning
  if (!only) return D; const keep = new Set(LAB.filter(l => l.sym && ((l.pid && only.pids.has(l.pid)) || only.places.has(norm(l.text)) || only.places.has(norm(l.place)))).map(l => l.sym));
  return D.filter(d => only.q <= 2.8 ? !/^(mountain|hill)$/.test(d.s.kind) : keep.has(d.s)).map(d => d.o < 1 && keep.has(d.s) ? {...d, o: 1} : d);
}
const lit = new Map(), col = c => { let v = lit.get(c); if (!v) { const n = parseInt(c.slice(1), 16); v = [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; lit.set(c, v); } return v; };
const EDGE = [0xe8 / 255 * .9, 0xdd / 255 * .9, 0xb8 / 255 * .9, .9];
export function drawDots(D, c, y, cb, tri, edge) {           // cb(x, y, r css px, fill, stroke, width); tri(s, o, k): a mountain's mark; edge: the pale edge round a town's solid dot, not in the two far drawings
  const op = ops(c, y), z = c.w / c.cw * (c.big || 1), x0 = c.x - c.w * .52, x1 = c.x + c.w * .52, h = c.w * c.ch / c.cw * .52, y0 = c.y - h, y1 = c.y + h;
  for (const d of D) { const s = d.s, w = op.at ? op.at(s.win, s.x, s.y) : op[s.win]; if (w < .01 || s.x < x0 || s.x > x1 || s.y < y0 || s.y > y1) continue;
    if (op.acts) { if (s.win === "t" ? s.kind !== "settlement" : d.twin || !op.near) continue; } else if (!op.at && s.win === "t" && !op.full && inO(s.x, s.y)) continue;
    const o = w * d.o, k = (op.acts && s.win === "t" ? op.k : op.dot ? op.dot[s.win] : 1) / z; if (s.tri) { if (tri) tri(s, o, k * s.k); continue; }
    const solid = s.fill === "#3a2c1c", none = s.fill === "none", f = none ? [0, 0, 0] : col(s.fill), r = s.r * k, q = !solid && s.stroke && s.stroke !== "none" ? col(s.stroke) : null; if (edge && solid && s.win !== "t" && s.win !== "o") edge(s.x, s.y, r + .8 * s.k * k, EDGE.map(v => v * o));
    if (cb) cb(s.x, s.y, r, none ? [0, 0, 0, 0] : [f[0] * o, f[1] * o, f[2] * o, o], q ? [q[0] * o, q[1] * o, q[2] * o, o] : null, q ? s.sw * k : 0); }
}

// ---- a name's sprite: its letters, its leader and its dot, set once at the screen's own sharpness
const dpr = () => window.devicePixelRatio || 1;
// The names of the areas are two points smaller than their drawing has them, capitals no smaller than 9 px (at the owner's word, 01/01/2027). Each keeps its room and its place: only its letters are smaller, by the end of its leader or on the middle of its room
const TWO = 2 * 96 / 72, LEAST = 9;
const less = fs => Math.min(1, Math.max(LEAST, fs - TWO) / fs);
function smaller(it) { const L = it.kind !== "camp" && it.B && (it.B.as || it.B).L.find(l => l.caps), fs = L ? L.fs : it.caps, b = it.rb, e = it.rs && it.rs.length ? it.rs[it.rs.length - 1] : null; return [fs ? less(fs) : 1, e ? e[2] : it.sx > 0 ? b[0] : it.sx < 0 ? b[2] : (b[0] + b[2]) / 2, e ? e[3] : (b[1] + b[3]) / 2]; }
function letter(it, ctx) { const [k, x, y] = smaller(it); if (k === 1) return it.draw(ctx); ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.translate(-x, -y); it.draw(ctx); ctx.restore(); }
export const inkOf = B => { const r = B && (B.as || B).L[0].runs.find(r => !r.fig); return (r && r.c) || INK; };   // the color of a name's own letters: its leader has the same
export function makeSprite(it) {                             // it: b (its letters' box from its point), segs, draw
  const X = [it.rb[0], it.rb[2]], Y = [it.rb[1], it.rb[3]]; for (const s of it.rs || []) { X.push(s[0], s[2]); Y.push(s[1], s[3]); } if (it.mark) { X.push(-it.mark.r - 2, it.mark.r + 2); Y.push(-it.mark.r - 2, it.mark.r + 2); }
  const d = dpr(), p = it.glow ? 9 : 4, x0 = Math.floor((Math.min(...X) - p) * d) / d, y0 = Math.floor((Math.min(...Y) - p) * d) / d, w = Math.max(...X) + p - x0, h = Math.max(...Y) + p - y0;
  const s = sprite(w, h, x0, y0, ctx => { ctx.translate(-x0, -y0);
    if (it.rs && it.rs.length) { ctx.strokeStyle = it.lc || inkOf(it.B); ctx.lineWidth = it.lw || LEAD; ctx.lineJoin = "miter"; ctx.beginPath(); ctx.moveTo(it.rs[0][0], it.rs[0][1]); for (const q of it.rs) ctx.lineTo(q[2], q[3]); ctx.stroke(); }
    if (it.mark) { ctx.beginPath(); ctx.arc(0, 0, it.mark.r, 0, 7); ctx.fillStyle = it.mark.fill; ctx.fill(); if (it.mark.stroke) { ctx.lineWidth = it.mark.sw; ctx.strokeStyle = it.mark.stroke; ctx.stroke(); } }
    figs.seen = false; if (it.glow) { const o = document.createElement("canvas"), W = o.width = ctx.canvas.width; o.height = ctx.canvas.height; const c = o.getContext("2d"); c.setTransform(ctx.getTransform()); halos.only = "glow"; letter(it, c); halos.only = null;
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = it.glow; ctx.shadowColor = HALO; ctx.shadowBlur = 4 * d; ctx.shadowOffsetX = 2 * W; ctx.drawImage(o, -2 * W, 0); ctx.restore(); halos.only = "rest"; }   // (the glow: the letters' edge drawn wide and blurred, the blur alone kept)
    letter(it, ctx); halos.only = null; if (it.soft) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = "destination-in"; ctx.globalAlpha = it.soft; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height); } });
  if (figs.seen) { figs.only = true; try { s.figs = sprite(w, h, x0, y0, ctx => { ctx.translate(-x0, -y0); letter(it, ctx); }).canvas; } finally { figs.only = false; } }   // its figure of OpenBible apart, to fade by itself
  s.x = it.P[0]; s.y = it.P[1]; return s;
}
// How a land's, a people's or a range's name stands on its ground (at the owner's word, 01/02/2027): none louder than another. On quiet ground it stands as it is; where the ground under its letters is
// dark or broken, a faint glow lifts it, the darker the ground the more, never past the others; on water the name, its leader and its dot are drawn softer.
export function tone(F, it) {
  const B = it.B && (it.B.as || it.B); it.glow = it.soft = 0; if (!(B ? B.L.some(l => l.halo && l.halo.g) : it.area) || !it.b) return it; let boxes = it.boxes;
  if (!boxes) { if (!B) boxes = [it.b]; else { const [k, , y] = smaller(it), led = it.rs && it.rs.length, b = it.b, h = (B.top + B.bot) * k, y0 = led ? y + F.scr(it.P[0], it.P[1])[1] + B.L[0].fs * .37 * k : (b[1] + b[3] - h) / 2 + B.top * k; boxes = B.L.map(l => { const w = l.w * k, x = it.sx > 0 ? b[0] : it.sx < 0 ? b[2] - w : (b[0] + b[2] - w) / 2, yb = y0 + l.y * k; return [x, yb - l.fs * k * .72, x + w, yb]; }); } }
  let n = 0, wet = 0, m = 0, L = 0, L2 = 0, V = 0; for (const b of boxes) { const nx = Math.max(2, Math.ceil((b[2] - b[0]) / 7)); for (let i = 0; i <= nx; i++) for (let j = 0; j < 3; j++) { const q = F.mp(b[0] + (b[2] - b[0]) * i / nx, b[1] + (b[3] - b[1]) * j / 2); n++; if (isWater(q[0], q[1])) { wet++; continue; } const g = quiet(q[0], q[1], F.c); if (!g) continue; m++; L += g[0]; L2 += g[0] * g[0]; V += g[1] * g[1]; } }
  if (wet / n >= .6) it.soft = .8; else if (m) { const M = L / m, v = M - 2 * Math.sqrt(Math.max(0, L2 / m - M * M) + V / m); it.ground = v; if (v < GROUND) it.glow = Math.min(.58, .4 + (GROUND - v) * .007) + Math.min(.27, Math.max(0, 58 - M) * .022); } return it;
}
const GROUND = 55;                                           // ground as light and as even as this needs nothing
// a block of lines: al -1 set to the left of its edge, 1 to the right, 0 centred on it
const blockOf = lines => { let y = 0; const L = lines.map((l, i) => { if (i) y += l.lh; return {...l, y, w: lineWidth(l.runs)}; }); return {L, w: Math.max(...L.map(l => l.w)), top: L[0].caps || L[0].flat ? L[0].fs * .74 : L[0].fs * .8, bot: y + L[L.length - 1].fs * (L[L.length - 1].caps || L[L.length - 1].flat ? .05 : .26), h: 0}; };
export const roomy = (B, as) => ({...B, as, w: Math.max(B.w, as.w), top: Math.max(B.top, as.top), bot: Math.max(B.bot, as.bot)});   // a block that keeps the room of one and is lettered as the other
const drawLines = (B, x, y, al) => ctx => { for (const l of B.L) drawRuns(ctx, l.runs, al > 0 ? x : al < 0 ? x - l.w : x - l.w / 2, y + l.y, l.halo); };
const boxAt = (B, x, y, al) => [al > 0 ? x : al < 0 ? x - B.w : x - B.w / 2, y - B.top, al > 0 ? x + B.w : al < 0 ? x : x + B.w / 2, y + B.bot];
const shift = (b, p) => [b[0] + p[0], b[1] + p[1], b[2] + p[0], b[3] + p[1]];
const DIR = [[-1, -1], [1, -1], [-1, 1], [1, 1]], RIGHT = [[1, -1], [1, 1], [-1, -1], [-1, 1]], LEVEL = [[1, 0], [-1, 0]];   // a leader's ways; those of a town's name, the right first; and level with its dot

export const levelOf = W => W.L[0].fs * (W.L[0].caps ? .37 : .23);   // how far under a leader's landing the first line stands: the landing meets the middle of its letters
// a name on a leader from its point: the first clear spot of these lengths, 45 degrees first, then 60
export function onLeader(F, P, B, o = {}) {
  const p = F.scr(P[0], P[1]), fs = B.L[0].fs, W = B.as || B; let best = null;
  for (const L of o.lengths || [20, 28, 42, 56]) for (const a of o.angles || [45, 60]) for (const [sx, sy] of o.dirs || DIR) {
    const A = a * Math.PI / 180, q = [sx * L * Math.cos(A), sy * L * Math.sin(A)]; q[1] = Math.floor(p[1] + q[1]) + .5 - p[1];
    const r = q[0] + sx * LAND, x = r + sx * GAP, yb = q[1] + fs * .23, b = boxAt(B, x, yb, sx), s = shift(b, p); if (!F.inside(s, 10)) continue;
    const u = (o.from ?? STOP) / Math.hypot(q[0], q[1]), rs = [[q[0] * u, q[1] * u, q[0], q[1]], [q[0], q[1], r, q[1]]], segs = rs.map(v => shift(v, p));
    let cost = 0;
    if (!F.clear(s, {at: p, n: o.n, v: o.v, firm: o.firm, lines: o.lines, d: o.d, upto: o.upto, apart: o.apart})) { if (!o.force) continue; cost += F.names.reduce((m, n) => m + area(s, n.b) * 6, 0) + F.panels.reduce((m, n) => m + area(s, n) * 9, 0) + F.dots.reduce((m, d) => m + area(s, [d[0] - d[2], d[1] - d[2], d[0] + d[2], d[1] + d[2]]) * 4, 0) + 40 + (F.segs.some(t => segBox(t, s, 2)) ? 500 : 0) + (F.near("way", s, 3) ? 300 : 0); }
    if (segs.some(t => !F.clearLine(t, {at: p, lines: o.cross, upto: o.upto}))) { if (!o.force) continue; cost += 300; }
    if (o.wet === false && F.wet(s) > .05) { if (!o.force) continue; cost += 900; }
    if (o.dry && segs.some(t => F.wetLine(t))) { if (!o.force) continue; cost += 250; }
    if (o.out && o.out(s, segs)) { if (!o.force) continue; cost += 200; }
    const it = {P, rb: b, rs, b: s, segs, sx, top: [sx > 0 ? x : x - B.L[0].w, yb, B.L[0].w], B, draw: drawLines(W, x, q[1] + levelOf(W), sx)};
    if (!o.force) return it; cost += L * .5; if (!best || cost < best.cost) { best = it; it.cost = cost; }
  }
  return best;
}
export function beside(F, P, B, o = {}) {                    // or close by its dot
  const p = F.scr(P[0], P[1]), fs = B.L[0].fs, mid = fs * .33, W = B.as || B;
  for (const [sx, sy, r] of o.sides || [[1, 0], [-1, 0], [0, -1], [0, 1], [1, -1], [1, 1], [-1, -1], [-1, 1]]) {
    const g = (r ?? o.r ?? DOT) + 3, k = sx && sy ? .72 : 1, x = sx * g * k, yb = sy < 0 ? -g * k - B.bot : sy > 0 ? g * k + B.top : mid - (B.L.length > 1 && !o.top ? 0 : 0), b = boxAt(B, x, yb, sx), s = shift(b, p);
    if (!F.inside(s, o.edge ?? 6) || !F.clear(s, {at: p, n: o.n, v: o.v, firm: o.firm, lines: o.lines, d: o.d, upto: o.upto, apart: o.apart}) || (o.wet === false && F.wet(s) > .05) || (o.out && o.out(s, []))) continue;
    return {P, rb: b, rs: [], b: s, segs: [], sx, top: [sx > 0 ? x : sx < 0 ? x - B.L[0].w : x - B.L[0].w / 2, yb, B.L[0].w], B, draw: drawLines(W, x, sy < 0 ? -g * k - W.bot : sy > 0 ? g * k + W.top : W.L[0].fs * .33, sx)};
  }
  return null;
}
export function centredAt(F, P, B, offs, o = {}) {           // or lettered across its place
  const p = F.scr(P[0], P[1]), y0 = (B.top - B.bot) / 2, W = B.as || B;
  for (const [dx, dy] of offs) { const b = boxAt(B, dx, dy + y0, 0), s = shift(b, p); if (!F.inside(s, o.edge ?? 8) || !F.clear(s, {n: o.n, v: o.v, firm: o.firm, lines: o.lines, d: o.d, upto: o.upto, apart: o.apart}) || (o.test && !o.test(s))) continue; return {P, rb: b, rs: [], b: s, segs: [], sx: 0, top: [dx - B.L[0].w / 2, dy + y0, B.L[0].w], B, draw: drawLines(W, dx, dy + (W.top - W.bot) / 2, 0)}; }
  return null;
}
export function setAt(P, B, x, y, al, more) { const b = boxAt(B, x, y, al), W = B.as || B; return {P, rb: b, rs: [], sx: al, B, draw: drawLines(W, x, y + (W.top - W.bot - B.top + B.bot) / 2, al), kind: "jname", ...more}; }   // or at one set spot beside it
const NEAR = [[0, 0], [0, -14], [0, 14], [-24, 0], [24, 0], [0, -28], [0, 28], [-36, -14], [36, 14], [36, -14], [-36, 14]];
const STEP = [[0, 0], [0, -5], [0, 5], [-6, 0], [6, 0], [0, -10], [0, 10], [-12, 0], [12, 0], [-10, -8], [10, 8], [10, -8], [-10, 8], [0, -15], [0, 15], [-18, 0], [18, 0]];   // a tribe's name: at its own spot, or a little off it
const WIDE = NEAR.concat([[0, -44], [0, 44], [-60, 0], [60, 0], [-60, -24], [60, 24], [60, -24], [-60, 24], [0, -62], [0, 62]]);

// ---- a place called out by the story: a stop, an event's place, a place passed
export const figureOf = it => { if (it.region || it.basin || it.kind === "region" || it.kind === "water") return null; const d = it.ob && S.T.places.sites[it.ob]; if (d) return d.d || d.cf ? d.fig || figText(d.score) : null; return it.score != null && it.score < 700 ? figText(it.score) : null; };
export const figText = s => s == null ? null : s < 100 ? "under 10%" : `${Math.min(100, Math.floor(s / 10 + .5))}%`;
export const isOpen = it => figureOf(it) != null;
const two = t => { const w = t.split(" "); let cut = 1, m = Infinity; for (let i = 1; i < w.length; i++) { const v = Math.max(w.slice(0, i).join(" ").length, w.slice(i).join(" ").length); if (v <= m) { m = v; cut = i; } } return [w.slice(0, cut).join(" "), w.slice(cut).join(" ")]; };
function formerly(it, y) {                                   // the other name, in the NKJV's own way: Bethel (formerly Luz)
  if (it.note) return [it.note]; if (it.via || !it.stop) return []; const r = S.T.places.other[String(it.name || "").toLowerCase()]; if (!r) return [];
  if (r.then && LAB.some(l => l.text === r.then[0][0])) return [`(formerly ${r.then[0][0]})`]; if (r.later && r.later.length) return [`(later ${r.best || r.later[0][0]})`]; return [];
}
export function callBlock(it, y, split) {
  const Z = sizes(), land = it.region || it.basin, wet = it.kind === "water", fs = it.via ? Z.via : land ? Z.region : Z.name, sort = it.basin || wet ? null : sortBy((LAB.find(l => l.pid === it.pid) || {}).kind, it.name), caps = land && !it.basin && sort === "land", low = land && !caps && LOW[sort], name = caps ? it.name.toUpperCase() : S.titled(it.name), d = it.ob && S.T.places.sites[it.ob];
  const k = early(y) && !it.stop && !land && (LAB.find(l => l.pid === it.pid) || {}).kind, run0 = !early(y) || it.basin ? null : PEAK.test(k) ? look("peak", "", {size: fs}) : WET.has(k) ? {size: fs, i: true} : land ? look("land", "") : {size: fs, b: !wet, i: wet}, halo = wet ? null : land ? H.land : H.name;
  const block = run => { const L = (split && /\s/.test(name) ? two(name) : [name]).map((t, i) => ({runs: [{...run, t}], fs: run.size, lh: fs * 1.12, caps, flat: !!low, halo}));
  if (d && d.cf && !land && !wet) L[L.length - 1].runs.push({...run, t: "*", size: fs * .8});
  for (const t of formerly(it, y)) L.push({runs: [{t, size: Z.note, i: true}], fs: Z.note, lh: Z.note * 1.15, halo: H.note});
  const f = figureOf(it); if (f != null && !it.noFig) { if (it.figLeft) L[0].runs.unshift({t: f + "  ", size: Z.note, fig: true}); else L.push({runs: [{t: f, size: Z.note, fig: true}], fs: Z.note, lh: Z.note * 1.15, halo: H.note}); }
  return blockOf(L); }, s1 = low ? less(fs) * fs * low.small : fs, B = block(low ? {size: s1, i: true, sp: low.wide * s1, c: low.c} : {size: fs, b: it.stop && !land, i: !caps && !!(land || it.via || wet || sort === "mount"), sp: caps ? fs * .3 : 0, ...(caps ? {c: BROWN} : {})}); return run0 ? roomy(block(run0), B) : B;
}
export const pointOf = it => (it.stop && it.region ? it.px : null) || S.T.places.areas[it.pid] || (!it.region && S.dotOf(it.pid)) || it.px || it.at;
export function callOut(F, it, y, o = {}) {
  const P = pointOf(it); if (!P) return null; const p = F.scr(P[0], P[1]); if (!F.onMap(p, 2)) return null;
  const wet = it.kind === "water" || it.basin, open = isOpen(it), L = {way: 6, riv: 2}, R = o.ring || 0, near = R > 12 && Math.hypot(o.at[0] - p[0], o.at[1] - p[1]) < R, len = near ? [R + 12, R + 26, R + 42] : F.W < 600 ? [20, 28, 42] : [20, 28, 42, 56];
  const done = r => { if (!r) return null; tone(F, r); r.it = it; r.kind = o.kind || (it.stop ? "stop" : it.via ? "via" : "event"); r.pid = it.pid; r.name = S.titled(it.name); r.key = "p:" + (it.pid || it.name) + (it.via ? "v" : "");
    if (!it.region && !wet) { r.mark = open ? {r: DOT, fill: "#efe1c2", stroke: "#3a2c1c", sw: 1} : {r: DOT, fill: INK}; r.dot = p; } return r; };
  const spot = F => { for (const split of /\s/.test(it.name) && it.region ? [false, true] : [false]) {
    const B = callBlock(it, y, split);
    const set = (putOf(F).towns || {})[it.pid]; if (set) { const r = onSet(F, P, B, set); if (r) { r.fixed = true; return done(r); } }
    if (it.was) { const s = it.was, h = (B.top + B.bot) / 2, r = s.sx == null ? centredAt(F, P, B, [6, 16, 28, 44].map(g => [s.x * (R + g + B.w / 2), s.y * (R + g + h)]), {lines: L, test: b => F.wet(b) < .3}) : onLeader(F, P, B, {lengths: near ? len : [s.L], angles: [s.a], dirs: [[s.sx, s.sy]], lines: L, cross: ["way", "riv"], wet: false, dry: true}); if (r) return done(r); }   // where the map has always set it, while that is clear
    if (it.land) { const r = centredAt(F, P, B, WIDE, {lines: L}); if (r) return done(r); }
    if (it.free || it.land) { const h = (B.top + B.bot) / 2, w = B.w / 2, q = R + 10, r = centredAt(F, P, B, [[0, q + h], [0, -q - h], [q + w, 0], [-q - w, 0], [q * .75 + w, q * .75], [-q * .75 - w, q * .75], [q * .75 + w, -q * .75], [-q * .75 - w, -q * .75], [0, q + 18 + h], [0, -q - 18 - h]], {lines: L, test: s => F.wet(s) < .3}); if (r) return done(r); }
    if (wet) { const A = [[0, 0]]; for (const d of [16, 32, 48, 64, 84, 110, 150]) for (let a = 0; a < 8; a++) A.push([d * Math.cos(a * Math.PI / 4), d * Math.sin(a * Math.PI / 4)]); const r = centredAt(F, P, B, A, {lines: L, test: it.basin ? null : s => F.wet(s, 2) > .99}); if (r) return done(r); }
    if (it.spot) { const r = onLeader(F, P, B, {lengths: [it.spot.L], angles: [it.spot.a], dirs: [[it.spot.sx, it.spot.sy]], lines: {}}); if (r) return done(r); }
    if (it.via) { const r = beside(F, P, B, {lines: {way: 2}, sides: early(y) ? LEVEL : [[1, 0], [-1, 0], [0, -1], [0, 1]]}); if (r) return done(r); }
    for (const q of [{lines: L, cross: ["way", "riv"], wet: wet ? undefined : false, dry: true}, {lines: {way: 3}, wet: false}, {lines: {}}]) { const r = onLeader(F, P, B, {lengths: len, ...q}) || (split || !it.region ? onLeader(F, P, B, {lengths: len.map(v => v + 30), ...q}) : null); if (r) return done(r); }
  } return null; };
  const r0 = spot(F) || (o.hard ? spot(F.mid()) || spot(o.hard) : null); if (r0 || o.only) return r0; if (it.via && !o.must) return null;
  const B = callBlock(it, y, it.region); const H = o.hard || F, far = [28, 42, 56, 70, 84, 104, 128, 150], any = [45, 60, 30, 75]; return done(beside(F, P, B, {}) || onLeader(H, P, B, {lengths: far, angles: any, wet: false}) || onLeader(H, P, B, {lengths: far, angles: any, n: 3, d: 0}) || onLeader(F, P, B, {lengths: [20, 28, 42, 56, 70, 84, 104, 128], angles: any, force: true}));
}

// ---- the peoples of a year, each in its land
const peopleNames = f => f.names || [f.group.split(/[(,]/)[0].trim().replace(/^The /, "the ").toUpperCase()];
const figured = t => { const m = /^(.*?)(\s*\d+%)$/.exec(t); return m ? [[m[1], false], [m[2], true]].filter(v => v[0]) : [[t, false]]; };   // a land's name and its figure
const peopleBlock = (names, reg, room, sort) => {                   // (reg: a land's own name, brown and upright; room: the look it has its room by)
  const fs = sizes().anchor * .92, rows = (run, fs, hill) => blockOf((hill ? cased(names) : names).map(n => ({runs: figured(n).map(([t, fig]) => run(t, {fig}, n)), fs, lh: fs * 1.3, caps: !hill, halo: H.land}))), of = sort || (() => reg ? "land" : "folk"), hill = of(names[0]) === "mount", s1 = less(fs) * fs * LOW.mount.small;
  const B = hill ? rows((t, o) => ({t, size: s1, i: true, sp: s1 * LOW.mount.wide, c: INK, ...o}), s1, true) : rows((t, o, n) => { const k = of(n), l = k === "land"; return {t, size: fs, i: !l, sp: fs * (l ? .3 : .1), c: l ? BROWN : k === "israel" ? NAVY : FOLK, ...o}; }, fs); return room ? roomy(rows((t, o) => look(room, t, o), LOOK[room].z * unit()), B) : B;
};
const HOME = {perizzites: "bethel", anakim: "hebron", jebusites: "jerusalem"}, homed = n => { const i = Object.keys(HOME).indexOf(norm(n)); return i < 0 ? 9 : i; };   // peoples of the hills told of by a city: named near it (Genesis 13:3–7; Joshua 14:15; 15:63)
const isKing = (f, sk) => f.relation === "ruled" && !/^kg_/.test(sk), ISRAEL = "children of israel", APART = 14;   // a king: his ground is named, not he; how far a people's name and a town's keep from each other
const landKey = n => norm(n) === "samaria" ? "samaria, the land" : norm(n), saidAs = (pid, n) => pid === "PLC-01019" ? landKey(n) : norm(n);   // Samaria is a land and a city: each keeps its own name on the map
const PROVINCE = new Set(["kg_samaria", "kg_home"]), TEXT = new Set(["s19_havilah"]);   // a land named by its text alone, never on a leader (at the owner's word, 01/01/2027)
const turnOf = ([sk, , s]) => s.spine ? 0 : /^kg_/.test(sk) ? 1 : 2;   // the curved coast first, then the kingdoms, then the peoples from the smallest land up
let rank = null; const rankOf = () => rank ||= new Map(Object.keys(S.SHAPES).map((k, i) => [k, i]));   // which land is drawn over which
function* landName(F, sk, facts, named, out, y, turn) {            // every land named, though its people is named in another: together in it, else across it or beside it on a leader, else each where it fits
  const s = S.SHAPES[sk]; if (!s || !s.deep || !s.deep.length) return; const old = F.old, own = s.name || (old && facts.every(f => isKing(f, sk)) ? facts[0].place.toUpperCase() : null), ld = /^(nt|ld)_/.test(sk), reg = ld || (old && !!own), bare = TEXT.has(sk), as = n => reg ? landKey(n) : norm(n), room = old && !bare && (reg ? "land" : "people"), key = "a:" + sk; if (old && (F.patch.has(sk) || (/^ld_/.test(sk) && nigh(F.c) < NIGH))) return true;   // (a town's own ground goes by the town's name; near, no land's)
  let names = own ? [own] : [...new Set((old ? facts.filter(f => !isKing(f, sk)) : facts).flatMap(peopleNames))]; if (old && F.tribal.has(sk)) { names = names.filter(n => norm(n) !== ISRAEL); if (!names.length) return true; } if (F.only) { const gib = names.some(n => norm(n) === "gibeonites"); names = names.filter(n => F.only.has(norm(n)) || (gib && norm(n) === "hivites")); } if (!names.length || (reg && names.every(n => named.has(as(n))))) return;
  if (old && reg && names.every(n => named.has(as(n)))) return true; const twin = out.filter(o => o.kind === "people" && (o.set ||= [o.name]).some(n => names.includes(n))).map(o => ({set: o.set, c: [(o.b[0] + o.b[2]) / 2, (o.b[1] + o.b[3]) / 2]}));   // the same name not twice side by side
  const near = (b, ns) => twin.some(t => ns.some(n => t.set.includes(n)) && Math.hypot(t.c[0] - (b[0] + b[2]) / 2, (t.c[1] - (b[1] + b[3]) / 2) * 1.8) < 64);
  const z = F.z; let pts = []; for (let i = 0; i < s.deep.length; i += 3) { const p = F.scr(s.deep[i], s.deep[i + 1]), e = Math.min(p[0], F.W - p[0], p[1], F.H - p[1]); if (e > 4) pts.push([p[0], p[1], s.deep[i + 2] / z, Math.min(s.deep[i + 2] / z, e), e, s.deep[i], s.deep[i + 1]]); }
  pts.sort((a, b) => b[3] - a[3]); if (!pts.length) return;
  if (s.lp) { const p = F.scr(s.lp[0], s.lp[1]), e = Math.min(p[0], F.W - p[0], p[1], F.H - p[1]), r = Math.min(s.lpw / 2 / z, e); if (r >= .7 * pts[0][3]) pts.unshift([p[0], p[1], s.lpw / 2 / z, r, e, s.lp[0], s.lp[1]]); }
  let shared = false; const over = F.lands.filter(v => v.i > F.order.get(sk) && v.s.bb[0] < s.bb[0] + s.bb[2] && v.s.bb[0] + v.s.bb[2] > s.bb[0] && v.s.bb[1] < s.bb[1] + s.bb[3] && v.s.bb[1] + v.s.bb[3] > s.bb[1]), under = (x, y) => { if (shared) return false; const q = F.mp(x, y); return over.some(v => q[0] >= v.s.bb[0] && q[1] >= v.s.bb[1] && q[0] <= v.s.bb[0] + v.s.bb[2] && q[1] <= v.s.bb[1] + v.s.bb[3] && inRings(v.s.rings, q[0], q[1])); };   // where another land is drawn over it
  const inA = (x, y) => { const q = F.mp(x, y); return q[0] >= s.bb[0] && q[1] >= s.bb[1] && q[0] <= s.bb[0] + s.bb[2] && q[1] <= s.bb[1] + s.bb[3] && inRings(s.rings, q[0], q[1]); }, L = {way: 6, riv: 2, jl: 3};
  const put = (r, ns) => { r.kind = "people"; if (ns === w) ns = names; r.key = key + (ns === names ? "" : ":" + ns[0]); r.sk = sk; r.name = ns.join(", "); r.set = ns; out.push(r); if (r.boxes) for (const b of r.boxes) F.add(b, [], {key: r.key, soft: true, v: 11, apart: old ? APART : 0}); else F.add(r.b, r.segs, {key: r.key, soft: true, v: 11, apart: old ? APART : 0}); for (const n of ns) named.add(as(n)); return true; };
  const sort = t => { const n = names.length === 1 ? names[0] : t, f = facts.find(f => peopleNames(f).some(v => v === n || v.split(" · ").includes(t))) || (names.length === 1 ? facts[0] : null); return norm(n) === ISRAEL ? "israel" : /^MOUNTAINS? OF /.test(n) ? "mount" : ld || PROVINCE.has(sk) || (old && own && !/^kg_/.test(sk)) || (f && f.relation === "land") ? "land" : "folk"; };   // (a land, or the people of one: their letters)
  const w = names.length === 1 && /\s/.test(names[0]) ? two(names[0]) : null;
  const at = (putOf(F).lands || {})[sk]; if (at && (!at[2] || names.includes(at[2]))) { const ns = at[2] ? [at[2]] : names, q = F.scr(at[0], at[1]); for (const dx of [0, 6, 12, 18, 24]) { const P = F.mp(q[0] + dx, q[1]), r = setAt(P, peopleBlock(ns, ld, room, sort), 0, 4, 0); r.b = shift(r.rb, [q[0] + dx, q[1]]); r.segs = []; if (F.inside(r.b, 8) && F.clear(r.b, {n: 4, firm: true, d: 0})) { r.fixed = true; return put(r, ns); } } }
  const apart = (d, n) => { const o = []; for (const p of pts) { if (o.length >= n) break; if (o.every(q => Math.hypot(p[0] - q[0], p[1] - q[1]) >= d)) o.push(p); } return o; };
  const inL = (v, x, y) => { const q = F.mp(x, y), o = v.s.bb; return q[0] >= o[0] && q[1] >= o[1] && q[0] <= o[0] + o[2] && q[1] <= o[1] + o[3] && inRings(v.s.rings, q[0], q[1]); };
  const isles = F.lands.filter(v => v.s.isle && v.sk !== sk), overIsle = segs => isles.some(v => segs.some(t => { for (let i = 0; i <= 12; i++) if (inL(v, t[0] + (t[2] - t[0]) * i / 12, t[1] + (t[3] - t[1]) * i / 12)) return true; return false; }));   // an island's name on the water, its leader over no other island
  const lined = facts[0].last ? F.lands.filter(v => !/^(nt|ld)_/.test(v.sk)) : [], late2 = facts[0].last > 1, cuts = (b, none) => { const n = Math.max(6, Math.ceil((b[2] - b[0]) / 5)); return lined.some(v => { let c = 0; for (const yy of [b[1] + 2, (b[1] + b[3]) / 2, b[3] - 2]) for (let i = 0; i <= n; i++) if (inL(v, b[0] + (b[2] - b[0]) * i / n, yy)) c++; return c > 0 && (none || c < 3 * (n + 1)); }); }, onOther = (b, cy) => late2 ? cuts(b) : lined.some(v => !inL(v, (b[0] + b[2]) / 2, cy) && [0, 1, 2, 4, 5, 6].some(i => inL(v, b[0] + (b[2] - b[0]) * i / 6, cy)));   // and no name over another land's border
  const homeOf = ns => { const h = old && ns.length === 1 && HOME[norm(ns[0])], q = h && SYM.find(s => (s.labs || []).some(l => norm(l.text) === h)); return q && F.scr(q.x, q.y); };
  const centre = (ns, across) => { const B = peopleBlock(ns, ld, room, sort), h = homeOf(ns), all = pts, by = p => Math.hypot(p[0] - h[0], p[1] - h[1]); if (!h) return centre0(ns, across, B); const near = [...pts].sort((a, b) => by(a) - by(b)); try { return [40, 70, 110, 999].some(d => (pts = near.filter(p => by(p) < d)).length && centre0(ns, across, B)); } finally { pts = all; } };
  const centre0 = (ns, across, B) => { if (across && !bare && B.w <= s.lpw / z) return false;
    for (const [d, upto, off] of old ? [[10, , 1], [5, , 1], [10], [5], [7, 2], [3, 1], ...(names.some(n => n.includes(" · ")) ? [] : [[2, 0]])] : [[2], [-1]]) for (const p of apart(Math.max(24, B.w * .4), across ? 5 : 14)) {
      const r = centredAt(F, [p[5], p[6]], B, across === 2 ? NEAR.concat([-1, 1].flatMap(g => [0, -14, 14, -26, 26].flatMap(dy => [[g * (B.w / 2 - 6), dy], [g * B.w / 3, dy]]))) : NEAR, {lines: L, n: old ? APART : 8, v: 11, firm: true, d, upto, test: b => { const cy = (b[1] + b[3]) / 2;
        if (across !== 2 && (!inA((b[0] + b[2]) / 2, cy) || (over.length && under((b[0] + b[2]) / 2, cy)))) return false;
        if (across) { let c = 0; for (let i = 0; i <= 6; i++) if (inA(b[0] + (b[2] - b[0]) * i / 6, cy)) c++; if (c < (across === 2 ? 1 : 3) || onOther(b, cy)) return false; }
        else if (onOther(b, cy)) return false; else for (const [x, yy] of [[b[0] + 1, cy], [b[2] - 1, cy], [b[0] + 1, b[1] + 1], [b[2] - 1, b[1] + 1], [b[0] + 1, b[3] - 1], [b[2] - 1, b[3] - 1]]) if (!inA(x, yy)) return false;
        return F.wet(b) === 0 && !(off && !F.spare(b)) && !near(b, ns === w ? names : ns); }}); if (r) return put(r, ns); }
    return false; };
  const lead = (ns, far, none = turn < 4) => { if (bare) return false; const B = peopleBlock(ns, ld, room, sort); let c = pts.filter(p => p[2] >= 1.5 && p[2] <= 48 && p[4] >= 16); if (c.length > 24) c = c.filter((_, i) => i % Math.ceil(c.length / 24) === 0);
    for (const p of c) { const a = [p[0], p[1]]; if (over.length && under(a[0], a[1])) continue; if (!F.clear([a[0] - 2, a[1] - 2, a[0] + 2, a[1] + 2], {n: 2, d: F.dots.some(d => inA(d[0], d[1])) ? -1 : 1, lines: {}})) continue;
      const r = onLeader(F, [p[5], p[6]], B, {lengths: far ? [20, 28, 42, 56, 70, 84] : [20, 28, 42, 56], lines: L, cross: ["way", "riv", "jl"], n: 8, v: 11, firm: true, d: old ? 3 : -1, upto: old ? 2 : undefined, wet: s.isle ? null : false, dry: !s.isle, from: 1.5, out: (b, v2) => (late2 && cuts(b, none)) || (s.isle && facts[0].last && (F.wet(b) < .7 || overIsle(v2))) || (s.isle ? [0, 1, 2, 3, 4, 5, 6, 7, 8].some(i => [b[1], (b[1] + b[3]) / 2, b[3]].some(v => inA(b[0] + (b[2] - b[0]) * i / 8, v))) : turn < 4 && (inA((b[0] + b[2]) / 2, (b[1] + b[3]) / 2) || inA(b[0], b[3]) || inA(b[2], b[3]))) || near(b, ns === w ? names : ns)}); if (r) { r.mark = {r: 1.5, fill: inkOf(B)}; return put(r, ns); } }
    return false; };
  const how = {lines: {way: 2, jl: 1}}, all = () => { for (const n of names) named.add(as(n)); return true; };
  if (turn === 1) { const k0 = F.keep && F.keep(key, names.join(", "), how); if (k0) { put({...k0, kept: true}, names); return true; }
    return s.spine && !own && along(F, s, names, out, key, sk, named) ? true : centre(names) || (w && centre(w)) ? all() : false; }
  if (pts[0][3] < Math.min(5, pts[0][2] * .8)) return true;
  if (turn === 2) { if (/^kg_/.test(sk) && s.lead !== false && (lead(w || names, false) || lead(w || names, true))) return all(); if (names.length > 1) return false;
    const T = !w ? [names] : peopleBlock(names, ld, room, sort).w > 1.8 * s.lpw / z ? [w, names] : [names, w]; return (reg ? [1] : [1, 2]).some(a => T.some(t => centre(t, a))) ? all() : false; }   // (a name much wider than its land: on two lines first)
  const whole = old && names.some(n => n.includes(" · ")), tall = whole && names.flatMap(n => n.split(" · "));   // (peoples told of together, in lines: all of them at one spot, or each on a line of its own, or none)
  if (whole && turn > 2) return turn > 3 || centre(tall) || centre([names.join(" · ")]) ? true : false;
  if (turn === 3) { if (s.lead !== false && lead(w || names, false)) return all(); yield; if (names.length > 1) for (const n of old ? [...names].sort((a, b) => homed(a) - homed(b)) : names) { const k = F.keep && F.keep(key + ":" + n, n, how); if (k) put({...k}, [n]); else centre([n]); } return false; }
  const miss = names.filter(n => !named.has(as(n))); if (!miss.length) return true; const v = miss.length === names.length ? w || names : miss, V = v === w ? [names, w] : [v];   // when all the others have their places: a land that lies wholly under another's has its people named in it all the same, and one with no room near it on a longer leader
  const up = over.filter(v => pts.every(p => { const q = F.mp(p[0], p[1]); return inRings(v.s.rings, q[0], q[1]); })), r = up.length ? out.find(o => o.kind === "people" && !o.boxes && up.some(v => v.sk === o.sk)) : null;
  if (r) { const O = out.slice(), N0 = F.names, S0 = F.segs, less = () => { out.splice(0, out.length, ...O.filter(o => o !== r)); F.names = N0.filter(n => n.key !== r.key); F.segs = S0.filter(v => !r.segs.includes(v)); }; shared = true; less();   // its own name first and the upper land's about it, else both in one block
    if (V.some(t => centre(t))) { for (const u of [1, 2, 3]) { yield; yield* landName(F, r.sk, up.find(v => v.sk === r.sk).facts, named, out, y, u); if (out.some(o => o.sk === r.sk)) return true; } less(); }
    const ns = [...(r.set || [r.name]), ...miss]; if (ns.length < 6) { const k = F.keep && F.keep(key + ":" + ns[0], ns.join(", "), how); if (k) return put({...k}, ns); yield; if (centre(ns)) return true; for (const far of [false, true]) { yield; if (lead(ns, far)) return true; } }
    out.splice(0, out.length, ...O); F.names = N0; F.segs = S0; for (const n of miss) named.delete(as(n)); }
  if (over.length) { shared = true; yield; if (V.some(t => centre(t))) return true; yield; if (miss.length === 1 && !reg && V.some(t => centre(t, 1))) return true; yield; if (s.lead !== false && lead(v, false)) return true; yield; }
  return s.lead !== false && ((late2 && lead(v, true, true)) || lead(v, true));
}
const curve = new Map();                                     // the land of Canaan's name, along the shore, between it and the hills
function along(F, s, names, out, key, sk, named) {
  const size = LOOK.people.z * unit(), fs = F.old ? size * 2 ** (Math.round(Math.log2(F.z) * 4) / 4) : sizes().anchor * .92 * 1.2 * refs().z, px0 = (F.old ? sizes().anchor * .92 * 1.2 * refs().z : fs) / F.z, px = F.old ? Math.max(size, px0) : px0; if (px < 6) return false; const k = sk + fs.toFixed(2); let base = curve.get(k);
  if (!base) { const Q = s.spine[0][1] < s.spine[s.spine.length - 1][1] ? [...s.spine].reverse() : s.spine, h = fs / 4, cap = 10 * fs, inA = p => inRings(s.rings, p[0], p[1]);
    const N = Q.map((q, i) => { const a = Q[Math.max(0, i - 1)], c = Q[Math.min(Q.length - 1, i + 1)], x = c[0] - a[0], y = c[1] - a[1], l = Math.hypot(x, y) || 1; return [-y / l, x / l]; });
    let m = Q.map((q, i) => { const at = d => [q[0] + N[i][0] * d, q[1] + N[i][1] * d], dry = d => { const p = at(d); return !isWater(p[0], p[1]); }; let a = 0; if (dry(0)) { while (a > -cap && dry(a - h)) a -= h; } else while (a < cap && !dry(a)) a += h; let b = a + h; while (b < a + cap && dry(b) && inA(at(b))) b += h; return (a + b) / 2; });
    for (let n = 0; n < 3; n++) m = m.map((_, i) => { let t = 0, w = 0; for (let j = -5; j <= 5; j++) { const v = m[i + j]; if (v == null) continue; const g = 6 - Math.abs(j); t += v * g; w += g; } return t / w; });
    base = Q.map((q, i) => { const d = Math.max(fs, m[i] + fs * .35); return [q[0] + N[i][0] * d, q[1] + N[i][1] * d]; }); curve.set(k, base); }
  const pts = base.map(p => F.scr(p[0], p[1])), t = names.join(" · "), run = px0 < 6 ? {t, size: sizes().anchor * .92, i: true, sp: sizes().anchor * .092, c: FOLK} : {t, size: px0, i: true, sp: px0 * .14, c: FOLK}, W = Math.max(widthOf(t, run), F.old ? widthOf(t, look("people", t)) : 0), L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const all = L[L.length - 1]; if (W > all * .98) return false;
  const room = Math.max(0, (all - W) / 2 / all - .01), boxes = u => { const o = [], n = Math.ceil(W / (px * .9)); for (let i = 0; i <= n; i++) { const p = mid(pts, u + (i / n - .5) * W / all), q = mid(pts, Math.min(1, u + (i / n - .5) * W / all + .01)), l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, c = [p[0] + (q[1] - p[1]) / l * px * .3, p[1] - (q[0] - p[0]) / l * px * .3]; o.push([c[0] - px * .5, c[1] - px * .5, c[0] + px * .5, c[1] + px * .5]); } return o; };
  let best = null; for (const u of [0, .03, .06, .09, .12, .15, .18, .22, .26, .3].flatMap(v => v ? [.5 - v, .5 + v] : [.5]).filter(v => Math.abs(v - .5) <= room)) { const b = boxes(u); if (!b.every(q => F.inside(q, 4))) continue; const c = b.filter(q => !F.clear(q, {n: 3, d: -1, lines: {way: 3}})).length; if (!best || c < best.c) best = {u, c, b}; if (!c) break; }
  if (!best || best.c) return false;
  const p0 = best.b[Math.floor(best.b.length / 2)], P = F.mp((p0[0] + p0[2]) / 2, (p0[1] + p0[3]) / 2), o = [(p0[0] + p0[2]) / 2, (p0[1] + p0[3]) / 2], x = best.b.flatMap(b => [b[0], b[2]]), yy = best.b.flatMap(b => [b[1], b[3]]), rel = pts.map(q => [q[0] - o[0], q[1] - o[1]]);
  for (const b of best.b) F.add(b, [], {key, soft: true, apart: F.old ? APART : 0}); for (const n of names) named.add(norm(n));
  out.push({P, rb: [Math.min(...x) - o[0], Math.min(...yy) - o[1], Math.max(...x) - o[0], Math.max(...yy) - o[1]], rs: [], segs: [], b: [Math.min(...x), Math.min(...yy), Math.max(...x), Math.max(...yy)], boxes: best.b, area: 1, kind: "people", key, sk, name: names.join(", "), draw: ctx => { const k = less(run.size); alongPath(ctx, t, {...run, size: run.size * k, sp: (run.sp || 0) * k}, rel, best.u, H.land, (k - 1) * run.size * .35); }}); return true;
}

// ---- the names every view keeps: the seas, the great rivers
// names with a set place in a view (at the owner's word, 12/29/2026), taken while it is clear: lands, their letters' middle on the map; towns and the household, a leader's way, angle and length; rivers, the point on the river, the leader and the words
const PUT = {ur: {lands: {s17_chaldea: [4285, 828], s17_elam: [5325, 800], s19_assyria: [3304, -1206, "ASSHUR"], s19_arphaxad: [2987, -1564]}, towns: {"PLC-00033": [-1, 1, 40, 46], "PLC-00001": [-1, 1, 60, 72]}, camp: [1, 1, 60, 72],
  rivers: {"River Euphrates": {pid: "PLC-00027", at: [2698.8, -445.4], lead: [1, -1, 45, 30], t: [["River Euphrates", 1]]}, Hiddekel: {pid: "PLC-00025", at: [3841, 186], lead: [1, -1, 60, 34], t: [["Hiddekel", 1], [" (later Tigris)", .78]]}}}};
const putOf = F => PUT[F.c.view] || {}, onSet = (F, P, B, [sx, sy, a, l], o = {}) => onLeader(F, P, B, {dirs: [[sx, sy]], angles: [a], lengths: [l], lines: {}, n: 4, ...o});
const KEEP = {canaan: ["The Great Sea", "Salt Sea", "Sea of Chinnereth", "Jordan River", "SOUTH"], judea: ["The Great Sea", "Salt Sea", "Sea of Chinnereth", "Jordan River"], delta: ["The Great Sea", "The River", "Red Sea", "WILDERNESS OF SHUR"], wilderness: ["The Great Sea", "Red Sea", "Salt Sea", "WILDERNESS OF SHUR", "WILDERNESS OF PARAN"],
  ur: ["River Euphrates", "Hiddekel"], haran: ["River Euphrates", "Haran", "The Great Sea", "MESOPOTAMIA"], overview: ["The Great Sea", "River Euphrates", "Hiddekel", "Haran", "MESOPOTAMIA"], shinar: ["River Euphrates", "the Tigris (Hiddekel)"], aram: ["The Great Sea", "Salt Sea", "Sea of Chinnereth", "Jordan River"], north: ["The Great Sea", "Sea of Chinnereth", "Jordan River"], south: ["The Great Sea", "Salt Sea", "Jordan River"]};
KEEP.gilgal = KEEP.canaan;
const FLOWS = ["River Euphrates", "the Tigris (Hiddekel)", "The River", "the Jordan"];   // the great rivers, whose lines the map holds
function flowIn(F, want, y) {                                // wherever the reader takes the map: the point of a great river's own line nearest the middle, its lettering being elsewhere
  const l = LAB.find(l => norm(l.text) === norm(want) && S.bitOn("L", S.nameRow(y), l.n) && !(S.fresh(y) && !S.keptFresh(l, y))); if (!l) return []; const off = (r, P) => Math.min(...r.map(q => Math.hypot(q[0] - P[0], q[1] - P[1]))), all = LAB.filter(v => norm(v.text) === norm(want)), g = RIV.map(r => [r, Math.min(...all.map(v => off(r, v.P)))]).sort((a, b) => a[1] - b[1])[0]; if (!g || g[1] > 60) return [];
  let best = null; for (const q of g[0]) { const p = F.scr(q[0], q[1]); if (!F.onMap(p, 40)) continue; const d = Math.hypot(p[0] - F.W / 2, p[1] - F.H / 2); if (!best || d < best.d) best = {d, q}; } return best ? [l, best.q] : [];
}
function seaIn(F) {                                          // wherever the reader takes the map: its open water nearest the middle that is the Great Sea's own, reached over water from where the drawings letter it; another sea never takes its name
  const homes = [...new Map(LAB.filter(l => norm(l.text) === norm("The Great Sea")).map(l => [l.P.join(), l.P])).values()], g = []; for (let i = 1; i < 14; i++) for (let j = 1; j < 10; j++) { const x = F.W * i / 14, y = F.H * j / 10; g.push([x, y, Math.hypot(x - F.W / 2, y - F.H / 2)]); } g.sort((a, b) => a[2] - b[2]);
  const over = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 8); for (let k = 0; k <= n; k++) if (!isWater(a[0] + (b[0] - a[0]) * k / Math.max(1, n), a[1] + (b[1] - a[1]) * k / Math.max(1, n))) return false; return true; };
  for (const [x, y] of g) { if (!F.inside([x - 48, y - 12, x + 48, y + 12], 8) || F.wet([x - 48, y - 12, x + 48, y + 12], 4) < .999) continue; const q = F.mp(x, y); if (homes.some(h => over(h, q))) return q; } return null;
}
// the Sea of Galilee: its name on its water, else close beside it, never on a leader (the owner, 01/02/2027)
const LAKE = "PLC-00283", SHORE = [485, 212, 531, 290];
function lakeName(F, c, y) {
  const fs = sizes().anchor * .92, t = S.titled(S.placeName(c.pid, c.text, y).replace(/\s*\(.*\)$/, "")), B = (L, halo) => blockOf(L.map(t => ({runs: [{t, size: fs, i: true, sp: 0, c: "#3d4c4d"}], fs, lh: fs * 1.15, halo}))), P = [(SHORE[0] + SHORE[2]) / 2, (SHORE[1] + SHORE[3]) / 2], h = (SHORE[2] - SHORE[0]) / 2 / F.z, v = (SHORE[3] - SHORE[1]) / 2 / F.z;
  const on = []; for (let dy = 0; dy <= v; dy += 7) for (const s of dy ? [-1, 1] : [1]) for (const dx of [0, -7, 7, -14, 14]) on.push([dx, s * dy]);
  for (const jl of [4, 1]) for (const L of [[t], two(t)]) { const r = centredAt(F, P, B(L, null), on, {n: 5, lines: {way: 4, jl}, test: b => F.wet(b, 2) > .999}); if (r) return r; }
  const by = (b, g) => [0, -8, 8, -16, 16, -26, 26, -38, 38].filter(d => Math.abs(d) < v + 8).flatMap(d => [[h + g + b.w / 2, d], [-h - g - b.w / 2, d]]).concat([1, -1].map(s => [0, s * (v + g + (b.top + b.bot) / 2)]));
  for (const [g, n, lines] of [[5, 5, {way: 4, jl: 4}], [9, 4, {way: 3, jl: 2}], [5, 3, {jl: 1}]]) for (const L of [two(t), [t]]) { const b = B(L, H.land), r = centredAt(F, P, b, by(b, g), {n, lines, test: b => F.wet(b) < .05}); if (r) return r; }
  return null;
}
function anchor(F, want, y, op, named, out) {
  const w = (putOf(F).rivers || {})[want]; if (w && F.onMap(F.scr(w.at[0], w.at[1]), 8)) { const fs = sizes().anchor * .92, r = onSet(F, w.at, blockOf([{runs: w.t.map(([t, k]) => ({t, size: fs * k, i: true, c: INK})), fs, lh: fs, halo: H.land}]), w.lead, {from: 1}); if (r) { Object.assign(r, {kind: "anchor", key: "n:" + norm(want), pid: w.pid, name: want, fixed: true}); out.push(r); F.add(r.b, r.segs, {key: r.key, soft: true}); named.add(norm(want)); named.add(w.pid); return; } }
  const k0 = F.keep && F.keep("n:" + norm(want), null, {lines: {way: 3, jl: 3}}); if (k0 && k0.lab && k0.src === S.placeName(k0.pid, k0.lab.text, y) && (k0.lab.T ? lets(op, k0.lab) : op[k0.lab.win]) >= .5 && !named.has(norm(k0.lab.text)) && !(S.fresh(y) && !S.keptFresh(k0.lab, y))) { out.push(k0); F.add(k0.b, k0.segs, {key: k0.key, soft: true}); named.add(norm(k0.lab.text)); named.add(norm(k0.src)); if (k0.pid) named.add(k0.pid); return; }
  const inV = P => F.onMap(F.scr(P[0], P[1]), 26), far = l => !op.at && op.read === false && l.win === "o" ? 1 : 0, c0 = LAB.filter(l => norm(l.text) === norm(want) && lets(op, l) >= .5 && !(S.fresh(y) && !S.keptFresh(l, y))).sort((a, b) => far(a) - far(b) || lets(op, b) - lets(op, a) || a.T[2] - b.T[2]);
  let c = c0.find(l => inV(l.P)), P = c && c.P; const sea = /^the great sea$/i.test(want);
  if (!c && op.at && FLOWS.includes(want)) { [c, P] = flowIn(F, want, y); if (!c) return; }
  if (!c && sea && c0.length && op.at) { P = seaIn(F); if (!P) return; c = c0[0]; }
  else if (!c && sea && c0.length) { c = c0[0]; const p = F.scr(c.P[0], c.P[1]); P = F.mp(Math.min(Math.max(p[0], 110), F.W - 110), Math.min(Math.max(p[1], 60), F.H - 60)); }
  if (!c || named.has(norm(c.text))) return; const Z = sizes(), river = c.kind === "river" || c.kind === "brook", wet = c.wet, town = c.kind === "settlement", fs = town ? Z.anchor : sea ? Z.anchor * 1.1 : Z.anchor * .92;
  if (F.old && !wet && !town && nigh(F.c) < NIGH) return;   // (near, no land's name)
  const text = S.placeName(c.pid, c.text, y).replace(/\s*\(.*\)$/, ""), low = wet || town ? null : LOW[sortBy(c.kind, text)], caps = !wet && !town && !low, s1 = low ? less(fs) * fs * low.small : fs, t = wet ? S.titled(text) : town ? text : low ? title(text) : text.toUpperCase(), run = {size: s1, i: !town && !caps, b: false, sp: low ? low.wide * s1 : caps ? fs * .3 : 0, c: wet && !river ? SEA : low ? low.c : caps ? BROWN : INK}, rows = (L, run) => blockOf(L.map(t => ({runs: [{...run, t}], fs: run.size, lh: run.size * 1.15, caps, halo: wet && !river ? null : H.land}))), block = L => F.old && !wet ? roomy(rows(L, town ? {size: TOWN[1] * unit(), b: true} : look(c.kind === "region" ? "land" : "wild", "")), rows(L, run)) : rows(L, run);
  const add = r => { if (!r) return false; r.kind = "anchor"; r.key = "n:" + norm(c.text); r.pid = c.pid; r.name = t; r.lab = c; r.src = S.placeName(c.pid, c.text, y); out.push(r); F.add(r.b, r.segs, {key: r.key, soft: true}); named.add(norm(c.text)); named.add(norm(text)); if (c.pid) named.add(c.pid); return true; };
  if (c.pid === LAKE) return add(lakeName(F, c, y));
  if (town) return add(beside(F, S.dotOf(c.pid) || P, block([t]), {sides: [[1, 0], [-1, 0]], lines: {way: 4, jl: 3}}));
  if (river && c.up) {                                       // along the river, reading up: up and down beside it from the place set for it
    const B = block([t]), g = c.up[2] * Math.PI / 180, cs = Math.cos(g), sn = Math.sin(g), dn = 14, rb = [[-B.w / 2, -B.top], [B.w / 2, -B.top], [-B.w / 2, B.bot], [B.w / 2, B.bot]].map(([x, yy]) => [x * cs - yy * sn - sn * dn, x * sn + yy * cs + cs * dn]).reduce((a, v) => [Math.min(a[0], v[0]), Math.min(a[1], v[1]), Math.max(a[2], v[0]), Math.max(a[3], v[1])], [1e9, 1e9, -1e9, -1e9]);
    const p = F.scr(c.up[0], c.up[1]), draw = ctx => { ctx.save(); ctx.rotate(g); drawLines(B, 0, dn, 0)(ctx); ctx.restore(); };
    for (const m of [0, 14, -14, 28, -28, 42, -42, 56, -56]) { const q = [p[0] + cs * m, p[1] + sn * m], b = shift(rb, q); if (F.inside(b, 8) && F.clear(b, {n: 5, lines: {way: 5, jl: 4}})) return add({P: F.mp(q[0], q[1]), rb, rs: [], b, segs: [], draw}); } }
  if (river) { const p = F.scr(P[0], P[1]), line = RIV.map(r => r.map(q => F.scr(q[0], q[1]))).map(r => [r, Math.min(...r.map(q => Math.hypot(q[0] - p[0], q[1] - p[1])))]).sort((a, b) => a[1] - b[1])[0]; if (!line || line[1] > 60) return add(centredAt(F, P, block([t]), WIDE, {lines: {way: 5, jl: 4, riv: 2}}));
    const B = block([t]), Q = line[0].filter(q => F.onMap(q, 12)).map(q => [q, Math.hypot(q[0] - p[0], q[1] - p[1])]).sort((a, b) => a[1] - b[1]); let n = 0;
    for (const [q] of Q) { if (++n > 160) break; for (const g of [11, -11]) { const b = boxAt(B, g > 0 ? g : g, fs * .3, Math.sign(g)), s = shift(b, q); if (!F.inside(s, 8) || !F.clear(s, {n: 5, lines: {way: 5, jl: 4, riv: 3}}) || F.wet(s) > .05) continue; return add({P: F.mp(q[0], q[1]), rb: b, rs: [], b: s, segs: [], draw: drawLines(B, g, fs * .3, Math.sign(g))}); } }
    return; }
  const tries = /^salt sea$/i.test(t) ? [two(t)] : wet && /\s/.test(t) ? [[t], two(t)] : /\s/.test(t) ? [[t], two(t)] : [[t]]; let offs = WIDE.concat([[0, -84], [0, 84], [-90, 0], [90, 0]]);
  if (sea) { const p = F.scr(P[0], P[1]), B = block(tries[0]), n = []; for (let dx = -560; dx <= 560; dx += 28) for (let dy = -420; dy <= 420; dy += 28) { const b = shift(boxAt(B, dx, dy + (B.top - B.bot) / 2, 0), p); if (F.inside(b, 10)) n.push([dx, dy, Math.hypot(dx, dy), b]); } n.sort((a, b) => a[2] - b[2]); const far = []; for (const o of n) { if (far.length >= 12) break; if (F.wet(o[3], 40) > .999) far.push(o); } offs = far.concat(n.filter(o => F.wet(o[3], 4) > .999).slice(0, 60)); }
  for (const L of tries) if (add(centredAt(F, P, block(L), offs, {n: 6, lines: wet ? {way: 6, jl: 4} : {way: 6, jl: 4, riv: 2}, test: s => wet ? F.wet(s, 3) > .999 && F.sameWater(F.scr(P[0], P[1]), [(s[0] + s[2]) / 2, (s[1] + s[3]) / 2]) : F.wet(s) < .05}))) return;
}

// ---- the cities a view always has by name (names.json, cities; four, at the owner's word, 12/28/2026):
// each from the year Scripture gives it, beside its dot; by Israel's circle on a line, its letters outside; captions keep clear of it. A site under 70%: the open dot and its figure
function city(F, w, y, q, named, out) {
  if (y < w.a || (w.b != null && y >= w.b) || named.has(w.pid) || named.has(norm(w.name))) return; const P = S.dotOf(w.pid), p = P && F.scr(P[0], P[1]); if (!p || !F.onMap(p, 8)) return;
  const Z = sizes(), rows = (fs, b) => blockOf([{runs: [{t: w.name, size: fs, b}], fs, lh: fs, halo: H.name}, ...(w.fig ? [{runs: [{t: w.fig, size: Z.note, fig: true}], fs: Z.note, lh: Z.note * 1.12, halo: H.note}] : [])]);
  const B = roomy(rows(TOWN[1] * unit(), true), rows(Z.anchor * 1.08)), c = q.ring, R = c ? c.r : 0, dx = R ? p[0] - c.at[0] : 0, dy = R ? p[1] - c.at[1] : 0, by = R && Math.hypot(dx, dy) < R * 1.6, sx = dx > 3 ? 1 : -1, o = {lines: {way: 4, riv: 2}, cross: ["way"]};
  const dirs = dy > 3 ? [[-1, 1], [1, 1], [1, -1], [-1, -1]] : [[sx, -1], [-sx, -1], [sx, 1], [-sx, 1]], lengths = by ? [28, 42, 56, 72, 86, 104, 122] : [20, 28, 42, 56];
  const G = by ? F.copy() : F; if (by) { G.dots = G.dots.filter(d => Math.hypot(d[0] - c.at[0], d[1] - c.at[1]) > 1 || d[2] < R - 1); o.out = b => Math.hypot(Math.max(b[0] - c.at[0], 0, c.at[0] - b[2]), Math.max(b[1] - c.at[1], 0, c.at[1] - b[3])) < R * 1.56; }   // (its line may cross the circle)
  const r = F.keep("c:" + w.pid, w.name, {lines: {way: 2}}) || (!by && beside(F, P, B, {...o, sides: LEVEL})) || onLeader(G, P, B, {...o, dirs, lengths, wet: false, dry: true}) || onLeader(G, P, B, {...o, dirs, lengths, angles: [45, 60, 30, 75], lines: {way: 3}}); if (!r) return;
  Object.assign(r, {kind: "anchor", key: "c:" + w.pid, pid: w.pid, name: w.name, fig: w.fig || "", lab: {id: w.id, pid: w.pid, text: w.name, win: "d"}, src: w.name, mark: w.fig ? {r: DOT, fill: "#efe1c2", stroke: "#3a2c1c", sw: 1} : {r: DOT, fill: INK}, dot: p});
  out.push(r); F.add(r.b, r.segs, {key: r.key, hard: true}); F.dot(p, DOT, true); named.add(w.pid); named.add(norm(w.name));
}

// ---- the Base Map's own lettering: each name where the map sets it, else beside its dot or on a short leader
const cased = T => { let n = 0; return T.map(t => t && t.toLowerCase().split(" ").map(w => /^(of|the)$/.test(w) && n++ ? w : (n++, w.replace(/[a-z]/, c => c.toUpperCase()))).join(" ")); };   // the words of a name, in its lines, in lower case but for their first letters
function labText(L, y) {                                     // the parts' words in a year (the lake by the Gospels' name from 3944)
  if (L.low) { const T = labText({...L, low: false}, y); return cased(T); } const want = L.pid && S.placeName(L.pid, null, y); if (!want) return L.parts.map(p => p.t); const w = want.split(" "), main = L.parts.filter(p => !/^\s*\(/.test(p.t) && !p.fig); let n = 0;
  return L.parts.map(p => { const i = main.indexOf(p); if (i < 0) return p.t; return w.splice(0, i < main.length - 1 ? p.t.trim().split(/\s+/).length : w.length).join(" "); });
}
function labelPlace(F, L, y, o) {                            // o.k: css px to one of its drawing's; o.fig: the figures shown
  if (L.pid === LAKE && !o.asIs) return lakeName(F, L, y);
  if (L.kind === "river" && o.led && /^(the )?jordan/i.test(L.text)) { const e = MORE.find(e => e.line && e.t === "the Jordan"), fs = sizes().anchor * .95, r = e && nextTo(F, e.line, blockOf([{runs: [{t: e.t, size: fs, i: true, sp: 0, c: INK}], fs, lh: fs, halo: null}])); if (r) return r; }
  const k = o.k, T = labText(L, y), p = F.scr(L.P[0], L.P[1]), P0 = L.p, parts = L.parts.map((q, i) => ({...q, t: T[i]})).filter(q => q.t && (o.fig || !q.fig)); if (!parts.length) return null;
  const caps = L.caps && !L.low, run = (q, s = k) => { const size = o.asIs ? q.size * s : lowSize(q, s); return {t: q.t, fig: q.fig, size, b: q.b, i: q.i, sp: q.low ? q.low.wide * size : q.sp * s, c: L.kind === "water" && !/chinnereth/i.test(L.text) ? SEA : o.ink && L.wet ? (L.kind === "water" ? "#3d4c4d" : INK) : q.c}; }, halo = (q, s = 1) => q.h && {...q.h, w: Math.max(1.6, q.h.w * k * s)};
  if (parts[0].path) {                                       // along its own water
    const g = path(parts[0].path); if (!g) return null; const q = parts[0], s = o.cap ? Math.min(1, o.cap / (q.size * k)) : 1, r = run(q, k * s), G = g.map(v => [(v[0] - P0[0]) * k, (v[1] - P0[1]) * k]), W = widthOf(r.t, r); let len = 0; for (let i = 1; i < G.length; i++) len += Math.hypot(G[i][0] - G[i - 1][0], G[i][1] - G[i - 1][1]); if (W > len) return null;
    const u0 = q.u ?? Math.min(.98, (q.s0 * k + W / 2) / len), U = [u0]; if (!o.asIs) for (let u = W / 2 / len; u <= 1 - W / 2 / len; u += Math.max(.01, W / len / 3)) U.push(u); U.sort((a, b) => Math.abs(a - u0) - Math.abs(b - u0));
    for (const u of U) { if (u - W / 2 / len < 0 || u + W / 2 / len > 1) continue; const n = Math.max(2, Math.ceil(W / (r.size * .9))), b = []; for (let i = 0; i <= n; i++) { const c = mid(G, u + (i / n - .5) * W / len); b.push([c[0] + p[0] - r.size * .5, c[1] + p[1] + (q.dy || 0) * k * s - r.size * .85, c[0] + p[0] + r.size * .5, c[1] + p[1] + (q.dy || 0) * k * s + r.size * .25]); }
      if (!b.every(v => o.asIs ? F.inside(v, 2) && F.free(v) : F.inside(v, 4) && F.clear(v, {n: 4, d: 0, lines: {way: 3, jl: 2}}))) continue; const x = b.flatMap(v => [v[0] - p[0], v[2] - p[0]]), yy = b.flatMap(v => [v[1] - p[1], v[3] - p[1]]);
      return {P: L.P, rb: [Math.min(...x), Math.min(...yy), Math.max(...x), Math.max(...yy)], b: [Math.min(...x) + p[0], Math.min(...yy) + p[1], Math.max(...x) + p[0], Math.max(...yy) + p[1]], boxes: b, rs: [], segs: [], draw: ctx => alongPath(ctx, r.t, r, G, u, halo(q), (q.dy || 0) * k * s)}; }
    return null; }
  const s = o.cap ? Math.min(1, o.cap / (parts[0].size * k)) : 1, ks = k * s;   // held to its ceiling about its own point
  const at = parts.map(q => { const r = run(q, ks), w = widthOf(q.t, r) + (q.star ? r.size * .4 : 0), x = (q.x - P0[0]) * ks, y0 = (q.y - P0[1]) * ks, l = q.an === "middle" ? x - w / 2 : q.an === "end" ? x - w : x; return {q, r, x: l, y: y0, w, b: [l, y0 - r.size * (caps ? .74 : .8), l + w, y0 + r.size * (caps ? .06 : .25)]}; });
  const lead = L.lead ? L.lead.map(v => [(v[0] - P0[0]) * ks, (v[1] - P0[1]) * ks]) : null, rs = lead ? lead.slice(1).map((v, i) => [...lead[i], ...v]) : [];
  const rot = parts[0].rot, b = at.reduce((a, v) => [Math.min(a[0], v.b[0]), Math.min(a[1], v.b[1]), Math.max(a[2], v.b[2]), Math.max(a[3], v.b[3])], [1e9, 1e9, -1e9, -1e9]);
  const draw = ctx => { ctx.save(); if (rot) { const c = [(rot[1] - P0[0]) * ks, (rot[2] - P0[1]) * ks]; ctx.translate(c[0], c[1]); ctx.rotate(rot[0] * Math.PI / 180); ctx.translate(-c[0], -c[1]); } for (const v of at) drawRuns(ctx, v.q.star ? [v.r, {...v.r, t: "*", size: v.r.size * .8}] : [v.r], v.x, v.y, halo(v.q, s)); ctx.restore(); };
  let rb = b; if (rot) { const c = [(rot[1] - P0[0]) * ks, (rot[2] - P0[1]) * ks], g = rot[0] * Math.PI / 180, q = [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]].map(v => [c[0] + (v[0] - c[0]) * Math.cos(g) - (v[1] - c[1]) * Math.sin(g), c[1] + (v[0] - c[0]) * Math.sin(g) + (v[1] - c[1]) * Math.cos(g)]); rb = [Math.min(...q.map(v => v[0])), Math.min(...q.map(v => v[1])), Math.max(...q.map(v => v[0])), Math.max(...q.map(v => v[1]))]; }
  const lines = L.wet ? {way: 3, jl: 2} : {way: 3, riv: L.kind === "settlement" ? 0 : 1, jl: 2}, b1 = shift(rb, p), segs = rs.map(v => shift(v, p));
  if (o.asIs) return F.inside(b1, 2) && F.free(b1, segs) ? {P: L.P, rb, b: b1, rs, segs, draw, lw: .5 * k} : null;   // with all the names on: just as the map letters it
  if (o.led && L.lead && L.kind === "settlement" && L.sym) { const sx = (b1[0] + b1[2]) / 2 < p[0] ? -1 : 1, sy = (b1[1] + b1[3]) / 2 < p[1] ? -1 : 1, B = blockOf(at.map(v => ({runs: v.q.star ? [v.r, {...v.r, t: "*", size: v.r.size * .8}] : [v.r], fs: v.r.size, lh: v.r.size * 1.12, caps: L.caps, halo: halo(v.q, s)}))), r = onLeader(F, L.P, B, {lengths: [20, 28, 42, 56], dirs: [[sx, sy], [-sx, sy], [sx, -sy], [-sx, -sy]], n: 4, lines, cross: ["jl"], from: L.sym.r / F.z * (o.dk || 1) + STOP}); if (r) return r; }   // a town the map letters on a leader: at the angles the story's names have, on its own side first
  const set = L.kind === "settlement" && (putOf(F).towns || {})[L.pid]; if (set) { const r = onSet(F, L.P, blockOf(at.map(v => ({runs: [v.r], fs: v.r.size, lh: v.r.size * 1.12, caps: L.caps, halo: halo(v.q, s)}))), set); if (r) { r.fixed = true; return r; } }
  if (F.inside(b1, 4) && F.clear(b1, {at: p, n: 4, lines}) && segs.every(v => F.clearLine(v, {at: p}))) return {P: L.P, rb, b: b1, rs, segs, draw, thin: true, caps: caps ? parts[0].size * ks : 0, area: parts.some(q => q.h && q.h.g) ? 1 : 0, B: rot ? null : blockOf(at.map(v => ({runs: v.q.star ? [v.r, {...v.r, t: "*", size: v.r.size * .8}] : [v.r], fs: v.r.size, lh: v.r.size * 1.12, caps, halo: halo(v.q, s)})))};
  if (L.kind === "water" || L.kind === "sea" || L.kind === "lake") {   // a water's name: anywhere on its own water in view, the nearest first
    const g = []; for (let dy = -30; dy <= 30; dy++) for (let dx = -14; dx <= 14; dx++) g.push([dx * 18, dy * 18, Math.hypot(dx, dy)]); g.sort((a, b) => a[2] - b[2]); const c1 = [(b1[0] + b1[2]) / 2, (b1[1] + b1[3]) / 2], home = F.sameWater(p, p) ? p : F.sameWater(c1, c1) ? c1 : null; if (!home) return null;
    for (const [dx, dy] of g) { const b2 = shift(b1, [dx, dy]); if (!F.inside(b2, 5) || F.wet(b2, 1) < .999 || !F.sameWater(home, [c1[0] + dx, c1[1] + dy]) || !F.clear(b2, {n: 5, lines})) continue; const mv = F.mp(p[0] + dx, p[1] + dy); return {P: mv, rb, b: b2, rs: [], segs: [], draw}; } return null; }
  if (rot) return null;
  const B = blockOf(at.map((v, i) => ({runs: v.q.star ? [v.r, {...v.r, t: "*", size: v.r.size * .8}] : [v.r], fs: v.r.size, lh: v.r.size * 1.12, caps, halo: halo(v.q, s)})));
  const ring = F.rounds.find(q => !q[3] && Math.hypot(q[0] - p[0], q[1] - p[1]) < 8);
  if (L.sym) return beside(F, L.P, B, {r: ring ? ring[2] + .5 : Math.max(1, L.sym.r / F.z * (o.dk || 1)), n: 4, lines, edge: 4}) || onLeader(F, L.P, B, {lengths: [16, 24, 36], n: 4, lines, wet: undefined});
  if (!L.wet && !F.inside(b1, 4)) return null;   // (a land's own lettering cut by the map's edge)
  return centredAt(F, L.P, B, WIDE, {n: 5, lines, test: v => L.wet ? F.wet(v, 2) > .999 : F.wet(v) < .1});
}
const alongBox = L => L.along ||= (g => g && [Math.min(...g.map(v => v[0])), Math.min(...g.map(v => v[1])), Math.max(...g.map(v => v[0])), Math.max(...g.map(v => v[1]))].map((v, i) => L.P[i % 2] + (v - L.p[i % 2]) * L.T[2]))(path(L.parts[0].path));   // where a water's lettering line runs on the map
// ---- the years before the Gospels: their towns, springs and peaks, each dot with its one name; their ranges and their lands
const SEEN = 7, NUMBER = /^\d+$/, PEAK = /^(mountain|hill)$/, tier = l => NUMBER.test(l.text) ? 4 : l.fs > 9.4 ? 1 : l.fs > 8.2 ? 2 : 3;   // a town's rank, as the Base Map letters it
const title = t => t.toLowerCase().split(" ").map((w, i) => i && /^(of|the)$/.test(w) ? w : w.replace(/^./, c => c.toUpperCase())).join(" ");
function townOf(sk, facts) {                                 // the town a small ground of the story is drawn for (null: the ground of a people or a land)
  const s = S.SHAPES[sk], m = Math.max(s.bb[2], s.bb[3]); return !/^s17_/.test(sk) || s.name || !(/^s17_t_/.test(sk) || m < 40 || (m < 240 && facts.some(f => isKing(f, sk)))) ? null : facts[0].place.replace(/ (and|in) .*$/, "");
}
export const groundsOf = (F, areas) => [...areas].flatMap(([sk, a]) => { const s = S.SHAPES[sk], n = s && townOf(sk, a.facts), m = s && Math.max(s.bb[2], s.bb[3]); if (!n || m > 60 || m / F.z < SEEN) return []; const p = F.scr(s.bb[0], s.bb[1]); return [{n: norm(n), b: [p[0] + 1, p[1] + 1, p[0] + s.bb[2] / F.z - 1, p[1] + s.bb[3] / F.z - 1]}]; }); export const elsewhere = (G, b, name) => G.some(g => g.n !== norm(name) && hit(b, g.b, -5));   // the small grounds that belong to one town each; does a name lie on another town's
function placesOf(F, y, D, op, areas, must, only) {          // those a camera could name, the greatest first; the towns the story's own grounds are drawn for before all
  const i = S.nameRow(y), r = nigh(F.c), out = [], has = new Set(), put = (s, L, rank, text, o) => { has.add(s); out.push({s, L, rank, text, o, p: F.scr(s.x, s.y), peak: PEAK.test(L.kind), r: Math.max(1.2, (s.tri ? 2.4 * s.k : s.r) / F.z * (op.dot ? op.dot[s.win] : 1))}); }, seen = s => F.onMap(F.scr(s.x, s.y), 3);
  for (const [sk, a] of areas) { const want = S.SHAPES[sk] && townOf(sk, a.facts); if (!want) continue; const at = S.SHAPES[sk].lp, n = norm(want), own = a.facts.every(f => isKing(f, sk) || norm(f.group).endsWith(" of " + n)); if (own) F.patch.add(sk);   // (own: its king's or its own people's: the town's name says it)
    let b = null; for (const s of SYM) { const d = Math.hypot(s.x - at[0], s.y - at[1]); if (d > 30 || s.tri || !s.labs) continue; const L = s.labs.find(l => norm(l.text) === n) || s.labs.find(l => norm(l.place) === n) || (own && d < 4 && s.labs.find(l => tier(l) < 3)); if (L && lets(op, L) >= .5 && (!b || d < b.d)) b = {s, L, d}; }
    if (b) { if (!has.has(b.s) && seen(b.s) && Math.max(S.SHAPES[sk].bb[2], S.SHAPES[sk].bb[3]) / F.z >= SEEN) put(b.s, b.L, 0, want, 1); } else if (own && r < NIGH && F.onMap(F.scr(at[0], at[1]), 20)) out.push({at, rank: 0, text: want, p: F.scr(at[0], at[1])}); }
  const heads = new Set([...areas].flatMap(([, a]) => a.facts.map(f => (/^(.+?) and its /.exec(f.place) || [])[1])).filter(Boolean).map(norm));   // (Gibeon and its towns: Gibeon before its people's name)
  for (const d of D) { const s = d.s; if (!s.labs || has.has(s) || !seen(s)) continue; let L = null; for (const l of s.labs) if (S.bitOn("L", i, l.n) && !gone(l.pid, y) && !l.nb && l.kind !== "spot height" && (!L || tier(l) < tier(L) || (tier(l) === tier(L) && l.weight > L.weight))) L = l;
    if (!L || lets(op, L) < .5 || !faced(L.win, L.P[0], L.P[1])) continue; const k = PEAK.test(L.kind) && L.fs < 8.8 ? 3 : tier(L); if (only ? !only.pids.has(L.pid) && !only.places.has(norm(L.text)) && !only.places.has(norm(L.place)) : !must.has(L.pid) && r >= REACH[k]) continue; put(s, L, k, null, d.o); if (heads.has(norm(L.text))) out[out.length - 1].head = true; }
  return out.sort((a, b) => a.rank - b.rank || (b.L ? b.L.weight : 1e9) - (a.L ? a.L.weight : 1e9));
}
function townBlock(F, t, y) {                                // the room of its rank; its name in its drawing's own letters (a town only numbered: in those of a drawing that names it), or in the journey's where those would be too small to read; the note and OpenBible's figure under it
  const L = t.L, Z = sizes(), fs = (t.peak ? LOOK.peak.z : TOWN[t.rank]) * unit(), ns = Math.max(10 * unit(), fs * .76), T = L ? labText(L, y) : [], less = q => q.fig || /^L(note|height)$/.test(q.cls), num = L && NUMBER.test(L.text), M = num ? L.full ??= LAB.find(l => l.pid === L.pid && l.sym && !NUMBER.test(l.text)) || 0 : L;
  const name = t.name = t.text || (num ? S.placeName(L.pid, L.place, y) : L ? L.parts.map((q, i) => less(q) ? "" : T[i]).filter(Boolean).join(" ") : ""), star = L && L.parts.some(q => q.star) && norm(L.text) === norm(name), more = [...(L && !num ? L.parts.map((q, i) => T[i] && less(q) ? [T[i], q.fig, q] : null).filter(Boolean) : []), ...(L && L.figure ? [[L.figure, true]] : [])];
  const rows = (run, halo, note) => blockOf([{runs: [run, ...(star ? [{...run, t: "*", size: run.size * .8}] : [])], fs: run.size, lh: run.size, halo}, ...more.map(note)]), notes = (ns, h) => ([t, fig]) => ({runs: [{t, size: ns, i: !fig, fig}], fs: ns, lh: ns * h, halo: H.note}), B = rows(t.peak ? look("peak", name) : {t: name, size: fs, b: !L || L.kind === "settlement", i: !!L && L.kind !== "settlement"}, H.name, notes(ns, 1.12));
  const w = t.way && !(M && M.fs * M.T[2] / F.z >= (M.caps ? 9 : 10)) ? t.way : null, k = M ? drawnAt(F, M) : 1, own = M ? ownLine(M.parts.find(q => !less(q)) || M.parts[0], name, k) : {runs: [{t: name, size: 11, b: true, sp: -.33, c: INK}], fs: 11, halo: H.name}; t.k = w ? w.size : k;
  return roomy(B, w ? rows({t: name, size: w.size, b: w.b, c: INK}, H.name, notes(Z.note, 1.1)) : rows(own.runs[0], own.halo, ([t, , q]) => q ? ownLine(q, t, k) : {runs: [{t, size: own.fs * .75, i: true, c: "#2a1f14", fig: true}], fs: own.fs * .75, lh: own.fs * .84, halo: H.note}));
}
function townAt(F, t, y) {                                   // right of its dot, else left of it, else on a leader; a lesser town's dot gives way to it, never a greater one's
  const B = t.B || townBlock(F, t, y), k = t.rank; if (t.at) return centredAt(F, t.at, B, NEAR, {n: 5, d: 2, upto: 1, apart: true, lines: {way: 3}});   // (a ground whose town has no known site: its name across it)
  const P = [t.s.x, t.s.y], c = F.ring, by = c && Math.hypot(t.p[0] - c.at[0], t.p[1] - c.at[1]) < c.r + t.r + 2, o = {r: t.r, n: 5, edge: 4, lines: {way: 3, jl: 2}, apart: true};
  if (by) { const G = F.copy(), sx = t.p[0] < c.at[0] ? -1 : 1, sy = t.p[1] < c.at[1] ? -1 : 1; G.dots = G.dots.filter(q => !(q[2] >= c.r && Math.hypot(q[0] - c.at[0], q[1] - c.at[1]) < 1)); G.rounds = []; const out = b => Math.hypot(Math.max(b[0] - c.at[0], 0, c.at[0] - b[2]), Math.max(b[1] - c.at[1], 0, c.at[1] - b[3])) < c.r + 3;   // by Israel's circle: on a leader over its line, the letters outside it
    for (const [d, upto] of [[2], [1, 2], [0, 1]]) { const r = onLeader(G, P, B, {...o, lines: d ? o.lines : {}, d, upto, out, from: t.r + 1.6, lengths: [22, 30, 40, 52, 66], angles: [45, 60, 30], dirs: [[sx, sy], [sx, -sy], [-sx, sy], [-sx, -sy]]}); if (r) return r; } return null; }
  let out = (b, segs = []) => elsewhere(F.grounds, b, t.name) || segs.some(v => [.3, .6, .9].some(u => { const x = v[0] + (v[2] - v[0]) * u, y = v[1] + (v[3] - v[1]) * u; return elsewhere(F.grounds, [x, y, x, y], t.name); })); const side = (d, upto) => beside(F, P, B, {...o, sides: LEVEL, d, upto, out}), lead = (lengths, d, upto, more) => onLeader(F, P, B, {...o, dirs: RIGHT, cross: ["way"], from: t.r + 1.6, lengths, d, upto, out, ...more});   // (not on the ground of another town, where there is a way)
  const far = nigh(F.c) >= NIGH, way = () => k > 3 ? side(2) || lead([16, 24], 2) : k > 2 ? side(2) || lead([18, 26, 36], 2) || side(1, 3) : k && far ? side(2) || side(1, 2) || lead([18, 26], 2) || lead([18, 26, 34], 1, 2) : null, r = way(); if (r || k > 2 || (k && far)) return r;   // (far off no long leaders)
  const own = side(2) || side(1, k > 1 ? 3 : 2) || lead([18, 26, 36, 48], 2) || lead([18, 26, 36, 48], 1, k > 1 ? 3 : 2); if (own) return own; const not = out; out = null; return side(2) || side(1, k > 1 ? 3 : 2) || lead([18, 26, 36, 48], 2) || lead([18, 26, 36, 48], 1, k > 1 ? 3 : 2) || (k > 1 ? lead([18, 26, 36, 48], 1, 3, {angles: [30, 75]}) || lead([60, 72], 1, 3) : null) || (k ? null : lead([24, 36, 48, 64, 80], 1, 1, {angles: [45, 60, 30, 75], lines: {}}) || (nigh(F.c) < NIGH ? lead([24, 36, 48, 64, 80], 0, 0, {angles: [45, 60, 30, 75], lines: {}, force: true, out: not}) : null));
}
export function wanted(F, y, c, areas, only, skip) {         // where the towns of the story's own grounds would have their names, for a battle's marks to keep off
  Object.assign(F, {c: {...F.c, only}, patch: new Set(), grounds: groundsOf(F, areas)}); return placesOf(F, y, closer(dotsOf(y), only), ops(c, y), areas, new Set(), only).filter(t => t.s && !t.rank && !skip(t)).map(t => townAt(F, t, y)).filter(r => r && r.cost == null);
}
function rangeAt(F, L) {                                     // a range's name follows the range, reading left to right; where the range is short, on two lines or three
  const T = L.T; let g = L.line.map(q => F.scr(T[0] + q[0] * T[2], T[1] + q[1] * T[2])); if (g[0][0] > g[g.length - 1][0]) g = g.slice().reverse(); let len = 0; for (let i = 1; i < g.length; i++) len += Math.hypot(g[i][0] - g[i - 1][0], g[i][1] - g[i - 1][1]);
  const t = title(L.text), w = t.split(" "), fold = [[t], ...(w.length > 1 ? [two(t)] : []), ...(w.length > 2 ? [[w[0], ...two(w.slice(1).join(" "))]] : [])], k = drawnAt(F, L), line = t => ownLine(L.parts[0], t, k), {fs: f1, halo} = line(t);
  for (const v of fold) { const R = v.map(t => line(t).runs[0]), W = v.map((t, j) => Math.max(widthOf(t, look("range", t)), widthOf(R[j].t, R[j]))), fs = Math.max(LOOK.range.z * unit(), f1), lh = fs * 1.1, most = Math.max(...W); if (most > len) continue;
    for (const [d, upto] of [[2], [1, 2], [0, 1]]) for (const m of [0, 7, -7, 14, -14, 21, -21]) for (const u of [.5, .42, .58, .34, .66, .26, .74]) { if (u - most / 2 / len < 0 || u + most / 2 / len > 1) continue; const dy = v.map((_, j) => m + (j - (v.length - 1) / 2) * lh), boxes = [];
      v.forEach((_, j) => { const n = Math.ceil(W[j] / (fs * .7)); for (let i = 0; i <= n; i++) { const s = u + (i / n - .5) * W[j] / len, a = mid(g, Math.max(0, s - .02)), b = mid(g, Math.min(1, s + .02)), q = mid(g, s), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = q[0] - (b[1] - a[1]) / l * dy[j], yy = q[1] + (b[0] - a[0]) / l * dy[j]; boxes.push([x - fs * .45, yy - fs * .45, x + fs * .45, yy + fs * .45]); } });
      if (!boxes.every(b => F.inside(b, 4) && F.clear(b, {n: 3, d, upto, apart: true, lines: {way: 3, jl: 2}}))) continue; const o = mid(g, u), P = F.mp(o[0], o[1]), rel = g.map(q => [q[0] - o[0], q[1] - o[1]]), b = [Math.min(...boxes.map(b => b[0])), Math.min(...boxes.map(b => b[1])), Math.max(...boxes.map(b => b[2])), Math.max(...boxes.map(b => b[3]))];
      return {P, rb: [b[0] - o[0], b[1] - o[1], b[2] - o[0], b[3] - o[1]], b, boxes, area: 1, rs: [], segs: [], draw: ctx => R.forEach((r, j) => alongPath(ctx, r.t, r, rel, u, halo, m + (j - (v.length - 1) / 2) * Math.min(lh, f1 * 1.5) + f1 * .35))}; } }
  return null;
}
function landAt(F, L, y) {                                   // a land's name across it, in its lines
  const T = labText(L, y), k = L.kind === "region" ? "land" : "wild", d1 = drawnAt(F, L), small = q => q.fig || q.cls === "Lnote" || q.size < L.fs * .85, rows = f => blockOf(L.parts.map((q, i) => T[i] ? f(q, T[i], !small(q)) : null).filter(Boolean));
  const B = roomy(rows((q, t, caps) => { const fs = caps ? LOOK[k].z * unit() : 10.5 * unit(); return {runs: [caps ? look(k, t) : {t, size: fs, i: !q.fig, fig: q.fig}], fs, lh: fs * 1.25, caps, halo: H.land}; }), rows((q, t, caps) => ({...ownLine(q, t, d1), lh: q.size * d1 * 1.25, caps: caps && !q.low})));
  for (const [d, upto] of [[4], [2], [1, 1]]) { const r = centredAt(F, L.P, B, WIDE, {n: 7, v: 7, d, upto, apart: true, firm: true, lines: {way: 4, riv: 1, jl: 3}, test: b => F.wet(b) < .05}); if (r) return r; } return null;
}
const stem = t => norm(t).replace(/^(land of (the )?)?(people of (the )?)?/, "").replace(/(ites|ians|s)$/, ""), nameOf = (l, y) => S.placeName(l.pid, NUMBER.test(l.text) ? l.place : l.text, y);   // stem: a land and the people it is named for, Moab and the Moabites

export function labelsOf(y, c) {                             // the map's names that could stand at a camera, the most important first
  if (set.mode === "off") return []; const op = ops(c, y), z = c.w / c.cw, all = set.mode === "all", i = S.nameRow(y), fr = S.fresh(y) && !all, close = fr && (S.VIEW(c.view) && (/^(galilee|jerusalem|city)$/.test(c.view) || S.inActs(y))), Z = sizes(), h = c.w * c.ch / c.cw / 2, out = [];
  for (let L of LAB) { if (gone(L.pid, y)) continue; if (lets(op, L) < .5 || !faced(L.win, L.P[0], L.P[1])) continue; if (Math.abs(L.P[0] - c.x) > c.w / 2 + 40 * z || Math.abs(L.P[1] - c.y) > h + 40 * z) { const b = L.parts[0] && L.parts[0].path && alongBox(L); if (!b || b[2] < c.x - c.w / 2 || b[0] > c.x + c.w / 2 || b[3] < c.y - h || b[1] > c.y + h) continue; }   // (a name along its own water: anywhere on that line)
    if (c.only && (/^\d+$/.test(L.text) || (c.only.q > 2.8 ? /^(spot height|spring|other|plain|mountain|range|wilderness)$/ : /^(spot height|spring|other|plain)$/).test(L.kind) || (!(L.pid && c.only.pids.has(L.pid)) && !c.only.places.has(norm(L.text)) && !c.only.places.has(norm(L.place))))) continue;
    if (all ? L.role !== "main" : !S.bitOn("L", i, L.n)) continue; if (!all && (L.kind === "spot height" || L.nb)) continue; if (fr && !S.keptFresh(L, y)) continue;
    let k = L.T[2] / z, px = L.fs * k; if (!all && px < (L.caps ? 9 : 10)) continue; if (all && px < 3) continue; if (op.at && !all && NUMBER.test(L.text)) { L = L.full ??= LAB.find(l => l.pid === L.pid && l.sym && !NUMBER.test(l.text)) || 0; if (!L) continue; k = L.T[2] / z; px = L.fs * k; }   // (a town the drawing only numbers, brought near by the reader: by its name, where another drawing has it) if (!op.at && op.read === false && L.win === "o" && !all) continue; if (op.acts && L.wet && L.lead) continue;
    out.push({L, k, px, cap: c.only ? Math.max(11, Math.min(15, L.fs * L.T[2] / c.only.z)) : close ? (L.kind === "settlement" ? (L.pid === "PLC-00070" ? Z.anchor + 2 : Z.anchor) : L.wet ? Z.anchor * .92 : CITY.near(c) > 10 && px > 17 ? 17 : null) : px > 17 ? 17 : null, fig: !(close && !S.inActs(y)), asIs: all, ink: close, led: close, rank: L.land ? 2 : L.wet ? 3 : L.pid === "PLC-00070" ? 4 : 5}); }
  return out.sort((a, b) => a.rank - b.rank || b.L.weight - a.L.weight || b.px - a.px);
}

// ---- the whole of a resting view, a name at a time (the clock runs it between frames, a little at once)
export function* solve(q) { yield* SPOTS.ready(q.y); const R = yield* view(SPOTS.fresh(q)); SPOTS.set(R, q, {boxAt, shift, drawLines, inkOf, levelOf, set}); for (const r of R.items) tone(R.F, r); return R; }   // the view's names chosen and lettered, then each set at its saved spot
function* view(q) {                                  // q: {y, cam, view, areas, calls, ring, camp, wake, lines, jl, dots, tribes, passed, panels, prev}
  const only = q.only, c = {...q.cam, view: q.view, only}, F = new Field(c, q.panels), out = [], named = new Set(), y = q.y, op = ops(c, y), off = set.mode === "off", soft = r => ({key: r.key, soft: true}), hard = r => ({key: r.key, hard: true});
  for (const r of RIV) F.line("riv", r); for (const l of q.lines || []) F.line("way", l); for (const l of q.jl || []) F.line("jl", l); yield;
  const every = set.mode === "all", tidy = early(y) && !off && !every; Object.assign(F, {old: early(y), patch: new Set(), tribal: new Set(), ring: q.ring});   // tidy: the years before the Gospels, their names in their years
  if (F.old) for (const [sk] of q.areas) if (S.SHAPES[sk] && (q.tribes || []).some(a => inRings(S.SHAPES[sk].rings, a.lx, a.ly))) F.tribal.add(sk);   // Israel's land where its tribes are named: each by its own name, not all of them besides
  const same = q.prev && q.prevW && Math.abs(q.prevW / c.w - 1) < .001;   // at the same scale a name keeps its place while that is clear, so nothing on the map stirs without a reason
  F.keep = (key, name, o = {}) => { const r = same && q.prev.get(key); if (!r || (name != null && r.name !== name)) return null; const p = F.scr(r.P[0], r.P[1]), b = shift(r.rb, p), segs = (r.rs || []).map(v => shift(v, p)), d0 = r.b[0] - b[0], d1 = r.b[1] - b[1], boxes = r.boxes && r.boxes.map(v => [v[0] - d0, v[1] - d1, v[2] - d0, v[3] - d1]);
    if (!F.inside(b, 4) || !(boxes || [b]).every(v => F.clear(v, {at: p, n: 3, d: o.d ?? 0, upto: o.upto, lines: o.lines})) || segs.some(v => !F.clearLine(v, {at: p, upto: o.upto}))) return null; return {...r, b, segs, boxes, dot: r.dot ? p : r.dot}; };
  if (q.block) { for (const b of q.block.boxes) F.names.push({b, hard: true, bt: true}); F.segs.push(...q.block.segs); F.rounds.push(...q.block.rounds); for (const n of q.block.pids) named.add(n); }   // a battle's own lines, rings, numbers and names
  let D = dotsOf(y); if (only) F.only = only.peoples; const cand = tidy ? placesOf(F, y, D, op, q.areas, new Set((q.wake || []).map(w => w.pid)), only) : []; D = closer(D, only); const town = !only && CITY.seen(c, y); F.town = town; if (town) { D = D.filter(d => !CITY.own(d.s)); for (const l of CITY.walls()) F.line("way", l); for (const e of CITY.places(y)) if (e.dot) F.dot(F.scr(e.at[0], e.at[1]), DOT + .5); }   // (Jerusalem drawn: no dot for it, and the names clear of its walls)
  if (tidy) { for (const t of cand) if (t.s) F.dots.push([...t.p, t.r, false, t.rank, t.s]); } else drawDots(D, c, y, (x, yy, r) => { const p = F.scr(x, yy); if (F.onMap(p, -4)) F.dot(p, Math.max(1.2, r)); }, (s, o, k) => { const p = F.scr(s.x, s.y); if (F.onMap(p, -4)) F.dot(p, 2.4 * k); }); for (const p of q.dots || []) F.dot(F.scr(p[0], p[1]), p[2] || 5, true); if (q.ring) { F.dot(q.ring.at, q.ring.r, true); F.rounds.push([...q.ring.at, q.ring.r + 1, true]); }
  if (tidy) for (const t of cand) if (t.s) { const of = a => t.L && t.L.pid && (a || []).find(w => w.pid === t.L.pid), w = of(q.wake); t.way = w ? {size: sizes().anchor, b: !!w.bold} : of(q.passed) ? {size: 12 * (sizes().name / 15)} : null; const B = t.B = townBlock(F, t, y), x = t.p[0] + t.r + 3, yb = t.p[1] + B.L[0].fs * .33; if (!t.peak) t.want = [x, yb - B.top, x + B.w, yb + B.bot]; } F.grounds = tidy ? groundsOf(F, q.areas) : []; F.spare = b => !F.grounds.some(g => hit(b, g.b, -3)) && !cand.some(({done, want: w}) => w && !done && b[0] < w[2] + APART && b[2] > w[0] - APART && b[1] < w[3] + 10 && b[3] > w[1] - 10);   // where each town's name would stand: a people's and a tribe's keep off it where they can
  for (const x of q.fixed || []) { const r = {...x}, p = F.scr(r.P[0], r.P[1]), was = same && q.prev.get(r.key); r.b = shift(r.rb, p); r.segs = []; if (was && was.actor && was.name === r.name && Math.abs(was.P[0] - r.P[0]) + Math.abs(was.P[1] - r.P[1]) < .02 && was.rb.every((v, i) => Math.abs(v - r.rb[i]) < .6)) r.actor = was.actor; if (!F.onMap(p, 4)) continue; named.add(saidAs(r.pid, r.name)); if (r.pid) named.add(r.pid); if (off) continue; out.push(r); F.add(r.b, [], hard(r)); } yield;
  for (const k of q.hold || []) { const o = same && q.prev.get(k); if (!o || out.some(r => r.key === k)) continue; const p = F.scr(o.P[0], o.P[1]), r = {...o, b: shift(o.rb, p), segs: (o.rs || []).map(v => shift(v, p))}; out.push(r); F.add(r.b, r.segs, hard(r)); if (r.dot) F.dot(p, DOT, true); named.add(saidAs(r.pid, r.name)); if (r.pid) named.add(r.pid); }
  if (!off) for (const it of q.calls || []) { const k = "p:" + (it.pid || it.name) + (it.via ? "v" : ""); if (out.some(o => o.key === k)) continue; let r = F.keep(k, null, {}); if (r && r.kind !== "stop") r = null; const o = {ring: q.ring ? q.ring.r : 0, at: q.ring ? q.ring.at : [0, 0]}; if (!r && q.up && q.up.length) { const G = F.copy(); for (const u of q.up) G.add(u.b, u.segs || [], {hard: true}); r = callOut(G, it, y, {...o, only: true}); } r ||= callOut(F, it, y, {...o, must: it.stop});   /* clear of a caption still up, where it can be */ if (r) { r.at0 = it.when; out.push(r); F.add(r.b, r.segs, hard(r)); if (r.dot) F.dot(r.dot, DOT, true); named.add(saidAs(it.pid, it.name)); if (it.pid) named.add(it.pid); } yield; }
  const labs = labelsOf(y, c), where = new Map(), placed = new Set();
  const towns = function* (which) { for (const t of cand) { if (t.done || !which(t)) continue; t.done = true; const l = t.L, name = t.text || nameOf(l, y), pid = l && l.pid, was = pid && where.get(pid), more = !!was && (l.figure || l.parts.some(v => v.fig)) && was.every(v => Math.hypot(v[0] - t.p[0], v[1] - t.p[1]) > 60);   // the years before the Gospels: a dot whose name finds no room, or that lies under another name, goes without
      if ((pid ? named.has(pid) && !more : named.has(norm(name))) || (t.s && F.names.some(v => hit(v.b, [t.p[0], t.p[1], t.p[0], t.p[1]], t.r - .6)))) continue; const key = "l:" + (pid || (l ? l.id : t.text)) + (more ? "@" + l.n : ""), how = "t" + t.rank + (set.large ? "+" : "") + "|" + t.k, k0 = t.s && F.keep(key, name, {lines: {way: 2, jl: 1}, upto: Math.max(2, t.rank)}), r = k0 && k0.lab === l && k0.how === how ? k0 : townAt(F, t, y); if (!r) { yield; continue; }
      Object.assign(r, {kind: "label", key, pid, name, lab: l, how, sym: t.s}); out.push(r); F.add(r.b, r.segs, soft(r)); if (t.s) placed.add(t.s); if (pid) { (where.get(pid) || where.set(pid, []).get(pid)).push(t.p); named.add(pid); } named.add(norm(name)); yield; } };
  const howOf = l => "r" + (set.large ? "+" : "") + "|" + drawnAt(F, l), set1 = (r, l, name) => { Object.assign(r, {kind: "label", key: "l:" + l.id, pid: l.pid, name, lab: l, how: howOf(l)}); out.push(r); for (const b of r.boxes || [r.b]) F.add(b, [], soft(r)); if (l.pid) named.add(l.pid); named.add(norm(name)); };
  const ranges = function* () { for (const l of LAB) { if (!l.line || l.nb || !S.bitOn("L", S.nameRow(y), l.n) || lets(op, l) < .5 || named.has(l.pid) || (only && !only.places.has(norm(l.text)))) continue; const k = F.keep("l:" + l.id, title(l.text), {lines: {way: 2, jl: 1}, upto: 2}), r = k && k.boxes && k.how === howOf(l) ? k : rangeAt(F, l); if (r) set1(r, l, title(l.text)); yield; } };
  const regions = function* () { const near = nigh(c) < NIGH; for (const {L: l} of labs) { const t = nameOf(l, y), s = stem(t); if (!l.land || l.line || named.has(l.pid) || named.has(norm(t)) || (near && !(only && l.kind === "valley")) || (!/^(canaan|egypt)$/.test(s) && out.some(r => r.kind === "people" && (r.set || []).some(n => stem(n) === s)))) continue; const k = F.keep("l:" + l.id, t, {lines: {way: 2, jl: 1}, upto: 1}), r = k && k.how === howOf(l) ? k : landAt(F, l, y); if (r) set1(r, l, t); yield; } };   // far off alone; close at a battle, the valley it tells of
  if (every) { const was = new Set(named); for (const o of labs) { const l = o.L, t = S.placeName(l.pid, l.text, y), n = norm(t); if ((l.pid && was.has(l.pid)) || was.has(n)) continue; const r = labelPlace(F, l, y, o); if (!r) continue; Object.assign(r, {kind: "label", key: "l:" + l.id, pid: l.pid, name: t, lab: l, how: o.k.toFixed(3) + "|all"}); out.push(r); for (const s of r.segs) s.own = true; for (const b of r.boxes || [r.b]) F.add(b, b === (r.boxes || [r.b])[0] ? r.segs : [], {own: true, ...soft(r)}); if (l.pid) named.add(l.pid); named.add(n); if (out.length % 12 === 0) yield; } }   // all the map's own lettering, each name where the map has it
  const letter = function* (L) { for (const o of L) { const l = o.L, t = S.placeName(l.pid, l.text, y), n = norm(t); const was = where.get(l.pid || n), p = F.scr(l.P[0], l.P[1]), more = !!was && l.parts.some(v => v.fig) && was.every(v => Math.hypot(v[0] - p[0], v[1] - p[1]) > 60), id = (l.pid || l.id) + (more ? "@" + l.n : ""); if (!more && ((l.pid && named.has(l.pid)) || named.has(n))) continue; const how = o.k.toFixed(3) + "|" + o.cap + "|" + o.fig + "|" + o.ink, k0 = F.keep("l:" + id, t, {lines: {way: 2, jl: 1}}), r = k0 && k0.lab === l && k0.how === how ? k0 : labelPlace(F, l, y, {...o, dk: op.acts ? op.k : op.dot ? op.dot[l.win] : 1}); if (r) { r.kind = "label"; r.key = "l:" + id; (where.get(l.pid || n) || where.set(l.pid || n, []).get(l.pid || n)).push(p); r.pid = l.pid; r.name = t; r.lab = l; r.how = how; out.push(r); if (r.boxes) for (const b of r.boxes) F.add(b, [], soft(r)); else F.add(r.b, r.segs, soft(r)); if (l.pid) named.add(l.pid); named.add(n); } yield; } };
  const faint = [], wakeName = w => { if (named.has(w.pid)) return; let r = F.keep("p:" + w.pid, w.name, {}); if (r && (r.kind !== "jname" || r.fig !== (w.fig || ""))) r = null; r ||= trackName(F, w); if (r) { r.s = w; r.fig = w.fig || ""; r.o1 = w.o ?? 1; out.push(r); F.add(r.b, r.segs, hard(r)); if (w.pid) named.add(w.pid); named.add(norm(w.name)); } };   // (the stops passed, by the journey's own fading names, after the map's names)
  const near = S.fresh(y) && !S.inActs(y) && /^(galilee|jerusalem|city)$/.test(q.view); const drawn = new Set(S.fresh(y) && !S.inActs(y) ? S.FR.list.map(l => l.pid).filter(Boolean) : []);   // (a land drawn under its own name: not named again as a stop)
  if (town && !off) yield* townNames(F, y, {out, named, soft}, true);
  if (!off) for (const w0 of q.wake || []) { if (drawn.has(w0.pid)) continue; const w = near && w0.fig ? {...w0, fig: ""} : w0, lab = labs.filter(l => l.L.pid && l.L.pid === w.pid); if (lab.length && !named.has(w.pid) && !tidy) { yield* letter(lab); if (named.has(w.pid)) continue; } if (tidy) yield* towns(t => t.L && t.L.pid === w.pid);   // the map's own lettering of a stop before the journey's
    if (named.has(w.pid)) continue; if (!w.must && !w.bold) { faint.push(w); continue; } wakeName(w); yield; }
  if (town && !off) yield* townNames(F, y, {out, named, soft}, false);
  if (!off && q.camp && ![...q.areas].some(([sk, a]) => !F.tribal.has(sk) && a.facts.some(f => [S.SHAPES[sk].name, ...peopleNames(f)].some(n => norm(n) === norm(q.camp.who))))) { const r = F.keep("camp:" + q.camp.who, null, {lines: {way: 2}}); if (r) { out.push(r); F.add(r.b, r.segs, hard(r)); named.add(norm(q.camp.who)); } else camp(F, q.camp, out, named); yield; }
  if (!off && !every && !only) for (const w of (S.T.names.cities || {})[q.view] || []) { city(F, w, y, q, named, out); yield; }
  const wants = KEEP[q.view] || [], sea = "The Great Sea", isOn = w => LAB.some(l => norm(l.text) === norm(w) && S.bitOn("L", S.nameRow(y), l.n)), keep = (every ? [] : op.at && !wants.includes(sea) && (isOn(sea) || !/^(eden|nations|shinar|ur)$/.test(q.view)) ? [sea, ...wants] : wants).filter(w => !only || only.places.has(norm(w))), isTown = w => LAB.some(l => l.kind === "settlement" && norm(l.text) === norm(w)); if (!off) for (const w of keep) if (!isTown(w)) { anchor(F, w, y, op, named, out); yield; }
  const tribes = function* () { for (const a of q.tribes || []) { const t = S.TRIBE[a.tribe], T = (t.name || a.tribe).replace(/^Half-tribe of | \(.*\)$/g, "").toUpperCase(), row = run => blockOf([{runs: [run], fs: run.size, lh: run.size, caps: true, halo: H.land}]), B1 = row({t: T, size: sizes().tribe, i: true, sp: sizes().tribe * .18, c: "#2c426a"}), B = F.old ? roomy(row(look("people", T)), B1) : B1, k0 = F.keep("t:" + a.tribe, null, {upto: tidy ? 2 : undefined}); let r = k0;
      if (tidy) for (const [d, upto, n, off, at] of [[8, 9, 22, 1, NEAR], [8, 9, 22, 0, NEAR], [8, 9, 22, 1], [8, 9, 22], [5, 9, 9], [3, 2, 9], [1, 1, 9], [0, 0, 9]]) r ||= centredAt(F, [a.lx, a.ly], B, at || WIDE, {n, v: 9, d, upto, apart: true, firm: true, lines: {way: 2}, test: b => !off || F.spare(b)}); r ||= centredAt(F, [a.lx, a.ly], B, STEP, {n: 5, d: 0, lines: {riv: 1, way: 2}}) || centredAt(F, [a.lx, a.ly], B, STEP, {n: 4, d: -1, lines: {way: 1}}) || centredAt(F, [a.lx, a.ly], B, WIDE, {n: 4, d: -1, lines: {}}); if (r) { r.kind = "tribe"; r.key = "t:" + a.tribe; r.name = S.titled(t.name || a.tribe); out.push(r); F.add(r.b, [], {...soft(r), apart: tidy ? 9 : 0}); named.add(norm(t.name || a.tribe)); } yield; } }; if (!off && !tidy) yield* tribes();
  const lands = [...q.areas].map(([sk, a]) => [sk, a.facts, S.SHAPES[sk]]).filter(a => a[2]).sort((p, r) => turnOf(p) - turnOf(r) || (p[2].lpw || 0) - (r[2].lpw || 0)), fr = S.fresh(y); F.order = rankOf(); F.lands = lands.map(([sk, facts, s]) => ({sk, s, facts, i: F.order.get(sk)}));
  const many = ([, facts]) => new Set(facts.flatMap(peopleNames)).size, late = ([, facts]) => !!facts[0].said, last = ([, facts]) => !!facts[0].last, people = function* (which) { let rest = which ? lands.filter(which) : lands; for (const turn of [1, 2, 3, 4]) { const left = []; for (const [sk, facts] of rest) { if ((yield* landName(F, sk, facts, named, out, y, turn)) === false) left.push([sk, facts]); yield; } rest = turn === 2 ? left.sort((a, b) => many(b) - many(a)) : left; }   // first every name that fits in its own land, then the others across theirs, then beside them on a leader, then wherever there is room
    if (fr && !S.inActs(y)) for (const s of S.FR.list) if (s.at && !named.has(norm(s.text))) { const r = F.keep("a:nt_" + s.key, S.titled(s.name), {lines: {jl: 2}}) || centredAt(F, s.at, peopleBlock([s.text], true), NEAR, {n: 6, lines: {riv: 2, way: 6, jl: 3}, test: b => F.wet(b) === 0}); if (r) { r.kind = "people"; r.key = "a:nt_" + s.key; r.name = S.titled(s.name); r.pid = s.pid; out.push(r); F.add(r.b, [], soft(r)); named.add(norm(s.text)); } yield; } };
  if (tidy) {                                                // the waters; the towns of the story's own grounds, and near the greatest; the tribes; the peoples; the peaks and the ranges; far off the lands; then the other towns
    yield* letter(labs.filter(o => o.L.wet)); for (const w of keep) if (isTown(w)) { anchor(F, w, y, op, named, out); yield; } const close = nigh(c) < NIGH; yield* towns(t => t.rank < (close ? 2 : 1) || (close && t.head)); yield* tribes(); yield* people(l => !last(l)); yield* towns(t => t.rank < 2 || t.peak); yield* ranges(); yield* regions(); yield* towns(() => true); }
  if (!off) { if (tidy); else if (every) yield* people(); else if (fr) { yield* people(l => !late(l)); yield* letter(labs); yield* people(l => late(l) && !last(l)); } else { yield* letter(labs.filter(l => l.rank < 5)); yield* people(l => !last(l)); for (const w of keep) if (isTown(w)) { anchor(F, w, y, op, named, out); yield; } yield* letter(labs.filter(l => l.rank >= 5)); }
    if (op.at && !every && !only && F.z < 6.5) for (const w of FLOWS) if (!named.has(norm(w)) && isOn(w)) { anchor(F, w, y, op, named, out); yield; } }
  for (const w of faint) { wakeName(w); yield; }
  if (!off) for (const w of q.passed || []) { if (named.has(w.pid) || named.has(norm(w.name))) continue; const r = F.keep("s:" + w.pid, w.name, {}) || passedName(F, w); if (r) { out.push(r); F.add(r.b, [], soft(r)); F.dot(F.scr(w.px[0], w.px[1]), 1.8); named.add(w.pid); named.add(norm(w.name)); } yield; }
  if (!off && !every) for (const n of [1, 2]) yield* people(([, facts]) => facts[0].last === n);   // lands named after every other name, where room is left, the later ones after the earlier (12/30/2026)
  if (tidy) { const told = new Set([...out.filter(r => r.pid && r.kind !== "label").map(r => r.pid), ...(q.block ? q.block.pids : [])]), on = new Set(D.map(d => d.s)); D = D.filter(d => placed.has(d.s) || (d.s.labs || []).some(l => told.has(l.pid))); for (const s of placed) if (!on.has(s)) D.push({s, o: 1}); F.dots = F.dots.filter(v => !v[5] || placed.has(v[5])); }   // the dots of those named, and of the places the story itself names
  if (op.j >= .5 && !off && !every && !only) yield* finer(F, y, {out, named, D, soft});
  if (every) { const ours = out.filter(r => r.kind !== "label"); for (let i = out.length - 1; i >= 0; i--) { const l = out[i]; if (l.kind === "label" && (l.boxes || [l.b]).some(b => ours.some(r => hit(b, r.b, -.5)))) out.splice(i, 1); } }   // the map's own lettering gives way where a name of the story has to stand on it
  if (same) for (const r of out) if (!r.actor) { const o = q.prev.get(r.key); if (o && o.actor && o.kind === r.kind && o.name === r.name && o.how === r.how && Math.abs(o.P[0] - r.P[0]) + Math.abs(o.P[1] - r.P[1]) < .02 && o.rb.every((v, i) => Math.abs(v - r.rb[i]) < .6)) r.actor = o.actor; }
  return {items: out, F, dots: D};
}
// the names of the nearer ground (names.json, near): what the land's own drawing has no room for, each from its first mention on, after every
// name of the story. A town's, a height's or a spring's stands by its mark, right of it or left, else a town's or a height's on a leader, a river's along it; with no clear spot the name is left off, in the
// Gospel years its mark kept, and before them the mark goes too. OpenBible's figure under it, in the Gospel years on its card alone (D064).
const bare = t => norm(t).replace(/^(mount|hill of) /, "");
// Jerusalem seen near (city.js): its own name within its walls, before His stops; then the temple and the places in the city and round it, each from
// the year of its first mention, in the letters of His stops. A name's own place on the temple is found by its scale: across its court, else on a leader.
function* townNames(F, y, {out, named, soft}, first) {
  const Z = sizes(), put = (r, e, name) => { Object.assign(r, {kind: "label", key: "q:" + (e.pid || e.id), pid: e.pid, name, lab: {id: e.id, pid: e.pid, text: name, win: "j", sym: true}, how: "q" + Z.anchor, fig: e.fig || ""}); out.push(r); F.add(r.b, r.segs || [], soft(r)); if (e.pid) named.add(e.pid); named.add(norm(name)); };
  for (const e of CITY.places(y)) { if (!!e.first !== first || (e.pid && named.has(e.pid))) continue; const name = S.placeName(e.pid, e.name, y), p = F.scr(e.at[0], e.at[1]); if (named.has(norm(name)) || !F.onMap(p, 4)) continue;
    const fs = Z.anchor + (first ? 2 : 0), B = blockOf([{runs: [{t: name, size: fs, b: first}], fs, lh: fs, halo: H.name}]), o = {n: 5, edge: 5, lines: {way: 3, jl: 3}}, k0 = F.keep("q:" + (e.pid || e.id), name, {lines: {way: 2, jl: 1}}); let r = k0 && k0.lab && k0.lab.id === e.id ? k0 : null;
    if (!r && e.across) { const q = F.scr(e.room[0], e.room[1]), w = F.scr(e.room[2], e.room[3]); if (w[0] - q[0] > B.w + 6 && w[1] - q[1] > B.top + B.bot + 4) r = centredAt(F, [(e.room[0] + e.room[2]) / 2, (e.room[1] + e.room[3]) / 2], B, first ? WIDE : STEP, {...o, edge: 8}); }
    if (!r && e.dot) r = beside(F, e.at, B, {...o, r: DOT + 1, sides: e.side < 0 ? [[-1, 0], [1, 0], [0, 1], [0, -1]] : [[1, 0], [-1, 0], [0, 1], [0, -1]]}) || onLeader(F, e.at, B, {...o, dirs: RIGHT, cross: ["jl"], from: DOT + 1.5, lengths: [16, 20, 24, 29, 34, 40, 46]});
    if (!r && !e.dot) for (const dirs of e.side < 0 ? [[[-1, -1], [-1, 1]], [[1, -1], [1, 1]]] : [RIGHT]) r ||= onLeader(F, e.at, B, {...o, dirs, cross: ["jl"], from: 1, lengths: [24, 29, 34, 40, 46, 53, 60, 68, 76, 85, 94], angles: [45, 52, 38, 60, 30]});
    if (r) put(r, e, name); yield; }
}
function* finer(F, y, {out, named, D, soft}) {
  const fr = S.fresh(y), fs = sizes().anchor * (fr ? 1 : .92), WET = {i: true, c: INK, wet: true}, LOOKS = {town: {b: true, c: INK}, peak: {i: true, c: STYLE.Lheight.c}, spring: WET, river: WET, water: WET, valley: {i: true, c: BROWN, sp: LOW.wild.wide}}, Z1 = F.z / .35;
  const peaks = new Set(out.filter(r => r.lab && PEAK.test(r.lab.kind)).map(r => bare(r.name))), spots = out.filter(r => r.P && !(r.lab && !r.lab.sym)).map(r => r.P), at = (L, P, d) => L.some(q => Math.hypot(q[0] - P[0], q[1] - P[1]) < d), marks = D.map(d => [d.s.x, d.s.y]), row = S.nameRow(y), lit = new Set(LAB.filter(l => l.pid && S.bitOn("L", row, l.n)).map(l => l.pid)); let n = 0;
  for (const e of MORE) {
    const k = fr ? e.w ?? 1 : 1; if (!k || y < e.a || (e.g && !fr && !lit.has(e.pid)) || gone(e.pid, y)) continue; const nm = norm(e.t), p = F.scr(e.x, e.y), on = F.onMap(p, 6); if (!on && !e.line) continue;
    if ((e.pid && named.has(e.pid)) || (e.k === "peak" ? peaks.has(bare(e.t)) || (named.has(nm) && CITY.seen(F.c, y)) : e.k !== "town" ? named.has(nm) : !e.pid && named.has(nm))) continue; if (e.s && at(spots, e.P, .5)) continue;
    const r0 = !e.s ? 0 : e.k === "peak" ? 5 : e.s.r / .35 * Math.min(1, 1 / Z1) + 1; if (e.s && (F.names.some(v => hit(v.b, [p[0], p[1], p[0], p[1]], r0)) || F.rounds.some(r => Math.hypot(p[0] - r[0], p[1] - r[1]) < Math.min(r[2], 12)))) continue;
    const st = LOOKS[e.k], size = e.k === "valley" ? less(fs) * fs * LOW.wild.small : fs * (e.k === "town" ? 1 : .95), halo = st.wet ? null : e.k === "valley" ? H.land : {w: st.b ? 2.6 : 2, a: st.b ? .85 : .75}, run = {t: e.t, size, b: !!st.b, i: !!st.i, sp: (st.sp || 0) * size, c: st.c}, room = B => { if (e.k !== "valley") return B; const was = {t: e.t, size: fs * .95, i: true, sp: .6}, n = Math.max(1, [...e.t].length - 1), W = blockOf([{runs: [was], fs: was.size, lh: was.size, halo}]); run.sp = Math.min(run.sp, (W.w - widthOf(e.t, {...run, sp: 0})) / n); return roomy(W, blockOf([{runs: [run], fs: size, lh: size, halo}])); }, B = room(blockOf([{runs: [run, ...(e.cf ? [{...run, t: "*", size: size * .8}] : [])], fs: size, lh: size, halo}, ...(e.f && !fr ? [{runs: [{t: e.f, size: size * .76, fig: true, c: st.c}], fs: size * .76, lh: size * .86, halo: H.note}] : [])]));
    const key = "l:" + e.id, how = "j" + size.toFixed(1) + (fr ? "f" : ""), k0 = F.keep(key, e.t, {lines: {way: 2, jl: 1}}); let r = k0 && k0.lab === e.lab && k0.how === how ? k0 : null;
    if (!r && e.line) r = (e.t === "the Jordan" && nextTo(F, e.line, B)) || alongLine(F, e.line, run, halo);
    else if (!r && e.k === "valley") r = centredAt(F, e.P, B, NEAR, {n: 5, lines: {way: 3, jl: 3}, test: b => F.wet(b) < .05});
    else if (!r && !e.s) r = centredAt(F, e.P, B, NEAR, {n: 5, lines: {way: 3, jl: 3}});
    else if (!r) { const o = {r: r0, n: 5, edge: 4, lines: {way: 3, jl: 3}}; r = beside(F, e.P, B, {...o, sides: [[1, 0], [-1, 0]]}) || e.k !== "spring" && onLeader(F, e.P, B, {...o, dirs: RIGHT, cross: ["way", "jl"], from: r0 + 1.6, lengths: [14, 22, 32]}); }
    const mark = () => { if (!e.s || at(marks, e.P, .5)) return; D.push({s: e.s, o: k}); marks.push(e.P); F.dot(p, r0); };
    if (!r) { if (fr && e.k !== "spring" && !(e.k === "peak" && at(marks, e.P, 9 * F.z))) mark(); if (++n % 6 === 0) yield; continue; }
    Object.assign(r, {kind: "label", key, pid: e.pid, name: e.t, lab: e.lab, how, sym: e.s, o1: k}); out.push(r); for (const b of r.boxes || [r.b]) F.add(b, b === (r.boxes || [r.b])[0] ? r.segs || [] : [], soft(r)); mark(); if (e.s) spots.push(e.P); if (e.pid) named.add(e.pid); if (e.k !== "town") named.add(nm); if (e.k === "peak") peaks.add(bare(e.t)); yield;
  }
}
function nextTo(F, line, B) {                                // the Jordan seen near: its name level beside it, where it runs clear of the lakes
  const Q = []; for (let i = 0; i < line.length; i++) { const q = line[i], p = F.scr(q[0], q[1]); if (F.onMap(p, 40) && ![-12, -6, 0, 6, 12].some(a => [-12, -6, 0, 6, 12].some(b => isWater(q[0] + a, q[1] + b)))) Q.push([q, Math.abs(p[1] - F.H / 2)]); }
  const P = line.map(q => F.scr(q[0], q[1])), off = b => !P.some(p => p[0] > b[0] - 5 && p[0] < b[2] + 5 && p[1] > b[1] - 5 && p[1] < b[3] + 5) && F.wet(b, 2) < .02; Q.sort((a, b) => a[1] - b[1]);
  for (const lines of [{way: 5, jl: 6}, {way: 2, jl: 3}]) for (const [q] of Q) { const r = centredAt(F, q, B, [1, -1].flatMap(s => [9, 13, 18].map(g => [s * (B.w / 2 + g), 0])), {n: 5, lines, test: off}); if (r) return Object.assign(r, {fixed: true}); }
  return null;
}
function alongLine(F, line, run, halo) {                     // a river's name by its own course, where it runs across the map, reading left to right
  const fs = run.size, W = widthOf(run.t, run), runs = []; let g = null; for (const q of line) { const p = F.scr(q[0], q[1]); if (F.onMap(p, 12) && inNear(q[0], q[1])) (g ||= (runs.push([]), runs[runs.length - 1])).push(p); else g = null; }
  for (const v of runs.sort((a, b) => b.length - a.length).slice(0, 3)) {
    const step = [v[0]]; let s = 0; for (let i = 1; i < v.length; i++) { const a = v[i - 1], b = v[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let t = 6 - s; for (; t <= l; t += 6) step.push([a[0] + (b[0] - a[0]) * t / l, a[1] + (b[1] - a[1]) * t / l]); s = l - (t - 6); }
    const k = Math.max(2, Math.round(W / 3 / 6)), n = step.length; if (n * 6 < W * 1.15) continue; let c = step.map((_, i) => { const m = Math.min(k, i, n - 1 - i); let x = 0, y = 0; for (let j = i - m; j <= i + m; j++) { x += step[j][0]; y += step[j][1]; } return [x / (2 * m + 1), y / (2 * m + 1)]; });
    for (const u0 of [.5, .44, .56, .38, .62, .32, .68, .26, .74, .2, .8, .14, .86]) { const i0 = Math.round(u0 * (n - 1)), h = Math.ceil(W / 12 * 1.2) + 1; if (i0 - h < 0 || i0 + h > n - 1) continue; const A = c[i0 - h], M = c[i0], Z = c[i0 + h], K = [2 * M[0] - (A[0] + Z[0]) / 2, 2 * M[1] - (A[1] + Z[1]) / 2], turn = Math.abs(Math.atan2((M[0] - A[0]) * (Z[1] - M[1]) - (M[1] - A[1]) * (Z[0] - M[0]), (M[0] - A[0]) * (Z[0] - M[0]) + (M[1] - A[1]) * (Z[1] - M[1]))); if (turn > .5 || Math.hypot(Z[0] - A[0], Z[1] - A[1]) < W * 1.02) continue;   // one even curve, never the river's own windings
      let part = Array.from({length: 2 * h + 1}, (_, i) => { const t = i / (2 * h), q = 1 - t; return [q * q * A[0] + 2 * q * t * K[0] + t * t * Z[0], q * q * A[1] + 2 * q * t * K[1] + t * t * Z[1]]; }); if (part[0][0] > part[part.length - 1][0]) part = part.slice().reverse();
      for (const sgn of [-1, 1]) { const o = part[h], rel = part.map(q => [q[0] - o[0], q[1] - o[1]]), far = Math.max(...step.slice(i0 - h, i0 + h + 1).map(q => Math.min(...part.map(w => Math.hypot(w[0] - q[0], w[1] - q[1]))))), dy = far > fs * 1.6 ? NaN : sgn < 0 ? -(far + 4) : far + 3 + fs * .72, boxes = []; if (dy !== dy) break;
        for (let i = 0; i < part.length; i++) { const a = part[Math.max(0, i - 1)], b = part[Math.min(part.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, m = dy - fs * .33, x = part[i][0] - (b[1] - a[1]) / l * m, y = part[i][1] + (b[0] - a[0]) / l * m; boxes.push([x - fs * .42, y - fs * .42, x + fs * .42, y + fs * .42]); }
        if (!boxes.every(b => F.inside(b, 4) && F.clear(b, {n: 4, lines: {way: 2, jl: 2}}))) continue; const b = [Math.min(...boxes.map(b => b[0])), Math.min(...boxes.map(b => b[1])), Math.max(...boxes.map(b => b[2])), Math.max(...boxes.map(b => b[3]))];
        return {P: F.mp(o[0], o[1]), rb: [b[0] - o[0], b[1] - o[1], b[2] - o[0], b[3] - o[1]], b, boxes, rs: [], segs: [], draw: ctx => alongPath(ctx, run.t, run, rel, .5, halo, dy)}; } }
  }
  return null;
}
function passedName(F, w) {                                  // a stop passed: its name small beside its small dot
  const fs = 12 * (sizes().name / 15), row = b => blockOf([{runs: [{t: w.name, size: fs, b}], fs, lh: fs, halo: H.name}]), B = F.old ? roomy(row(true), row(false)) : row(false), r = beside(F, w.px, B, {r: 2, n: 3, sides: F.old ? LEVEL : [[1, 0], [-1, 0], [0, -1], [0, 1]], lines: {way: 1}}) || (F.old ? onLeader(F, w.px, B, {lengths: [16, 24, 34], dirs: RIGHT, n: 4, lines: {way: 1}, from: 4}) : null); if (!r) return null; r.kind = "passed"; r.key = "s:" + w.pid; r.pid = w.pid; r.name = w.name; r.mark = {r: 1.8, fill: INK}; return r;
}
const campBlock = (L, old) => { const B = peopleBlock(L, false, old && "people"); for (const l of (B.as || B).L) for (const r of l.runs) r.c = NAVY; return B; };   // those the story follows: lettered as a people is, in blue, so they are not read as a land's (12/29/2026)
function camp(F, q, out, named) {                            // Israel's camp or the household, by name beside its circle
  const t = q.who.toUpperCase().replace(/^THE /, ""), parts = t.split(/,\s*/), v = [[t.replace(/,/g, "")], ...(parts.length > 1 ? [parts] : []), ...(/\s/.test(t) ? [two(t.replace(/,/g, ""))] : [])];
  const done = r => { r.lc = NAVY; r.kind = "camp"; r.key = "camp:" + q.who; r.name = q.who; out.push(r); F.add(r.b, r.segs, {key: r.key, hard: true}); named.add(norm(q.who)); }, set = putOf(F).camp, s = set && onSet(F, q.P, campBlock(v[v.length - 1], F.old), set, {from: q.r}); if (s) return done(s);
  for (const how of [{lines: {way: 5, riv: 2}, cross: ["way"], dry: true, n: 8, v: 9, d: 1}, {lines: {way: 2}, angles: [45, 60, 30, 75], n: 5, v: 6, d: 0}, {lines: {way: 5, riv: 2}, cross: ["way"], dry: true, n: 8, v: 9, d: 1, force: true}]) { const force = !!how.force; let r = null; for (const L of force ? v.slice(-1) : v) { const w = onLeader(F, q.P, campBlock(L, F.old), {lengths: [q.r + 10, q.r + 18, q.r + 30, q.r + 44, q.r + 60, q.r + 76], wet: false, firm: true, from: q.r, ...how}), far = w && Math.hypot(w.rs[0][2], w.rs[0][3]) + (L.length > 1 ? 9 : 0); if (w && (!r || far < r.far)) { r = w; r.far = far; } }   // the nearest of its wordings, on one line or two
    if (r && (!force || r.cost < 400)) return done(r); }
}
export function trackName(F, w) {                            // a stop's name beside its mark on a journey (Jesus', a king's, an apostle's)
  const ns = sizes().note, rows = (fs, b) => blockOf([{runs: [{t: w.name, size: fs, b}, ...(w.cf ? [{t: "*", size: fs * .8, b}] : [])], fs, lh: fs, halo: H.name}, ...(w.fig ? [{runs: [{t: w.fig, size: ns, fig: true}], fs: ns, lh: ns * 1.1, halo: H.note}] : [])]), B1 = rows(sizes().anchor, !!w.bold), B = F.old ? roomy(rows(TOWN[2] * unit(), true), B1) : B1, g = {r: w.r || 5, n: 4, sides: F.old ? LEVEL : undefined};
  const r = beside(F, w.px, B, {...g, lines: {jl: 2, way: 2}}) || (F.town && onLeader(F, w.px, B, {lengths: [14, 20, 28, 38, 50], dirs: RIGHT, lines: {way: 2, jl: 1}, cross: ["jl", "way"], n: 4, from: (w.r || 5) + 1})) || beside(F, w.px, B, {...g, lines: {}}) || (F.old && onLeader(F, w.px, B, {lengths: [18, 26, 38], dirs: RIGHT, lines: {jl: 1}, n: 4, from: (w.r || 5) + 1})) || (w.must && onLeader(F, w.px, B, {lengths: [18, 26, 38, 52], lines: {}, n: 3, from: (w.r || 5) + 1})) || (w.must ? onLeader(F, w.px, B, {lengths: [18, 26, 38, 52, 70, 90], angles: [45, 60, 30, 75], force: true, from: (w.r || 5) + 1}) : null);
  if (r) { r.kind = "jname"; r.key = "p:" + w.pid; r.pid = w.pid; r.name = w.name; r.s = w; } return r;
}
export const solveNow = q => { const g = solve(q); let r; do r = g.next(); while (!r.done); return r.value; };
export {two, H, blockOf, drawLines, boxAt, shift, NEAR, WIDE, mix, norm, DOT, Field, hit};
