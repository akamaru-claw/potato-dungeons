// Die Welt: ein ganzer Aufstieg im Knollenturm für 1–6 Spieler.
//
// step(W, dt) treibt alles an. Der Browser ruft das im Solo-Spiel direkt auf,
// der Server für jeden Mehrspieler-Raum. Ausgaben an Renderer/Clients gehen
// ausschließlich über W.ev (Ereignisliste) und den Zustand selbst.
//
// Ablauf je Ebene: Ankunft auf dem Aufzug (W.ankunft) → Kampf → geschafft (W.geschafft) → Aufzug kommt, jemand steht drauf,
// alle fahren (W.lift) → Zwischenstopp (phase 'camp': Karten, Belohnung, Händler) → nächste Ebene.
// Phasen: 'wave' = im Raum, 'camp' = Zwischenstopp, 'win', 'lose'.

import { makeRng } from '../core/rng.js';
import { clamp } from '../core/math.js';
import { DIFFICULTIES, HAZARDS } from '../data/biomes.js';
import { ELITES, ENEMIES } from '../data/enemies.js';
import { ARTIFACTS } from '../data/artifacts.js';
import { WEAPONS } from '../data/weapons.js';
import { ITEMS } from '../data/items.js';
import { istBossEbene, EBENEN, MODI, AUFZUG, TIMER, raumVon } from '../data/turm.js';
import { generateArena, collideCircle, hazardAt, updateHazards, wurfZiel, sicht } from './arena.js';
import { raster, freierPlatz, pickSpawnPoint, wegWiederFrei } from './weg.js';
import { deckel, TURM, GRUPPE, gruppe, skala } from './werte.js';
import {
  makePlayer, recomputeStats, playerSpeed, tickBuffs, addBuff, gainKnollen, rollShop, rollLevelCards, rollBelohnung,
  makeArmor, fassungen, addArtifact, gainXp, artifactSlotCount, campCommand, xpForLevel, ROLL_TIME, ROLL_SPEED, ROLL_CD,
} from './player.js';
import {
  ev, updateProjectiles, updateFields, updateAllies, updateTurrets, updateMines, updateBombs, updateTimers,
  updateWeapons, damagePlayer, healPlayer, spawnPickup, nearestEnemy, enemiesInRadius, forEnemiesInRadius,
  areaDamage, applyStatus, spawnField, delay, spawnAlly, spawnBomb, spawnProjectile, dealDamage, killEnemy,
} from './combat.js';
import { updateEnemies, updateEinschlaege, spawnEnemy, spawnBoss, despawnAll, wuetend } from './ai.js';

const ELITE_IDS = Object.keys(ELITES);
export { TURM, GRUPPE };

export function createWorld({ seed, modus = 'kaempfen', difficulty = 0, players, humans = null, timer = true, start = true }) {
  const n = Math.max(1, players.length);
  const W = {
    seed: seed >>> 0, rng: makeRng(seed ^ 0xa5a5a5), uid: 1, t: 0, zeit: 0, tick: 0,
    modus: MODI[modus] ? modus : 'kaempfen', diff: DIFFICULTIES[clamp(difficulty | 0, 0, DIFFICULTIES.length - 1)],
    phase: 'camp', ebene: 0, ebenen: EBENEN, scaleWave: 1, campTime: 0, kills: 0,
    // Kämpfen: welle von wellen, offen = noch nicht aufgetaucht. Überleben: waveTime läuft rückwärts, plan = wann wie viele kommen
    welle: 0, wellen: 0, offen: 0, trupp: 0, wellenPause: 0, waveTime: 0, waveDuration: 0, plan: [], planT: 0, spawnTimer: 0,
    waveActive: false, isBoss: false, geschafft: false, ankunft: 0, lift: { z: 'weg', t: 0, zaehler: null, wart: 0 }, ohneTod: 0, wut: false, anfuehrer: false,
    players: [], enemies: [], projs: [], hprojs: [], pickups: [], fields: [], allies: [], turrets: [], mines: [], bombs: [], timers: [], einschlaege: [], ruestungen: 0,
    ev: [], arena: null, raumFuer: n, bossId: 0, bossDeadT: 0,
    ...gruppe(n, modus === 'ueberleben' ? modus : 'kaempfen', difficulty), nAct: n,
    enemyTimeScale: 1, hostileTimeScale: 1, globalSlowT: 0, globalSlowV: 0,
    mp: n > 1, result: null,
    // Timer im Zwischenstopp nur, wenn der Gastgeber ihn will und mehrere Menschen aufeinander warten (Bots warten nicht). los: der Gastgeber fährt ohne die anderen weiter
    timer: !!timer, timed: !!timer && (humans ?? n) > 1, los: false,
  };
  players.forEach((pd, i) => { const p = makePlayer(W, { ...pd, slot: i }); p.bot = !!pd.bot; p.local = !!pd.local; W.players.push(p); });
  if (n === 1 && W.diff.id === 0) W.players[0].revivesLeft++; // allein auf der leichtesten Stufe: einmal je Aufstieg von selbst wieder auf die Beine
  if (start) starteEbene(W, 1);
  return W;
}

/** Gegnerzahl, Zähigkeit und Beute an die Leute anpassen, die wirklich noch dabei sind (Einstieg, Aussteiger). */
export function rescale(W) {
  const n = Math.max(1, W.players.filter((p) => !p.left).length);
  Object.assign(W, gruppe(n, W.modus, W.diff.id, W.isBoss));
  W.mp = n > 1; W.nAct = n;
}
const mehrereMenschen = (W) => W.players.filter((o) => !o.left && !o.bot).length > 1;
/** Spieler verlässt den Lauf endgültig. */
export function leaveWorld(W, p) {
  p.connected = false; p.out = true; p.left = true; p.ready = false; p.belohnung = null; p.levelChoices = null;
  W.timed = W.timer && mehrereMenschen(W); // allein mit Bots: kein Timer mehr
}

/** Mitspieler steigt beim Zwischenstopp ein: bekommt Geld, Punkte und Aufstiege passend zur Ebene, und der Händler hat für ihn auf. */
export function joinWorld(W, pd) {
  const p = makePlayer(W, { ...pd, slot: W.players.length }), n = W.ebene;
  gainKnollen(p, 26 * n); p.enchPoints += n;
  p.level = Math.max(1, n); p.pendingLevels = Math.min(4, Math.floor(n / 2));
  W.players.push(p);
  rescale(W);
  W.timed = W.timer && mehrereMenschen(W);
  if (W.timed && W.campTime <= 0) W.campTime = TIMER;
  p.laden = true; rollShop(W, p); rollBelohnung(W, p);
  if (p.pendingLevels > 0) rollLevelCards(W, p);
  return p;
}

// --- Eine Ebene ------------------------------------------------------------

/** Standplatz i von n auf dem Aufzug, relativ zu seiner Mitte. */
function standplatz(i, n) {
  if (n <= 1) return [0, 0]; if (n === 2) return [i ? 24 : -24, 0];
  const s = Math.ceil(n / 2), oben = i < s, k = oben ? s : n - s, j = oben ? i : i - s;
  return [(j - (k - 1) / 2) * 38, oben ? -19 : 21];
}
function aufDenAufzug(W, alle) {
  const L = W.arena.aufzug, da = W.players.filter((p) => !p.left);
  da.forEach((p, i) => {
    const [x, y] = standplatz(i, da.length);
    if (!alle && aufAufzug(W, p)) return;
    if (!alle) ev(W, 'blink', p.id, Math.round(p.x), Math.round(p.y));
    p.x = L.x + x; p.y = L.y + y; p.vx = p.vy = p.kx = p.ky = 0; p.rolling = 0;
  });
}
const aufAufzug = (W, p) => { const L = W.arena.aufzug; return Math.abs(p.x - L.x) < L.halb + 6 && Math.abs(p.y - L.y) < L.halb + 6; };
/** Bei Ankunft und Abfahrt steht jeder still. Gilt auch für die Vorhersage im Browser (protocol.js, „fe“). */
export const stehtFest = (W) => W.ankunft > 0 || W.lift.z === 'faehrt';

export function starteEbene(W, n) {
  const R = raumVon(n); W.ebene = n; W.isBoss = !!R.boss; W.scaleWave = skala(n);
  rescale(W); W.raumFuer = W.nAct;
  W.arena = generateArena({ seed: W.seed, ebene: n, players: W.raumFuer }); raster(W.arena);
  aufDenAufzug(W, true);
  for (const p of W.players) {
    p.facing = p.aim = Math.PI / 2; p.moving = false; p.invuln = AUFZUG.ankunft + 0.8; p.rollCd = 0; p.ready = false; p.laden = false; p.belohnung = null;
    p.waveDmgTaken = 0; p.inputQ.length = 0; p.hzT = 0;
    for (const a of p.artifacts) a.cd = Math.min(a.cd, 2);
    p.priv++;
  }
  for (const k of ['enemies', 'projs', 'hprojs', 'pickups', 'fields', 'allies', 'turrets', 'mines', 'bombs', 'timers', 'einschlaege']) W[k].length = 0;
  W.globalSlowT = 0; W.enemyTimeScale = 1; W.hostileTimeScale = 1; W.bossId = 0; W.bossDeadT = 0;
  W.phase = 'wave'; W.waveActive = true; W.geschafft = false; W.ankunft = AUFZUG.ankunft; W.lift = { z: 'ankunft', t: AUFZUG.ankunft, zaehler: null, wart: 0 };
  W.ruestungen = !W.isBoss && W.rng.chance(TURM.ruestung) ? 1 : 0; W.los = false;
  W.ohneTod = 0; W.wut = W.anfuehrer = false; W.welle = 0; W.offen = 0; W.wellenPause = 0; W.plan = []; W.planT = 0;
  W.wellen = W.isBoss || W.modus !== 'kaempfen' ? 1 : R.wellen;
  W.waveDuration = W.waveTime = W.isBoss || W.modus !== 'ueberleben' ? 0 : R.zeit;
  // Lohn je Gegner so, dass eine Ebene immer gleich viel einbringt, egal wie viele Gegner sie hat und wie groß die Gruppe ist
  const sum = R.gegner.reduce((a, [, g]) => a + g, 0), mittel = (k) => R.gegner.reduce((a, [id, g]) => a + ENEMIES[id][k] * g, 0) / sum, n0 = ebenenZahl(W), L = TURM.lohn;
  W.xpJe = W.isBoss ? 0 : L.xp / (n0 * mittel('xp')); W.geldJe = (L.geld[0] + L.geld[1] * n) / (W.isBoss ? 40 : n0 * mittel('knollen'));
  W.xpEbene = W.geldEbene = W.ebeneZeit = 0; ev(W, 'ebene', n, W.isBoss ? 1 : 0);
}

/** So viele Gegner hat eine Ebene insgesamt. */
export function ebenenZahl(W) {
  const w = W.scaleWave;
  return Math.round((7 + w * 3.4 + Math.pow(w, 1.55) * 0.5) * W.diff.countMul * W.mpCount * TURM.zahl[W.modus] * (raumVon(W.ebene).zahl || 1));
}
const lebende = (W) => { let n = 0; for (const e of W.enemies) if (e.alive) n++; return n; };
/** „noch 14“: was steht und was gleich noch auftaucht. */
export const restGegner = (W) => (W.phase === 'wave' && !W.isBoss && !W.geschafft && W.modus === 'kaempfen' ? W.offen + lebende(W) : 0);

/** Nach der Ankunft und nach jeder besiegten Welle: die nächste. */
function naechsteWelle(W) {
  W.welle++; W.ohneTod = 0; W.wut = false; const zahl = ebenenZahl(W);
  if (W.isBoss) { const o = W.arena.bossOrt; spawnBoss(W, raumVon(W.ebene).boss, o.x, o.y); return; }
  if (W.modus === 'kaempfen') {
    // Jede Welle etwas größer als die vorige; der erste Trupp ist fast die halbe Welle, der Rest rückt nach
    let summe = 0; for (let k = 1; k <= W.wellen; k++) summe += 0.75 + k * 0.4;
    W.offen = Math.max(3, Math.round(zahl * (0.75 + W.welle * 0.4) / summe)); W.trupp = Math.max(3, Math.ceil(W.offen * 0.4)); W.spawnTimer = 0.2; W.anfuehrer = W.ebene >= 3 && W.welle === W.wellen;
    ev(W, 'welle', W.welle, W.wellen); return;
  }
  // Überleben: Trupps im Takt, der Abstand schrumpft von 8 auf 5 Sekunden und jeder Trupp ist größer als der vorige
  const T = []; for (let t = 0; t < W.waveDuration - 4; t += 8 - 3 * (t / W.waveDuration)) T.push(t);
  let s = 0; T.forEach((_, k) => { s += 1 + k * 0.16; }); W.plan = T.map((t, k) => ({ t, n: Math.max(2, Math.round(zahl * (1 + k * 0.16) / s)) })); W.planT = 0;
  ev(W, 'welle', 1, 1);
}

/** Einen Trupp auftauchen lassen, aufgeteilt auf ein bis drei Stellen. Ist ein Anführer vorgesehen, kommt er mit diesem Trupp. */
function trupp(W, n) {
  const anfuehrer = W.anfuehrer; W.anfuehrer = false; const R = raumVon(W.ebene), w = W.scaleWave, waehl = () => W.rng.weighted(R.gegner, (g) => g[1])[0], stellen = Math.min(3, Math.ceil(n / 7));
  for (let s = 0; s < stellen; s++) {
    const m = Math.floor(n / stellen) + (s < n % stellen ? 1 : 0), o = pickSpawnPoint(W.arena, W.rng, W.players, 420), art = W.rng.chance(0.6) ? waehl() : null;
    for (let i = 0; i < m; i++) {
      const a = W.rng.angle(), d = W.rng.range(0, 88), q = freierPlatz(W.arena, o.x + Math.cos(a) * d, o.y + Math.sin(a) * d);
      let elite = null; const ec = clamp((w - 3) * 0.016, 0, 0.2) * (1 + W.diff.id * 0.2);
      if (R.gold && W.rng.chance(0.09 * R.gold * 2)) elite = 'golden'; else if (w >= 4 && W.rng.chance(ec)) elite = W.rng.pick(ELITE_IDS);
      if (anfuehrer && s === 0 && i === 0) {
        const e = spawnEnemy(W, W.rng.pick(R.gegner)[0], q.x, q.y, { elite: W.rng.pick(['gross', 'gepanzert', 'rasend']), wave: w + 1 });
        e.maxHp *= 1.7; e.hp = e.maxHp; e.knollen *= 2; e.xp *= 2; e.leader = true; ev(W, 'leader', e.id); continue;
      }
      spawnEnemy(W, art || waehl(), q.x, q.y, { elite, wave: w });
    }
  }
}

function spawnTick(W, dt) {
  if (W.isBoss || W.geschafft) return;
  const da = lebende(W), cap = deckel(W);
  if (W.modus === 'ueberleben') {
    W.planT += dt;
    while (W.plan.length && W.plan[0].t <= W.planT) { const p = W.plan.shift(), n = Math.min(p.n, cap - da); W.anfuehrer = W.ebene >= 3 && W.plan.length === 3; if (n > 0) trupp(W, n); }
    return;
  }
  if (W.wellenPause > 0) { W.wellenPause -= dt; if (W.wellenPause <= 0) naechsteWelle(W); return; }
  if (W.offen > 0) {
    W.spawnTimer -= dt; if (da < W.trupp * 0.6) W.spawnTimer = Math.min(W.spawnTimer, 0.5);
    if (W.spawnTimer > 0 || da >= cap) return;
    const n = Math.min(W.trupp, W.offen, cap - da); W.offen -= n; W.spawnTimer = 5; trupp(W, n); return;
  }
  if (da > 0) return;
  if (W.welle < W.wellen) { W.wellenPause = 1.5; ev(W, 'welleWeg', W.welle, W.wellen); } else ebeneGeschafft(W);
}

/** Kämpfen: Kein Gegner darf eine Ebene ewig offen halten. 45 s ohne besiegten Gegner, dann werden alle wütend und tauchen bei den Kartoffeln auf;
 *  hilft auch das nicht, zerfallen sie. (Eingegraben, festgeklemmt, unerreichbar, oder die Waffe ist zu schwach.) */
function ungeduld(W, dt) {
  if (W.isBoss && !W.geschafft) { // Bosse: nach 2½ Minuten verlieren sie von selbst Kraft, erst wenig, dann mehr. Spätestens nach rund fünf Minuten ist Schluss, auch wenn niemand trifft
    for (const e of W.enemies) if (e.boss && e.alive) { e.wach = (e.wach || 0) + dt; const z = e.wach - 150; if (z > 0) { e.hp -= e.maxHp * z * dt / 12000; if (e.hp <= 0) killEnemy(W, e, {}); } }
    return;
  }
  if (W.modus !== 'kaempfen' || W.geschafft) return;
  W.ebeneZeit += dt; const zaeh = W.ebeneZeit - TURM.zaehNach; if (zaeh > 0) { const k = 0.028 * Math.min(1, zaeh / 60); for (const e of W.enemies) if (e.alive && e.spawnT <= 0) dealDamage(W, e, e.maxHp * k * dt * (100 + e.armor) / 100, { silent: true, noEffects: true, crit: false }); }
  if (!W.enemies.some((e) => e.alive)) { W.ohneTod = 0; return; }
  W.ohneTod += dt;
  if (!W.wut && W.ohneTod > TURM.wutNach) wuetend(W);
  if (W.ohneTod > TURM.muedeNach) for (const e of W.enemies) if (e.alive) dealDamage(W, e, e.maxHp * 0.12 * dt * (100 + e.armor) / 100, { silent: true, noEffects: true, crit: false });
}

/** Alle Gegner liegen oder die Uhr ist um: Ruhe im Raum, Beute fliegt herbei, der Aufzug kommt. Danach kann niemand mehr umfallen. */
function ebeneGeschafft(W) {
  W.geschafft = true; W.waveActive = false; W.waveTime = 0; W.wut = false; W.plan = []; W.offen = 0;
  despawnAll(W); W.enemies.length = 0;
  W.hprojs.length = 0; W.fields = W.fields.filter((f) => !f.hostile); W.timers.length = W.einschlaege.length = 0; W.bombs.length = 0;
  for (const p of W.players) { delete p.buffs.poisoned; delete p.buffs.burning; p.dotAcc = 0; if (p.waveDmgTaken <= 0 && !p.out) ev(W, 'note', p.id, 'Ohne Kratzer!', '#7bd44f'); }
  const da = W.players.filter((p) => !p.downed && !p.out);
  for (const it of W.pickups) if (it.kind === 'knolle' && da.length) { it.magnet = da.reduce((a, b) => ((a.x - it.x) ** 2 + (a.y - it.y) ** 2 < (b.x - it.x) ** 2 + (b.y - it.y) ** 2 ? a : b)); it.t = Math.max(it.t, 0.3); }
  // Durchhalte-Lohn: Beim Überleben zerfällt am Ende, was noch steht. Das meiste vom entgangenen Lohn kommt trotzdem, sonst stünde man mit deutlich schwächeren Waffen vor dem Boss als beim Kämpfen
  if (W.modus === 'ueberleben' && !W.isBoss) { const L = TURM.lohn, xp = Math.max(0, L.xp - W.xpEbene) * L.durchhalten, geld = Math.max(0, L.geld[0] + L.geld[1] * W.ebene - W.geldEbene) * L.durchhalten; for (const p of W.players) if (!p.out) { gainXp(p, xp); gainKnollen(p, Math.round(geld)); } }
  ev(W, 'geschafft', W.ebene);
  if (W.ebene >= W.ebenen) { beuteTeilen(W); W.phase = 'win'; W.result = summary(W, true); ev(W, 'win'); return; }
  W.lift = { z: 'kommt', t: AUFZUG.zeitDa, zaehler: null, wart: 0 };
}

/** Der Aufzug. Steht der Erste drauf, läuft der Zähler; stehen alle drauf, geht es sofort los. Wer woanders ist, wird geholt.
 *  Spätestens nach einer Minute fährt er von selbst: Niemand kann die Gruppe festhalten, auch nicht aus Versehen. */
function liftTick(W, dt) {
  const L = W.lift;
  if (L.z === 'kommt') { L.t -= dt; if (L.t <= 0) { L.z = 'da'; ev(W, 'lift', 1); } return; }
  if (L.z === 'da') {
    L.wart += dt;
    const stehen = W.players.filter((p) => !p.left && !p.out && !p.downed), menschen = stehen.filter((p) => !p.bot && p.connected), wer = menschen.length ? menschen : stehen, drauf = wer.filter((p) => aufAufzug(W, p));
    if (L.zaehler == null && drauf.length) { L.zaehler = AUFZUG.zaehler; if (drauf.length < wer.length) ev(W, 'liftZaehler', drauf[0].id); }
    if (drauf.length === wer.length) L.zaehler = Math.min(L.zaehler ?? 0.45, 0.45); // alle drauf, oder es steht gar niemand mehr
    if (L.zaehler == null && L.wart > AUFZUG.spaetestens - AUFZUG.zaehler) { L.zaehler = AUFZUG.zaehler; ev(W, 'liftZaehler', 0); }
    if (L.zaehler != null) { L.zaehler -= dt; if (L.zaehler <= 0) { L.z = 'faehrt'; L.t = AUFZUG.zeitWeg; L.zaehler = null; aufDenAufzug(W, false); ev(W, 'lift', 2); } }
    return;
  }
  if (L.z === 'faehrt') { L.t -= dt; if (L.t <= 0) zwischenstopp(W); }
}

/** Was noch herumliegt, geht an alle, die stehen (Knollen sind Teamgeld: jeder bekommt den Rest voll). */
function beuteTeilen(W) {
  const alive = W.players.filter((p) => !p.out), sharers = alive.length ? alive : W.players; let pot = 0;
  for (const it of W.pickups) {
    if (it.dead) continue;
    if (it.kind === 'knolle') pot += it.value;
    else if (it.kind === 'gear') ruestungFuerAlle(W, it.value);
  }
  W.pickups.length = 0;
  for (const p of sharers) gainKnollen(p, Math.round(pot));
}

/** Ein Rüstungsfund gehört allen, egal wer ihn aufhebt: Jeder bekommt dasselbe Stück angeboten und entscheidet beim Zwischenstopp für sich. */
function ruestungFuerAlle(W, stufe) {
  const a = makeArmor(W, stufe, 1 + W.ebene * 0.04), da = W.players.filter((p) => !p.left);
  for (const p of da) { p.gearQueue.push({ ...a, uid: W.uid++, slots: a.slots.map((s) => ({ ...s })) }); ev(W, 'note', p.id, da.length > 1 ? 'Rüstung für alle!' : 'Rüstung gefunden!', '#c06ff0'); p.priv++; }
}

/** Zwischen den Ebenen: Gefallene stehen auf, jeder bekommt einen Verzauberungspunkt und eine Belohnung zur Wahl, danach wartet der Händler. */
function zwischenstopp(W) {
  beuteTeilen(W);
  W.lift = { z: 'weg', t: 0, zaehler: null, wart: 0 }; W.phase = 'camp'; W.los = false;
  for (const p of W.players) {
    if (p.left) continue;
    gainKnollen(p, Math.round(30 + W.ebene * 2)); // Prämie: vorne schwer, damit es am Anfang nicht schleppt (15.12.2026)
    if (p.char.trait === 'pakt') { p.permanentHp = (p.permanentHp || 0) - 2; recomputeStats(p); }
    if (p.char.trait === 'goldrausch' && p.knollen > 0) gainKnollen(p, Math.floor(p.knollen * 0.1));
    if (p.downed || p.out) { p.downed = false; p.out = false; p.hp = Math.max(1, Math.round(p.maxHp * 0.5)); } else p.hp = Math.min(p.maxHp, p.hp + p.maxHp * (istBossEbene(W.ebene + 1) ? TURM.erholungBoss : TURM.erholung));
    p.buffs = Object.create(null); p.rerolls = 0; p.ready = false; p.enchPoints++;
    p.laden = true; rollShop(W, p);
    rollBelohnung(W, p, W.isBoss);
    if (p.pendingLevels > 0 && !p.levelChoices) rollLevelCards(W, p);
    p.priv++;
  }
  W.campTime = W.timed ? TIMER : 0;
  ev(W, 'camp', W.ebene);
}

export function summary(W, won) {
  return {
    won, modus: W.modus, ebene: W.ebene, ebenen: W.ebenen, difficulty: W.diff.id, kills: W.kills, time: Math.round(W.zeit),
    players: W.players.map((p) => ({ id: p.id, name: p.name, charId: p.charId, level: p.level, kills: p.kills, dmg: Math.round(p.dmgDealt), knollen: Math.round(p.knollenEarned), revives: p.revivesGiven | 0, weapons: p.weapons.map((w) => w.def.id) })),
  };
}

// --- Eingaben -------------------------------------------------------------

export const rollCdMax = (p) => ROLL_CD * (1 + p.stats.rollCd) * (p.char.trait === 'flink' ? 0.5 : 1);

/**
 * Bewegung eines Spielers für einen Zeitschritt. Wird identisch vom Server
 * und von der Client-Vorhersage benutzt — nur so passt die Vorhersage.
 */
export function movePlayer(A, p, mx, my, wantRoll, dt, speed, rollMax) {
  const len = Math.hypot(mx, my);
  if (len > 1) { mx /= len; my /= len; }
  p.moving = len > 0.08;
  if (p.rollCd > 0) p.rollCd -= dt;
  if (wantRoll && p.rollCd <= 0 && !p.rolling) {
    p.rolling = ROLL_TIME;
    p.rollCd = rollMax;
    const l = Math.hypot(mx, my);
    if (l > 0.1) { p.rollDx = mx / l; p.rollDy = my / l; } else { p.rollDx = Math.cos(p.facing); p.rollDy = Math.sin(p.facing); }
  }
  let dx, dy;
  if (p.rolling > 0) {
    p.rolling -= dt;
    dx = p.rollDx * ROLL_SPEED * dt; dy = p.rollDy * ROLL_SPEED * dt;
    p.facing = Math.atan2(p.rollDy, p.rollDx);
    if (p.rolling < 0) p.rolling = 0;
  } else {
    p.vx = mx * speed; p.vy = my * speed;
    dx = p.vx * dt; dy = p.vy * dt;
    if (p.moving) p.facing = Math.atan2(my, mx);
  }
  if (p.kx || p.ky) {
    dx += p.kx * dt; dy += p.ky * dt;
    const k = Math.exp(-8 * dt); p.kx *= k; p.ky *= k;
    if (Math.abs(p.kx) + Math.abs(p.ky) < 2) p.kx = p.ky = 0;
  }
  // In kleinen Schritten: eine Rolle bei 10 Bildern/s ist 72 Pixel lang und spränge sonst über eine Innenmauer (44 Pixel)
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 12));
  for (let i = 0; i < n; i++) { p.x += dx / n; p.y += dy / n; collideCircle(A, p, p.r); }
}

/** Mehrspieler: Eingaben aus der Warteschlange verarbeiten. */
function consumeInputs(W, p, dt) {
  // Zeitkonto: niemand darf auf Dauer mehr Laufzeit melden, als wirklich vergangen ist (sonst läuft ein
  // manipulierter Browser 3× so schnell). 0,5 s Guthaben gleicht Netzhänger aus, 10 % Zuschlag Uhr- und Taktschwankungen.
  p.inT = Math.min(0.5, (p.inT ?? 0.5) + dt * 1.1);
  if (p.downed || p.out) { p.inputQ.length = 0; return; }
  if (stehtFest(W)) { // Aufzug fährt: Eingaben gelten als gesehen, bewirken aber nichts
    const l = p.inputQ[p.inputQ.length - 1]; p.inputQ.length = 0; p.moving = false; if (!l) return;
    p.ack = l.s | 0; p.seen.roll = l.r | 0; if (Array.isArray(l.a)) for (let i = 0; i < 4; i++) p.seen.art[i] = l.a[i] | 0;
    return;
  }
  const speed = playerSpeed(p), rm = rollCdMax(p);
  if (!p.inputQ.length) {
    // Kein Paket da (Funkloch): nicht bewegen, aber Rollen-Zeit weiterlaufen lassen
    movePlayer(W.arena, p, 0, 0, false, dt, speed, rm);
    return;
  }
  let budget = Math.min(dt * 3, p.inT);
  while (p.inputQ.length && budget > 0) {
    const inp = p.inputQ.shift();
    const idt = clamp(+inp.dt || 0, 0, 0.1);
    budget -= idt; p.inT -= idt;
    const wantRoll = (inp.r | 0) !== p.seen.roll;
    if (wantRoll) p.seen.roll = inp.r | 0;
    const wasRolling = p.rolling;
    movePlayer(W.arena, p, clamp(+inp.x || 0, -1, 1), clamp(+inp.y || 0, -1, 1), wantRoll, idt, speed, rm);
    if (!wasRolling && p.rolling) onRoll(W, p);
    p.ack = inp.s | 0;
    if (Array.isArray(inp.a)) for (let i = 0; i < 4; i++) {
      const c = inp.a[i] | 0;
      if (c !== p.seen.art[i]) { p.seen.art[i] = c; useArtifact(W, p, i); }
    }
  }
  // Nicht verbrauchte Eingaben bleiben für den nächsten Tick liegen (max ~0,5 s)
  if (p.inputQ.length > 20) p.inputQ.splice(0, p.inputQ.length - 20);
}

function onRoll(W, p) {
  if (p.char.trait === 'flink') p.invuln = Math.max(p.invuln, ROLL_TIME + 0.4);
  if (p.char.trait === 'hinterhalt') p.ambush = true;
  ev(W, 'roll', p.id);
}

/** Solo: direkte Eingabe ohne Warteschlange. */
export function soloInput(W, p, inp, dt) {
  if (p.downed || p.out) return;
  if (stehtFest(W)) { p.moving = false; return; }
  const wasRolling = p.rolling;
  movePlayer(W.arena, p, inp.mx, inp.my, inp.roll, dt, playerSpeed(p), rollCdMax(p));
  if (!wasRolling && p.rolling) onRoll(W, p);
  for (let i = 0; i < 4; i++) if (inp.art[i]) useArtifact(W, p, i);
}

// --- Artefakte ------------------------------------------------------------

export function useArtifact(W, p, i) {
  const a = p.artifacts[i];
  if (!a || a.cd > 0 || W.phase !== 'wave' || p.downed || p.out || stehtFest(W)) return false;
  const ctx = artifactCtx(W, p);
  const ok = a.def.use(ctx);
  if (ok) {
    a.cd = a.def.cd * (1 + p.stats.artifactCd);
    a.uses++;
    ev(W, 'art', p.id, i, a.id);
    p.priv++;
  }
  return ok;
}

function artifactCtx(W, p) {
  const R = Math.round;
  return {
    px: p.x, py: p.y, facing: p.aim != null && nearestEnemy(W, p.x, p.y, 600) ? p.aim : p.facing, level: W.scaleWave, maxHp: p.maxHp,
    sfx: (key, o = {}) => ev(W, 'sfx', key, o.pitch || 1, o.gain || 1, R(p.x), R(p.y), p.id),
    ring: (x, y, r0, r1, o = {}) => ev(W, 'ring', R(x), R(y), R(r0), R(r1), o.color || '#ffffff', o.life || 0.5, o.width || 6),
    burst: (x, y, n, o = {}) => ev(W, 'burst', R(x), R(y), n, o.color || '#ffffff', o.speed || 200, o.life || 0.6),
    explosion: (x, y, r, o = {}) => ev(W, 'boom', R(x), R(y), R(r), o.color || '#ff8a3d'),
    lightning: (x1, y1, x2, y2, c) => ev(W, 'zap', R(x1), R(y1), R(x2), R(y2), c || '#9ef0ff'),
    flash: (c, a) => ev(W, 'flash', c, a, p.id),
    shake: (s) => ev(W, 'shake', s, p.id),
    spawnField: (x, y, o) => spawnField(W, x, y, { ...o, pl: p }),
    spawnDelayed: (t, fn) => delay(W, t, fn),
    areaDamage: (x, y, r, amt, o = {}) => areaDamage(W, x, y, r, amt, { ...o, pl: p, fromX: x, fromY: y }),
    platz: (x, y) => wurfZiel(W.arena, p.x, p.y, x, y), // bleibt vor einer Mauer liegen
    nearestEnemy: (d) => nearestEnemy(W, p.x, p.y, d),
    enemiesInRadius: (x, y, r, lim) => enemiesInRadius(W, x, y, r, lim),
    forEnemiesInRadius: (x, y, r, fn) => forEnemiesInRadius(W, x, y, r, fn),
    applyStatus: (e, k, d, v) => applyStatus(e, k, d, v, p),
    buffPlayer: (name, d, v) => addBuff(p, name, d, v),
    healPlayer: (amt) => healPlayer(W, p, amt),
    globalSlow: (d, v) => { W.globalSlowT = Math.max(W.globalSlowT, d); W.globalSlowV = Math.max(W.globalSlowV, v); },
    spawnAlly: (x, y, o) => { const q = freierPlatz(W.arena, x, y); return spawnAlly(W, p, q.x, q.y, o); },
    spawnBomb: (x, y, fuse, fn) => spawnBomb(W, x, y, fuse, fn),
    spawnProjectile: (x, y, a, o) => spawnProjectile(W, p, x, y, a, { ...o, kind: 2 }),
    spawnRocket: (x1, y1, x2, y2, dur, c) => ev(W, 'rocket', R(x1), R(y1), R(x2), R(y2), dur, c),
  };
}

// --- Spieler-Tick -----------------------------------------------------------

function updatePlayer(W, p, dt) {
  if (p.out) return;
  if (p.downed) {
    if (W.players.length === 1) return;
    p.downT -= dt;
    let helpers = 0;
    for (const o of W.players) {
      if (o === p || o.downed || o.out) continue;
      if ((o.x - p.x) ** 2 + (o.y - p.y) ** 2 < 75 * 75) helpers++;
    }
    if (helpers) p.reviveProg += dt / 2.5 * (1 + (helpers - 1) * 0.5);
    else p.reviveProg = Math.max(0, p.reviveProg - dt * 0.15);
    if (p.reviveProg >= 1) {
      p.downed = false; p.hp = Math.round(p.maxHp * 0.4); p.invuln = 2; p.reviveProg = 0;
      for (const o of W.players) if (o !== p && !o.downed && (o.x - p.x) ** 2 + (o.y - p.y) ** 2 < 80 * 80) { o.revivesGiven++; break; }
      ev(W, 'rev', p.id);
      p.priv++;
    } else if (p.downT <= 0) { p.out = true; ev(W, 'out', p.id); p.priv++; }
    return;
  }
  if (p.invuln > 0) p.invuln -= dt;
  if (p.hitFlash > 0) p.hitFlash -= dt;
  tickBuffs(p, dt);
  for (const a of p.artifacts) if (a.cd > 0) a.cd -= dt;

  // Regeneration (negativ tötet nie)
  const regen = p.stats.hpRegen;
  if (regen) {
    p.regenAcc += regen * dt;
    if (p.regenAcc >= 1 || p.regenAcc <= -1) {
      const amt = Math.trunc(p.regenAcc);
      p.regenAcc -= amt;
      p.hp = clamp(p.hp + amt, 1, p.maxHp);
    }
  }
  // Statusschaden
  if (p.buffs.poisoned) { p.dotAcc = (p.dotAcc || 0) + p.buffs.poisoned.v * dt * 0.4; }
  if (p.buffs.burning) { p.dotAcc = (p.dotAcc || 0) + p.buffs.burning.v * dt * 0.4; }
  if (p.dotAcc >= 1) { const a = Math.floor(p.dotAcc); p.dotAcc -= a; p.hp -= a * W.diff.dmgMul; ev(W, 'pdot', p.id, a); if (p.hp <= 0) { p.hp = 1; damagePlayer(W, p, 1, { undodgeable: true }); } }

  // Gefahren am Boden
  const hz = W.arena.hazards.length && !W.geschafft ? hazardAt(W.arena, p.x, p.y, p.r) : null;
  if (hz && p.rolling <= 0) {
    const H = HAZARDS[hz.kind];
    p.hzT = (p.hzT || 0) - dt;
    if (p.hzT <= 0) { p.hzT = 0.5; damagePlayer(W, p, H.dmgPerSec * 0.5, { undodgeable: true, art: hz.kind }); if (H.burn) addBuff(p, 'burning', 2, H.burn); if (H.poison) addBuff(p, 'poisoned', 2.5, H.poison); }
    if (H.slow) addBuff(p, 'slowed', 0.3, H.slow);
  }

  // Kälteaura
  if (p.char.trait === 'kaelteaura') forEnemiesInRadius(W, p.x, p.y, 150, (e) => applyStatus(e, 'slow', 0.3, 0.3));

  if (W.phase === 'wave' && W.waveActive) updateWeapons(W, p, dt);

  for (const c of W.arena.truhen) if (!c.opened && (p.x - c.x) ** 2 + (p.y - c.y) ** 2 < (c.r + p.r + 10) ** 2) truheAuf(W, p, c);
}

/** Truhe öffnen: Artefakt oder Rüstung, sonst mehr Gold und ein Herz. Steht mehr als eine im Raum, liegt in jeder zweiten nur Gold. */
function truheAuf(W, p, c) {
  const i = W.arena.truhen.indexOf(c); let gold = i % 2 ? 14 : 8; c.opened = true; wegWiederFrei(W.arena);
  ev(W, 'chest', p.id, i);
  if (i % 2 === 1) spawnPickup(W, c.x, c.y, 'heal', 1);
  else if (p.artifacts.length < artifactSlotCount(p) && W.rng.chance(0.45)) {
    const owned = new Set(p.artifacts.map((a) => a.id)), pool = Object.keys(ARTIFACTS).filter((k) => !owned.has(k));
    if (pool.length) { const id = W.rng.pick(pool); addArtifact(W, p, ARTIFACTS[id], id); ev(W, 'note', p.id, ARTIFACTS[id].name + '!', ARTIFACTS[id].color); }
  } else if (W.ruestungen > 0) { W.ruestungen--; spawnPickup(W, c.x, c.y, 'gear', W.ebene > 8 ? 2 : W.ebene > 4 ? 1 : 0); } else { gold = 14; spawnPickup(W, c.x, c.y, 'heal', 1); }
  for (let k = 0; k < gold; k++) spawnPickup(W, c.x, c.y, 'knolle', 1 + Math.floor(W.ebene / 3));
}

function updatePickups(W, dt) {
  for (const it of W.pickups) {
    if (it.dead) continue;
    it.t += dt;
    if (it.vx || it.vy) {
      it.x += it.vx * dt; it.y += it.vy * dt;
      const k = Math.exp(-5 * dt); it.vx *= k; it.vy *= k; if (Math.abs(it.vx) + Math.abs(it.vy) < 4) it.vx = it.vy = 0;
      collideCircle(W.arena, it, 9); // bleibt vor Mauern liegen und fällt in keine Grube
    }
    if (it.kind === 'heal') { it.life -= dt; if (it.life <= 0) { it.dead = true; continue; } }
    if (it.t < 0.35) continue;
    // nächster lebender Spieler zieht an
    let best = it.magnet, bd = Infinity;
    if (!best || best.downed || best.out) {
      best = null;
      for (const p of W.players) {
        if (p.downed || p.out) continue;
        const pr = 70 * (1 + p.stats.pickupRange);
        const d = (p.x - it.x) ** 2 + (p.y - it.y) ** 2;
        if (d < pr * pr && d < bd && sicht(W.arena, it.x, it.y, p.x, p.y)) { bd = d; best = p; }
      }
    }
    if (!best) continue;
    it.magnet = best;
    const dx = best.x - it.x, dy = best.y - it.y, d = Math.hypot(dx, dy) || 1;
    const sp = 520 + it.t * 60;
    it.x += (dx / d) * Math.min(d, sp * dt); it.y += (dy / d) * Math.min(d, sp * dt);
    if (d < best.r + 10) collect(W, best, it);
  }
  if (W.pickups.some((i) => i.dead)) W.pickups = W.pickups.filter((i) => !i.dead);
}

function collect(W, p, it) {
  it.dead = true;
  switch (it.kind) {
    // Knollen gehören dem ganzen Team (wie Erfahrung): jeder, der noch dabei ist, bekommt sie.
    // Pro Kopf gleicht lootDiv die größere Gegnerzahl aus, sonst schwimmt man ab 3 Leuten im Geld.
    case 'knolle': for (const o of W.players) if (o === p || !o.out) gainKnollen(o, it.value); break;
    case 'heal': healPlayer(W, p, 10 + p.maxHp * 0.12); break;
    case 'magnet': for (const o of W.pickups) if (o.kind === 'knolle' && !o.dead) { o.magnet = p; o.t = Math.max(o.t, 0.35); o.vx = o.vy = 0; } break;
    case 'gear': ruestungFuerAlle(W, it.value); break;
  }
  ev(W, 'pick', p.id, it.kind, it.value);
}

// --- Haupttick ---------------------------------------------------------------

export function step(W, dt, soloInputs = null) {
  W.t += dt; W.tick++;
  if (W.phase === 'camp') { warten(W, dt); return; }
  if (W.phase !== 'wave') return;
  W.zeit += dt;
  if (W.ankunft > 0) { // der Aufzug kommt an, alle stehen darauf
    W.ankunft -= dt; for (const p of W.players) consumeInputs(W, p, dt);
    if (W.ankunft > 0) return;
    W.ankunft = 0; W.lift = { z: 'weg', t: 0, zaehler: null, wart: 0 }; naechsteWelle(W);
  }

  if (W.globalSlowT > 0) { W.globalSlowT -= dt; W.enemyTimeScale = 1 - W.globalSlowV; W.hostileTimeScale = W.enemyTimeScale; }
  else { W.enemyTimeScale = 1; W.hostileTimeScale = 1; W.globalSlowV = 0; }

  updateHazards(W.arena, W.t);
  for (const p of W.players) {
    if (soloInputs && (p.local || W.players.length === 1)) soloInput(W, p, soloInputs, dt);
    else consumeInputs(W, p, dt);
    updatePlayer(W, p, dt);
  }
  if (W.geschafft) { liftTick(W, dt); if (W.phase !== 'wave') return; }
  spawnTick(W, dt);
  ungeduld(W, dt);
  updateEnemies(W, dt);
  updateProjectiles(W, dt);
  updateFields(W, dt);
  updateAllies(W, dt);
  updateTurrets(W, dt);
  updateMines(W, dt);
  updateBombs(W, dt);
  updateTimers(W, dt);
  updateEinschlaege(W, dt);
  updatePickups(W, dt);

  // Aufräumen (nur hier wird verkleinert — während des Ticks bleiben Arrays stabil)
  W.enemies = W.enemies.filter((e) => e.alive);
  W.projs = W.projs.filter((p) => p.alive);
  W.hprojs = W.hprojs.filter((p) => p.alive);
  W.fields = W.fields.filter((p) => p.alive);
  W.allies = W.allies.filter((p) => p.alive);
  W.turrets = W.turrets.filter((p) => p.alive);
  W.mines = W.mines.filter((p) => p.alive);
  W.bombs = W.bombs.filter((p) => p.alive);

  // Niederlage: alle liegen. Ist die Ebene schon geschafft, zählt das nicht mehr, der Aufzug nimmt auch Liegende mit.
  if (!W.geschafft && !W.bossDeadT && W.players.every((p) => p.downed || p.out)) {
    W.phase = 'lose';
    W.waveActive = false;
    W.result = summary(W, false);
    ev(W, 'lose');
    return;
  }
  if (W.geschafft) return;
  if (W.isBoss) {
    if (W.welle > 0 && !W.enemies.some((e) => e.boss)) { // der Boss ist gefallen: seine Helfer zerfallen sofort, damit danach niemand mehr umfällt
      if (!W.bossDeadT) { W.bossDeadT = W.t; despawnAll(W); W.enemies.length = 0; W.hprojs.length = 0; W.fields = W.fields.filter((f) => !f.hostile); W.timers.length = W.einschlaege.length = 0; }
      if (W.t - W.bossDeadT > 2.2) { W.bossDeadT = 0; ebeneGeschafft(W); }
    }
  } else if (W.modus === 'ueberleben') { W.waveTime -= dt; if (W.waveTime <= 0) ebeneGeschafft(W); }
}

/** Nur für Prüfungen und Fotos: den Kampf sofort beenden (ganz = auch den Aufzug überspringen, bis zum Zwischenstopp). */
export function abkuerzen(W, ganz) {
  if (W.phase !== 'wave') return; W.ankunft = 0; if (!W.geschafft) { W.enemies.length = 0; ebeneGeschafft(W); }
  if (ganz && W.phase === 'wave') zwischenstopp(W);
}

/** Zwischenstopp: weiter, wenn alle bereit sind, der Timer um ist oder der Gastgeber losfährt. Was dann noch offen ist, wird für den Spieler entschieden. */
function warten(W, dt) {
  if (W.timed) W.campTime -= dt;
  const da = W.players.filter((p) => p.connected && !p.left);
  if (!(da.length > 0 && da.every((p) => p.ready && !p.levelChoices && !p.belohnung)) && !(W.timed && W.campTime <= 0) && !W.los) return;
  for (const p of W.players) {
    if (p.left) continue;
    for (let k = 0; k < 30 && p.levelChoices; k++) if (!campCommand(W, p, { t: 'card', i: 0 })) break;
    if (p.belohnung) campCommand(W, p, { t: 'wahl', i: -1 }); // nichts gewählt: der zweite Punkt passt immer
    p.levelChoices = null; p.pendingLevels = 0; p.belohnung = null;
  }
  starteEbene(W, W.ebene + 1);
}

// --- Spielstand (nur im Browser, für „Weiterspielen“ nach Neuladen) ----------------
// Gesichert wird der Anfang einer Ebene oder der Zwischenstopp. Wer mitten im Kampf neu lädt, beginnt diese Ebene neu; ist sie schon
// geschafft, geht es beim Zwischenstopp weiter.

const KEEP = ['id', 'name', 'charId', 'slot', 'bot', 'local', 'hp', 'levelStats', 'cardsTaken', 'level', 'xp', 'xpNext', 'enchPoints', 'pendingLevels', 'levelChoices', 'belohnung', 'laden', 'knollen', 'knollenEarned', 'kills', 'dmgDealt', 'dmgTaken', 'revivesGiven', 'permanentHp', 'killsSinceGrow', 'revivesLeft', 'lastKnolleUsed', 'shop', 'rerolls', 'gearQueue', 'armor'];

export function saveRun(W) {
  return JSON.parse(JSON.stringify({
    v: 2, seed: W.seed, rng: W.rng.seed, uid: W.uid, t: W.t, zeit: W.zeit, modus: W.modus, diff: W.diff.id, ebene: W.ebene, phase: W.phase, geschafft: W.geschafft, kills: W.kills,
    players: W.players.filter((p) => !p.left).map((p) => ({ ...Object.fromEntries(KEEP.map((k) => [k, p[k]])), weapons: p.weapons.map((w) => ({ uid: w.uid, id: w.def.id, slots: w.slots, kills: w.kills, damage: w.damage })), items: p.items.map((i) => ({ id: i.def.id, count: i.count })), artifacts: p.artifacts.map((a) => ({ uid: a.uid, id: a.id })) })),
  }));
}

/** Läufe aus der Zeit vor dem Turm (v 1, zehn Wellen): Welle n wird Ebene n im Modus Überleben, die Ausrüstung bleibt. Wer im Lager stand, steht wieder beim Händler. */
export function umziehen(S) {
  if (!S || S.v !== 1 || !Array.isArray(S.players)) return S;
  const camp = S.phase === 'camp';
  return { ...S, v: 2, modus: 'ueberleben', ebene: clamp(S.wave | 0, 1, EBENEN - 1), zeit: +S.t || 0, geschafft: false, players: S.players.map((p) => ({ ...p, laden: camp, belohnung: null, xp: Math.max(0, Math.min(0.99, p.xp / p.xpNext)) * xpForLevel(p.level) || 0, xpNext: xpForLevel(p.level) })) };
}

export function loadRun(S) {
  S = umziehen(S);
  if (!S || S.v !== 2 || !Array.isArray(S.players) || !S.players.length || !(S.ebene >= 1 && S.ebene <= EBENEN)) return null;
  const W = createWorld({ seed: S.seed, modus: S.modus, difficulty: S.diff, start: false, humans: 1, players: S.players.map((p) => ({ id: p.id, name: p.name, charId: p.charId, bot: p.bot, local: p.local })) });
  W.players.forEach((p, i) => {
    const d = S.players[i];
    p.weapons = d.weapons.filter((w) => WEAPONS[w.id]).map((w) => ({ uid: w.uid, def: WEAPONS[w.id], slots: fassungen(W.rng, WEAPONS[w.id], w.slots), cd: 0.4, anim: 0, orbA: 0, kills: w.kills, damage: w.damage, echoT: 0 }));
    p.items = d.items.filter((x) => ITEMS[x.id]).map((x) => ({ def: ITEMS[x.id], count: x.count }));
    p.artifacts = d.artifacts.filter((a) => ARTIFACTS[a.id]).map((a) => ({ uid: a.uid, id: a.id, def: ARTIFACTS[a.id], cd: 0, uses: 0 }));
    for (const k of KEEP) if (d[k] !== undefined) p[k] = d[k];
    recomputeStats(p); p.priv++;
  });
  W.t = S.t; W.zeit = S.zeit || 0; W.kills = S.kills; W.uid = Math.max(W.uid, S.uid); W.timed = false; W.rng.seed = S.rng;
  starteEbene(W, S.ebene); W.ev.length = 0;
  W.players.forEach((p, i) => { const d = S.players[i]; p.hp = clamp(d.hp, 1, p.maxHp); if (S.phase === 'camp') { p.laden = !!d.laden; p.belohnung = d.belohnung || null; } });
  if (S.phase === 'camp') { W.phase = 'camp'; W.waveActive = false; W.ankunft = 0; W.lift.z = 'weg'; }
  else if (S.geschafft) { W.waveActive = false; W.ankunft = 0; W.geschafft = true; zwischenstopp(W); W.ev.length = 0; }
  W.rng.seed = S.rng;
  return W;
}

export { campCommand };
