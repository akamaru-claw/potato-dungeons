// Einfacher Bot: weicht Gegnern, Geschossen, Warnflächen und Klingen aus, sucht seinen Gegner, sammelt Beute, belebt Mitspieler,
// läuft zum Aufzug, kauft ein. Für Bot-Mitspieler, Dauertests und die Prüfläufe im echten Browser (tools/echterlauf.mjs liest botRat).
//
// Er probiert in jedem Schritt 16 Richtungen und „stehen bleiben“ aus und nimmt die beste. Anders als reines Abstoßen kommt er so auch
// mit Mauern, Gruben und engen Durchgängen zurecht.

import { WEAPONS, upgradeOf } from '../data/weapons.js';
import { HAZARDS } from '../data/biomes.js';
import { enchCost } from '../data/enchants.js';
import { weaponSlotCount, artifactSlotCount, campCommand } from './player.js';
import { weaponRange, nearestVisible } from './combat.js';
import { sicht, wegFrei } from './arena.js';
import { feld, wegpunkt } from './weg.js';

const DIRS = Array.from({ length: 16 }, (_, i) => [Math.cos(i * Math.PI / 8), Math.sin(i * Math.PI / 8)]).concat([[0, 0]]);
const ZIEL = { x: 0, y: 0, k: 0 };

/** Wohin zieht es ihn? Liefert Zielpunkt und wie dringend (0 = nirgends hin). */
function wunsch(W, p) {
  const A = W.arena; ZIEL.k = 0;
  const hin = (name, x, y, k) => { if (sicht(A, p.x, p.y, x, y) && wegFrei(A, p.x, p.y, x, y, p.r)) { ZIEL.x = x; ZIEL.y = y; } else { const w = wegpunkt(A, feld(A, name, x, y, W.t), p.x, p.y, p.r); ZIEL.x = w.x; ZIEL.y = w.y; } ZIEL.k = k; };
  // Gefallene zuerst
  let best = null, bd = 1e9; for (const o of W.players) if (o !== p && o.downed && !o.out) { const d = Math.hypot(o.x - p.x, o.y - p.y); if (d < bd) { bd = d; best = o; } }
  if (best) { if (bd > 40) hin('p' + best.id, best.x, best.y, 2.2); return ZIEL; }
  if (W.geschafft) { const t = A.truhen.findIndex((c) => !c.opened); if (t >= 0 && W.lift.zaehler == null && W.lift.wart < 14) hin('t' + t, A.truhen[t].x, A.truhen[t].y, 1.5); else hin('lift', A.aufzug.x + ((p.slot % 3) - 1) * 30, A.aufzug.y + (p.slot > 2 ? 18 : -14), 1.5); return ZIEL; }
  // Beute in Sichtweite
  for (const it of W.pickups) { const d = Math.hypot(it.x - p.x, it.y - p.y) * (it.kind === 'heal' ? (p.hp < p.maxHp * 0.6 ? 0.3 : 9) : it.kind === 'gear' ? 0.4 : 1); if (d < bd && d < 380 && sicht(A, p.x, p.y, it.x, it.y)) { bd = d; best = it; } }
  if (best) { ZIEL.x = best.x; ZIEL.y = best.y; ZIEL.k = 0.7; }
  // Kein Gegner in Reichweite: hingehen. Sonst bliebe beim Kämpfen der letzte Schütze ewig stehen.
  let nah = 0; for (const w of p.weapons) nah = Math.max(nah, weaponRange(p, w)); if (!nah || nearestVisible(W, p.x, p.y, nah * 0.9)) return ZIEL;
  let e = null; bd = 1e9; for (const o of W.enemies) if (o.alive && !o.burrowed && o.spawnT <= 0) { const d = Math.hypot(o.x - p.x, o.y - p.y); if (d < bd) { bd = d; e = o; } }
  if (e && (W.modus === 'kaempfen' || W.isBoss) && (!best || W.enemies.length < 8)) hin('p' + p.id + 'e', e.x, e.y, W.enemies.length < 8 ? 1.1 : 0.5);
  return ZIEL;
}

const neu = () => ({ mx: 0, my: 0, roll: false, art: [false, false, false, false] });
export function botInput(W, p, out = neu()) {
  out.roll = false; out.art[0] = out.art[1] = out.art[2] = out.art[3] = false;
  const A = W.arena, z = wunsch(W, p), zd = Math.hypot(z.x - p.x, z.y - p.y) || 1, zx = (z.x - p.x) / zd, zy = (z.y - p.y) / zd, wa = W.t * 0.35 + p.slot * 2.1;
  // Mut: Wer seit Sekunden nichts trifft, geht näher ran. Sonst tänzelte ein Nahkämpfer ewig um den König herum, ohne je zuzuschlagen
  if (p.dmgDealt !== p.bDmg || !W.enemies.length) { p.bDmg = p.dmgDealt; p.bZeit = W.t; } const angst = Math.max(0.25, 1 - Math.max(0, W.t - (p.bZeit ?? W.t) - 3) * 0.12);
  const nah = []; for (const e of W.enemies) { if (!e.alive || e.spawnT > 0.4) continue; const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < 330 + e.r) nah.push(e); }
  let bx = 0, by = 0, bw = -1e9;
  for (const [dx, dy] of DIRS) {
    let w = 0; const x = p.x + dx * 62, y = p.y + dy * 62;
    if (dx || dy) { if (!wegFrei(A, p.x, p.y, p.x + dx * 44, p.y + dy * 44, p.r)) w -= 7; const rx = A.halfW - 60 - Math.abs(x), ry = A.halfH - 60 - Math.abs(y); if (rx < 0) w += rx * 0.06; if (ry < 0) w += ry * 0.06; }
    for (const e of nah) {
      const m = (e.boss ? 2.4 : e.ai === 'exploder' ? 1.7 : 1) * angst, ex = e.x + Math.cos(e.facing) * 16, ey = e.y + Math.sin(e.facing) * 16, d = Math.max(6, Math.hypot(ex - x, ey - y) - e.r - p.r);
      w -= m * (d < 60 ? (60 - d) * 0.11 : 0) + m * 26 / (d + 26); if (d < 34 && !e.burrowed) w -= 2.5 * m;
      if (e.boss && e.windup > 0) { const md = e.bdef.moveDefs[e.wMove], R = (md && md.radius) || 0; if (R && d < R + 24) w -= 6 * (1 - d / (R + 60)) + 2; if (e.wMove === 'charge') { const l = Math.abs((x - e.x) * Math.sin(e.chA) - (y - e.y) * Math.cos(e.chA)); if (l < e.r + 50) w -= 5 * (1 - l / (e.r + 90)); } }
      if (e.boss && e.move === 'charge') { const l = Math.abs((x - e.x) * Math.sin(e.chA) - (y - e.y) * Math.cos(e.chA)); if (l < e.r + 40) w -= 6; }
      if (e.ai === 'charger' && e.st > 0) { const l = Math.abs((x - e.x) * Math.sin(e.chA) - (y - e.y) * Math.cos(e.chA)); if (l < 60) w -= 3; }
    }
    for (const h of W.hprojs) { const hx = h.x - x, hy = h.y - y; if (hx * hx + hy * hy > 170 * 170) continue; const v = Math.hypot(h.vx, h.vy) || 1, q = Math.max(0, -(hx * h.vx + hy * h.vy) / v), nx = hx + h.vx / v * q, ny = hy + h.vy / v * q, d = Math.hypot(nx, ny) - h.r - p.r - (h.area || 0) * 0.5; if (d < 16) w -= (16 - d) * 0.14 * (1 - q / 260); }
    for (const f of W.fields) if (f.hostile && (f.x - x) ** 2 + (f.y - y) ** 2 < (f.r + 14) ** 2) w -= 3;
    for (const f of W.einschlaege) if ((f.x - x) ** 2 + (f.y - y) ** 2 < (f.r + p.r + 6) ** 2) w -= 5;
    if (!W.geschafft) for (const h of A.hazards) { const l = h.moving ? 62 : 14, d = Math.hypot(h.x - x, h.y - y); if ((h.aktiv || h.warn > 0) && d < h.r + l) w -= 4 * Math.min(1.5, HAZARDS[h.kind].dmgPerSec / 14); }
    for (const o of W.players) if (o !== p && !o.downed && !o.out) { const d = Math.hypot(o.x - x, o.y - y); if (d < 100) w -= (100 - d) / 100 * 0.9; }
    if (z.k > 0) w += (dx * zx + dy * zy) * z.k * Math.min(1, zd / 24);
    w += (dx * Math.cos(wa) + dy * Math.sin(wa)) * 0.14 - (x * x / (A.halfW * A.halfW) + y * y / (A.halfH * A.halfH)) * 0.35 + (dx * out.mx + dy * out.my) * 0.35;
    if (!dx && !dy) w -= nah.length ? 0.5 : 0; if (w > bw) { bw = w; bx = dx; by = dy; }
  }
  // Richtung weich nachführen statt jeden Takt umzuspringen (sonst zittern Blickrichtung und Figur)
  out.mx += (bx - out.mx) * 0.3; out.my += (by - out.my) * 0.3;
  let eng = 0; for (const e of nah) if (!e.burrowed && Math.hypot(e.x - p.x, e.y - p.y) < e.r + p.r + 36) eng += e.boss ? 2 : 1;
  if ((eng >= 2 || bw < -9) && p.rollCd <= 0 && !W.geschafft) out.roll = true;
  if (W.enemies.length > 4 || (W.isBoss && W.enemies.length)) for (let i = 0; i < p.artifacts.length; i++) if (p.artifacts[i].cd <= 0 && W.rng.next() < 0.02) out.art[i] = true;
  return out;
}

/** Wie gern hätte ein Bot dieses Angebot? Höhere Stufe zuerst, Waffen etwas lieber, solange Platz ist. */
const wert = (p, o) => (o.kind === 'armor' ? (o.armor.armor + o.armor.hp) / 9 - (p.armor ? (p.armor.armor + p.armor.hp) / 9 : 0) : o.kind === 'weapon' ? 2.2 + WEAPONS[o.id].tier * 1.6 + (p.weapons.some((w) => w.def.id === o.id) ? 1.5 : 0) : o.kind === 'artifact' ? 1.8 : 1.2);

/** Liefert eine Liste Lager-Befehle, die ein vernünftiger Spieler geben würde. */
export function botCampCommands(W, p) {
  const cmds = [];
  if (p.levelChoices) cmds.push({ t: 'card', i: 0 });
  if (p.gearQueue.length) cmds.push({ t: 'gear', take: !p.armor || p.gearQueue[0].armor + p.gearQueue[0].hp > p.armor.armor + p.armor.hp });
  if (p.belohnung) { let b = -1, bw = 0.8; p.belohnung.wahl.forEach((o, i) => { const w = wert(p, o); if (w > bw) { bw = w; b = i; } }); cmds.push({ t: 'wahl', i: b }, { t: 'wahl', i: -1 }); }
  // Verzaubern, bis die Punkte weg sind: erst die leeren Fassungen, dann steigern
  let pkt = p.enchPoints; const teile = [...p.weapons.map((w) => ['w', w]), ...(p.armor ? [['a', p.armor]] : [])];
  for (const leer of [true, false]) for (const [target, w] of teile) w.slots.forEach((s, slot) => { const c = enchCost(s.level); if (leer === !s.chosen && !s.fixed && s.level < 3 && pkt >= c) { pkt -= c; cmds.push({ t: 'ench', target, uid: w.uid, slot, pick: 0 }); } });
  // Kaufen: das teuerste, das wir uns leisten können und für das Platz ist (23.12.2026: Waffen ohne freien Platz
  // standen vorn in der Liste und blockierten jeden weiteren Einkauf)
  const fits = (o) => (o.kind === 'weapon' ? p.weapons.length < weaponSlotCount(p) || !!(upgradeOf(WEAPONS[o.id]) && p.weapons.some((w) => w.def.id === o.id))
    : o.kind === 'artifact' ? p.artifacts.length < artifactSlotCount(p) : true);
  if (p.laden) {
    const offers = p.shop.map((o, i) => ({ o, i })).filter(({ o }) => !o.sold && o.price <= p.knollen && fits(o));
    offers.sort((a, b) => b.o.price - a.o.price);
    for (const { i } of offers.slice(0, 3)) cmds.push({ t: 'buy', i });
  }
  // Gleiche Waffen verschmelzen
  for (let a = 0; a < p.weapons.length; a++) for (let b = a + 1; b < p.weapons.length; b++) {
    if (p.weapons[a].def.id === p.weapons[b].def.id && p.weapons[a].def.tier < 3) { cmds.push({ t: 'merge', a: p.weapons[a].uid, b: p.weapons[b].uid }); a = b = 99; }
  }
  cmds.push({ t: 'ready', v: true });
  return cmds;
}

/** Ein Schritt eines Bots beim Zwischenstopp, für Browser und Server gleich. „Bereit“ allein reicht nicht: mit offenen Karten
 *  (mehrere Aufstiege auf einmal) oder offener Belohnung bliebe sonst die ganze Gruppe stecken. */
export function botCamp(W, p) { if (p.ready && !p.levelChoices && !p.gearQueue.length && !p.belohnung) return; for (const c of botCampCommands(W, p)) campCommand(W, p, c); }
