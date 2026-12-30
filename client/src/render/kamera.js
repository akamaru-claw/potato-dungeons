// Wohin die Kamera schaut, als reine Rechnung ohne Grafik. So kann tests/kamera.test.js nachmessen, wie viel vom Bild leer ist.
//
// Die Kamera steht schräg über dem Blickpunkt (x, z) und schaut nach hinten (−z). Alles in Metern.

export const FOV = 34 * Math.PI / 180;
const NEIGUNG = { hoch: 53, quer: 50 };
export const hochformat = (asp) => asp < 0.8;
export const neigung = (asp) => (hochformat(asp) ? NEIGUNG.hoch : NEIGUNG.quer);

/** Höhe der Bildebene am Blickpunkt. Im Hochformat zählt die Breite (8,6 m), sonst die Höhe. */
export const bildhoehe = (asp) => (hochformat(asp) ? 8.6 / asp : Math.max(10.8, 15 / Math.max(asp, 0.8)));
export const abstand = (asp, zoom = 1) => Math.min(46, bildhoehe(asp) * 0.5 / Math.tan(FOV / 2) * zoom);

/** Wie nah der Blickpunkt an die Außenwand darf: { seite, hinten, vorn }.
 *  Hinter den Mauern ist nichts zu sehen, darum bleibt dort nur ein schmaler Streifen im Bild und die eigene Kartoffel rückt aus der Mitte.
 *  Weiter als bis hierher geht es nicht: hinten läge sie sonst unter der Anzeige, vorn und im Querformat an der Seite unter den Daumen. */
export function rand(asp, zoom = 1) {
  const h = bildhoehe(asp) * zoom, halb = h / 2 * asp;
  return hochformat(asp) ? { seite: halb - 0.9, hinten: 0.387 * h, vorn: 0.29 * h } : { seite: Math.min(halb - 2.4, 0.667 * h), hinten: 0.463 * h, vorn: 0.34 * h };
}
const klemme = (v, a, b) => (a > b ? (a + b) / 2 : v < a ? a : v > b ? b : v);
/** Blickpunkt in den erlaubten Bereich schieben. K = [x0, x1, z0, z1]: der freie Raum um die Kartoffel. Ist er kleiner als das Bild, steht die Kamera in der Mitte. */
export function begrenze(x, z, K, asp, zoom = 1) { const r = rand(asp, zoom); return [klemme(x, K[0] + r.seite, K[1] - r.seite), klemme(z, K[2] + r.hinten, K[3] - r.vorn)]; }

/** Wie weit reicht der Boden um (x, z)? Außenwände und gemauerte Ecken (M = [{ l, r, o, u }]) zählen, dünne Innenmauern nicht: Darüber schaut man hinweg.
 *  Gemessen wird an 15 Stellen links und rechts bzw. vor und hinter der Kartoffel und gewichtet gemittelt; eine Mauer, an der man gerade vorbeiläuft, zählt
 *  weniger. So gleitet das Bild, wenn man aus einem schmalen Arm in die Raummitte läuft, statt zu springen. */
const STELLEN = Array.from({ length: 15 }, (_, i) => (i - 7) * 0.9), nah = (d) => 0.6 + 0.4 * Math.min(1, Math.max(0, d) / 3.5);
export function freiraum(M, HX, HZ, x, z, aus = [0, 0, 0, 0]) {
  if (!M.length) { aus[0] = -HX; aus[1] = HX; aus[2] = -HZ; aus[3] = HZ; return aus; }
  let a = 0, b = 0, c = 0, d = 0, ga = 0, gb = 0, gc = 0, gd = 0; const innen = (px, pz) => M.some((m) => px > m.l && px < m.r && pz > m.o && pz < m.u);
  for (const s of STELLEN) {
    const w = 1 - Math.abs(s) / 7, px = x + s, pz = z + s;
    if (Math.abs(px) < HX && !innen(px, z)) { let o = -HZ, u = HZ; for (const m of M) if (px > m.l && px < m.r) { if (m.u <= z + 0.6) o = Math.max(o, m.u); else if (m.o >= z - 0.6) u = Math.min(u, m.o); } const wo = w * (o > -HZ ? nah(z - o) : 1), wu = w * (u < HZ ? nah(u - z) : 1); c += o * wo; gc += wo; d += u * wu; gd += wu; }
    if (Math.abs(pz) < HZ && !innen(x, pz)) { let l = -HX, r = HX; for (const m of M) if (pz > m.o && pz < m.u) { if (m.r <= x + 0.6) l = Math.max(l, m.r); else if (m.l >= x - 0.6) r = Math.min(r, m.l); } const wl = w * (l > -HX ? nah(x - l) : 1), wr = w * (r < HX ? nah(r - x) : 1); a += l * wl; ga += wl; b += r * wr; gb += wr; }
  }
  aus[0] = ga ? a / ga : -HX; aus[1] = gb ? b / gb : HX; aus[2] = gc ? c / gc : -HZ; aus[3] = gd ? d / gd : HZ; return aus;
}

/** Welcher Kasten am Boden [x0, x1, z0, z1] ist zu sehen, samt allem, was bis h Meter hoch darin steht? luft = Rand für die Größe der Teile. */
export function bodenKasten(cx, cz, asp, d, grad, lift = 0, h = 3.4, luft = 2.6, aus = [0, 0, 0, 0]) {
  const p = grad * Math.PI / 180, t = Math.tan(FOV / 2), oy = Math.sin(p) * d + lift, oz = cz + Math.cos(p) * d; aus[0] = aus[2] = Infinity; aus[1] = aus[3] = -Infinity;
  for (const v of [-t, t]) { const dy = v * Math.cos(p) - Math.sin(p), dz = -v * Math.sin(p) - Math.cos(p); for (const y of [0, h]) { const s = dy < -0.06 ? (oy - y) / -dy : 999, z = oz + dz * s, b = t * asp * s; aus[0] = Math.min(aus[0], cx - b); aus[1] = Math.max(aus[1], cx + b); aus[2] = Math.min(aus[2], z); aus[3] = Math.max(aus[3], z); } }
  aus[0] -= luft; aus[1] += luft; aus[2] -= luft; aus[3] += luft; return aus;
}

/** Bildpunkt (u, v von −1 bis 1, v nach oben) → Sehstrahl [Ursprung, Richtung]. Nur für Tests. */
export function strahlDurch(u, v, cx, cz, asp, zoom = 1) {
  const d = abstand(asp, zoom), p = neigung(asp) * Math.PI / 180, t = Math.tan(FOV / 2), dx = u * t * asp, dy = v * t;
  return [[cx, Math.sin(p) * d, cz + Math.cos(p) * d], [dx, dy * Math.cos(p) - Math.sin(p), -dy * Math.sin(p) - Math.cos(p)]];
}
/** Punkt am Boden → Bild (u, v von −1 bis 1). Nur für Tests. */
export function insBild(x, z, cx, cz, asp, zoom = 1) {
  const d = abstand(asp, zoom), p = neigung(asp) * Math.PI / 180, t = Math.tan(FOV / 2), ry = -Math.sin(p) * d, rz = z - cz - Math.cos(p) * d, tief = -ry * Math.sin(p) - rz * Math.cos(p), hoch = ry * Math.cos(p) - rz * Math.sin(p);
  return [(x - cx) / tief / t / asp, hoch / tief / t];
}
