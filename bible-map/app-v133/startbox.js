// startbox.js: the box the map opens with: four of the Bible's people, a search for any other, and the six routes.
import * as S from "./story.js";
import * as T from "./score.js";
import * as ui from "./panels.js";
const box = document.getElementById("sbx"), input = box.querySelector("input"), list = box.querySelector(".list"), esc = ui.esc; let open = false, hits = [], n = 0;
const startOf = p => { const e = p && (S.EVBY.get(p.ev) || (S.T.routes.plan.ev || []).find(e => e.id === p.ev)); return e ? Math.floor(S.evAt(e)) : null; };
export function shut(pulse) { if (!open) return; open = false; box.classList.add("out"); setTimeout(() => { box.hidden = true; box.classList.remove("out"); document.body.classList.remove("sbx-phone"); }, 280); if (pulse) ui.invite(); }
function person(p) { const y = startOf(p); if (y == null) return; shut(false); T.routeOff(); ui.follow(p); T.choose(y); }
function find(q) { q = q.trim().toLowerCase(); if (!q) return []; const names = p => [p.n, ...p.o].map(s => s.toLowerCase()), out = []; for (const t of [s => s.startsWith(q), s => s.split(/[\s-]+/).some(w => w.startsWith(q)), s => s.includes(q)]) for (const p of S.T.people.people) if (out.length < 6 && !out.includes(p) && names(p).some(t)) out.push(p); return out; }
const mark = () => list.querySelectorAll("button").forEach((b, i) => b.classList.toggle("on", i === n));
function draw() {                                            // nothing offered before the reader types
  const q = input.value.trim(); hits = find(q); n = 0; if (!q) { list.hidden = true; list.innerHTML = ""; return; } list.hidden = false;
  list.innerHTML = hits.length ? hits.map((p, i) => `<button type="button" role="option" data-i="${i}" class="${i ? "" : "on"}">${esc(p.n)}${p.d ? `<span>${esc(p.d)}</span>` : ""}</button>`).join("") : '<div class="none">No one by that name on the map</div>'; list.querySelectorAll("button").forEach(b => { b.onclick = () => person(hits[+b.dataset.i]); b.onmouseenter = () => { n = +b.dataset.i; mark(); }; });
}
box.querySelector(".x").onclick = () => shut(true); box.querySelectorAll("[data-n]").forEach(b => b.onclick = () => person(S.T.people.people.find(p => p.id === S.T.people.four[b.dataset.n])));
box.querySelectorAll("[data-r]").forEach(b => b.onclick = () => { shut(false); ui.follow(null); T.takeRoute(+b.dataset.r); }); input.addEventListener("input", draw);
input.addEventListener("keydown", e => { if (e.key === "ArrowDown" && hits.length) { n = (n + 1) % hits.length; mark(); e.preventDefault(); } else if (e.key === "ArrowUp" && hits.length) { n = (n - 1 + hits.length) % hits.length; mark(); e.preventDefault(); } else if (e.key === "Enter" && hits.length) person(hits[n]); });
document.addEventListener("keydown", e => { if (e.key === "Escape" && open) shut(true); }, true); T.onStart(() => shut(false));
export function start({y}) { if (y != null) return; open = true; box.hidden = false; document.getElementById("play").classList.remove("invite"); if (window.PHONE_DESK) document.body.classList.add("sbx-phone"); else if (matchMedia("(pointer: fine)").matches) input.focus({preventScroll: true}); }
