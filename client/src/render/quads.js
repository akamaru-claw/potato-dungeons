// Zwei eigene Zeichenaufrufe für alles Flüchtige: Schilder zur Kamera (Partikel, Zahlen, Balken) und Bodenflächen.
import { pc } from './engine.js';

/** Rot der Gefahr für Warnflächen, Geschosse, Klingen. Die Farbkurve (ACES) macht aus hellem Rot mit etwas Grün Orange, darum fast ohne Grün
 *  und nicht heller als nötig: Orange und Gold gehören der Beute. Gemessen mit tools/gefahr.mjs. */
export const GEFAHR = [1.1, 0.01, 0.03];

const HEAD = `
attribute vec2 aEcke; attribute vec4 i0; attribute vec4 i1; attribute vec4 i2; attribute vec4 i3;
uniform mat4 matrix_viewProjection; uniform mat4 matrix_view; uniform vec3 view_position;
`;
const FOOT = `
#include "gammaPS"
#include "tonemappingPS"
vec3 raus(vec3 c) { return gammaCorrectOutput(toneMap(c)); }
`;
// i0 Ort+Größe · i1 Farbe+Deckkraft · i2 Feld, Drehung, Streckung, additiv · i3 Richtung (Streifen) + Versatz nach rechts
const SPRITE_VS = HEAD + `
varying vec2 vUv; varying vec4 vF; varying float vAdd;
void main(void) {
  vec3 R = vec3(matrix_view[0][0], matrix_view[1][0], matrix_view[2][0]), U = vec3(matrix_view[0][1], matrix_view[1][1], matrix_view[2][1]);
  float s = i0.w, c = cos(i2.y), n = sin(i2.y); vec2 e = aEcke; vec3 p;
  if (dot(i3.xyz, i3.xyz) > 0.0001) { vec3 v = normalize(view_position - i0.xyz), d = normalize(i3.xyz), q = normalize(cross(d, v)); p = i0.xyz + d * e.x * s * i2.z + q * e.y * s; }
  else { vec2 r = vec2(e.x * c - e.y * n, e.x * n + e.y * c); p = i0.xyz + R * (r.x * s * i2.z + i3.w) + U * r.y * s; }
  gl_Position = matrix_viewProjection * vec4(p, 1.0);
  float f = floor(i2.x + 0.5); vec2 z = vec2(mod(f, 8.0), floor(f / 8.0)); vUv = (z + vec2(e.x * 0.485 + 0.5, 0.5 - e.y * 0.485)) / 8.0; vF = i1; vAdd = i2.w;
}`;
const SPRITE_FS = `
#include "gammaPS"
#include "tonemappingPS"
varying vec2 vUv; varying vec4 vF; varying float vAdd; uniform sampler2D uAtlas; uniform float uHell;
void main(void) {
  vec4 t = texture2D(uAtlas, vUv); float a = t.a * vF.a; if (a < 0.003) discard;
  vec3 c = gammaCorrectOutput(toneMap(vF.rgb * uHell * mix(t.rgb, vec3(1.0), vAdd)));
  gl_FragColor = vec4(c * a, a * (1.0 - vAdd));
}`;
// i0 Ort+Halbmesser · i1 Farbe+Deckkraft · i2 Art, Drehung, Fortschritt, Zusatz · i3 Zufall, Zeit, Breite, additiv
const GROUND_VS = HEAD + `
varying vec2 vP; varying vec4 vF; varying vec4 vK; varying vec4 vX;
void main(void) {
  float c = cos(i2.y), n = sin(i2.y); vec2 e = aEcke * 1.18; vec2 k = vec2(e.x, e.y * i3.z); vec2 r = vec2(k.x * c - k.y * n, k.x * n + k.y * c) * i0.w;
  gl_Position = matrix_viewProjection * vec4(i0.x + r.x, i0.y, i0.z + r.y, 1.0); vP = e; vF = i1; vK = i2; vX = i3;
}`;
const GROUND_FS = `
#include "gammaPS"
#include "tonemappingPS"
varying vec2 vP; varying vec4 vF; varying vec4 vK; varying vec4 vX; uniform float uHell;
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fb(vec2 p) { return ns(p) * 0.55 + ns(p * 2.1 + 7.0) * 0.3 + ns(p * 4.3 + 3.0) * 0.15; }
float band(float x, float m, float w) { return smoothstep(w, 0.0, abs(x - m)); }
void main(void) {
  int k = int(vK.x + 0.5); vec2 p = vP; float r = length(p), a = atan(p.y, p.x), pr = vK.z, t = vX.y, s = vX.x; vec3 c = vF.rgb; float al = 0.0, add = vX.w;
  if (r > 1.17 && k != 1 && k != 8 && k != 19) discard;
  if (k == 0) { // Warnkreis: Rand, wachsende Fläche, laufende Striche
    float in1 = smoothstep(1.0, 0.97, r), dash = smoothstep(0.2, 0.3, fract(a * 3.8197 + t * 0.7)), dk = band(r, 1.045, 0.075); al = in1 * 0.20 + in1 * smoothstep(pr, pr - 0.04, r) * 0.34 + band(r, 0.955, 0.055) * (0.70 + 0.30 * dash) + band(r, pr, 0.03) * 0.5 * in1; c *= 1.0 + 0.8 * band(r, pr, 0.05);
    c = mix(c, vec3(0.012, 0.0, 0.008), dk * (1.0 - in1)); al = max(al, dk * 0.62); add *= in1; // dunkler Rand: So hebt sich die Fläche auch von hellen Fliesen und roten Teppichen ab
  } else if (k == 1) { // Warnlinie mit Pfeilen: helle Kanten mit dunklem Saum, innen laufen die Pfeile in Stoßrichtung
    vec2 q = p; float w = step(abs(q.y), 1.0) * step(abs(q.x), 1.0), ch = smoothstep(0.35, 0.5, fract((q.x * 3.0 + abs(q.y) * 0.5) - t * 2.2)), ka = smoothstep(0.80, 0.88, abs(q.y)) * smoothstep(1.0, 0.97, abs(q.y)), dk = smoothstep(0.93, 0.98, abs(q.y)) * step(abs(q.x), 1.0) * step(abs(q.y), 1.14);
    al = max(w * (0.24 + 0.40 * ch * step(q.x, pr * 2.0 - 1.0) + 0.75 * ka), dk * 0.6) * smoothstep(-1.0, -0.7, q.x); c = mix(c, vec3(0.012, 0.0, 0.008), dk); add *= 1.0 - dk;
  } else if (k == 2) { // Druckwelle
    float w = 0.05 + 0.20 * (1.0 - pr); al = (smoothstep(w, 0.0, abs(r - pr)) + 0.25 * smoothstep(pr, pr * 0.3, r) * step(r, pr)) * (1.0 - pr) * (0.7 + 0.3 * ns(vec2(a * 6.0, s))); c *= 1.0 + 2.0 * (1.0 - pr);
  } else if (k == 3) { // Heilkreis
    float d = smoothstep(0.45, 0.55, fract(a * 1.9099 + t * 0.3)), pl = max(step(abs(p.x), 0.05) * step(abs(p.y), 0.2), step(abs(p.y), 0.05) * step(abs(p.x), 0.2)); float w = fract(t * 0.5); al = 0.13 * smoothstep(1.0, 0.2, r) + band(r, 0.95, 0.04) * 0.9 + band(r, 0.82, 0.03) * d * 0.8 + band(r, w, 0.08) * (1.0 - w) * 0.5 + pl * 0.5; al *= step(r, 1.0);
  } else if (k == 4) { // Feuerfleck
    float n = fb(p * 2.6 + vec2(s, -t * 1.7)); float m = smoothstep(1.0, 0.35, r + (n - 0.5) * 0.7); al = m * 0.95; c = mix(vec3(0.9, 0.10, 0.02), vec3(3.0, 1.5, 0.30), smoothstep(0.25, 0.8, m * n * 1.7));
  } else if (k == 5) { // Gift, Sporen
    float n = fb(p * 2.0 + s + vec2(t * 0.12, 0.0)); float m = smoothstep(1.0, 0.55, r + (n - 0.5) * 0.5); vec2 q = p * 5.0 + s; vec2 i = floor(q); float b = h2(i), z = fract(t * 0.7 + b); float bl = smoothstep(0.34 * z, 0.34 * z - 0.09, length(fract(q) - 0.5)) * (1.0 - z); al = m * (0.42 + 0.25 * n) + m * bl * 0.6; c = c * (0.55 + n * 0.6) + c * bl;
  } else if (k == 6) { // eigene Kartoffel: goldener Ring mit Pfeil
    float g = band(r, 0.80, 0.055), pf = smoothstep(0.03, -0.03, abs(p.y) - (1.13 - p.x) * 0.62) * smoothstep(0.88, 0.92, p.x) * step(p.x, 1.13); al = g * (0.75 + 0.25 * sin(a * 2.0 + t * 3.0)) + pf + 0.10 * smoothstep(0.8, 0.2, r); c *= 1.0 + 0.6 * pf;
  } else if (k == 7) { // Fleck
    float n = fb(p * 3.0 + s * 13.0); float m = r + (n - 0.5) * 0.95 + 0.12 * sin(a * (3.0 + floor(s * 4.0)) + s * 9.0); al = smoothstep(0.62, 0.52, m); c *= 0.75 + 0.7 * smoothstep(0.62, 0.40, m) * n;
  } else if (k == 8) { al = smoothstep(1.1, 0.15, r) * 0.62; c = vec3(0.01, 0.005, 0.03);
  } else if (k == 9) { // Hieb: Sichel, die durchzieht
    float arc = vK.w, u = (a + arc * 0.5) / arc; float head = pr * 1.25; float in2 = smoothstep(0.0, 0.04, u) * smoothstep(1.0, 0.94, u); float tr = smoothstep(head - 0.85, head, u) * step(u, head); float inner = mix(0.92, 0.52, sin(clamp(u, 0.0, 1.0) * 3.14159)); float bd = smoothstep(inner, inner + 0.22, r) * smoothstep(1.02, 0.95, r); float li = 0.55 + 0.45 * ns(vec2(r * 26.0, s * 9.0)); al = in2 * tr * bd * li * (1.0 - pr * pr); c *= 0.9 + 2.2 * smoothstep(0.86, 1.0, r) + 1.4 * smoothstep(head - 0.12, head, u); if (abs(a) > arc * 0.5) al = 0.0;
  } else if (k == 10) { // Wurzelfeld
    float n = fb(p * 2.0 + s); float v = band(fract(a * 1.2732 + r * 0.9 + n * 0.8), 0.5, 0.10) + band(fract(-a * 0.9549 + r * 1.3 + n), 0.5, 0.07); al = step(r, 1.0) * (0.16 + 0.75 * clamp(v, 0.0, 1.0) * smoothstep(1.0, 0.8, r)) + band(r, 0.96, 0.05) * 0.8; c *= 0.6 + v * 0.7;
  } else if (k == 11) { // Frost
    float f6 = abs(cos(a * 3.0)); float ar = smoothstep(0.985, 1.0, f6) + smoothstep(0.02, 0.0, abs(abs(sin(a * 3.0)) - 0.25 + (r - 0.6) * 0.5)) * step(0.35, r) * 0.7; float n = ns(p * 9.0 + s); al = (0.20 + 0.7 * ar + 0.25 * n) * smoothstep(1.0, 0.8, r + n * 0.12); c *= 0.8 + ar * 1.6;
  } else if (k == 12) { // Erdaufwurf beim Auftauchen
    float n = fb(p * 4.0 + s * 7.0); al = smoothstep(1.0, 0.75, r + (n - 0.5) * 0.5) * 0.85; c = mix(vec3(0.02, 0.012, 0.03), c, smoothstep(0.35, 0.8, r + n * 0.3));
  } else if (k == 13) { // Einschlag: Brandfleck mit kurzen, glühenden Rissen, die auskühlen
    float n = fb(p * 3.0 + s * 9.0); float q = a * 1.4324 + (floor(r * 6.0) * 0.37 + ns(vec2(r * 11.0, s * 5.0)) - 0.5) * 0.22 + s; float cr = band(fract(q), 0.5, 0.13 * (0.95 - r)) * smoothstep(0.80, 0.45, r + n * 0.25) * smoothstep(0.05, 0.2, r); float russ = smoothstep(0.78, 0.10, r + (n - 0.5) * 0.45); cr = clamp(cr, 0.0, 1.0); al = max(russ * 0.55, cr * 0.85) * smoothstep(1.0, 0.8, r); float hot = cr * (1.0 - pr) * (1.0 - pr); c = mix(vec3(0.0), c * 2.5, hot); add *= hot;
  } else if (k == 14) { // Flammenkegel
    float arc = vK.w; float n = fb(vec2(r * 3.0 - t * 5.0, a * 4.0 + s)); float e = smoothstep(arc * 0.5, arc * 0.32, abs(a) + (n - 0.5) * 0.25); al = e * smoothstep(1.0, 0.65, r + n * 0.35) * smoothstep(0.04, 0.16, r) * (1.0 - pr); c = mix(c, vec3(3.0, 2.0, 0.7), smoothstep(0.7, 0.1, r) * n);
  } else if (k == 15) { // Fortschrittsring (Wiederbeleben)
    float u = fract(a / 6.28318 + 0.25); al = band(r, 0.9, 0.07) * (0.25 + step(u, pr)); 
  } else if (k == 16) { al = (band(r, 0.93, 0.08) * 0.7 + 0.10 * smoothstep(1.0, 0.4, r)) * (0.8 + 0.2 * sin(t * 4.0)) * step(r, 1.0) * (1.0 - pr);
  } else if (k == 17) { // Mondlicht vom Fenster
    vec2 q = p; float g = step(0.10, abs(fract(q.y * 2.0 + 0.5) - 0.5)); al = smoothstep(1.0, 0.5, abs(q.x)) * smoothstep(0.95, 0.7, abs(q.y)) * g * (0.85 + 0.15 * sin(t * 0.7 + s));
  } else if (k == 19) { // Schacht des Aufzugs: schwarzes Loch mit Holzwänden, die nach unten im Dunkeln verschwinden
    vec2 q = abs(p); float m = max(q.x, q.y); al = step(m, 1.0); float w = smoothstep(0.86, 1.0, m); c = vec3(0.16, 0.085, 0.045) * w * (0.6 + 0.4 * step(0.5, fract((q.x > q.y ? p.y : p.x) * 6.0))); add = 0.0;
  } else if (k == 18) { // Zielmarke
    float li = band(r, 0.9, 0.08) * step(0.25, abs(sin(a * 2.0 + t * 2.0))), dk = band(r, 0.92, 0.17); al = max(li, dk * 0.5) + 0.15 * step(r, 0.9); c = mix(c, vec3(0.012, 0.0, 0.008), clamp(dk * 2.0, 0.0, 1.0) * (1.0 - li)); add *= 1.0 - dk;
  }
  al = clamp(al, 0.0, 1.0) * vF.a; if (al < 0.004) discard;
  gl_FragColor = vec4(gammaCorrectOutput(toneMap(c * uHell)) * al, al * (1.0 - add));
}`;

const F = 16;
export class Quads {
  constructor(app, cap, kind, atlas) {
    const d = app.graphicsDevice; this.cap = cap; this.n = 0; this.data = new Float32Array(cap * F); this.kind = kind;
    this.mat = new pc.ShaderMaterial({ uniqueName: 'quads-' + kind, vertexGLSL: kind === 'sprite' ? SPRITE_VS : GROUND_VS, fragmentGLSL: kind === 'sprite' ? SPRITE_FS : GROUND_FS, attributes: { aEcke: pc.SEMANTIC_POSITION, i0: pc.SEMANTIC_ATTR11, i1: pc.SEMANTIC_ATTR12, i2: pc.SEMANTIC_ATTR14, i3: pc.SEMANTIC_ATTR15 } });
    this.mat.blendState = new pc.BlendState(true, pc.BLENDEQUATION_ADD, pc.BLENDMODE_ONE, pc.BLENDMODE_ONE_MINUS_SRC_ALPHA); this.mat.depthWrite = false; this.mat.cull = pc.CULLFACE_NONE; if (atlas) this.mat.setParameter('uAtlas', atlas); this.mat.setParameter('uHell', 1); this.mat.update();
    const mesh = new pc.Mesh(d); const vf = new pc.VertexFormat(d, [{ semantic: pc.SEMANTIC_POSITION, components: 2, type: pc.TYPE_FLOAT32 }]); mesh.vertexBuffer = new pc.VertexBuffer(d, vf, 4, { data: new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]).buffer }); mesh.indexBuffer[0] = new pc.IndexBuffer(d, pc.INDEXFORMAT_UINT16, 6, pc.BUFFER_STATIC, new Uint16Array([0, 1, 2, 0, 2, 3]).buffer); mesh.primitive[0] = { type: pc.PRIMITIVE_TRIANGLES, base: 0, baseVertex: 0, count: 6, indexed: true }; mesh.aabb = new pc.BoundingBox(new pc.Vec3(), new pc.Vec3(60, 6, 60));
    this.vb = new pc.VertexBuffer(d, pc.VertexFormat.getDefaultInstancingFormat(d), cap, { usage: pc.BUFFER_DYNAMIC }); this.ent = new pc.Entity('quads-' + kind); this.mi = new pc.MeshInstance(mesh, this.mat, this.ent); this.mi.setInstancing(this.vb); this.mi.cull = false; this.mi.setCustomAabb(mesh.aabb); this.mi.calculateSortDistance = () => (kind === 'sprite' ? 0 : 1000);
    this.ent.addComponent('render', { meshInstances: [this.mi], castShadows: false, receiveShadows: false }); app.root.addChild(this.ent);
  }
  /** Ohne Nachbearbeitung (Stufe Niedrig) gibt es kein Überstrahlen: Farben dunkler, sonst bleichen sie zu Weiß aus. */
  hell(k) { this.mat.setParameter('uHell', k); this.mat.update(); }
  begin() { this.n = 0; }
  add(a0, a1, a2, a3, b0, b1, b2, b3, c0, c1, c2, c3, d0, d1, d2, d3) {
    if (this.n >= this.cap) return; const d = this.data, o = this.n++ * F; d[o] = a0; d[o + 1] = a1; d[o + 2] = a2; d[o + 3] = a3; d[o + 4] = b0; d[o + 5] = b1; d[o + 6] = b2; d[o + 7] = b3; d[o + 8] = c0; d[o + 9] = c1; d[o + 10] = c2; d[o + 11] = c3; d[o + 12] = d0; d[o + 13] = d1; d[o + 14] = d2; d[o + 15] = d3;
  }
  end() { this.ent.enabled = this.n > 0; this.mi.instancingCount = this.n; if (this.n) this.vb.setData(this.data); }
}
