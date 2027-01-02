// hts.js: the page How to Be Saved: it grows out of its slip in the map's corner and folds back into it; printed alone.
import * as T from "./score.js";
import * as ui from "./panels.js";
const icon = ui.$("hts"), dim = ui.$("htsDim"), box = ui.$("htsBox"), btns = ui.$("htsBtns"), still = () => T.opt.still; let back = false, timer = 0, page = null;
const load = () => page ||= fetch(new URL("../how-to-be-saved.svg", import.meta.url)).then(r => { if (!r.ok) throw new Error("how-to-be-saved.svg " + r.status); return r.text(); }).then(t => { box.innerHTML = t.slice(t.indexOf("<svg")); }).catch(e => { page = null; throw e; });
const fit = () => { const side = innerWidth >= 720, bw = side ? 160 : 0, bh = side ? 0 : 52; return {side, bw, bh, s: Math.max(.2, Math.min(.765, (innerHeight - 32 - bh) / 1056, (innerWidth - 32 - bw) / 816))}; };
function place(f) { const w = 816 * f.s, h = 1056 * f.s, cx = (innerWidth - f.bw) / 2, cy = (innerHeight + f.bh) / 2; box.style.left = cx.toFixed(1) + "px"; box.style.top = cy.toFixed(1) + "px"; btns.style.flexDirection = f.side ? "column" : "row"; btns.style.left = (f.side ? cx + w / 2 + 14 : cx - w / 2).toFixed(1) + "px"; btns.style.top = (f.side ? cy - h / 2 : cy - h / 2 - 46).toFixed(1) + "px"; return {cx, cy}; }
const small = c => { const r = icon.getBoundingClientRect(); return r.width ? `translate(calc(-50% + ${(r.left + r.width / 2 - c.cx).toFixed(1)}px), calc(-50% + ${(r.top + r.height / 2 - c.cy).toFixed(1)}px)) scale(.04)` : "translate(-50%,-50%) scale(.04)"; };
export async function openPage(end) {
  if (!dim.hidden) return; clearTimeout(timer); back = !end && T.state.playing; if (T.state.playing) T.play(false); await load(); const f = fit(), c = place(f), s = still(), full = `translate(-50%,-50%) scale(${f.s})`;
  box.style.transition = btns.style.transition = "none"; box.style.transform = s ? full : small(c); box.style.opacity = btns.style.opacity = s ? "1" : "0"; dim.hidden = false; count("hts-opened");
  if (!s) requestAnimationFrame(() => requestAnimationFrame(() => { box.style.transition = "transform .5s ease, opacity .2s ease"; box.style.transform = full; box.style.opacity = "1"; btns.style.transition = "opacity .3s ease .35s"; btns.style.opacity = "1"; })); ui.$("htsClose").focus({preventScroll: true});
}
function shut() { if (dim.hidden) return; const s = still(); btns.style.transition = "none"; btns.style.opacity = "0"; if (!s) { box.style.transition = "transform .45s ease, opacity .45s ease"; box.style.transform = small({cx: parseFloat(box.style.left) || innerWidth / 2, cy: parseFloat(box.style.top) || innerHeight / 2}); box.style.opacity = "0"; } clearTimeout(timer); timer = setTimeout(() => { dim.hidden = true; const go = back; back = false; if (go) T.play(true); icon.focus({preventScroll: true}); }, s ? 0 : 460); }
function count(k) {                                          // how often it is opened and saved: only on view.bible, never from a browser marked not to count, never a robot
  try { if (location.host !== "view.bible" || localStorage.getItem("vb-not-counted") === "1" || navigator.webdriver || /bot|crawl|spider|slurp|headless|lighthouse|preview|inspectiontool|googleother/i.test(navigator.userAgent)) return; fetch("https://abacus.jasoncameron.dev/hit/view.bible/" + k, {keepalive: true}).catch(() => {}); } catch {}
}
const print = () => { count("hts-saved"); document.body.classList.add("htsprint"); window.print(); setTimeout(() => document.body.classList.remove("htsprint"), 800); };
export function start() {
  icon.hidden = false; icon.onclick = () => openPage(false); dim.addEventListener("click", e => { if (e.target === dim) shut(); }); ui.$("htsClose").onclick = shut; ui.$("htsPrint").onclick = ui.$("htsPdf").onclick = print; T.atRomesEnd(() => openPage(true)); (window.requestIdleCallback || setTimeout)(() => load().catch(() => {}));
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !dim.hidden) { e.stopPropagation(); e.preventDefault(); shut(); } }, true); addEventListener("resize", () => { if (dim.hidden) return; const f = fit(); place(f); box.style.transition = "none"; box.style.transform = `translate(-50%,-50%) scale(${f.s})`; }); addEventListener("afterprint", () => document.body.classList.remove("htsprint"));
}
