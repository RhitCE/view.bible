// score.js: the story told on the map, step by step, in Scripture's order: the years, the journeys, the events, their words.
// The planner works a few steps ahead of what is seen; each step it yields says what moves and for how long, and the clock
// lays it at the very end of the one before.
import * as S from "./story.js";
import * as N from "./names.js";
import * as T from "./tracks.js";
import * as O from "./notes.js";
import * as C from "./clock.js";
import {Beat, clock} from "./clock.js";
import {cam, overlay, fit, flight, straight, toScreen, setShape, needShape, getPeek, refs, ahead, along, forget, settled, setPulse, setCam, cover as paper, setCover, blankSeen, keep, shrunk} from "./map.js";
import {rgba, pathAt, pathLength} from "./overlay.js";
import {hit, segBox, segX} from "./field.js";
import * as ui from "./panels.js";

export const SPEEDS = [.4, .7, 1, 1.6, 2.6], WORDS = ["Slow", "Normal", "Brisk", "Fast", "Fastest"];
export const opt = {speed: 1, kinds: new Set(["birth", "death", "down", "israel", "jesus", "acts"]), all: true, tribes: true, still: false};
const rate = () => SPEEDS[opt.speed] / SPEEDS[1], real = ms => ms * rate(), fade = ms => ms * Math.max(1, .6 * rate()), fast = () => opt.speed >= 3;
const short = () => S.telling.short, FLY = () => [2800, 5000, 2], NEAR = () => [2000, 4000, 2];   // short: the quicker tellings, by their words and their rests alone; every flight, leg, line and turn of the years keeps the pace it has with the full Scripture (the owner, 12/28/2026)
const NOTES = 200, FIRST = 250, BABEL = "EVT-00099", RUIN = S.RUIN;
export let ACTS = [], AT = new Map(), MAIN = []; let BATTLES = null; export const plugBattles = b => { BATTLES = b; };
export const here = {i: 0, m: -1, leg: -1, y: 2008, stop: -1, js: -1, way: -1, view: "nations", busy: false, wide: true, fight: null, jFrom: -1, wFrom: -1, r: 0, F: null, home: null};   // where the story stands on the screen
export const state = {playing: false, going: false}, route = {on: null}, pins = new Map();   // pins: the names the reader keeps
let started = null, romeEnd = null; export const onStart = f => { started = f; }, atRomesEnd = f => { romeEnd = f; };

// ---- the whole story as one line of acts
export function build() {
  const {K, JS, WY, EV, EVBY, END} = S, A = [];
  const soOf = k => k.so != null ? k.so - .1 : Math.max(-1, ...EV.filter(e => Math.floor(S.evAt(e) + 1e-9) === Math.floor(k.a + 1e-9) && e.ord && e.ord < k.ord).map(e => e.so)) + .4;   // (a stop with no event of its own: by its verse)
  K.forEach((k, j) => A.push({t: "stop", j, y: k.a, so: soOf(k), main: true})); WY.forEach((L, j) => A.push({t: "way", j, y: L.a, yr: Math.floor(L.due + 1e-9), so: L.so - .1, main: true}));
  JS.forEach((s, j) => { const e = EVBY.get(s.ev); A.push({t: "jmove", j, y: s.a, so: (e ? e.so : 0) - .1, main: true}); });
  const xi = K.findIndex(k => k.stations); for (const e of EV) { const k = K[e.vk ?? (e.st != null ? xi : -1)], y = S.evAt(e); A.push({t: "event", e, y, so: k && Math.floor(k.a + 1e-9) === Math.floor(y + 1e-9) ? soOf(k) + .01 + e.so * 1e-5 : e.so ?? 1e6}); }   // (what happens on the way to a stop waits for the journey: told as they pass its place, any left once they are there)
  A.push({t: "end", y: END, so: 1e9, main: false});
  const pre = S.T.battles.pre; if (pre) A.push({t: "pre", y: pre.yr, so: 1e8}); A.push({t: "gap", y: S.T.years.gapTo - .001, so: 1e9});
  for (const a of A) a.yr ??= Math.floor(a.y + 1e-9); A.sort((a, b) => a.yr - b.yr || a.so - b.so || (a.main ? 0 : 1) - (b.main ? 0 : 1)); A.forEach((a, i) => { a.i = i; if (a.e) AT.set(a.e.id, i); }); ACTS = A; MAIN = A.filter(a => a.main); MAIN.forEach((a, m) => { a.m = m; });
}

// ---- which events are told: the kinds asked for, on this map or on all
const inView = (P, p) => { const r = S.VIEW(S.wideOf(P.view)).rect; return p[0] >= r[0] && p[0] <= r[0] + r[2] && p[1] >= r[1] && p[1] <= r[1] + r[3]; };
export const okEv = (e, P) => { const k = opt.kinds, his = e.jesus && k.has("jesus"); if (!(e.track || e.s19 || k.has(e.kind) || his)) return false; if (!(e.track || his)) return !!e.px || !!e.s19 || !!e.nosite; return opt.all || !P || (e.px ? inView(P, e.px) : !!e.on || !!e.nosite); };
S.told.ok = e => okEv(e);
const on = (P, p, m = 0) => { if (!p) return false; const s = toScreen(p[0], p[1], P.cam); return s[0] >= m && s[1] >= m && s[0] <= cam.cw - m && s[1] <= cam.ch - getPeek() - m; };
const lost = e => (e.s19 || e.nosite || S.isJ(e)) && !e.px;                                   // told at sea: the map has no place for it
export const eventItem = e => ({pid: e.pid, name: S.placeName(e.pid, e.vname || e.place, S.evAt(e)), px: e.px, score: e.score, ob: e.ob, region: e.region, ev: e.id});
const stopItems = k => { const one = k.places.length === 1; return k.places.map(p => ({...p, stop: true, px: one && p.region ? S.cen(k.pts) : p.px})); };
const holdFor = (name, more = "") => Math.max(2400, 1000 + (String(name || "").length + more.length) / 17 * 1000) + 600;
const viewOf = (P, a) => { const e = a.e; if (e && (e.kings || e.acts) && e.v) return e.v; if (a.y < S.K[0].a) return e && e.id === BABEL ? "shinar" : S.viewAt(a.yr); return e && P.stop >= 0 && S.nearer(a.y) ? "gilgal" : P.view; };
const ranges = v => S.wideOf(v) !== v && v !== "city", roams = v => ranges(v) || v === "city" || (short() && opt.all);   // ranges: the map goes to what lies out of sight as near as it is, and does not open out

// ---- the planner's own picture of the screen
let A = new Map(), DOTS = new Map(), ids = 0;                // the areas' strengths and the dots, as the clock moves them
const strength = sk => { let v = A.get(sk); if (!v) A.set(sk, v = {v: 0}); return v; };
export const dots = () => DOTS.values();
const blank = () => ({T: 0, i: 0, y: here.y, yr: ui.yearShown(), stop: -1, js: -1, way: -1, told: new Set(), m: -1, busy: false, r: here.r, view: here.view, cam: {x: cam.x, y: cam.y, w: cam.w}, base: new Map(), F: null, sig: "", marks: new Map(), areas: new Map(), dots: new Map(), calls: [], notes: [], cov: new Map(), back: [], passed: [], trail: null, moving: false, gone: false, close: null, scene: null, fight: null, held: [], over: [], home: null, readTo: 0, stand: 0, named: null, jFrom: here.jFrom, wFrom: here.wFrom, rr: null});
function look(P) {                                           // all that stands on the map at rest: for the names' placing
  const sc = P.scene, only = P.close, k = P.stop >= 0 ? S.K[P.stop] : null, up = T.standing(P), c = k && S.cen(k.pts), r = up ? T.ringPx(k, P.cam) : 0, marks = T.marksOf(P, opt), far = P.cam.w / cam.cw > 2.6;
  const q = {y: P.y, cam: {...P.cam, cw: cam.cw, ch: cam.ch}, view: P.view, areas: S.areasAt(P.y, {stop: P.stop, ruin: P.told.has(RUIN.ev)}), calls: k && !P.gone && (up || P.moving || (P.y >= k.a && P.y < S.END && !S.fresh(P.y))) ? stopItems(k).filter(p => !only || only.places.has(N.norm(p.name))) : [], block: sc && sc.block, hold: sc && sc.hold, sig: sc ? sc.sig : "", ring: up ? {at: toScreen(c[0], c[1], P.cam), r} : null, camp: up && !only ? {who: k.who, P: c, r} : null,
    wake: marks.wake, jl: marks.jl, lines: P.trail && !S.fresh(P.y) ? [P.trail.pts] : [], dots: marks.dots.concat(P.next ? [[...P.next, 14]] : []), tribes: !S.fresh(P.y) && !far && opt.tribes ? S.T.israel.allotment.filter(a => S.allotOn(a, P.y)) : [], passed: S.fresh(P.y) || only ? [] : P.passed.filter(w => on(P, w.px, 8)), panels: ui.boxes(P.y, P.held.filter(h => P.T - h.t < real(6000)).map(h => h.p)), fixed: [...(marks.fixed || []), ...pins.values()], peek: getPeek(), only};
  return {q, marks: marks.M};
}
const near = v => Math.round(v * 100) / 100;
const sigOf = q => JSON.stringify([S.nameRow(q.y), S.fresh(q.y) ? q.y >= 3990.5 ? 2 : 1 : 0, q.view, near(q.cam.x), near(q.cam.y), near(q.cam.w), q.cam.cw, q.cam.ch, [...q.areas].map(([sk, a]) => sk + a.facts.map(f => f.group).join()), q.calls.map(c => c.pid || c.name), !!q.ring, q.camp && q.camp.who, q.wake.map(w => w.pid + w.name), q.lines.map(l => [l[0], l[l.length - 1]]), q.jl.length, q.tribes.map(a => a.tribe), q.passed.map(w => w.pid), q.dots, q.panels, q.fixed.map(f => f.key), q.peek, q.only && q.only.key, q.sig, N.set.mode, N.set.large]);

function open(P) {                                           // a new step: the words already read go, and the names called out whose time is over
  const b = new Beat(); P.notes = P.notes.filter(n => n.to > P.T + 1 || (n.out = P.T, b.hide(n.a, 0, fade(380)), P.over.push(n), false)); P.calls = P.calls.filter(c => c.until > P.T + 150 || (c.out = P.T, b.hide(c.a, 0, fade(320)), P.over.push(c), false)); return b;
}
function clear(P, b, ms = 260, at = 0) { for (const n of P.notes.concat(P.calls)) { n.out = P.T + at; b.hide(n.a, at, fade(ms)); P.over.push(n); } P.notes = []; P.calls = []; }
function* put(P, b) {                                        // the step given to the clock
  const t0 = P.T, t1 = t0 + b.len; P.calls = P.calls.filter(c => { if (c.until >= t1) return true; c.out = Math.max(c.since + 300, c.until); b.hide(c.a, c.out - t0, fade(320)); P.over.push(c); return false; });
  cover(P, b); P.T = t1; const h = {i: P.i, m: P.m, y: P.y, stop: P.stop, js: P.js, way: P.way, view: P.view, moving: P.moving, busy: P.busy, r: P.r, home: P.home, F: P.F, told: new Set(P.told), fight: P.scene && P.scene.W ? {id: P.scene.bt.id, k: P.scene.k, home: P.scene.home, cam: {...P.cam}, close: P.close} : P.fight}, f = b.mark; h.p = {...P, told: h.told}; b.mark = () => { Object.assign(here, h); if (f) f(); }; yield b;
}
const covers = (c, o) => (c.pid && o.pid === c.pid && c.kind === "call" && o.kind !== "stop" && o.kind !== "jname") || (o.boxes || [o.b]).some(b => hit(b, c.item.b, 1) || c.item.segs.some(s => segBox(s, b, 1))) || (/^(people|label|tribe|passed)$/.test(o.kind) && (o.segs || []).some(s => segBox(s, c.item.b, 1) || c.item.segs.some(t => segX(s, t))));   // (and a name of the map's own whose leader runs under it or across its leader)
function cover(P, b) {                                       // the map's own names under a caption give way while it is up, and come back a moment after
  const t0 = P.T, t1 = t0 + b.len, all = P.calls.concat(P.notes, P.over);
  for (const [key, o] of P.base) { let s = P.cov.get(key), first = Infinity; for (const c of all) if (!(s && s.has(c.id)) && covers(c, o)) { s ||= new Set(); s.add(c.id); if (c.since < first) first = c.since; }
    if (!s) continue; const had = P.cov.has(key); P.cov.set(key, s); if (first < Infinity && !had) { P.back = P.back.filter(r => r.key !== key); if (o.fresh === b) o.actor.give = 0; b.to(o.actor, {give: 0}, Math.max(0, first - t0 - 40), fade(170)); }
    let end = 0; for (const c of P.over) if (s.delete(c.id)) end = Math.max(end, c.out); if (!s.size) { P.cov.delete(key); P.back.push({key, t: end + fade(650)}); } }
  P.over = []; P.back = P.back.filter(r => { if (r.t > t1) return true; const o = P.base.get(r.key); if (o && !P.cov.has(r.key)) b.to(o.actor, {give: 1}, Math.max(0, r.t - t0), fade(300)); return false; });
}
function* gate(P, more = 0) { const t = Math.max(P.readTo, P.stand) + more; if (t > P.T + 1) yield* put(P, new Beat(t - P.T)); }   // every caption up is read before the next thing is told

// ---- from what is seen to what is to be seen: a year's turn, a flight, or both at once
const same = (a, b) => Math.abs(a.w / b.w - 1) < .001 && Math.hypot(a.x - b.x, a.y - b.y) / (a.w / cam.cw) < .5;
function* turn(P, to = {}) {                                 // to: {y, view, cam, ms: [least, most, k], at, set, nameAt, drawn(b)}
  const c0 = P.cam, b = to.b || open(P), at = to.at || 0, z0 = c0.w / cam.cw; if (to.set) Object.assign(P, to.set); if (to.y != null) P.y = to.y; if (to.view) P.view = to.view; if (to.cam) { P.cam = to.cam; P.astray = false; }
  if (P.way >= 0 && Math.floor(P.y + 1e-9) > S.WY[P.way].end) P.way = -1; if (S.inActs(P.y)) P.js = -1; if (S.fresh(P.y)) { P.trail = null; P.passed = []; } if (P.trail && P.stop >= 0 && !P.moving && P.y >= S.END) P.trail = null;
  const go = !same(c0, P.cam); let ms = 0; if (go) { const f = (to.in ? straight : flight)(c0, P.cam), [lo, hi, k] = to.ms || FLY(); ms = opt.still ? real(350) : real(Math.min(hi, Math.max(lo, f.ms * k))); clear(P, b); if (opt.still || mode === "drag" || ms < 600) ahead(P.cam); else along(f); b.land = at + ms;
    if (opt.still) { const v = ui.veil(); b.to(v, {o: 1, onUpdate: v.draw}, at, real(150)); b.call(() => { setCam(P.cam); }, at + real(150)); const c1 = P.cam; b.ops[b.ops.length - 1][1] = () => { setCam(c1); C.touch(); }; b.to(v, {o: 0, onUpdate: v.draw}, at + real(150), real(200)); } else b.fly(f, P.cam, at, ms);
    if (to.in) { let n = 30; const u = t => t < .5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t); while (n > 0 && !blankSeen(f(u((n - 1) / 30)))) n--; b.to(paper, {o: 0, onUpdate: () => setCover()}, at + ms * n / 30, real(1000)); } }   // the paper over the sheet's empty corner goes once that is off the screen, else when the camera rests
  const {q, marks} = look(P), sig = sigOf(q); let len = go ? at + ms : 0; if (!go) q.up = P.calls.concat(P.notes).filter(c => (c.kind === "note" ? c.to : c.until) > P.T + 600).map(c => c.item); yield;
  const dawn = dark && !P.lit, from = dawn ? Math.max(len, at) : at; P.lit = true; if (dawn) b.call(() => { dark = false; }, from);
  for (const sk of new Set([...P.areas.keys(), ...q.areas.keys()])) { const o = q.areas.has(sk) ? q.areas.get(sk).o : 0, v = P.areas.get(sk) || 0; if (Math.abs(o - v) < .001) continue; needShape(sk); const s = strength(sk); b.to(s, {v: o, onUpdate: () => setShape(sk, s.v)}, from, dawn ? real(DAWN) : fade(450)); if (!dawn) len = Math.max(len, at + 450); if (o) P.areas.set(sk, o); else P.areas.delete(sk); }
  if (P.y < 1657) { const set = new Set([...q.areas].filter(([, a]) => a.facts.some(f => parseFloat(f.confidence) < 70)).map(([sk]) => sk)); b.call(() => ui.pulse(set), at); } else if (P.pulsed !== false) { P.pulsed = false; b.call(() => ui.pulse(null), at); }
  const io = go ? {o0: at, o1: ms * .28, i0: at + ms * .7, i1: ms * .28} : {o0: at, o1: fade(280), i0: at + fade(140), i1: fade(320)}; if (opt.still && go) Object.assign(io, {o0: at, o1: real(140), i0: at + real(160), i1: real(190)});
  for (const [key, m] of P.marks) if (!marks.has(key) || (marks.get(key).at && !to.move && Math.hypot(m.a.x - marks.get(key).at[0], m.a.y - marks.get(key).at[1]) > .1 && m.at !== marks.get(key).at)) { b.hide(m.a, io.o0, Math.min(io.o1, fade(300))); P.marks.delete(key); }
  for (const [key, m] of marks) { const old = P.marks.get(key); if (old) { if (Math.abs(old.o - m.o) > .004) b.to(old.a, {o: m.o}, at, fade(350)); old.o = m.o; old.at = m.at; continue; }
    const a = m.make(); a.key = key; a.role = "mark"; const t = (to.when && to.when(key)) ?? (go ? io.i0 : at); if (m.grow) { a.s = .3; b.to(a, {s: 1}, t, fade(476), "power2.out"); } b.show(m.layer, a, t, fade(m.grow ? 260 : 350), m.o); P.marks.set(key, {a, o: m.o, at: m.at}); }
  if (sig !== P.sig || to.again) { q.prev = P.base; q.prevW = c0.w; const R = yield* N.solve(q), neu = new Map(), z = P.cam.w / cam.cw; let n = 0;
    for (const it of R.items) { if (!it.actor) { const a = it.actor = N.makeSprite(it); a.role = "base"; a.key = it.key; it.fresh = b; overlay.ready(a); if (++n % 2 === 0) yield; } it.actor.item = it; if (!/^(stop|jname|camp|pin)$/.test(it.kind)) it.actor.z0 = z; neu.set(it.key, it); }
    for (const k of [...neu.keys()]) if (/^pin:/.test(k)) neu.delete(k);                  // (a kept name is the reader's own: placed about, never moved or taken down by the story)
    for (const [key, o] of P.base) { const w = neu.get(key); if (w && w.actor === o.actor) continue; const ride = go && o.kind === "stop" && w; if (/^(stop|jname)$/.test(o.kind)) b.call(() => { if (pins.has("pin:" + key)) ui.on.drop("pin:" + key); }, io.o0); b.hide(o.actor, ride ? at + ms * .58 : io.o0, ride ? ms * .14 : io.o1); if (!w || w.actor !== o.actor) P.cov.delete(key); }
    for (const [key, w] of neu) { const o = P.base.get(key), o1 = w.o1 ?? 1; if (o && o.actor === w.actor) { if ((o.o1 ?? 1) !== o1) b.to(w.actor, {o: o1}, at, fade(350)); continue; } const t = (to.when && to.when(key, w)) ?? (/^(stop|camp)$/.test(w.kind) && to.nameAt != null ? to.nameAt : io.i0); w.actor.give = 1; b.show(/^(stop|jname|camp)$/.test(w.kind) ? "labels" : "names", w.actor, t, io.i1, o1); }
    P.base = neu; P.F = R.F; P.sig = sig; len = Math.max(len, at + (go ? 0 : 450)); dotsTo(P, b, R.dots, go ? at + ms * .5 : at); }
  const y = Math.floor(P.y + 1e-9); if (mode === "drag") P.yr = y; else if (y !== P.yr) { for (const p of ui.dyingAt(y)) hold(P, b, p, at); const d = Math.abs(y - P.yr), y0 = P.yr, ex = P.y, jump = (mode !== "story" && !P.goes) || !!route.on; P.yr = y; if (d > 2) { const t = real(Math.min(1600, 700 + 2.5 * d)), p = {u: 0}; b.own(at, t); b.to(p, {u: 1, onUpdate: () => ui.year(Math.round(y0 + (y - y0) * p.u), y0 + (ex - y0) * p.u, ex, jump)}, at, t, "power2.inOut"); b.call(() => ui.year(y, ex), at + t); len = Math.max(len, at + t); b.call(() => ui.turned(y), at + t); } else b.call(() => { ui.year(y, ex); ui.turned(y); }, at); } else { const ex = P.y; b.call(() => ui.year(y, ex), at); }
  const lists = {y: P.y, stop: P.moving ? -1 : P.stop, told: P.told, js: P.js, way: P.way, view: P.view, cam: {...P.cam}}; lists.told = new Set(P.told); b.call(() => ui.lists(lists), go ? at + ms : at);
  b.until(len); return b;
}
function dotsTo(P, b, D, at) {                               // the map's own dots: only those that differ fade
  const want = new Map(D.map(d => [d.s.n + d.s.win, d])); for (const [k, d] of P.dots) if (!want.has(k)) { b.to(d, {o: 0}, at, fade(300)); b.call(() => { if (DOTS.get(k) === d) DOTS.delete(k); }, at + fade(300)); P.dots.delete(k); }
  for (const [k, d] of want) { const old = P.dots.get(k); if (old) { old.twin = d.twin; if (Math.abs(old.to - d.o) > .01) { b.to(old, {o: d.o}, at, fade(300)); old.to = d.o; } continue; } const r = {s: d.s, twin: d.twin, o: 0, to: d.o}; P.dots.set(k, r); b.call(() => DOTS.set(k, r), at); b.to(r, {o: d.o}, at, fade(300)); }
}

// ---- captions
function room(P) { const F = P.F.copy(); if (P.scene && P.scene.now) P.scene.strip(F); for (const c of P.calls) { F.add(c.item.b, c.item.segs, {hard: true}); if (c.item.dot) F.dot(c.item.dot, N.DOT); } for (const n of P.notes) F.add(n.item.b, n.item.segs, {hard: true}); for (const p of pins.values()) F.add(N.shift(p.rb, toScreen(p.P[0], p.P[1], P.cam)), [], {hard: true}); return F; }
const ringOf = P => { if (!T.standing(P)) return {ring: 0, at: [0, 0]}; const k = S.K[P.stop], c = S.cen(k.pts); return {ring: T.ringPx(k, P.cam), at: toScreen(c[0], c[1], P.cam)}; };
export function callUp(P, b, at, items, hold, o = {}) {      // the places' names called out; gives back the first, as it stands
  let first = null; if (N.set.mode === "off") return null;
  for (const it of items) { const key = "p:" + (it.pid || it.name), st = P.base.get(key), old = P.calls.find(c => c.key === key); if (st && (st.kind === "stop" || st.kind === "jname")) { first ||= st; continue; } const own = P.base.get("q:" + it.pid); if (own) { first ||= own; continue; } if (old) { old.until = Math.max(old.until, P.T + at + hold); first ||= old.item; continue; }
    const F = room(P), r = N.callOut(F, it, P.y, {...ringOf(P), hard: F.hard(), fits: o.fits, must: o.must}); if (!r) continue; const a = N.makeSprite(r); a.role = "call"; a.key = key; a.title = r.name; r.actor = a; b.show("labels", a, at, fade(NOTES)); P.calls.push({id: ++ids, kind: "call", key, item: r, a, pid: it.pid, since: P.T + at, until: P.T + at + hold}); first ||= r; }
  return first;
}
const undo = (b, a) => { b.ops = b.ops.filter(o => o[1] !== a && !(typeof o[1] === "function" && o[1].actor === a)); overlay.remove(a); };   // a caption planned in this step taken out of it again
function* pairUp(P, b, items, n, px, hold, o) {               // a place's name and its verse together: the name first and the verse clear of it, else the verse first
  const n0 = P.calls.length, f0 = P.readTo; let r = callUp(P, b, FIRST, items, hold, o); yield; let t = yield* noteUp(P, b, FIRST + 60, n, px, o.note(r)); yield; const mine = P.calls.slice(n0), me = t && P.notes[P.notes.length - 1], on = c => hit(c.item.b, me.item.b, 1) || me.item.segs.some(s => segBox(s, c.item.b, 0));
  if (!t || !mine.some(on)) return [r, t]; const back = () => { undo(b, P.notes.pop().a); P.readTo = f0; }; back(); for (const c of mine) undo(b, c.a); P.calls.length = n0;
  t = yield* noteUp(P, b, FIRST + 60, n, px, o.note(null)); yield; const m2 = P.notes[P.notes.length - 1]; r = callUp(P, b, FIRST, items, hold, {...o, must: false}); if (P.calls.length === n0 + mine.length || !t) return [r, t];
  if (P.notes[P.notes.length - 1] === m2) back(); for (const c of P.calls.splice(n0)) undo(b, c.a); r = callUp(P, b, FIRST, items, hold, o); t = yield* noteUp(P, b, FIRST + 60, n, px, o.note(r)); return [r, t];
}
export function* noteUp(P, b, at, n, px, o = {}) {            // a verse by its place, or at sea; with the names off only the words nothing else tells (o.always)
  if (px && !o.always && N.set.mode === "off") return 0; const F = room(P), small = F.H < 600 || F.W < 840, D0 = O.noteBlock(n), Ds = small ? [D0, ...[.85, .7, .55].map(k => O.noteBlock(n, D0.w * k))].filter(D => D.w < F.W - 16) : !px && D0.w > 420 ? [D0, ...[.72, .58, .46].map(k => O.noteBlock(n, Math.max(300, D0.w * k)))] : [D0]; let best = null;
  for (const D of Ds.length ? Ds : [O.noteBlock(n, F.W - 40)]) { const r = px ? O.placeNote(F, px, D, o) : O.placeSea(F, D); yield; if (r && (!best || r.cost < best.cost - 60)) best = r; if (best && best.cost < 200) break; }
  if (small && (!best || P.calls.some(c => hit(c.item.b, best.b, 1) || best.segs.some(s => segBox(s, c.item.b, 0))) || F.panels.some(p => hit(p, best.b, 0)))) { const two = O.halves(n); if (two) { const t1 = yield* noteUp(P, b, at, two[0], px, o); if (t1) { const m = P.notes.pop(); m.out = P.T + t1; b.hide(m.a, t1, fade(260)); P.over.push(m); } return yield* noteUp(P, b, (t1 || at) + (t1 ? fade(260) : 0), two[1], px, {...o, least: 0}); } }
  if (!best) return 0; const a = N.makeSprite(best); a.role = "note"; best.actor = a; b.show("notes", a, at, fade(NOTES)); const to = P.T + at + NOTES + O.readTime(best.D, o.least ?? (short() ? 1400 : 2000)); P.notes.push({id: ++ids, kind: "note", item: best, a, since: P.T + at, to}); P.readTo = Math.max(P.readTo, to); return to - P.T;
}
export function blink(b, at, px, c = cam) {                  // the white light where it happens
  if (!px) return; const z = c.w / cam.cw / refs().z, far = 1 + 1.2 * Math.max(0, Math.min(1, (z - 1.5) / 2.5)); return blinkOn(b, at, px, far);
}
function blinkOn(b, at, px, k) {
  const g = {o: 0}, a = {kind: "circle", x: px[0], y: px[1], r: 2.4 * k, fill: rgba("#ffffff"), glow: 4 * k, group: g}, r = {kind: "circle", x: px[0], y: px[1], r: 2.4 * k, stroke: rgba("#ffffff"), sw: 1.1 * k, o: .95}; a.role = r.role = "blink";
  const run = (o, v, t, ms, e) => b ? b.to(o, v, at + t, ms, e) : C.free(o, v, ms, e, t), put = () => { overlay.add("blinks", a); overlay.add("blinks", r); }, off = () => { overlay.remove(a); overlay.remove(r); };
  if (b) { b.call(put, at); b.call(off, at + 1650); } else { put(); C.later(off, 1650); }
  let t = 0; for (const [o, u] of [[1, 160], [.08, 192], [1, 288], [.08, 192], [1, 288], [0, 480]]) { if (b) run(g, {o}, t, u, "sine.inOut"); t += u; } if (!b) { const L = window.gsap.timeline({onUpdate: C.touch}); for (const [o, u] of [[1, .16], [.08, .19], [1, .29], [.08, .19], [1, .29], [0, .48]]) L.to(g, {o, duration: u, ease: "sine.inOut"}); }
  run(r, {r: 12 * k, o: 0}, 0, 1600, "power1.out");
}
export const flash = px => { if (px && on({cam}, px)) blinkOn(null, 0, px, 1 + 1.2 * Math.max(0, Math.min(1, (cam.w / cam.cw / refs().z - 1.5) / 2.5))); };
const hold = (P, b, p, at) => { P.held.push({p, t: P.T + at}); b.call(() => ui.ageTold(p, real(6000)), at); };   // one who dies keeps his line in the ages a while, with the year of his death
const row = (P, b, at, e) => { P.told.add(e.id); b.call(() => ui.row(e), at); const d = ui.dying(e); if (d) hold(P, b, d, at); const p = [e.px, ...(e.more || []).map(m => m.px)]; for (const q of p) if (q && on(P, q)) blink(b, at, q, P.cam); };
const readable = t => S.readFor(t);

// ---- the acts
function skip(P, a) {                                        // not told: done before the story was taken up here, a kind not asked for, or not on the map in view
  if (a.main) return a.m <= P.m; if (a.t !== "event") return a.t === "pre" ? !BATTLES || P.told.has("pre") : a.t === "end" ? P.gone || S.fresh(P.y) : P.told.has("gap");
  const e = a.e; if (P.told.has(e.id) || !okEv(e, P)) return true; if (lost(e) || e.track || e.jesus || ((e.kings || e.acts) && e.v)) return false;
  const v = viewOf(P, a); if (roams(v)) return false; return v === P.view ? !on(P, e.px) : !on({cam: fit(S.viewRect(v))}, e.px);
}
function nextAct(P, i) { for (let n = i + 1; n < ACTS.length; n++) if (!skip(P, ACTS[n])) return ACTS[n]; return null; }
export function* story(P, end = Infinity, only = null) {     // the acts from where it stands; only: which of them (Next and Back)
  P.last = end; P.only = only; while (P.i < ACTS.length && P.i < end) { const a = ACTS[P.i]; if (!skip(P, a) && (!only || only(a))) { try { yield* act(P, a); } catch (e) { console.error("act " + (a.e ? a.e.id : a.t + (a.j ?? "")), e); } } P.i++; yield; }
  if (end === Infinity) { P.i = ACTS.length; yield* gate(P); yield* put(P, new Beat(real(1800))); }
}
const battleOf = (P, e) => {                                 // the battle whose own step tells this event, seen from where the map rests
  const bt = short() && BATTLES && BATTLES.starts(e, P); if (!bt || !bt.steps.some(s => (s.ev || []).includes(e.id))) return null; const c = P.cam; if (P.home) P.cam = P.home; const ok = BATTLES.sure(bt, P); P.cam = c; return ok ? bt : null; };
function farNext(P, view, home) {                            // the view the next event asks for when it lies out of sight: a battle's map goes there at once, not back first
  if (!roams(view) || P.last == null) return null; const a = nextAct(P, P.i); if (!a || a.t !== "event" || ACTS.indexOf(a) >= P.last || (P.only && !P.only(a))) return null;
  const e = a.e, v = P.view; P.view = view; const here1 = viewOf(P, a) === view; P.view = v; return here1 && e.px && e.k == null && !lost(e) && !on({cam: home}, e.px) && !battleOf(P, e) ? outTo(view, home, e.px) : null; }
function outTo(v, home, px) {                                // the map brought to a place out of sight: opened out to hold it, or moved over at the same scale
  if (!ranges(v)) return wayWide({cam: home}, [px]); const z = home.w / cam.cw, h = z * (cam.ch - getPeek()), y0 = home.y - getPeek() / 2 * z, to = (c, p, half) => c + Math.sign(p - c) * Math.max(0, Math.abs(p - c) - half);
  return fit([to(home.x, px[0], home.w * .25) - home.w / 2, to(y0, px[1], h * .25) - h / 2, home.w, h]);
}
function* homeward(P) { const h = P.home; P.home = null; if (h && !same(P.cam, h)) { yield* gate(P); yield* put(P, yield* turn(P, {y: P.y, cam: h, ms: NEAR()})); } }   // back from an event that lay out of sight
function* act(P, a) {
  if (P.home && a.t !== "event" && a.t !== "stop") { const to = a.t === "jmove" ? S.JS[a.j].view : a.t === "way" ? S.WY[a.j].view : null; if (to && to !== P.view) P.home = null; else yield* homeward(P); }   // (a way told in a view of its own: there at once)
  if (a.t === "gap") { P.told.add("gap"); return yield* gap(P); } if (a.t === "pre") { P.told.add("pre"); if (a.yr !== P.yr) { yield* gate(P); yield* put(P, yield* turn(P, {y: a.yr})); } return yield* BATTLES.pre(P, a, kit); } const v = viewOf(P, a), y = a.yr === Math.floor(P.y + 1e-9) ? Math.max(P.y, a.y) : a.y;
  if (a.t === "end") { yield* gate(P); return yield* theEnd(P, a); }
  const e = a.t === "event" ? a.e : null, other = v !== P.view, bt = e && !other ? battleOf(P, e) : null, home = other ? fit(S.viewRect(v)) : P.home || P.cam, away = !!e && !bt && roams(v) && !!e.px && e.k == null && !lost(e) && !on({cam: home}, e.px);   // (the quicker telling shows every event: the map opens out to one that lies out of sight, and comes back after it)
  let to = other ? home : null; if (away) to = !other && on(P, e.px, 60) ? null : outTo(v, home, e.px); else if (e && !bt && P.home && !same(P.cam, P.home)) to = P.home; if (!bt && (e || other)) P.home = away ? home : null;   // (a battle flies in from where the map is, and comes back to where it rests)
  if (a.yr !== P.yr || other || to) { yield* gate(P); const jump = a.t !== "event" && a.t !== "stop"; if (!(jump && a.yr === P.yr)) { const b = yield* turn(P, {y: jump ? a.yr : y, view: v, cam: to, ms: FLY()}); yield* put(P, b); } }
  P.y = Math.max(P.y, y); if (!a.main) return yield* event(P, a);
  P.m = a.m; P.busy = true; if (a.t === "stop") yield* toStop(P, a.j); else if (a.t === "jmove") yield* jesus(P, a.j); else yield* way(P, a.j); P.busy = false;
}
const pace = (P, e, text) => { const n = nextAct(P, P.i); if (!n) return 500; const x = n.e; return x && (x.pid && x.pid === e.pid || x.px && e.px && Math.hypot(x.px[0] - e.px[0], x.px[1] - e.px[1]) < 1) ? readable(text) : 500; };
function* event(P, a, w = {}) {                              // one event. w: {px, item}: at a place passed on the way; {at}: at the stop they leave
  const e = a.e; yield* gate(P); const b = open(P); if (lost(e)) { jesusDisc(P, b, e); row(P, b, 0, e); const ref = e.ref ? ` (${e.ref})` : "", n = short() ? S.noteOf(e) || {head: S.telling.bare ? e.t + ref : e.t} : {head: e.t + ref, ...(e.note || {})}; const t = yield* noteUp(P, b, 300, n, null, {least: 0}); b.call(() => ui.say(e), 0); b.until(Math.max(t, 900) + 100); return yield* put(P, b); }
  if (S.personOf(e) && e.k == null && !(short() && S.noteOf(e))) return yield* people(P, a, b, w); jesusDisc(P, b, e); row(P, b, 0, e); b.call(() => ui.say(e), 0);
  const bt = BATTLES && BATTLES.starts(e, P), first = !(fast() && P.named === P.yr), seen = N.set.mode !== "off" || F0(P), own = e.k != null, inIt = !!bt && !!battleOf(P, e), n = short() ? inIt ? null : S.noteOf(e) : e.note || (w.legs && !w.legs.has(e.id) && S.T.events.moves[e.id]) || null;   // (a battle's own step tells it)
  if (inIt) b.until(250); else if (own) { if (n && !fast() && seen) { const c = w.at || stopPoint(P, S.K[e.k]), s = toScreen(c[0], c[1], P.cam), q = e.px && on(P, e.px) ? toScreen(e.px[0], e.px[1], P.cam) : null, off = q && Math.hypot(q[0] - s[0], q[1] - s[1]) > 24; if (off) callUp(P, b, FIRST, [eventItem(e)], holdFor(e.vname || e.place) + readable(O.noteBlock(n).words)); yield; const t = yield* noteUp(P, b, FIRST + 60, n, off ? e.px : c, {from: off ? 3.5 : ringOf(P).ring + 2}); b.until(Math.max(t + 60, FIRST + 1100)); } else b.until(short() ? 250 : 1000); }
  else { const items = [w.item ? {...w.item, ev: e.id} : eventItem(e), ...(w.item ? [] : e.more.map(m => ({...m, name: m.name})))].filter(x => x.px && on(P, x.px));
    if (items.length && first && seen) { P.named = P.yr; yield; const name = items[0].name, nt = r => ({from: r && r.kind === "stop" ? ringOf(P).ring + 2 : 3.5}); let r, t = 0; if (n) { [r, t] = yield* pairUp(P, b, items, n, w.px || e.px, holdFor(name), {note: nt}); for (const c of P.calls) if (c.item === r) c.until = Math.max(c.until, P.T + t + 200); } else { r = callUp(P, b, FIRST, items, holdFor(name)); if (cam.cw < 600 && !short()) t = yield* noteUp(P, b, FIRST + 60, {head: `${e.t} (${e.ref})`}, w.px || e.px, {least: 0}); } b.until(Math.max(short() ? FIRST + 450 : FIRST + 600 + pace(P, e, name), t + 60)); }
    else if (short() && n && first && seen) { yield; b.until(Math.max(FIRST + 450, (yield* noteUp(P, b, FIRST + 60, n, null, {})) + 60)); } else b.until(short() ? 250 : 1000); }
  yield* put(P, b); if (bt) { yield* gate(P); yield* BATTLES.run(P, bt, kit); }
}
const F0 = () => true;
const stopPoint = (P, k) => k.places.length === 1 && !k.places[0].region && k.places[0].px ? S.dotOf(k.places[0].pid) || k.places[0].px : S.cen(k.pts);
function jesusDisc(P, b, e) {                                // the disc where He is; faded where the map cannot show the place
  if (P.js < 0 || !S.isJ(e)) return; const m = P.marks.get("jd"), s = S.JS[P.js]; if (!m) return; const t = e.temple && P.view === "city" ? e.px : null, to = t || s.px; if ((m.to || s.px) !== to) { m.to = to; if (m.o) b.to(m.a, {x: to[0], y: to[1]}, 0, fade(500), "power1.inOut"); else b.call(() => { m.a.x = to[0]; m.a.y = to[1]; }, 0); }   // (in the temple, seen near: there)
  const o = t || e.id === s.ev || (e.px && Math.hypot(e.px[0] - s.px[0], e.px[1] - s.px[1]) < .5) ? 1 : 0; if (m.o !== o) { b.to(m.a, {o}, 0, 300); m.o = o; }
}
function* people(P, a, b, w) {                               // births and deaths at one place and year: one card, each line in its turn
  const e = a.e, run = [e], idx = [P.i]; for (let n = P.i + 1; n < ACTS.length && !w.only; n++) { const x = ACTS[n]; if (skip(P, x) && x.t === "event") continue; if (x.t !== "event" || x.yr !== a.yr || x.e.k != null || !S.personOf(x.e) || x.e.pid !== e.pid || !on(P, x.e.px) || (short() && S.noteOf(x.e))) break; run.push(x.e); idx.push(n); }
  for (const x of w.run || []) if (x !== e) run.push(x); const ps = run.map(S.personOf), item = w.item ? {...w.item} : eventItem(e), place = S.titled(item.name), D = O.cardBlock(ps), off = N.set.mode === "off";
  row(P, b, 0, e); b.call(() => ui.say(e, ps, place), 0); let t = FIRST, card = null;
  if (!off) { P.named = P.yr; const r = callUp(P, b, FIRST, [item], 60000, {fits: r => !!O.cardOn(room(P), r, D)}), F = room(P); card = r && O.cardOn(F, r, D);
    if (r && !card) { const i = P.calls.findIndex(c => c.item === r); if (i >= 0) { b.ops = b.ops.filter(o => o[1] !== r.actor && !(typeof o[1] === "function" && o[1].actor === r.actor)); overlay.remove(r.actor); P.dropped = r.actor; P.calls.splice(i, 1); } }
    if (!card) card = O.placeNote(room(P), w.px || e.px, O.cardBlock(ps, place), {}); if (card) { const pages = card.pages.map(p => { const s = N.makeSprite(p); s.role = "note"; overlay.ready(s); return s; }), id = ++ids, me = {id, kind: "note", item: card, a: pages[0], since: P.T + t, to: Infinity}; P.notes.push(me);
      run.forEach((x, k) => { if (k) { row(P, b, t - 250 > 0 ? t - 200 : 0, x); b.show("notes", pages[k], t, fade(200)); b.call(() => overlay.remove(pages[k - 1]), t + fade(220)); } else b.show("notes", pages[0], t, fade(NOTES)); t += readable(ps[k].line) + (k ? 0 : NOTES); }); me.a = pages[pages.length - 1]; const last = run[run.length - 1]; if (!short()) t += Math.max(0, FIRST + pace({...P, i: idx[idx.length - 1]}, last, ps[ps.length - 1].line) - 500); me.to = P.T + t; for (const c of P.calls) if (c.until > P.T + 50000) c.until = P.T + t; P.readTo = Math.max(P.readTo, me.to); } }
  if (!card) { run.forEach((x, k) => { if (k) row(P, b, t, x); t += 500; }); for (const c of P.calls) if (c.until > P.T + 50000) c.until = P.T + t; } P.i = Math.max(P.i, idx[idx.length - 1]); b.until(t); yield* put(P, b);
  const x = !short() && run.find(x => x.note); if (x && !off) { const b2 = open(P), at = w.px || x.px, r = callUp(P, b2, 250, [item], 1000), t2 = yield* noteUp(P, b2, 300, x.note, at, {from: r && r.kind === "stop" ? ringOf(P).ring + 2 : 3.5}); for (const c of P.calls) if (r && c.item === r) c.until = P.T + t2; b2.until(t2); yield* put(P, b2); }
}

// ---- Israel's journeys
const ownFirst = (P, j) => { const way = [], own = []; for (let n = P.i + 1; n < ACTS.length && ACTS[n].yr <= Math.floor(S.K[j].b + 1); n++) { const e = ACTS[n].e; if (!e || P.told.has(e.id) || !okEv(e, P)) continue; if (e.k === j) { if (!BATTLES || !BATTLES.starts(e, P)) own.push(e); } else if (e.vk === j || (e.st != null && S.K[j].stations)) way.push(e); } const first = way.length ? way[0].so : Infinity; return {own: short() ? [] : own.filter(e => e.so < first), way}; };   // (in the quicker telling each has its own sentence, told when they are there)
function* toStop(P, j) { const k = S.K[j]; if (P.stop === j - 1 && P.stop >= 0 && !P.gone) return yield* travel(P, j, false); if (P.home) yield* homeward(P); yield* gate(P); yield* arrive(P, j, FLY()); }
function* arrive(P, j, ms) {                                 // the map brought to a stop with no journey into it
  const k = S.K[j], seen = k.view === P.view && k.pts.every(p => on(P, p, 40)); P.passed = []; P.trail = null; const b = yield* turn(P, {y: Math.max(P.y, k.a), view: k.view, cam: seen ? null : fit(S.stopRect(k)), ms, set: {stop: j, moving: false, gone: false}}); b.call(legDone(P.m), b.land || 0); own(P, b, j, b.len); stand(P, b, k, b.len); yield* put(P, b);
}
function own(P, b, j, at) { let n = 0; for (const e of ownFirst(P, j).own) { row(P, b, at + n * 700, e); if (!n) b.call(() => ui.say(e), at); n++; } return n; }
const stand = (P, b, k, at) => { const L = k.places.reduce((s, p) => s + String(p.name).replace(/[^A-Za-z]/g, "").length, 0), it = P.base.get("p:" + (k.places[0] && k.places[0].pid)); P.stand = P.T + at + 300 + (short() ? 500 : Math.max(1000, Math.min(2000, 1600 + 60 * L) * .6)); P.named = null; const w = k; b.call(() => ui.sayStop(w), at); };
const rectOf = pts => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); } return [x0, y0, x1 - x0, y1 - y0]; };
const wayWide = (P, pts) => { const h = P.cam.w * cam.ch / cam.cw, R = rectOf([...pts, [P.cam.x - P.cam.w * .25, P.cam.y - h * .25], [P.cam.x + P.cam.w * .25, P.cam.y + h * .25]]); return fit([R[0] - R[2] * .12, R[1] - R[3] * .12, R[2] * 1.24, R[3] * 1.24]); };   // the whole of a journey in sight
function landAt(P, k, out) {                                 // where the map comes to rest at a stop: its own view where that is nearer, else the stop in the middle, else as it is
  const near = fit(S.stopRect(k)), w = P.cam.w, h = w * cam.ch / cam.cw, c = S.cen(k.pts); if (near.w < w * .98 || (ranges(P.view) && !ranges(k.view))) return near; if (out) return fit([c[0] - w / 2, c[1] - h / 2, w, h]);
  return k.pts.every(p => { const s = toScreen(p[0], p[1], P.cam); return s[0] >= cam.cw * .14 && s[0] <= cam.cw * .86 && s[1] >= cam.ch * .14 && s[1] <= cam.ch * .86; }) ? null : fit(S.stopRect(k, [P.cam.x - w / 2, P.cam.y - h / 2, w, h]));
}
export function* travel(P, j, back) {                        // the line from the stop where they are to the next, by the places Scripture names
  const a = S.K[P.stop], k = S.K[j], r = back ? T.routeOf(k, a).reverse() : T.routeOf(a, k), pts = [...r, ...a.pts, ...k.pts], seen = pts.every(p => on(P, p, 30)), ur = a.id === "K00" && !back; P.home = null; yield* gate(P); let out = false;
  if (short() && !back) for (const id of S.T.summary.before) { const e = S.EVBY.get(id); if (e && e.k === j && !P.told.has(id) && okEv(e, P)) yield* event(P, {e, yr: P.yr, y: P.y}, {at: S.cen(a.pts), only: true}); } yield* gate(P);   // what sets them going, told where they still are
  const {own: mine, way: evs} = back ? {own: ownFirst(P, j).own, way: []} : ownFirst(P, j), tell = b => { mine.splice(0).forEach((e, n) => row(P, b, n * 700, e)); };   // the stop's own events as the journey starts
  if (!seen && !ur) { out = true; const b = yield* turn(P, {y: back ? k.a : Math.max(P.y, k.a), cam: wayWide(P, pts), ms: FLY(), set: {next: S.cen(k.pts)}}); tell(b); blink(b, b.len, S.cen(k.pts), P.cam); b.until(b.len + (short() ? 400 : 900)); yield* put(P, b); }
  const z = P.cam.w / cam.cw, id = (P.trail ? P.trail.id : 0) + 1, len = pathLength(r), all = k.stations && !back ? k.dur - 952 : Math.min(4000, Math.max(1500, len / z * 9));
  if (back) { P.y = k.a; } const old = P.trail; P.trail = {id, pts: r, c: T.lineOf(k), ends: [a, k]}; P.next = S.cen(k.pts); if (!P.passed.some(w => w.pid === a.places[0].pid)) P.passed = P.passed.concat(a.places.filter(p => !p.region && p.px).map(p => ({pid: p.pid, name: S.titled(p.name), px: S.dotOf(p.pid) || p.px}))).slice(-6); P.passed = P.passed.filter(w => !k.places.some(p => p.pid === w.pid));
  const b = yield* turn(P, {y: P.y, view: ur ? "haran" : null, cam: ur ? fit(S.VIEW("haran").rect) : null, ms: FLY(), set: {moving: true}}), t0 = fade(200); b.len = 0; b.call(legDone(P.m), 0);
  yield; tell(b); if (!back) { const n = S.moveOf(k.id); if (n) yield* noteUp(P, b, t0, n, S.cen(a.pts), {fix: k.id === "K02" ? {sx: -1, sy: -1, L: 70, a: 60} : k.id === "K01" ? {sx: -1, sy: 1, L: 70, a: 40} : null, path: r, keep: [...(k.via || []), ...(k.stations || []).map(s => s.at), S.cen(k.pts)], from: 4}); }
  const line = P.marks.get("trail" + id).a, U = [0]; { let s = 0; for (let i = 1; i < r.length; i++) U.push(s += Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1])); }
  const uAt = p => { let best = [1e9, 0]; for (let i = 1; i < r.length; i++) { const dx = r[i][0] - r[i - 1][0], dy = r[i][1] - r[i - 1][1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p[0] - r[i - 1][0]) * dx + (p[1] - r[i - 1][1]) * dy) / l)) : 0, d = Math.hypot(r[i - 1][0] + dx * t - p[0], r[i - 1][1] + dy * t - p[1]); if (d < best[0] - 1e-6) best = [d, (U[i - 1] + Math.sqrt(l) * t) / len]; } return best[1]; };
  const halts = back ? [] : k.stations ? k.stations.map((s, i) => ({q: s.at, u: uAt(s.at), it: {name: s.name, pid: s.pid, px: s.px, score: s.score, ob: s.ob, kind: s.kind, note: s.note, region: s.kind === "region"}, evs: evs.filter(e => e.st === i)})) : (k.via || []).map((q, i) => { const f = (k.via_info || [])[i]; return {q, u: uAt(q), it: f && f.name ? {name: f.name, pid: f.pid, px: q, score: f.score, ob: f.ob} : null, evs: evs.filter(e => e.vi === i)}; }).filter(h => h.it || h.evs.length); halts.sort((a, b) => a.u - b.u);
  let u = 0, bt = b, at = ur ? 0 : t0; const quick = opt.speed === 4; for (const h of [...halts, {u: 1}]) { const du = h.u - u; if (du > 1e-4) { const ms = ur ? Math.max(all, 3000) : real(Math.max(k.stations ? 300 : 420, all * du)); bt.own(at, ms).to(line, {u: h.u}, at, ms, k.stations ? "sine.inOut" : "power1.inOut"); bt.until(at + ms); u = h.u; } if (h.u === 1 && !h.q) break;
    if (quick && !h.evs.length) { continue; } if (h.it && !h.evs.length) { yield; callUp(P, bt, bt.len, [{...h.it, via: true}], short() ? 1800 : 2500 + 500); bt.until(bt.len + (short() ? 250 : 500)); at = bt.len; continue; }
    yield; yield* put(P, bt); if (h.it) { bt = open(P); callUp(P, bt, 0, [{...h.it, ...(k.stations ? {via: true} : {})}], 60000, {must: true}); bt.until(250); yield* put(P, bt); }
    const rest = h.evs.slice(); while (rest.length) { const e = rest.shift(); if (P.told.has(e.id)) continue; const folk = S.personOf(e) && !short() ? [e, ...rest.filter(x => S.personOf(x))] : null; for (const x of folk || []) { const n = rest.indexOf(x); if (n >= 0) rest.splice(n, 1); } yield* event(P, {e, yr: P.yr, y: P.y}, {px: e.px && on(P, e.px) ? e.px : h.q, item: h.it && !k.stations ? h.it : h.it || null, run: folk, only: true}); }
    yield* gate(P); for (const c of P.calls) if (c.until > P.T + 40000) c.until = P.T + 1200; bt = open(P); at = 0; }
  yield* put(P, bt); P.next = null;                          // they are there: the circle, its name, the lands that waited for them
  if (!P.trailKept) { const to = landAt(P, k, out);   // (at Haran too: near, once the way from Ur has been seen whole)
    const c = yield* turn(P, {y: P.y, set: {stop: j, moving: false}, nameAt: 0}); if (ur) blink(c, 0, S.cen(k.pts), P.cam); c.until(short() ? 300 : 560); stand(P, c, k, 0); if (back) { const t = P.trail && P.marks.get("trail" + P.trail.id); if (t) { c.hide(t.a, 300, 400); P.marks.delete("trail" + P.trail.id); } P.trail = null; P.passed = P.passed.filter(w => !a.places.some(p => p.pid === w.pid)); } yield* put(P, c);
    if (to) { yield* gate(P); const d = yield* turn(P, {view: k.view, cam: to, ms: fit(S.stopRect(k)).w < P.cam.w * .98 ? FLY() : NEAR()}); d.until(d.len + (short() ? 100 : 350)); yield* put(P, d); } else P.view = k.view; }
}
function* theEnd(P, a) {                                     // each to his own inheritance
  if (P.stop < 0) { P.y = a.y; P.gone = true; return; } const k = S.K[P.stop], c = S.cen(k.pts), b = open(P), disc = P.marks.get("isr" + P.stop), ring = P.marks.get("ring" + P.stop); for (const m of [disc, ring]) if (m) b.to(m.a, {s: .1}, 0, 840, "power1.inOut"); const n = S.moveOf("END"), t = n ? yield* noteUp(P, b, 100, n, c, {}) : 0; b.until(Math.max(900, t)); yield* put(P, b);
  yield* gate(P); const d = yield* turn(P, {y: a.y, view: "canaan", cam: P.view === "canaan" ? null : fit(S.viewRect("canaan")), set: {gone: true, passed: [], trail: null}}); yield* put(P, d);
}

// ---- the moves of Jesus, and the journeys of the kings' years and of the Apostles
const held = (P, s) => inView(P, s.px) && on(P, s.px, 12);
const legMs = pts => { let s = 0; for (const l of pts) s = Math.max(s, l); return real(Math.min(1700, Math.max(700, s / 300 * 1000))); }, after = () => short() ? 150 : 600;
const legDone = m => () => { here.leg = m; };
function* jesus(P, j) {
  const q = S.JS[j], p = S.JS[j - 1]; yield* gate(P); if (j === 0 || P.js !== j - 1) { const b = yield* turn(P, {y: q.a, view: q.view, cam: q.view !== P.view ? fit(S.viewRect(q.view)) : null, ms: [700, 1500, 1], set: {js: j}}); b.until(b.len + after()); b.call(legDone(P.m), b.land || 0); return yield* put(P, b); }
  if (P.astray || q.view !== P.view || !held(P, p) || !held(P, q)) { const b = yield* turn(P, {view: q.view, cam: fit(S.viewRect(q.view)), ms: FLY()}); yield* put(P, b); }
  { const d = P.marks.get("jd"); if (d && d.to && d.to !== p.px) { const b = open(P), t = d.o ? fade(400) : 1; b.to(d.a, {x: p.px[0], y: p.px[1]}, 0, t, "power1.inOut"); b.until(t); yield* put(P, b); } if (d) d.to = q.px; }   // (from the temple, back to the stop its line starts from)
  const z = P.cam.w / cam.cw, T1 = legMs([Math.hypot(q.px[0] - p.px[0], q.px[1] - p.px[1]) / z]), disc = P.marks.get("jd"), b = yield* turn(P, {y: q.a, set: {js: j}, move: true, when: (key, w) => key === "p:" + q.pid || key === "js" + q.pid ? T1 + 100 : null});
  const line = P.marks.get("jl" + j); b.own(0, T1); if (line) { line.a.u = 0; b.to(line.a, {u: 1}, 0, T1, "none"); } if (disc) { b.to(disc.a, {o: 1}, 0, 150); disc.o = 1; b.to(disc.a, {x: q.px[0], y: q.px[1]}, 0, T1, "none"); disc.at = q.px; } b.call(legDone(P.m), T1);
  const n = short() ? null : S.T.events.moves[q.ev]; let t = 0; if (n) t = yield* noteUp(P, b, 60, n, p.px, {path: [p.px, q.px], keep: [q.px], from: 4}); b.len = T1 + after(); yield* put(P, b);
  const v = S.jesusRest(j); if (v !== P.view) { yield* gate(P); const d = yield* turn(P, {view: v, cam: fit(S.viewRect(v)), ms: FLY()}); yield* put(P, d); }
}
function* way(P, n) {
  const L = S.WY[n], words = S.wayOf(n), ps = T.pairs(L), z = () => P.cam.w / cam.cw; yield* gate(P); if (P.astray || L.view !== P.view || !L.p.concat(L.q).every(s => held(P, s))) { const b = yield* turn(P, {view: L.view, cam: fit(S.viewRect(L.view)), ms: FLY()}); yield* put(P, b); }
  const T1 = ps.length ? legMs(ps.map(([p, q]) => pathLength(T.wayPts(L, p, q)) / z())) : 0, ends = new Set(L.q.map(s => s.pid)), b = yield* turn(P, {y: Math.max(P.y, L.a), set: {way: n, js: -1}, when: key => /^wd/.test(key) ? 0 : ends.has(key.slice(2)) && /^(p:|ws)/.test(key) ? T1 + 100 : null});
  b.call(legDone(P.m), T1); b.own(0, T1); ps.forEach(([p, q], k) => { const pts = T.wayPts(L, p, q); for (const x of ["we", "wl"]) { const m = P.marks.get(`${x}${n}.${k}`); if (m) { m.a.u = 0; b.to(m.a, {u: 1}, 0, T1, "none"); } } const d = P.marks.get("wd" + k); if (d) { const g = {u: 0}; d.a.x = p.px[0]; d.a.y = p.px[1]; b.to(g, {u: 1, onUpdate: () => { const c = pathAt(pts, g.u); d.a.x = c[0]; d.a.y = c[1]; }}, 0, T1, "none"); } });
  if (words && ps.length) { const at = L.p.length > 1 ? L.q[0] : L.p[0], to = L.p.length > 1 ? L.p[0] : L.q[0]; yield* noteUp(P, b, 60, words, at.px, {path: [at.px, ...(L.via || []), to.px], keep: L.p.concat(L.q).filter(s => s !== at).map(s => s.px).concat(L.via || []), from: 4}); }
  b.len = T1 + after(); yield* put(P, b);
}
function* gap(P) {                                           // the years the map holds nothing of; by the events alone, nothing is said of them
  if (S.telling.bare) return; yield* gate(P); const Y = S.T.years, t = y => S.bcText(y).replace(/^c\. | BC$/g, ""), b = open(P), A0 = Y.gapFrom, B0 = Y.gapTo - 1, w = yield* noteUp(P, b, 100, {head: short() ? S.T.summary.gap : `This map has no events from Year ${A0} to ${B0}, c. ${t(A0)} to ${t(B0)} BC, between Nehemiah's last days in Jerusalem and the Gospels.`}, null, {}); b.until(w); yield* put(P, b); yield* gate(P);
}

// ---- where the story stands at a year, at rest
let mode = null, under = null, since = null, want = null, dragT = 0, soon = null;   // since: the step the story has just gone on from
const mainAt = y => { const whole = Number.isInteger(y); let n = -1; for (const a of MAIN) { if (a.yr > y + 1e-9) break; if ((a.t === "way" && whole ? S.WY[a.j].due : a.y) <= y + 1e-9) n = a.m; } return n; };
export function rest(y, m = mainAt(y)) {                     // m: the last of the main acts done
  const P = blank(), yr = Math.floor(y + 1e-9), last = t => { for (let n = m; n >= 0; n--) if (MAIN[n].t === t) return MAIN[n].j; return -1; }, fr = S.fresh(y), acts = S.inActs(y), w = last("way"), L = S.WY[w];
  Object.assign(P, {y, m, stop: fr || y >= S.END ? -1 : last("stop"), js: fr && !acts ? last("jmove") : -1, way: L && yr <= L.end && (acts ? !L.kings : !fr) && w > here.wFrom ? w : -1, gone: y >= S.END}); const i = ACTS.findIndex(a => a.yr >= yr); P.i = i < 0 ? ACTS.length : i; for (const e of S.EV) if (Math.floor(S.evAt(e) + 1e-9) < yr) P.told.add(e.id); return P;
}
const viewHere = (y, P) => { const e = route.on && P.r >= 0 && route.on.ev[P.r]; if (e && Math.abs(S.evAt(e) - y) < 1e-6) { const v = tourView(e, y); return {v, r: e.px ? S.stopRect({view: v, pts: [e.px]}) : S.viewRect(v)}; } const v = S.viewAt(y), k = P.stop >= 0 ? S.K[P.stop] : null; return {v, r: k && y < 3001 ? S.stopRect({...k, view: v}) : S.viewRect(v)}; };
function take(P, o = {}) {                                   // what is on the screen now, taken over by a new plan
  C.stop(); forget(); ui.agesRest(); ui.unveil(); P.yr = ui.yearShown(); const still = !cam.moving && !o.remake; cam.moving = false; P.cam = {x: cam.x, y: cam.y, w: cam.w};
  const b = new Beat(), out = o => b.hide(o, 0, 170); for (const L of Object.values(overlay.L)) for (const o of [...L]) { if (o.role === "base" && o.item && still && o.o > .35) { o.give ??= 1; P.base.set(o.key, o.item); if (o.give < 1) b.to(o, {give: 1}, 120, 220); } else if (o.role === "mark") P.marks.set(o.key, {a: o, o: o.o, at: [o.x, o.y]}); else if (o.role && o.role !== "pin") out(o); }
  for (const [sk, v] of A) if (v.v > .002) P.areas.set(sk, v.v); if (paper.o > 0 && !here.wide) b.to(paper, {o: 0, onUpdate: () => setCover()}, 0, 300); for (const [k, d] of DOTS) P.dots.set(k, Object.assign(d, {to: d.o})); return b;
}
// every start goes this way: what is on the screen is taken over, the map comes to rest at a year, then what follows is told
function begin(kind, y, o = {}, after = null) {
  if (started && kind !== "start") started();   clearTimeout(dragT); dragT = 0; if (soon) soon.kill(); soon = null; const R = leave(), P = rest(y, o.m), b = take(P, R ? {...o, remake: true} : o), oc = R && o.cam === null ? R.moving || R.sized ? undefined : R.cam : o.cam;   // (R: the reader had the map: its names are the story's again, placed afresh, and where it was to stay as it is, the story's own view is meant)
  if (R && here.wide && paper.o > 0) b.to(paper, {o: 0, onUpdate: () => setCover()}, 0, 600); if (o.i != null) P.i = o.i; for (const id of o.told || []) P.told.add(id);
  const {v, r} = viewHere(y, P); const F = o.fight, stay = !!F && o.stay !== false && !!F.home && !here.wide && !cam.moving && same(F.cam, P.cam); let c = stay ? null : oc === undefined || here.wide || here.fight ? fit(r) : oc; P.fight = F ? {...F, stay} : null; here.fight = P.fight; if (stay) P.close = F.close;   /* in a battle the map stays where it is */ P.home = (c && !(R && c === R.cam)) || here.wide || stay ? null : here.home; if (o.direct && c) { setCam(c); P.cam = {x: c.x, y: c.y, w: c.w}; } if (c && same(P.cam, c)) c = null;
  mode = kind; since = null; state.going = true; clock.on = true; const wide = here.wide && !R, ms = wide ? [4000, 5000, 2] : o.ms || (here.wide ? FLY() : [700, 1500, 1]); Object.assign(here, {y, i: P.i, m: P.m, leg: c ? -9 : P.m, wide: false, busy: false, home: P.home, p: {...P, view: v, told: new Set(P.told)}});
  C.run((function* () { const m1 = P.m, b1 = yield* turn(P, {b, y, view: v, cam: c, ms, again: true, in: wide}); b1.call(legDone(m1), b1.land || 0); yield* put(P, b1); if (after) yield* after(P); })(), rested);
}
function rested() { const k = mode; mode = null; state.going = false; if (!state.playing) return settled().then(foresee); if (k !== "story") { resume(); if (k === "step" && under) since = {m: under.t.m, t: clock.t}; return; } const R = route.on; if (R) here.r = 0; stopPlay(); if (R && R.rr && romeEnd) romeEnd(); }
function foresee() {                                         // at rest, while the words are read: the ground of the next step's way called for, so it is there when Next is pressed
  const t = MAIN[here.m + 1]; if (!t || lent || here.wide || route.on || state.going || state.playing) return; const P = rest(here.y, here.m), go = c => { if (c && !same(P.cam, c)) { along(flight(P.cam, c)); P.cam = c; } }, see = v => go(fit(S.viewRect(v))); P.cam = {x: cam.x, y: cam.y, w: cam.w};
  if (t.t === "way") { const L = S.WY[t.j]; if (L.view !== P.view || !L.p.concat(L.q).every(s => held(P, s))) see(L.view); return; }
  if (t.t === "jmove") { const q = S.JS[t.j], v = S.jesusRest(t.j); if (q.view !== P.view || !held(P, q)) see(q.view); if (v !== q.view) see(v); return; }
  const k = S.K[t.j], a = P.stop === t.j - 1 && !P.gone && S.K[P.stop], pts = a ? [...T.routeOf(a, k), ...a.pts, ...k.pts] : [], out = !!a && a.id !== "K00" && !pts.every(p => on(P, p, 30)); if (out) go(wayWide(P, pts)); else if (a && a.id === "K00") go(fit(S.VIEW("haran").rect)); go(a ? landAt(P, k, out) : fit(S.stopRect(k)));
}
const stopPlay = () => { if (state.playing) { state.playing = false; ui.playing(false); } };
function* onward(P) { const f = P.fight; P.fight = null; if (f && BATTLES) yield* BATTLES.again(P, f, kit); yield* route.on ? tour(P) : story(P); }
function resume() {                                          // the story taken up where it stands
  if (route.on) return begin("story", here.wide ? S.evAt(route.on.ev[0]) : here.y, {m: here.wide || !here.r ? undefined : here.m, told: ui.told(), cam: here.wide ? undefined : null}, onward);
  if (here.wide) return begin("story", here.y, {}, onward); if (here.i >= ACTS.length) { ui.clearRows(); here.jFrom = here.wFrom = -1; return begin("story", S.MIN, {ms: FLY()}, onward); }
  begin("story", here.y, {m: here.m, i: here.i, told: ui.told(), cam: null, fight: here.fight}, onward);
}
export function play(v) {
  if (v && started) started();   if (soon) soon.kill(); soon = null; if (v === state.playing) return; state.playing = v; ui.playing(v); if (lent) { if (v && !lent.back) lent.redo && !here.wide ? lent.redo() : state.going ? goBack() : resume(); return; } clock.on = v; if (v && !state.going) resume();   // held, it goes on from where it was; while a step is under way, when that is done
}
export function jump(y, ms) { routeOff(); ui.clearRows(); begin("jump", y, {ms}); }   // the map at rest at a year: a link, a key
export function hands() { routeOff(); stopPlay(); ui.clearRows(); if (soon) soon.kill(); soon = null; C.stop(); clock.on = true; state.going = false; mode = null; }   // the reader's hand on the time line
export function drag(y) { want = y; if (!dragT) dragT = setTimeout(() => { dragT = 0; here.wide = false; begin("drag", want, {ms: [350, 900, .6]}); }, 80); }
export function settle(y) {                                  // let go: at a stop, the last journey into it runs; elsewhere the map rests
  clearTimeout(dragT); dragT = 0; routeOff(); ui.clearRows(); const i = S.fresh(y) || y >= S.END ? -1 : S.idxAt(y), t = i > 0 && Math.abs(S.K[i].a - y) < 1e-6 && MAIN.find(a => a.t === "stop" && a.j === i); if (!t || here.wide) return begin("jump", y); under = null;
  begin("step", y, {m: MAIN.find(a => a.t === "stop" && a.j === i - 1).m}, function* (P) { const lo = P.i; yield* act(P, t); P.i = lo; yield* story(P, t.i, a => !!a.e && S.evAt(a.e) <= y + 1e-9); P.i = t.i + 1; yield* put(P, new Beat(1)); });
}
// one main act forward or back: its own year's events with it, then the story goes on where Play is on, else it waits
function standsAt(d) {                                       // where a press counts from: what a step under way goes to; while the story is told, what its year has come to
  if (state.going && mode === "step" && under) return under.t.m; if (d < 0 && state.going && mode === "story" && since && clock.t - since.t < real(4000)) return since.m;   // (Back again soon after a step: one further)
  let m = here.i >= ACTS.length ? MAIN.length - 1 : here.m;
  if (state.going && mode === "story") for (let a; (a = MAIN[m + 1]) && (a.t === "stop" || d < 0) && (a.t === "way" && Number.isInteger(here.y) ? S.WY[a.j].due : a.y) <= here.y + 1e-9;) m++;
  return m;
}
const undrawn = () => { const a = state.going && mode === "step" && under && !under.late && !here.busy ? under.t : null; return a && a.t !== "stop" && here.leg === a.m - 1 ? a : null; };   // a step's leg still to come, its events being told first: Next again runs it at once; once it is being drawn, the one after: every press goes on
function stepTo(t, d, due = false) {
  routeOff(); const from = here.wide ? -2 : here.leg, cur = MAIN[from], yr0 = Math.floor(here.y + 1e-9), next = d > 0 && from === t.m - 1 && (due || yr0 <= t.yr), back = d < 0 && t.t === "stop" && cur && cur.t === "stop" && from === t.m + 1 && here.y < S.END, p = MAIN[t.m - 1], n = MAIN[t.m + 1];
  const late = next && due, same = next && !!cur && cur.yr === t.yr, keep = late || (same && t.t !== "jmove" && cur.t === t.t), astray = away() && t.t !== "stop", told = keep || same ? ui.told() : []; if (!keep) ui.clearRows();   // the events of one year stay listed from stop to stop and from leg to leg, and none of them is told again
  const low = late ? t.i : p ? p.i + 1 : 0, hi = n ? n.i : ACTS.length, after = t.t === "jmove" && t.j ? Math.max(S.JS[t.j - 1].a, next && !due ? here.y : 0) : -1, mine = a => { if (!a.e) return false; const y = S.evAt(a.e); return t.t === "jmove" ? y > after + 1e-9 && y <= t.y + 1e-9 : a.yr === t.yr && (t.t === "way" || (S.homeOf(a.e) === t.j && y <= t.y + 1e-9)); };
  under = null; const end = function* (P) { P.i = t.i + 1; if (P.home) yield* homeward(P); yield* gate(P); const b = new Beat(1), on = state.playing; if (on) b.call(() => { mode = "story"; since = {m: t.m, t: clock.t}; under = null; }); yield* put(P, b); if (on) { P.goes = true; yield* story(P); } }, all = function* (P) { if (t.t === "stop") { P.i = low - 1; const b = open(P); own(P, b, t.j, 0); yield* put(P, b); } P.i = low; yield* story(P, hi, mine); yield* end(P); };   // (a stop's own events first)
  const go = {t, low, hi, mine, end, late}; if (next) { begin("step", here.y, {m: from, told, cam: null}, function* (P) { P.astray = astray; P.i = low; yield* story(P, t.i, mine); P.i = t.i; yield* act(P, t); P.i = t.i + 1; yield* story(P, hi, mine); yield* end(P); }); under = go; return; }
  if (back) { begin("step", here.y, {m: from, cam: null}, function* (P) { P.told = new Set(S.EV.filter(e => Math.floor(S.evAt(e) + 1e-9) < t.yr).map(e => e.id)); P.m = t.m; P.i = low; P.busy = true; yield* travel(P, t.j, true); P.busy = false; yield* all(P); }); under = {...go, y: t.y}; return; }
  begin("step", t.y, {m: t.m, ms: [700, 2500, 1]}, all); under = go;
}
export function step(d) {
  here.jFrom = here.wFrom = -1; if (here.wide) { if (d > 0) { routeOff(); stopPlay(); begin("jump", here.y); } return; }
  const w = d > 0 && undrawn(); if (w) return stepTo(w, d, true);
  const m = standsAt(d), a = MAIN[m], t = d < 0 && !state.going && a && a.t === "way" && here.y - a.y > .5 ? a : MAIN[m + d]; if (t) stepTo(t, d);   // (Back, more than half a year after a journey's leg: that leg)
}
export function move(d) {                                    // the moves of Jesus, one forward or back, from any year
  here.jFrom = here.wFrom = -1; const w = d > 0 && undrawn(); if (w && w.t === "jmove") return stepTo(w, d, true);
  const u = state.going && mode === "step" && under ? under.t : null, y = u ? u.y : here.y, N = S.JS.length; if (S.inActs(y) && d > 0) return; const i = here.wide ? -1 : S.inActs(y) ? N : u ? u.t === "jmove" ? u.j : -1 : S.fresh(y) ? here.js : -1, j = d > 0 ? i + 1 : i < 0 ? 0 : i - 1; if (j < 0 || j >= N) return; stepTo(MAIN.find(a => a.t === "jmove" && a.j === j), d);
}
// the same place seen again: after a setting, a new size of the window, or the key's fading
const held_on = (f, more) => { if (lent.redo !== afresh) lent.redo = f; Object.assign(lent, more); place(true); };   // while the reader has the map only its names are placed anew, and the story's own view when it goes on
export const again = o => lent ? held_on(() => redo(o)) : redo(o);
function redo(o = {}) {
  if (here.wide) return; const on = state.playing, w = state.going && mode === "step" && under;
  if (w) return begin("step", w.y ?? here.y, {m: here.m, told: [...(here.told || [])], cam: away() || here.busy ? undefined : null, remake: true, fight: here.fight, ...o}, function* (P) { const f = P.fight; P.fight = null; if (f && BATTLES) yield* BATTLES.again(P, f, kit); if (P.m < w.t.m) { P.i = w.low; yield* story(P, w.t.i, w.mine); P.i = w.t.i; yield* act(P, w.t); } P.i = w.low; yield* story(P, w.hi, w.mine); yield* w.end(P); });   // a step under way goes on
  begin(on ? "story" : "jump", here.y, {m: here.m, i: here.i, told: [...(here.told || [])], cam: away() || here.busy ? undefined : null, remake: true, fight: here.fight, ...o}, on ? onward : null); }
export const refit = () => lent ? held_on(() => redo({cam: undefined, stay: false}), {sized: true}) : here.wide ? setCam(fit(S.viewRect("nations"))) : again({cam: undefined, direct: true, stay: false});
export function anew() { ui.clearRows(); if (here.wide) return; if (lent) lent.redo = afresh; else afresh(); }
function afresh() { const on = state.playing; begin(on ? "story" : "jump", here.y, {m: here.m, cam: null}, on ? onward : null); }
export const calm = () => { if (lent) place(); else if (!state.going) again({remake: false}); };   // the key gone: its place free for names
// the opening: the whole map with the year's lands, nothing named or told until Play, Next or a choice (as the map before it has it); link: a year asked for, no opening
let dark = false; const DAWN = 2000;     // dark: the colors are still to come
function light() {                                           // the reader takes the map at the opening: they come when it stands still
  dark = false; for (const [sk, a] of S.areasAt(here.y, {stop: -1})) { needShape(sk); const s = strength(sk); G.to(s, {v: a.o, duration: DAWN / 1000, ease: "sine.inOut", overwrite: "auto", onUpdate: () => { setShape(sk, s.v); C.touch(); }}); }
}
export function opening(y, link) {
  if (leave()) { G.killTweensOf(cam); G.killTweensOf(paper, "hand"); Object.assign(cam, {free: 0, big: 1, moving: false}); paper.hand = 0; } C.stop(); for (const L of Object.values(overlay.L)) for (const o of [...L]) if (o.role) overlay.remove(o); const on = S.areasAt(y, {stop: -1}); dark = !link; for (const v of A.values()) G.killTweensOf(v); for (const [sk, v] of A) if (!on.has(sk)) { v.v = 0; setShape(sk, 0); } for (const [sk, a] of on) { needShape(sk); const o = dark ? 0 : a.o; strength(sk).v = o; setShape(sk, o); } setCover(link ? 0 : 1); DOTS.clear(); setCam(fit(S.viewRect("nations"))); mode = null; state.going = false; clock.on = true; stopPlay();
  Object.assign(here, {wide: true, y, i: 0, m: -1, leg: -1, stop: -1, js: -1, way: -1, view: "nations", busy: false, r: 0, F: null, home: null, told: new Set()}); ui.clearRows(); ui.agesRest(); ui.pulse(null); ui.year(Math.floor(y + 1e-9), y); ui.lists({y, stop: -1, told: new Set(), js: -1, way: -1, view: "nations", cam: {...cam}}); C.touch();
}
export const early = y => along(straight(cam, fit(viewHere(y, rest(y)).r)));   // the ground of the opening's way in, called for while the whole map stands still
export function choose(y) { here.jFrom = S.jsIdxAt(y); here.wFrom = S.wIdxAt(y); opening(y); forget(); early(y); soon = C.later(() => { soon = null; if (!state.playing && here.wide) play(true); }, 2000); }   // a choice from the start box: two seconds on the whole map, then Play by itself

// ---- the reader's own look at the map (hand.js): the story is held at that moment, the map is theirs to move, and its names are placed again wherever it comes to rest. Play brings back the view the story was in and goes on from that moment; Next, Back or a year sets out from where the reader is
let lent = null; const G = window.gsap;                       // {cam, moving: the story's own view, and whether it was on its way; F: its room; w0: the width the letters have their own size at; w: the width those now seen were placed for; job: which placing is under way; back: the way back; redo: how to go on where a setting has changed; sized: the window's size has}
export const roaming = () => !!lent && !lent.back, limit = c => keep(c, lent ? lent.w0 : Infinity);
const away = () => lent ? lent.moving : cam.moving, large = me => Math.max(1, Math.min(shrunk(), me.w0 / cam.w));
function* on_map(...roles) { for (const L of Object.values(overlay.L)) for (const o of [...L]) if (roles.includes(o.role)) yield o; }
const small = o => o.z0 ? Math.min(1, o.z0 / (cam.w / cam.cw * cam.big)) : 1;
function hush(o, ms = 200) { if (o.off) return; o.off = true; o.hush ??= 1; if (cam.moving) o.hold = small(o); G.killTweensOf(o, "hush"); C.free(o, {hush: 0, done: () => { if (o.off && (o.role === "roam" || o.mine)) overlay.remove(o); }}, ms); }   // a name or a mark goes, at the size it is seen in; the story's own is only out of sight, to come back with its view
function unhush(o, ms = 200, wait = 0) { o.off = false; o.hold = undefined; G.killTweensOf(o, "hush"); if ((o.hush ?? 1) < 1) C.free(o, {hush: 1}, ms, "sine.inOut", wait); }
export function grab() {                                     // the reader's hand on the map
  if (roaming()) return; if (lent) { lent.back.kill(); lent.back = null; }
  else {
    if (started) started(); if (soon) soon.kill(); soon = null; clearTimeout(dragT); dragT = 0; const at = {x: cam.x, y: cam.y, w: cam.w}, F = here.F; let c = at, moving = cam.moving;
    if (state.going && mode !== "story" && mode !== "step") { stopPlay(); C.finish(); c = {x: cam.x, y: cam.y, w: cam.w}; moving = false; setCam(at); }   // (on its way to a year: that year at once)
    lent = {cam: c, moving, F: here.F || F, w0: at.w, w: moving ? 0 : c.w, job: 0, back: null, redo: null, sized: false}; if (state.going) clock.on = false; const y = Math.floor(here.y + 1e-9); if (ui.yearShown() !== y) ui.year(y, here.y); ui.unveil(); forget();
  }
  stopPlay(); G.killTweensOf(cam); cam.moving = true; C.free(cam, {free: 1}, 250); lay(1, 250);
}
const lay = (v, ms, delay = 0) => G.to(paper, {hand: v, duration: ms / 1000, delay: delay / 1000, overwrite: "auto", onUpdate: () => { setCover(); C.touch(); }});   // the paper over the sheet's empty corner
export function roam(c) { if (!roaming()) return; setCam(limit(c)); cam.big = large(lent); cam.moving = true; lent.job++; C.touch(); }
export function place(fresh = false) {                       // the names placed for where the map stands, a little in each frame; given up as soon as it moves again. fresh: every one of them anew
  if (!roaming()) return; const me = lent, n = ++me.job, g = placing(me, fresh), run = () => { if (lent !== me || me.job !== n || me.back) return void g.return(); const t = performance.now(); let r; try { do r = g.next(); while (!r.done && performance.now() - t < 8); } catch (e) { cam.moving = false; C.touch(); return console.error("names", e); } if (!r.done) requestAnimationFrame(run); }; run();
}
function* placing(me, fresh) {
  const {cw, ch, w, big: B} = cam, z = w / cw * B, P = Object.assign(blank(), here.wide ? null : here.p, {cam: {x: cam.x, y: cam.y, w, free: 1}, close: null, scene: null}), dying = P.held.filter(h => P.T - h.t < real(6000)).map(h => h.p), at = p => [((p[0] - P.cam.x) * cw / w + cw / 2) / B, ((p[1] - P.cam.y) * cw / w + ch / 2) / B];
  if (S.fresh(P.y) && !S.inActs(P.y)) P.view = z / refs().z < .55 ? "galilee" : /^(galilee|jerusalem|city)$/.test(P.view) ? "judea" : P.view;   // in the Gospel years seen near: lettered as their own near views are
  cam.cw = cw / B; cam.ch = ch / B; let L; try { L = look(P); } finally { cam.cw = cw; cam.ch = ch; } const {q, marks} = L; if (B > 1) { q.peek = getPeek() / B; q.panels = ui.boxes(P.y, dying).map(b => b.map(v => v / B)); }   // (letters drawn larger: placed as on a smaller screen)
  const block = q.block = {boxes: [], segs: [], rounds: [], pids: new Set()}; for (const o of on_map("call", "note", "battle")) { if ((o.o ?? 1) * (o.group ? o.group.o : 1) < .05) continue;   // what the story has up is held there: the names keep clear of it
    if (o.canvas) { const p = at([o.x, o.y]); block.boxes.push([p[0] + o.ox + 3, p[1] + o.oy + 3, p[0] + o.ox + o.w - 3, p[1] + o.oy + o.h - 3]); const id = o.item ? o.item.pid : /^p:/.test(o.key || "") ? o.key.slice(2) : null; if (id) block.pids.add(id); const t = o.item ? o.item.name : o.title; if (t) block.pids.add(N.norm(t)); }
    else if (o.kind === "circle") { const r = o.mr != null ? Math.min(o.maxr ?? 1e9, Math.max(o.minr ?? 0, o.mr / z) + (o.more || 0)) : o.r; block.rounds.push([...at([o.x, o.y]), r, r > 40]); } else if (o.kind === "line") { const p = o.pts.map(at); for (let i = 1; i < p.length; i++) block.segs.push([...p[i - 1], ...p[i]]); } }
  const near = q.ring && q.ring.r > 60 ? q.ring : null; if (near) { block.rounds.push([...near.at, near.r + 1, true]); q.ring = null; if (q.camp) q.camp.r = 6; }   // (Israel's circle seen near: names stand inside it too, over its colour)
  q.calls = q.calls.filter(c => !block.pids.has(c.pid) && !pins.has("pin:p:" + (c.pid || c.name))); const cur = new Map(), made = new Set(), neu = new Map(); for (const o of on_map("base", "roam")) if (o.item && !o.off && o.o * (o.give ?? 1) * (o.hush ?? 1) > .35) cur.set(o.key, o); if (!fresh) { q.prev = new Map([...cur].map(([k, o]) => [k, o.item])); q.prevW = me.w; }
  yield; const R = yield* N.solve(q), still = (o, a) => { const b = o.item; return (o.role === "roam" || !o.z0) && b.kind === a.kind && b.name === a.name && b.how === a.how && Math.abs(b.P[0] - a.P[0]) + Math.abs(b.P[1] - a.P[1]) < .02 && a.rb.every((v, i) => Math.abs(v - b.rb[i]) < .6); }, top = it => /^(stop|jname|camp)$/.test(it.kind), over = it => { if (top(it)) return true; if (!near) return false; const p = at(it.P); return Math.hypot(p[0] + (it.rb[0] + it.rb[2]) / 2 - near.at[0], p[1] + (it.rb[1] + it.rb[3]) / 2 - near.at[1]) < near.r; }; let done = false;
  try { for (const it of R.items) { if (/^pin:/.test(it.key)) continue; const o = cur.get(it.key); if (!it.actor && o && !fresh && still(o, it)) it.actor = o; if (!it.actor) { made.add(it.actor = N.makeSprite(it)); overlay.ready(it.actor); yield; } neu.set(it.key, it); } done = true; } finally { if (!done) for (const a of made) overlay.remove(a); }
  for (const o of on_map("base", "roam")) { const it = neu.get(o.key); if (!it || it.actor !== o) { hush(o); continue; } if (o.role === "roam") { o.item = it; if (o.z0) o.z0 = z; } unhush(o); }
  for (const [key, it] of neu) { const a = it.actor; if (!made.has(a)) continue; Object.assign(a, {role: "roam", key, item: it, z0: top(it) ? 0 : z, o: it.o1 ?? 1, give: 1, hush: 0}); overlay.add(over(it) ? "labels" : "names", a); C.free(a, {hush: 1}, 260, "sine.out", 60); }
  const has = new Set(); for (const o of on_map("mark")) { has.add(o.key); if (/^(tb|lv)/.test(o.key)) marks.has(o.key) ? unhush(o) : hush(o); }   // the borders and the Levites' cities, where the map is near enough for them
  for (const [key, m] of marks) if (/^(tb|lv|tk)/.test(key) && !has.has(key)) { const a = Object.assign(m.make(), {key, role: "mark", mine: true, o: m.o, hush: 0}); overlay.add(m.layer, a); C.free(a, {hush: 1}, 300); }
  const want = new Set(R.dots.map(d => d.s.n + d.s.win)); for (const d of R.dots) { const k = d.s.n + d.s.win; if (!DOTS.has(k)) DOTS.set(k, {s: d.s, twin: d.twin, o: 0, to: d.o, mine: true}); } if (me.dots) me.dots.kill();
  const less = N.early(P.y), turn = [...DOTS].map(([k, d]) => [d, d.o, want.has(k) ? d.to : less || d.mine ? 0 : d.o]).filter(([, a, b]) => Math.abs(a - b) > .004), u = {u: 0}; if (turn.length) me.dots = G.to(u, {u: 1, duration: .3, onUpdate: () => { for (const [d, a, b] of turn) d.o = a + (b - a) * u.u; C.touch(); }});
  me.w = w; here.F = R.F; cam.moving = false; C.touch(); if (dark) light();
}
function goBack() {                                          // the map back to where the story was held, and on from that moment
  const me = lent, f = flight({x: cam.x, y: cam.y, w: cam.w}, me.cam), ms = opt.still ? 1 : Math.min(2200, Math.max(500, f.ms)), p = {u: 0}, mine = [...DOTS].filter(([, d]) => d.mine).map(([k, d]) => [k, d, d.o]), gone = [...DOTS.values()].filter(d => !d.mine && d.o < d.to - .004).map(d => [d, d.o]); me.job++; if (me.dots) me.dots.kill();
  for (const o of on_map("base", "roam", "mark")) if (o.role === "roam" || o.mine) hush(o, ms * .3); else unhush(o, ms * .3, ms * .65); cam.moving = true; C.free(cam, {free: 0}, ms * .3, "sine.inOut", ms * .7); lay(0, ms);
  me.back = G.to(p, {u: 1, duration: ms / 1000, ease: "power1.inOut", onUpdate: () => { setCam(f(p.u)); cam.big = large(me); for (const [, d, o] of mine) d.o = o * Math.max(0, 1 - 2 * p.u); for (const [d, o] of gone) d.o = o + (d.to - o) * Math.max(0, 2 * p.u - 1); C.touch(); }, onComplete: () => { for (const [k] of mine) DOTS.delete(k); for (const [d] of gone) d.o = d.to; setCam(me.cam); lent = null; Object.assign(cam, {moving: me.moving, big: 1}); here.F = me.F; clock.on = state.playing; C.touch(); }});
}
function leave() {                                           // the reader's look is over: what is seen is given to the story's next plan
  const me = lent; if (!me) return null; lent = null; me.job++; if (me.back) me.back.kill(); if (me.dots) me.dots.kill();
  for (const o of on_map("base", "roam", "mark")) { if (o.role === "mark") { o.mine = false; unhush(o); continue; } if (o.off) o.role = "gone"; else { o.role = "base"; if (cam.moving) o.hold = small(o); if ((o.hush ?? 1) < 1) C.free(o, {hush: 1}, 150); } } for (const d of DOTS.values()) d.mine = false;
  G.killTweensOf(cam); C.free(cam, {free: 0, big: 1}, 300); lay(0, 600); return me;
}

// ---- the six routes: chosen events only, in their own order
export function takeRoute(n) {
  const r = S.T.routes.routes[n], more = new Map((S.T.routes.plan && S.T.routes.plan.ev || []).map(e => [e.id, e])), L = r.ev.map(id => { const e = S.EVBY.get(id) || more.get(id), y = (r.at || {})[id]; return e && y != null ? {...e, at: y, yr: Math.floor(y), bc: Math.floor(y) === e.yr ? e.bc : null} : e; }).filter(Boolean); if (!L.length) return;
  for (const e of L) e.more ||= []; const rr = S.T.routes.rome; route.on = {n: r.n, ev: L, rr: rr && rr.route === r.n ? rr : null}; ui.routeHead(r.n, () => { routeOff(); jump(here.y); }); choose(S.evAt(L[0])); if (route.on.rr) here.wFrom = -1;
}
export function routeOff() { if (!route.on) return; route.on = null; here.r = 0; here.jFrom = here.wFrom = -1; ui.routeHead(null); }
const tourView = (e, y) => { const rr = route.on && route.on.rr; if (rr && !rr.close.includes(e.id)) return rr.wide; const v = S.viewAt(y); return v === "city" && (rr || (e.px && !S.inCity(e.px))) ? "jerusalem" : v; };   // (the Roman's Road keeps the close view of Jerusalem: D074)
function* tour(P) {
  const R = route.on; if (!R) return; while (P.r < R.ev.length) { const e = R.ev[P.r], y = S.evAt(e), jB = S.jsIdxAt(y), legs = new Set(); if (y > P.y + 1e-9) for (let j = P.js + 1; j <= jB; j++) { P.y = Math.max(P.y, S.JS[j].a); P.stop = -1; P.way = -1; yield* jesus(P, j); legs.add(S.JS[j].ev); }
    yield* gate(P); const v = tourView(e, y), i = S.fresh(y) || y >= S.END ? -1 : S.idxAt(y), k = e.px ? {view: v, pts: [e.px]} : i >= 0 && S.K[i].view === v ? S.K[i] : {view: v, pts: []}, seen = v === P.view && k.pts.every(p => on(P, p, 40)); P.rr = R.rr ? {e, i: P.r} : null;
    yield* put(P, yield* turn(P, {y, view: v, cam: seen ? null : fit(k.pts.length ? S.stopRect(k) : S.viewRect(v)), ms: FLY(), set: {stop: i, js: jB, way: wayFor(y), moving: false, gone: y >= S.END && !S.fresh(y), trail: null, passed: [], m: mainAt(y)}}));
    if (R.rr) yield* rome(P, e); else yield* event(P, {e, y, yr: Math.floor(y + 1e-9)}, {only: true, legs}); yield* gate(P); yield* put(P, new Beat(short() ? 250 : readable(e.t))); P.r++; yield; }
  yield* gate(P); yield* put(P, new Beat(real(600)));
}
const wayFor = y => { const w = S.wayNow(y); return w > here.wFrom ? w : -1; };
const ROME = {sx: 1, sy: 1, L: 104, a: 45};
function* rome(P, e) {                                       // the Roman's Road: the letter's words at Rome, the deeds at Jerusalem
  const rr = route.on.rr, last = e.id === rr.last.ev; if (!last && !rr.romans.includes(e.id)) return yield* event(P, {e, y: P.y, yr: P.yr}, {only: true, legs: new Set()});
  const b = open(P), n = short() || !last ? S.noteOf(e) : rr.last.note; row(P, b, 0, e); b.call(() => ui.say(e), 0); let at = 300; if (last) { b.until(600); yield* put(P, b); P.rr = {...P.rr, paul: true}; const c = yield* turn(P, {y: P.y}), l = P.marks.get("rrpaul"); if (l) { l.a.u = 0; c.own(300, real(1500)).to(l.a, {u: 1}, 300, real(1500), "power1.inOut"); } c.until(real(1500) + 600); yield* put(P, c); }
  const d = last ? open(P) : b; if (last) at = 0; if (n) { const t = yield* noteUp(P, d, at, last && !short() ? {head: `${e.t} (${e.ref})`, ...n} : n, rr.rome.px, {fix: ROME, from: 5, always: true}); d.until(t + 60); } else d.until(900); yield* put(P, d);
}
const kit = {Beat, turn, put, gate, open, clear, noteUp: (P, b, at, n, px, o) => noteUp(P, b, at, n, px, {...o, always: true}), callUp, blink, row, room, on, real, fade, opt, stopPoint, story, event, cover, holdFor, fly: FLY, far: farNext};
export {kit, turn, put, gate, take, same, viewHere};
