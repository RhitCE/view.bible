// map.js: the map itself. MapLibre draws the ground (small tiles, only those the screen shows), the peoples' areas and
// their borders; the overlay draws the names, lines and marks over them in the same frame. One camera moves it all.
import {Map as Engine, setWorkerUrl, setMaxParallelImageRequests} from "../../lib/maplibre-gl.mjs";
import {Overlay} from "./overlay.js";

const at = p => new URL(p, import.meta.url).href, ver = (import.meta.url.match(/\/app-(v\d+)\//) || [])[1];
setWorkerUrl(at("../../lib/maplibre-gl-worker.mjs")); setMaxParallelImageRequests(24);

export const SHEET = {x: -19712, y: -14336, side: 32768};    // the flat sheet the whole map lies on, in map px
export function lngLat(x, y) { const Y = (y - SHEET.y) / SHEET.side; return [(x - SHEET.x) / SHEET.side * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * Y))) * 180 / Math.PI]; }
const LAND = [755.91, 944.88];                               // the land's own window, map px
const RECT = {t: [-13417.32, -5102.36, 20409.4, 14362.2], o: [-2078.74, -2078.74, 7940, 4540], m: [-2078.74, -566.93, 3402.5, 3025], n: [-1322.84, 0, 2078.84, 1700.93], j: [268, 0, 389, 350], k: [246, 503, 334, 305], c: [348, 652, 40, 48]};   // j, k: Galilee and Jerusalem again, for their near views (tools/make_near.py): its ground cover, the heights as measured, the small streams
const SETS = ["t", "o", "m", "n", "j", "k", "c"], CLOSE = [.11, .2], BOX = {j: 1, k: 1}, NIGH = [.42, .6];      // NIGH: the nearer ground comes in between these shares of the land's own scale
const Z = {t: [0, 5], o: [2, 6], m: [3, 7], n: [4, 8], j: [6, 9], k: [6, 9], c: [10, 13]};   // c: Jerusalem and round it, for the views nearer still (tools/make_city_ground.py); CLOSE: the map px to a css px it comes in between
export const inNear = (x, y) => Object.keys(BOX).some(k => { const R = RECT[k]; return x > R[0] + 12 && x < R[0] + R[2] - 12 && y > R[1] + 12 && y < R[1] + R[3] - 12; });   // on the nearer ground
export const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export const cam = {x: 0, y: 0, w: 1000, cw: 1000, ch: 700, moving: false, free: 0, big: 1, figs: 0};   // the middle and the width of what is seen, map px; the map's box, css px; free: 1 while the reader has the map (hand.js), 0 while the story has; big: how many times their own size the letters and marks are drawn (on a phone, as the reader comes nearer)
export const overlay = new Overlay(cam);
let engine = null, views = null, el = null, ready = null;
const shapes = new Map(), strengths = new Map();             // the areas: their pictures put up as they are first needed
let areaInfo = {}, pulse = 0, pulseSet = new Set(), chosen = null;

export function start(node, story) {
  el = node; views = story.views; areaInfo = story.shapes; measure();
  const src = {}, lay = [{id: "paper", type: "background", paint: {"background-color": "#e4dac4"}}];
  for (const k of SETS) {
    const [x, y, w, h] = RECT[k], a = lngLat(x, y + h), b = lngLat(x + w, y);
    src["g_" + k] = {type: "raster", tiles: [at("../../img/ground/") + k + "/{z}/{x}/{y}.webp" + DRAWN], tileSize: tileSize(), minzoom: Z[k][0], maxzoom: Z[k][1], bounds: [a[0], a[1], b[0], b[1]]};
    if (!BOX[k] && k !== "c") lay.push({id: "g_" + k, type: "raster", source: "g_" + k, paint: {"raster-fade-duration": 0, "raster-opacity": 1, "raster-resampling": "linear"}});
  }
  src.borders = {type: "geojson", data: at("../../story/borders.json") + (ver ? "?" + ver : ""), promoteId: "sk", tolerance: .25, buffer: 32, maxzoom: 10};
  const line = (id, w, c, o, extra) => ({id, type: "line", source: "borders", layout: {"line-join": "round", "line-cap": "round"}, paint: {"line-color": c, "line-width": w, "line-opacity": o, ...extra}});
  const LAND = ["!", ["has", "shore"]];                      // no border along water: those runs are for the mark round a land the reader has chosen
  lay.push({id: "areas", type: "background", paint: {"background-opacity": 0}},
    ...Object.keys(BOX).map(k => ({id: "g_" + k, type: "raster", source: "g_" + k, paint: {"raster-fade-duration": 0, "raster-opacity": 0, "raster-resampling": "linear"}})), {id: "g_c", type: "raster", source: "g_c", paint: {"raster-fade-duration": 0, "raster-opacity": 0, "raster-resampling": "linear"}},   // over the lands' colours, under their borders
    line("chosen", 5, "#000000", ["case", ["boolean", ["feature-state", "chosen"], false], .45, 0], {"line-blur": 3}),
    {...line("pulse2", 7, ["get", "c"], ["*", .22, ["number", ["feature-state", "p"], 0]]), filter: LAND}, {...line("pulse1", 2.4, ["get", "c"], ["*", .7, ["number", ["feature-state", "p"], 0]]), filter: LAND},
    {...line("borders", 1.3, ["get", "c"], ["*", .9, ["number", ["feature-state", "o"], 0]], {"line-offset": ["number", ["get", "off"], 0]}), filter: LAND},   // (off: two lands that meet, their lines side by side)
    {id: "delta-rivers", type: "line", source: "deltarivers", layout: {"line-join": "round", "line-cap": "round"}, paint: {"line-color": "#98bccc", "line-width": ["get", "w"], "line-opacity": .78}},   // the Delta's branches, sharp over the yellow
    {id: "cover", type: "raster", source: "cover", paint: {"raster-fade-duration": 0, "raster-opacity": 0}});
  src.deltarivers = {type: "geojson", data: at("../../story/delta-rivers.json") + (ver ? "?" + ver : ""), tolerance: .2, maxzoom: 12};
  src.cover = coverSource();
  engine = new Engine({container: node, style: {version: 8, sources: src, layers: lay, transition: {duration: 0, delay: 0}}, center: [0, 0], zoom: 1, minZoom: -2, maxZoom: 14, interactive: false, attributionControl: false, renderWorldCopies: false,
    fadeDuration: 0, refreshExpiredTiles: false, cancelPendingTileRequestsWhileZooming: false, trackResize: false, maxPitch: 0, maxCanvasSize: [8192, 8192], pixelRatio: devicePixelRatio, transformRequest: piece, canvasContextAttributes: {antialias: false, alpha: false, powerPreference: "high-performance"}});
  engine.on("error", e => { const m = String(e.error && e.error.message || e.error || ""); if (!/404|AJAXError/.test(m)) console.error("map:", m); });
  ready = new Promise(done => engine.once("load", () => { engine.addLayer(overlay); groundRule(); done(); }));
  return ready;
}
const tileSize = () => Math.max(128, Math.round(512 / (devicePixelRatio * Math.SQRT2)));
const DRAWN = "?2";                                          // the ground as last drawn: counted up when its pieces change, so that no browser keeps the old ones
const asked = new Set(), piece = (url, type) => { if (type !== "Tile") return; asked.add(url); return {url, headers: {Accept: "*/*"}}; };   // a piece of the ground asked for with a header of its own is unpacked beside the page's work; without one the engine unpacks it in the page's own time and the movement waits
export const map = () => engine;

// ---- the map's box on the screen
export function measure() {
  const r = el.parentElement.getBoundingClientRect(), d = devicePixelRatio;
  const l = Math.ceil(r.left * d - .01) / d - r.left, t = Math.ceil(r.top * d - .01) / d - r.top;      // the picture's dots on the screen's dots
  Object.assign(el.style, {left: l + "px", top: t + "px", right: "auto", bottom: "auto", width: Math.max(50, Math.floor(r.width - l)) + "px", height: Math.max(50, Math.floor(r.height - t)) + "px"});
  const cw = Math.max(50, el.clientWidth); if (cam.free) cam.w *= cw / cam.cw; cam.cw = cw; cam.ch = Math.max(50, el.clientHeight);   // (the reader's own view keeps its scale in a box of another size)
}
export function resize() {
  measure(); if (!engine) return;
  if (engine.getPixelRatio() !== devicePixelRatio) engine.setPixelRatio(devicePixelRatio);
  engine.resize(); groundRule();
}
export const scale = () => cam.cw / (cam.w * cam.big);       // css px to a map px, by the letters' own size
export const shrunk = () => window.PHONE_DESK ? Math.max(1, Math.min(2.6, innerWidth / (innerWidth > innerHeight ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height)))) : 1;   // how many times the page is made smaller to fit a phone
export const toScreen = (x, y, c = cam) => [(x - c.x) * cam.cw / c.w + cam.cw / 2, (y - c.y) * cam.cw / c.w + cam.ch / 2];
export const toMap = (sx, sy, c = cam) => [(sx - cam.cw / 2) * c.w / cam.cw + c.x, (sy - cam.ch / 2) * c.w / cam.cw + c.y];

// ---- the ground: which of its four drawings shows at which scale
const zRef = () => Math.max(LAND[0] / cam.cw, LAND[1] / cam.ch);
const ovZ = () => { const r = views.overview.rect; return Math.max(r[2] / cam.cw, r[3] / Math.max(cam.ch, 50)); };
export const refs = () => ({z: zRef(), o: ovZ()});              // the scales the drawings change at: the land's own view, the overview's
export function grounds(c = cam) {                           // each drawing's strength for a camera
  const z = c.w / cam.cw / zRef(), s = c.w / cam.cw / ovZ(), h = c.w * cam.ch / cam.cw, O = RECT.o, e = 113.39;
  const beyond = c.x - c.w / 2 < O[0] + e || c.y - h / 2 < O[1] + e || c.x + c.w / 2 > O[0] + O[2] - e || c.y + h / 2 > O[1] + O[3] - e;
  return {t: beyond ? 1 : smooth(1.3, 1.45, s), o: 1 - smooth(1.45, 1.6, s), m: 1 - smooth(2.6, 3.1, z), n: 1 - smooth(1.6, 2.1, z)};
}
const zoomOf = z => Math.log2(64 / z);                       // the engine's zoom for z map px to a css px
const since = k => k === "t" ? 0 : k === "c" ? zoomOf(CLOSE[1] * 1.01) : Math.max(0, zoomOf(k === "o" ? 1.62 * ovZ() : (k === "m" ? 3.15 : k === "n" ? 2.15 : NIGH[1] + .01) * zRef()));   // the engine's zoom a drawing comes in at
function groundRule() {
  if (!engine || !engine.getLayer("g_t")) return;
  const curve = (f, a, b, r) => { const e = ["interpolate", ["linear"], ["zoom"]], n = 8, S = []; for (let i = 0; i <= n; i++) { const s = a + (b - a) * i / n; S.push([zoomOf(s * r), f(s)]); } for (const [z, v] of S.reverse()) e.push(z, v); return e; };
  const o = curve(s => 1 - smooth(1.45, 1.6, s), 1.45, 1.6, ovZ()), m = curve(s => 1 - smooth(2.6, 3.1, s), 2.6, 3.1, zRef()), n = curve(s => 1 - smooth(1.6, 2.1, s), 1.6, 2.1, zRef()), j = curve(s => 1 - smooth(NIGH[0], NIGH[1], s), NIGH[0], NIGH[1], zRef());
  engine.setPaintProperty("g_o", "raster-opacity", o); engine.setPaintProperty("g_m", "raster-opacity", m); engine.setPaintProperty("g_n", "raster-opacity", n); for (const k in BOX) engine.setPaintProperty("g_" + k, "raster-opacity", j); engine.setPaintProperty("g_c", "raster-opacity", curve(s => 1 - smooth(CLOSE[0], CLOSE[1], s), CLOSE[0], CLOSE[1], 1));
  for (const k of SETS.slice(1)) engine.setLayerZoomRange("g_" + k, since(k), 24);
}

// ---- the camera
const LEVELS = [.5, .5833333, .7, .8333333, 1, 1.2, 1.4, 1.6666667, 2, 2.3333333, 2.8, 3.3333333, 4], DOTS = {t: 10, o: 5, m: 2.5, n: 1};
function sharp(cx, cy, w) {                                  // a resting view stands at one of the map's own scales (at most a fifth wider)
  const d = devicePixelRatio, op = grounds({x: cx, y: cy, w, cw: cam.cw}); let k = null;
  for (const j of ["t", "o", "m", "n"]) { const R = RECT[j]; if (op[j] >= .999 && cx >= R[0] && cx <= R[0] + R[2] && cy >= R[1] && cy <= R[1] + R[3]) k = j; }
  if (!k) return null; const need = d * cam.cw / w, D = LEVELS.map(p => p / DOTS[k]).filter(v => v <= need * (1 + 1e-9)).pop(); return D && need / D <= 1.25 ? d * cam.cw / D : null;
}
export function fit(r) {                                     // the camera that holds a view, kept on the ground
  const cw = cam.cw, ch = cam.ch, H = Math.max(ch, 50), World = views.world.rect, V = views.overview.rect;
  let w = Math.max(r[2] / cw, r[3] / H) * cw;
  if (r.wide) w = Math.max(w, r.wide * cw);
  let lim = Infinity;
  if (r.inside) { lim = Math.min(World[2], World[3] * cw / H); w = Math.min(w, lim); }
  if (ch > cw * 1.5 && r[3] <= World[3]) { lim = Math.min(lim, World[3] * cw / ch); w = Math.min(w, lim); }
  const D = sharp(r[0] + r[2] / 2, r[1] + r[3] / 2, w); if (D && D <= lim + 1e-6) w = D;
  const h = w * ch / cw, within = r[0] >= V[0] - 1 && r[1] >= V[1] - 1 && r[0] + r[2] <= V[0] + V[2] + 1 && r[1] + r[3] <= V[1] + V[3] + 1, O = within ? V : World;
  const keep = (c, half, lo, len) => len >= 2 * half ? Math.min(Math.max(c, lo + half), lo + len - half) : c, T = within && h > V[3] + 1 ? World : O, U = within && w > V[2] + 1 ? World : O, z = w / cw, my = r[1] + r[3] / 2;
  return {x: keep(r[0] + r[2] / 2, w / 2, U[0], U[2]), y: h <= T[3] ? keep(my, h / 2, T[1], T[3]) : keep(my, h / 2 - .01, T[1], T[3]), w};
}
// the reader's own camera: always on the ground, no wider than the whole map, no nearer than twice what its ground is drawn for; past the edge of a finer drawing that limit eases out to the next one's
const FINE = {t: .5, o: 1, m: 2, n: 4}, EASE = 240;          // each drawing's dots to a map px; map px
export const closer = {on: () => false};                      // does the city stand, to be seen nearer than the land
function nearest(x, y) {
  const at = k => devicePixelRatio / shrunk() * cam.cw / (2 * FINE[k]); let w = at("t");
  for (const k of ["o", "m", "n"]) { const R = RECT[k], d = Math.hypot(Math.max(R[0] - x, 0, x - R[0] - R[2]), Math.max(R[1] - y, 0, y - R[1] - R[3])); if (d < EASE) w = at(k) * Math.pow(w / at(k), smooth(0, EASE, d)); }
  if (closer.on()) { const R = RECT.c, v = cam.cw / (110 * shrunk()), d = Math.hypot(Math.max(R[0] + 9 - x, 0, x - R[0] - R[2] + 9), Math.max(R[1] + 9 - y, 0, y - R[1] - R[3] + 9)); if (d < 12) w = v * Math.pow(w / v, smooth(0, 12, d)); }   // the city: twenty times nearer
  return w;
}
export function keep(c, w0 = Infinity) {                     // w0: the width of the story's own view, never too near
  const R = views.world.rect, w = Math.min(Math.max(c.w, Math.min(w0, nearest(c.x, c.y))), fit(Object.assign([...views.nations.rect], {inside: true})).w), z = w / cam.cw, h = cam.ch / 2 * z, on = (v, lo, hi) => lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v));
  return {x: on(c.x, R[0] + w / 2, R[0] + R[2] - w / 2), y: on(c.y, R[1] + h, R[1] + R[3] - h), w};
}
const beyondSheet = c => { const R = views.world.rect, h = c.w * cam.ch / cam.cw, e = c.w / cam.cw; return c.x - c.w / 2 < R[0] - e || c.x + c.w / 2 > R[0] + R[2] + e || c.y - h / 2 < R[1] - e || c.y + h / 2 > R[1] + R[3] + e; };
export function flight(a, b) {                               // the way between two cameras; one that would pass over the sheet's edge goes straight, as the opening's way in does
  const f = arc(a, b); if (beyondSheet(a) || beyondSheet(b)) return f; for (let i = 1; i < 40; i++) if (beyondSheet(f(i / 40))) return straight(a, b); return f;
}
function arc(a, b) {                                         // out, across and in, as one even motion
  const rho = Math.SQRT2, dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy, w0 = a.w, w1 = b.w; let f, S;
  if (d2 < 1e-6) { S = Math.log(w1 / w0) / rho; f = t => ({x: a.x + t * dx, y: a.y + t * dy, w: w0 * Math.exp(rho * t * S)}); }
  else { const d1 = Math.sqrt(d2), b0 = (w1 * w1 - w0 * w0 + 4 * d2) / (4 * w0 * d1), b1 = (w1 * w1 - w0 * w0 - 4 * d2) / (4 * w1 * d1), r0 = Math.log(Math.sqrt(b0 * b0 + 1) - b0), r1 = Math.log(Math.sqrt(b1 * b1 + 1) - b1);
    S = (r1 - r0) / rho; const c0 = Math.cosh(r0), s0 = Math.sinh(r0);
    f = t => { const s = t * S, u = w0 / (2 * d1) * (c0 * Math.tanh(rho * s + r0) - s0); return {x: a.x + u * dx, y: a.y + u * dy, w: w0 * c0 / Math.cosh(rho * s + r0)}; }; }
  f.ms = Math.abs(S) * 1000; return f;
}
export function straight(a, b) { const f = t => { const w = a.w * Math.pow(b.w / a.w, t), q = Math.abs(a.w - b.w) < 1e-6 ? t : (a.w - w) / (a.w - b.w); return {x: a.x + (b.x - a.x) * q, y: a.y + (b.y - a.y) * q, w}; }; f.ms = Math.abs(Math.log(b.w / a.w)) / Math.SQRT2 * 1000; return f; }
let moved = -1e9; const HOLD = 2000, GO = 600;               // the figures of OpenBible under the names: shown for two seconds after the map has moved, then they fade (12/30/2026)
export function setCam(c) { if (c.x !== cam.x || c.y !== cam.y || c.w !== cam.w) moved = performance.now(); cam.x = c.x; cam.y = c.y; cam.w = c.w; }
export function figures(dt) { const t = performance.now() - moved, was = cam.figs; cam.figs = t < HOLD ? Math.min(1, was + dt / 200) : Math.min(was, Math.max(0, 1 - (t - HOLD) / GO)); return cam.figs !== was; }
let last = "", eased = false;
export function draw() {                                     // one frame: the camera set, everything drawn at once
  if (!engine || !overlay.gl) return;
  if (cam.moving !== eased) { eased = cam.moving; setMaxParallelImageRequests(eased ? cam.free ? 8 : 4 : 24); }   // while the map moves its ground comes in a few pieces at a time
  const k = cam.x + " " + cam.y + " " + cam.w; if (k !== last) { last = k; engine.jumpTo({center: lngLat(cam.x, cam.y), zoom: zoomOf(cam.w / cam.cw)}); }
  engine.redraw();
}
// the ground called for ahead of its time, a few pieces at once, so it is there when the map comes to it: of a view, and of all a flight passes over on its way
let want = [], busy = 0;
export function ahead(c) {
  const z = zoomOf(c.w / cam.cw), w2 = c.w / 2, h2 = w2 * cam.ch / cam.cw;
  for (const k of SETS) { if (z < since(k)) continue; const Q = Math.max(Z[k][0], Math.min(Z[k][1], Math.round(z + Math.log2(512 / tileSize())))), side = SHEET.side / 2 ** Q, [x, y, w, h] = RECT[k], X = v => Math.floor((v - SHEET.x) / side), Y = v => Math.floor((v - SHEET.y) / side), base = at("../../img/ground/") + k + "/" + Q + "/";
    const i0 = X(Math.max(c.x - w2, x)), i1 = X(Math.min(c.x + w2, x + w) - .01), j0 = Y(Math.max(c.y - h2, y)), j1 = Y(Math.min(c.y + h2, y + h) - .01);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const u = base + i + "/" + j + ".webp" + DRAWN; if (!asked.has(u)) { asked.add(u); want.push(u); } } }
  call();
}
function call() { while (busy < 8 && want.length) { const u = want.shift(); busy++; fetch(u, {priority: "low"}).then(r => r.blob()).catch(() => asked.delete(u)).then(() => { busy--; call(); }); } }
export function along(f, n = 60) { for (let i = 1; i <= n; i++) ahead(f(i / n)); }
export function forget() { for (const u of want) asked.delete(u); want = []; }   // what is still to be called for, let go: the story goes another way
export const settled = () => new Promise(done => { if (!engine) return done(); const ok = () => { engine.off("idle", ok); clearTimeout(t); done(); }, t = setTimeout(ok, 6000); engine.on("idle", ok); engine.triggerRepaint(); });

// ---- the corner of the widest ground that holds no drawing (the far north-east): soft paper over it while the map opens on the whole world
const BLANK = [2983, -3822, 5623, -1902];
function coverSource() {
  const w = 384, h = 280, c = document.createElement("canvas"), g = c.getContext("2d"), k = Math.SQRT2 / .65, rx = (BLANK[2] - BLANK[0]) / 2 * k, ry = (BLANK[3] - BLANK[1]) / 2 * k, x = (BLANK[0] + BLANK[2]) / 2, y = (BLANK[1] + BLANK[3]) / 2; c.width = w; c.height = h;
  g.scale(w / 2, h / 2); const f = g.createRadialGradient(1, 1, 0, 1, 1, 1); for (const [at, o] of [[0, 1], [.55, 1], [.72, .8], [1, 0]]) f.addColorStop(at, `rgba(244,236,218,${o})`); g.fillStyle = f; g.fillRect(0, 0, 2, 2);
  return {type: "image", url: c.toDataURL("image/png"), coordinates: [lngLat(x - rx, y - ry), lngLat(x + rx, y - ry), lngLat(x + rx, y + ry), lngLat(x - rx, y + ry)]};
}
export const cover = {o: 0, hand: 0, now: 0};                // hand: laid there while the reader has the map
export function setCover(o = cover.o) { cover.o = o; const v = Math.max(o, cover.hand); if (v === cover.now) return; cover.now = v; engine.setPaintProperty("cover", "raster-opacity", v, {validate: false}); }
export const blankSeen = c => { const h = c.w * cam.ch / cam.cw; return c.x - c.w / 2 < BLANK[2] && c.x + c.w / 2 > BLANK[0] && c.y - h / 2 < BLANK[3] && c.y + h / 2 > BLANK[1]; };

// ---- the peoples' areas: each its own soft picture and its border, its strength set by the clock
export function needShape(sk) {
  if (shapes.has(sk)) return; const s = areaInfo[sk]; if (!s) return; const all = Object.keys(areaInfo), over = all.slice(all.indexOf(sk) + 1).find(k => shapes.has(k)); shapes.set(sk, true);   // each in its own place among the others, whenever it comes
  for (const [id, f, [x, y, w, h]] of [["a_" + sk, sk, s.img], ...(s.near ? [["n_" + sk, sk + "-near", s.near]] : [])]) {   // near: the part of it that has small lands standing in it, on a finer picture of its own
    engine.addSource(id, {type: "image", url: at("../../img/areas/") + f + ".webp" + (s.v ? "?" + s.v : ""), coordinates: [lngLat(x, y), lngLat(x + w, y), lngLat(x + w, y + h), lngLat(x, y + h)]});
    engine.addLayer({id, type: "raster", source: id, paint: {"raster-fade-duration": 0, "raster-opacity": strengths.get(sk) || 0}}, over ? "a_" + over : "areas"); }
}
export function setShape(sk, o) {
  if (strengths.get(sk) === o) return; strengths.set(sk, o); if (o > 0) needShape(sk);
  for (const id of ["a_" + sk, "n_" + sk]) if (engine.getLayer(id)) engine.setPaintProperty(id, "raster-opacity", o, {validate: false});
  engine.setFeatureState({source: "borders", id: sk}, {o});
}
export const shapeNow = sk => strengths.get(sk) || 0;
export function setPulse(set, v) {                           // an outline not sure of its place breathes softly
  for (const sk of pulseSet) if (!set.has(sk)) engine.setFeatureState({source: "borders", id: sk}, {p: 0});
  pulseSet = new Set(set); pulse = v; for (const sk of set) engine.setFeatureState({source: "borders", id: sk}, {p: v * (strengths.get(sk) || 0)});
}
export function choose(sk) {
  if (chosen) engine.setFeatureState({source: "borders", id: chosen}, {chosen: false});
  chosen = sk || null; if (chosen) engine.setFeatureState({source: "borders", id: chosen}, {chosen: true});
}

// ---- land or water at a point
const wet = [];
export async function loadWater() {
  const W = await (await fetch(at("../../story/water.json"))).json();
  await Promise.all(Object.entries(W).map(async ([k, v]) => { const im = new Image(); im.src = at(`../../story/water-${k}.png`); await im.decode(); const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight;
    const x = c.getContext("2d", {willReadFrequently: true}); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data, b = new Uint8Array(c.width * c.height); for (let i = 0; i < b.length; i++) b[i] = d[i * 4] > 127 ? 1 : 0;
    wet.push({r: v.rect, f: v.f, w: c.width, h: c.height, b}); }));
  wet.sort((a, b) => a.f - b.f); await loadQuiet();
}
// how light the ground is at a point, and how much it varies there, in the drawing seen at a camera (story/quiet.json, made by tools/make_quiet.py)
const calm = [], GROUNDS = ["t", "o", "m", "n", "j", "k"];
async function loadQuiet() {
  try { const q = ver ? "?" + ver : "", W = await (await fetch(at("../../story/quiet.json" + q))).json();
    await Promise.all(Object.entries(W).map(async ([k, v]) => { const im = new Image(); im.src = at(`../../story/quiet-${k}.png${q}`); await im.decode(); const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext("2d", {willReadFrequently: true}); x.drawImage(im, 0, 0); calm.push({...v, n: GROUNDS.indexOf(k), k, w: c.width, h: c.height, d: x.getImageData(0, 0, c.width, c.height).data}); }));
    calm.sort((a, b) => b.n - a.n); } catch (e) { console.error(e); }   // (without it every name stands as on quiet ground)
}
export function quiet(x, y, c) {
  const op = grounds(c), near = 1 - smooth(NIGH[0], NIGH[1], c.w / c.cw / zRef()); if (c.w / c.cw < CLOSE[0]) return null;
  for (const Q of calm) { const r = Q.rect, o = Q.k === "j" || Q.k === "k" ? near : op[Q.k]; if (o < .5 || x < r[0] || y < r[1] || x > r[0] + r[2] || y > r[1] + r[3]) continue; const i = Math.floor((x - Q.x) / Q.f), j = Math.floor((y - Q.y) / Q.f); if (i < 0 || j < 0 || i >= Q.w || j >= Q.h) continue; const n = (j * Q.w + i) * 4; if (!Q.d[n]) continue; return [Q.d[n] / 2.5, Q.d[n + 1] / 5]; } return null;
}
export function isWater(x, y) {
  for (const W of wet) { const i = Math.floor((x - W.r[0]) / W.f), j = Math.floor((y - W.r[1]) / W.f); if (i >= 0 && j >= 0 && i < W.w && j < W.h) return W.b[j * W.w + i] === 1; }
  return false;
}
