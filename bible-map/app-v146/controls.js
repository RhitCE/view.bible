// controls.js: Play, Back, Next, the speed, the time lines, the settings, the keys and the page's own layout.
import * as S from "./story.js";
import * as C from "./clock.js";
import * as N from "./names.js";
import * as T from "./score.js";
import * as P from "./panels.js";
import * as side from "./side.js";
import {cam, resize, setPeek} from "./map.js";
const {$, esc} = P, G = window.gsap, still = () => T.opt.still, main = document.querySelector("main"), folded = () => main.classList.contains("folded");

// ---- the atlas frame about the map, the year centred over it
const NS = "http://www.w3.org/2000/svg", fr = $("frame"), box = $("mapbox"), yb = $("yearband"); let frameKey = "";
function frame() {
  if (getComputedStyle(fr).display === "none") { frameKey = ""; yb.style.left = yb.style.width = ""; return; } const m = fr.parentNode.getBoundingClientRect(), b = box.getBoundingClientRect(), B = 8, x0 = Math.round(b.left - m.left) - B, y0 = Math.round(b.top - m.top) - B, W = Math.round(b.width) + 2 * B, H = Math.round(b.height) + 2 * B, k = [x0, y0, W, H].join();
  if (k === frameKey || W < 120 || H < 120) return; frameKey = k; fr.style.left = yb.style.left = x0 + "px"; fr.style.top = y0 + "px"; yb.style.width = W + "px"; fr.setAttribute("width", W); fr.setAttribute("height", H); fr.setAttribute("viewBox", `0 0 ${W} ${H}`);
  fr.replaceChildren(...[[0, "#54514d"], [3, "#f4ecda"], [7, "#8a691e"], [8, "#e4dac4"]].map(([d, f]) => { const e = document.createElementNS(NS, "rect"); for (const [a, v] of Object.entries({x: d, y: d, width: W - 2 * d, height: H - 2 * d, fill: f})) e.setAttribute(a, v); return e; }));
}

// ---- the time line and the Gospel years' own under it: their marks, their stops
const slider = $("slider"), fine = $("fineslider"), ticks = $("ticks"), stops = $("stops"), fstops = $("finestops"), fticks = $("fineticks"), thumb = $("thumb"); let G0, G1, dragging = false, fineDrag = false, asked = null;
const pos = y => (y - S.MIN) / (S.MAX - S.MIN) * 100, fpos = y => (y - G0) / (G1 - G0) * 100;
function marks() {
  G0 = S.JFROM; G1 = Math.min(S.MAX, S.T.years.gospelEnd || S.MAX); slider.min = S.MIN; slider.max = S.MAX; fine.min = G0; fine.max = G1; ticks.innerHTML = S.T.years.ticks.map(([y, t]) => `<span style="left:${pos(y)}%">${y} ${esc(t)}</span>`).join("");
  stops.innerHTML = S.WY.filter(w => w.kings).map(w => `<i style="left:${pos(w.a)}%"></i>`).join("") + S.K.map((k, j) => `<span data-k="${j}" style="left:${pos(k.a)}%" title="${esc(k.place)} (${Math.floor(k.a)})"></span>`).join("");
  fstops.innerHTML = S.JS.map((s, j) => `<span data-j="${j}" style="left:${fpos(s.a)}%" title="${esc(S.placeName(s.pid, s.place, s.a))} (${Math.floor(s.a)})"></span>`).join(""); fticks.innerHTML = [G0, 3954, 3964, 3974, 3984, G1].map((t, n, A) => `<span class="${n === 0 ? "start" : n === A.length - 1 ? "end" : ""}" style="left:${fpos(t)}%">${t} · ${S.bcText(t)}</span>`).join("");
}
function layTicks() {                                        // each mark's words centred on it, else beside it; where none fits, left out
  const W = ticks.clientWidth, L = [...ticks.children]; for (const s of L) { s.className = ""; s.hidden = false; } const R = L.map(s => [s.offsetLeft, s.offsetWidth]); let last = -Infinity;
  L.forEach((s, i) => { const [x, w] = R[i], at = [["", x - w / 2], ["start", x], ["end", x - w]].find(([, l]) => l >= Math.max(0, last + 8) && l + w <= W); if (at) { s.className = at[0]; last = at[1] + w; } else s.hidden = true; });
  const F = [...fticks.children]; for (const s of F) s.style.visibility = ""; const B = F.map(s => s.getBoundingClientRect()), keep = [0, F.length - 1]; for (let n = 1; n < F.length - 1; n++) if (keep.every(k => B[n].right + 8 < B[k].left || B[n].left > B[k].right + 8)) keep.push(n); F.forEach((s, n) => { s.style.visibility = keep.includes(n) ? "" : "hidden"; });
}
let curK = -2, curJ = -2;
function onYear(y, ex, to) {
  side.show(to);
  if (!dragging) slider.value = ex; if (!fineDrag) fine.value = Math.min(G1, Math.max(G0, ex)); const t = S.bcText(y) ? `Year ${y}, ${S.bcText(y)}` : `Year ${y}`; slider.setAttribute("aria-valuetext", t); fine.setAttribute("aria-valuetext", ex < G0 - 1e-9 ? `Before the Gospel years; the map at year ${y}` : t);
  const i = S.idxAt(ex), j = S.jsIdxAt(ex); if (i !== curK) { curK = i; for (const s of stops.querySelectorAll("span")) s.classList.toggle("cur", +s.dataset.k === i); } if (j !== curJ) { curJ = j; for (const s of fstops.children) s.classList.toggle("cur", +s.dataset.j === j); }
}

// ---- dragging the year: the thumb snaps to a stop within 8 px, the map goes with it; let go, the story settles there
function dragTo(y) {
  const sw = slider.clientWidth; for (const k of S.K) if (Math.abs(pos(k.a) - pos(y)) / 100 * sw < 8) { y = k.a; break; } const i = S.idxAt(y), jj = S.jsIdxAt(y), k = i >= 0 ? S.K[i] : null; (fineDrag ? fine : slider).value = y; if (fineDrag) slider.value = y; else fine.value = Math.min(G1, Math.max(G0, y));
  thumb.textContent = jj >= 0 ? `${Math.floor(y)} · ${S.placeName(S.JS[jj].pid, S.JS[jj].place, y)}` : `${Math.floor(y)}${k ? " · " + (k.places && k.places.length ? k.places.map(p => S.titled(p.name)).join(" and ") : k.place) : ""}`; thumb.style.left = pos(y) + "%"; thumb.hidden = false; asked = y; P.year(Math.floor(y + 1e-9), y); T.drag(y);
}
const grab = f => () => { T.hands(); dragging = true; fineDrag = f; asked = null; };
function letGo() { if (!dragging) return; dragging = fineDrag = false; thumb.hidden = true; const y = asked ?? +slider.value; asked = null; C.later(() => { if (!dragging) T.settle(y); }, 300); }
slider.addEventListener("pointerdown", grab(false)); fine.addEventListener("pointerdown", grab(true));
slider.addEventListener("input", () => dragging ? dragTo(+slider.value) : T.jump(+slider.value)); fine.addEventListener("input", () => dragging ? dragTo(+fine.value) : T.jump(+fine.value));
for (const s of [slider, fine]) for (const n of ["pointerup", "pointercancel", "change"]) s.addEventListener(n, e => { if (!dragging) return; if (fineDrag && asked == null && P.yearNow() < G0) { if (e.type === "pointerup") dragTo(G0); else { dragging = fineDrag = false; thumb.hidden = true; return; } } letGo(); });

// ---- the buttons, the speed, the settings
const chip = $("speedchip"), slower = $("slower"), faster = $("faster");
function speed(i) { T.opt.speed = i; C.clock.rate = T.SPEEDS[i] / T.SPEEDS[1]; chip.textContent = T.WORDS[i]; $("speed").value = i; slower.disabled = i === 0; faster.disabled = i === T.SPEEDS.length - 1; slower.setAttribute("aria-label", `Slower (now ${T.WORDS[i]})`); faster.setAttribute("aria-label", `Faster (now ${T.WORDS[i]})`); }
slower.onclick = () => speed(Math.max(0, T.opt.speed - 1)); faster.onclick = () => speed(Math.min(T.SPEEDS.length - 1, T.opt.speed + 1));
$("play").onclick = () => T.play(!T.state.playing); $("back").onclick = () => T.step(-1); $("next").onclick = () => T.step(1); $("mback").onclick = () => T.move(-1); $("mnext").onclick = () => T.move(1);
const setBtn = $("setbtn"), panel = $("settings");
function placeSettings() {                                   // under its button or over it where all of it has room there, else beside it; never past the window's edge
  const b = setBtn.getBoundingClientRect(), st = panel.style, W = innerWidth, H = innerHeight; st.top = st.bottom = ""; st.maxHeight = "none"; st.right = P.phone() ? "" : Math.max(6, W - b.right) + "px";
  const h = panel.offsetHeight, low = H - b.bottom - 12, high = b.top - 12, under = () => { st.top = b.bottom + 6 + "px"; }, over = () => { st.bottom = H - b.top + 6 + "px"; };
  if (h <= low) under(); else if (h <= high) over(); else if (!P.phone() && b.left - 12 >= panel.offsetWidth) { st.right = W - b.left + 6 + "px"; st.top = Math.max(6, Math.min(b.top, H - 6 - h)) + "px"; st.maxHeight = H - 12 + "px"; }
  else { low >= high ? under() : over(); st.maxHeight = Math.max(low, high) + "px"; }
}
addEventListener("resize", () => { if (!panel.hidden) placeSettings(); });
setBtn.onclick = () => { panel.hidden = !panel.hidden; if (!panel.hidden) placeSettings(); setBtn.classList.toggle("on", !panel.hidden); setBtn.setAttribute("aria-expanded", !panel.hidden); };
const pick = (q, f) => { const L = [...document.querySelectorAll(q)]; for (const b of L) b.onclick = () => { for (const x of L) x.classList.toggle("on", x === b); f(b); }; }, keep = {get: k => { try { return localStorage.getItem("slider." + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem("slider." + k, v); } catch {} }};
for (const c of panel.querySelectorAll("input[data-k]")) c.onchange = () => { T.opt.kinds = new Set([...panel.querySelectorAll("input[data-k]:checked")].map(x => x.dataset.k)); T.anew(); };
pick("#settings button[data-n]", b => { N.set.mode = b.dataset.n; T.again(); }); pick("button[data-a]", b => { T.opt.tribes = b.dataset.a === "on"; T.again(); }); pick("button[data-ef]", b => { T.opt.all = b.dataset.ef === "all"; P.allRows(T.opt.all); });
pick("button[data-sz]", b => { N.set.large = b.dataset.sz === "large"; keep.set("names", b.dataset.sz); N.newSizes(); T.again(); });
function words(v) {                                          // which of the three ways the story is told; chosen in the start box, at the panel's foot or in the settings
  S.tellBy(v); for (const b of document.querySelectorAll("button[data-wd]")) { const on = b.dataset.wd === S.telling.by; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }
}
for (const b of document.querySelectorAll("button[data-wd]")) b.onclick = () => { if (b.dataset.wd === S.telling.by) return; words(b.dataset.wd); keep.set("telling", b.dataset.wd); T.again(); };
let mine = false; const less = matchMedia("(prefers-reduced-motion: reduce)"), motion = v => { T.opt.still = v; document.body.classList.toggle("lessmotion", v); for (const x of document.querySelectorAll("button[data-mo]")) x.classList.toggle("on", (x.dataset.mo === "reduced") === v); };
pick("button[data-mo]", b => { mine = true; motion(b.dataset.mo === "reduced"); T.again(); }); less.addEventListener("change", () => { if (!mine) motion(less.matches); });

// ---- the keys: everything the mouse does
document.addEventListener("keydown", e => {
  const tag = (e.target.tagName || "").toLowerCase(); if ((tag === "input" && e.target !== slider && e.target !== fine) || tag === "select" || tag === "textarea" || e.altKey || e.ctrlKey || e.metaKey || !$("htsDim").hidden) return;
  const y = P.yearNow(), go = z => { e.preventDefault(); T.jump(Math.min(S.MAX, Math.max(S.MIN, z))); }, bar = e.target === slider || e.target === fine;
  if (e.key === " " && !(tag === "button" || tag === "summary" || e.target.getAttribute("role") === "button")) { e.preventDefault(); T.play(!T.state.playing); } else if (e.key === "ArrowRight") { e.preventDefault(); T.step(1); } else if (e.key === "ArrowLeft") { e.preventDefault(); T.step(-1); }
  else if (e.key === "ArrowUp" && bar) go(Math.floor(y + 1e-9) + 1); else if (e.key === "ArrowDown" && bar) go(Math.ceil(y - 1e-9) - 1); else if (e.key === "PageUp") go(Math.floor(y) + 10); else if (e.key === "PageDown") go(Math.ceil(y) - 10); else if (e.key === "Home" && bar) go(S.MIN); else if (e.key === "End" && bar) go(S.MAX);
  else if (e.key === "Escape") { if (P.on.unpin) P.on.unpin(); P.markRows(null); P.cardOff(); }
});

// ---- the page's layout: the lists' panel on a tablet, a sheet on a phone. Back, Play, Next and the speed in the middle under the map
// (the owner, 12/28/2026: "I think we can move this section to the middle of the bottom of the screen."), and in their old place in
// the panel the three ways of telling; where the time line runs along the bottom, in the middle of the bar over it
const col = $("col"), bar = $("bar"), deck = $("deck"), under = matchMedia("(min-width:1200px) and (min-height:480px)"), controls = $("controls"), efBox = document.querySelector("#col .evh span"), SHEET = [72, .5, .9]; let sheet = 0, size = "", laid = false;
function place() { const to = under.matches ? deck : bar, set = P.phone() || (to === bar && folded()) ? bar : efBox; if (controls.parentNode !== to) to.prepend(controls); if (setBtn.parentNode !== set) set.append(setBtn); if (!panel.hidden) placeSettings(); }
export function layout(first) {
  place(); const ph = P.phone(); document.body.classList.toggle("sheet", ph); if (ph) { const d = document.querySelector("footer.time").getBoundingClientRect().height, h = SHEET[sheet]; col.style.height = (h > 1 ? h : Math.round((innerHeight - d) * h)) + "px"; col.style.bottom = d + "px"; $("grab").setAttribute("aria-label", ["Show the lists", "Show more", "Show less"][sheet]); } else col.style.height = col.style.bottom = "";
  layTicks(); P.layout(); frame(); const peek = ph ? SHEET[0] : 0; resize(peek); const k = [cam.cw, cam.ch, devicePixelRatio, peek].join(); if (k !== size) { size = k; N.newSizes(); if (!first && laid) T.refit(); } laid = true;
}
$("fold").onclick = e => { const f = main.classList.toggle("folded"); e.target.setAttribute("aria-expanded", !f); e.target.textContent = f ? "‹" : "›"; layout(); }; $("grab").onclick = () => { sheet = (sheet + 1) % 3; layout(); };
export function start(hash) {
  marks(); side.start(); P.on.year = onYear; P.on.rate = () => C.clock.rate; P.on.still = still; P.on.dragging = () => dragging; P.on.playing = () => T.state.playing; words(keep.get("telling")); if (keep.get("names") === "large") { N.set.large = true; for (const x of document.querySelectorAll("button[data-sz]")) x.classList.toggle("on", x.dataset.sz === "large"); }
  if (hash.names) { N.set.mode = hash.names; for (const x of document.querySelectorAll("#settings button[data-n]")) x.classList.toggle("on", x.dataset.n === hash.names); } speed(1); motion(less.matches); layout(true); let t = 0; const again = () => { cancelAnimationFrame(t); t = requestAnimationFrame(() => layout()); }; addEventListener("resize", again); new ResizeObserver(again).observe(box); const foot = document.querySelector("footer.time"); let fh = foot.offsetHeight; new ResizeObserver(() => { if (foot.offsetHeight !== fh) { fh = foot.offsetHeight; again(); } }).observe(foot);
}
