// clock.js: the one clock. Every movement on the map (a line, a flight, a fade, the year's run) is laid on it ahead of its
// time and runs on it; Pause stops it, and Slower and Faster change its pace. Each step begins where the last one ends, to
// the moment, and is made ready while the one before it still runs, so nothing waits and nothing skips.
import {overlay, cam, draw, setCam, figures} from "./map.js";
const G = window.gsap; G.config({nullTargetWarn: false}); G.ticker.lagSmoothing(0);
export const clock = {t: 0, rate: 1, on: true, end: 0, idle: true, slow: 0};
let line = null, holds = [], dirty = true, ready = [], source = null, done = true, onRest = null, last = 0, AHEAD = 3, tail = 0;   // tail: when the last movement laid is over
export const touch = () => { dirty = true; };
function open() { if (line) line.kill(); line = G.timeline({paused: true, autoRemoveChildren: true}); line.to({}, {duration: 1e6}, 0); line.time(clock.t / 1000); }

export class Beat {                                          // one step: what moves, from when, for how long (ms from its start)
  constructor(len = 0) { this.ops = []; this.len = len; this.mark = null; this.rate = clock.rate; this.holds = []; }
  to(o, vars, at, ms, ease = "sine.inOut") { this.ops.push([Math.max(0, at), o, vars, ms, ease]); return this; }
  call(fn, at = 0) { this.ops.push([Math.max(0, at), fn]); return this; }
  show(layer, a, at = 0, ms = 220, o = 1) { overlay.ready(a); this.call(() => { a.o = a.o > 0 && overlay.L[layer].has(a) ? a.o : 0; overlay.add(layer, a); }, at); return this.to(a, {o}, at, ms, "sine.out"); }
  hide(a, at = 0, ms = 300) { this.to(a, {o: 0}, at, ms, "sine.in"); return this.call(() => overlay.remove(a), at + ms); }
  own(at, ms) { this.holds.push([at, ms]); return this; }    // a movement keeps the pace it was set out at: a change of speed under way neither hurries it nor drags it
  fly(f, end, at, ms) { this.own(at, ms); const p = {u: 0}; this.call(() => { cam.moving = true; }, at); this.ops.push([at, p, {u: 1, onUpdate: () => setCam(f(p.u))}, ms, "power1.inOut"]); return this.call(() => { setCam(end); cam.moving = false; touch(); }, at + ms); }
  until(t) { this.len = Math.max(this.len, t); return this; }
}
function lay(b) {
  const start = clock.end; clock.end = start + b.len; for (const [at, ms] of b.holds) holds.push([start + at, start + at + ms, b.rate]); if (b.mark) line.call(b.mark, null, start / 1000);
  for (const [at, o, vars, ms, ease] of b.ops) { const t = (start + at) / 1000; tail = Math.max(tail, start + at + (ms || 0)); if (typeof o === "function") line.call(safe(o), null, t); else { const up = vars.onUpdate; line.to(o, {...vars, duration: Math.max(.001, ms / 1000), ease, overwrite: "auto", onUpdate: up ? () => { up(); dirty = true; } : touch}, t); } }
}
const safe = f => () => { try { f(); } catch (e) { console.error(e); } dirty = true; };
export function run(gen, rest) { source = gen; done = !gen; ready = []; onRest = rest || null; clock.end = clock.t; clock.idle = !gen; }   // a story to tell from now on
export function stop() { source = null; done = true; ready = []; onRest = null; clock.end = tail = clock.t; clock.idle = true; holds = []; open(); }        // everything under way let go where it stands
export const pending = () => ready.length;
export function finish() {                                   // all of it done at once, and the clock at rest (the reader takes the map while it flies to a year)
  const f = onRest; onRest = null; while (!done) { let r; try { r = source.next(); } catch (e) { console.error(e); break; } if (r.done) break; if (r.value) ready.push(r.value); } done = true;
  clock.end = Math.max(clock.end, clock.t); for (const b of ready.splice(0)) lay(b); clock.t = clock.end = Math.max(clock.end, tail) + 1; line.time(clock.t / 1000); clock.idle = true; if (f) f(); dirty = true;
}
function feed(ms, n = AHEAD) {                               // the steps to come made ready, a little in each frame
  const t0 = performance.now(); while (!done && ready.length < n) { let r; try { r = source.next(); } catch (e) { console.error(e); done = true; break; } if (r.done) { done = true; break; } if (r.value) ready.push(r.value); if (performance.now() - t0 > ms) break; }
}
function tick(now) {
  requestAnimationFrame(tick); const dt = Math.min(50, Math.max(0, now - last)); last = now;
  if (clock.on && !clock.idle) {
    while (holds.length && holds[0][1] <= clock.t) holds.shift(); const own = holds.find(h => clock.t >= h[0] && clock.t < h[1]), t1 = clock.t + dt * (own ? own[2] : clock.rate);
    if (t1 >= clock.end && !ready.length && !done) feed(10, 1);
    if (clock.end < clock.t) clock.end = clock.t;
    while (ready.length && t1 >= clock.end) lay(ready.shift());
    if (done && !ready.length && t1 >= clock.end) { clock.t = t1; line.time(t1 / 1000); clock.idle = t1 >= tail; const f = onRest; onRest = null; if (f) f(); }   // (the last fades run out before the clock rests)
    else { clock.t = t1; line.time(t1 / 1000); }
  }
  if (figures(dt)) dirty = true; if (dirty) { dirty = false; draw(); }
  feed(cam.moving ? 3 : clock.end - clock.t < 600 ? 9 : 5);
}
export function start() { open(); requestAnimationFrame(t => { last = t; tick(t); }); }
// what the reader's own hand sets off (a click's blink, a card, the key's fading) runs beside the story, on GSAP's own time, and on through a pause
export const free = (o, {done, ...vars}, ms, ease = "sine.inOut", delay = 0) => G.to(o, {...vars, duration: ms / 1000, delay: delay / 1000, ease, overwrite: "auto", onUpdate: touch, onComplete: () => { if (done) done(); touch(); }});
export const onClock = (fn, ms) => line && line.call(safe(fn), null, (clock.t + ms) / 1000);   // on the story's own clock: held by a pause, gone with a new story
export const later = (fn, ms) => G.delayedCall(ms / 1000, () => { fn(); touch(); });
