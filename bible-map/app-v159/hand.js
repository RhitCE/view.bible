// hand.js: the map in the reader's own hand: dragged, brought nearer or farther with the wheel, two fingers, a double click or
// the keys. The story is held while they look about, and the names are placed again where the map comes to rest (score.js).
import * as T from "./score.js";
import * as ui from "./panels.js";
import {cam, toMap} from "./map.js";
const map = ui.$("map"), box = ui.$("mapbox"), card = ui.$("gcard"), at = e => { const r = map.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const about = (q, s, w) => ({x: q[0] - (s[0] - cam.cw / 2) * w / cam.cw, y: q[1] - (s[1] - cam.ch / 2) * w / cam.cw, w});   // the view that has the map's point q at the screen's point s
const view = window.visualViewport, near = () => !!view && view.width < innerWidth * .95;   // the page itself brought nearer on a phone: its own fingers move it, not the map

// ---- the movement: what the map is on its way to (goal), or runs on after it is let go (glide); at rest its names are placed
let goal = null, glide = null, last = 0, running = false, timer = 0;
const rest = () => { clearTimeout(timer); timer = setTimeout(() => goal || glide ? rest() : T.place(), 140); }, take = () => { if (!card.hidden) ui.cardOff(); T.grab(); rest(); };   // (an open card gives the map back to the hand)
function go(c) { T.roam(c); rest(); }
function zoom(q, s, w) { const c = about(q, s, w), k = T.limit(c).w; go(Math.abs(k / w - 1) > 1e-6 ? about(q, s, k) : c); }
function step(now) {
  const dt = Math.min(50, Math.max(1, now - last)), k = 1 - Math.exp(-dt / 70), x = cam.x, y = cam.y, w = cam.w; last = now; if (!T.roaming()) goal = glide = null;   // (the story has the map again)
  if (goal && goal.q) { const r = Math.log(goal.w / w), end = Math.abs(r) < .002; zoom(goal.q, goal.s, end ? goal.w : w * Math.exp(r * k)); if (end || Math.abs(cam.w / w - 1) < 1e-6) goal = null; }
  else if (goal) { const dx = goal.x - x, dy = goal.y - y, end = Math.hypot(dx, dy) < w / cam.cw * .5; go({x: x + dx * (end ? 1 : k), y: y + dy * (end ? 1 : k), w}); if (end || (cam.x === x && cam.y === y)) goal = null; }
  else if (glide) { go({x: x - glide[0] * dt * w / cam.cw, y: y - glide[1] * dt * w / cam.cw, w}); const f = Math.exp(-dt / 230); glide = [glide[0] * f, glide[1] * f]; if (Math.hypot(...glide) < .02 || (cam.x === x && cam.y === y)) glide = null; }
  if (goal || glide) requestAnimationFrame(step); else running = false;
}
function run() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(step); } }
function nearer(s, f) {                                      // the map f times as wide about a point of the screen
  take(); glide = null; const w = T.limit({x: cam.x, y: cam.y, w: (goal && goal.q ? goal.w : cam.w) * f}).w, q = toMap(s[0], s[1]); if (T.opt.still) { goal = null; zoom(q, s, w); } else { goal = {q, s, w}; run(); }
}

// ---- the mouse and the fingers: one drags the map, two bring it nearer or farther
const P = new Map(); let drag = null, pinch = null, path = [], moved = false, tap = null;
const mid = () => { const [a, b] = [...P.values()]; return {s: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d: Math.max(10, Math.hypot(a[0] - b[0], a[1] - b[1]))}; };
const hold = id => { try { map.setPointerCapture(id); } catch {} };
map.addEventListener("pointerdown", e => {
  if ((e.pointerType === "mouse" && e.button) || P.size > 1 || (e.pointerType === "touch" && near())) return; const s = at(e); if (!P.size) moved = !!glide; goal = glide = null; P.set(e.pointerId, s); path = [];
  if (P.size === 1) drag = {id: e.pointerId, s, q: null, far: e.pointerType === "mouse" ? 4 : 8}; else { take(); const m = mid(); pinch = {d: m.d, w: cam.w, q: toMap(m.s[0], m.s[1])}; drag = null; moved = true; for (const id of P.keys()) hold(id); }
});
map.addEventListener("pointermove", e => {
  if (!P.has(e.pointerId)) return; if (e.pointerType === "mouse" && !(e.buttons & 1)) return up(e);   // (its button was let go off the map)
  const s = at(e); P.set(e.pointerId, s);
  if (pinch) { const m = mid(); if (!T.roaming()) { take(); pinch = {d: m.d, w: cam.w, q: toMap(m.s[0], m.s[1])}; } zoom(pinch.q, m.s, pinch.w * pinch.d / m.d); return; }
  if (!drag || (!drag.q && Math.hypot(s[0] - drag.s[0], s[1] - drag.s[1]) < drag.far)) return;
  if (!drag.q || !T.roaming()) { take(); drag.q = toMap(s[0], s[1]); moved = true; hold(drag.id); map.classList.add("going"); }
  go(about(drag.q, s, cam.w)); path.push([e.timeStamp, ...s]); while (e.timeStamp - path[0][0] > 90) path.shift();
});
function up(e) {
  if (!P.has(e.pointerId)) return; const s = P.get(e.pointerId); P.delete(e.pointerId); if (pinch) { pinch = null; const r = [...P][0]; drag = r ? {id: r[0], s: r[1], q: toMap(r[1][0], r[1][1]), far: 0} : null; path = []; return; }
  const a = path[0], b = path[path.length - 1], dt = a ? b[0] - a[0] : 0; if (drag && drag.q && dt > 15 && e.type === "pointerup" && e.timeStamp - b[0] < 60 && !T.opt.still) { const v = [(b[1] - a[1]) / dt, (b[2] - a[2]) / dt]; const s = Math.hypot(...v), k = Math.min(1, 1.8 / s); if (s > .15) { glide = [v[0] * k, v[1] * k]; run(); } }   // let go on the move, it runs on a little
  if (drag && !drag.q && !moved && e.type === "pointerup") { if (tap && e.timeStamp - tap.t < 320 && Math.hypot(s[0] - tap.s[0], s[1] - tap.s[1]) < 24) { tap = null; moved = true; nearer(s, .5); } else { tap = {t: e.timeStamp, s}; card.style.pointerEvents = "none"; setTimeout(() => { card.style.pointerEvents = ""; }, 340); } }   // (a card opened by the first tap lets the second through to the map)
  drag = null; map.classList.remove("going");
}
map.addEventListener("pointerup", up); map.addEventListener("pointercancel", up);
box.addEventListener("click", e => { if (moved && map.contains(e.target)) { e.stopPropagation(); e.preventDefault(); } moved = false; }, true);   // the click that ends a drag chooses nothing
map.addEventListener("wheel", e => { e.preventDefault(); const d = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1); if (d) nearer(at(e), Math.exp(Math.max(-240, Math.min(240, d)) * (e.ctrlKey ? .01 : .0025))); }, {passive: false});
let hand = null; for (const n of ["gesturestart", "gesturechange", "gestureend"]) map.addEventListener(n, e => { if (near()) return; e.preventDefault(); if (P.size) return; if (n === "gesturestart") { take(); const s = at(e); hand = {s, w: cam.w, q: toMap(s[0], s[1])}; } else if (hand && T.roaming()) zoom(hand.q, hand.s, hand.w / e.scale); });   // two fingers on a Mac's pad, in Safari
if (view) view.addEventListener("resize", () => { map.style.touchAction = near() ? "auto" : ""; });

// ---- the keys: + and - nearer and farther, an arrow with Shift that way
document.addEventListener("keydown", e => {
  const tag = (e.target.tagName || "").toLowerCase(); if ((tag === "input" && e.target.type !== "range") || tag === "select" || tag === "textarea" || e.altKey || e.ctrlKey || e.metaKey || !ui.$("htsDim").hidden || !ui.$("sbx").hidden) return;
  const way = e.shiftKey && {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}[e.key], f = {"+": 1 / 1.5, "=": 1 / 1.5, "-": 1.5, "_": 1.5}[e.key]; if (!way && !f) return; e.preventDefault(); e.stopPropagation();
  if (f) return nearer([cam.cw / 2, cam.ch / 2], f); take(); glide = null; const from = goal && !goal.q ? goal : cam, d = cam.w * Math.min(1, cam.ch / cam.cw) * .3, c = T.limit({x: from.x + way[0] * d, y: from.y + way[1] * d, w: cam.w}); if (T.opt.still) go(c); else { goal = {x: c.x, y: c.y}; run(); }
}, true);
export function start() {}
