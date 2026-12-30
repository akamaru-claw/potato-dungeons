// Gegnerverhalten und Bosse.
//
// Jeder Gegner sucht sich den nächsten sichtbaren Spieler (alle 0,5 s neu).
// Werte skalieren mit Welle, Schwierigkeit und Spielerzahl an einer Stelle.

import { clamp, angleTo, angleDiff } from '../core/math.js';
import { ENEMIES, ELITES, BOSSES } from '../data/enemies.js';
import { HAZARDS } from '../data/biomes.js';
import { collideCircle, hazardAt, schieb, sicht, wegFrei } from './arena.js';
import { feld, wegpunkt, freierPlatz, gesperrt, befreit, passt } from './weg.js';
import { TURM, deckel } from './werte.js';
import {
  ev, damagePlayer, spawnHostile, spawnField, dealDamage, killEnemy, nearestPlayer,
  tickEnemyStatus, explodeEnemy, delay, applyStatus, damageProp,
} from './combat.js';
import { addBuff } from './player.js';

export const ENEMY_TYPES = Object.keys(ENEMIES);
export const BOSS_TYPES = Object.keys(BOSSES);

// Ab Skalierwelle 12 zusätzlich zäher (17.12.2026)
// Kurve (20.12.2026): Messung mit „starkem“ Testspieler (würfelt neu, kauft Legendäres) zeigte einen Buckel –
// Wellen 5–11 am gefährlichsten, ab 13 kaum noch Schaden. Mitte etwas leichter, Ende deutlich zäher und gefährlicher.
const midDip = (w) => 1 - 0.1 * Math.max(0, 1 - Math.abs(w - 8) / 4);
// Im Turm wird seltener eingekauft und aufgestiegen als in den alten 20 Wellen, darum zählt die Verschärfung vom 20.12. nur zu 15 %.
const SPAET = 0.15;
const late = (w, k, p) => 1 + k * Math.pow(Math.max(0, w - 12), p);
export const hpScale = (W, wave) => (1 + wave * 0.26 + Math.pow(wave, 1.7) * 0.014) * midDip(wave) * late(wave, 0.09 * SPAET, 1.35) * W.diff.hpMul * W.mpHp;
// Ohne Schwierigkeit und Gruppengröße: beides rechnet damagePlayer() dazu. Bis 24.12.2026 steckte W.diff.dmgMul an beiden Stellen, „Ernst“ traf dadurch 1,44- statt 1,2-fach, „Albtraum“ 4,84- statt 2,2-fach.
export const dmgScale = (W, wave) => (1 + wave * 0.11 + Math.pow(wave, 1.4) * 0.004) * midDip(wave) * late(wave, 0.08 * SPAET, 1.25);
const speedScale = (wave) => 1 + Math.min(0.3, wave * 0.012);

function baseEnemy(W, x, y) {
  return {
    id: W.uid++, alive: true, x, y, vx: 0, vy: 0, facing: W.rng.angle(), spawnT: 0.8,
    burnT: 0, burnV: 0, poisT: 0, poisV: 0, slowT: 0, slowV: 0, stunT: 0, frozT: 0, markT: 0, rootT: 0, dotAcc: 0,
    hitFlash: 0, contactCd: 0, retargetT: 0, target: null, st: 0, stT: 0, cd: 0, ohit: null,
    burrowed: false, elite: null, boss: false, exploded: false, trailT: 0, healT: 0, lastHitBy: -1,
    wegT: 0, frei: true, sieht: true, wx: 0, wy: 0, klemmT: 0, kx: x, ky: y, sprung: false,
  };
}

export function spawnEnemy(W, type, x, y, opts = {}) {
  const def = ENEMIES[type];
  if (!def) return null;
  const wave = opts.wave != null ? opts.wave : W.scaleWave, o = freierPlatz(W.arena, x, y); // nie in einer Mauer oder Grube
  const e = baseEnemy(W, o.x, o.y);
  Object.assign(e, {
    type, ti: ENEMY_TYPES.indexOf(type), def, ai: def.ai, r: def.size, size: def.size,
    maxHp: def.hp * hpScale(W, wave), dmg: def.dmg * dmgScale(W, wave), speed: def.speed * speedScale(wave),
    armor: (def.armor || 0) * (1 + wave * 0.05), knockRes: def.knockRes || 0, critWeak: def.critWeak || 1,
    xp: def.xp * W.xpJe, knollen: def.knollen * W.geldJe, flying: !!def.flying,
    dodgeChance: def.dodgeChance || 0, cd: W.rng.range(0.3, def.attackCd || 1.5), blastRadius: def.blastRadius || 0,
    trailDmg: (def.trailDmg || 0) * dmgScale(W, wave),
  });
  if (opts.elite && ELITES[opts.elite]) {
    const el = ELITES[opts.elite];
    e.elite = opts.elite; e.ei = Object.keys(ELITES).indexOf(opts.elite) + 1;
    const m = el.mul || {};
    if (m.hp) e.maxHp *= m.hp;
    if (m.dmg) e.dmg *= m.dmg;
    if (m.speed) e.speed *= m.speed;
    if (m.size) { e.size *= m.size; e.r = e.size; }
    if (m.xp) e.xp *= m.xp;
    if (m.knollen) e.knollen *= m.knollen;
    if (el.add) { if (el.add.armor) e.armor += el.add.armor; if (el.add.knockRes) e.knockRes = Math.min(0.98, e.knockRes + el.add.knockRes); }
    e.flags = { ...(el.flags || {}) };
    if (e.flags.trailDmg) e.trailDmg = e.flags.trailDmg * dmgScale(W, wave);
  }
  e.hp = e.maxHp;
  e.baseSpeed = e.speed;
  W.enemies.push(e);
  return e;
}

export function spawnBoss(W, type, x, y) {
  const def = BOSSES[type];
  const e = baseEnemy(W, x, y);
  Object.assign(e, {
    type, ti: 100 + BOSS_TYPES.indexOf(type), def, bdef: def, boss: true, ai: 'boss', r: def.size, size: def.size,
    maxHp: def.hp * W.diff.hpMul * W.bossHp * (TURM.boss[type] || 1), dmg: def.dmg, speed: def.speed, baseSpeed: def.speed,
    armor: def.armor || 0, knockRes: def.knockRes || 0.9, critWeak: 1, xp: TURM.lohn.xp, knollen: 40 * W.geldJe,
    phase: 0, windup: 0, move: null, moveT: 0, nextMove: 0.9, facing: Math.PI / 2, spawnT: 3.1, ohT: 0, rufT: def.ruf ? def.ruf.erst : 1e9, // 3,1 s Auftritt: fällt von oben, richtet sich auf, brüllt
  });
  e.hp = e.maxHp;
  W.enemies.push(e);
  W.bossId = e.id;
  ev(W, 'boss', e.id, type);
  return e;
}

/** Augen auf: Kommt e geradeaus zu t, und sieht er ihn? Höchstens alle 0,15 s neu, sonst wäre es bei 200 Gegnern teuer. */
function schau(W, e, t, dt) {
  e.wegT -= dt; const A = W.arena;
  if (e.wegT > 0 && (e.frei || (e.wx - e.x) ** 2 + (e.wy - e.y) ** 2 > 196)) return;
  e.wegT = 0.12 + W.rng.next() * 0.08; e.sieht = sicht(A, e.x, e.y, t.x, t.y); e.frei = e.flying || wegFrei(A, e.x, e.y, t.x, t.y, e.r);
  if (!e.frei) { const w = wegpunkt(A, feld(A, 'p' + t.id, t.x, t.y, W.t), e.x, e.y, e.r); e.wx = w.x; e.wy = w.y; }
}
/** Zum Ziel gehen: geradeaus, wenn frei ist, sonst dem Flussfeld nach um Mauern, Gruben und Säulen. */
function geh(W, e, t, mul, dt) { if (e.frei) moveToward(W, e, t.x, t.y, mul, dt); else moveToward(W, e, e.wx, e.wy, mul, dt); }

/** Kämpfen, 45 s ohne besiegten Gegner: alle werden schneller, graben sich nicht mehr ein, halten keinen Abstand mehr. Wer weit weg ist oder keinen Blick
 *  auf eine Kartoffel hat, taucht bei einer auf. Danach ist jeder erreichbar, egal wo er vorher steckte. */
export function wuetend(W) {
  W.wut = true; ev(W, 'wut');
  for (const e of W.enemies) if (e.alive) {
    if (e.burrowed) { e.burrowed = false; ev(W, 'burrow', e.id, 0); } e.st = 0; e.stT = 0; e.rootT = 0;
    const t = nearestPlayer(W, e.x, e.y, { visibleOnly: false }); if (!t) continue; if (Math.hypot(t.x - e.x, t.y - e.y) < 380 && sicht(W.arena, e.x, e.y, t.x, t.y)) continue;
    for (let k = 0; k < 8; k++) { const a = W.rng.angle(), d = W.rng.range(190, 260), q = freierPlatz(W.arena, t.x + Math.cos(a) * d, t.y + Math.sin(a) * d); if (k < 7 && !sicht(W.arena, q.x, q.y, t.x, t.y)) continue; versetz(W, e, q.x, q.y); break; }
  }
}
function versetz(W, e, x, y) { ev(W, 'blink', e.id, Math.round(e.x), Math.round(e.y)); e.x = e.kx = x; e.y = e.ky = y; e.sprung = true; e.wegT = 0; ev(W, 'blink', e.id, Math.round(x), Math.round(y)); }

function moveToward(W, e, tx, ty, mul, dt) {
  const a = angleTo(e.x, e.y, tx, ty); e.lauf = true; if (W.wut && !e.boss) mul *= 1.5;
  let sp = e.speed * mul * (1 - (e.slowT > 0 ? e.slowV : 0)) * W.enemyTimeScale;
  e.x += Math.cos(a) * sp * dt; e.y += Math.sin(a) * sp * dt;
  e.facing = turn(e.facing, a, 8 * dt);
}
const turn = (f, a, m) => f + clamp(angleDiff(f, a), -m, m);

export function updateEnemies(W, dt) {
  const es = W.enemies;
  const A = W.arena;
  for (let i = 0; i < es.length; i++) {
    const e = es[i];
    if (!e.alive) continue;
    if (e.spawnT > 0) { e.spawnT -= dt; continue; }
    tickEnemyStatus(W, e, dt);
    if (!e.alive) continue;
    let x0 = e.x, y0 = e.y; e.lauf = false;

    // Rückstoß abbauen
    e.x += e.vx * dt; e.y += e.vy * dt;
    const damp = Math.exp(-7 * dt);
    e.vx *= damp; e.vy *= damp;

    e.retargetT -= dt;
    if (e.retargetT <= 0 || !e.target || e.target.downed || e.target.out || e.target.buffs.invis) {
      e.target = nearestPlayer(W, e.x, e.y);
      e.retargetT = 0.5 + W.rng.next() * 0.3;
    }
    const t = e.target;
    const frozen = e.stunT > 0 || e.frozT > 0;
    if (e.prallT > 0) e.prallT -= dt;
    if (t) schau(W, e, t, dt);
    if (!frozen && e.rootT <= 0) {
      if (e.boss) updateBoss(W, e, t, dt);
      else if (t) think(W, e, t, dt);
      else { e.vx *= 0.9; }
    } else if (e.boss && e.move === 'charge') { e.move = null; e.moveT = 0; }

    // Gefahren treffen auch Gegner
    const hz = A.hazards.length ? hazardAt(A, e.x, e.y, e.r) : null;
    if (hz && HAZARDS[hz.kind].damagesEnemies && !e.flying) {
      e.hzT = (e.hzT || 0) + dt;
      if (e.hzT > 0.5) { e.hzT = 0; dealDamage(W, e, HAZARDS[hz.kind].dmgPerSec * 0.5 * (1 + W.scaleWave * 0.2), { silent: true, noEffects: true }); if (!e.alive) continue; }
    }

    if (e.sprung) { e.sprung = false; x0 = e.x; y0 = e.y; }
    if (!e.burrowed) {
      schieb(A, e, x0, y0, e.r, e.flying);
      // Große trampeln Fässer und Kisten um, statt dahinter stecken zu bleiben
      if (e.r >= 32) for (const o of A.obstacles) if (o.breakable && o.alive && (o.x - e.x) ** 2 + (o.y - e.y) ** 2 < (o.r + e.r + 3) ** 2) damageProp(W, o, 1e6);
      // Festgeklemmt: will laufen, kommt seit zwei Sekunden nicht vom Fleck und hat dafür keinen guten Grund (Gedränge vor dem Ziel wäre einer) → ein Stück den Weg entlang versetzen
      e.klemmT += dt; if (!e.lauf || !t) { e.klemmT = 0; e.kx = e.x; e.ky = e.y; }
      else if (e.klemmT > 2) {
        e.klemmT = 0; if ((e.x - e.kx) ** 2 + (e.y - e.ky) ** 2 < 225 && !e.boss && !e.flying && (!e.frei || !passt(A, e.x, e.y, e.r - 3))) { const q = befreit(A, feld(A, 'p' + t.id, t.x, t.y, W.t), e.x, e.y, e.r); versetz(W, e, q.x, q.y); e.sprung = false; }
        e.kx = e.x; e.ky = e.y;
      }
    }

    // Berührungsschaden
    e.contactCd -= dt;
    if (!e.burrowed && e.contactCd <= 0 && e.ai !== 'exploder') {
      for (const p of W.players) {
        if (p.downed || p.out) continue;
        const rr = e.r + p.r - 4;
        if ((p.x - e.x) ** 2 + (p.y - e.y) ** 2 < rr * rr) {
          const d = damagePlayer(W, p, e.boss && e.move === 'charge' ? e.bdef.moveDefs.charge.dmg : e.dmg, { from: e, poison: e.flags && e.flags.poisonOnHit, burn: e.flags && e.flags.burnOnHit });
          if (d > 0) { e.contactCd = 0.6; ev(W, 'ebite', e.id); }
        }
      }
    }

    // Elite-Effekte
    if (e.flags) {
      if (e.flags.trailCd) { e.trailT -= dt; if (e.trailT <= 0) { e.trailT = e.flags.trailCd; spawnField(W, e.x, e.y, { kind: 'fire', radius: 34, duration: e.flags.trailTime || 2.5, dmgPerSec: e.trailDmg, hostile: true, color: '#ff8a3d' }); } }
      if (e.flags.healsAllies) {
        e.healT -= dt;
        if (e.healT <= 0) {
          e.healT = 1;
          for (const o of es) if (o.alive && o !== e && !o.boss && (o.x - e.x) ** 2 + (o.y - e.y) ** 2 < e.flags.auraRadius ** 2) o.hp = Math.min(o.maxHp, o.hp + e.flags.healsAllies);
          ev(W, 'eheal', e.id);
        }
      }
    }
  }

  // Abstoßung untereinander. Nach x sortiert braucht jeder nur die Nachbarn im Fenster: bei 300 Gegnern rund 2.000 statt 45.000 Paare
  const L = paare, eng = A.waende.length > 0; L.length = 0; let rMax = 0;
  for (let i = 0; i < es.length; i++) { const e = es[i]; e.ax = e.x; e.ay = e.y; if (e.alive && !e.burrowed && !(e.spawnT > 0)) { L.push(e); if (e.r > rMax) rMax = e.r; } }
  L.sort(nachX);
  for (let i = 0; i < L.length; i++) {
    const a = L[i], weit = (a.r + rMax) * 0.85 + 14; // 14: So weit können beide in diesem Takt schon verschoben sein
    for (let j = i + 1; j < L.length; j++) {
      const b = L[j]; if (b.ax - a.ax > weit) break; if (a.flying !== b.flying) continue;
      const dx = b.x - a.x, dy = b.y - a.y, rr = (a.r + b.r) * 0.85;
      if (dx > rr || dx < -rr || dy > rr || dy < -rr) continue;
      const d2 = dx * dx + dy * dy;
      if (d2 < rr * rr && d2 > 0.01) {
        const d = Math.sqrt(d2), push = (rr - d) * 0.5;
        const wa = a.boss ? 0.05 : b.boss ? 0.95 : 0.5;
        const nx = dx / d, ny = dy / d;
        a.x -= nx * push * 2 * wa; a.y -= ny * push * 2 * wa;
        b.x += nx * push * 2 * (1 - wa); b.y += ny * push * 2 * (1 - wa);
      }
    }
  }
  L.length = 0;
  // Im Gedränge schieben sich viele zugleich: niemand darf dabei durch eine Mauer rutschen
  if (eng) for (let i = 0; i < es.length; i++) { const e = es[i]; if (e.alive && !e.burrowed && !e.flying && (Math.abs(e.x - e.ax) > 0.5 || Math.abs(e.y - e.ay) > 0.5)) schieb(A, e, e.ax, e.ay, e.r); }
}
const paare = [], nachX = (a, b) => a.ax - b.ax || a.id - b.id;

function shootAt(W, e, t, count = 1, spread = 0.3) {
  const pr = e.def.projectile;
  if (!pr) return;
  const base = angleTo(e.x, e.y, t.x, t.y);
  for (let k = 0; k < count; k++) {
    const a = base + (count > 1 ? ((k / (count - 1)) - 0.5) * spread : 0);
    spawnHostile(W, e.x + Math.cos(a) * e.r, e.y + Math.sin(a) * e.r, a, { dmg: e.dmg * 0.85, speed: pr.speed, size: pr.size, color: pr.color, life: pr.life, from: e, kind: e.type === 'wespe' ? 1 : 0 });
  }
  ev(W, 'eatk', e.id, +base.toFixed(2));
  ev(W, 'sfx', 'eshoot', 0.85, 0.5, Math.round(e.x), Math.round(e.y), -1);
}

function think(W, e, t, dt) {
  const def = e.def;
  const d = Math.hypot(t.x - e.x, t.y - e.y);
  const toT = angleTo(e.x, e.y, t.x, t.y);
  switch (e.ai) {
    case 'chase': case 'tank': case 'firetrail': case 'aura':
      geh(W, e, t, 1, dt);
      if (e.ai === 'firetrail') {
        e.trailT -= dt;
        if (e.trailT <= 0) { e.trailT = def.trailCd || 0.4; spawnField(W, e.x, e.y, { kind: 'fire', radius: 30, duration: def.trailTime || 3, dmgPerSec: e.trailDmg, hostile: true, color: '#ff8a3d' }); }
      }
      if (e.ai === 'aura') {
        for (const p of W.players) if (!p.downed && (p.x - e.x) ** 2 + (p.y - e.y) ** 2 < (def.auraRadius || 130) ** 2) addBuff(p, 'chill', 0.3, def.auraSlow || 0.4);
      }
      break;
    case 'hop': {
      e.stT -= dt;
      if (e.st === 0) { e.facing = turn(e.facing, toT, 6 * dt); if (e.stT <= 0) { e.st = 1; e.stT = def.hopTime || 0.5; e.hopA = (e.frei ? toT : angleTo(e.x, e.y, e.wx, e.wy)) + W.rng.range(-0.5, 0.5) * (e.frei ? 1 : 0.4); ev(W, 'ehop', e.id); } }
      else {
        const sp = (def.hopDist || 100) / (def.hopTime || 0.5) * (1 - (e.slowT > 0 ? e.slowV : 0)) * W.enemyTimeScale;
        e.x += Math.cos(e.hopA) * sp * dt; e.y += Math.sin(e.hopA) * sp * dt; e.facing = e.hopA;
        if (e.stT <= 0) { e.st = 0; e.stT = W.rng.range(0.25, 0.6); }
      }
      break;
    }
    case 'shooter': case 'summoner': {
      const keep = W.wut ? 60 : def.keepDist || 250;
      if (d > keep + 40 || !e.sieht) geh(W, e, t, 1, dt);
      else if (d < keep - 60) moveToward(W, e, e.x * 2 - t.x, e.y * 2 - t.y, 0.8, dt);
      else e.facing = turn(e.facing, toT, 6 * dt);
      e.cd -= dt * W.enemyTimeScale;
      if (e.cd <= 0 && e.sieht && d < (def.range || 330)) {
        e.cd = def.attackCd || 2;
        if (e.ai === 'shooter') shootAt(W, e, t);
        else {
          const alive = W.enemies.filter((o) => o.alive && o.summoner === e.id).length;
          if (alive < 6 && W.enemies.length < deckel(W)) {
            for (let k = 0; k < (def.summonCount || 2); k++) {
              const a = W.rng.angle();
              const s = spawnEnemy(W, def.summons || 'kaefer', e.x + Math.cos(a) * 40, e.y + Math.sin(a) * 40, {});
              if (s) { s.summoner = e.id; s.knollen *= 0.3; s.xp *= 0.4; }
            }
            ev(W, 'eatk', e.id, +toT.toFixed(2));
            ev(W, 'sfx', 'summon', 1.2, 0.5, Math.round(e.x), Math.round(e.y), -1);
          }
        }
      }
      break;
    }
    case 'orbiter': {
      const od = def.orbitDist || 170;
      e.orbA = (e.orbA == null ? toT + Math.PI : e.orbA) + dt * 1.2;
      const gx = t.x + Math.cos(e.orbA) * od, gy = t.y + Math.sin(e.orbA) * od;
      moveToward(W, e, gx, gy, 1, dt);
      e.facing = toT;
      e.cd -= dt * W.enemyTimeScale;
      if (e.cd <= 0 && d < (def.range || 220) + 60) { e.cd = def.attackCd || 1.5; shootAt(W, e, t); }
      break;
    }
    case 'charger': {
      e.stT -= dt;
      if (e.st === 0) {
        geh(W, e, t, 1, dt);
        e.cd -= dt;
        if (e.cd <= 0 && d < 330 && e.frei) { e.st = 1; e.stT = def.chargeWindup || 0.7; e.chA = toT; ev(W, 'tell', e.id, Math.round(e.x), Math.round(e.y), 0, e.stT, '#ff6b4a', 'line', +toT.toFixed(2)); }
      } else if (e.st === 1) {
        e.facing = e.chA = turn(e.chA, toT, 1.2 * dt);
        if (e.stT <= 0) { e.st = 2; e.stT = def.chargeTime || 0.75; ev(W, 'echarge', e.id); }
      } else {
        const sp = (def.chargeSpeed || 420) * (1 - (e.slowT > 0 ? e.slowV : 0)) * W.enemyTimeScale;
        e.x += Math.cos(e.chA) * sp * dt; e.y += Math.sin(e.chA) * sp * dt;
        if (e.stT <= 0 || collideCircle(W.arena, e, e.r)) { e.st = 0; e.cd = def.chargeCd || 2.6; }
      }
      break;
    }
    case 'exploder': {
      if (e.st === 0) {
        geh(W, e, t, 1, dt);
        if (d < e.r + t.r + 30) { e.st = 1; e.stT = def.fuse || 0.75; ev(W, 'tell', e.id, Math.round(e.x), Math.round(e.y), e.blastRadius, e.stT, '#c0f06a', 'circle', 0); }
      } else {
        e.stT -= dt;
        moveToward(W, e, t.x, t.y, 0.25, dt);
        if (e.stT <= 0) { explodeEnemy(W, e); killEnemy(W, e, { pl: null }); }
      }
      break;
    }
    case 'teleporter': {
      moveToward(W, e, t.x, t.y, 1, dt);
      e.cd -= dt;
      if (e.cd <= 0) {
        e.cd = def.teleportCd || 3.2;
        let q = null; for (let k = 0; k < 5; k++) { const a = W.rng.angle(), r = W.rng.range(90, 170); q = freierPlatz(W.arena, t.x + Math.cos(a) * r, t.y + Math.sin(a) * r); if (sicht(W.arena, q.x, q.y, t.x, t.y)) break; }
        versetz(W, e, q.x, q.y);
      }
      break;
    }
    case 'burrow': {
      e.stT -= dt;
      if (!e.burrowed) {
        geh(W, e, t, 1, dt);
        e.cd -= dt;
        if (e.cd <= 0 && !W.wut) { e.burrowed = true; e.stT = def.burrowTime || 1.3; ev(W, 'burrow', e.id, 1); }
      } else {
        moveToward(W, e, t.x, t.y, 1.7, dt); // unter der Erde stört keine Mauer …
        if (e.stT <= 0) {
          // … aber auftauchen kann er nur, wo Platz ist
          if (gesperrt(W.arena, e.x, e.y, 19)) { const q = freierPlatz(W.arena, e.x, e.y); e.x = q.x; e.y = q.y; } e.sprung = true;
          e.burrowed = false; e.cd = def.burrowCd || 4.2; ev(W, 'burrow', e.id, 0);
          if ((t.x - e.x) ** 2 + (t.y - e.y) ** 2 < (e.r + t.r + 22) ** 2 && sicht(W.arena, e.x, e.y, t.x, t.y)) damagePlayer(W, t, e.dmg, { from: e });
        }
      }
      break;
    }
    case 'puller': { // zeigt erst, wohin er schlägt; wer in den 0,6 s weggeht, wird nicht getroffen
      if (e.st === 1) {
        e.stT -= dt; e.facing = turn(e.facing, angleTo(e.x, e.y, e.zx, e.zy), 5 * dt); if (e.stT > 0) break;
        e.st = 0; e.cd = def.attackCd || 3.4; ev(W, 'vine', e.id, Math.round(e.zx), Math.round(e.zy));
        for (const p of W.players) if (!p.downed && !p.out && p.rolling <= 0 && (p.x - e.zx) ** 2 + (p.y - e.zy) ** 2 < (def.griff + p.r) ** 2 && sicht(W.arena, e.x, e.y, p.x, p.y)) { const a = angleTo(p.x, p.y, e.x, e.y); p.kx += Math.cos(a) * (def.pullForce || 340); p.ky += Math.sin(a) * (def.pullForce || 340); damagePlayer(W, p, e.dmg, { from: e }); }
        break;
      }
      if (d > (W.wut ? 60 : 220) || !e.sieht) geh(W, e, t, 1, dt); else e.facing = turn(e.facing, toT, 5 * dt);
      e.cd -= dt * W.enemyTimeScale;
      if (e.cd <= 0 && e.sieht && d < (def.range || 280)) { e.st = 1; e.stT = def.vor || 0.6; e.zx = t.x; e.zy = t.y; ev(W, 'tell', -1, Math.round(t.x), Math.round(t.y), def.griff + 12, e.stT, '#8fd14f', 'circle', 0); }
      break;
    }
    default: geh(W, e, t, 1, dt);
  }
}

// --- Bosse -------------------------------------------------------------

function updateBoss(W, e, t, dt) {
  const def = e.bdef;
  const frac = e.hp / e.maxHp;
  let phase = 0;
  for (let i = 0; i < def.phases.length; i++) if (frac <= def.phases[i].at) phase = i;
  if (phase !== e.phase) {
    e.phase = phase; e.nextMove = 0.8; e.windup = 0; e.move = null; e.moveT = 0; e.speed = e.baseSpeed;
    ev(W, 'bphase', e.id, phase);
    ev(W, 'shake', 16, -1);
  }
  const ph = def.phases[e.phase];
  if (!t) return;
  e.rufT -= dt;
  if (e.moveT > 0) {
    e.moveT -= dt;
    bossMoveTick(W, e, t, dt);
    if (e.moveT <= 0) { if (e.move === 'rage') e.speed = e.baseSpeed; e.move = null; e.nextMove = W.rng.range(0.5, 1.1); }
    return;
  }
  if (e.windup > 0) {
    e.windup -= dt;
    e.vx *= Math.exp(-6 * dt); e.vy *= Math.exp(-6 * dt);
    if (e.windup <= 0) bossExecute(W, e, e.wMove, t);
    return;
  }
  geh(W, e, t, (ph.speedMul || 1) * 0.85, dt);
  e.nextMove -= dt;
  if (e.nextMove <= 0) {
    const name = bossZug(W, e, def, ph), md = def.moveDefs[name];
    if (!md) { e.nextMove = 1; return; }
    e.wMove = name; e.windup = md.windup || 0.6; e.nextMove = (md.cd || 4) * Math.max(0.75, 1 - 0.07 * (W.nAct - 1));
    let tx = e.x, ty = e.y, r = md.radius || 0, shape = 'circle';
    if (name === 'curse') { tx = t.x; ty = t.y; }
    if (name === 'charge') { shape = 'line'; e.chA = angleTo(e.x, e.y, t.x, t.y); }
    if (name === 'quake' || name === 'flames') r = 360;
    ev(W, 'tell', e.id, Math.round(tx), Math.round(ty), r, e.windup, md.tell || '#ff6b4a', shape, +(e.chA || 0).toFixed(2), name);
    if (name === 'curse') { e.cx = tx; e.cy = ty; }
    // Salve: Die Richtungen stehen fest, sobald die roten Linien zu sehen sind. Wer dann zur Seite geht, wird nicht getroffen
    if (name === 'salve') { e.salve = stehende(W).map((p) => angleTo(e.x, e.y, p.x, p.y)); for (const a of e.salve) ev(W, 'tell', -1, Math.round(e.x), Math.round(e.y), 0, e.windup, md.tell, 'line', +a.toFixed(2)); }
  }
}

const stehende = (W) => W.players.filter((p) => !p.downed && !p.out);
const helfer = (W) => { let n = 0; for (const o of W.enemies) if (o.alive && !o.boss) n++; return n; };
/** Obergrenze, sonst nähme der Kampf kein Ende (23.12.2026: Der König hatte 147 Käfer gerufen). */
const helferMax = (W, def) => (def.ruf?.max ?? 12) + (def.ruf?.maxJe ?? 4) * (W.nAct - 1);
const zahlFuer = (W, md, sonst) => Math.round((md.count || sonst) + (md.je || 0) * (W.nAct - 1));
/** Nächster Schlag: Ist Verstärkung fällig, ruft er sie. Kreise um sich selbst nur, wenn jemand darin steht. Nicht zweimal dasselbe hintereinander. */
function bossZug(W, e, def, ph) {
  if (e.rufT <= 0 && helfer(W) < helferMax(W, def)) { e.rufT = def.ruf.takt; return def.ruf.zug; }
  const geht = ph.moves.filter((m) => { const md = def.moveDefs[m]; return !md?.nah || stehende(W).some((p) => (p.x - e.x) ** 2 + (p.y - e.y) ** 2 < (md.radius * 1.1 + p.r) ** 2); }), neu = geht.filter((m) => m !== e.wMove);
  return W.rng.pick(neu.length ? neu : geht.length ? geht : ph.moves);
}
/** Was gerade durch die Luft fliegt und gleich aufschlägt (W.einschlaege): Der rote Kreis liegt seit dem Abwurf dort. */
export function updateEinschlaege(W, dt) {
  if (!W.einschlaege.length) return;
  for (const q of W.einschlaege) if ((q.t -= dt) <= 0) { ev(W, 'boom', Math.round(q.x), Math.round(q.y), q.r, q.farbe); hitPlayersInRadius(W, q.x, q.y, q.r, q.dmg, { art: 'wurf' }); }
  W.einschlaege = W.einschlaege.filter((q) => q.t > 0);
}
function hitPlayersInRadius(W, x, y, r, dmg, o = {}) {
  for (const p of W.players) {
    if (p.downed || p.out) continue;
    if ((p.x - x) ** 2 + (p.y - y) ** 2 < (r + p.r) ** 2 && sicht(W.arena, x, y, p.x, p.y)) {
      damagePlayer(W, p, dmg, o);
      if (o.slow) addBuff(p, 'slowed', 2, o.slow);
    }
  }
}

function bossExecute(W, e, name, t) {
  const md = e.bdef.moveDefs[name];
  e.move = name; e.moveT = 0.01;
  const ex = Math.round(e.x), ey = Math.round(e.y);
  switch (name) {
    case 'slam': case 'stomp': case 'burst': {
      const r = md.radius || 200;
      ev(W, 'slam', ex, ey, r, md.tell, -1);
      ev(W, 'shake', 12, -1);
      hitPlayersInRadius(W, e.x, e.y, r, md.dmg, { from: e });
      break;
    }
    case 'curse': {
      const r = md.radius || 240;
      ev(W, 'slam', Math.round(e.cx), Math.round(e.cy), r, md.tell, -1);
      hitPlayersInRadius(W, e.cx, e.cy, r, md.dmg, { slow: md.slow || 0.5 });
      break;
    }
    case 'wurf': { // im hohen Bogen über alle Mauern: je Kartoffel ein Wurf genau auf sie, die übrigen daneben
      for (const p of stehende(W)) for (let k = 0; k < (md.count || 2); k++) {
        const a = W.rng.angle(), d = k ? W.rng.range(80, 170) : 0, q = freierPlatz(W.arena, p.x + Math.cos(a) * d, p.y + Math.sin(a) * d), T = md.flug + k * 0.18, x = Math.round(q.x), y = Math.round(q.y);
        W.einschlaege.push({ x: q.x, y: q.y, r: md.radius, t: T, dmg: md.dmg, farbe: md.tell }); ev(W, 'rocket', ex, ey, x, y, +T.toFixed(2), '#ff8a3d'); ev(W, 'tell', -1, x, y, md.radius, T, md.tell, 'circle', 0);
      }
      ev(W, 'sfx', 'bossShoot', 0.8, 0.9, ex, ey, -1);
      break;
    }
    case 'salve': { // ein Fächer auf jede Kartoffel, dorthin, wo die Linien lagen
      const n = md.count || 5;
      for (const b of e.salve || []) for (let k = 0; k < n; k++) { const a = b + ((k / (n - 1)) - 0.5) * 0.5; spawnHostile(W, e.x + Math.cos(a) * e.r * 0.8, e.y + Math.sin(a) * e.r * 0.8, a, { dmg: md.dmg, speed: md.projSpeed, size: 10, color: md.tell, life: 2.6, from: e }); }
      ev(W, 'sfx', 'bossShoot', 1.2, 0.8, ex, ey, -1);
      break;
    }
    case 'sweep': case 'oilspray': case 'boulder': case 'hex': {
      const n = zahlFuer(W, md, 8);
      const base = angleTo(e.x, e.y, t.x, t.y);
      for (let k = 0; k < n; k++) {
        let a;
        if (name === 'sweep') a = (k / n) * Math.PI * 2 + W.t;
        else if (name === 'hex') a = base + ((k / Math.max(1, n - 1)) - 0.5) * 1.6;
        else if (name === 'boulder') a = base + W.rng.range(-0.9, 0.9);
        else a = base + ((k / Math.max(1, n - 1)) - 0.5) * 1.3;
        const o = { dmg: md.dmg, speed: md.projSpeed || 260, size: name === 'boulder' ? 16 : 10, color: md.tell, life: name === 'boulder' ? W.rng.range(0.9, 1.6) : 3, homing: md.homing || 0, burn: md.burn || 0, from: e, kind: name === 'boulder' ? 2 : name === 'hex' ? 3 : name === 'oilspray' ? 4 : 0 };
        if (name === 'boulder') o.area = md.radius || 80;
        spawnHostile(W, e.x + Math.cos(a) * e.r * 0.8, e.y + Math.sin(a) * e.r * 0.8, a, o);
      }
      ev(W, 'eatk', e.id, +base.toFixed(2));
      ev(W, 'sfx', 'bossShoot', 1, 0.8, ex, ey, -1);
      break;
    }
    case 'summon': case 'split': case 'swarm': {
      const mehr = Math.min(zahlFuer(W, md, 3), helferMax(W, e.bdef) - helfer(W)), arten = [].concat(md.enemy || 'kaefer'); for (let k = 0; k < mehr; k++) {
        const a = (k / mehr) * Math.PI * 2;
        const s = spawnEnemy(W, arten[k % arten.length], e.x + Math.cos(a) * (e.r + 30), e.y + Math.sin(a) * (e.r + 30), {});
        if (s) { s.knollen *= 0.3; s.xp *= 0.3; s.spawnT = 0.4; }
      }
      ev(W, 'sfx', 'summon', 0.8, 0.8, ex, ey, -1);
      break;
    }
    case 'spores': {
      for (let k = 0; k < zahlFuer(W, md, 6); k++) {
        const p = W.players[k % W.players.length];
        const q = freierPlatz(W.arena, (p && !p.out ? p.x : e.x) + W.rng.range(-220, 220), (p && !p.out ? p.y : e.y) + W.rng.range(-220, 220)), x = q.x, y = q.y;
        delay(W, k * 0.12, () => {
          spawnField(W, x, y, { kind: 'spore', radius: md.radius || 90, duration: 4, dmgPerSec: md.dmg * 0.4, hostile: true, color: md.tell });
          ev(W, 'boom', Math.round(x), Math.round(y), md.radius || 90, md.tell);
        });
      }
      break;
    }
    case 'flames': case 'quake': {
      const rings = md.rings || 3;
      for (let k = 0; k < rings; k++) {
        delay(W, k * 0.45, () => {
          if (!e.alive) return;
          const n = 18;
          for (let j = 0; j < n; j++) {
            const a = (j / n) * Math.PI * 2 + k * 0.17;
            spawnHostile(W, e.x, e.y, a, { dmg: md.dmg, speed: 230, size: 13, color: md.tell, life: 2.2, burn: md.burn || 0, from: e, kind: name === 'quake' ? 5 : 6 });
          }
          ev(W, 'slam', Math.round(e.x), Math.round(e.y), e.r + 40, md.tell, -1);
        });
      }
      break;
    }
    case 'charge': {
      e.moveT = md.duration || 1.3;
      ev(W, 'echarge', e.id);
      break;
    }
    case 'rage': {
      e.moveT = md.duration || 4;
      e.speed = e.baseSpeed * (md.speedMul || 2);
      ev(W, 'brage', e.id);
      break;
    }
    case 'overheat': {
      e.moveT = md.duration || 5; e.ohT = 0;
      break;
    }
    case 'blink': {
      const a = W.rng.angle(), r = md.dist || 300;
      const q = freierPlatz(W.arena, t.x + Math.cos(a) * r * 0.6, t.y + Math.sin(a) * r * 0.6); versetz(W, e, q.x, q.y);
      break;
    }
  }
}

function bossMoveTick(W, e, t, dt) {
  const md = e.bdef.moveDefs[e.move];
  if (e.move === 'charge') {
    const sp = (md.speed || 460) * W.enemyTimeScale;
    e.x += Math.cos(e.chA) * sp * dt; e.y += Math.sin(e.chA) * sp * dt;
    e.facing = e.chA;
    if (collideCircle(W.arena, e, e.r)) {
      e.moveT = 0; ev(W, 'shake', 10, -1); ev(W, 'slam', Math.round(e.x), Math.round(e.y), e.r + 30, '#ffffff', -1);
      if (md.prall) { e.stunT = e.prallT = md.prall; ev(W, 'prall', e.id, md.prall); } // gegen die Säule gelockt: benommen und verwundbar
    }
  } else if (e.move === 'rage') {
    geh(W, e, t, 1.2, dt);
  } else if (e.move === 'overheat') {
    e.ohT += dt;
    if (e.ohT >= 0.35) {
      e.ohT = 0;
      const r = md.radius || 300;
      ev(W, 'aura', -e.id, r, md.tell);
      hitPlayersInRadius(W, e.x, e.y, r, md.dmg, { undodgeable: true });
    }
    geh(W, e, t, 0.5, dt);
  }
}

export function despawnAll(W) {
  for (const e of W.enemies) if (e.alive) { e.alive = false; ev(W, 'poof', e.id); }
}

