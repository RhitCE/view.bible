// story.js: the story's files read in, and what is true in each year: who dwells where, where Israel and Jesus are, which
// view a year rests in, which events come in which order. Nothing here draws or waits; the same year gives the same answer.
const ver = (import.meta.url.match(/\/app-(v\d+)\//) || [])[1], at = f => new URL("../../story/" + f + ".json" + (ver ? "?" + ver : ""), import.meta.url).href;   // (as posted, the programs stand in a folder of their version, and the story is read by it: old and new never mix)
export const fileOf = at;
export const T = {};                                         // the story's data
export const FILES = ["years", "areas", "israel", "jesus", "ways", "events", "names", "places", "people", "battles", "routes", "summary", "city"];
// how the story is told, one of three ways (the owner, 12/28/2026; the map opens with the short one, summary): events, each
// event's title and its reference and no other words (bare); summary, each event in one to three short sentences; scripture, in
// Scripture's own words. The first two go at a quicker pace (short)
export const TELLS = ["events", "summary", "scripture"], telling = {by: "summary", short: true, bare: false};
export function tellBy(v) { telling.by = TELLS.includes(v) ? v : "summary"; telling.short = telling.by !== "scripture"; telling.bare = telling.by === "events"; }
export const JFROM = 3944;
export let K, JS, WY, EV, EVBY, SHAPES, FACTS, BYSK, MAX, MIN, END, FR, KEV, AEV, ASTOP, TRIBE;
const ITEM_END = 3000;                                       // the data's own mark for a fact with no end given
export const endOf = b => b == null || b === ITEM_END ? MAX + 1 : b;

export async function load() {
  await Promise.all(FILES.map(async f => { const r = await fetch(at(f)); if (!r.ok) throw new Error("story file " + f + ": " + r.status); T[f] = await r.json(); }));
  const Y = T.years; MIN = Y.min; MAX = Y.max; END = Y.trackEnd; FR = Y.fresh; K = T.israel.stops; JS = T.jesus; WY = T.ways; EV = T.events.events; SHAPES = T.areas.shapes; FACTS = T.areas.facts;
  for (const f of FACTS) { f.shape = SHAPES[f.sk] || null; f.refs ||= []; } BYSK = new Map(Object.keys(SHAPES).map(k => [k, FACTS.filter(f => f.sk === k)]));
  TRIBE = Object.fromEntries(T.israel.tribes.map(t => [t.key, t]));
  EVBY = new Map(EV.map(e => [e.id, e])); for (const e of EV) { e.more ||= []; e.st = T.israel.stations[e.id] ?? null; if (!e.px && e.vk != null && K[e.vk].via[e.vi]) e.px = K[e.vk].via[e.vi]; }
  KEV = EV.filter(e => e.kings && e.v).sort((a, b) => a.so - b.so); AEV = EV.filter(e => e.acts && e.v).sort((a, b) => a.so - b.so);
  ASTOP = [...new Set(AEV.map(evAt).concat(WY.filter(L => !L.kings).map(L => L.a)))].sort((a, b) => a - b);
  for (const e of T.routes.plan.ev || []) if (T.events.otherNotes[e.id]) e.note = T.events.otherNotes[e.id];   // the routes' own events, their words with them
  tribesWithTowns(); stopsOnDots();
  return T;
}
export const cen = pts => { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); } return [(x0 + x1) / 2, (y0 + y1) / 2]; };
// the Base Map's own dot for a place, in the finest of its windows that has one
export function dotOf(pid) {
  if (dotOf.m === undefined) { dotOf.m = new Map(); for (const w of [...T.names.windows].sort((a, b) => a.tr[2] - b.tr[2])) { const by = new Map(w.symbols.map(s => [s.id, s]));
    for (const l of w.labels) if (l.pid && l.sym && by.has(l.sym) && !dotOf.m.has(l.pid)) { const p = by.get(l.sym).parts[0].a; if (p.cx != null) dotOf.m.set(l.pid, [w.tr[0] + p.cx * w.tr[2], w.tr[1] + p.cy * w.tr[2]]); } } }
  return pid ? dotOf.m.get(pid) || null : null;
}
function stopsOnDots() {                                     // a stop at one town: Israel's circle centred on the town's own dot
  for (const k of K) { const ps = k.places || []; if (ps.length !== 1 || ps[0].region || !ps[0].pid) continue; const p = dotOf(ps[0].pid) || ps[0].px; if (!p) continue;
    const c = cen(k.pts), dx = p[0] - c[0], dy = p[1] - c[1]; if (Math.hypot(dx, dy) < 40) k.pts = k.pts.map(q => [q[0] + dx, q[1] + dy]); }
  for (const e of EV) if (e.k != null && (e.id === K[e.k].id || (!e.px && e.atstop))) e.px = cen(K[e.k].pts);
}
function tribesWithTowns() {                                 // the tribes with towns and no border: named at the middle of their first towns
  const I = T.israel, med = v => { const s = [...v].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  for (const t of I.tribes) if (!I.allotment.some(a => a.tribe === t.key)) { const all = I.towns.filter(x => x.tribe === t.key && x.a != null); if (!all.length) continue; const a0 = Math.min(...all.map(x => x.a)), first = all.filter(x => x.a < a0 + 1);
    I.allotment.push({tribe: t.key, a: a0, b: all.some(x => x.b == null) ? null : Math.max(...all.map(x => x.b)), lx: med(first.map(x => x.x)), ly: med(first.map(x => x.y)), d: null}); }
}

// ---- years
export const bcText = y => { const Y = T.years.bc; return y < Y.first_bc ? "" : Y.link - y > 0 ? `c. ${Y.link - y} BC` : `c. AD ${y - Y.link + 1}`; };
export const fresh = y => y >= FR.from;                      // the Gospel years, the map afresh
export const inActs = y => y >= T.years.actsFrom - 1e-9;
export const evAt = e => e.at ?? e.yr;
export const dwelt = (j, y) => { const k = K[j], n = K[j + 1]; return y < k.e || !!(n && k.e >= n.a - 1e-6 && y < Math.floor(n.a + 1e-9) + 1); };   // at the stop still: its stated years, and on until they leave it where the next stop follows at once
export const idxAt = y => { if (y < K[0].a || y >= END) return -1; let i = 0; while (i + 1 < K.length && K[i + 1].a <= y) i++; return i; };
export const jsIdxAt = y => { if (y < JFROM - 1e-9 || inActs(y)) return -1; let i = -1; while (i + 1 < JS.length && JS[i + 1].a <= y + 1e-9) i++; return i; };
export const wIdxAt = y => { const whole = Number.isInteger(y); let i = -1; while (i + 1 < WY.length && (whole ? WY[i + 1].due : WY[i + 1].a) <= y + 1e-6) i++; return i; };
export const wayNow = y => { const i = wIdxAt(y), L = WY[i]; if (y >= JFROM - 1e-9 && !inActs(y)) return -1; return L && Math.floor(y + 1e-9) <= L.end && !(inActs(y) && L.kings) ? i : -1; };

// ---- the view a year rests in
export const VIEW = v => T.years.views[v], wideOf = v => VIEW(v).of || v;   // of: a nearer look at another view, whose events and battles it keeps
export const nearer = y => { const N = VIEW("gilgal"); return y < END && Math.floor(y + 1e-9) >= N.years[0] && Math.floor(y + 1e-9) <= N.years[1]; };   // the years the map stays near in, 2553 to 2559, wherever it goes; its battles alone have their own (12/30/2026)
export const inCity = p => { const r = VIEW("city").rect; return !!p && p[0] > r[0] && p[0] < r[0] + r[2] && p[1] > r[1] && p[1] < r[1] + r[3]; };   // at Jerusalem or close by it, to Bethany
let LONG = null; const many = i => { if (!LONG) { LONG = new Set(); for (let a = 1; a < JS.length; a++) { if (!inCity(JS[a].px)) continue; let b = a; while (b + 1 < JS.length && inCity(JS[b + 1].px)) b++; const to = b + 1 < JS.length ? JS[b + 1].a : T.years.actsFrom; if (EV.filter(e => inCity(e.px) && evAt(e) > JS[a].a - 1e-6 && evAt(e) < to - 1e-6).length > 2) for (let k = a; k <= b; k++) LONG.add(k); a = b; } } return LONG.has(i); };   // the nearest view of Jerusalem is for three events or more there one after another, not for one or two (the owner, 01/02/2027)
export function jesusRest(i) { const s = JS[i], r = VIEW("canaan").rect; if (s && i > 0 && inCity(s.px)) return many(i) ? "city" : "jerusalem"; if (!s || s.view === "canaan" || i < 1) return s ? s.view : "canaan";
  const inR = q => q.px[0] > r[0] && q.px[0] < r[0] + r[2] && q.px[1] > r[1] && q.px[1] < r[1] + r[3]; return inR(s) && !inR(JS[i - 1]) ? "canaan" : s.view; }
export const told = {ok: () => true};                         // which events are told (the kinds asked for): only those move the year's view
function kingsView(y) { const i = wIdxAt(y), L = i >= 0 && WY[i].kings ? WY[i] : null; if (L && !Number.isInteger(y) && L.a > y - .001) return L.view;
  let v = L ? L.view : "canaan", so = L ? L.so : -1; for (const e of KEV) { if (e.yr > y + 1e-9) break; if (e.so > so && told.ok(e)) { so = e.so; v = e.v; } } return v; }
function actsView(y) { let v = AEV[0].v, so = -1; for (const e of AEV) if (evAt(e) <= y + 1e-6 && e.so > so) { so = e.so; v = e.v; } for (const L of WY) if (!L.kings && L.a <= y + 1e-6 && L.so > so) { so = L.so; v = L.view; } return v; }
const viewAt0 = y => { if (y >= END) return "canaan"; const i = idxAt(y), Y = T.years; return i < 0 ? (y < Y.arkEnd ? "eden" : y < Y.scatter ? "shinar" : y < Y.join ? "nations" : "overview") : K[i].view; };
export const viewAt = y => inActs(y) ? actsView(y) : y >= JFROM - 1e-9 ? (jsIdxAt(y) < 0 ? "canaan" : jesusRest(jsIdxAt(y))) : y >= 3001 - 1e-9 ? kingsView(y) : viewAt0(y);
export function stopRect(k, base) {                          // a stop's view moved just enough to hold the stop well inside
  const r = [...(base || VIEW(k.view).rect)], xs = k.pts.map(p => p[0]), ys = k.pts.map(p => p[1]), mx = r[2] * .14, my = r[3] * .14, x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  if (x0 < r[0] + mx) r[0] = x0 - mx; else if (x1 > r[0] + r[2] - mx) r[0] = x1 + mx - r[2];
  if (y0 < r[1] + my) r[1] = y0 - my; else if (y1 > r[1] + r[3] - my) r[1] = y1 + my - r[3];
  return r;
}
export const viewRect = v => { const r = [...VIEW(v).rect]; if (v === "eden") r.wide = 5.187; if (v === "nations") r.inside = true; return r; };   // Eden far enough out to be lettered; the nations kept on the ground

// ---- who dwells where. at: {stop: the stop Israel has reached, ruin: the plain's cities already burnt}
export const RUIN = {ev: "EVT-00022", yr: 2107};
export const isRuin = f => (f.seg || []).some(([a, b]) => a === 2107 && b === 2107);
export function factOn(f, y, now) {
  if (fresh(y) !== !!f.region) return false;
  if (now && now.ruin && Math.floor(y) === RUIN.yr && isRuin(f)) return false;
  const reached = j => y >= END || !now || now.stop >= j;
  for (const [a, b] of f.seg) if (y >= a && y < (b === ITEM_END ? MAX + 1 : b + 1)) {
    if (f.ak >= 0 && Math.floor(y) === Math.floor(K[f.ak].a) && !reached(f.ak)) return false;   // Israel's land waits for Israel to reach it
    if (f.lk >= 0 && Math.floor(y) === Math.floor(K[f.lk].a) && reached(f.lk)) return false;     // and the land it takes the place of gives way then
    return true;
  }
  return false;
}
export function areasAt(y, now) { const out = new Map(); for (const f of FACTS) if (f.sk && factOn(f, y, now)) { const o = out.get(f.sk); if (!o) out.set(f.sk, {o: f.strength, facts: [f]}); else { o.o = Math.max(o.o, f.strength); o.facts.push(f); } } return out; }
export const townOn = (t, y) => t.a != null && y >= t.a && y < endOf(t.b);
export const takenOn = (t, y, seen) => y >= t.a && y < endOf(t.b) && (Math.floor(y) > Math.floor(t.a) || seen.has(t.eid));
export const leviteOn = (t, y, seen) => y >= t.a && (Math.floor(y) > t.a || seen.has(t.eid)) && (t.off ? y < t.b || (Math.floor(y) === t.b && !seen.has(t.off)) : y < t.b + 1);
export const allotOn = (a, y) => y >= a.a && y < endOf(a.b) && !fresh(y);

// ---- names by year
const norm = s => String(s || "").toLowerCase().replace(/[*‡]/g, "").replace(/^the\s+/, "").replace(/\s+/g, " ").trim();
let G, DRAWN, KEEP, DROP;
export function keptFresh(v, y) {                            // a map name kept from the Gospel years on
  G ||= new Set(FR.gospel); DRAWN ||= new Set(FR.drawn); KEEP ||= new Set(FR.keep.map(norm)); DROP ||= new Set(FR.drop.map(norm));
  const tx = norm(v.text), pl = norm(v.place), later = FR.later || {};
  if (v.kg || DROP.has(tx) || DROP.has(pl)) return false; if (KEEP.has(tx) || KEEP.has(pl)) return true;
  if (v.kind === "spot height" || /^\d+\*?$/.test(String(v.text).trim())) return false; if (v.pid && DRAWN.has(v.pid)) return false;
  if (v.pid && later[v.pid] != null && y >= later[v.pid]) return true; return !!(v.pid && G.has(v.pid));
}
export const placeName = (pid, name, y) => pid && (FR.names || {})[pid] && fresh(y) ? FR.names[pid] : name;   // the lake by the Gospels' own name
export function nameRow(y) { const ys = T.names.years.ys; let i = 0; while (i + 1 < ys.length && ys[i + 1] <= y) i++; return i; }
const bits = new Map();
export function bitOn(kind, i, n) { const k = kind + i; let b = bits.get(k); if (!b) { const s = atob(T.names.years[kind][i]); b = Uint8Array.from(s, c => c.charCodeAt(0)); bits.set(k, b); } return (b[n >> 3] >> (n & 7) & 1) === 1; }

// ---- the events and their order
export const byStory = (a, b) => a.so != null && b.so != null ? a.so - b.so : (a.ord || 0) - (b.ord || 0) || (a.ord ? (b.k != null) - (a.k != null) : 0) || evAt(a) - evAt(b);
export const stopFirst = (k, e) => k.so != null && e.so != null ? k.so < e.so : !!(k.ord && e.ord && k.ord <= e.ord);
export const evFirst = (e, k) => e.so != null && k.so != null ? e.so < k.so : !e.ord || e.ord < (k.ord || 0);
export const lastOf = e => { const l = e.span && e.span[1] != null ? e.span[1] : evAt(e); return Number.isInteger(l) ? l + .999 : l; };
export function homeOf(e) {                                  // the stop an event drops in at
  if (e.k != null) return e.k; if (e.vk != null) return e.vk; if (e.st != null) return K.findIndex(k => k.stations);
  const t = evAt(e), end = lastOf(e); let h = idxAt(t); for (let j = Math.max(h + 1, 0); j < K.length && K[j].a <= end + 1e-9; j++) if (K[j].a > t - 1e-9 && stopFirst(K[j], e)) h = j; return h;
}
export const BIRTH = "EVT-02770", isJ = e => e.jesus || e.id === BIRTH;
export const titled = s => String(s || "").replace(/^(a|an|the) /, (m, w) => w[0].toUpperCase() + w.slice(1) + " ").replace(/^./, c => c.toUpperCase());
export function personOf(e) {
  if (!e || (e.kind !== "birth" && e.kind !== "death")) return null; const m = /^(?:Birth|Death) of (.+)$/.exec(e.t || ""); return m ? {kind: e.kind, who: m[1], line: telling.bare ? titleRef(e) : e.t, ev: e.id} : null;
}
// ---- the words an event, a journey or a battle's step is told with
const said = t => t ? {head: t} : null;
export const titleRef = e => e.ref ? `${e.t} (${e.ref})` : e.t;
export const noteOf = e => telling.bare ? personOf(e) && e.k == null ? null : {head: titleRef(e)} : telling.short ? said(T.summary.events[e.id] ?? (personOf(e) ? "" : e.t)) : e.note || null;
export const moveOf = id => telling.bare ? null : telling.short ? said(T.summary.moves[id]) : T.events.moves[id];
export const wayOf = n => telling.bare ? null : telling.short ? said(T.summary.ways[n]) : WY[n].note;
export const stepOf = (bt, k) => telling.bare ? (bt.steps[k].ev || []).map(id => EVBY.get(id)).filter(Boolean).map(titleRef) : [telling.short && (T.summary.steps[bt.id] || [])[k] || bt.steps[k].text];   // (by the events alone: those the step tells, which may be none)
export const allVerses = n => n ? [[n.w, n.ref, n.by], [n.w2, n.ref2, n.by2], ...(n.more || [])].filter(v => v[0]) : [];   // a note's verses: [words, reference, who speaks and to whom, where the words do not say it]
export const verses = n => { let was = ""; return allVerses(n).map(([w, r, by = ""]) => { const b = by && by !== was ? by + ":" : ""; was = by; return [w, r, b]; }); };   // who speaks shown once, where the next verse goes on with the same
export const wordsIn = t => String(t || "").split(/\s+/).filter(w => /\w/.test(w)).length;
export const readMs = w => 500 + w * 60000 / 260;            // a caption's reading time: half a second to find it, then 260 words a minute
export const readFor = t => Math.max(1000, readMs(wordsIn(t)));
export const noteWords = n => [n.head, ...(n.heads || []), ...verses(n).flatMap(([w, r, by]) => [by, w, r])].filter(Boolean).join(" ");
