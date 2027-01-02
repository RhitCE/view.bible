// controls.js: Play, Back, Next, the speed, the settings, the keys and the page's own layout.
import * as S from "./story.js";
import * as C from "./clock.js";
import * as N from "./names.js";
import * as T from "./score.js";
import * as P from "./panels.js";
import * as side from "./side.js";
import {cam, resize} from "./map.js";
const {$} = P, still = () => T.opt.still;

// ---- the atlas frame about the map, the year centred over it
const NS = "http://www.w3.org/2000/svg", fr = $("frame"), box = $("mapbox"), yb = $("yearband"); let frameKey = "";
function frame() {
  const m = fr.parentNode.getBoundingClientRect(), b = box.getBoundingClientRect(), B = 8, x0 = Math.round(b.left - m.left) - B, y0 = Math.round(b.top - m.top) - B, W = Math.round(b.width) + 2 * B, H = Math.round(b.height) + 2 * B, k = [x0, y0, W, H].join();
  if (k === frameKey || W < 120 || H < 120) return; frameKey = k; fr.style.left = yb.style.left = x0 + "px"; fr.style.top = y0 + "px"; yb.style.width = W + "px"; fr.setAttribute("width", W); fr.setAttribute("height", H); fr.setAttribute("viewBox", `0 0 ${W} ${H}`);
  fr.replaceChildren(...[[0, "#54514d"], [3, "#f4ecda"], [7, "#8a691e"], [8, "#e4dac4"]].map(([d, f]) => { const e = document.createElementNS(NS, "rect"); for (const [a, v] of Object.entries({x: d, y: d, width: W - 2 * d, height: H - 2 * d, fill: f})) e.setAttribute(a, v); return e; }));
}

// ---- the year: the time line (side.js) goes with it
const onYear = (y, ex, to) => side.show(to);

// ---- the buttons, the speed, the settings
const chip = $("speedchip"), slower = $("slower"), faster = $("faster");
function speed(i) { T.opt.speed = i; C.clock.rate = T.SPEEDS[i] / T.SPEEDS[1]; chip.textContent = T.WORDS[i]; slower.disabled = i === 0; faster.disabled = i === T.SPEEDS.length - 1; slower.setAttribute("aria-label", `Slower (now ${T.WORDS[i]})`); faster.setAttribute("aria-label", `Faster (now ${T.WORDS[i]})`); }
slower.onclick = () => speed(Math.max(0, T.opt.speed - 1)); faster.onclick = () => speed(Math.min(T.SPEEDS.length - 1, T.opt.speed + 1));
$("play").onclick = () => T.play(!T.state.playing); $("back").onclick = () => T.step(-1); $("next").onclick = () => T.step(1);
const setBtn = $("setbtn"), panel = $("settings");
function placeSettings() {                                   // under its button or over it where all of it has room there, else beside it; never past the window's edge
  const b = setBtn.getBoundingClientRect(), st = panel.style, W = innerWidth, H = innerHeight; st.top = st.bottom = ""; st.maxHeight = "none"; st.right = Math.max(6, Math.min(W - b.right, W - 6 - panel.offsetWidth)) + "px";
  const h = panel.offsetHeight, low = H - b.bottom - 12, high = b.top - 12, under = () => { st.top = b.bottom + 6 + "px"; }, over = () => { st.bottom = H - b.top + 6 + "px"; };
  if (h <= low) under(); else if (h <= high) over(); else if (b.left - 12 >= panel.offsetWidth) { st.right = W - b.left + 6 + "px"; st.top = Math.max(6, Math.min(b.top, H - 6 - h)) + "px"; st.maxHeight = H - 12 + "px"; }
  else { low >= high ? under() : over(); st.maxHeight = Math.max(low, high) + "px"; }
}
addEventListener("resize", () => { if (!panel.hidden) placeSettings(); });
setBtn.onclick = () => { panel.hidden = !panel.hidden; if (!panel.hidden) placeSettings(); setBtn.classList.toggle("on", !panel.hidden); setBtn.setAttribute("aria-expanded", !panel.hidden); };
const pick = (q, f) => { const L = [...document.querySelectorAll(q)]; for (const b of L) b.onclick = () => { for (const x of L) x.classList.toggle("on", x === b); f(b); }; }, keep = {get: k => { try { return localStorage.getItem("slider." + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem("slider." + k, v); } catch {} }};
for (const c of panel.querySelectorAll("input[data-k]")) c.onchange = () => { T.opt.kinds = new Set([...panel.querySelectorAll("input[data-k]:checked")].map(x => x.dataset.k)); T.anew(); };
pick("#settings button[data-n]", b => { N.set.mode = b.dataset.n; T.again(); }); pick("button[data-a]", b => { T.opt.tribes = b.dataset.a === "on"; T.again(); }); pick("button[data-ef]", b => { T.opt.all = b.dataset.ef === "all"; P.allRows(T.opt.all); });
pick("button[data-sz]", b => { N.set.large = b.dataset.sz === "large"; keep.set("names", b.dataset.sz); N.newSizes(); T.again(); });
function words(v) {                                          // which of the three ways the story is told; chosen in the start box or at the panel's foot
  S.tellBy(v); for (const b of document.querySelectorAll("button[data-wd]")) { const on = b.dataset.wd === S.telling.by; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }
}
for (const b of document.querySelectorAll("button[data-wd]")) b.onclick = () => { if (b.dataset.wd === S.telling.by) return; words(b.dataset.wd); keep.set("telling", b.dataset.wd); T.again(); };
let mine = false; const less = matchMedia("(prefers-reduced-motion: reduce)"), motion = v => { T.opt.still = v; document.body.classList.toggle("lessmotion", v); for (const x of document.querySelectorAll("button[data-mo]")) x.classList.toggle("on", (x.dataset.mo === "reduced") === v); };
pick("button[data-mo]", b => { mine = true; motion(b.dataset.mo === "reduced"); T.again(); }); less.addEventListener("change", () => { if (!mine) motion(less.matches); });

// ---- the keys: everything the mouse does
document.addEventListener("keydown", e => {
  const tag = (e.target.tagName || "").toLowerCase(); if (tag === "input" || tag === "select" || tag === "textarea" || e.altKey || e.ctrlKey || e.metaKey || !$("htsDim").hidden) return;
  const y = P.yearNow(), go = z => { e.preventDefault(); T.jump(Math.min(S.MAX, Math.max(S.MIN, z))); };
  if (e.key === " " && !(tag === "button" || tag === "summary" || e.target.getAttribute("role") === "button")) { e.preventDefault(); T.play(!T.state.playing); } else if (e.key === "ArrowRight") { e.preventDefault(); T.step(1); } else if (e.key === "ArrowLeft") { e.preventDefault(); T.step(-1); }
  else if (e.key === "PageUp") go(Math.floor(y) + 10); else if (e.key === "PageDown") go(Math.ceil(y) - 10);
  else if (e.key === "Escape") { if (P.on.unpin) P.on.unpin(); P.markRows(null); P.cardOff(); }
});

// ---- the page's layout: the same parts on every device (map.css sets them in three columns, or the map over the two others)
let size = "", laid = false;
export function layout(first) {
  P.layout(); frame(); resize(); const k = [cam.cw, cam.ch, devicePixelRatio].join(); if (k !== size) { size = k; N.newSizes(); if (!first && laid) T.refit(); } laid = true;
}
export function start(hash) {
  side.start(); P.on.year = onYear; P.on.rate = () => C.clock.rate; P.on.still = still; P.on.playing = () => T.state.playing; words(keep.get("telling")); if (keep.get("names") === "large") { N.set.large = true; for (const x of document.querySelectorAll("button[data-sz]")) x.classList.toggle("on", x.dataset.sz === "large"); }
  if (hash.names) { N.set.mode = hash.names; for (const x of document.querySelectorAll("#settings button[data-n]")) x.classList.toggle("on", x.dataset.n === hash.names); } speed(1); motion(less.matches); layout(true); let t = 0; const again = () => { cancelAnimationFrame(t); t = requestAnimationFrame(() => layout()); }; addEventListener("resize", again); new ResizeObserver(again).observe(box);
}
