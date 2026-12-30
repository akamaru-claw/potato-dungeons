// Wege um Mauern: grobes Raster je Raum, dazu ein Flussfeld je Ziel (Kartoffel, Aufzug).
//
// Ein Feld speichert für jede Zelle die Weglänge zum Ziel. Wer den Weg sucht, geht einfach bergab. Ein Feld gilt für alle
// Gegner zugleich, darum kostet die Suche bei 200 Gegnern nicht mehr als bei einem. Nur das Spiel selbst (Browser allein,
// Server zu mehreren) braucht das Raster, reine Zuschauer-Clients bauen es nie.

import { collideCircle, wegFrei } from './arena.js';

export const ZELLE = 40;
const RAUM = 21;                       // so viel Platz braucht die Mitte einer Figur mindestens
const WEIT = 65535;
const NX = [1, -1, 0, 0, 1, 1, -1, -1], NY = [0, 0, 1, -1, 1, -1, 1, -1];

export function raster(A) {
  if (A.raster) return A.raster;
  const nx = Math.max(6, Math.round(2 * A.halfW / ZELLE)), ny = Math.max(6, Math.round(2 * A.halfH / ZELLE)), n = nx * ny;
  const G = { nx, ny, n, cw: 2 * A.halfW / nx, ch: 2 * A.halfH / ny, zu: new Uint8Array(n), eng: new Uint8Array(n), da: new Uint8Array(n), freie: [] };
  for (let j = 0, c = 0; j < ny; j++) for (let i = 0; i < nx; i++, c++) G.zu[c] = gesperrt(A, -A.halfW + (i + 0.5) * G.cw, -A.halfH + (j + 0.5) * G.ch, RAUM) ? 1 : 0;
  verteure(A, G);
  A.raster = G;
  // Erreichbar ist, was vom Aufzug aus zu Fuß geht. Nur dort darf etwas auftauchen.
  const start = naechsteFreie(G, zelle(A, G, A.aufzug.x, A.aufzug.y), false), Q = [start]; G.da[start] = 1;
  for (let q = 0; q < Q.length; q++) { G.freie.push(Q[q]); for (let k = 0; k < 8; k++) { const m = nachbar(G, Q[q], k); if (m >= 0 && !G.da[m]) { G.da[m] = 1; Q.push(m); } } }
  return G;
}
/** Zellen direkt an der Mauer kosten mehr, damit die Gegner nicht an den Ecken entlangschrammen. Fässer, Kisten und Truhen sperren nicht (sie gehen kaputt oder auf), sind aber teuer. */
function verteure(A, G) {
  for (let c = 0; c < G.n; c++) { G.eng[c] = 0; if (!G.zu[c]) for (let k = 0; k < 8; k++) if (nachbar(G, c, k, false) < 0) { G.eng[c] = 7; break; } }
  for (const o of [...A.obstacles.filter((q) => q.breakable && q.alive), ...A.truhen.filter((q) => !q.opened)]) { const i0 = zelle(A, G, o.x - o.r - 16, o.y - o.r - 16), i1 = zelle(A, G, o.x + o.r + 16, o.y + o.r + 16); for (let j = Math.floor(i0 / G.nx); j <= Math.floor(i1 / G.nx); j++) for (let i = i0 % G.nx; i <= i1 % G.nx; i++) G.eng[i + j * G.nx] = 40; }
}
/** Ein Fass ist weg oder eine Truhe offen: Der Weg dort ist wieder frei. */
export function wegWiederFrei(A) { if (!A.raster) return; verteure(A, A.raster); if (A.felder) for (const f of A.felder.values()) f.c = -1; }
/** Steht hier etwas im Weg? Nur Festes: Außenwand, Mauern, Gruben, Säulen. */
export function gesperrt(A, x, y, r) {
  if (Math.abs(x) > A.halfW - 14 - r + 0.5 || Math.abs(y) > A.halfH - 14 - r + 0.5) return true;
  for (const w of A.waende) { const dx = Math.max(0, Math.abs(x - w.x) - w.w / 2), dy = Math.max(0, Math.abs(y - w.y) - w.h / 2); if (dx * dx + dy * dy < r * r) return true; }
  for (const o of A.obstacles) if (!o.breakable && (x - o.x) ** 2 + (y - o.y) ** 2 < (o.r + r) ** 2) return true;
  return false;
}
export const zelle = (A, G, x, y) => Math.max(0, Math.min(G.nx - 1, Math.floor((x + A.halfW) / G.cw))) + G.nx * Math.max(0, Math.min(G.ny - 1, Math.floor((y + A.halfH) / G.ch)));
export const mitteX = (A, G, c) => -A.halfW + (c % G.nx + 0.5) * G.cw;
export const mitteY = (A, G, c) => -A.halfH + (Math.floor(c / G.nx) + 0.5) * G.ch;
/** Nachbarzelle k oder −1. Schräg nur, wenn beide Zellen daneben frei sind, sonst schnitte der Weg eine Mauerecke. */
function nachbar(G, c, k, frei = true) {
  const i = c % G.nx + NX[k], j = Math.floor(c / G.nx) + NY[k]; if (i < 0 || j < 0 || i >= G.nx || j >= G.ny) return -1;
  const m = i + j * G.nx; if (G.zu[m]) return -1;
  if (frei && k > 3 && (G.zu[c + NX[k]] || G.zu[c + NY[k] * G.nx])) return -1;
  return m;
}
/** Nächste freie (und vom Aufzug aus erreichbare) Zelle, ringförmig gesucht. */
function naechsteFreie(G, c, da = true) {
  const gut = (m) => !G.zu[m] && (!da || G.da[m]); if (gut(c)) return c;
  const ci = c % G.nx, cj = Math.floor(c / G.nx); let best = -1, bd = 1e9;
  for (let r = 1; r < Math.max(G.nx, G.ny); r++) {
    for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) { if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r || i < 0 || j < 0 || i >= G.nx || j >= G.ny) continue; const m = i + j * G.nx, d = (i - ci) ** 2 + (j - cj) ** 2; if (d < bd && gut(m)) { bd = d; best = m; } }
    if (best >= 0 && bd <= (r + 1) ** 2) return best;
  }
  return best < 0 ? c : best;
}

/** Freie, erreichbare Stelle in der Nähe von (x, y). Für alles, was auftaucht, springt oder gerufen wird. */
export function freierPlatz(A, x, y, r = 17) {
  const G = raster(A), c = zelle(A, G, x, y);
  if (G.da[c] && !gesperrt(A, x, y, Math.min(r, RAUM))) return { x, y };
  const m = naechsteFreie(G, c), p = { x: mitteX(A, G, m), y: mitteY(A, G, m) }; collideCircle(A, p, Math.min(r, 20)); return p;
}

const eimer = Array.from({ length: 64 }, () => []);  // mehr als die teuerste Kante (14 + 40)
/** Weglängen aller Zellen zum Ziel (Dijkstra mit Eimern: gerade 10, schräg 14, an Mauern etwas mehr). */
function rechne(A, x, y, d) {
  const G = raster(A), z = naechsteFreie(G, zelle(A, G, x, y)); d.fill(WEIT); d[z] = 0; let offen = 1; eimer[0].push(z);
  for (let w = 0; offen > 0; w++) {
    const L = eimer[w & 63];
    for (let q = 0; q < L.length; q++) {
      const c = L[q]; offen--; if (d[c] !== w) continue;
      for (let k = 0; k < 8; k++) { const m = nachbar(G, c, k); if (m < 0) continue; const n = w + (k > 3 ? 14 : 10) + G.eng[m]; if (n < d[m]) { d[m] = n; eimer[n & 63].push(m); offen++; } }
    }
    L.length = 0;
  }
  return z;
}
/** Flussfeld zu einem beweglichen Ziel holen. Neu gerechnet wird höchstens alle 0,2 s und nur, wenn das Ziel die Zelle gewechselt hat. */
export function feld(A, name, x, y, t) {
  const F = A.felder || (A.felder = new Map()), G = raster(A), c = zelle(A, G, x, y); let f = F.get(name);
  if (!f) { f = { d: new Uint16Array(G.n), c: -1, t: -9 }; F.set(name, f); }
  if (f.c !== c && (t - f.t > 0.2 || f.c < 0 || t < f.t)) { rechne(A, x, y, f.d); f.c = c; f.t = t; }
  return f;
}
/** Weglänge in Pixeln (grob), Infinity wenn kein Weg hinführt. */
export function weglaenge(A, f, x, y) { const G = raster(A), v = f.d[naechsteFreie(G, zelle(A, G, x, y))]; return v === WEIT ? Infinity : v * G.cw / 10; }

const ZP = { x: 0, y: 0, da: false };
/** Nächster Punkt auf dem Weg zum Ziel des Feldes: so weit voraus, wie es von hier aus geradeaus geht. Damit laufen Gegner glatte Bögen statt Treppen. */
export function wegpunkt(A, f, x, y, r) {
  const G = raster(A), D = f.d; let c = zelle(A, G, x, y); ZP.da = false;
  if (D[c] === WEIT) c = naechsteFreie(G, c);
  if (D[c] === WEIT) { ZP.x = x; ZP.y = y; return ZP; }
  ZP.x = mitteX(A, G, c); ZP.y = mitteY(A, G, c);
  for (let s = 0; s < 9 && D[c] > 0; s++) {
    let best = -1, bd = D[c]; for (let k = 0; k < 8; k++) { const m = nachbar(G, c, k); if (m >= 0 && D[m] < bd) { bd = D[m]; best = m; } }
    if (best < 0) break; const mx = mitteX(A, G, best), my = mitteY(A, G, best);
    if (s > 0 && !wegFrei(A, x, y, mx, my, r)) break;
    c = best; ZP.x = mx; ZP.y = my; ZP.da = true;
  }
  return ZP;
}

/** Hat ein Kreis hier wirklich Platz, auch neben Fässern und Truhen? */
export const passt = (A, x, y, r) => !gesperrt(A, x, y, r) && !A.obstacles.some((o) => o.breakable && o.alive && (o.x - x) ** 2 + (o.y - y) ** 2 < (o.r + r) ** 2) && !A.truhen.some((o) => !o.opened && (o.x - x) ** 2 + (o.y - y) ** 2 < (o.r + r) ** 2);
/** Für Festgeklemmte: die nächste Stelle auf dem Weg zum Ziel, an der die Figur mit ihrem ganzen Umfang Platz hat. */
export function befreit(A, f, x, y, r) {
  const G = raster(A), D = f.d; let c = zelle(A, G, x, y); if (D[c] === WEIT) c = naechsteFreie(G, c);
  for (let s = 0; s < 24; s++) {
    let best = -1, bd = D[c]; for (let k = 0; k < 8; k++) { const m = nachbar(G, c, k); if (m >= 0 && D[m] < bd) { bd = D[m]; best = m; } }
    if (best < 0) break; c = best; if (passt(A, mitteX(A, G, c), mitteY(A, G, c), r + 1)) break;
  }
  return { x: mitteX(A, G, c), y: mitteY(A, G, c) };
}

/** Auftauchpunkt: zufällige erreichbare Stelle weit weg von allen Spielern, nicht in der Nische hinter einem Fass. */
export function pickSpawnPoint(A, rng, players, minDist = 420) {
  const G = raster(A), L = G.weite || (G.weite = G.freie.filter((c) => passt(A, mitteX(A, G, c), mitteY(A, G, c), 46))); let best = null, bd = -1;
  for (let i = 0; i < 24; i++) {
    const c = L[Math.floor(rng.next() * L.length)], x = mitteX(A, G, c), y = mitteY(A, G, c);
    let d = 1e9; for (const p of players) if (!p.out) d = Math.min(d, Math.hypot(p.x - x, p.y - y));
    if (d >= minDist) return { x, y };
    if (d > bd) { bd = d; best = { x, y }; }
  }
  return best;
}
