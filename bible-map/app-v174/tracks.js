// tracks.js: the marks that stand on the map in a year besides its names: Israel's circle and the way it came, the moves of
// Jesus, the journeys of the kings' years and of the Apostles, the tribes' borders, the Levites' and the taken cities.
// Each is given a key: from one step to the next what stays the same is left alone, the rest fades in or out.
import * as S from "./story.js";
import {cam, scale, toScreen, refs} from "./map.js";
import {rgba} from "./overlay.js";
import {mix, figText, blockOf, setAt, H} from "./names.js";

export const ISRAEL = "#1f4fa6", ISRAEL_LAND = "#607ead", CRIMSON = "#8f1d2c", PALE = "#e8ddb8", PAPER = "#efe1c2", WAKE = 6;
const A12 = Math.PI * (12 * 3.7795) ** 2;
export const tintOf = k => k.tint === "fathers" ? mix(ISRAEL, "#ffffff", .42) : ISRAEL_LAND;
export const lineOf = k => mix(k.tint === "fathers" ? mix(tintOf(k), ISRAEL, .6) : ISRAEL, "#000000", .15);
const CAMP = 3 * 3.7795;                                     // Israel's camp from Goshen on: the small circle of the stops before it, 3 km on the map, and on the screen never larger than there (12/30/2026)
export const radius = k => k.r ??= (() => { const c = S.cen(k.pts), r = k.pts.reduce((m, p) => m + Math.hypot(p[0] - c[0], p[1] - c[1]), 0) / k.pts.length; k.camp = r > 20; return k.camp ? CAMP : r; })();
const most = k => radius(k) && k.camp ? CAMP / refs().z : 55;
export const ringPx = (k, c) => Math.min(c.free ? Infinity : most(k) + 5, Math.max(5, radius(k) / (c.w / cam.cw)) + 5);
const ringMark = k => { const c = S.cen(k.pts); return {x: c[0], y: c[1], mr: radius(k), minr: 5, more: 5, maxr: most(k) + 5, sw: 2}; };   // the dashed circle round a stop
export const routeOf = (a, k) => [S.cen(a.pts), ...(k.via || []), S.cen(k.pts)];

// ---- small marks
export function dot(px, r, col, open) {                      // a stop's mark: solid, or an open ring where its site is under 70 percent, on a pale edge
  const h = rgba(PALE, .9), f = rgba(open ? PAPER : col), s = open ? rgba(col) : null;
  return {kind: "circles", x: px[0], y: px[1], r, each(cb) { cb(this.x, this.y, this.r + 1.6, h); cb(this.x, this.y, open ? this.r - .6 : this.r, f, s, open ? 1.2 : 0); }};
}
const square = open => { const c = document.createElement("canvas"), n = 48; c.width = c.height = n; const x = c.getContext("2d"), k = n / 7.5; x.fillStyle = open ? PAPER : S.T.israel.leviteColour; x.strokeStyle = S.T.israel.leviteColour; x.lineWidth = 1.1 * k; x.beginPath(); x.rect(.55 * k, .55 * k, 6.4 * k, 6.4 * k); x.fill(); x.stroke(); return c; };
const pieces = d => { const out = []; for (const m of String(d || "").split("M").slice(1)) { const n = m.match(/-?[\d.]+/g).map(Number), p = []; for (let i = 0; i + 1 < n.length; i += 2) p.push([n[i], n[i + 1]]); if (p.length > 1) out.push(p); } return out; };

// ---- the moves of Jesus: the newest leg the strongest, each before it half
export const jStr = m => Math.max(.1, 1 / 2 ** m);
export const jLegs = (i, from = -1) => { const L = []; for (let m = 0; m < WAKE; m++) { const j = i - m; if (j < 1 || j <= from) break; L.push({j, p: S.JS[j - 1], q: S.JS[j], m, o: (WAKE - m) / WAKE, s: jStr(m)}); } return L; };
export const jName = s => ({name: S.placeName(s.pid, s.place, s.a), pid: s.pid, px: s.px, r: 2.6, fig: s.figure || "", cf: failsText(s)});
const failsText = s => { const d = s.ob && S.T.places.sites[s.ob]; return !!(d && d.cf); };
export function jesusMarks(i, M, from) {
  const L = jLegs(i, from), seen = new Map(), put = (s, o) => { if (o > 0 && !seen.has(s.pid)) seen.set(s.pid, {s, o}); };
  for (const l of L) M.set("jk" + l.j, {layer: "fire", o: l.s * .7, make: () => ({kind: "line", pts: [l.p.px, l.q.px], w: 4.2, color: rgba(PALE), u: 1})});   // the pale bed of the dashed line, so that it stands out from the ground (the owner, 01/02/2027)
  for (const l of L) M.set("jl" + l.j, {layer: "tracks", o: l.s, make: () => ({kind: "line", pts: [l.p.px, l.q.px], w: 1.5, dash: [6, 4], color: rgba(CRIMSON), u: 1})});
  if (i >= 0) put(S.JS[i], 1); for (const l of L) { put(l.q, l.o); put(l.p, l.o - 1 / WAKE); }
  for (const [pid, {s, o}] of seen) M.set("js" + pid, {layer: "stops", o, make: () => dot(s.px, 2.25, CRIMSON, s.open)});
  M.set("jd", {layer: "stops", o: 1, at: S.JS[i].px, make: () => dot(S.JS[i].px, 4.5, CRIMSON)});
  return {wake: [...seen.values()].map(({s, o}, n) => ({...jName(s), o, must: n === 0})), jl: L.map(l => [l.p.px, l.q.px]), dots: [...seen.values()].map(({s}) => [...s.px, 3.5]).concat([[...S.JS[i].px, 5.5]])};
}

// ---- the journeys of the kings' years and of the Apostles: a people's several ways together
export const pairs = L => L.p.length ? Array.from({length: Math.max(L.p.length, L.q.length)}, (_, k) => [L.p[Math.min(k, L.p.length - 1)], L.q[Math.min(k, L.q.length - 1)]]) : [];
export const wayPts = (L, p, q) => [p.px, ...(L.via || []), q.px];
export function wayMarks(i, M, from = -1) {
  const WY = S.WY, L0 = WY[i], whole = !L0.kings, col = L0.c, legs = [], seen = new Map(), put = (s, o) => { if (o > 0 && !seen.has(s.pid)) seen.set(s.pid, {s, o}); }, jl = [];
  for (let m = i; m > from && m >= 0 && (whole || legs.length < WAKE); m--) if (WY[m].j === L0.j) { if (WY[m].p.length || m === i) legs.push(m); } else if (WY[m].so < L0.so - 400) break;
  legs.forEach((n, m) => { const L = WY[n], o = Math.max(whole ? .34 : .12, .85 / 2 ** m); pairs(L).forEach(([p, q], k) => { const pts = wayPts(L, p, q); jl.push(pts);
    M.set(`we${n}.${k}`, {layer: "fire", o: o * .8, make: () => ({kind: "line", pts, w: 4.2, color: rgba(PALE), u: 1})}); M.set(`wl${n}.${k}`, {layer: "tracks", o, make: () => ({kind: "line", pts, w: 1.8, dash: [6, 4], color: rgba(col), u: 1})}); }); });
  const fade = m => Math.max(whole ? .6 : 0, (WAKE - m) / WAKE); for (const s of L0.q) put(s, 1); legs.forEach((n, m) => { for (const s of WY[n].q) put(s, fade(m)); for (const s of WY[n].p) put(s, fade(m + 1)); });
  for (const [pid, {s, o}] of seen) M.set("ws" + pid, {layer: "stops", o, make: () => dot(s.px, 2.25, col, s.open)});
  const heads = new Map(L0.q.map((s, k) => [s.px.map(v => v.toFixed(1)).join(), {s, k}])); for (const {s, k} of heads.values()) M.set("wd" + k, {layer: "stops", o: 1, at: s.px, make: () => dot(s.px, 4.5, col)});
  return {wake: [...seen.values()].map(({s, o}, n) => ({name: S.placeName(s.pid, s.place, s.a), pid: s.pid, px: s.px, r: 2.6, fig: s.figure || "", cf: failsText(s), bold: whole, o: whole ? 1 : o, must: n === 0})), jl, dots: [...seen.values()].map(({s}) => [...s.px, 3.5])};
}

// ---- the Roman's Road: Rome named from its first event, a mark at Golgotha while the letter speaks of the cross, Paul's way at the last
const INKS = "#1f160d", halo = (px, r, h, col) => ({kind: "circles", each(cb) { cb(px[0], px[1], h, rgba(PALE, .95)); cb(px[0], px[1], r, rgba(col)); }}), word = (t, size, i) => ({runs: [{t, size, i}], fs: size, lh: size * 1.16, halo: H.name});
function romanMarks(P, M, T) {
  const rr = S.T.routes.rome, R = P.rr, at = id => S.T.routes.routes.find(r => r.n === rr.route).ev.indexOf(id), n = R.i, L = [word("Rome", 13)], v = rr.visitors; if (v.at.includes(R.e.id) && !S.telling.bare) L.push(word(v.w, 11, true), word(`(${v.ref})`, 10.4, true));
  M.set("rrome", {layer: "stops", o: 1, make: () => halo(rr.rome.px, 2.6, 3.8, INKS)}); const B = blockOf(L), q = toScreen(...rr.rome.px, P.cam), spot = q[0] - 8 - B.w >= 6 ? [-8, 4.5, -1] : [8, 4.5 - L.slice(1).reduce((h, l) => h + l.lh, 0), 1]; T.fixed = [setAt(rr.rome.px, B, ...spot, {key: "p:" + rr.rome.pid, pid: rr.rome.pid, name: L.map(l => l.runs[0].t).join(" "), alias: "rome"})]; T.dots = T.dots.concat([[...rr.rome.px, 4]]);
  if (n >= at(rr.cross[0]) && n <= at(rr.cross[1])) M.set("rrcross", {layer: "stops", o: 1, make: () => halo(rr.golgotha, 4.5, 6.1, CRIMSON)});
  if (R.paul) { M.set("rrput", {layer: "stops", o: 1, make: () => halo(rr.puteoli.px, 2, 3.2, INKS)}); M.set("rrpaule", {layer: "fire", o: .8, make: () => ({kind: "line", pts: rr.way, w: 4.6, color: rgba(PALE), u: 1})}); M.set("rrpaul", {layer: "tracks", o: 1, make: () => ({kind: "line", pts: rr.way, w: 2.4, dash: [.1, 4.5], color: rgba(ACTSC), u: 1})}); const B = blockOf([word("Puteoli", 13)]); T.fixed.push(setAt(rr.puteoli.px, B, ...(toScreen(...rr.puteoli.px, P.cam)[0] - 7.5 - B.w >= 6 ? [-7.5, 15.5, -1] : [7.5, 4.5, 1]), {key: "p:" + rr.puteoli.pid, pid: rr.puteoli.pid, name: "Puteoli"})); }
}
const ACTSC = "#5b2a86";

// ---- what stands on the map: P: {y, stop, moving, gone, trail, js, way, told, cam}
export const standing = P => P.stop >= 0 && !P.moving && !P.gone && S.dwelt(P.stop, P.y) && P.y < S.END && !S.fresh(P.y);
export function marksOf(P, opt) {
  const M = new Map(), y = P.y, z = P.cam.w / cam.cw, fr = S.fresh(y), I = S.T.israel; let T = {wake: [], jl: [], dots: []};
  if (P.trail && !fr) M.set("trail" + P.trail.id, {layer: "tracks", o: 1, make: () => ({kind: "line", pts: P.trail.pts, w: 2, dash: [5, 5], color: rgba(P.trail.c), u: 0, ends: (P.trail.ends || []).map(ringMark)}), u: 1});
  if (standing(P)) { const k = S.K[P.stop], c = S.cen(k.pts), r = radius(k), R = Math.max(r, 5 * z);
    M.set("isr" + P.stop, {layer: "discs", o: 1, grow: true, make: () => ({kind: "circle", x: c[0], y: c[1], mr: r, minr: 5, ...(k.camp ? {maxr: most(k)} : {}), fill: rgba(tintOf(k), Math.max(.3, Math.min(.6, .6 * Math.sqrt(A12 / (Math.PI * R * R)))))})});
    M.set("ring" + P.stop, {layer: "discs", o: 1, grow: true, make: () => ({kind: "circle", ...ringMark(k), stroke: rgba(lineOf(k)), dash: [5, 4]})}); }
  if (P.js >= 0 && fr && !S.inActs(y)) T = jesusMarks(P.js, M, P.jFrom); else if (P.way >= 0) T = wayMarks(P.way, M, P.wFrom); if (P.rr) romanMarks(P, M, T);
  if (!fr && opt.tribes && z <= 2.6) for (const a of I.allotment) if (a.d && S.allotOn(a, y)) pieces(a.d).forEach((pts, n) => M.set(`tb${a.tribe}.${n}`, {layer: "fire", o: .85, make: () => ({kind: "line", pts, w: 1.1, dash: [.1, 2.6], onMap: true, color: rgba(mix(ISRAEL_LAND, "#000000", .2)), u: 1})}));
  if (!fr && !P.close) for (const t of I.taken) if (S.takenOn(t, y, P.told)) M.set("tk" + t.eid + t.name, {layer: "fire", o: 1, make: () => ({kind: "circle", x: t.x, y: t.y, mr: 12.1, fill: rgba(ISRAEL_LAND, .52)})});
  if (!fr && !P.close && z <= 2.6) for (const open of [false, true]) { const L = I.levites.filter(t => t.open === open && S.leviteOn(t, y, P.told)); if (L.length) M.set("lv" + open + L.length, {layer: "fire", o: 1, make: () => ({kind: "tris", canvas: square.c ? square.c[+open] : (square.c = [square(false), square(true)])[+open], each(cb) { const z = 1 / scale(); for (const t of L) { const h = Math.max(3.2, 2.2 / z + 1.8) * 2 * 7.5 / 6.4; cb(t.x, t.y, h, h, 1); } }})}); }
  return {M, ...T};
}
export {figText};
