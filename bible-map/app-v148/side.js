// side.js: the time line down the page's left side, from 1200 px wide: twelve parts of the story, each with its first year; the
// part the map is in stands open with its events, the one it is at marked. A click sets the map at that year. Under that width
// the two bars at the foot serve in its place (map.css shows the one or the other).
import * as S from "./story.js";
import * as T from "./score.js";
import {esc} from "./panels.js";
const nav = document.getElementById("tl"), foot = document.querySelector("footer.time"), wide = matchMedia("(min-width:1200px) and (min-height:480px)"), whole = y => Math.floor(y + 1e-6);
let parts = [], all = [], drawn = [], was = null;
// a part's line: an event of the map, by its title's first words, shown in other words where they are given; or a year with its own words
const ev = (t, w) => { const e = S.EV.find(x => x.t === t) || S.EV.find(x => x.t.startsWith(t)); if (!e) { console.error("side.js: no event " + t); return null; } return {y: S.evAt(e), w: w || e.t}; }, at = (y, w, ref) => ({y, w, ref});
const PARTS = () => [
  ["Adam to Noah", [ev("The creation", "The creation"), at(622, "Enoch born", "Genesis 5:18"), at(930, "Adam dies", "Genesis 5:5"), at(1056, "Noah born", "Genesis 5:28–29")]],
  ["The Flood and Babel", [ev("The Flood"), ev("The LORD confuses the language at Babel", "The languages confused at Babel"), at(2006, "Noah dies", "Genesis 9:29")]],
  ["Abraham, Isaac and Jacob", [at(2008, "Abram born", "Genesis 11:26"), ev("Abram leaves Haran"), ev("The LORD's covenant with Abram", "The covenant with Abram"), at(2108, "Isaac born", "Genesis 21:2–5"), at(2168, "Jacob and Esau born", "Genesis 25:24–26"), ev("Jacob's journey to Haran", "Jacob goes to Haran"), ev("Joseph sold to the Ishmaelites", "Joseph sold")]],
  ["Israel in Egypt", [ev("Jacob's household goes down to Egypt", "Jacob goes to Egypt"), at(2369, "Joseph dies", "Genesis 50:26"), ev("A new King arises over Egypt", "A new king over Egypt"), at(2433, "Moses born", "Exodus 2:2")]],
  ["The Exodus", [ev("Israel crosses the Red Sea", "Out of Egypt through the Red Sea"), ev("The Passover kept at Sinai", "Passover at Sinai"), at(2552, "Aaron dies", "Numbers 33:38–39")]],
  ["Joshua and the Judges", [ev("Israel crosses the Jordan", "The Jordan crossed"), ev("Each tribe goes out to its inheritance", "The land divided"), ev("Deborah judges Israel"), ev("Eli judges Israel"), ev("Samuel judges Israel")]],
  ["Saul, David and Solomon", [ev("Samuel anoints Saul"), ev("Samuel anoints David"), ev("All Israel anoints David King at Hebron", "David king of all Israel"), ev("Solomon is anointed King at Gihon", "Solomon king"), ev("Solomon dedicates the house of the LORD", "The temple dedicated")]],
  ["The Two Kingdoms", [at(3028, "The kingdom divides", "1 Kings 12:16–20"), at(3093, "Elijah", "1 Kings 17:1"), ev("Samaria is taken", "Samaria taken"), ev("Josiah keeps the Passover", "Josiah's Passover")]],
  ["The Exile", [ev("Nebuzaradan burns the temple and Jerusalem", "Jerusalem burned"), ev("Ezekiel is shown the temple in the land of Israel", "Ezekiel shown the temple")]],
  ["The Return", [ev("Cyrus proclaims the building", "Cyrus sends them home"), ev("The returned exiles dedicate the house of God", "The new temple dedicated"), ev("The wall of Jerusalem is finished", "The wall finished")]],
  ["The Life of Jesus", [ev("Birth of Jesus", "Jesus born"), ev("The boy Jesus stays behind in the temple at twelve", "In the temple at twelve"), ev("Jesus goes up to Jerusalem for the first Passover", "Passover in Jerusalem"), ev("Jesus walks on the sea"), ev("Jesus eats the Passover with the twelve", "Passover with the twelve"), ev("Jesus is crucified at Golgotha", "The cross"), ev("Jesus rises from the dead", "Jesus rises")]],
  ["The Apostles", [ev("The Holy Spirit comes on the Day of Pentecost", "Pentecost"), ev("Ananias lays hands on Saul", "Saul baptized"), ev("Lydia and her household are baptized at Philippi", "Paul at Philippi"), ev("Paul is seized in the temple", "Paul seized in the temple"), ev("Paul comes to Rome", "Paul comes to Rome")]]
];
export function start() {
  parts = PARTS().map(([n, L], i) => ({i, n, L: L.filter(Boolean).sort((a, b) => a.y - b.y)})); parts.forEach((p, i) => { p.a = i ? p.L[0].y : S.MIN; for (const l of p.L) l.p = p; }); all = parts.flatMap(p => p.L);
  const line = (w, y, more = "") => `<button type="button"${more}><span>${esc(w)}</span><span class="y">${whole(y)}</span></button>`, go = y => { T.hands(); show(y); T.jump(y); };
  nav.innerHTML = '<h2>Timeline</h2>' + parts.map(p => `<div class="c">${line(p.n, p.a, ' aria-expanded="false"')}<ul>${p.L.map(l => `<li>${line(l.w, l.y)}</li>`).join("")}</ul></div>`).join("");
  drawn = [...nav.querySelectorAll(".c")].map(d => ({d, b: d.querySelector("button"), li: [...d.querySelectorAll("li")]})); drawn.forEach((q, i) => { q.b.onclick = () => go(parts[i].a); q.li.forEach((n, k) => { n.firstChild.onclick = () => go(parts[i].L[k].y); }); });
}
export function show(y) {                                    // the part and the event the map is at, or is on its way to
  let m = all[0]; for (const l of all) if (l.y <= y + 1e-6) m = l; if (!m || m === was) return; was = m;
  drawn.forEach((q, i) => { const on = i === m.p.i; q.d.classList.toggle("on", on); q.b.setAttribute("aria-expanded", on); q.li.forEach((n, k) => { const o = on && parts[i].L[k] === m; n.classList.toggle("on", o); if (o) n.firstChild.setAttribute("aria-current", "true"); else n.firstChild.removeAttribute("aria-current"); }); });
  const n = drawn[m.p.i].li[m.p.L.indexOf(m)]; if (wide.matches && foot.scrollHeight > foot.clientHeight) n.scrollIntoView({block: "nearest"});
}
