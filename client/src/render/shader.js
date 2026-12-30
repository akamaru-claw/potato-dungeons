// Shader-Erweiterungen für das Standardmaterial.
//
//  - Leuchtmaske im Alphakanal der Farbtextur (1 = nichts, 0,2 = volles Leuchten)
//  - Randlicht, damit Figuren sich vom dunklen Boden lösen
//  - Treffer-Aufblitzen, Einfrieren, Brennen, Vergiften als Farbüberzug
//  - Massengegner: Skelett aus einer Textur, 16 Werte je Instanz statt einer Matrix
import { pc } from './engine.js';

export const DIFFUSE = `
uniform vec3 material_diffuse; uniform vec4 uTon;
float dGlut;
void getAlbedo() {
  dAlbedo = material_diffuse.rgb; dGlut = 0.0;
  #ifdef STD_DIFFUSE_TEXTURE
    vec4 roh = texture2DBias({STD_DIFFUSE_TEXTURE_NAME}, {STD_DIFFUSE_TEXTURE_UV}, {STD_TEXTURE_BIAS});
    vec3 tx = {STD_DIFFUSE_TEXTURE_DECODE}(roh).rgb; dAlbedo *= mix(vec3(dot(tx, vec3(0.3, 0.55, 0.15))), tx, uTon.w) * uTon.rgb;
    dGlut = clamp((1.0 - roh.a) * 1.25, 0.0, 1.0);
  #endif
}
`;
/** Lichtfeld: alle festen Fackeln und Kerzen als kleine Karte von oben (Farbe und Hauptrichtung), einmal je Arena berechnet.
 *  Ein Zugriff statt einer Schleife über bis zu 14 Lichter je Bildpunkt; in der Stufe Hoch bleiben es echte Lichter (uFeld.y = 0). */
export const FELD = `
uniform sampler2D uFeldF; uniform sampler2D uFeldR; uniform vec4 uFeld;
vec3 feld(vec3 p, vec3 n) {
  if (uFeld.y < 0.5) return vec3(0.0);
  vec2 u = p.xz * uFeld.xw + 0.5; vec3 c = texture2D(uFeldF, u).rgb, r = texture2D(uFeldR, u).xyz * 2.0 - 1.0;
  return c * c * 6.0 * uFeld.z * (max(dot(n, r), 0.0) + 0.35 * (1.0 - length(r)));
}
`;
const FX = FELD + `
uniform vec3 uAmb; // einfache Grundhelligkeit statt des Umgebungslichts (Mauern und Dinge auf Niedrig und Mittel)
void anwenden(vec4 fx, vec3 tint, float glut) {
  float v = max(dot(dNormalW, dViewDirW), 0.0);
  float rand = pow(1.0 - v, 3.0);
  // fx: x Blitz, y Frost, z Feuer, w Gift
  dEmission = dAlbedo * (dGlut * glut + feld(vPositionW, dNormalW) + uAmb * (0.70 + 0.30 * dNormalW.y));
  dEmission += uRand.rgb * rand * uRand.a * (0.35 + 0.65 * clamp(dNormalW.y * 0.6 + 0.5, 0.0, 1.0));
  float l = dot(dAlbedo, vec3(0.3, 0.6, 0.1));
  dAlbedo = mix(dAlbedo, vec3(0.45, 0.78, 1.0) * (0.35 + l), fx.y * 0.75); dEmission += vec3(0.10, 0.32, 0.55) * fx.y * (0.25 + rand);
  dEmission += vec3(1.0, 0.28, 0.04) * fx.z * (0.12 + 0.9 * rand); dEmission += vec3(0.25, 0.8, 0.08) * fx.w * (0.06 + 0.7 * rand);
  dEmission += tint * (0.10 + 1.6 * rand);
  dEmission = mix(dEmission, vec3(0.80, 0.62, 0.42) + dAlbedo * 0.7, fx.x);
  litArgs_albedo = dAlbedo;
}
`;
/** Säulen, Fässer, Kisten: je Instanz ausblendbar (Punktraster statt echter Durchsicht, kostet keine Sortierung). */
export const DIFFUSE_BLASS = DIFFUSE.replace('float dGlut;', 'float dGlut; varying float vBlass;').replace('void getAlbedo() {', `void getAlbedo() {
  if (vBlass > 0.01) { vec2 g = floor(gl_FragCoord.xy); if (fract(52.9829189 * fract(dot(g, vec2(0.06711056, 0.00583715)))) < vBlass) discard; }`);
export const POOL_VS = `
attribute vec4 instance_line1; attribute vec4 instance_line2; attribute vec4 instance_line3; attribute vec4 instance_line4; varying float vBlass;
mat4 getModelMatrix() { vBlass = instance_line1.w; return matrix_model * mat4(vec4(instance_line1.xyz, 0.0), instance_line2, instance_line3, instance_line4); }
`;
/** Einzelfiguren (Helden, Boss): Werte als Uniforms. */
export const EMISSIVE_UNI = `uniform vec4 uFx; uniform vec3 uTint; uniform float uGlut; uniform vec4 uRand;\n` + FX + `void getEmission() { anwenden(uFx, uTint, uGlut); }`;
/** Massengegner: Werte je Instanz. */
export const EMISSIVE_INST = `varying vec4 vFx; varying vec4 vTint; uniform vec4 uRand;\n` + FX + `void getEmission() { anwenden(vFx, vTint.rgb, vTint.a); }`;

/** Instanz: l1 = Ort + Texturzeile, l2 = Drehung, Größe, Stauchung, Kippen, l3 = Blitz, Zustand (Frost/Feuer/Gift gepackt), alte Texturzeile, Anteil der alten Pose, l4 = Farbton + Leuchten */
export const CROWD_VS = `
attribute vec4 instance_line1; attribute vec4 instance_line2; attribute vec4 instance_line3; attribute vec4 instance_line4;
attribute vec4 vertex_boneWeights; attribute vec4 vertex_boneIndices;
uniform highp sampler2D uKnochen;
varying vec4 vFx; varying vec4 vTint;
mat4 knochen(int b, int z) {
  vec4 a = texelFetch(uKnochen, ivec2(b, z), 0), c = texelFetch(uKnochen, ivec2(b + 1, z), 0), d = texelFetch(uKnochen, ivec2(b + 2, z), 0);
  return mat4(a.x, c.x, d.x, 0.0, a.y, c.y, d.y, 0.0, a.z, c.z, d.z, 0.0, a.w, c.w, d.w, 1.0);
}
mat4 pose(float zf, int b0, int b1, float w1) {
  int z = int(zf); float k = fract(zf);
  mat4 m = knochen(b0, z) * ((1.0 - w1) * (1.0 - k)) + knochen(b0, z + 1) * ((1.0 - w1) * k);
  if (w1 > 0.01) m += knochen(b1, z) * (w1 * (1.0 - k)) + knochen(b1, z + 1) * (w1 * k);
  return m;
}
mat4 getModelMatrix() {
  float zu = instance_line3.y; vFx = vec4(instance_line3.x, mod(zu, 64.0) / 63.0, mod(floor(zu / 64.0), 64.0) / 63.0, floor(zu / 4096.0) / 63.0); vTint = instance_line4;
  int b0 = int(vertex_boneIndices.x + 0.5) * 3, b1 = int(vertex_boneIndices.y + 0.5) * 3;
  float w1 = vertex_boneWeights.y / max(0.001, vertex_boneWeights.x + vertex_boneWeights.y);
  mat4 m = pose(instance_line1.w, b0, b1, w1);
  if (instance_line3.w > 0.01) m = m * (1.0 - instance_line3.w) + pose(instance_line3.z, b0, b1, w1) * instance_line3.w;  // weicher Übergang Laufen ↔ Angriff
  float s = sin(instance_line2.x), c = cos(instance_line2.x), g = instance_line2.y, q = instance_line2.z, sp = sin(instance_line2.w), cp = cos(instance_line2.w);
  float br = g * (2.0 - q), ho = g * q;
  mat4 kipp = mat4(1.0, 0.0, 0.0, 0.0, 0.0, cp, sp, 0.0, 0.0, -sp, cp, 0.0, 0.0, 0.0, 0.0, 1.0);
  mat4 dreh = mat4(c * br, 0.0, -s * br, 0.0, 0.0, ho, 0.0, 0.0, s * br, 0.0, c * br, 0.0, instance_line1.x, instance_line1.y, instance_line1.z, 1.0);
  // alle Figuren 11° nach hinten geneigt: aus der schrägen Kamera sieht man so das Gesicht
  vec3 b = instance_line1.xyz; mat4 neig = mat4(1.0, 0.0, 0.0, 0.0, 0.0, 0.9816, -0.1908, 0.0, 0.0, 0.1908, 0.9816, 0.0, 0.0, b.y - b.y * 0.9816 - b.z * 0.1908, b.z + b.y * 0.1908 - b.z * 0.9816, 1.0);
  return neig * dreh * kipp * m;
}
`;

const RAND = new Float32Array([0.55, 0.62, 1.0, 0.55]);
/** Material aus dem glTF übernehmen und auf unsere Bausteine umstellen. */
export function upgrade(src, { inst = false, rim = null, ton = null, blass = false } = {}) {
  const m = src.clone();
  m.aoMap = m.glossMap || null; m.aoMapChannel = 'r'; m.useMetalness = true;
  const ch = m.getShaderChunks(pc.SHADERLANGUAGE_GLSL), set = (k, v) => ch.set(k, v);
  set('diffusePS', blass ? DIFFUSE_BLASS : DIFFUSE); set('emissivePS', inst ? EMISSIVE_INST : EMISSIVE_UNI);
  if (inst || blass) { set('transformInstancingVS', inst ? CROWD_VS : POOL_VS); m.setAttribute('instance_line1', pc.SEMANTIC_ATTR11); m.setAttribute('instance_line2', pc.SEMANTIC_ATTR12); m.setAttribute('instance_line3', pc.SEMANTIC_ATTR14); m.setAttribute('instance_line4', pc.SEMANTIC_ATTR15); }
  if (!inst) { m.setParameter('uFx', new Float32Array(4)); m.setParameter('uTint', new Float32Array(3)); m.setParameter('uGlut', 1.6); }
  m.setParameter('uAmb', new Float32Array(3)); m.setParameter('uRand', rim || RAND); m.setParameter('uTon', new Float32Array(ton || [1, 1, 1, 1]));
  m.update();
  return m;
}
