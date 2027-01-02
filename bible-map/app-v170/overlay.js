// overlay.js: what the map draws over its ground in the same frame and the same picture: dots, names, notes, journeys,
// discs and marks. One layer of the map engine, so nothing on it can lag behind or slide against the ground.
// Everything is placed in map px (x, y); sizes are css px and stay the same at every scale.
const QUAD_V = `#version 300 es
in vec2 a; uniform vec4 u_box; uniform vec4 u_turn; uniform vec2 u_view; out vec2 v;
void main(){ v = a; vec2 q = u_box.xy + a * u_box.zw - u_turn.xy, p = u_turn.xy + vec2(q.x * u_turn.z - q.y * u_turn.w, q.x * u_turn.w + q.y * u_turn.z); gl_Position = vec4(p.x / u_view.x * 2. - 1., 1. - p.y / u_view.y * 2., 0., 1.); }`;
const QUAD_F = `#version 300 es
precision highp float; in vec2 v; uniform sampler2D t; uniform float u_o; out vec4 c; void main(){ c = texture(t, v) * u_o; }`;
const CIRC_V = `#version 300 es
in vec2 a; in vec4 i_p; in vec4 i_f; in vec4 i_s; in vec4 i_d; uniform vec2 u_view; out vec2 v; flat out vec4 p, f, s, d;
void main(){ float R = i_p.z + i_p.w + i_d.x + 1.5; v = (a * 2. - 1.) * R; p = i_p; f = i_f; s = i_s; d = i_d; vec2 q = i_p.xy + v; gl_Position = vec4(q.x / u_view.x * 2. - 1., 1. - q.y / u_view.y * 2., 0., 1.); }`;
const CIRC_F = `#version 300 es
precision highp float; in vec2 v; flat in vec4 p, f, s, d; out vec4 c;
void main(){ float r = length(v), e = p.z, w = p.w * .5;
  float fill = clamp(e + .5 - r, 0., 1.); vec4 k = f * fill;
  if (d.x > 0.) { float g = 1. - smoothstep(e, e + d.x, r); k = mix(f * g * .9, f, fill); }
  if (p.w > 0.) { float thin = min(1., p.w), ring = clamp(max(w, .5) + .5 - abs(r - e), 0., 1.) * thin;
    if (d.y > 0.) { float len = 6.2831853 * e, n = max(1., floor(len / (d.y + d.z) + .5)), per = len / n, on = per * d.y / (d.y + d.z), a = (atan(v.y, v.x) + 3.14159265) / 6.2831853 * len, m = mod(a, per); ring *= clamp(min(m, on - m) + .5, 0., 1.); }
    k = s * ring + k * (1. - s.a * ring); }
  c = k; }`;
const LINE_V = `#version 300 es
in vec2 a_p; in vec2 a_l; uniform vec2 u_view; out vec2 v; void main(){ v = a_l; gl_Position = vec4(a_p.x / u_view.x * 2. - 1., 1. - a_p.y / u_view.y * 2., 0., 1.); }`;
const LINE_F = `#version 300 es
precision highp float; in vec2 v; uniform vec4 u_c; uniform float u_w; uniform vec4 u_d; out vec4 c;
void main(){ float w = max(u_w, 1.), thin = min(1., u_w), k = clamp(w * .5 + .5 - abs(v.y), 0., 1.) * thin; k *= clamp(v.x + .5, 0., 1.) * clamp(u_d.w - v.x + .5, 0., 1.);
  if (u_d.x > 0.) { float m = mod(v.x + u_d.z, u_d.x + u_d.y);
    if (u_d.x < .5 * w) { float g = length(vec2(min(m, u_d.y + u_d.x - m), v.y)); k = clamp(w * .5 + .5 - g, 0., 1.) * thin * thin; }
    else k *= clamp(min(m, u_d.x - m) + .5, 0., 1.); }
  c = u_c * k; }`;
const FILL_V = `#version 300 es
in vec2 a_p; uniform vec2 u_view; void main(){ gl_Position = vec4(a_p.x / u_view.x * 2. - 1., 1. - a_p.y / u_view.y * 2., 0., 1.); }`;
const FILL_F = `#version 300 es
precision highp float; uniform vec4 u_c; out vec4 c; void main(){ c = u_c; }`;

export function rgba(hex, a = 1) {                 // a colour with its strength taken in, as the engine blends
  if (Array.isArray(hex)) return [hex[0] * a, hex[1] * a, hex[2] * a, a];
  const n = parseInt(hex.slice(1), 16); return [(n >> 16) / 255 * a, (n >> 8 & 255) / 255 * a, (n & 255) / 255 * a, a];
}
function program(gl, v, f) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h);
    if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error("overlay: " + gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("overlay: " + gl.getProgramInfoLog(p));
  const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const x = gl.getActiveUniform(p, i); u[x.name] = gl.getUniformLocation(p, x.name); }
  return {p, u, a: n => gl.getAttribLocation(p, n)};
}
function ears(ring) {                              // a closed outline cut into triangles
  let P = ring.slice(); if (P.length > 2 && P[0][0] === P[P.length - 1][0] && P[0][1] === P[P.length - 1][1]) P.pop();
  let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; }
  if (s < 0) P.reverse();
  const out = [], X = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); let n = 0;
  while (P.length > 2 && n < P.length) { let cut = false;
    for (let i = 0; i < P.length; i++) { const a = P[(i + P.length - 1) % P.length], b = P[i], c = P[(i + 1) % P.length]; if (X(a, b, c) <= 1e-9) continue;
      if (P.some(q => q !== a && q !== b && q !== c && X(a, b, q) >= 0 && X(b, c, q) >= 0 && X(c, a, q) >= 0)) continue;
      out.push(...a, ...b, ...c); P.splice(i, 1); cut = true; break; }
    if (!cut) { P.splice(n++ % P.length, 1); } }
  return new Float64Array(out);
}

// the things drawn, by the order they lie in: the lowest first
export const ORDER = ["city", "fire", "marks", "names", "tracks", "discs", "battle", "stops", "labels", "notes", "blinks"];
export class Overlay {
  constructor(cam) {
    this.id = "overlay"; this.type = "custom"; this.renderingMode = "2d"; this.cam = cam; this.L = {}; for (const k of ORDER) this.L[k] = new Set();
    this.drop = []; this.warm = []; this.frames = 0;
  }
  add(layer, o) { o.layer = layer; o.gone = false; this.L[layer].add(o); return o; }
  remove(o) { if (!o) return; const s = this.L[o.layer]; if (s) s.delete(o); if (!o.kept) o.gone = true; if (o.tex && !o.kept) { this.drop.push(o.tex); o.tex = null; if (o.figTex) { this.drop.push(o.figTex); o.figTex = null; } } }
  clear(layer) { for (const o of [...this.L[layer]]) this.remove(o); }
  onAdd(map, gl) {
    this.gl = gl; this.q = program(gl, QUAD_V, QUAD_F); this.c = program(gl, CIRC_V, CIRC_F); this.l = program(gl, LINE_V, LINE_F); this.f = program(gl, FILL_V, FILL_F);
    this.unit = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.unit); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    this.buf = gl.createBuffer(); this.inst = gl.createBuffer(); this.vaoQ = gl.createVertexArray(); this.vaoC = gl.createVertexArray(); this.vaoL = gl.createVertexArray(); this.vaoF = gl.createVertexArray();
    gl.bindVertexArray(this.vaoQ); gl.bindBuffer(gl.ARRAY_BUFFER, this.unit); let a = this.q.a("a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(this.vaoC); a = this.c.a("a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.inst); ["i_p", "i_f", "i_s", "i_d"].forEach((n, i) => { const at = this.c.a(n); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 4, gl.FLOAT, false, 64, i * 16); gl.vertexAttribDivisor(at, 1); });
    gl.bindVertexArray(this.vaoL); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); a = this.l.a("a_p"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 16, 0); a = this.l.a("a_l"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 16, 8);
    gl.bindVertexArray(this.vaoF); a = this.f.a("a_p"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    for (const k of ORDER) for (const o of this.L[k]) if (o.tex) o.tex = o.figTex = null;   // a lost graphics card given back: every picture put up again
  }
  ready(o) { if (o && o.canvas && !o.tex) this.warm.push(o); }     // a picture made ahead: put on the graphics card before it is shown
  picture(gl, o) { o.tex = this.put(gl, o.canvas); if (o.figs) o.figTex = this.put(gl, o.figs); }
  put(gl, canvas) { const tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); return tex; }
  render(gl) {
    const cam = this.cam, big = cam.big, dpr = gl.drawingBufferWidth / cam.cw * big, W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, z = cam.w / cam.cw * big, k = dpr / z;
    this.frames++; this.dpr = dpr;
    for (const t of this.drop.splice(0)) gl.deleteTexture(t);
    for (let n = 0; n < 8 && this.warm.length; n++) { const o = this.warm.shift(); if (!o.tex && !o.gone) this.picture(gl, o); }
    gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST); gl.disable(gl.STENCIL_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.colorMask(true, true, true, true);
    const X = x => (x - cam.x) * k + W / 2, Y = y => (y - cam.y) * k + H / 2;
    let circ = [];
    const flush = () => { if (!circ.length) return; const n = circ.length / 16; gl.useProgram(this.c.p); gl.uniform2f(this.c.u.u_view, W, H); gl.bindVertexArray(this.vaoC); gl.bindBuffer(gl.ARRAY_BUFFER, this.inst); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(circ), gl.STREAM_DRAW); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); circ = []; };
    const one = o => {
      const op = (o.o ?? 1) * (o.give ?? 1) * (o.hush ?? 1) * (o.group ? o.group.o : 1); if (op <= .003) return;   // (hush: its strength while the reader has the map, apart from the story's own)
      if (o.kind === "circles") { o.each((x, y, r, f, s, sw, extra) => { circ.push(X(x), Y(y), r * dpr, (sw || 0) * dpr, ...(f || [0, 0, 0, 0]).map(v => v * op), ...(s || [0, 0, 0, 0]).map(v => v * op), ...(extra ? [extra[0] * dpr, extra[1] * dpr, extra[2] * dpr, 0] : [0, 0, 0, 0])); }); return; }
      if (o.kind === "circle") { const e = o.dash || o.glow ? [(o.glow || 0) * dpr, (o.dash ? o.dash[0] : 0) * dpr, (o.dash ? o.dash[1] : 0) * dpr, 0] : [0, 0, 0, 0];
        const r = (o.mr != null ? this.round(o, z) : o.r) * (o.s ?? 1);   // (mr: a size on the map itself)
        circ.push(X(o.x) + (o.dx || 0) * dpr, Y(o.y) + (o.dy || 0) * dpr, r * dpr, (o.sw || 0) * dpr, ...(o.fill || [0, 0, 0, 0]).map(v => v * op), ...(o.stroke || [0, 0, 0, 0]).map(v => v * op), ...e); return; }
      flush();
      if (o.kind === "line") return this.line(gl, o, op, X, Y, W, H, dpr, z);
      if (o.kind === "fill") { o.tri ??= o.rings.map(ears); gl.useProgram(this.f.p); gl.uniform2f(this.f.u.u_view, W, H); gl.uniform4fv(this.f.u.u_c, o.color.map(v => v * op)); gl.bindVertexArray(this.vaoF);
        for (const t of o.tri) { const b = new Float32Array(t.length); for (let i = 0; i < t.length; i += 2) { b[i] = X(t[i]); b[i + 1] = Y(t[i + 1]); } gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, b, gl.STREAM_DRAW); gl.vertexAttribPointer(this.f.a("a_p"), 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, b.length / 2); } return; }
      if (!o.canvas) return;                       // a sprite
      if (!o.tex) this.picture(gl, o);
      if (o.kind === "tris") { o.each((x, y, w, h, v) => this.quad(gl, o.tex, X(x) - w * dpr / 2, Y(y) - h * dpr / 2, w * dpr, h * dpr, v * op, W, H)); return; }
      const g = o.hold ?? (cam.moving && o.z0 ? o.z0 / z : 1); let sc = (o.scale ?? 1) * (g > 1 ? 1 + (g - 1) * (1 - cam.free) : g), x = X(o.x) + o.ox * dpr * sc, y = Y(o.y) + o.oy * dpr * sc; const w = o.canvas.width * sc * big, h = o.canvas.height * sc * big;   // (in the reader's hand a name grows smaller with the map, never larger)
      if (x > W || y > H || x + w < 0 || y + h < 0) return;
      if (!cam.moving && sc === 1 && big === 1 && !o.rot) { x = Math.round(x); y = Math.round(y); }
      this.quad(gl, o.tex, x, y, w, h, op, W, H, o.rot, X(o.x), Y(o.y)); if (o.figTex && op * cam.figs > .003) this.quad(gl, o.figTex, x, y, w, h, op * cam.figs, W, H, o.rot, X(o.x), Y(o.y));   // (its figure, after a movement of the map)
    };
    for (const name of ORDER) { for (const o of this.L[name]) one(o); flush(); }
    gl.bindVertexArray(null);
  }
  quad(gl, tex, x, y, w, h, op, W, H, rot = 0, ax = 0, ay = 0) {
    gl.useProgram(this.q.p); gl.uniform2f(this.q.u.u_view, W, H); gl.uniform4f(this.q.u.u_box, x, y, w, h); gl.uniform4f(this.q.u.u_turn, ax, ay, Math.cos(rot), Math.sin(rot)); gl.uniform1f(this.q.u.u_o, op); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(this.q.u.t, 0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.bindVertexArray(this.vaoQ); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  round(o, z) { return Math.min((o.maxr ?? 1e9) / Math.max(1e-6, 1 - this.cam.free), Math.max(o.minr ?? 0, o.mr / z) + (o.more || 0)); }   // a circle's size on the screen, from its size on the map
  // a journey's line: o.pts in map px, o.u the share of its length drawn (0 to 1), o.dash [on, off] css px, o.w css px;
  // o.ends: the circles at its two ends, the line cut at their outer edge
  line(gl, o, op, X, Y, W, H, dpr, z) {
    const P = []; for (const p of o.pts) { const q = [X(p[0]), Y(p[1])], l = P[P.length - 1]; if (!l || Math.hypot(q[0] - l[0], q[1] - l[1]) > .05) P.push(q); }
    if (P.length < 2) return; const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const total = L[L.length - 1], cut = o.ends && o.ends.length === 2, edge = (e, Q) => outOf(Q, X(e.x), Y(e.y), (this.round(e, z) + e.sw / 2) * dpr), from = cut ? edge(o.ends[0], P) : 0, to = Math.min(total * (o.u ?? 1), cut ? total - edge(o.ends[1], P.slice().reverse()) : total); if (to - from < .5) return;
    const wide = o.w * dpr * (o.onMap ? 1 / z : 1), on = o.dash ? o.dash.map(d => d * dpr * (o.onMap ? 1 / z : 1)) : [0, 0], hw = Math.max(1, wide) / 2 + 1, v = [];   // (onMap: its width and its dots are the map's own size)
    for (let i = 0; i < P.length; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[Math.min(P.length - 1, i + 1)];
      let ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - b[0], vy = c[1] - b[1]; const lu = Math.hypot(ux, uy), lv = Math.hypot(vx, vy);
      if (!lu) { ux = vx / lv; uy = vy / lv; } else { ux /= lu; uy /= lu; } if (!lv) { vx = ux; vy = uy; } else { vx /= lv; vy /= lv; }
      let nx = -(uy + vy), ny = ux + vx; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl; const m = hw / Math.max(.35, nx * -uy + ny * ux);
      v.push(b[0] + nx * m, b[1] + ny * m, L[i] - from, hw, b[0] - nx * m, b[1] - ny * m, L[i] - from, -hw); }
    gl.useProgram(this.l.p); gl.uniform2f(this.l.u.u_view, W, H); gl.uniform4fv(this.l.u.u_c, o.color.map(x => x * op)); gl.uniform1f(this.l.u.u_w, wide);
    gl.uniform4f(this.l.u.u_d, on[0], on[1], 0, to - from);
    gl.bindVertexArray(this.vaoL); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STREAM_DRAW); gl.drawArrays(gl.TRIANGLE_STRIP, 0, v.length / 4);
  }
}
function outOf(P, x, y, r) {                       // how far along a line it first leaves a circle round its start
  let s = 0; for (let i = 1; i < P.length; i++) { const a = P[i - 1], dx = P[i][0] - a[0], dy = P[i][1] - a[1], l = Math.hypot(dx, dy);
    if (Math.hypot(P[i][0] - x, P[i][1] - y) > r) { const ex = a[0] - x, ey = a[1] - y, B = (ex * dx + ey * dy) / l, C = ex * ex + ey * ey - r * r; return s + (C > 0 ? 0 : -B + Math.sqrt(B * B - C)); }
    s += l; }
  return s;
}
// a point at the share u of a line's length, and its lengths
export function pathAt(pts, u) {
  const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const s = L[L.length - 1] * Math.max(0, Math.min(1, u)); let k = 1; while (k < L.length - 1 && L[k] < s) k++;
  const f = (s - L[k - 1]) / ((L[k] - L[k - 1]) || 1); return [pts[k - 1][0] + (pts[k][0] - pts[k - 1][0]) * f, pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * f];
}
export const pathLength = pts => { let s = 0; for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return s; };
