// battles.js: the battles, step by step, where the text gives a way and an order. Each is laid out ahead for the view it is
// seen in: its lines off the water, its rings, numbers and names each in a clear spot; the map's own names then keep clear
// of all of it. Its steps run on the same clock as everything else.
import * as S from "./story.js";
import * as N from "./names.js";
import * as T from "./tracks.js";
import * as Q from "./score.js";
import * as ui from "./panels.js";
import {cam, overlay, fit, isWater, toScreen} from "./map.js";
import {rgba, pathAt} from "./overlay.js";
import {Field, area} from "./field.js";
import {sprite, INK} from "./text.js";

const RED = "#7a2a14", BLUE = "#1f4fa6", LIGHT = {[RED]: "#b35238", [BLUE]: "#5a82c8"}, ARMY = 12, RING = 20, NUM = 10;
const short = () => S.telling.short, STEP = 3200;            // a step's time at the least; the quicker tellings shorten the rests alone: there a step ends when all of it is drawn and its words are read
const colour = s => s === "red" || s === RED ? RED : BLUE, round = v => Math.round(v), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), same = (a, b) => !!a && !!b && far(a, b) < 1;
let ALL = [], PRE = null;

// ---- the places of a step: where each lies, its name in its year, the map's own lettering for it
const LET = {town: {b: true, c: "#1f150b", h: {w: 1.6, a: .9}, sp: -.03}, mount: {i: true, c: INK, h: {w: 1.3, a: .85}, sp: -.03}, site: {i: true, c: "#2a1f14", h: {w: 1.3, a: .85}, sp: -.03}, wild: {i: true, c: "#5c3f22", h: {w: 2.2, a: .55, g: 1}, sp: .16}, land: {c: "#5c3f22", h: {w: 2.2, a: .55, g: 1}, sp: .13, caps: true}};
const sites = new Map();
function siteOf(pid) {                                       // the map's own dot for it where it has one, so the marks stand on the dot
  if (!pid) return null; if (sites.has(pid)) return sites.get(pid); const d = S.dotOf(pid); let p = null;
  for (const e of S.EV) { if (e.pid === pid && e.px) { p = e.px; break; } const m = (e.more || []).find(m => m.pid === pid && m.px); if (m) { p = m.px; break; } }
  const r = d && (!p || far(d, p) < 12) ? d : p; sites.set(pid, r); return r;
}
function kindOf(pid, n) {
  const l = N.LAB.find(l => l.pid === pid && l.kind), k = l ? l.kind : ""; if (k === "settlement") return "town"; if (/mountain|hill|range|peak/.test(k)) return "mount"; if (/region|land|country|people|kingdom/.test(k)) return "land"; if (/wilderness|plain|valley/.test(k)) return "wild"; if (k) return "site";
  if (/^(mount |the mount|the hill|hill of|the mountains? )/i.test(n)) return "mount"; if (/\b(valley|plain|wilderness)\b/i.test(n)) return "wild"; if (/\b(valley|waters|well|spring|plain|wilderness|sea|river|brook|pass|rock|forest|winepress|pool|fountain|field)\b/i.test(n)) return "site";
  return /^(the )?(land|country|region|inheritance|cities) of\b/i.test(n) || /^(moab|edom|ammon|syria|aram|syria of damascus)$/i.test(n) ? "land" : "town";
}
function place(id, y) {
  if (!id || id === "camp") return null; const e = S.EVBY.get(id), pid = e ? e.pid : id, px = siteOf(pid) || (e && e.px); if (!px) return null;
  const x = e || S.EV.find(v => v.pid === pid && (v.vname || v.place)), t = N.LAB.filter(l => l.pid === pid && /[a-z]{2}/i.test(l.text)).map(l => [l.kind, l.text.replace(/\*$/, "")]);
  let n = x ? x.vname || x.place : t.length ? t[0][1] : null; if (x && !e && (!x.vname || x.vname === x.place) && t.length && t[0][0] === "settlement" && !t.some(v => v[1] === n)) n = t[0][1];   // (as the map letters it, where the event's name for it is another passage's)
  return n ? {pid, px, name: S.placeName(pid, n, y), kind: kindOf(pid, n)} : null;
}
const campOf = (P, c) => { if (!T.standing(P)) return null; const k = S.K[P.stop]; return {c: S.cen(k.pts), r: T.ringPx(k, c)}; };
function waysOf(bt, P) {                                     // each step's place, and where its line starts
  const camp = campOf(P, P.cam), at = id => id === "camp" ? camp && camp.c : (place(id, P.y) || {}).px, to = bt.steps.map(s => at(s.to));
  return {to, from: bt.steps.map((s, k) => { const f = s.from || "prev"; if (f === "none" || /^edge/.test(f)) return null; if (f === "prev") return k && to[k - 1] && to[k] && !same(to[k - 1], to[k]) ? to[k - 1] : null; const p = at(f); return p && !same(p, to[k]) ? p : null; })};
}

// ---- the parts a battle is seen in: as many steps as one view holds, closer in where they lie close together
function partsOf(bt, P, W) {
  const cw = cam.cw, H = Math.max(cam.ch, 60), home = P.cam, usual = Math.min(home.w, fit(S.viewRect(P.view)).w), M = bt.wide ? 70 : 90, mx = Math.min(M, cw * .17), my = Math.min(M, H * .17), out = [], n = bt.steps.length;
  const pts = (i, j) => { const o = []; for (let k = i; k < j; k++) { if (W.to[k]) o.push(W.to[k]); if (W.from[k]) o.push(W.from[k]); } return i || !bt.also ? o : o.concat(bt.also(P)); };
  const need = q => { const x = q.map(p => p[0]), y = q.map(p => p[1]), x0 = Math.min(...x), x1 = Math.max(...x), y0 = Math.min(...y), y1 = Math.max(...y); return [(x0 + x1) / 2, (y0 + y1) / 2, Math.max((x1 - x0) * cw / (cw - 2 * mx), (y1 - y0) * cw / (H - 2 * my))]; };
  const holds = (c, q) => q.every(p => { const s = toScreen(p[0], p[1], c); return s[0] >= mx - 2 && s[0] <= cw - mx + 2 && s[1] >= my - 2 && s[1] <= H - my + 2; });
  if (bt.rect) { const c = fit(bt.rect); return [{from: 0, to: n, cam: c, stay: false}]; }
  for (let i = 0; i < n;) { let j = i + 1; if (bt.wide && holds(home, pts(i, j))) while (j < n && holds(home, pts(i, j + 1))) j++; else while (j < n && need(pts(i, j + 1))[2] <= usual) j++; const q = pts(i, j), c = need(q), w = bt.wide ? usual : Math.min(usual, Math.max(usual / 4, c[2])), h = w * H / cw;
    out.push({from: i, to: j, pts: q, cam: fit([c[0] - w / 2, c[1] - h / 2, w, h])}); i = j; }
  let at = home; for (const g of out) { if (g.cam.w >= at.w * .9 && holds(at, g.pts)) { g.cam = at; g.stay = true; } at = g.cam; } return out;
}

// ---- one part laid out at its camera
const bez = (a, b, c, d, n = 40) => Array.from({length: n + 1}, (_, i) => { const t = i / n, u = 1 - t; return [0, 1].map(k => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]); });
function trim(pts, A, k0, B, k1) {                           // a curve from where it leaves k0 round A to where it comes k1 from B
  const mix = (p, q, f) => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f], dA = p => far(p, A), dB = p => far(p, B); let i = 0; if (A) while (i < pts.length - 2 && dA(pts[i + 1]) < k0) i++; let j = pts.length - 1; while (j > i + 1 && dB(pts[j - 1]) < k1) j--;
  const s = A && dA(pts[i]) < k0 ? mix(pts[i], pts[i + 1], (k0 - dA(pts[i])) / Math.max(1e-9, dA(pts[i + 1]) - dA(pts[i]))) : pts[i], e = dB(pts[j]) < k1 ? mix(pts[j], pts[j - 1], (k1 - dB(pts[j])) / Math.max(1e-9, dB(pts[j - 1]) - dB(pts[j]))) : pts[j]; return [s, ...pts.slice(i + 1, j), e];
}
function clip(pts, X0, Y0, X1, Y1) {                         // the longest run of a curve in the view
  const inn = p => p[0] >= X0 && p[0] <= X1 && p[1] >= Y0 && p[1] <= Y1, edge = (a, b) => { let lo = 0, hi = 1; for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (inn([a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m])) lo = m; else hi = m; } return [a[0] + (b[0] - a[0]) * lo, a[1] + (b[1] - a[1]) * lo]; };
  let best = null, run = null; const end = () => { if (run && (!best || run.length > best.length)) best = run; run = null; }; pts.forEach((p, i) => { if (inn(p)) { if (!run) run = i ? [edge(p, pts[i - 1])] : []; run.push(p); } else if (run) { run.push(edge(pts[i - 1], p)); end(); } }); end(); return best && best.length > 1 ? best : null;
}
const nameBlock = (p, fs, split) => { const L = LET[p.kind], t = L.caps ? p.name.toUpperCase() : S.titled(p.name); return N.blockOf((split ? N.two(t) : [t]).map(t => ({runs: [{t, size: fs, b: L.b, i: L.i, c: L.c, sp: L.sp * fs}], fs, lh: fs * 1.12, caps: L.caps, halo: L.h}))); };
// an army's name: Israel and those who lead it blue, as its household is; another people orange, as the peoples are
const armyBlock = (t, side) => { const fs = N.sizes().anchor * .92, row = r => N.blockOf([{runs: [r], fs: r.size, lh: r.size * 1.3, caps: true, halo: N.H.land}]); return N.roomy(row(N.look("people", t)), row({t, size: fs, i: true, sp: fs * .1, c: side === "red" ? "#8f4e12" : "#1b3370"})); };
const markBlock = (t, c) => N.blockOf([{runs: [{t, size: 12, i: true, sp: 1.3, c}], fs: 12, lh: 14, caps: true, halo: {w: 2.8, a: 1}}]);
// the spots about a place, for words D px from it: right, left, under, over, then the corners
const level = (D, B) => { const m = (B.top - B.bot) / 2; return [[D, m, 1], [-D, m, -1]]; }, askew = (D, B) => { const k = D * .74; return [[k, -k - B.bot, 1], [k, k + B.top, 1], [-k, -k - B.bot, -1], [-k, k + B.top, -1]]; };   // a town's name before the Gospels: right of its ring, else left; then by its corners
const about = (D, B) => { const m = (B.top - B.bot) / 2, k = D * .74; return [[D, m, 1], [-D, m, -1], [0, D + B.top, 0], [0, -D - B.bot, 0], [k, -k - B.bot, 1], [-k, -k - B.bot, -1], [k, k + B.top, 1], [-k, k + B.top, -1]]; };
class Room {                                                 // what is laid out so far: tried first clear of the map's own names, then without them
  constructor(F) { this.F = F; this.H = F.hard(); this.boxes = []; this.segs = []; this.rounds = []; }
  each(f) { f(this.F); f(this.H); }
  box(b, more) { this.boxes.push(b); this.each(F => F.names.push({b, hard: true, bt: true, ...more})); return b; }
  line(pts) { const q = pts.map(p => this.F.scr(p[0], p[1])), s = []; const n = Math.max(1, Math.round(q.length / 12)); for (let i = 0; i < q.length - 1; i += n) { const j = Math.min(q.length - 1, i + n), v = [...q[i], ...q[j]]; v.bt = true; s.push(v); } this.segs.push(...s); this.each(F => F.segs.push(...s)); return s; }
  round(c, r, open) { const v = [...this.F.scr(c[0], c[1]), r, open]; this.rounds.push(v); this.each(F => F.rounds.push(v)); return v; }
  words(px, B, rings, off) {                                      // B set at the first clear spot of these, the nearest ring of them first, dry before wet; else where it covers the least
    const p = this.F.scr(px[0], px[1]), spots = rings.flat(); let least = null; for (const no of off ? [off, null] : [null]) for (const near of rings) for (const F of [this.F, this.H]) for (const dry of [true, false]) for (const [x, y, al] of near) { const b = N.shift(N.boxAt(B, x, y, al), p); if ((no && no(b)) || !F.inside(b, 8) || !F.clear(b, {n: 3, d: 1, at: p}) || (dry && F.wet(b) > .05)) continue; return {x, y, al, b}; }
    for (const [x, y, al] of spots) { const b = N.shift(N.boxAt(B, x, y, al), p); if (!this.H.inside(b, 4)) continue; const c = this.H.names.reduce((s, n) => s + area(b, n.b), 0) + this.H.segs.length * 0 + this.H.rounds.reduce((s, r) => s + area(b, [r[0] - r[2], r[1] - r[2], r[0] + r[2], r[1] + r[2]]), 0); if (!least || c < least.c) least = {x, y, al, b, c}; } return least;
  }
  number(spots) {                                            // spots: map px
    const f = this.F; let least = null; const sq = q => [q[0] - NUM, q[1] - NUM, q[0] + NUM, q[1] + NUM]; for (const F of [this.F, this.H]) for (const s of spots) { const q = f.scr(s[0], s[1]), b = sq(q); if (F.inside(b, 6) && F.clear(b, {n: 2, d: 1})) { this.box(b); return s; } }
    for (const s of spots) { const b = sq(f.scr(s[0], s[1])); if (!this.H.inside(b, 2)) continue; const c = this.H.names.reduce((s, n) => s + area(b, n.b), 0) + this.H.rounds.reduce((s, r) => s + (r[3] ? 0 : area(b, [r[0] - r[2], r[1] - r[2], r[0] + r[2], r[1] + r[2]])), 0); if (!least || c < least.c) least = {c, s, b}; } if (!least) return null; this.box(least.b); return least.s;
  }
}
const numBy = (pts, z) => [.5, .4, .6, .3, .7].flatMap(f => { const i = Math.max(1, Math.min(pts.length - 2, round(f * (pts.length - 1)))), a = pts[i - 1], b = pts[Math.min(pts.length - 1, i + 1)], l = far(a, b) || 1; let m = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; if (m[1] > 0 || (m[1] === 0 && m[0] > 0)) m = [-m[0], -m[1]]; return [1, -1].map(s => [pts[i][0] + m[0] * s * 18 * z, pts[i][1] + m[1] * s * 18 * z]); });
const numRing = (c, r, z) => [0, 11, 22, 34, 48].flatMap(e => [[.72, -.72], [-.72, -.72], [.72, .72], [-.72, .72], [1, 0], [-1, 0], [0, -1], [0, 1], [.92, -.38], [-.92, -.38], [.92, .38], [-.92, .38], [.38, -.92], [-.38, -.92], [.38, .92], [-.38, .92]].map(([a, b]) => [c[0] + a * (r + 13 + e) * z, c[1] + b * (r + 13 + e) * z]));

function fieldAt(P, sc, g) {                                 // the room at a part's camera: what stands there already, the panels, the camp, the map's dots
  const c = {...g.cam, cw: cam.cw, ch: cam.ch, view: P.view}; let F; if (g.stay && P.F) { F = P.F.copy(); F.names = F.names.filter(n => !n.bt); F.segs = F.segs.filter(s => !s.bt); F.rounds = []; } else { F = new Field(c, ui.boxes(P.y, [])); if (!g.close) N.drawDots(N.dotsOf(P.y).filter(d => !N.early(P.y) || N.named(d.s, P.y)), c, P.y, (x, y, r) => { const p = F.scr(x, y); if (F.onMap(p, -4)) F.dot(p, Math.max(1.2, r)); }); const k = campOf(P, g.cam); if (k) F.dot(F.scr(k.c[0], k.c[1]), k.r); } return F;
}
function layout(P, sc, g) {
  const bt = sc.bt, W = sc.W, z = g.cam.w / cam.cw, R = new Room(fieldAt(P, sc, g)), F = R.F, hv = g.cam.w * cam.ch / cam.cw, m = 8 * z, X0 = g.cam.x - g.cam.w / 2 + m, X1 = g.cam.x + g.cam.w / 2 - m, Y0 = g.cam.y - hv / 2 + m, Y1 = g.cam.y + hv / 2 - m, camp = campOf(P, g.cam), off = N.set.mode === "off";
  const r = bt.ring ? bt.ring / z : RING, side = colour(bt.side), own = s => colour(s.side || bt.side), atCamp = p => !!camp && far(camp.c, p) < 1, steps = [], stands = new Map(), hold = [], pids = new Set(), inV = p => p[0] > X0 && p[0] < X1 && p[1] > Y0 && p[1] < Y1;
  const ringed = bt.steps.map((s, k) => !!s.ring && !!W.to[k] && !bt.steps.slice(0, k).some((q, j) => q.ring && same(W.to[j], W.to[k]))), ringAt = p => ringed.some((v, j) => v && same(W.to[j], p)), armyAt = p => bt.steps.some((s, j) => s.to !== "camp" && own(s) === side && same(W.to[j], p));
  const L = {steps, z, r, R, block: null}, gap = p => ringAt(p) ? r : armyAt(p) ? ARMY : 0;
  if (bt.fixed) return fixed(P, sc, g, L);
  for (const x of sc.kept || []) { if (x.r) R.round(x.c, x.r / z); if (x.num) { const q = F.scr(x.num[0], x.num[1]); R.box([q[0] - NUM, q[1] - NUM, q[0] + NUM, q[1] + NUM]); } }
  const dots = [], D = N.closer(N.dotsOf(P.y), g.close); N.drawDots(D, {...g.cam, cw: cam.cw, ch: cam.ch, view: P.view}, P.y, (x, y, r) => dots.push([x, y])); const own1 = (p, pid) => dots.some(d => far(d, p) < 5 * z) && (!N.early(P.y) || D.some(d => far([d.s.x, d.s.y], p) < 5 * z && (d.s.labs || []).some(l => l.pid === pid)));   // a place the map marks keeps the map's own mark
  const seen = new Set(), here = []; for (let k = 0; k < g.to; k++) { const p = W.to[k]; if (!p || bt.steps[k].to === "camp" || !inV(p) || (k < g.from && !inV(p))) continue; const key = p.map(v => v.toFixed(1)).join(); if (seen.has(key)) continue; seen.add(key); here.push({k, key, p, old: k < g.from}); }
  for (const h of here) if (gap(h.p)) R.round(h.p, gap(h.p) + 2);
  for (let k = g.from; k < g.to; k++) {                      // the lines, bowed off the water
    const s = bt.steps[k], b = W.to[k], e = /^edge:/.test(s.from || "") ? s.from.slice(5) : null, q = steps[k] = {s, to: b, col: own(s), pts: null}; let a = W.from[k]; if (!b || (!a && !e)) continue; const k1 = ((ringAt(b) ? r + 6 : atCamp(b) ? camp.r + 6 : armyAt(b) ? ARMY + 6 : 8)) * z; let k0 = a ? (ringAt(a) ? r + 3 : atCamp(a) ? camp.r + 4 : armyAt(a) ? ARMY + 3 : 6) * z : 0, best = null, wet = Infinity;
    if (e) { const D = Math.max(gap(b) * z + 70 * z, e === "east" ? X1 - b[0] : e === "west" ? b[0] - X0 : e === "south" ? Y1 - b[1] : b[1] - Y0); a = /east|west/.test(e) ? [b[0] + (e === "east" ? D : -D), Math.max(Y0, Math.min(Y1, b[1] + .3 * D))] : [Math.max(X0, Math.min(X1, b[0] + .3 * D)), b[1] + (e === "south" ? D : -D)]; }
    const l = far(a, b); if (l < k0 + k1 + 6 * z) continue; const d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; let n = [-d[1], d[0]]; if (n[0] < 0) n = [-n[0], -n[1]];
    for (const bow of [1 / 4, -1 / 4, 1 / 8, -1 / 8, 0, 1 / 2, -1 / 2, -3 / 4]) { const h = [(a[0] + b[0]) / 2 + n[0] * l * bow, (a[1] + b[1]) / 2 + n[1] * l * bow], c = trim(bez(a, [a[0] + (h[0] - a[0]) * 2 / 3, a[1] + (h[1] - a[1]) * 2 / 3], [b[0] + (h[0] - b[0]) * 2 / 3, b[1] + (h[1] - b[1]) * 2 / 3], b), k0 ? a : null, k0, b, k1), v = c.filter(p => isWater(p[0], p[1])).length + (c.some(p => !inV(p)) ? 3 : 0); if (v < wet) { best = c; wet = v; } if (!v) break; }
    q.pts = clip(best, X0, Y0, X1, Y1); if (q.pts) q.segs = R.line(q.pts); }
  const labs = off ? [] : N.labelsOf(P.y, {...g.cam, cw: cam.cw, ch: cam.ch, view: P.view, only: g.close});
  const G = N.early(P.y) ? N.groundsOf(F, S.areasAt(P.y, {stop: P.stop})) : null;   // (no town's name on the ground of another)
  const mine = new Set(bt.steps.map(s => (place(s.to, P.y) || {}).pid)), keepOff = G && !off ? N.wanted(F, P.y, {...g.cam, cw: cam.cw, ch: cam.ch, view: P.view}, S.areasAt(P.y, {stop: P.stop}), g.close, t => mine.has(t.L.pid)) : [];   // (the other towns' names have their places before the numbers and the armies)
  if (!off) for (const h of here) {                          // the places' names, each beside its ring; one the map letters already keeps its own where no ring stands
    const pl = place(bt.steps[h.k].to, P.y); if (!pl) continue; const std = g.stay && [...P.base.values()].find(i => i.pid === pl.pid && (i.kind === "stop" || i.kind === "jname" || i.kind === "label" || i.kind === "anchor")); if (std && (std.kind === "stop" || std.kind === "jname" || !gap(h.p))) { hold.push(std.key); continue; }
    if (atCamp(h.p) && T.standing(P)) continue; let it = null, B; for (const split of /\s\S+\s/.test(pl.name) ? [false, true] : [false]) { B = nameBlock(pl, sc.fs, split); if (N.early(P.y)) B = N.roomy(nameBlock(pl, N.townSize(), split), B); const D = (gap(h.p) || 2.25) + 4, w = R.words(h.p, B, N.early(P.y) ? [level(D, B), level(D + 12, B), askew(D, B), askew(D + 14, B), level(D + 26, B)] : [0, 14, 28].map(e => about(D + e, B)), G && (b => N.elsewhere(G, b, pl.name))); if (w && (!it || (it.w.c && !w.c) || (w.c || 0) < (it.w.c || 0))) it = {B, w}; if (it && !it.w.c) break; }
    if (!it) continue; const o = N.setAt(h.p, it.B, it.w.x, it.w.y, it.w.al, {pid: pl.pid, name: S.titled(pl.name), key: "b:" + pl.pid, kind: "town"}); o.b = it.w.b; N.tone(F, o); if (pl.kind === "town" && !own1(h.p, pl.pid)) o.mark = {r: 2.25, fill: INK}; R.box(o.b); pids.add(pl.pid); pids.add(N.norm(pl.name)); for (const l of N.LAB) if (l.pid === pl.pid) pids.add(N.norm(l.text)); stands.set(h.key, {it: o, first: h.k, now: h.old || labs.some(l => l.L.pid === pl.pid)}); }
  for (const r of keepOff) if (!R.H.names.some(n => N.hit(n.b, r.b, 2))) R.each(F => F.add(r.b, r.segs, {hard: true, bt: true}));
  for (let k = g.from; k < g.to; k++) { const q = steps[k]; if (q && q.to) q.num = R.number([...(q.pts && q.pts.length > 2 ? numBy(q.pts, z) : []), ...numRing(q.to, gap(q.to) || (atCamp(q.to) ? camp.r : 6), z)]); }
  const at = new Map(); if (!off && bt.name) for (let k = Math.max(0, g.from - 1); k < g.to; k++) { const s = bt.steps[k], p = W.to[k]; if (!p || s.to === "camp" || own(s) !== side || !inV(p)) continue; const key = p.map(v => v.toFixed(1)).join(); let a = at.get(key);
    if (!a) { const B = armyBlock(bt.name, bt.side), D = Math.max(ARMY, gap(p)) + 6, w = R.words(p, B, [0, 16, 32, 48].map(e => about(D + e, B))); if (w) { a = N.setAt(p, B, w.x, w.y, w.al, {name: bt.name, key: "army", kind: "army"}); a.b = w.b; N.tone(F, a); R.box(a.b); } at.set(key, a || null); } if (steps[k]) steps[k].army = a; else if (k === g.from - 1) L.was = a && {p, a}; }
  Object.assign(L, {stands, hold, pids, ringed}); return done(L);
}
const done = L => { L.block = {boxes: L.R.boxes, segs: L.R.segs, rounds: L.R.rounds, pids: L.pids || new Set()}; return L; };
function fixed(P, sc, g, L) {                                // Gibeon: its marks as they were drawn for it, each word at its own spot where that is clear
  const R = L.R, F = R.F, bt = sc.bt; for (const p of bt.kings) R.round(p, 11); for (const s of bt.steps) { if (s.ring) R.round(s.ring.c, s.ring.r / L.z, true); if (s.sun) R.round(s.sun, 19); if (s.x) R.round(s.x, 11); if (s.marker) R.round(s.marker, 7); if (s.arrow) R.line(s.arrow.pts); }
  const q8 = [[0, 0], [0, -16], [0, 16], [16, 0], [-16, 0], [0, -30], [0, 30], [30, 0], [-30, 0], [22, -22], [-22, -22], [22, 22], [-22, 22]].map(v => [v[0] * L.z, v[1] * L.z]);
  bt.steps.forEach((s, k) => { const q = L.steps[k] = {s, col: colour(s.side), pts: s.arrow ? s.arrow.pts : null, segs: [], labels: []}; q.num = R.number(q8.map(v => [s.num[0] + v[0], s.num[1] + v[1]])) || s.num; });
  if (N.set.mode !== "off") bt.steps.forEach((s, k) => { for (const [t, p, c, an] of s.labels || []) { const B = markBlock(t, c), al = an === "end" ? -1 : an === "middle" ? 0 : 1, w = R.words(p, B, [[[0, 0, al], [0, -14, al], [0, 14, al]], [[0, 0, -al], [0, 28, al], [0, -28, al], [0, 0, 0], [0, 30, 0], [0, -30, 0]]]); if (!w || w.c > 40) continue; const o = N.setAt(p, B, w.x, w.y, w.al, {name: t, key: "bl:" + t, kind: "mark"}); o.b = w.b; R.box(o.b); L.steps[k].labels.push(o); } });
  Object.assign(L, {stands: new Map(), hold: [], pids: new Set(), ringed: bt.steps.map(s => !!s.ring)}); return done(L);
}

// ---- the marks
const ringMark = (c, mr) => ({kind: "circle", x: c[0], y: c[1], mr, stroke: rgba(RED), sw: 2, dash: [5, 4], fill: rgba(RED, .12)});
const armyMark = (c, col) => ({kind: "circle", x: c[0], y: c[1], r: ARMY, stroke: rgba(col), sw: 1.5, dash: [3, 3]});
const stamp = new Map();
function numMark(p, n, col) { const k = n + col + devicePixelRatio; if (!stamp.has(k)) stamp.set(k, sprite(22, 22, -11, -11, x => { x.translate(11, 11); x.beginPath(); x.arc(0, 0, 9, 0, 7); x.fillStyle = "#fff"; x.fill(); x.lineWidth = 1.5; x.strokeStyle = col; x.stroke(); x.fillStyle = col; x.font = "bold 11px 'Segoe UI', Arial, sans-serif"; x.textAlign = "center"; x.fillText(n, 0, 4); })); return {...stamp.get(k), x: p[0], y: p[1], o: 0}; }
function headMark(len, half, col) { const k = "h" + len + col + devicePixelRatio; if (!stamp.has(k)) stamp.set(k, sprite(len * 1.5 + 4, half * 2 + 4, -len * .65 - 2, -half - 2, x => { x.translate(len * .65 + 2, half + 2); x.beginPath(); x.moveTo(len * .35, 0); x.lineTo(-len * .65, half); x.lineTo(-len * .65, -half); x.closePath(); x.fillStyle = col; x.fill(); })); return {...stamp.get(k), o: 1, rot: 0}; }
function lineMark(q, g) {                                    // a step's line with its arrowhead at its tip as it grows
  const a = q.s.arrow || {w: 2.5, dash: "7 5", op: .9}, dash = a.dash ? a.dash.split(" ").map(Number) : null, line = {kind: "line", pts: q.pts, w: a.w, dash, color: rgba(q.col), u: 0, o: a.op ?? 1, group: g}, head = q.s.arrow ? headMark(a.w * 5, a.w * 2.6, q.col) : headMark(10, 5, LIGHT[q.col]); head.group = g; head.o = 0; const z = cam.cw;
  const aim = () => { const u = line.u, t = pathAt(q.pts, u), l = pathAt(q.pts, Math.max(0, u - .02)); head.x = t[0]; head.y = t[1]; if (u > .001) head.rot = Math.atan2(t[1] - l[1], t[0] - l[0]); head.o = Math.min(1, u * 12) * (a.op ?? 1); }; aim(); return {line, head, aim};
}
const sunMark = p => ({...sprite(40, 40, -20, -20, x => { x.translate(20, 20); x.beginPath(); x.arc(0, 0, 10, 0, 7); x.fillStyle = "#f2c230"; x.fill(); x.strokeStyle = "#7a5a00"; x.lineWidth = 1.5; x.stroke(); x.lineWidth = 2; x.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; x.moveTo(Math.cos(a) * 13, Math.sin(a) * 13); x.lineTo(Math.cos(a) * 18, Math.sin(a) * 18); } x.stroke(); }), x: p[0], y: p[1]});
const crossMark = p => ({...sprite(24, 24, -12, -12, x => { x.translate(12, 12); x.strokeStyle = "#7a1f10"; x.lineWidth = 3.5; x.lineCap = "round"; x.beginPath(); x.moveTo(-8, -8); x.lineTo(8, 8); x.moveTo(8, -8); x.lineTo(-8, 8); x.stroke(); }), x: p[0], y: p[1]});

// ---- the telling
const seatOf = P => { const v = S.wideOf(P.view); return v === P.view ? P.cam : fit(S.viewRect(v)); };   // the view a battle's own scales are measured from: where the map rests nearer (Gilgal), the land's
class Scene {
  constructor(bt, P) { this.bt = bt; this.home = {cam: {...P.cam}, view: P.view}; this.on = new Set(); this.first = 0; this.kept = []; this.block = null; this.hold = []; this.sig = bt.id; this.part = []; this.trail = []; this.army = null; this.k = 0; this.now = {boxes: [], segs: [], rounds: []};
    const s = N.labelsOf(P.y, {...seatOf(P), cw: cam.cw, ch: cam.ch, view: S.wideOf(P.view)}).filter(o => o.L.kind === "settlement").map(o => o.px).sort((a, b) => a - b); this.fs = Math.max(11.5, Math.min(15, s.length ? s[s.length >> 1] : 12.5)) * (N.set.large ? 1.2 : 1); }
  show(b, layer, a, at, ms, o = 1) { a.role = "battle"; this.on.add(a); return b.show(layer, a, at, ms, o); }
  hide(b, a, at, ms) { this.on.delete(a); return b.hide(a, at, ms); }
  strip(F) { F.names = F.names.filter(n => !n.bt); F.segs = F.segs.filter(s => !s.bt); F.rounds = []; for (const b of this.now.boxes) F.names.push({b, hard: true, bt: true}); F.segs.push(...this.now.segs); for (const r of this.now.rounds) { F.rounds.push(r); if (!r[3]) F.dot([r[0], r[1]], r[2]); } }
}
const scr = (F, p) => F.scr(p[0], p[1]);
function onNow(P, sc, L, q) {                                // what stands on the screen as a step's words go up: they keep clear of it
  const F = L.R.F, n = sc.now = {boxes: [], segs: [], rounds: []}, num = p => { const s = scr(F, p); n.boxes.push([s[0] - NUM - 1, s[1] - NUM - 1, s[0] + NUM + 1, s[1] + NUM + 1]); };
  for (const x of sc.kept) { n.rounds.push([...scr(F, x.c), x.r / L.z]); } for (const v of L.stands.values()) if (v.shown) n.boxes.push(v.it.b);
  for (const t of [...sc.trail.slice(-2), q]) if (t && t.z === L.z) { if (t.segs) n.segs.push(...t.segs); if (t.num && t !== q) num(t.num); }
  for (const r of sc.rings || []) n.rounds.push([...scr(F, r.c), r.r / L.z, r.open]); if (sc.army) { n.rounds.push([...scr(F, sc.army.p), ARMY + 1]); if (sc.army.a) n.boxes.push(sc.army.a.b); } if (q.army) { n.rounds.push([...scr(F, q.to), ARMY + 1]); n.boxes.push(q.army.b); }
  for (const o of sc.words || []) n.boxes.push(o.b); for (const o of q.labels || []) n.boxes.push(o.b);
}
function* part(P, sc, g, n, kit, k0 = 0) {                           // the map brought to a part of the battle, its names clear of all that will be drawn there
  const L = layout(P, sc, g); yield; const b = kit.open(P); kit.clear(P, b, 260); const old = [...sc.on].filter(a => !a.stays); P.close = g.close; sc.block = L.block; sc.hold = L.hold; sc.sig = sc.bt.id + "." + n; P.scene = sc;
  const stay = Q.same(P.cam, g.cam); yield* kit.turn(P, {b, cam: stay ? null : g.cam, ms: kit.fly()}); const T0 = b.len, t0 = stay ? 120 : T0 * .72; for (const a of old) sc.hide(b, a, 0, stay ? 300 : T0 * .28); sc.rings = []; sc.words = [];
  for (const [key, v] of L.stands) if (v.now || v.first < k0) { v.shown = true; const a = N.makeSprite(v.it); a.item = v.it; sc.show(b, "labels", a, t0, 350); } for (let k = 0; k < Math.max(g.from, k0); k++) if (L.ringed[k] && L.stands.size && sc.W.to[k]) { const p = sc.W.to[k], s = scr(L.R.F, p); if (s[0] < 0 || s[1] < 0 || s[0] > cam.cw || s[1] > cam.ch || sc.rings.some(r => same(r.c, p))) continue; sc.rings.push({c: p, r: L.r * L.z}); sc.show(b, "battle", ringMark(p, L.r * L.z), t0, 350); }
  const was = k0 > g.from ? L.steps[k0 - 1] && L.steps[k0 - 1].army && {p: L.steps[k0 - 1].to, a: L.steps[k0 - 1].army} : L.was; sc.army = null; if (was) armyTo(b, sc, was.p, was.a, t0, 350); b.until(T0 + (stay ? 250 : 150)); yield* kit.put(P, b); return L;
}
function armyTo(b, sc, p, a, at, ms) { const c = armyMark(p, colour(sc.bt.side)); sc.show(b, "battle", c, at, ms); let w = null; if (a) { w = N.makeSprite(a); sc.show(b, "labels", w, at, ms); } sc.army = {p, a, marks: [c, w].filter(Boolean)}; }
const drawn = (b, but) => b.ops.reduce((m, o) => typeof o[1] === "function" || o[1] === but ? m : Math.max(m, o[0] + o[3]), 0);   // when the last of a step's own drawing is done
function* step(P, sc, L, k, kit) {
  const s = sc.bt.steps[k], q = L.steps[k], b = kit.open(P), no = k + 1 + sc.first; if (!q) return; q.z = L.z; sc.k = k; const G = {o: 1}, mine = []; let t1 = 250;
  const last = sc.trail[sc.trail.length - 1]; if (last && last.g && !sc.bt.fixed) { b.to(last.g, {o: 0}, 0, 2 * STEP, "none"); b.call(() => { for (const a of last.marks) { overlay.remove(a); sc.on.delete(a); } }, 2 * STEP); }   // a step's line and number fade over the two after it
  for (const id of s.ev || []) { const e = S.EVBY.get(id); if (e && !P.told.has(id) && Q.okEv(e, P)) kit.row(P, b, 0, e); } const words = S.stepOf(sc.bt, k); if (words.length) b.call(() => ui.sayText && ui.sayText(words.join(". ")), 0);
  if (q.to) { const v = L.stands.get(q.to.map(v => v.toFixed(1)).join()); if (v && !v.shown) { v.shown = true; const a = N.makeSprite(v.it); a.item = v.it; sc.show(b, "labels", a, 0, 500); } }
  if (q.pts) { const m = lineMark(q, G); sc.show(b, "battle", m.line, t1, 60, m.line.o); m.head.role = "battle"; sc.on.add(m.head); overlay.ready(m.head); b.call(() => overlay.add("battle", m.head), t1); if (kit.opt.still) { b.call(() => { m.line.u = 1; m.aim(); }, t1); } else b.to(m.line, {u: 1, onUpdate: m.aim}, t1, Math.max(2000, kit.real(900)), "sine.inOut"); mine.push(m.line, m.head); }
  if (q.num) { const a = numMark(q.num, no, q.col); a.group = G; sc.show(b, "stops", a, 120, 260); mine.push(a); }
  const ring = s.ring && s.ring.c ? {c: s.ring.c, r: s.ring.r, open: true} : L.ringed[k] && q.to ? {c: q.to, r: L.r * L.z} : null; onNow(P, sc, L, q); if (ring) { sc.rings.push(ring); sc.now.rounds.push([...scr(L.R.F, ring.c), ring.r / L.z, ring.open]); sc.show(b, "battle", ringMark(ring.c, ring.r), q.pts ? t1 + 1600 : t1, 900); }
  if (q.army) { const been = sc.army && same(sc.army.p, q.to); if (!been) { if (sc.army) for (const a of sc.army.marks) sc.hide(b, a, 0, 350); armyTo(b, sc, q.to, q.army, q.pts ? t1 + 1900 : t1, 600); } } else if (s.to === "camp" && q.pts && sc.army) { for (const a of sc.army.marks) sc.hide(b, a, 0, 350); sc.army = null; }
  if (sc.bt.fixed) special(b, sc, L, q, t1);
  const t = q.num && words.length ? yield* kit.noteUp(P, b, 300, {heads: words}, q.num, {from: NUM + .5, least: 0, path: q.pts ? [q.pts[0], q.pts[q.pts.length >> 1], q.pts[q.pts.length - 1]] : null}) : 0; sc.trail.push({...q, g: G, marks: mine}); b.until(Math.max(short() ? drawn(b, last && last.g) + 100 : STEP, t + 60)); yield* kit.put(P, b);
}
function special(b, sc, L, q, t1) {                          // Gibeon's own: the kings' rings, the hail, the sun, the X at Makkedah
  const s = q.s, B = sc.bt; if (s.kings) for (const p of B.kings) { sc.show(b, "battle", {kind: "circle", x: p[0], y: p[1], r: 10, stroke: rgba(RED), sw: 2}, t1, 900); sc.rings.push({c: p, r: 11 * L.z}); }
  if (s.marker) sc.show(b, "battle", {kind: "circle", x: s.marker[0], y: s.marker[1], r: 6, stroke: rgba(RED), sw: 2, dash: [2, 2]}, t1 + 2000, 200);
  if (s.hail) B.hail.forEach((p, j) => { const a = {kind: "circle", x: p[0], y: p[1], r: j > 5 ? 3 : 3.5, fill: rgba("#f4f1e6"), stroke: rgba("#444444"), sw: 1, dy: -14}; sc.show(b, "battle", a, t1 + j * 180, 300); b.to(a, {dy: 0}, t1 + j * 180, 400, "none"); });
  if (s.sun) sc.show(b, "battle", sunMark(s.sun), t1, 900); if (s.x) sc.show(b, "battle", crossMark(s.x), t1, 900); for (const o of q.labels || []) { sc.words.push(o); sc.show(b, "labels", N.makeSprite(o), t1 + 270, 300); }
}
function* run(P, bt, kit, k0 = 0, f = null) {               // k0, f: taken up again at a step, the map where it was (after a setting)
  const at = P.cam; if (f && f.stay) P.cam = f.home.cam; else if (P.home) P.cam = P.home; const sc = P.scene && P.scene.bt === bt ? P.scene : new Scene(bt, P); sc.k = k0; P.told.add("b:" + bt.id); P.scene = sc; const W = sc.W = waysOf(bt, P); if (!bt.fixed && !W.to.every(Boolean)) { P.cam = at; P.scene = null; return; }
  const v0 = S.wideOf(sc.home.view), near = v0 !== sc.home.view, seat = near ? fit(S.viewRect(v0)) : sc.home.cam, G = partsOf(bt, near ? {...P, cam: seat, view: v0} : P, W), rest = fit(S.viewRect(v0)).w; P.cam = at; if (near && G[0].stay) G[0].stay = false; P.home = null; if (bt.id === "kings14" && !sc.kept.length) yield* rebel(P, sc, kit, k0 > 0); if (!sc.first && bt.id === "kings14") sc.first = 1;
  for (const g of G) { const q = Math.min(seat.w, rest) / g.cam.w; g.close = q >= 1.41 ? closeOf(bt, P, seat, q) : null; } let n = 0;
  for (const g of G) { n++; if (g.to <= k0) continue; const L = yield* part(P, sc, g, n, kit, k0); for (let k = Math.max(k0, g.from); k < g.to; k++) { yield* kit.gate(P); yield* step(P, sc, L, k, kit); } }
  yield* kit.gate(P); yield* kit.put(P, wait(short() ? 1200 : 3500)); yield* leave(P, sc, kit);
}
const wait = ms => { const b = new Beat(ms); return b; };
function* leave(P, sc, kit) {                                // out again: all of it fades as the map goes back to where it was
  const b = kit.open(P), far = kit.far(P, sc.home.view, sc.home.cam), to = far || sc.home.cam, go = !Q.same(P.cam, to); kit.clear(P, b); P.scene = null; P.close = null; yield* kit.turn(P, {b, view: sc.home.view, cam: go ? to : null, ms: kit.fly()}); P.home = far ? sc.home.cam : null; const T0 = go ? b.len : 1500; for (const a of [...sc.on]) sc.hide(b, a, 0, go ? T0 * .5 : T0); b.until(T0); yield* kit.put(P, b);
}
// closer in, only what a battle involves: its places, its peoples, the waters about it
const WATERS = ["Sea of Chinnereth", "Jordan", "Jordan River", "the Jordan", "River Jordan", "Salt Sea"].map(N.norm);
function closeOf(bt, P, home, q) {
  const places = new Set(WATERS), pids = new Set(); for (const n of bt.landmarks || []) places.add(N.norm(n)); for (const s of bt.steps) { const p = s.to && place(s.to, P.y); if (!p) continue; places.add(N.norm(p.name)); if (p.pid) { pids.add(p.pid); for (const l of N.LAB) if (l.pid === p.pid) { places.add(N.norm(l.text)); if (l.place) places.add(N.norm(l.place)); } } }
  return {key: bt.id, q, places, pids, peoples: new Set((bt.peoples || []).map(N.norm)), z: home.w / cam.cw};
}

// ---- the five kings' rebellion the year before (Genesis 14:4): a double circle that breathes, its words beside its number
const sodom = () => siteOf(PRE.at);
function* rebel(P, sc, kit, quiet) {                         // quiet: its circle alone
  const c = sodom(); if (!c) return; const z = P.cam.w / cam.cw, r = sc.bt.ring, s = scr(P.F, c); if (s[0] < 20 || s[1] < 20 || s[0] > cam.cw - 20 || s[1] > cam.ch - 20) return;
  const R = new Room(P.F.copy()); R.round(c, r / z + 2); const num = quiet ? null : R.number(numRing(c, r / z, z)), x = {c, r, num}; sc.kept.push(x); sc.first = 1; sc.block = {boxes: R.boxes, segs: [], rounds: R.rounds, pids: new Set()}; sc.sig = "rebel"; P.scene = sc; const b = kit.open(P); kit.clear(P, b); yield* kit.turn(P, {b});
  const big = {...ringMark(c, r), stays: true}, small = {...armyMark(c, RED), stays: true}, no = quiet ? null : numMark(num, 1, RED), g = {o: 1}, ph = {u: 0}; if (no) no.group = g; sc.show(b, "battle", big, 200, 900); sc.show(b, "battle", small, 200, 900); if (no) sc.show(b, "stops", no, 300, 260); if (!kit.opt.still) b.to(ph, {u: 60, onUpdate: () => { big.fill = rgba(RED, .17 + .07 * Math.sin(2 * Math.PI * ph.u)); }}, 200, 60 * STEP, "none"); else big.fill = rgba(RED, .17);
  sc.now = {boxes: [], segs: [], rounds: [[...s, r / z + 2]]}; if (quiet) { b.until(300); return yield* kit.put(P, b); } sc.trail.push({g, marks: [no], num, z}); const t = S.telling.bare ? 0 : yield* kit.noteUp(P, b, 350, short() ? {head: S.T.summary.pre} : {w: PRE.w, ref: PRE.ref}, num, {from: NUM + .5, least: 0}); b.until(Math.max(short() ? 2000 : STEP, t + 60)); yield* kit.put(P, b);
}
function* pre(P, a, kit) { const bt = ALL.find(b => b.id === "kings14"); if (!bt || !S.EV.some(e => bt.start.includes(e.id) && Q.okEv(e, P))) return; const sc = new Scene(bt, P); yield* rebel(P, sc, kit); }

// ---- which event begins which battle
let Beat = null;
const sure = (bt, P) => bt.fixed || waysOf(bt, P).to.every(Boolean);   // every place of it known: it will be shown
function starts(e, P) { for (const b of ALL) if (b.start.includes(e.id) && !P.told.has("b:" + b.id)) return b; return null; }
function* tell(P, bt, kit) {                                 // its words first, where they are told before it is shown
  P.told.add("b:" + bt.id); for (const id of bt.tell || []) { const e = S.EVBY.get(id); if (e && !P.told.has(id) && Q.okEv(e, P)) yield* kit.event(P, {e, yr: P.yr, y: P.y}, {only: true}); } yield* run(P, bt, kit);
}
export function start() {
  const D = S.T.battles, g = D.gibeon; PRE = D.pre; Beat = Q.kit.Beat; const EV7 = ["EVT-00726", "EVT-00727", "EVT-00730", "EVT-00731", "EVT-00732", "EVT-00733", "EVT-00734"], pts = [...g.kings, ...g.steps.flatMap(s => [s.num, s.sun, s.cave, s.x, s.marker, ...(s.arrow ? s.arrow.pts : [])]).filter(Boolean)], xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0;
  ALL = D.battles.map(b => b.id === "kings14" ? {...b, wide: true, start: ["EVT-00118", "EVT-00119", "EVT-00120", "EVT-00121", "EVT-00122", "EVT-00124", "EVT-00125"], ring: 19.711, also: P => [sodom(), (campOf(P, P.cam) || {}).c].filter(Boolean)} : b);
  ALL.push({...g, fixed: true, start: EV7.filter(id => id !== "EVT-00731"), side: "blue", steps: g.steps.map((s, k) => ({...s, ev: [EV7[k]], from: "none"})), rect: [x0 - w * .12, y0 - h * .12, w * 1.24, h * 1.24], landmarks: ["Gilgal", "Gibeon", "Upper Beth Horon", "Lower Beth Horon", "Beth Horon", "Azekah", "Makkedah", "Jerusalem", "Hebron", "Jarmuth", "Lachish", "Eglon", "Valley of Aijalon", "Aijalon", "Lowland"], peoples: ["Amorites", "Gibeonites", "Hivites", "Piram", "Japhia", "Hoham", "Adoni-Zedek", "Debir", "King of Jerusalem", "King of Hebron", "King of Jarmuth", "King of Lachish", "King of Eglon"]});
  Q.plugBattles({starts, sure, run: tell, pre, again: (P, f, kit) => { const bt = ALL.find(b => b.id === f.id); return bt ? run(P, bt, kit, f.k, f) : (function* () {})(); }});
}
