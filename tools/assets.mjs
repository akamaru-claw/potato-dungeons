// Modelle aus Blender fürs Netz verpacken: Texturen als WebP, Animationen ausdünnen, Meshopt.
//   node tools/assets.mjs [name …]      (ohne Namen: alle aus build/models)
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, resample, reorder, quantize, meshopt, textureCompress } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';

const SRC = 'build/models', OUT = 'client/public/a';
const ENEMY = new Set(['kaefer', 'floh', 'schimmel', 'schuetze', 'stachel', 'faul', 'maulwurf', 'ranke', 'geist', 'blech', 'magier']);
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
fs.mkdirSync(OUT, { recursive: true });
const names = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(SRC).filter((f) => f.endsWith('.glb')).map((f) => f.slice(0, -4));

/** Höchstens zwei Knochen je Punkt, stärkster zuerst: der Massen-Shader liest nur zwei. */
function twoWeights(doc) {
  for (const mesh of doc.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) {
    const J = p.getAttribute('JOINTS_0'), W = p.getAttribute('WEIGHTS_0'); if (!J) continue;
    const j = [], w = [];
    for (let i = 0; i < J.getCount(); i++) {
      J.getElement(i, j); W.getElement(i, w);
      const o = [0, 1, 2, 3].sort((a, b) => w[b] - w[a]); const s = w[o[0]] + w[o[1]] || 1;
      J.setElement(i, [j[o[0]], w[o[1]] > 0 ? j[o[1]] : j[o[0]], 0, 0]); W.setElement(i, [w[o[0]] / s, w[o[1]] / s, 0, 0]);
    }
  }
}

for (const n of names) {
  if (n === 'boden' || n === 'turmkarte') continue;
  const src = path.join(SRC, n + '.glb'), doc = await io.read(src);
  if (ENEMY.has(n)) twoWeights(doc);
  // Farbe im Alphakanal trägt die Leucht-Maske: „exact“ hält die Farbe auch dort, wo Alpha klein ist
  for (const t of doc.getRoot().listTextures()) {
    const nm = (t.getName() || '').toLowerCase(), nor = /nor/.test(nm), orm = /orm/.test(nm);
    const big = n === 'mauer' || n === 'dinge'; const size = big ? (nor ? 1024 : 2048) : ENEMY.has(n) ? 512 : n === 'turm' ? (nor ? 768 : 1280) : nor || orm ? 768 : 1024;
    const img = sharp(Buffer.from(t.getImage())).resize(orm ? Math.min(size, big ? 1024 : ENEMY.has(n) ? 256 : 512) : size, null, { withoutEnlargement: true });
    t.setImage(new Uint8Array(await img.webp({ quality: nor ? 86 : orm ? 72 : 84, alphaQuality: 80, effort: 6, exact: true, smartSubsample: true }).toBuffer())).setMimeType('image/webp');
  }
  doc.createExtension(ALL_EXTENSIONS.find((e) => e.EXTENSION_NAME === 'EXT_texture_webp')).setRequired(true);
  await doc.transform(dedup(), prune({ keepAttributes: false, keepLeaves: true }), resample({ tolerance: 2e-4 }));
  // Sammeldateien (mauer, dinge, waffen, turm): Orte bleiben Fließkomma, weil wir nur die Netze ohne ihre Knoten benutzen
  const teile = ['mauer', 'dinge', 'waffen', 'turm'].includes(n);
  if (teile) { await doc.transform(reorder({ encoder: MeshoptEncoder, target: 'size' }), quantize({ pattern: /^(NORMAL|TEXCOORD)/, quantizeNormal: 9, quantizeTexcoord: 13 })); doc.createExtension(ALL_EXTENSIONS.find((e) => e.EXTENSION_NAME === 'EXT_meshopt_compression')).setRequired(true).setEncoderOptions({ method: 'filter' }); }
  else await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 9, quantizeTexcoord: 13 }));
  const out = path.join(OUT, n + '.glb'); await io.write(out, doc);
  console.log(n.padEnd(10), (fs.statSync(src).size / 1024).toFixed(0).padStart(6), 'KB →', (fs.statSync(out).size / 1024).toFixed(0).padStart(5), 'KB', doc.getRoot().listTextures().map((t) => `${t.getName()}:${(t.getImage().length / 1024).toFixed(0)}`).join(' '));
}

// Bodenkachel
if (!process.argv.slice(2).length || process.argv.includes('boden')) for (const [t, w] of [['col', 1280], ['nor', 1280], ['orm', 640]]) { const f = `${OUT}/boden_${t}.webp`; await sharp(`${SRC}/tex/boden_${t}.png`).resize(w).webp({ quality: t === 'nor' ? 88 : 84, effort: 6 }).toFile(f); console.log('boden', t, (fs.statSync(f).size / 1024).toFixed(0), 'KB'); }
// Turmkarte (blender/turmbild.py)
if ((!process.argv.slice(2).length || process.argv.includes('turmkarte')) && fs.existsSync(`${SRC}/turmkarte.png`)) { const f = `${OUT}/turmkarte.webp`; await sharp(`${SRC}/turmkarte.png`).webp({ quality: 80, effort: 6, smartSubsample: true }).toFile(f); console.log('turmkarte', (fs.statSync(f).size / 1024).toFixed(0), 'KB'); }
