// panels.js: what stands about the map: the year's line, the ages, the key, the events as they are told, the lists and the
// cards, and the words a screen reader hears. The story tells it what to show and when; it moves nothing on the map.
import * as S from "./story.js";
import * as C from "./clock.js";
import {cam, choose, setPulse} from "./map.js";
import {CARD, markSvg} from "./notes.js";
export const $ = id => document.getElementById(id), esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
export const on = {year: null, blink: null, recall: null, inView: () => true, rate: () => 1, still: () => false, dragging: () => false, playing: () => false};   // told by the other parts
const G = window.gsap, wide = q => matchMedia(q).matches; export const phone = () => wide("(max-width:839px)"), PAD = "(min-width:1000px) and (max-width:1199px) and (min-height:480px) and (orientation:landscape) and (any-pointer:coarse) and (min-device-width:600px) and (min-device-height:600px)",   // an iPad on its side, laid out as a computer's window is; never a phone
  SIDE = "(min-width:1200px) and (min-height:480px), " + PAD, laptop = () => wide("(min-width:1200px), " + PAD);

// ---- the year, and the ages of the family the map follows
let Y = 2008, EX = 2008, yearH = 24, followed = null; const NAMED = 2107, held = new Map(), sizes = new Map();
const yearBox = $("year"), rulers = $("rulers"), legend = $("legend"), probe = rulers.cloneNode(false); probe.style.visibility = "hidden"; rulers.after(probe);   // (the ages' rows are measured in a second box, never seen)
export const yearShown = () => Y, yearNow = () => EX, yearText = y => { const bc = S.bcText(y); return bc ? `Year ${y} · ${bc}` : `Year ${y}`; };
let wait = false;                                            // on a jump the ages stand as they are until the year come to, then are written once; in Play they run with the years
export function year(y, ex, to = ex, jump = false) {         // to: the year it is running to
  EX = ex; wait = jump; if (y !== Y || !yearBox.firstChild) { Y = y; const b = document.createElement("b"), bc = S.bcText(y); b.textContent = y; yearBox.replaceChildren("Year ", b, bc ? " · " + bc : ""); } ages(); if (on.year) on.year(y, ex, to);
}
export const turned = () => ages();
const people = () => followed ? [followed, ...S.T.years.ages] : S.T.years.ages;
export const dying = e => e.kind === "death" ? people().find(p => p.d === e.id) || null : null, dyingAt = y => people().filter(p => !p.d && p.died === y);
export function ageTold(p, ms) { held.set(p, 1); ages(); C.onClock(() => { held.set(p, 2); ages(); }, ms); }
export const agesRest = () => { held.clear(); ages(); };
export function follow(p) { followed = p && S.T.people.follow[p.id] || null; held.clear(); sizes.clear(); ages(); }
const gone = (p, y) => p.died != null && y >= p.died && (held.has(p) || (!on.playing() && (!p.d || S.evAt(S.EVBY.get(p.d) || {yr: p.died}) <= EX + 1e-9)));
const DAG = () => { const m = DAG.m ||= markSvg("death", 12); return `<svg aria-hidden="true" width="${m.w.toFixed(1)}" height="10" viewBox="0 -9 ${m.w.toFixed(2)} 10"><path d="${m.d}" fill="${CARD.death.list}"/></svg>`; };
function ageRow(p, y, dead) { const yy = Math.min(y, p.b), born = p.none && p.born != null ? p.born : null;
  return `<span>${esc(y < NAMED && p.was || p.n)}</span><b>${born != null ? yy - born : p.none ? "–" : p.said && p.said[yy] || yy - p.a}</b><b>${born != null ? born : p.none || p.made ? "–" : p.a}${dead ? `<i>–${p.died}${DAG()}</i>` : ""}</b>`; }
const agesHtml = rows => rows.length ? `<div class="ages"><span class="h">Name</span><span class="h n">Age</span><span class="h n">Born</span>${rows.join("")}</div>` : "";
function ages() {
  if (wait) return;
  const h = agesHtml(people().filter(p => Y >= p.a && (Y <= p.b || held.get(p) === 1)).map(p => ageRow(p, Y, gone(p, Y)))); if (rulers._h !== h) { rulers._h = h; rulers.innerHTML = h; keyUnder(); }
}
const top = () => phone() ? yearH + 10 : 8;
function agesBox(y, extra) {                                 // the ages' box in a year, measured once for each set of names
  const L = people().filter(p => y >= p.a && (y <= p.b || (extra && extra.includes(p)))); if (!L.length) return null; const dead = L.filter(p => p.died != null && y >= p.died), k = L.map(p => y < NAMED && p.was || p.n).join() + "|" + dead.map(p => p.n);
  let s = sizes.get(k); if (!s) { probe.innerHTML = agesHtml(L.map(p => ageRow(p, y, dead.includes(p)))); const a = probe.firstChild; s = [a.offsetLeft, a.offsetTop, Math.max(a.offsetWidth, ...[...a.querySelectorAll("i")].map(i => i.parentNode.offsetLeft + i.offsetLeft + i.offsetWidth + 3)), a.offsetHeight]; probe.innerHTML = ""; sizes.set(k, s); }
  return [8 + s[0], top() + s[1], 8 + s[0] + s[2], top() + s[1] + s[3]];
}
let key = 1;                                                 // the key: on the map for its first five seconds
function keyUnder() { if (!key) return; const a = rulers.firstChild; legend.style.top = (rulers.firstChild ? top() + a.offsetTop + a.offsetHeight + 14 : top()) + "px"; }
export function keyOff(after) { if (key !== 1) return; key = 2; G.to(legend, {opacity: 0, duration: .8, onComplete: () => { key = 0; legend.style.display = "none"; if (after) after(); }}); }
export function boxes(y, extra) {                            // what stands over the map that no name may lie under
  const out = [], a = agesBox(Math.floor(y + 1e-9), extra), h = $("hts"); if (a) out.push(a); if (phone()) out.push([8, 8, 8 + 190, 8 + yearH]);
  if (key) { const w = legend.offsetWidth || 200, a0 = extra && extra.length ? agesBox(Math.floor(y + 1e-9)) : a, T = [a, a0].map(v => v ? v[3] + 14 : top()); out.push([8, Math.min(...T), 8 + w, Math.max(...T) + (legend.offsetHeight || 70)]); }   // (one who died leaves the list a moment after, and the key goes up)
  if (h && !h.hidden) out.push([10, cam.ch - 38, 153, cam.ch - 8]); return out;
}
export function layout() { yearH = yearBox.offsetHeight || 24; rulers.style.left = probe.style.left = legend.style.left = "8px"; rulers.style.top = probe.style.top = top() + "px"; sizes.clear(); keyUnder(); placeLists(); }

// ---- the soft cover of a jump with less motion, and the slow pulse of an outline not sure of its place
const veilBox = document.createElement("div"); veilBox.id = "veil"; $("map").after(veilBox); veilBox.style.cssText = "position:absolute;inset:0;background:#e4dac4;opacity:0;pointer-events:none;z-index:1";
export const veil = () => { const v = {o: 0}; v.draw = () => { veilBox.style.opacity = v.o; }; return v; }, unveil = () => { veilBox.style.opacity = 0; };
let pulser = null;
export function pulse(set) { if (pulser) { pulser.kill(); pulser = null; } if (!set || !set.size) { setPulse(new Set(), 0); C.touch(); return; } if (on.still()) { setPulse(set, .5); C.touch(); return; }
  const p = {u: 0}; pulser = G.to(p, {u: 1, duration: 1.3, ease: "sine.inOut", repeat: -1, yoyo: true, onUpdate: () => { if (!cam.moving) { setPulse(set, p.u); C.touch(); } else setPulse(set, 0); }}); }

// ---- the events as they are told, the newest first
const evBox = $("events"), stack = document.createElement("div"); evBox.append(stack); let shown = [], all = true, marked = null;
const EMPTY = '<div class="empty">Events appear here as they happen.</div>';
export const told = () => shown.map(e => e.id), rows = () => shown;
export const clearRows = () => { shown = []; G.killTweensOf(stack); G.set(stack, {y: 0}); stack.innerHTML = EMPTY; };
const mark = k => { const c = CARD[k]; if (!c) return ""; const m = (mark.m ||= {})[k] ||= markSvg(k, 8.7); return `<svg class="mk" aria-hidden="true" width="${m.w.toFixed(1)}" height="9.6" viewBox="0 -8.7 ${m.w.toFixed(2)} 9.6"><path d="${m.d}" fill="${c.list}"/></svg>`; };
const shows = e => all || !(e.track || e.jesus) || on.inView(e);
function rowOf(e) { const d = document.createElement("div"); d.className = `ev k-${e.kind}${on.inView(e) ? "" : " off"}${marked && e.pid === marked ? " mark" : ""}`; d.dataset.ev = e.id; d.title = `${e.bc || S.bcText(e.yr)} · ${S.placeName(e.pid, e.place, S.evAt(e))}`; d.tabIndex = 0; d.setAttribute("role", "button");
  d.innerHTML = `<span class="yr">${e.yr}</span> ${mark(e.kind)}${esc(e.t)} <span class="ref">${esc(e.ref)}</span>`; if (!shows(e)) d.style.display = "none"; return d; }
export function row(e) {                                     // an event glides in from above, the list easing down
  const em = stack.querySelector(".empty"); if (em) em.remove(); const d = rowOf(e); stack.prepend(d); shown.unshift(e); if (shown.length > 300) { shown.length = 300; stack.lastElementChild.remove(); }
  if (evBox.scrollTop) evBox.scrollTop = 0; if (on.still() || !evBox.offsetWidth) return; const h = d.offsetHeight, y0 = +G.getProperty(stack, "y") || 0, s = Math.max(.28, .7 / (on.rate() * .7)); G.killTweensOf(stack); G.fromTo(stack, {y: y0 - h}, {y: 0, duration: s, ease: "power3.out"}); G.fromTo(d, {opacity: 0}, {opacity: +getComputedStyle(d).opacity || 1, duration: s, ease: "power1.out", clearProps: "opacity"});
}
export function fillRows(list) { clearRows(); if (!list.length) return; stack.innerHTML = ""; for (const e of list) { stack.prepend(rowOf(e)); shown.unshift(e); } }   // a route's events so far
export function markRows(pid) { marked = pid || null; let first = null; for (const r of stack.querySelectorAll(".ev")) { const e = eventOf(r.dataset.ev), m = !!(pid && e && e.pid === pid); r.classList.toggle("mark", m); if (m && !first) first = r; } if (first) first.scrollIntoView({block: "nearest"}); }
export function allRows(v) { all = v; document.querySelectorAll("button[data-ef]").forEach(b => b.classList.toggle("on", (b.dataset.ef === "all") === v)); const em = stack.querySelector(".none"); if (em) em.remove(); let any = false;
  for (const r of stack.querySelectorAll(".ev")) { const e = eventOf(r.dataset.ev), s = !e || shows(e); r.style.display = s ? "" : "none"; any ||= s; } if (!any && shown.length) stack.insertAdjacentHTML("afterbegin", EMPTY.replace("empty", "empty none")); }
const rhead = $("rhead"); export function routeHead(name, off) { if (!name) { rhead.hidden = true; rhead.innerHTML = ""; return; } rhead.innerHTML = `<span>${esc(name)}</span><button type="button" aria-label="End this route">×</button>`; rhead.hidden = false; rhead.querySelector("button").onclick = off; }
export const eventOf = id => shown.find(e => e.id === id) || S.EVBY.get(id) || null; clearRows();
evBox.addEventListener("click", ev => { const r = ev.target.closest(".ev"), e = r && eventOf(r.dataset.ev); if (e) { eventDetail(e); if (on.recall) on.recall(e); } });
let over = null, overT = 0;
evBox.addEventListener("mouseover", ev => { const r = ev.target.closest(".ev"); if (!r || r === over) return; over = r; clearTimeout(overT); overT = setTimeout(() => { const e = over === r && eventOf(r.dataset.ev); if (e && on.blink) on.blink(e); }, 450); });
evBox.addEventListener("mouseleave", () => { over = null; clearTimeout(overT); }); const press = (ev, q) => { if (ev.key !== "Enter" && ev.key !== " ") return; const r = ev.target.closest(q); if (r && !ev.target.closest("button.more")) { ev.preventDefault(); r.click(); } };
evBox.addEventListener("keydown", ev => press(ev, ".ev"));

// ---- the lists: Israel, the others on the map, elsewhere; in the panel where the screen has no room for cards on the map
const left = $("left"), topbox = $("topbox"), LEFTS = [...left.children], open = new Set(); let st = null, selected = null, wrote = {};
export const chosenId = () => selected;
function placeLists() { const to = laptop() ? left : topbox; if (LEFTS[0].parentNode !== to) for (const n of LEFTS) to.appendChild(n); wrote = {}; if (st) lists(st); }
const VERB = {dwelt: "dwelt in", held: "held", ruled: "ruled", border: "had", land: "lay in"}, says = f => f.relation === "dwelt" && /^(by|along|in|below|beyond|that) /.test(f.place) ? "dwelt" : VERB[f.relation] || "";
export const swatch = f => (f.shape && f.shape.col) || "#8a8173", TRACK = "#1f4fa6", LAND = "#607ead", tint = k => k.tint === "fathers" ? "#7d99cb" : LAND;
const more = (k, name) => `<button type="button" class="more" data-k="${esc(k)}" aria-expanded="${open.has(k)}" aria-label="${open.has(k) ? "Less" : "More"} about ${esc(name)}">${open.has(k) ? "−" : "+"}</button>`, det = (k, h) => `<div class="det"${open.has(k) ? "" : " hidden"}>${h}</div>`;
const line = (id, sw, name, k, h, dash) => `<div class="row${selected === id ? " sel" : ""}"${id ? ` data-id="${id}" tabindex="0" role="button"` : ""}><span class="sw${dash ? " dash" : ""}" style="${sw}"></span><div><div class="who">${esc(name)}${more(k, name)}</div>${det(k, h)}</div></div>`;
const span = f => (f.stated || f.seg).map(([a, b]) => b === a ? `${Math.floor(a)}` : b === 3000 ? `${Math.floor(a)} on` : `${Math.floor(a)}–${Math.floor(b)}`).join("; "), when = t => `<div class="when">${t}</div>`;
const factRow = f => line(f.id, `background-color:${swatch(f)}`, f.group, f.id, when(`${says(f)} ${esc(f.place)}`) + when(`Stated ${span(f)} (${esc(f.src || "the Inventory")})`));
const onMap = f => { const r = S.VIEW(st.view).rect, s = f.shape, L = s.lps && s.lps.length ? s.lps : [[s.bb[0] + s.bb[2] / 2, s.bb[1] + s.bb[3] / 2]]; return L.some(p => p[0] >= r[0] && p[0] <= r[0] + r[2] && p[1] >= r[1] && p[1] <= r[1] + r[3]); };
const cap = s => s[0].toUpperCase() + s.slice(1);
function israelRows(y) {
  if (S.fresh(y)) return S.FR.list.filter(r => !(r.from > y)).map(r => { const f = r.id && S.FACTS.find(x => x.id === r.id), k = f ? f.id : "R:" + r.name; return line(f ? f.id : "", f ? `background-color:${swatch(f)}` : "background:none", r.name, k, when(esc(r.verse) + (f ? "" : ", its name at OpenBible's site"))); }).join("");
  const I = S.T.israel, k = st.stop >= 0 ? S.K[st.stop] : null, nx = k && S.K[st.stop + 1]; let h = "";
  if (k && y < S.END) { const ok = S.dwelt(st.stop, y), c = tint(k); h += line("TRACK", `background-color:${c};border-color:${c}`, cap(k.who), "TRACK", when(`${ok ? "dwelt in" : "last stated in"} ${esc(k.place)}`) + when(ok ? "stated · " + esc(k.refs) : `not stated in these years (last ${Math.floor(k.e - .01)}${nx ? `; next ${Math.floor(nx.a)}, ${esc(nx.place)}` : ""})`), !ok); }
  for (const t of I.tribes) { const L = I.towns.filter(x => x.tribe === t.key), n = L.filter(x => S.townOn(x, y)).length, out = L.filter(x => x.a == null).length; if (n) h += line("T:" + t.key, `background-color:${LAND}`, t.name, "T:" + t.key, when(`${n} town${n > 1 ? "s" : ""} of its lot${out ? ` · ${out} not driven out` : ""}`)); }
  const tk = I.taken.filter(t => S.takenOn(t, y, st.told)), lv = I.levites.filter(t => S.leviteOn(t, y, st.told)).length;
  if (tk.length) h += line("", `background-color:${LAND}`, "Israel", "TAKEN", when(`took ${esc(tk.map(t => t.name).join(", "))}`) + when(`taken and not burned (${esc([...new Set(tk.map(t => t.ref.split(":")[0]))].join("; "))})`));
  if (lv) h += line("LEV", `background-color:${I.leviteColour};border-color:${I.leviteColour}`, "The Levites", "LEV", when(lv === I.levites.length ? `${lv} cities among the tribes (Joshua 21)` : `${lv} of their cities, in the land of Judah (Joshua 21; 2 Chronicles 11:14)`));
  return h || `<div class="empty">${y > 3000 ? "None." : "Not yet born."}</div>`;
}
export function lists(s) {
  st = s; if (LEFTS[0].parentNode === left) return; const y = s.y, fr = S.fresh(y), at = {stop: s.stop, ruin: s.told.has(S.RUIN.ev)}, L = S.FACTS.filter(f => S.factOn(f, y, at)).sort((a, b) => a.group.localeCompare(b.group)), put = (id, h) => { if (wrote[id] !== h) { wrote[id] = h; $(id).innerHTML = h; } };
  $("israel").previousElementSibling.textContent = fr ? "In these years" : "Israel"; put("israel", israelRows(y)); for (const id of ["list", "else"]) { const b = $(id), d = fr ? "none" : ""; b.style.display = b.previousElementSibling.style.display = d; }
  put("list", L.filter(onMap).map(factRow).join("") || '<div class="empty">None gathered for this year.</div>'); put("else", L.filter(f => !onMap(f)).map(factRow).join("") || '<div class="empty">None.</div>');
}
const relist = () => { wrote = {}; if (st) lists(st); };
function listClick(e) {
  const m = e.target.closest("button.more"); if (m) { const k = m.dataset.k, o = !open.has(k); if (o) open.add(k); else open.delete(k); const d = m.closest(".row").querySelector(".det"); if (d) d.hidden = !o; m.textContent = o ? "−" : "+"; m.setAttribute("aria-expanded", String(o)); m.setAttribute("aria-label", m.getAttribute("aria-label").replace(/^(More|Less)/, o ? "Less" : "More")); wrote = {}; return; }
  const h = e.target.closest("h2.fold"); if (h) return h.setAttribute("aria-expanded", String(h.getAttribute("aria-expanded") !== "true")); const r = e.target.closest(".row"); if (r && r.dataset.id) detail(r.dataset.id);
}
for (const b of [left, topbox]) { b.addEventListener("click", listClick); b.addEventListener("keydown", e => press(e, ".row[data-id], h2.fold")); }

// ---- what was clicked: its facts, in the panel's Selected or in a card beside the click
const D = $("detail"), gcard = $("gcard"), body = gcard.querySelector(".body"), k = (a, b) => `<div><span class="k">${a}:</span> ${b}</div>`; let gAt = null, cards = null;
const OB = () => `OpenBible.info's confidence for that site, how far the reference works it cites agree (its data of ${esc(S.T.years.bc.ob_copy || "10/31/2021")}, the time-weighted score). Compare it with the other candidate sites; it is not the chance that the site is right`;
const put = (id, h) => { selected = id; D.classList.remove("empty"); D.innerHTML = h; relist(); };
export function detail(id, lev) {
  const y = EX, I = S.T.israel, told = st ? st.told : new Set(); choose(null); C.touch();
  if (id === "TRACK") { const j = st && st.stop >= 0 ? st.stop : S.idxAt(y); if (j < 0) return; const t = S.K[j], n = S.K[j + 1]; return put(id, `<div><b>${esc(cap(t.who))}</b> dwelt in <b>${esc(t.place)}</b></div>` + k("Verses", esc(t.refs)) + k("When", `${Math.floor(t.a)}–${Math.floor(t.e)}: ${esc(t.time_basis)}${S.dwelt(j, y) ? "" : "; not stated after that until the next place"}`) + k("From", esc(t.source)) + (t.site ? k("Site", esc(t.site)) : "")
    + (n ? k("Next", `${esc(n.place)} (${Math.floor(n.a)}; ${esc(n.refs)})${n.via_names && n.via_names.length ? `, by ${esc(n.via_names.join(", "))} (${esc(n.via_refs)})` : ""}`) : "") + `<div style="margin-top:6px"><span class="k">Its places:</span> ${S.K.map(x => `${esc(x.place)} (${Math.floor(x.a)})`).join(" · ")}</div>`); }
  if (id === "LEV") { const L = I.levites.filter(t => S.leviteOn(t, y, told)), names = a => esc(a.map(t => t.name).join(", ")); return put(id, (lev ? `<div><b>${esc(lev.name)}</b>, a city of ${esc(lev.family)}${lev.refuge ? ", a city of refuge" : ""} (${esc(lev.refuge ? lev.refuge + "; " + lev.ref : lev.ref)})${lev.figure ? ` · OpenBible.info's confidence ${esc(lev.figure)}` : ""}</div>` : "") + `<div><b>The cities of the Levites</b> (Joshua 21)</div>`
    + ["the priests", "the Kohathites", "the Gershonites", "the Merarites"].map(f => [f, L.filter(t => t.family === f)]).filter(r => r[1].length).map(([f, a]) => k(f, names(a))).join("") + (L.some(t => t.refuge) ? k("cities of refuge", names(L.filter(t => t.refuge)) + " (Joshua 20:7–8)") : "")); }
  if (id.startsWith("T:")) { const t = S.TRIBE[id.slice(2)], L = I.towns.filter(x => x.tribe === t.key), on = L.filter(x => S.townOn(x, y)), out = L.filter(x => x.a == null), a = I.allotment.find(x => x.tribe === t.key && x.d);
    return put(id, `<div><b>${esc(t.name)}</b>: the towns of its lot (the Inventory: 'located in' its inheritance, or 'owner' the tribe)</div>` + k("From", t.start != null ? Math.floor(t.start) + ", the year the Inventory gives the tribe its lot" : "—") + k(`Towns shown (${on.length})`, esc(on.map(x => x.name).join(", "))) + (out.length ? k("Not driven out", esc(out.map(x => x.name + " — " + x.note).join("; "))) : "")
      + k("Borders", a ? `straight dotted lines between the points the Inventory lists, in the text's order (${esc([].concat(a.points || []).join(", "))}): between named points, the course not given by the text` : "the Inventory lists too few points OpenBible places to draw them")); }
  const f = S.FACTS.find(x => x.id === id); if (!f) return; choose(f.sk); C.touch(); if (f.region) return put(id, `<div><b>${esc(f.group)}</b>, ${esc(f.said || "a region the Gospels name")}</div>` + k("Verse", esc(f.refs.join("; "))) + k("When", esc(f.shown || `shown from ${S.FR.from}, the fresh start at the Gospel years (Study 42)`)) + k("Shape", esc(f.shape_source)));
  const site = f.site ? `${esc(f.site)}, ${esc(f.figure || "")} (OpenBible.info${f.open ? "; an open dot, under 70%" : ""})` : "—", when = (f.stated || f.seg).map(([a, b]) => b === 3000 ? `stated from ${Math.floor(a)}, with no end given` : `stated ${Math.floor(a)}${b !== a ? "–" + Math.floor(b) : ""}`).join("; "), mates = S.BYSK.get(f.sk).filter(x => x !== f).map(x => x.group);
  put(id, `<div><b>${esc(f.group)}</b> ${says(f)} <b>${esc(f.place)}</b></div>` + k("Verses", esc(f.refs.join("; "))) + k("When", esc(when)) + k(`As ${esc(f.src || "the Inventory")} gives it`, esc(f.why || "—")) + k("From", `${esc(f.basis)}, ${esc(f.confidence)}`) + `<div><span class="k">Site:</span> ${site} · <span class="k">grid</span> ${esc(f.grid)}${st && !onMap(f) ? " (off this map)" : ""}</div>`
    + k("Shape", esc(f.shape_source) + (mates.length ? ` (shared with ${esc([...new Set(mates)].join("; "))})` : "")) + (f.note ? `<div style="margin-top:4px">${esc(f.note)}</div>` : ""));
}
const KINDS = {named: "a place named", down: "a place destroyed or taken; a battle", built: "a place built", birth: "a birth", death: "a death", israel: "Israel and its fathers", acts: "the apostles", other: "an event"};
export function eventDetail(e) {
  const where = S.placeName(e.pid, e.place, S.evAt(e)), site = e.site && !(where !== e.place && where === e.site) ? e.site : null, bc = e.bc || S.bcText(e.yr), sp = e.span || [];
  put(e.id, `<div><b>${esc(e.t)}</b></div>` + k("When", `year ${e.yr} from Adam${bc ? " · " + esc(bc) : ""}${e.how === "the track" || !e.how ? "" : e.s19 || e.conf != null ? ` · ${esc(e.how)}${e.conf != null ? `, Study 19's confidence ${e.conf}%` : ""}` : ` · dated by the Inventory: ${esc(e.how)}${sp[1] && sp[1] !== sp[0] ? ` (${sp[0]}–${sp[1]})` : ""}`}`) + k("Where", `${esc(where)}${site ? " · " + esc(site) : ""}${e.px ? (on.inView(e) ? "" : " (off this map)") : " (no site)"}`) + k("Verse", esc(e.ref)) + k("Kind", KINDS[e.kind] || "an event"));
}
export function stopDetail(s) {
  const e = S.EVBY.get(s.ev), seen = [...new Set(S.JS.filter(x => x.pid === s.pid && x.a <= EX + 1e-9).map(x => Math.floor(x.a)))], site = s.site && s.figure ? s.site.replace(new RegExp(",\\s*" + s.figure + "$"), "") : s.site;
  put("J:" + s.pid, `<div><b>${esc(S.placeName(s.pid, s.place, s.a))}</b>, a stop of Jesus' track</div>` + (site ? k("Site", `${esc(site)}${s.figure ? `, ${esc(s.figure)}: ${OB()}${s.open ? "; an open ring on the map, under 70%" : ""}` : " (OpenBible.info)"}.`) : "") + (e ? k("Event", `${esc(e.t)} (${esc(e.ref)})`) : s.ref ? k("Verse", esc(s.ref)) : "") + (seen.length > 1 ? k("His visits shown so far", seen.join(", ")) : "")); markRows(s.pid);
}
export const nameCards = () => cards ||= fetch(S.fileOf("name-cards")).then(r => r.json()).catch(() => ({}));
export async function nameDetail(v, fig, title) {            // a name of the map: its years, its verses
  const N = await nameCards(), c = N[v.id] || {}, y = Math.floor(EX), dim = (c.dims || []).find(d => y >= d[0] && (d[1] == null || y < d[1])), all = Object.values(N).filter(x => x.of === c.of && x.role !== "main");
  put("N:" + v.id, `<div><b>${esc(title || v.text)}</b>${c.place && c.place !== title && c.place !== v.text ? ` <span class="k">(the Inventory's ${esc(c.place)})</span>` : ""}</div>` + (fig ? k("Site", `${esc(fig)}: ${OB()}.`) : "") + k("Shown", esc(nameWhen(c, dim))) + (c.drawn ? k("Drawn", esc(c.drawn) + ".") : "") + (c.cites ? k("Verses", esc(c.cites)) : "") + (c.dims ? k("Dimmed", c.dims.map(d => `${d[0]}–${d[1] ?? ""}: ${esc(d[2])}`).join("; ")) : "")
    + (all.length > 1 ? k("Its names", all.map(x => `${esc(x.text)} ${x.a != null ? `(${x.a}–${x.b ?? ""})` : "(—)"}`).join(" · ")) : "") + (c.how ? k("Joined by", esc(c.how) + (v.pid ? " · " + v.pid : "")) : ""));
}
export function nameWhen(c, dim) {
  if (c.basis === "undated") return "near in, from the Gospel years on; its first mention is not dated"; if (c.basis === "always") return "shown at every year"; if (c.basis === "standing") return `standing by ${c.a}: ${c.from_event}`; if (c.basis === "not in Scripture") return "a name the Base Map gives, not Scripture; shown at every year"; if (c.basis === "not yet in the Inventory") return "not yet in the Inventory (shown with all names only)"; if (c.a == null) return "not yet dated in the Inventory (shown with all names only)";
  return (c.basis === "named" ? `named at ${c.from_event} (${c.a})` : c.basis === "Study 19" ? `from ${c.from_event} (${c.a}), as Study 19 places it` : `first mention: ${c.from_event} (${c.a})`) + (c.since != null && c.since > c.a ? `; on the map from ${c.since}, the place's own year (Study 19)` : "") + (c.b != null ? `; until ${c.until_event} (${c.b})` : "") + (dim ? `; ${dim[2].split(" (")[0]}` : "");
}
export function placeDetail(it) {                            // a place called out: its other names, its site, this year's events there
  const s = S.T.places.sites[it.ob], rec = S.T.places.other[String(it.name || "").toLowerCase()], others = rec ? ["then", "also", "later"].flatMap(w => (rec[w] || []).map(([n, v]) => `${w} ${esc(n)} (${esc(v)})`)) : [], y = Math.floor(EX), evs = S.EV.filter(e => e.pid && e.pid === it.pid && Math.floor(S.evAt(e)) === y);
  put("P:" + (it.pid || it.name), `<div><b>${esc(S.titled(it.name))}</b></div>` + (others.length ? k("Its other names", others.join("; ")) : "") + (s && s.site ? k("Site", `${esc(s.site)}, ${esc(s.fig || "")}: ${OB()}.`) : "") + (s && s.cf ? `<div><span class="k">*</span> The site does not fit what the text says of it: ${esc(s.cf)}.</div>` : "") + (it.ref ? k("Verse", esc(it.ref)) : "") + (evs.length ? k("This year there", evs.map(e => `${esc(e.t)} (${esc(e.ref)})`).join("; ")) : "")); markRows(it.pid);
}
const kindOf = () => { const s = String(selected || ""), f = S.FACTS.find(x => x.id === s); return s === "TRACK" || s === "LEV" || s.startsWith("T:") ? "Israel" : s.startsWith("P:") ? "Place" : f ? f.region ? "Region" : st && onMap(f) ? "Others on the map" : "Elsewhere" : ""; };
function fill() {
  const divs = [...D.children].filter(n => n.tagName === "DIV"); if (!divs.length) return false; const first = divs[0].cloneNode(true), b = first.querySelector("b"), name = b ? b.textContent : first.textContent; if (b) b.remove(); const l = first.innerHTML.trim().replace(/^[,:;]\s*/, ""); let dl = "", notes = "";
  for (const d of divs.slice(1)) { const q = d.firstElementChild, lead = q && q.previousSibling; if (q && q.classList.contains("k") && (!lead || !lead.textContent.trim())) { const c = d.cloneNode(true); c.firstElementChild.remove(); dl += `<dt>${esc(q.textContent.replace(/:\s*$/, ""))}</dt><dd>${c.innerHTML.trim()}</dd>`; } else notes += `<div class="note">${d.innerHTML}</div>`; }
  const kd = kindOf(); body.innerHTML = `${kd ? `<div class="kind">${esc(kd)}</div>` : ""}<h3>${esc(name)}</h3>${l ? `<div class="when">${l}</div>` : ""}${dl ? `<dl>${dl}</dl>` : ""}${notes}`; gcard.setAttribute("aria-label", name); return true;
}
function place() { if (!gAt) return; const B = $("mapbox"), W = B.clientWidth, H = B.clientHeight, w = gcard.offsetWidth, h = gcard.offsetHeight; let x = gAt[0] + 18; if (x + w > W - 8) x = gAt[0] - 18 - w; gcard.style.left = Math.max(8, Math.min(x, W - w - 8)) + "px"; gcard.style.top = Math.max(8, Math.min(gAt[1] - 24, H - h - 8)) + "px"; }
export function cardAt(e) { if (!laptop()) return; if (!fill()) return cardOff(); const r = $("mapbox").getBoundingClientRect(); gAt = [e.clientX - r.left, e.clientY - r.top]; gcard.hidden = false; gcard.style.animation = "none"; void gcard.offsetWidth; gcard.style.animation = ""; gcard.scrollTop = 0; place(); }
export function cardOff() { gcard.hidden = true; gAt = null; choose(null); C.touch(); }
gcard.querySelector(".x").addEventListener("click", cardOff); addEventListener("resize", () => { if (!laptop()) { if (gAt) cardOff(); } else place(); });

// ---- the story in words for a screen reader: one message in two seconds at most, an arrival first
const live = $("live"); let liveAt = -1e9, extra = 0, liveT = 0;
export function speak(text, first) { if (on.dragging()) return; const n = performance.now(); clearTimeout(liveT); if (first || n - liveAt >= 2000) { live.textContent = text; liveAt = n; extra = 0; } else { extra++; liveT = setTimeout(() => { live.textContent = `and ${extra} more event${extra > 1 ? "s" : ""}`; liveAt = performance.now(); extra = 0; }, 2000 - (n - liveAt)); } }
export const say = e => { const n = S.telling.short && S.noteOf(e); if (on.rate() <= 1.01) speak(n ? n.head : `${e.t}, ${e.ref}`); };
export const sayText = t => { if (on.rate() <= 1.01) speak(t); };
export const sayStop = s => speak(`Year ${Y}, ${S.bcText(Y)}. ${cap(s.who)} at ${s.place}. ${s.places.map(p => S.titled(p.name)).join(". ")}`, true);
export function playing(v) { const b = $("play"); if (v) b.classList.remove("invite"); b.textContent = v ? "Pause" : "Play"; b.setAttribute("aria-pressed", v ? "true" : "false"); document.body.classList.toggle("playing", v); }
export const invite = () => { const b = $("play"); b.classList.remove("invite"); void b.offsetWidth; b.classList.add("invite"); };
