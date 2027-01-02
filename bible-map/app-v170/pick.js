// pick.js: what lies under the pointer, and what a click opens. A place called out stays, underlined, while it is chosen.
import * as S from "./story.js";
import * as N from "./names.js";
import * as T from "./score.js";
import * as C from "./clock.js";
import * as ui from "./panels.js";
import {cam, overlay, toMap, toScreen, scale, getPeek} from "./map.js";
import {inRings} from "./field.js";
import {radius, tintOf} from "./tracks.js";
const map = document.getElementById("map"), tip = document.getElementById("tip"), esc = ui.esc, inBox = (b, x, y, m = 0) => x >= b[0] - m && x <= b[2] + m && y >= b[1] - m && y <= b[3] + m;
const boxOf = it => { const p = toScreen(it.P[0], it.P[1]).map(v => v / cam.big); return {p, b: N.shift(it.rb, p), all: it.boxes ? it.boxes.map(v => [v[0] - it.b[0] + it.rb[0] + p[0], v[1] - it.b[1] + it.rb[1] + p[1], v[2] - it.b[0] + it.rb[0] + p[0], v[3] - it.b[1] + it.rb[1] + p[1]]) : null}; };
const shown = o => o.item && o.o * (o.give ?? 1) * (o.hush ?? 1) > .4;

export function under(e) {                                   // the first that answers, from the top down
  const r = map.getBoundingClientRect(), x = (e.clientX - r.left) / cam.big, y = (e.clientY - r.top) / cam.big, u = {items: []}, Y = T.here.y, z = 1 / scale(), I = S.T.israel; const q = toMap(x * cam.big, y * cam.big), near = (px, d) => px && Math.hypot((px[0] - q[0]) / z, (px[1] - q[1]) / z) <= d, told = T.here.told || new Set();
  for (const o of overlay.L.labels) if (shown(o) && (o.role === "call" || o.role === "pin" || o.item.kind === "stop") && inBox(boxOf(o.item).b, x, y, 2)) u.co = o;
  if (T.here.js >= 0) { let m = 9; for (const o of overlay.L.stops) if (/^js/.test(o.key || "") && o.o > .05) { const d = Math.hypot((o.x - q[0]) / z, (o.y - q[1]) / z); if (d < m) { m = d; u.stop = [...S.JS.slice(0, T.here.js + 1)].reverse().find(s => s.pid === o.key.slice(2)); } } for (const o of overlay.L.labels) if (shown(o) && o.item.kind === "jname" && o.item.s && inBox(boxOf(o.item).b, x, y, 2)) u.stop = [...S.JS.slice(0, T.here.js + 1)].reverse().find(s => s.pid === o.item.pid); }
  let best = 4; for (const L of [overlay.L.names, overlay.L.labels]) for (const o of L) { if (!shown(o) || o.role === "call") continue; const it = o.item, {b, all, p} = boxOf(it), d = (all || [b]).some(v => inBox(v, x, y, 3)) ? 0 : it.dot && Math.hypot(p[0] - x, p[1] - y) < 6 ? 2 : 9; if (d >= best) continue; if (it.kind === "camp") { u.camp = true; best = d; } else if (it.kind === "tribe") { u.tribe = it.key.slice(2); best = d; } else if (it.lab) { u.name = it; best = d; } else if (it.kind === "people" || it.kind === "anchor") { u.people = it; best = d; } else if (it.kind === "passed" || it.kind === "jname") { u.passed = it; best = d; } }
  if (T.here.stop >= 0) { const k = S.K[T.here.stop], c = S.cen(k.pts), o = [...overlay.L.discs].find(o => o.key === "isr" + T.here.stop); if (o && o.o > .3 && near(c, Math.max(radius(k) / z, 7) + 3)) u.track = k; }
  if (!S.fresh(Y) && z <= 2.6) u.lev = I.levites.find(t => S.leviteOn(t, Y, told) && near([t.x, t.y], 6)); if (!S.fresh(Y)) u.taken = I.taken.find(t => S.takenOn(t, Y, told) && near([t.x, t.y], Math.max(5, 12.1 / z)));
  const lands = S.areasAt(Y, {stop: T.here.stop, ruin: told.has(S.RUIN.ev)}); for (const [, a] of lands) { const s = a.facts[0].shape; if (s && q[0] >= s.bb[0] - 2 && q[0] <= s.bb[0] + s.bb[2] + 2 && q[1] >= s.bb[1] - 2 && q[1] <= s.bb[1] + s.bb[3] + 2 && inRings(s.rings, q[0], q[1])) u.items.push(...a.facts); }
  const named = u.people && u.people.land && lands.get(u.people.land); if (named) u.items = [...named.facts, ...u.items.filter(f => !named.facts.includes(f))]; return u;
}
const sw = c => `<span class="sw" style="display:inline-block;width:9px;height:9px;background:${c}"></span>`; let last = null, tick = 0;
function hover() {
  tick = 0; const e = last; if (!e) return; if (cam.moving && T.roaming()) { tip.style.display = "none"; return; } const u = under(e); map.style.cursor = u.co ? "pointer" : ""; if (u.co || cam.moving || !(u.items.length || u.name || u.stop || u.track || u.lev || u.taken || u.passed)) { tip.style.display = "none"; return; }
  tip.innerHTML = (u.stop ? `<div><b>${esc(S.placeName(u.stop.pid, u.stop.place, u.stop.a))}</b> · a stop of Jesus' track${u.stop.figure ? ` · OpenBible.info's confidence ${esc(u.stop.figure)}` : ""}</div>` : "") + (u.name ? `<div><b>${esc(u.name.name)}</b>${when(u.name) ? " · " + esc(when(u.name)) : ""}</div>` : "") + (u.passed && !u.stop ? `<div><b>${esc(u.passed.name)}</b></div>` : "")
    + (u.track ? `<div>${sw(tintOf(u.track))} <b>${esc(u.track.who)}</b> · ${esc(u.track.place)}</div>` : "") + (u.lev ? `<div>${sw(S.T.israel.leviteColour)} <b>${esc(u.lev.name)}</b> · a city of the Levites (${esc(u.lev.family)})${u.lev.refuge ? ", a city of refuge" : ""}${u.lev.figure ? ` · OpenBible.info's confidence ${esc(u.lev.figure)}` : ""}</div>` : "")
    + (u.taken ? `<div>${sw(ui.LAND)} <b>Israel</b> · ${esc(u.taken.name)}, taken (${esc(u.taken.ref)})</div>` : "") + u.items.slice(0, 8).map(f => `<div>${sw(ui.swatch(f))} ${esc(f.group)} · ${esc(f.place)}</div>`).join("");
  const b = map.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; tip.style.display = "block"; const w = tip.offsetWidth, h = tip.offsetHeight; tip.style.left = (x + 14 + w > b.width - 4 ? Math.max(4, x - 14 - w) : x + 14) + "px"; tip.style.top = (y + 10 + h > b.height - 4 ? Math.max(4, y - 10 - h) : y + 10) + "px";
}
let cards = null, asked = false; const when = it => { if (!asked) { asked = true; ui.nameCards().then(N => { cards = N; }); } const c = cards && cards[it.lab.id]; if (!c) return ""; const y = Math.floor(T.here.y); return ui.nameWhen(c, (c.dims || []).find(d => y >= d[0] && (d[1] == null || y < d[1]))); };
map.addEventListener("mousemove", e => { last = e; if (!tick) tick = requestAnimationFrame(hover); }); map.addEventListener("mouseleave", () => { last = null; tip.style.display = "none"; });

// ---- a place chosen: its name kept, underlined, three at most
const pins = T.pins, key = o => "pin:" + String(o.key || o.item.key).replace(/^pin:/, "");
function let_go(k, ms) { const p = pins.get(k); if (!p || p.leaving) return; p.leaving = true; const go = () => { if (pins.get(k) !== p) return; pins.delete(k); if (p.base && overlay.L.labels.has(p.base)) p.base.give = 1; C.free(p.actor, {o: 0, done: () => overlay.remove(p.actor)}, 320); }; if (ms) C.later(go, ms); else go(); }
function pin(o, under) { const k = key(o), t = o.item.top, base = /^(base|roam)$/.test(o.role) ? o : null, it = {...o.item, key: k, kind: "pin", name: o.item.name, under, base, pinnedAt: performance.now()}; it.actor = N.makeSprite(under && t ? {...it, draw: ctx => { o.item.draw(ctx); ctx.fillStyle = "#1f160d"; ctx.fillRect(t[0], t[1] + 2, t[2], 1); }} : it); if (base) base.give = 0; it.actor.role = "pin"; it.actor.key = k; it.actor.item = it; it.actor.o = 1; overlay.add("labels", it.actor); pins.set(k, it); C.touch(); return it; }
function choose(o) {
  const k = key(o), was = pins.get(k); if (was && was.under) { let_go(k, 1500); ui.markRows(null); return false; } if (was) { overlay.remove(was.actor); pins.delete(k); } for (const p of [...pins.values()].filter(p => p.under).sort((a, b) => a.pinnedAt - b.pinnedAt).slice(0, -2)) let_go(p.key, 0);
  pin(o, true); const it = o.item.it || {name: o.item.name, pid: o.item.pid}; ui.placeDetail(it); return true;
}
map.addEventListener("click", e => {
  const u = under(e); if (u.co) return choose(u.co) ? ui.cardAt(e) : ui.cardOff(); if (u.stop) { ui.stopDetail(u.stop); return ui.cardAt(e); } if (u.camp) { ui.detail("TRACK"); return ui.cardAt(e); } if (u.lev) { ui.detail("LEV", u.lev); return ui.cardAt(e); } if (u.tribe) { ui.detail("T:" + u.tribe); return ui.cardAt(e); }
  if (u.name) return ui.nameDetail(u.name.lab, N.figureOf(u.name.lab) || u.name.fig, u.name.name).then(() => ui.cardAt(e)); if (u.passed) { ui.placeDetail({pid: u.passed.pid, name: u.passed.name}); return ui.cardAt(e); } if (u.track) { ui.detail("TRACK"); return ui.cardAt(e); } if (u.items.length) { ui.detail(u.items[0].id); return ui.cardAt(e); } ui.cardOff();
});
// an event's row: where it happened lights up; clicked, its place is named again for a while
ui.on.blink = e => { if (!cam.moving) for (const p of [e.px, ...(e.more || []).map(m => m.px)]) if (p) T.flash(p); };
ui.on.recall = e => { ui.on.blink(e); if (!e.px || cam.moving || N.set.mode === "off" || T.here.wide || !T.here.F) return; const s = toScreen(e.px[0], e.px[1]); if (s[0] < 0 || s[1] < 0 || s[0] > cam.cw || s[1] > cam.ch - getPeek()) return;
  const F = T.here.F.copy(), it = T.eventItem(e), k = "p:" + (it.pid || it.name); for (const n of ["labels", "notes"]) for (const o of overlay.L[n]) if (shown(o) && (o.role === "call" || o.role === "note" || o.role === "pin")) { if (String(o.key).replace(/^pin:/, "") === k) return; const b = boxOf(o.item); F.add(b.b, (o.item.rs || []).map(v => N.shift(v, b.p)), {hard: true}); }
  for (const o of overlay.L.labels) if (shown(o) && /^(base|roam)$/.test(o.role) && (o.item.kind === "stop" || o.item.kind === "jname") && o.item.pid === it.pid) return; const r = N.callOut(F, it, T.here.y, {hard: F.hard()}); if (!r) return; const p = pin({key: k, item: r}, false); p.actor.o = 0; C.free(p.actor, {o: 1}, 200); C.later(() => let_go(p.key, 0), 3200); };
ui.on.drop = k => { if (pins.has(k)) let_go(k, 0); };
ui.on.unpin = () => { for (const k of [...pins.keys()]) let_go(k, 0); };
export function start() {}
