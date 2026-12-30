// Boden, Lichtfeld und Gruben.
//
// Boden: eine Fläche, ein Zeichenaufruf. Steinplatten aus der Textur, Küchenfliesen und Teppiche rechnet der Shader dazu.
// Lichtfeld: alle festen Fackeln als kleine Karte von oben (Farbe, Richtung), einmal je Raum. Im Alphakanal steht, wie frei eine Stelle ist:
// 0 = hinter der Mauer (Leere), sonst dunkler Rand an Innenmauern.
import { pc, PX } from './engine.js';
import { FELD } from './shader.js';
import { makeRng } from '../../../shared/core/rng.js';
import { sicht } from '../../../shared/sim/arena.js';

// Die Bodenkachel hat an allen vier Rändern eine Fuge. Darum passt sie in jeder der acht Lagen (vier Drehungen, gespiegelt oder
// nicht) an ihre Nachbarn: jede Zelle würfelt ihre eigene, und das Muster wiederholt sich nicht mehr sichtbar alle fünf Meter.
const DIFF = `
uniform vec3 material_diffuse; uniform vec4 uArena; uniform vec4 uBoden; uniform vec4 uMuster; uniform vec3 uFliese; uniform vec4 uTeppich; uniform vec4 uTeppich2; uniform vec3 uTeppichF;
uniform sampler2D uFeldF; uniform vec4 uFeld;
float dGlut; float dNass; float dFrei; vec2 dKante; vec2 kUv, kDx, kDy; mat2 kM;
uniform sampler2D uRausch; float bn(vec2 p) { return texture2D(uRausch, p * 0.015625).r; }  // weiches Rauschen aus einer 64×64-Textur
float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void kachel(vec2 uv) {
  vec2 z = floor(uv), f = uv - z - 0.5; float a = floor(h1(z + uArena.z) * 4.0) * 1.5707963, s = h1(z * 1.7 + uArena.z + 9.0) < 0.5 ? -1.0 : 1.0, c = cos(a), n = sin(a);
  kM = mat2(c * s, n * s, -n, c); kUv = kM * f + 0.5; kDx = kM * dFdx(uv); kDy = kM * dFdy(uv);
}
/** Teppich: Farbe mit Goldborte und Fransen an den kurzen Seiten. x = Mitte, zw = halbe Maße */
void teppich(vec2 w, vec4 t, float fein, inout vec3 c) {
  vec2 d = abs(w - t.xy) - t.zw; float r = max(d.x, d.y); if (r > 0.0) return;
  float borte = smoothstep(-0.46, -0.42, r) * smoothstep(-0.22, -0.26, r), raute = step(0.72, abs(sin(w.x * 2.6)) * abs(sin(w.y * 2.6)));
  vec3 q = uTeppichF * (0.75 + 0.55 * fein) * (0.92 + 0.08 * sin((w.x + w.y) * 60.0)) * (1.0 + 0.28 * raute); c = mix(q, vec3(0.34, 0.19, 0.035) * (0.8 + 0.4 * fein), borte); c *= mix(0.55, 1.0, smoothstep(0.0, -0.10, r)); dNass = 0.0; dKante = vec2(0.0);
}
void getAlbedo() {
  kachel(vec2(vPositionW.x, -vPositionW.z) * 0.2); vec4 roh = textureGrad({STD_DIFFUSE_TEXTURE_NAME}, kUv, kDx, kDy); vec3 c = {STD_DIFFUSE_TEXTURE_DECODE}(roh).rgb; dGlut = 0.0; dKante = vec2(0.0);
  vec2 w = vPositionW.xz; float gross = bn(w * 0.16 + uArena.z) * 0.6 + bn(w * 0.47 + 5.0) * 0.4, fein = bn(w * 1.9), gr = dot(c, vec3(0.3, 0.55, 0.15));
  if (uMuster.y > 0.5) { // Küchenfliesen im Schachbrett, die Textur gibt nur noch Kratzer und Flecken
    vec2 q = w / uMuster.z + 0.5 + uArena.z, z = floor(q), f = q - z - 0.5, r = smoothstep(vec2(0.41), vec2(0.485), abs(f)); float k = mod(z.x + z.y, 2.0), z0 = h1(z);
    c = mix(uBoden.rgb, uFliese, k) * (0.84 + 0.32 * z0) * (0.82 + 0.5 * gr); c *= mix(1.0, 0.72, step(0.93, h1(z + 3.0))); dKante = r * sign(f); c *= 1.0 - 0.70 * max(smoothstep(0.462, 0.484, abs(f.x)), smoothstep(0.462, 0.484, abs(f.y)));
  } else c = mix(vec3(gr), c, uMuster.w) * uBoden.rgb;
  c *= mix(vec3(0.62, 0.61, 0.68), vec3(1.10, 1.04, 0.98), smoothstep(0.25, 0.75, gross));
  c = mix(c, c * vec3(0.55, 1.0, 0.62), smoothstep(0.62, 0.86, bn(w * 0.31 + 17.0 + uArena.z)) * uBoden.a);     // moosige Stellen
  float pf = bn(w * 0.27 + 31.0 + uArena.z) * 0.75 + fein * 0.25; dNass = smoothstep(uMuster.x, uMuster.x + 0.06, pf); c *= mix(1.0, 0.62, dNass);  // Pfützen
  if (uTeppich.z > 0.0) teppich(w, uTeppich, fein, c); if (uTeppich2.z > 0.0) teppich(w, uTeppich2, fein, c);
  vec2 q2 = abs(w) - uArena.xy; float rand = max(q2.x, q2.y); c *= mix(1.0, 0.40, smoothstep(-2.4, 0.1, rand)); dFrei = texture2D(uFeldF, w * uFeld.xw + 0.5).a; dFrei *= 1.0 - smoothstep(0.15, 0.5, rand);
  c *= mix(uArena.w, 1.0, smoothstep(0.30, 1.0, dFrei)); dFrei = smoothstep(0.10, 0.22, dFrei); c *= dFrei;   // dunkler an Innenmauern, dahinter Leere
  dAlbedo = c * material_diffuse;
}
`;
const NOR = `uniform float material_bumpiness;
void getNormal() { vec3 n = {STD_NORMAL_TEXTURE_DECODE}(textureGrad({STD_NORMAL_TEXTURE_NAME}, kUv, kDx, kDy)); n.xy = (n.xy * kM) * material_bumpiness; if (uMuster.y > 0.5) { n.xy = n.xy * 0.35 + vec2(dKante.x, -dKante.y) * 0.55; } dNormalW = normalize(dTBN * normalize(n)); }`;
const GLOSS = `uniform float material_gloss; vec4 kOrm; void getGlossiness() { kOrm = textureGrad({STD_GLOSS_TEXTURE_NAME}, kUv, kDx, kDy); float r = uMuster.y > 0.5 ? kOrm.g * 0.72 : kOrm.g; dGlossiness = 1.0 - material_gloss * r; }`;
const AO = `void getAO() { dAo = uMuster.y > 0.5 ? mix(1.0, kOrm.r, 0.4) : kOrm.r; }`;
const EMI = FELD.replace('uniform sampler2D uFeldF; ', '').replace('uniform vec4 uFeld;', '') + `uniform vec3 uGrund; uniform vec3 uLuft;
void getEmission() {
  dEmission = dAlbedo * (feld(vPositionW, dNormalW) + uGrund * (0.72 + 0.28 * dNormalW.z)) * dAo + uLuft * (1.0 - dFrei); dGlossiness = mix(0.0, mix(dGlossiness, 0.93, dNass), dFrei);
  litArgs_gloss = dGlossiness; dNormalW = normalize(mix(dNormalW, vec3(0.0, 1.0, 0.0), dNass * 0.9)); litArgs_worldNormal = dNormalW;
}`;

const FN = 96;
function rausch(d) { const N = 64, a = new Uint8Array(N * N * 4), r = makeRng(77); for (let i = 0; i < a.length; i++) a[i] = Math.floor(r.next() * 256); const t = new pc.Texture(d, { name: 'rauschen', width: N, height: N, format: pc.PIXELFORMAT_RGBA8, mipmaps: false, minFilter: pc.FILTER_LINEAR, magFilter: pc.FILTER_LINEAR, addressU: pc.ADDRESS_REPEAT, addressV: pc.ADDRESS_REPEAT }); t.lock().set(a); t.unlock(); return t; }

export class Boden {
  constructor(app, tex) {
    this.app = app; const d = app.graphicsDevice, m = (this.m = new pc.StandardMaterial());
    m.diffuseMap = tex.col; m.normalMap = tex.nor; m.bumpiness = 0.9; m.useMetalness = true; m.metalness = 0; m.gloss = 1; m.glossInvert = true; m.glossMap = tex.orm; m.glossMapChannel = 'g'; m.aoMap = tex.orm; m.aoMapChannel = 'r';
    const ch = m.getShaderChunks(pc.SHADERLANGUAGE_GLSL); ch.set('diffusePS', DIFF); ch.set('normalMapPS', NOR); ch.set('glossPS', GLOSS); ch.set('aoPS', AO); ch.set('emissivePS', EMI);
    m.setParameter('uRausch', rausch(d)); this.werte({ halb: [15, 15], q: { licht: true }, S: null }); m.update();
    const T = (n) => new pc.Texture(d, { name: n, width: FN, height: FN, format: pc.PIXELFORMAT_RGBA8, mipmaps: false, minFilter: pc.FILTER_LINEAR, magFilter: pc.FILTER_LINEAR, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE });
    this.fF = T('feld-farbe'); this.fR = T('feld-richtung'); this.feld = new Float32Array([0, 0, 1, 0]); // 1/(2·halbe Breite), an, Flackern, 1/(2·halbe Tiefe)
    d.scope.resolve('uFeldF').setValue(this.fF); d.scope.resolve('uFeldR').setValue(this.fR); d.scope.resolve('uFeld').setValue(this.feld);
    const mesh = new pc.Mesh(d), R = 1; mesh.setPositions([-R, 0, -R, R, 0, -R, R, 0, R, -R, 0, R]); mesh.setNormals([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]); mesh.setUvs(0, [-R / 5, R / 5, R / 5, R / 5, R / 5, -R / 5, -R / 5, -R / 5]); mesh.setIndices([0, 2, 1, 0, 3, 2]); mesh.update();
    this.ent = new pc.Entity('boden'); this.ent.addComponent('render', { meshInstances: [new pc.MeshInstance(mesh, m, this.ent)], castShadows: false, receiveShadows: true }); app.root.addChild(this.ent);
    this.gruben = [];
  }
  werte({ halb, q, S, teppiche = [], zufall = 0 }) {
    const m = this.m, B = S?.boden || { ton: [0.5, 0.475, 0.5], moos: 0.65, nass: 0.8 }, F = (n, a) => m.setParameter(n, new Float32Array(a)); m.useSkybox = !!q.licht;
    F('uArena', [halb[0], halb[1], zufall, B.rand ?? 0.30]); F('uBoden', [...B.ton, B.moos]); F('uMuster', [B.nass, B.fliese ? 1 : 0, B.fliese ? B.fliese[1] : 1, 0.8]); F('uFliese', B.fliese ? B.fliese[0] : [0, 0, 0]); F('uTeppichF', B.teppich || [0, 0, 0]);
    F('uTeppich', teppiche[0] || [0, 0, 0, 0]); F('uTeppich2', teppiche[1] || [0, 0, 0, 0]); F('uGrund', q.licht ? [0, 0, 0] : S?.grund || [0.30, 0.29, 0.40]); F('uLuft', S?.luft || [0.03, 0.022, 0.06]);
  }
  /** Raum setzen. fest = Liste der festen Lichter [x, y, z, Farbe, Reichweite, Stärke]. */
  setze(A, q, S, fest, teppiche, zufall) {
    const HX = A.halfW * PX, HZ = A.halfH * PX; this.ent.setLocalScale(HX + 0.22, 1, HZ + 0.22); this.werte({ halb: [HX, HZ], q, S, teppiche, zufall }); this.m.update();
    this.rechne(A, HX, HZ, q.licht ? [] : fest); this.feld[0] = 0.5 / HX; this.feld[3] = 0.5 / HZ; this.feld[1] = q.licht ? 0 : 1; this.setzeGruben(A, S);
  }
  /** Summe der Farben und mittlere Richtung zum Licht je Punkt der Karte. Innenmauern werfen dabei einen halben Schatten (die Fackeln hängen höher als sie). */
  rechne(A, HX, HZ, fest) {
    const F = this.fF.lock(), D = this.fR.lock(), lin = (v) => v ** 2.2, eng = A.sperren.length > 0,
      oben = (x, z) => A.waende.some((w) => w.art !== 'grube' && Math.abs(x - w.x * PX) <= w.w * PX / 2 + 0.05 && Math.abs(z - w.y * PX) <= w.h * PX / 2 + 0.05), // Kerze auf einer Mauer: leuchtet nach beiden Seiten hinunter
      L = fest.map(([x, y, z, c, r, k]) => [x, y, z, lin(c[0]) * k, lin(c[1]) * k, lin(c[2]) * k, r, eng && !oben(x, z)]);
    for (let j = 0, o = 0; j < FN; j++) for (let i = 0; i < FN; i++, o += 4) {
      const px = ((i + 0.5) / FN - 0.5) * 2 * HX, pz = ((j + 0.5) / FN - 0.5) * 2 * HZ; let r = 0, g = 0, b = 0, dx = 0, dy = 0, dz = 0, s = 0, frei = 1;
      for (const w of A.waende) { if (w.art === 'grube') continue; const qx = Math.abs(px - w.x * PX) - w.w * PX / 2, qz = Math.abs(pz - w.y * PX) - w.h * PX / 2, d = Math.max(qx, qz) < 0 ? Math.max(qx, qz) : Math.hypot(Math.max(0, qx), Math.max(0, qz)); frei = Math.min(frei, w.rand && d < 0.05 ? 0 : 0.30 + 0.70 * Math.max(0, Math.min(1, d / 1.5))); }
      if (frei > 0) for (const l of L) {
        const ax = l[0] - px, ay = l[1] - 0.25, az = l[2] - pz, d = Math.hypot(ax, ay, az); let f = 1 - d / l[6]; if (f <= 0) continue; if (l[7] && !sicht(A, l[0] / PX, l[2] / PX, px / PX, pz / PX)) f *= 0.42;
        r += l[3] * f; g += l[4] * f; b += l[5] * f; const w = f * (l[3] + l[4] + l[5]); s += w; dx += ax / d * w; dy += ay / d * w; dz += az / d * w;
      }
      F[o] = 255 * Math.min(1, Math.sqrt(r / 6)); F[o + 1] = 255 * Math.min(1, Math.sqrt(g / 6)); F[o + 2] = 255 * Math.min(1, Math.sqrt(b / 6)); F[o + 3] = 255 * frei; const leer = s === 0; s = s || 1; D[o] = 127.5 * (1 + dx / s); D[o + 1] = 127.5 * (1 + (leer ? 1 : dy / s)); D[o + 2] = 127.5 * (1 + dz / s); D[o + 3] = 255;
    }
    this.fF.unlock(); this.fR.unlock();
  }
  flackern(t) { this.feld[2] = 1 + 0.05 * Math.sin(t * 11) + 0.04 * Math.sin(t * 23.7) + 0.03 * Math.sin(t * 4.1); for (const g of this.gruben) if (g.ent.enabled) g.mat.setParameter('uZeit', t); }
  // --- Gruben: eine flache Öffnung, der Shader rechnet Wände und Grund dahinter aus dem Blickwinkel (kein Loch im Boden nötig) ---
  setzeGruben(A, S) {
    const L = A.waende.filter((w) => w.art === 'grube'), G = S?.grube || { glut: [2.4, 1.1, 0.2], tief: 2.6 };
    while (this.gruben.length < L.length) this.gruben.push(grube(this.app));
    this.gruben.forEach((g, i) => { const w = L[i]; g.ent.enabled = !!w; if (!w) return; g.mat.setParameter('uRect', new Float32Array([w.x * PX, w.y * PX, w.w * PX / 2, w.h * PX / 2])); g.mat.setParameter('uGlut', new Float32Array([...G.glut, G.tief])); g.mat.update(); });
  }
}

const G_VS = `attribute vec2 aEcke; uniform mat4 matrix_viewProjection; uniform vec4 uRect; varying vec3 vW; void main(void) { vW = vec3(uRect.x + aEcke.x * uRect.z, 0.015, uRect.y + aEcke.y * uRect.w); gl_Position = matrix_viewProjection * vec4(vW, 1.0); }`;
const G_FS = `
#include "gammaPS"
#include "tonemappingPS"
varying vec3 vW; uniform vec4 uRect; uniform vec4 uGlut; uniform vec3 view_position; uniform float uZeit;
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
void main(void) {
  vec3 d = normalize(vW - view_position); float T = uGlut.w;
  float tx = ((d.x > 0.0 ? uRect.x + uRect.z : uRect.x - uRect.z) - vW.x) / (abs(d.x) < 1e-4 ? 1e-4 : d.x), tz = ((d.z > 0.0 ? uRect.y + uRect.w : uRect.y - uRect.w) - vW.z) / (abs(d.z) < 1e-4 ? 1e-4 : d.z), ty = -T / d.y;
  float t = min(min(tx, tz), ty); vec3 h = vW + d * t, c; float tief = clamp(-h.y / T, 0.0, 1.0);
  if (t == ty) { // kochendes Fett
    vec2 p = h.xz; float n = ns(p * 1.1 + vec2(uZeit * 0.16, uZeit * 0.10)) * 0.6 + ns(p * 2.7 - vec2(uZeit * 0.22, 0.0)) * 0.4; c = uGlut.rgb * (0.16 + 0.75 * n * n);
    vec2 q = p * 1.5, i = floor(q); float b = h2(i), z = fract(uZeit * (0.35 + 0.4 * b) + b * 7.0), r = length(fract(q) - 0.5 - 0.22 * vec2(sin(b * 40.0), cos(b * 40.0))), R = 0.26 * z; c += uGlut.rgb * 0.9 * smoothstep(R, R - 0.03, r) * smoothstep(R - 0.10, R - 0.02, r) * (1.0 - z);
  } else { // gemauerte Wand, von unten beleuchtet
    float u = t == tx ? h.z : h.x, v = -h.y; float reihe = floor(v / 0.42), st = u / 0.85 + 0.5 * mod(reihe, 2.0); vec2 f = vec2(fract(st), fract(v / 0.42)); float fuge = smoothstep(0.0, 0.05, f.x) * smoothstep(1.0, 0.95, f.x) * smoothstep(0.0, 0.10, f.y) * smoothstep(1.0, 0.90, f.y);
    vec3 stein = vec3(0.20, 0.17, 0.18) * (0.65 + 0.6 * h2(vec2(floor(st), reihe))) * mix(0.35, 1.0, fuge); c = stein * (0.55 * (1.0 - tief) + 0.10) + stein * uGlut.rgb * tief * tief * 1.5; if (t == tx) c *= 0.8;
  }
  vec2 k = uRect.zw - abs(vW.xz - uRect.xy); c *= mix(0.35, 1.0, smoothstep(0.0, 0.5, min(k.x, k.y)));
  gl_FragColor = vec4(gammaCorrectOutput(toneMap(c)), 1.0);
}`;
function grube(app) {
  const d = app.graphicsDevice, mat = new pc.ShaderMaterial({ uniqueName: 'grube', vertexGLSL: G_VS, fragmentGLSL: G_FS, attributes: { aEcke: pc.SEMANTIC_POSITION } }); mat.cull = pc.CULLFACE_NONE; mat.setParameter('uZeit', 0); mat.update();
  const mesh = new pc.Mesh(d), vf = new pc.VertexFormat(d, [{ semantic: pc.SEMANTIC_POSITION, components: 2, type: pc.TYPE_FLOAT32 }]); mesh.vertexBuffer = new pc.VertexBuffer(d, vf, 4, { data: new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]).buffer }); mesh.indexBuffer[0] = new pc.IndexBuffer(d, pc.INDEXFORMAT_UINT16, 6, pc.BUFFER_STATIC, new Uint16Array([0, 1, 2, 0, 2, 3]).buffer); mesh.primitive[0] = { type: pc.PRIMITIVE_TRIANGLES, base: 0, baseVertex: 0, count: 6, indexed: true }; mesh.aabb = new pc.BoundingBox(new pc.Vec3(), new pc.Vec3(60, 6, 60));
  const ent = new pc.Entity('grube'), mi = new pc.MeshInstance(mesh, mat, ent); mi.cull = false; mi.setCustomAabb(mesh.aabb); ent.addComponent('render', { meshInstances: [mi], castShadows: false, receiveShadows: false }); app.root.addChild(ent); ent.enabled = false; return { ent, mat };
}
