// startbox.js: the box the map opens with: four of the Bible's people, a search for any other, and the six routes.
import * as S from "./story.js";
import * as T from "./score.js";
import * as ui from "./panels.js";
const box = document.getElementById("sbx"), input = box.querySelector("input"), list = box.querySelector(".list"), esc = ui.esc; let open = false, hits = [], n = 0;
const inner = box.querySelector(".in"), map = box.parentElement, col = document.getElementById("col"), sheet = matchMedia("(max-width:839px)"), UNDER = ["legend", "rulers", "hts"].map(id => document.getElementById(id));   // what stands on the map under the box
function fit() {                                             // the words as large as the map holds them, all in sight, and nothing of the map's under them
  if (!open) return; box.style.removeProperty("--u"); box.style.bottom = ""; box.classList.remove("whole", "snug"); const base = parseFloat(getComputedStyle(box).getPropertyValue("--u")) || 1;
  const size = three => { const W = box.clientWidth, H = box.clientHeight - 16; box.classList.toggle("three", three); let u = Math.min(base, (W - 8) / (three ? 354 : 708)); for (let k = 0; k < 6; k++) { box.style.setProperty("--u", u); const h = inner.offsetHeight; if (h <= H) break; u *= Math.min(.995, H / h); } return u; };
  const best = () => { const a = size(false), b = size(true); return a >= b - .02 ? size(false) : b; }; let u = best(); const over = sheet.matches ? box.getBoundingClientRect().bottom - col.getBoundingClientRect().top : 0; if (over > 0 && inner.getBoundingClientRect().bottom > col.getBoundingClientRect().top - 8) { box.style.bottom = over + "px"; u = best(); }   // (clear of the lists' sheet)
  if (u < .85) { box.style.bottom = ""; box.classList.add("whole"); u = best(); }
  box.classList.toggle("snug", u < base || inner.offsetHeight > box.clientHeight - 60);
  const seen = e => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); }, words = [...box.querySelectorAll(".who, h2, .ref, .six button, .tell button")].map(seen).concat(input.getBoundingClientRect());
  for (const e of UNDER) { const q = e.id === "hts" ? e.getBoundingClientRect() : seen(e); e.classList.toggle("sbx-under", q.width > 0 && words.some(w => w.left < q.right + 6 && w.right > q.left - 6 && w.top < q.bottom + 2 && w.bottom > q.top - 2)); }
}
let due = 0; const again = () => { cancelAnimationFrame(due); due = requestAnimationFrame(fit); }, watch = new ResizeObserver(again); for (const e of [map, ...UNDER]) watch.observe(e); addEventListener("resize", again); if (document.fonts) document.fonts.ready.then(again);
const startOf = p => { const e = p && (S.EVBY.get(p.ev) || (S.T.routes.plan.ev || []).find(e => e.id === p.ev)); return e ? Math.floor(S.evAt(e)) : null; };
export function shut(pulse) { if (!open) return; open = false; box.classList.add("out"); setTimeout(() => { box.hidden = true; box.classList.remove("out"); document.body.classList.remove("sbx-phone"); for (const e of UNDER) e.classList.remove("sbx-under"); }, 280); if (pulse) ui.invite(); }
function person(p) { const y = startOf(p); if (y == null) return; shut(false); T.routeOff(); ui.follow(p); T.choose(y); }
function find(q) { q = q.trim().toLowerCase(); if (!q) return []; const names = p => [p.n, ...p.o].map(s => s.toLowerCase()), out = []; for (const t of [s => s.startsWith(q), s => s.split(/[\s-]+/).some(w => w.startsWith(q)), s => s.includes(q)]) for (const p of S.T.people.people) if (out.length < 6 && !out.includes(p) && names(p).some(t)) out.push(p); return out; }
const mark = () => list.querySelectorAll("button").forEach((b, i) => b.classList.toggle("on", i === n));
function draw() {                                            // nothing offered before the reader types
  const q = input.value.trim(); hits = find(q); n = 0; if (!q) { list.hidden = true; list.innerHTML = ""; return; } list.hidden = false;
  list.innerHTML = hits.length ? hits.map((p, i) => `<button type="button" role="option" data-i="${i}" class="${i ? "" : "on"}">${esc(p.n)}${p.d ? `<span>${esc(p.d)}</span>` : ""}</button>`).join("") : '<div class="none">No one by that name on the map</div>'; list.querySelectorAll("button").forEach(b => { b.onclick = () => person(hits[+b.dataset.i]); b.onmouseenter = () => { n = +b.dataset.i; mark(); }; });
  list.classList.remove("up"); list.style.maxHeight = ""; const b = box.getBoundingClientRect(), at = input.getBoundingClientRect(), low = Math.min(b.bottom, sheet.matches && !box.classList.contains("whole") ? col.getBoundingClientRect().top : b.bottom) - at.bottom - 12, high = at.top - b.top - 12, h = list.offsetHeight; if (h > low && (window.PHONE_DESK || box.classList.contains("snug"))) { const up = high > low; list.classList.toggle("up", up); list.style.maxHeight = Math.min(h, up ? high : low) + "px"; }
}
box.querySelector(".x").onclick = () => shut(true); box.querySelectorAll("[data-n]").forEach(b => b.onclick = () => person(S.T.people.people.find(p => p.id === S.T.people.four[b.dataset.n])));
box.querySelectorAll("[data-r]").forEach(b => b.onclick = () => { shut(false); ui.follow(null); T.takeRoute(+b.dataset.r); }); input.addEventListener("input", draw);
input.addEventListener("keydown", e => { if (e.key === "ArrowDown" && hits.length) { n = (n + 1) % hits.length; mark(); e.preventDefault(); } else if (e.key === "ArrowUp" && hits.length) { n = (n - 1 + hits.length) % hits.length; mark(); e.preventDefault(); } else if (e.key === "Enter" && hits.length) person(hits[n]); });
document.addEventListener("keydown", e => { if (e.key === "Escape" && open) shut(true); }, true); T.onStart(() => shut(false));
export function start({y}) { if (y != null) return; open = true; box.hidden = false; document.getElementById("play").classList.remove("invite"); if (window.PHONE_DESK) document.body.classList.add("sbx-phone"); else if (matchMedia("(pointer: fine)").matches) input.focus({preventScroll: true}); fit(); }
