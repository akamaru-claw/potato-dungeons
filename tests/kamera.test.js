// Kamera: Steht die Kartoffel an Wand oder Ecke, darf nicht das halbe Bild leer sein, und sie selbst muss sichtbar bleiben.
// (25.12.2026: Ein Kommentar mitten in der Zeile hatte die Begrenzung unbemerkt abgeschaltet, im Hochformat war bis zu 40 % des Bildes schwarz.)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { abstand, begrenze, bodenKasten, freiraum, neigung, strahlDurch, insBild } from '../client/src/render/kamera.js';
import { generateArena } from '../shared/sim/arena.js';

const PX = 1 / 40, MAUER = 3.1; // so hoch sind die Außenmauern hinten und an den Seiten
const FORMATE = { 'hoch 412×892': 412 / 892, 'hoch 360×640': 360 / 640, 'quer 892×412': 892 / 412, 'pc 1366×768': 1366 / 768, 'pc 1920×1080': 16 / 9, 'pc 1280×800': 1.6 };

/** Anteil des Bildes, der hinter den Außenmauern liegt: weder Boden noch Mauer. */
function leer(cx, cz, HX, HZ, asp, zoom) {
  let n = 0, N = 0; for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) {
    const [o, d] = strahlDurch((i + 0.5) / 20 - 1, (j + 0.5) / 20 - 1, cx, cz, asp, zoom); N++;
    const t = -o[1] / d[1], x = o[0] + d[0] * t, z = o[2] + d[2] * t; if (t > 0 && Math.abs(x) < HX + 0.5 && z > -HZ && z < HZ + 0.5) continue; // Boden oder Mauerkrone
    const wand = (s, bei) => s > 0 && o[1] + d[1] * s > 0 && o[1] + d[1] * s < MAUER && bei(o[0] + d[0] * s, o[2] + d[2] * s);
    if (wand((-HZ - o[2]) / d[2], (a) => Math.abs(a) < HX + 0.5) || wand((-HX - o[0]) / d[0], (a, b) => Math.abs(b) < HZ + 0.5) || wand((HX - o[0]) / d[0], (a, b) => Math.abs(b) < HZ + 0.5)) continue; n++;
  } return n / N;
}

test('An Wand und Ecke bleibt das Bild gefüllt und die eigene Kartoffel sichtbar', () => {
  let schlimmst = {};
  for (let ebene = 1; ebene <= 12; ebene++) for (const players of [1, 3, 6]) for (const dreh of [0, 1]) {
    const A = generateArena({ seed: 7, ebene, players, lage: { dreh, spiegel: false } }), HX = A.halfW * PX, HZ = A.halfH * PX;
    for (const [name, asp] of Object.entries(FORMATE)) for (const zoom of [1, 1.16]) { const mitte = leer(0, 0, HX, HZ, asp, zoom); for (const sx of [-1, 0, 1]) for (const sz of [-1, 0, 1]) { // „mitte“: So viel fehlt schmalen Räumen ohnehin
      const x = sx * (HX - 0.4), z = sz * (HZ - 0.4), [cx, cz] = begrenze(x, z, [-HX, HX, -HZ, HZ], asp, zoom), l = leer(cx, cz, HX, HZ, asp, zoom) - mitte, [u, v] = insBild(x, z, cx, cz, asp, zoom), wo = `Ebene ${ebene}, ${players} Kart., ${name}, Zoom ${zoom}, Ecke ${sx}/${sz}`;
      if (l > (schlimmst[name]?.l || 0)) schlimmst[name] = { l, wo };
      assert.ok(Math.abs(u) < 0.86 && v < 0.62 && v > -0.62, `${wo}: Kartoffel steht im Bild bei ${u.toFixed(2)}/${v.toFixed(2)}`);
      assert.ok(l < (sx && sz ? 0.34 : 0.27), `${wo}: ${(l * 100).toFixed(0)} % des Bildes sind leer, zusätzlich zu ${(mitte * 100).toFixed(0)} % in der Raummitte`);
    } }
  }
  if (process.env.ZEIGEN) for (const [n, s] of Object.entries(schlimmst)) console.log(n, (s.l * 100).toFixed(1) + ' %', s.wo);
});

test('Mitten im Raum schaut die Kamera genau auf die Kartoffel', () => {
  for (const asp of Object.values(FORMATE)) assert.deepEqual(begrenze(0.5, -0.5, [-16, 16, -15, 15], asp, 1), [0.5, -0.5]);
  assert.deepEqual(begrenze(5, 5, [-2, 2, -2, 2], 16 / 9, 1).map((v) => Math.abs(v) < 1), [true, true], 'ein Raum kleiner als das Bild steht in der Mitte');
});

test('Die Ansicht benutzt die Begrenzung auch wirklich', () => {
  const q = fs.readFileSync(new URL('../client/src/render/view.js', import.meta.url), 'utf8').split('\n').map((z) => z.replace(/(^|\s)\/\/\s.*$/, '')).join('\n');
  const i = q.search(/begrenze\(tx, tz, freiraum\(this\.arena\.bloecke/), k = q.indexOf('if (c) { c.t += dt'); assert.ok(i > 0, 'der Aufruf steht in einem Kommentar oder fehlt'); assert.ok(k > i, 'begrenzt wird vor der Kamerafahrt, sonst springt das Bild an deren Anfang und Ende');
});

test('Weggelassen wird nur, was wirklich nicht im Bild ist', () => {
  // Teile bis 3,4 m Höhe und 2 m Halbmesser: Ist irgendein Punkt davon im Bild, muss ihre Mitte im Kasten liegen
  for (const asp of Object.values(FORMATE)) for (const zoom of [0.8, 1, 1.3]) for (const [cx, cz] of [[0, 0], [7, -9], [-11, 8]]) {
    const k = bodenKasten(cx, cz, asp, abstand(asp, zoom), neigung(asp)); let drin = 0, alle = 0;
    for (let x = -40; x <= 40; x += 1) for (let z = -45; z <= 40; z += 1) { alle++; let sichtbar = false; for (const [dx, dz] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]]) for (const h of [0, 1.7, 3.3]) { const [u, v] = insBildHoch(x + dx, h, z + dz, cx, cz, asp, zoom); if (Math.abs(u) < 1 && Math.abs(v) < 1) sichtbar = true; } const im = x > k[0] && x < k[1] && z > k[2] && z < k[3]; if (im) drin++; assert.ok(im || !sichtbar, `Teil bei ${x}/${z} fehlt im Bild (Kamera ${cx}/${cz}, Format ${asp.toFixed(2)}, Zoom ${zoom})`); }
    assert.ok(drin / alle < 0.75, 'der Kasten schneidet nichts weg');
  }
  const m = bodenKasten(0, 0, 0.46, 12, 12); assert.ok(m[2] < -400, 'im Menü schaut die Kamera fast waagerecht: nach hinten wird nichts weggelassen');
});
const insBildHoch = (x, y, z, cx, cz, asp, zoom) => { const d = abstand(asp, zoom), p = neigung(asp) * Math.PI / 180, t = Math.tan(17 * Math.PI / 180), ry = y - Math.sin(p) * d, rz = z - cz - Math.cos(p) * d, tief = -ry * Math.sin(p) - rz * Math.cos(p), hoch = ry * Math.cos(p) - rz * Math.sin(p); return [(x - cx) / tief / t / asp, hoch / tief / t]; };

test('Auch an gemauerten Ecken (Hackstube, Pilzgrotte) bleibt das Bild gefüllt, und die Kamera gleitet statt zu springen', () => {
  let schlimmst = 0, ohne = 0, sprung = 0;
  for (const ebene of [3, 5]) for (const players of [1, 4]) for (const dreh of [0, 1]) {
    const A = generateArena({ seed: 3, ebene, players, lage: { dreh, spiegel: false } }), HX = A.halfW * PX, HZ = A.halfH * PX, M = A.waende.filter((w) => w.rand).map((w) => ({ l: (w.x - w.w / 2) * PX, r: (w.x + w.w / 2) * PX, o: (w.y - w.h / 2) * PX, u: (w.y + w.h / 2) * PX })); assert.ok(M.length >= 3);
    const voll = (x, z) => Math.abs(x) < HX + 0.5 && z > -HZ && z < HZ + 0.5 && !M.some((m) => x > m.l + 0.6 && x < m.r - 0.6 && z > m.o + 0.6 && z < m.u - 0.6), frei = (x, z) => Math.abs(x) < HX - 0.4 && Math.abs(z) < HZ - 0.4 && !M.some((m) => x > m.l - 0.4 && x < m.r + 0.4 && z > m.o - 0.4 && z < m.u + 0.4);
    const dunkel = (cx, cz, asp) => { let n = 0, N = 0; for (let i = 0; i < 14; i++) for (let j = 0; j < 14; j++) { const [o, d] = strahlDurch((i + 0.5) / 7 - 1, (j + 0.5) / 7 - 1, cx, cz, asp, 1), t = -o[1] / d[1], w = (3.1 - o[1]) / d[1]; N++; if (!(t > 0 && voll(o[0] + d[0] * t, o[2] + d[2] * t)) && !(w > 0 && voll(o[0] + d[0] * (w + t) / 2, o[2] + d[2] * (w + t) / 2))) n++; } return n / N; };
    for (const asp of [390 / 844, 844 / 390]) for (let x = -HX + 0.5; x < HX; x += 2.4) { let vor = null; for (let z = -HZ + 0.5; z < HZ; z += 0.5) { if (!frei(x, z)) { vor = null; continue; } const [cx, cz] = begrenze(x, z, freiraum(M, HX, HZ, x, z), asp, 1), [u, v] = insBild(x, z, cx, cz, asp, 1), l = dunkel(cx, cz, asp), [ax, az] = begrenze(x, z, [-HX, HX, -HZ, HZ], asp, 1); schlimmst = Math.max(schlimmst, l); ohne = Math.max(ohne, dunkel(ax, az, asp)); assert.ok(Math.abs(u) < 0.9 && Math.abs(v) < 0.66, `Ebene ${ebene}: Kartoffel bei ${x.toFixed(1)}/${z.toFixed(1)} steht im Bild bei ${u.toFixed(2)}/${v.toFixed(2)}`); if (vor) sprung = Math.max(sprung, Math.hypot(cx - vor[0], cz - vor[1])); vor = [cx, cz]; } }
  }
  if (process.env.ZEIGEN) console.log(`dunkel höchstens ${(schlimmst * 100).toFixed(0)} % (nur mit Außenwänden gerechnet: ${(ohne * 100).toFixed(0)} %), größter Kameraweg je halbem Meter Laufen ${sprung.toFixed(2)} m`);
  assert.ok(schlimmst < 0.52, `${(schlimmst * 100).toFixed(0)} % dunkel`); assert.ok(sprung < 2.6, `Kamera springt ${sprung.toFixed(1)} m`);
});
