// main.js: the page's start: the story and the letters read, the map opened, the parts joined, the clock set going.
import * as S from "./story.js";
import * as M from "./map.js";
import * as N from "./names.js";
import * as C from "./clock.js";
import * as T from "./score.js";
import * as ui from "./panels.js";
import * as W from "./controls.js";
const T0 = performance.now(), F = document.fonts, hash = Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
await Promise.all([S.load(), M.loadWater(), F.load("16px Domitian"), F.load("italic 16px Domitian"), F.load("700 16px Domitian")]); N.build(); T.build();
await M.start(document.getElementById("map"), {views: S.T.years.views, shapes: S.T.areas.shapes});
M.overlay.add("marks", {kind: "circles", each: cb => { const D = [...T.dots()]; N.drawDots(D, M.cam, T.here.y, null, null, cb); N.drawDots(D, M.cam, T.here.y, cb); }});
const mount = (hollow, edge) => { const c = document.createElement("canvas"), x = c.getContext("2d"); c.width = 96; c.height = 86; x.fillStyle = "#5f5245"; x.moveTo(0, 86); x.lineTo(48, 0); x.lineTo(96, 86); x.fill(); if (hollow) { x.beginPath(); x.fillStyle = "#efe1c2"; x.moveTo(20, 75); x.lineTo(48, 24); x.lineTo(76, 75); x.fill(); } else if (edge) { x.lineJoin = "round"; x.lineWidth = 9; x.strokeStyle = "#e8ddb8"; x.beginPath(); x.moveTo(6, 81); x.lineTo(48, 7); x.lineTo(90, 81); x.closePath(); x.stroke(); } return c; }, NEAR = () => M.cam.w / M.cam.cw / M.refs().z < .55;   // (hollow: a height not sure of its site; edge: a pale edge, over the nearer ground)
for (const [hollow, edge] of [[false, false], [false, true], [true, false]]) M.overlay.add("marks", {kind: "tris", canvas: mount(hollow, edge), each: cb => N.drawDots([...T.dots()], M.cam, T.here.y, null, (s, o, k) => { if (!!s.hollow === hollow && (hollow || NEAR() === edge)) cb(s.x, s.y, 4.8 * k, 4.3 * k, o); })});
ui.on.inView = e => e.px ? inRect(e.px) : !!e.on || !!e.nosite; const inRect = p => { const r = S.VIEW(S.wideOf(T.here.view)).rect; return p[0] >= r[0] && p[0] <= r[0] + r[2] && p[1] >= r[1] && p[1] <= r[1] + r[3]; };
W.start(hash); const y = hash.y != null && Number.isFinite(+hash.y) ? Math.min(S.MAX, Math.max(S.MIN, +hash.y)) : null, later = [];
T.opening(y ?? S.K[0].a, y != null); C.start(); if (y != null) { T.here.wide = false; T.jump(y, [1, 1, 0]); }
for (const [f, ok] of [["battles", true], ["pick", true], ["hand", true], ["hts", true], ["startbox", true]]) later.push(import(`./${f}.js`).then(m => m.start && m.start({hash, y})).catch(e => { if (ok) console.error(f, e); }));
C.later(() => ui.keyOff(T.calm), 5000); await Promise.all(later); await M.settled(); if (T.here.wide) T.early(T.here.y); window.__ready = {ms: Math.round(performance.now() - T0)}; window.__app = {S, M, N, C, T, ui, W};
