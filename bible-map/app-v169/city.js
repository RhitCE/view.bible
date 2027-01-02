// city.js: Jerusalem in the time of Jesus, drawn on the land where the map is near enough: the city within its walls, its gates, the temple with its
// courts, the palace, the pools and the street, and the places Scripture names in the city and close by it (story/city.json, made by tools/make_city.py
// after Volume 065). A whole line: dug up or still standing; a broken one: likely, not proven. A gap in a wall: a gate that has been found; a ring on a
// wall: a gate that stood near there. It stands from the Gospels' first year on. Its names are placed by names.js.
import * as S from "./story.js";
import {cam, overlay, smooth, closer} from "./map.js";
import {rgba} from "./overlay.js";
import {touch} from "./clock.js";
import {inRings} from "./field.js";

const IN = [11, 20], FINE = [30, 48];                        // css px to a map px: the city comes in between the first two, its small parts between the others
const STONE = "#efe4c9", WALL = "#47351f", EDGE = "#6d5636", ROOF = "#c9ac78", COURT = "#f8f1df", INNER = "#eddcb4", GOLD = "#c8963a", ALTAR = "#7b6647", INK = "#3a2c1c", PAPER = "#efe1c2", WATER = "#2f6f9a", POOL = "#8eadb0", SHORE = "#3a647c", PAVING = "#a08a63";
const DASH = [.085, .05], THIN = [.045, .03];                // the broken lines, in map px
const C = () => S.T.city, stands = y => y >= S.JFROM, shut = r => [...r, r[0]];
export const near = (c = cam) => c.cw / (c.w * (c.big || 1));   // css px to a map px
export const seen = (c, y) => stands(y) && near(c) >= IN[1] && Math.abs(c.x - C().at[0]) < c.w / 2 + 4 && Math.abs(c.y - C().at[1]) < c.w * c.ch / c.cw / 2 + 4;   // is the city there to be named, for a camera at rest in a year
export const places = y => C().names.filter(e => y >= e.a);
export const walls = () => [shut(C().ring), ...C().sure, shut(C().temple.court), shut(C().palace), ...C().pools.map(shut), ...C().unsure.map(shut)];   // what names keep off
export const own = s => (!!C().dot && Math.hypot(s.x - C().dot[0], s.y - C().dot[1]) < .3) || inRings([C().ring], s.x, s.y);   // the land's own dots for Jerusalem and within its walls, which the city itself stands for
export function covered(F, b) { const R = [C().ring]; let n = 0; for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) { const q = F.mp(b[0] + (b[2] - b[0]) * i / 4, b[1] + (b[3] - b[1]) * j / 2); if (inRings(R, q[0], q[1])) n++; } return n / 15; }   // how much of a box on the screen lies over the city

let here = () => 0, year = 0, last = 0;
const all = {get o() {                                       // how strongly the city stands: by how near the map is, and by the year
  const k = smooth(IN[0], IN[1], near()), to = stands(here()) ? 1 : 0; if (!k) { year = to; return 0; }
  const t = performance.now(), dt = Math.min(60, t - last); last = t; if (year !== to) { year = to > year ? Math.min(1, year + dt / 500) : Math.max(0, year - dt / 500); touch(); } return k * year; }};
const fine = {get o() { return all.o * smooth(FINE[0], FINE[1], near()); }};
export const dots = D => { const k = all.o; return k ? D.map(d => own(d.s) ? {...d, o: d.o * (1 - k)} : d) : D; };

export function start(at) {
  here = at; closer.on = () => stands(at()); const D = C(), T = D.temple; D.dot = S.dotOf("PLC-00070");
  const add = (o, group = all) => overlay.add("city", {...o, group}), fill = (r, col, a, g) => add({kind: "fill", rings: [r], color: rgba(col, a)}, g), line = (pts, col, a, w, dash, g) => add({kind: "line", pts, color: rgba(col, a), w, dash, onMap: true, u: 1}, g);   // (widths in map px: a wall keeps its own thickness)
  line(shut(D.ring), "#2c2012", .2, .13); fill(D.ring, STONE, .66);
  line(D.street, PAVING, .55, .06, null, fine); line(D.street, COURT, .8, .04, [.02, .016], fine);
  fill(D.palace, ROOF, .5); line(shut(D.palace), EDGE, .9, .018, THIN);
  for (const r of D.houses) { fill(r, EDGE, .8, fine); }
  for (const r of D.pools) { fill(r, POOL, 1, fine); line(shut(r), SHORE, 1, .014, null, fine); } for (const r of D.unsure) { fill(r, POOL, .6, fine); line(shut(r), SHORE, 1, .014, THIN, fine); } for (const s of D.steps) line(s, EDGE, .9, .01, null, fine);
  line(D.bridge, WALL, .9, .03, null, fine); line(D.bridge, COURT, 1, .016, null, fine);
  fill(T.fort, ROOF, .95); line(shut(T.fort), EDGE, .9, .018, THIN);
  fill(T.court, COURT, .97); for (const r of T.porches) { fill(r, ROOF, .8); line(shut(r), EDGE, .7, .008); }
  line(shut(T.screen), EDGE, .8, .009, THIN, fine); fill(T.women, INNER, .8); fill(T.inner, INNER, 1); for (const r of [T.women, T.inner]) line(shut(r), EDGE, 1, .014, THIN);
  fill(T.altar, ALTAR, .95, fine); fill(T.house, GOLD, 1); line(shut(T.house), WALL, 1, .013);
  for (const l of [...D.sure, ...T.sure]) line(l, WALL, 1, .042); for (const l of [...D.likely, ...T.likely]) line(l, WALL, 1, .042, DASH); fill(D.tower, WALL, 1);
  for (const g of [...D.gates, ...T.gates]) line(g, COURT, 1, .046, null, fine);
  add({kind: "circles", each: cb => { for (const q of D.near) cb(q[0], q[1], 2.1, rgba(PAPER), rgba(WALL), 1.1); }}, fine);
  add({kind: "circles", each: cb => { const y = here(), k = 1 - smooth(FINE[0], FINE[1], near()); for (const e of D.names) if (e.dot && y >= e.a) { const o = e.drawn ? k : 1, col = rgba(e.water ? WATER : INK, o); if (!o) continue; cb(e.at[0], e.at[1], 3.4, rgba("#f3ead2", .9 * o), null, 0); cb(e.at[0], e.at[1], 2.25, e.open ? rgba(PAPER, o) : col, e.open ? col : null, e.open ? 1 : 0); } }});   // the places' marks: an open one where its site is under 70 percent; a pool seen near is its own mark
}
