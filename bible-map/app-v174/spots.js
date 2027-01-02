// spots.js: where each of the map's names stands, worked out once and saved (story/spots, a file to a period, for each of the map's sizes;
// tools/labels makes them). The map chooses its names and letters them as it always has; here each is set at its saved spot: of its spots the
// first that the view holds whole and that the story has left free. So a name stands in the same place for every reader, whatever the window.
const ver = (import.meta.url.match(/\/app-(v\d+)\//) || [])[1];
const ALL = [["adam-to-noah", 0, 1656], ["flood-and-babel", 1656, 2008], ["abraham-to-jacob", 2008, 2298], ["israel-in-egypt", 2298, 2513], ["exodus", 2513, 2553], ["joshua-and-judges", 2553, 2909], ["saul-to-solomon", 2909, 3028],
  ["two-kingdoms", 3028, 3372], ["exile", 3372, 3421], ["return", 3421, 3944], ["life-of-jesus", 3944, 3990.5665], ["apostles", 3990.5665, 4100]].map(([name, a, b]) => ({name, a, b}));
const period = y => ALL.find(p => y >= p.a - 1e-6 && y < p.b - 1e-6);
function read(p) {                                           // a period's file, asked for once
  return p.job ||= fetch(new URL(`../../story/spots/${p.name}.json${ver ? "?" + ver : ""}`, import.meta.url)).then(r => { if (!r.ok) throw new Error("spots " + p.name + ": " + r.status); return r.json(); }).then(d => { Object.assign(p, d, {levels: d.levels.map(([z, k]) => ({z, k, spots: new Map()}))}); p.here = true; }).catch(e => { console.error(e); p.here = true; });
}
export const load = y => { const p = period(y); return p ? read(p) : null; };
export async function rest(y) { const i = ALL.indexOf(period(y)); for (const p of [...ALL.slice(Math.max(0, i)), ...ALL.slice(0, Math.max(0, i))]) await read(p); }   // the others after it, one at a time, the later ones first
export function* ready(y) {                                  // the names wait for their period's file; where nothing can come in meanwhile they are placed without it
  const p = period(y); if (!p || p.here) return; read(p); const t = performance.now(); let drawn = false; requestAnimationFrame(() => { drawn = true; }); while (!p.here && performance.now() - t < (drawn ? 6000 : 60)) yield;
}
function spotsOf(p, L, key) {                                // a name's spots at a size of the map, as pack.py writes them: where its letters begin, end or have their middle (side 1, -1, 0), from its point; the point, where it is not the map's own; its leader; its years; the one scale it is for
  if (!L.spots.has(key)) { const a = L.k[key], out = []; if (a) { let i = 0, x = 0, y = 0; const n = () => a[i++] / 10; while (i < a.length) { const f = a[i++], s = {side: (f & 3) - 1, x: n(), y: n()}; if (f & 4) { x += n(); y += n(); s.p = [x * L.z, y * L.z]; }
    if (f & 8) { const q = Array.from({length: a[i++]}, () => [n(), n()]); s.line = q.slice(1).map((v, j) => [...q[j], ...v]); } if (f & 16) { s.from = p.times[a[i++]]; s.until = p.times[a[i++]]; } if (f & 32) s.at = p.zooms[a[i++]]; if (f & 64) s.none = true; out.push(s); } } L.spots.set(key, out); }
  return L.spots.get(key);
}
// A leader with a level landing meets the middle of the first line of its name, never a lower one, and its slanted part is never under 30 degrees, 45 by choice (at the owner's word, 01/02/2027).
// A saved spot that has it otherwise is set right when all the names have their places (set), the name moved as little as can be: first the name as it stands and the leader brought up to its first line, then the name brought to its leader, then a little higher or lower.
const WAY = {"a:nt_gennesaret": [1, [30, 24, 38, 46, 56]], "a:nt_tyre_sidon": [-1, [28, 22, 36, 44]]};   // names with a side of their own, but near: the leader up at 45 degrees to it, as long as these (css px across)
const landing = s => { const l = s.line && s.line[s.line.length - 1]; return !!l && !!s.side && Math.abs(l[1] - l[3]) < .5; }, level = (s, B) => landing(s) && Math.abs(s.line[s.line.length - 1][3] - s.y + B.L[0].fs * .23) < 2.5;
const straight = (s, B) => !landing(s) || (level(s, B) && (s.line.length < 2 || Math.atan2(Math.abs(s.line[0][3]), Math.abs(s.line[0][2])) * 180 / Math.PI >= 29.5));
const ledTo = (s, B, ex, h, X, x, from) => { const k = from / Math.hypot(ex, h); return {...s, x, y: h + B.L[0].fs * .23, line: Math.abs(h) < .5 ? [[Math.sign(X) * from, 0, X, 0]] : [[ex * k, h * k, ex, h], [ex, h, X, h]]}; };
function ways(s, B) {
  const q = s.line, e = q[q.length - 1], X = e[2], Y = e[3], g = Math.sign(X) || s.side, top = s.y - B.L[0].fs * .23, from = Math.max(1.2, Math.hypot(q[0][0], q[0][1])), out = [], long = Math.abs(X), old = q.length > 1 ? Math.abs(q[0][2]) : 0;
  const add = h => { const H = Math.abs(h), A = []; if (H < .5) { out.push(ledTo(s, B, 0, 0, X, s.x, from)); return; } if (H < 7) return; const a = Math.atan2(H, old) * 180 / Math.PI; if (a >= 29.5 && a <= 76) A.push(old); for (const d of [45, 60, 30, 75]) A.push(H / Math.tan(d * Math.PI / 180)); for (const ex of A) if (ex <= long - 6 && Math.hypot(ex, H) > from + 4) out.push(ledTo(s, B, g * ex, h, X, s.x, from)); };
  add(top); add(Y); if (Math.abs(top) < 12) add(0); for (const d of [8, 14, 20, 28, 36, 44, 52]) if (d <= Math.max(28, B.top + B.bot)) { add(top + d); add(top - d); }
  for (const d of [30, 60, 90]) out.push(ledTo(s, B, 0, 0, X + g * d, s.x + g * d, from)); if (Math.abs(top) < 7 && Math.abs(top) > 2.5) out.push(ledTo(s, B, g * Math.abs(top), top, X, s.x, Math.min(from, Math.abs(top) * 1.41 - 2)));
  const H = Math.sign(top || -1) * Math.max(7, long * .7); for (const h of [H, -H]) out.push(ledTo(s, B, g * Math.abs(h), h, X + g * 4, s.x + g * 4, from)); return out;
}
function sided(F, r, S) { const w = F.z >= 1 && WAY[r.key], s = w && S.find(landing); if (!s) return []; const g = w[0]; return [1, .577].flatMap(k => w[1].map(h => ledTo({...s, side: g}, r.B, g * h * k, -h, g * (h * k + 10), g * (h * k + 14), 2.1))); }
function item(F, r, s, N) {                                  // a name, as the map has lettered it, at one of its spots
  const P = s.p || r.P, p = F.scr(P[0], P[1]), B = r.B, W = B.as || B, rb = N.boxAt(B, s.x, s.y, s.side), rs = s.line || [], c = N.inkOf(B), w = B.L[0].w;   // (B: its room; W: its letters)
  const o = {...r, P, rb, rs, sx: s.side, b: N.shift(rb, p), segs: rs.map(v => N.shift(v, p)), boxes: undefined, top: [s.side > 0 ? s.x : s.side < 0 ? s.x - w : s.x - w / 2, s.y, w], draw: N.drawLines(W, s.x, level(s, B) ? s.line[s.line.length - 1][3] + N.levelOf(W) : baseOf(B, W, s), s.side), saved: s};
  if (rs.length) o.lc = c; if (r.dot) o.dot = p; else if (!r.sym) o.mark = rs.length && (r.mark || (s.p && !/^q:/.test(r.key))) ? {r: 1.5, fill: c} : undefined; return o;   // (a leader in the color of its name; a land's name has a small dot only at the end of a leader)
}
function baseOf(B, W, s) {                                   // where the letters' first line stands in a room made for others: level with the leader's end, or with its dot, above or under it, or on the middle
  if (W === B) return s.y; const e = s.line && s.line.length ? s.line[s.line.length - 1][3] : null, off = i => s.y + B.L[i].y - e;
  if (e != null) { let k = 0; for (let i = 1; i < Math.min(B.L.length, W.L.length); i++) if (Math.abs(off(i) - .3 * B.L[i].fs) < Math.abs(off(k) - .3 * B.L[k].fs)) k = i; return e + off(k) * W.L[k].fs / B.L[k].fs - W.L[k].y; }
  if (!s.p && s.y + B.bot < 0) return s.y + B.bot - W.bot; if (!s.p && s.y - B.top > 0) return s.y - B.top + W.top; return s.side ? s.y * W.L[0].fs / B.L[0].fs : s.y + (W.top - W.bot - B.top + B.bot) / 2;
}
// which step it is, or which moment that only Play shows: by the year and by where the map stands; each has a year of its own in from and until. Any other view: the step in whose time it is
function time(p, q) { const z = q.cam.w / q.cam.cw, s = p.states.find(s => Math.abs(s[0] - q.y) < 6e-5 && Math.abs(s[1] - q.cam.x) < z && Math.abs(s[2] - q.cam.y) < z && Math.abs(s[3] / q.cam.w - 1) < .002); if (s) return s[4]; let a = p.at[0]; for (const v of p.at) if (v <= q.y + 6e-5) a = v; return a; }
export const fresh = q => { const p = q.prev && period(q.y); return p && p.levels ? {...q, prev: new Map([...q.prev].filter(([k, o]) => !o.saved || (q.hold || []).includes(k)))} : q; };   // the names that have saved spots are asked for anew at every step: so the same names come at a step however the reader gets there
const keyOf = r => /^l:j:/.test(r.key) ? `${r.name}@${Math.round(r.P[0])},${Math.round(r.P[1])}` : r.key;   // (a name of the nearer ground by its words and its place)
const face = o => JSON.stringify([(o.B.as || o.B).L.map(l => l.runs.map(r => [r.t, r.size, r.c, !!r.b, !!r.i])), o.mark || 0, o.lc || 0, (o.rs || []).map(s => s.map(Math.round))]);   // all that shows in a name's picture, but where it stands
const same = (a, b) => a.kind === b.kind && Math.abs(a.P[0] - b.P[0]) + Math.abs(a.P[1] - b.P[1]) < .02 && a.rb.every((v, i) => Math.abs(v - b.rb[i]) < .6) && face(a) === face(b);
function by(r) {                                             // the other places of a town's name or a height's: on the other side of its dot, or on a leader
  if (!r.sym && !r.dot) return []; const fs = r.B.L[0].fs, g = r.sx && !(r.rs || []).length ? Math.abs(r.sx > 0 ? r.rb[0] : r.rb[2]) : 8, y = fs * .33, out = [1, -1].map(side => ({x: side * g, y, side}));
  for (const far of [16, 24, 34, 46, 60]) for (const side of [1, -1]) for (const up of [-1, 1]) { const x = side * far * .707, h = up * far * .707, k = (g - 1.4) / far; out.push({x: x + side * 14, y: h + fs * .23, side, line: [[x * k, h * k, x, h], [x, h, x + side * 10, h]]}); } return out;
}
export function set(R, q, N) {                               // the view's names, each at its saved spot
  const p = period(q.y), F = R.F, z = F.z * (N.set.large ? 1.155 : 1), L = p && p.levels && p.levels.find(l => l.z >= z * .9999); if (!L || N.set.mode !== "year" || (F.town && L.z > z * 1.02)) return; const y = time(p, q), e = 1e-8;   // (Jerusalem drawn near has places saved for its own views; between them its names stand as the map has them)
  const city = k => /^c:/.test(k || ""), lines = new Set(R.items.filter(r => city(r.key)).flatMap(r => r.segs || []));   // (the cities a view always names are the map's own names too, though they are placed before the others)
  const clean = () => { const G = F.hard(); G.names = G.names.filter(n => !city(n.key)); G.segs = G.segs.filter(s => !lines.has(s)); return G; }; let G = clean(); const out = [], flags = new Map(F.names.filter(n => n.key).map(n => [n.key, n])), put = (i, o) => { out[i] = o; for (const b of o.boxes || [o.b]) G.add(b, o.segs || [], {key: o.key, soft: true}); };
  const spots = r => { const S = saved(r); return S.length ? [...sided(F, r, S), ...S] : S; }, saved = r => r.B && !r.fixed ? spotsOf(p, L, keyOf(r)).filter(s => !(s.from > y + e) && !(s.until <= y + e) && !(s.at && Math.abs(F.z / s.at - 1) > .005)) : [], soft = r => city(r.key) || (flags.get(r.key) || {}).soft;
  R.items.forEach((r, i) => { if (!soft(r)) out[i] = r; else if (!r.B || r.fixed) put(i, r); });   // the story's own names, those lettered along a river or a land, and those set by hand: where the map has them
  R.items.forEach((r, i) => { const S = out[i] ? [] : spots(r); if (!S.length) return;     // first a spot with nothing at all in its way; else one clear of the names and the circle of the story, whatever small dot is under it
    for (const [n, d] of [[4, 0], [2, -1]]) for (const s of S) { if (s.none) { out[i] = null; return; } const o = item(F, r, s, N), at = F.scr(o.P[0], o.P[1]), t = {at, n, v: 3, d}; if (G.inside(o.b, 4) && G.clear(o.b, t) && o.segs.every(v => G.clearLine(v, t))) { put(i, o); return; } } });
  const left = R.items.map((r, i) => i).filter(i => out[i] === undefined), own = new Set();   // a name that finds none of its spots free (the map zoomed or moved by hand): by its dot or on a leader, else where the map itself has it, and what is in its way there makes room. So no name is lost
  if (left.length) { const field = i => { G = clean(); R.items.forEach((r, j) => { const o = out[j]; if (o && j !== i && soft(r)) for (const b of o.boxes || [o.b]) G.add(b, o.segs || [], {key: o.key, soft: true}); }); return G; };
    const other = i => { const r = R.items[i], g = field(i); if (!r.B || r.fixed) return null; for (const far of [1, 0]) for (const s of [...spots(r), ...by(r)]) { if (s.none) continue; const o = item(F, r, s, N), at = F.scr(o.P[0], o.P[1]), t = {at, n: far ? 4 : 2, v: 3, d: far ? 0 : -1}; if (g.inside(o.b, 4) && g.clear(o.b, {...t, lines: far ? {way: 3, jl: 3} : {}}) && o.segs.every(v => g.clearLine(v, {...t, lines: far ? ["way", "jl"] : []}))) return o; } return null; };
    const one = clean(), meets = (o, r) => { Object.assign(one, {names: [], segs: [], dots: [], rounds: [], panels: []}); for (const b of r.boxes || [r.b]) one.add(b, []); one.segs = r.segs || []; return !one.clear(o.b, {n: 3, v: 2, d: -1}) || !o.segs.every(s => one.clearLine(s)); };
    while (left.length) { const i = left.shift(), o = own.has(i) ? null : other(i); if (o) { out[i] = o; continue; } const r = out[i] = R.items[i]; own.add(i); out.forEach((o, j) => { if (!o || !o.saved || own.has(j) || !meets(o, r)) return; const q = other(j); if (q) out[j] = q; else { own.add(j); out[j] = R.items[j]; left.push(j); } }); }
    field(-1); }
  const bent = R.items.map((r, i) => i).filter(i => { const o = out[i]; return o && o.saved && !straight(o.saved, o.B); });   // the leaders that meet a lower line of their name, or lie too flat: set right, clear of all the others
  for (const i of bent) { const r = R.items[i], g = clean(); out.forEach((o, j) => { if (o && j !== i && soft(R.items[j])) for (const b of o.boxes || [o.b]) g.add(b, o.segs || [], {key: o.key, soft: true}); });
    const here = ways(out[i].saved, r.B), more = [...spots(r), ...by(r)].filter(s => !s.none).flatMap(s => straight(s, r.B) ? [s] : ways(s, r.B)), first = (S, n, d) => { for (const s of S) { const o = item(F, r, s, N), t = {at: F.scr(o.P[0], o.P[1]), n, v: 3, d}; if (g.inside(o.b, 4) && g.clear(o.b, t) && o.segs.every(v => g.clearLine(v, t))) return o; } return null; };
    let o = first(here, 4, 0) || first(here, 2, -1) || first(more, 4, 0) || first(more, 2, -1); if (!o) { g.dots = []; g.rounds = []; o = first(here, 1, -1); } if (o) out[i] = o; }
  if (bent.length) { G = clean(); out.forEach((o, j) => { if (o && soft(R.items[j])) for (const b of o.boxes || [o.b]) G.add(b, o.segs || [], {key: o.key, soft: true}); }); }
  for (const n of G.names) if (n.soft) { const f = flags.get(n.key) || {}; n.v = f.v; n.apart = f.apart; if (f.hard) { n.hard = true; n.soft = false; } }   // (how far the story's own notes keep from them, as before)
  R.items = out.filter(Boolean); F.names = G.names; F.segs = G.segs;
  const was = q.prev && q.prevW && Math.abs(q.prevW / q.cam.w - 1) < .001 ? q.prev : null; for (const o of R.items) if (o.saved) { const w = was && was.get(o.key); o.actor = w && w.actor && w.B && same(w, o) ? w.actor : undefined; }   // at the same scale a name that stays where it was keeps its picture; one that moves gets a new one there
}
