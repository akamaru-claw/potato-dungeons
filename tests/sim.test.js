// Spielregeln: ganze Aufstiege, Ablauf je Ebene, Aufzug, Zwischenstopp, Spielstände, Schaden. Räume und Wege: raum.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createWorld, step, campCommand, saveRun, loadRun, joinWorld, leaveWorld, starteEbene, restGegner, TURM, GRUPPE } from '../shared/sim/world.js';
import { botInput, botCampCommands, botCamp } from '../shared/sim/bot.js';
import { makePlayer, playerSpeed, rollBelohnung, recomputeStats, makeWeaponInstance, makeArmor, privateView } from '../shared/sim/player.js';
import { WEAPONS, upgradeOf } from '../shared/data/weapons.js';
import { ENCHANTS, WEAPON_ENCHANTS, enchFuer, punkteIn } from '../shared/data/enchants.js';
import { BOSSES } from '../shared/data/enemies.js';
import { HELDEN } from '../shared/etappe.js';
import { DIFFICULTIES } from '../shared/data/biomes.js';
import { RAEUME, AUFZUG, TIMER, istBossEbene } from '../shared/data/turm.js';
import { spawnEnemy } from '../shared/sim/ai.js';
import { damagePlayer, dealDamage, spawnHostile, updateProjectiles } from '../shared/sim/combat.js';

const DT = 1 / 30, MODI = ['kaempfen', 'ueberleben'];
const leute = (n, bot = true) => Array.from({ length: n }, (_, i) => ({ id: i + 1, name: 'T' + i, charId: HELDEN[i % 3], bot }));
const schieben = (W, p, x = 0, y = 0) => { p.nr = (p.nr || 0) + 1; p.inputQ.push({ s: p.nr, x, y, dt: DT, r: p.seen.roll, a: [...p.seen.art] }); };
/** Bots spielen und entscheiden für alle, bis der Aufstieg endet oder bis(W) zutrifft. */
export function lauf({ n = 1, seed = 1, modus = 'kaempfen', hp = 0, bis = null, W = null, maxSek = 3600 }) {
  W = W || createWorld({ seed, modus, players: leute(n), humans: 1 }); if (hp) for (const p of W.players) { p.permanentHp = hp; recomputeStats(p); p.hp = p.maxHp; }
  const t0 = W.t, zeiten = {}; let e = W.ebene, z = W.zeit;
  for (let k = 0; W.t - t0 < maxSek && W.phase !== 'win' && W.phase !== 'lose'; k++) {
    for (const p of W.players) {
      if (p.left) continue;
      if (W.phase === 'camp') { if (k % 5 === 0) for (const c of botCampCommands(W, p)) campCommand(W, p, c); continue; }
      const b = p.bi || (p.bi = { mx: 0, my: 0, roll: false, art: [false, false, false, false] }); if (k % 3 === 0) botInput(W, p, b); else { b.roll = false; b.art.fill(false); }
      p.inputQ.push({ s: k, x: b.mx, y: b.my, dt: DT, r: p.seen.roll + (b.roll ? 1 : 0), a: p.seen.art.map((c, j) => c + (b.art[j] ? 1 : 0)) });
    }
    step(W, DT); W.ev.length = 0;
    if (W.ebene !== e || W.phase === 'win') { zeiten[e] = W.zeit - z; e = W.ebene; z = W.zeit; }
    if (k % 90 === 0) for (const o of [...W.players, ...W.enemies, ...W.pickups]) assert.ok(Number.isFinite(o.x) && Number.isFinite(o.y), 'keine NaN');
    if (bis && bis(W)) break;
  }
  return { W, zeiten };
}
/** Ebene n sofort als geschafft abhaken. */
const abhaken = (W) => { W.ankunft = Math.min(W.ankunft, 0.001); step(W, DT); W.enemies.length = 0; W.offen = 0; W.plan = []; if (W.modus === 'kaempfen') W.welle = W.wellen; W.waveTime = 0.001; for (let i = 0; i < 120 && !W.geschafft && W.phase === 'wave'; i++) { W.enemies.length = 0; for (const p of W.players) schieben(W, p); step(W, DT); } };
const bisCamp = (W) => { for (let i = 0; i < 30 * 80 && W.phase === 'wave'; i++) { for (const p of W.players) { p.x = W.arena.aufzug.x; p.y = W.arena.aufzug.y; schieben(W, p); } step(W, DT); } assert.equal(W.phase, 'camp'); };

const STUFEN = {}; // Aufstiege je Ebene aus diesen Läufen, ausgewertet weiter unten
for (const modus of MODI) for (let n = 1; n <= 6; n++) test(`Ganzer Aufstieg, ${modus}, ${n} Kartoffeln: jede der zwölf Ebenen endet`, () => {
  const { W, zeiten } = lauf({ n, seed: 100 + n, modus, hp: 2500 });
  STUFEN[modus + n] = (W.players[0].level - 1) / 12;
  assert.equal(W.phase, 'win', `steckt auf Ebene ${W.ebene} fest (${W.phase}, Welle ${W.welle}/${W.wellen}, ${W.enemies.length} Gegner)`); assert.equal(W.result.ebene, 12); assert.equal(W.result.modus, modus); assert.equal(W.result.players.length, n);
  for (let e = 1; e <= 12; e++) { assert.ok(zeiten[e] > 5, `Ebene ${e} fehlt`); assert.ok(zeiten[e] < (istBossEbene(e) ? 340 : 260), `Ebene ${e} dauert ${zeiten[e].toFixed(0)} s`); if (modus === 'ueberleben' && !istBossEbene(e)) assert.ok(zeiten[e] >= RAEUME[e - 1].zeit, `Ebene ${e}: Uhr läuft ganz ab`); }
});

test('Kämpfen: zwei bis vier Wellen, die nächste erst, wenn die vorige liegt; „noch N“ zählt genau herunter', () => {
  for (let e = 1; e <= 12; e++) {
    const W = createWorld({ seed: 3, modus: 'kaempfen', players: leute(1, false) }), p = W.players[0]; starteEbene(W, e); if (istBossEbene(e)) { assert.equal(W.wellen, 1); continue; } assert.ok(W.wellen >= 2 && W.wellen <= 4);
    let welle = 0, rest = 0, wechsel = 0; for (let i = 0; i < 30 * 500 && !W.geschafft; i++) {
      p.hp = p.maxHp; p.invuln = 1; schieben(W, p); step(W, DT); W.ev.length = 0; const r = restGegner(W); if (W.welle !== welle) { if (welle) assert.equal(rest, 0, 'nächste Welle erst, wenn die vorige liegt'); welle = W.welle; wechsel++; } else if (!W.enemies.some((x) => x.summoner)) assert.ok(r <= rest, `Rest steigt nicht (${rest} → ${r})`); rest = r;
      if (i % 12 === 0) { const x = W.enemies.find((q) => q.alive && q.spawnT <= 0); if (x) { x.alive = false; } }
    }
    assert.ok(W.geschafft, 'Ebene endet'); assert.equal(wechsel, W.wellen);
  }
});

test('Überleben: Uhr von 50 bis 90 s, Trupps werden größer und dichter, egal wie viele noch stehen; danach zerfallen alle', () => {
  assert.equal(RAEUME[0].zeit, 50); assert.equal(RAEUME[10].zeit, 90);
  const W = createWorld({ seed: 3, modus: 'ueberleben', players: leute(1, false) }), p = W.players[0]; W.ankunft = 0.001; step(W, DT); const P = W.plan.slice(); assert.ok(P.length >= 5); assert.ok(P.at(-1).n > P[0].n); assert.ok(P.at(-1).t - P.at(-2).t < P[1].t - P[0].t); p.weapons.length = 0; let max = 0;
  for (let i = 0; i < 30 * 60 && !W.geschafft; i++) { p.hp = p.maxHp; p.invuln = 1; schieben(W, p); step(W, DT); max = Math.max(max, W.enemies.length); } assert.ok(W.geschafft); assert.ok(max > 12, 'es kommen weiter welche: ' + max); assert.equal(W.enemies.length, 0); assert.ok(W.zeit > 49 && W.zeit < 53);
});

test('Kämpfen bleibt nie hängen: eingegraben, eingemauert, unverwundbar, viel zu schwache Waffe', () => {
  for (const art of ['eingegraben', 'eingemauert', 'gepanzert', 'waffenlos']) {
    const W = createWorld({ seed: 8, modus: 'kaempfen', players: leute(1, false) }), p = W.players[0]; starteEbene(W, 9); W.ankunft = 0.001; step(W, DT); W.enemies.length = 0; W.offen = 0; W.welle = W.wellen; p.permanentHp = 1e6;
    for (let i = 0; i < 6; i++) { const e = spawnEnemy(W, art === 'eingegraben' ? 'maulwurf' : 'schuetze', -300 + i * 90, 300, { wave: 9 }); e.spawnT = 0; if (art === 'gepanzert') e.armor = 1e7; } if (art === 'waffenlos') p.weapons.length = 0; let wut = 0, t = 0;
    for (; t < 200 && !W.geschafft; t += DT) { p.hp = p.maxHp = 1e6; schieben(W, p); for (const e of W.enemies) { if (art === 'eingegraben' && !W.wut) { e.burrowed = true; e.stT = 9; } if (art === 'eingemauert' && !W.wut) { e.x = W.arena.waende[0].x; e.y = W.arena.waende[0].y; e.sprung = true; } } step(W, DT); if (W.ev.some((e) => e[0] === 'wut')) wut = t; W.ev.length = 0; }
    assert.ok(W.geschafft, art + ': Ebene endet trotzdem'); assert.ok(wut > 40 && wut < 60, `${art}: Wut nach ${wut.toFixed(0)} s`); assert.ok(t < TURM.muedeNach + 30, `${art}: nach ${t.toFixed(0)} s`);
  }
});

test('Kämpfen zieht sich nie endlos: Wer nur alle 30 Sekunden einen Gegner schafft, ist trotzdem nach rund sechs Minuten durch', () => {
  for (const [ebene, n] of [[2, 1], [10, 1], [10, 6]]) {
    const W = createWorld({ seed: 40 + ebene + n, difficulty: 2, players: leute(n, false) }); if (ebene > 1) starteEbene(W, ebene); for (const p of W.players) p.weapons.length = 0; let t = 0, k = 0;
    for (; t < 600 && !W.geschafft; t += DT) { for (const p of W.players) { p.hp = p.maxHp = 1e6; schieben(W, p); } if (t > k * 30) { k++; const e = W.enemies.find((x) => x.alive); if (e) { dealDamage(W, e, 1e9, { silent: true, noEffects: true, crit: false }); } } step(W, DT); W.ev.length = 0; }
    assert.ok(W.geschafft && t < 400, `Ebene ${ebene}, ${n} Kartoffeln: ${t.toFixed(0)} s`);
  }
});

test('Bosse auf Ebene 4, 8 und 12: Auftritt, eigener Schlag, Sieg; der Blechkoloss wird an einer Säule benommen', () => {
  for (const [e, art] of [[4, 'alterschimmel'], [8, 'blechkoloss'], [12, 'kartoffelkoenig']]) for (const modus of MODI) {
    const W = createWorld({ seed: 5, modus, players: leute(1, false) }), p = W.players[0]; starteEbene(W, e); assert.ok(W.isBoss); W.ankunft = 0.001; step(W, DT); const b = W.enemies.find((x) => x.boss); assert.equal(b.type, art); assert.ok(b.spawnT > 3); const zuege = new Set(); let prall = 0;
    for (let i = 0; i < 30 * 70; i++) { p.hp = p.maxHp = 1e6; p.weapons.length = 0; schieben(W, p, Math.cos(i / 60), Math.sin(i / 60)); if (i === 900) b.hp = b.maxHp * 0.5; if (i === 1500) b.hp = b.maxHp * 0.2; step(W, DT); for (const v of W.ev) { if (v[0] === 'tell' && v[9]) zuege.add(v[9]); if (v[0] === 'prall') prall++; } W.ev.length = 0; }
    assert.ok(zuege.size >= 3, `${art} nutzt nur ${[...zuege]}`); if (art === 'blechkoloss') assert.ok(prall > 0, 'prallt irgendwo gegen'); b.alive = false; W.enemies = W.enemies.filter((x) => x !== b); spawnEnemy(W, 'kaefer', 0, 0, {}); schieben(W, p); step(W, DT); assert.equal(W.enemies.length, 0, 'Helfer zerfallen mit dem Boss'); p.hp = 1; for (let i = 0; i < 90 && W.phase === 'wave' && !W.geschafft; i++) { schieben(W, p); step(W, DT); } assert.equal(e === 12 ? W.phase : W.geschafft, e === 12 ? 'win' : true);
  }
});

test('Ein Bosskampf endet immer: ohne jeden Treffer nach gut fünf Minuten, und Nahkampf-Bots trauen sich ran', () => {
  for (const e of [4, 8, 12]) { const W = createWorld({ seed: 5, players: leute(1, false) }), p = W.players[0]; starteEbene(W, e); let t = 0; for (; t < 400 && !W.geschafft && W.phase === 'wave'; t += DT) { p.hp = p.maxHp = 1e6; p.weapons.length = 0; p.artifacts.length = 0; schieben(W, p); step(W, DT); W.ev.length = 0; } assert.ok(W.geschafft || W.phase === 'win', `Ebene ${e} endet`); assert.ok(t > 150 && t < 330, `Ebene ${e}: nach ${t.toFixed(0)} s`); }
  const W = createWorld({ seed: 7, difficulty: 2, players: leute(1) }), p = W.players[0]; starteEbene(W, 12); p.weapons = ['messer_1'].map((id) => ({ uid: 5, def: WEAPONS[id], slots: [], cd: 0, orbA: 0, kills: 0, damage: 0 })); p.artifacts.length = 0; p.permanentHp = 1e5; recomputeStats(p); p.hp = p.maxHp; const { W: X } = lauf({ W, maxSek: 60 }); assert.ok(X.players[0].dmgDealt > 100, 'trifft den König mit dem Messer: ' + Math.round(X.players[0].dmgDealt));
});

test('Aufzug allein: kommt nach dem Kampf, fährt sofort los, wenn man drauftritt; danach Zwischenstopp', () => {
  const W = createWorld({ seed: 2, players: leute(1, false) }), p = W.players[0]; abhaken(W); assert.ok(W.geschafft); assert.equal(W.lift.z, 'kommt'); p.x = W.arena.aufzug.x + 300; p.y = W.arena.aufzug.y; for (let i = 0; i < 90; i++) { schieben(W, p); step(W, DT); } assert.equal(W.lift.z, 'da'); assert.equal(W.lift.zaehler, null);
  p.x = W.arena.aufzug.x; p.y = W.arena.aufzug.y; let t = 0; for (; t < 5 && W.phase === 'wave'; t += DT) { schieben(W, p, 1, 0); step(W, DT); } assert.equal(W.phase, 'camp'); assert.ok(t < 2.4, `nach ${t.toFixed(1)} s`); assert.ok(p.belohnung.wahl.length === 5); assert.equal(p.enchPoints, 3);
});

test('Aufzug zu mehreren: Niemand kann die Gruppe festhalten', () => {
  const neu = () => { const W = createWorld({ seed: 2, players: leute(3, false), humans: 3 }); abhaken(W); for (const p of W.players) { p.x = W.arena.aufzug.x + 320; p.y = W.arena.aufzug.y + p.id * 20; } for (let i = 0; i < 60; i++) { W.players.forEach((p) => schieben(W, p)); step(W, DT); } assert.equal(W.lift.z, 'da'); return W; };
  const dauer = (W, tun = () => {}) => { let t = 0; for (; t < 100 && W.phase === 'wave'; t += DT) { W.players.forEach((p) => { if (!p.left) schieben(W, p); }); tun(W, t); step(W, DT); } return t; }, auf = (W, p) => { p.x = W.arena.aufzug.x; p.y = W.arena.aufzug.y; };
  let W = neu(), t = dauer(W, (w) => auf(w, w.players[0])); assert.ok(t > AUFZUG.zaehler && t < AUFZUG.zaehler + 2, `einer drauf, zwei trödeln: ${t.toFixed(1)} s`); assert.equal(W.phase, 'camp');
  W = neu(); t = dauer(W, (w, s) => { if (s < 1) auf(w, w.players[0]); else w.players[0].x = w.arena.aufzug.x + 300; }); assert.ok(t < AUFZUG.zaehler + 2, `drauf und wieder runter: ${t.toFixed(1)} s`);
  W = neu(); t = dauer(W); assert.ok(t <= AUFZUG.spaetestens + 2, `niemand geht hin: ${t.toFixed(1)} s`);
  W = neu(); t = dauer(W, (w) => w.players.forEach((p) => auf(w, p))); assert.ok(t < 2.4, `alle drauf: ${t.toFixed(1)} s`);
  W = neu(); W.players[1].connected = false; W.players[2].downed = true; W.players[2].hp = 0; t = dauer(W, (w) => auf(w, w.players[0])); assert.ok(t < 2.4, `getrennt und umgefallen zählen nicht: ${t.toFixed(1)} s`); assert.ok(!W.players[2].downed && W.players[2].hp >= Math.floor(W.players[2].maxHp * 0.5), 'Gefallene stehen mit halben Lebenspunkten auf');
  W = neu(); for (const p of W.players.slice(1)) p.out = true; leaveWorld(W, W.players[0]); t = dauer(W); assert.ok(t < 2.4, `der Letzte geht: ${t.toFixed(1)} s`); assert.equal(W.phase, 'camp', 'geschafft bleibt geschafft');
  W = neu(); W.players[0].bot = W.players[1].bot = true; t = dauer(W, (w, s) => { auf(w, w.players[0]); if (s > 5) auf(w, w.players[2]); }); assert.ok(t > 5 && t < 7.5, `Bots fahren nicht ohne den Menschen los: ${t.toFixed(1)} s`);
});

test('Ankunft und Abfahrt: alle stehen still, Eingaben gehen nicht verloren und nichts greift an', () => {
  const W = createWorld({ seed: 2, players: leute(2, false), humans: 2 }), p = W.players[0], x0 = p.x; for (let i = 0; i < 60; i++) { p.inputQ.push({ s: i + 1, x: 1, y: 0, dt: DT, r: 1, a: [1, 0, 0, 0] }); step(W, DT); } assert.equal(p.x, x0); assert.equal(p.ack, 60); assert.equal(p.rolling, 0); assert.equal(p.artifacts[0].uses, 0); assert.equal(W.enemies.length, 0); assert.ok(W.ankunft > 0);
  for (let i = 0; i < 60; i++) { p.inputQ.push({ s: 61 + i, x: 1, y: 0, dt: DT, r: 1, a: [1, 0, 0, 0] }); step(W, DT); } assert.ok(p.x > x0 + 40, 'danach läuft er'); assert.equal(p.artifacts[0].uses, 0, 'alte Drücke zünden nicht nach');
});

test('Zwischenstopp: Händler nach jeder Ebene; fünf Angebote oder ein zweiter Punkt; ohne Wahl geht es nicht weiter', () => {
  for (let e = 1; e <= 11; e++) {
    const W = createWorld({ seed: 40 + e, players: leute(1, false) }), p = W.players[0]; starteEbene(W, e); abhaken(W); const pkt = p.enchPoints; bisCamp(W); assert.equal(p.laden, true); assert.equal(p.shop.length, 6); assert.equal(p.enchPoints, pkt + 1, 'einen Punkt gibt es immer');
    const B = p.belohnung; assert.equal(B.wahl.length, 5); assert.equal(new Set(B.wahl.map((o) => o.kind + o.id)).size, 5, 'keine Doppelten'); assert.equal(B.besser, istBossEbene(e)); assert.ok(new Set(B.wahl.map((o) => o.kind)).size >= 3, 'gemischt');
    p.levelChoices = null; p.pendingLevels = 0; p.ready = true; step(W, DT); assert.equal(W.phase, 'camp', 'offene Belohnung hält an'); assert.ok(!campCommand(W, p, { t: 'wahl', i: 7 }));
    if (e % 2) { assert.ok(campCommand(W, p, { t: 'wahl', i: -1 })); assert.equal(p.enchPoints, pkt + 2); } else for (let i = 0; i < 5 && p.belohnung; i++) campCommand(W, p, { t: 'wahl', i }); assert.equal(p.belohnung, null); assert.ok(!campCommand(W, p, { t: 'wahl', i: 0 }), 'nur einmal'); step(W, DT); assert.equal(W.phase, 'wave'); assert.equal(W.ebene, e + 1);
  }
});

test('Jedes Angebot der Belohnung lässt sich nehmen, auch mit vollen Waffen- und Artefaktplätzen', () => {
  for (let r = 0; r < 300; r++) {
    const W = createWorld({ seed: 6 + r, players: leute(1, false) }), p = W.players[0]; W.phase = 'camp'; W.ebene = 7; W.scaleWave = 9; p.weapons = (r % 3 ? ['messer_1', 'gabel_4', 'speer_2', 'hammer_4'] : ['messer_4', 'gabel_4', 'speer_4', 'hammer_4']).map((id, i) => ({ uid: 50 + i, def: WEAPONS[id], slots: [] })); p.artifacts = r % 2 ? p.artifacts.slice(0, 1) : ['a', 'b', 'c'].map((id, i) => ({ uid: 90 + i, id, def: { cd: 5 }, cd: 0 })); rollBelohnung(W, p, r % 4 === 0); assert.equal(p.belohnung.wahl.length, 5); const i = r % 5, o = p.belohnung.wahl[i]; assert.ok(campCommand(W, p, { t: 'wahl', i }), `${o.kind} ${o.id} geht nicht`); assert.ok(p.weapons.length <= 4); if (o.kind === 'armor') assert.equal(p.armor.id, o.id); }
});

test('Im Schnitt eine Aufstiegskarte je Ebene, egal wie groß die Gruppe ist', () => {
  for (const [k, s] of Object.entries(STUFEN)) assert.ok(s > 0.7 && s < 1.45, `${k}: ${s.toFixed(2)} Stufen je Ebene`); if (process.env.ZEIGEN) console.log(STUFEN);
  // Überleben ohne einen einzigen Treffer: Der Durchhalte-Lohn bringt trotzdem ein gutes Stück voran, aber weniger als Kämpfen
  const W = createWorld({ seed: 5, modus: 'ueberleben', players: leute(1, false) }), p = W.players[0]; p.weapons.length = 0; W.waveTime = 0.01; W.ankunft = 0; for (let i = 0; i < 5 && !W.geschafft; i++) step(W, DT); assert.ok(W.geschafft); assert.ok(p.level === 1 && Math.abs(p.xp - TURM.lohn.xp * TURM.lohn.durchhalten) < 1, `${p.xp}`);
});

test('Spielstand in jeder Phase: Ankunft, Kampf, geschafft, Aufzug, Karten, Belohnung, Händler – laden und weiterspielen', () => {
  for (const modus of MODI) for (const stelle of ['ankunft', 'kampf', 'geschafft', 'faehrt', 'karten', 'belohnung', 'laden']) {
    const W = createWorld({ seed: 77, modus, players: [{ id: 1, name: 'Ich', charId: 'suess', local: true }, { id: 2, name: 'Bot', charId: 'knolle', bot: true }], humans: 1 }), p = W.players[0]; starteEbene(W, 6); p.knollen = 333; W.zeit = 200;
    if (stelle === 'kampf') { W.ankunft = 0.01; for (let i = 0; i < 90; i++) { W.players.forEach((q) => { q.hp = q.maxHp; schieben(W, q); }); step(W, DT); } } else if (stelle !== 'ankunft') { abhaken(W); if (stelle === 'karten') p.pendingLevels = 2; if (stelle === 'faehrt') { for (let i = 0; i < 300 && W.lift.z !== 'faehrt'; i++) { for (const q of W.players) { q.x = W.arena.aufzug.x; q.y = W.arena.aufzug.y; schieben(W, q); } step(W, DT); } assert.equal(W.lift.z, 'faehrt'); } else if (stelle !== 'geschafft') bisCamp(W); }
    if (stelle !== 'ankunft' && stelle !== 'kampf') p.weapons[0].slots[0].chosen = p.weapons[0].slots[0].options[1];
    if (stelle === 'belohnung' || stelle === 'laden') { p.levelChoices = null; p.pendingLevels = 0; } if (stelle === 'laden') { p.belohnung = null; p.shop[1].locked = true; }
    const S = JSON.parse(JSON.stringify(saveRun(W))), L = loadRun(S), q = L.players[0], wo = `${modus}, ${stelle}`; assert.equal(L.modus, modus, wo); assert.equal(L.ebene, 6, wo); assert.equal(L.phase, ['ankunft', 'kampf'].includes(stelle) ? 'wave' : 'camp', wo); assert.equal(L.zeit, W.zeit, wo); assert.deepEqual(q.weapons.map((w) => [w.def.id, w.slots]), p.weapons.map((w) => [w.def.id, w.slots]), wo + ': Verzauberungen bleiben'); assert.equal(q.level, p.level); assert.ok(L.players[1].bot);
    if (['karten', 'belohnung', 'laden'].includes(stelle)) { assert.deepEqual(q.shop, JSON.parse(JSON.stringify(p.shop)), wo); assert.deepEqual(q.belohnung, p.belohnung && JSON.parse(JSON.stringify(p.belohnung)), wo); assert.deepEqual(q.levelChoices, p.levelChoices, wo); assert.equal(q.laden, true, wo); assert.equal(q.hp, p.hp, wo); assert.equal(Math.floor(q.knollen), Math.floor(p.knollen), wo); }
    if (stelle === 'geschafft' || stelle === 'faehrt') { assert.ok(q.belohnung && q.laden, wo + ': Lohn der geschafften Ebene kommt'); assert.equal(q.enchPoints, p.enchPoints + 1); }
    lauf({ W: L, hp: 2500, bis: (w) => w.ebene === 8 && w.ankunft <= 0, maxSek: 900 }); assert.equal(L.ebene, 8, wo + ': danach spielbar');
  }
  assert.equal(loadRun(null), null); assert.equal(loadRun({ v: 1, players: [] }), null); assert.equal(loadRun({ v: 2, players: [{}], ebene: 99 }), null);
});

test('Alte Spielstände (v 1, zehn Wellen): Welle n wird Ebene n im Modus Überleben, Ausrüstung bleibt', () => {
  const alt = JSON.parse(fs.readFileSync(new URL('./altstand.json', import.meta.url), 'utf8'));
  for (const [k, ebene, phase] of [['lager5', 5, 'camp'], ['welle4', 4, 'wave'], ['lager3', 3, 'camp'], ['koenig', 10, 'wave']]) {
    const S = alt[k], L = loadRun(S); assert.ok(L, k); assert.equal(L.modus, 'ueberleben'); assert.equal(L.ebene, ebene, k); assert.equal(L.phase, phase, k); assert.equal(L.players.length, S.players.length);
    S.players.forEach((d, i) => { const q = L.players[i]; assert.deepEqual(q.weapons.map((w) => [w.def.id, w.slots.map((s) => [s.chosen, s.level])]), d.weapons.map((w) => [w.id, w.slots.map((s) => [s.chosen, s.level])])); for (const w of q.weapons) for (const s of w.slots) assert.equal(s.options.length, 3, 'die leere Auswahl alter Stände ist aufgefüllt'); assert.deepEqual(q.items.map((x) => [x.def.id, x.count]), d.items.map((x) => [x.id, x.count])); assert.deepEqual(q.artifacts.map((a) => a.id), d.artifacts.map((a) => a.id)); assert.equal(q.level, d.level); assert.equal(q.knollen, d.knollen); assert.deepEqual(q.armor, d.armor); if (phase === 'camp') { assert.deepEqual(q.shop, d.shop); assert.ok(q.laden, 'der Händler ist noch da'); } });
    lauf({ W: L, hp: 2500, bis: (w) => w.ebene === ebene + 2, maxSek: 900 }); assert.equal(L.ebene, ebene + 2, k + ': danach spielbar');
  }
});

test('Zeitkonto: gemeldete Laufzeit bringt höchstens rund 10 % mehr Weg', () => {
  const weg = (mal) => { const W = createWorld({ seed: 9, players: leute(1, false) }), p = W.players[0]; W.ankunft = 0; W.lift.z = 'weg'; W.welle = 1; W.offen = 1; W.spawnTimer = 1e9; W.arena.obstacles.length = 0; W.arena.truhen.length = 0; W.arena.waende.length = 0; W.arena.halfW = W.arena.halfH = 1e6; const x0 = p.x; let s = 0; for (let i = 0; i < 300; i++) { for (let k = 0; k < mal; k++) p.inputQ.push({ s: ++s, x: 1, y: 0, dt: DT, r: 0, a: [0, 0, 0, 0] }); W.spawnTimer = 1e9; step(W, DT); } return p.x - x0; };
  const a = weg(1), b = weg(4); assert.ok(a > 1500); assert.ok(b / a < 1.17, `Verhältnis ${(b / a).toFixed(2)}`);
});

test('Bots kaufen weiter ein, wenn die teuersten Angebote nicht passen', () => { const W = createWorld({ seed: 3, players: leute(1) }), p = W.players[0]; W.phase = 'camp'; p.laden = true; p.weapons = ['messer_4', 'gabel_4', 'speer_4', 'hammer_4'].map((id, i) => ({ uid: 50 + i, def: WEAPONS[id], slots: [] })); p.knollen = 900; p.shop = [{ kind: 'weapon', id: 'kanone_4', price: 400 }, { kind: 'weapon', id: 'mg_4', price: 390 }, { kind: 'item', id: 'schale', price: 20 }, { kind: 'item', id: 'lupe', price: 18 }]; for (const c of botCampCommands(W, p)) campCommand(W, p, c); assert.equal(p.items.length, 2); });

test('Einsteiger und Aussteiger: Timer nur bei mehreren Menschen, wer neu ist, bekommt Belohnung und Händler', () => {
  const W = createWorld({ seed: 7, players: leute(1, false), humans: 1 }); starteEbene(W, 5); abhaken(W); bisCamp(W); assert.equal(W.timed, false); const q = joinWorld(W, { id: 9, name: 'Neu', charId: 'suess' }); assert.ok(W.timed); assert.ok(q.laden && q.belohnung && q.shop.length === 6 && q.knollen > 80); leaveWorld(W, q); assert.equal(W.timed, false);
  const p = W.players[0]; for (const c of botCampCommands(W, p)) campCommand(W, p, c); for (let i = 0; i < 6; i++) { for (const c of botCampCommands(W, p)) campCommand(W, p, c); step(W, DT); } assert.equal(W.phase, 'wave'); assert.equal(W.nAct, 1); assert.equal(W.raumFuer, 1); assert.ok(q.out);
});

test('Läuft die Zeit im Zwischenstopp ab, verfällt nichts: erste Karte, statt der Belohnung ein zweiter Punkt', () => { const W = createWorld({ seed: 21, players: leute(2, false), humans: 2 }), p = W.players[0]; abhaken(W); bisCamp(W); assert.ok(W.timed && W.campTime > 50); W.campTime = 0.01; p.pendingLevels = 2; p.levelChoices = ['hp_s', 'dmg_s', 'as']; const n = p.cardsTaken.length, k = p.enchPoints; step(W, DT); assert.equal(W.phase, 'wave'); assert.equal(p.cardsTaken.length, n + 2); assert.equal(p.enchPoints, k + 1); });

test('Befehle beim Zwischenstopp prüfen Preise und Unsinn', () => { const W = createWorld({ seed: 4, players: leute(1, false) }), p = W.players[0]; W.phase = 'camp'; p.laden = true; p.shop = [{ kind: 'item', id: 'schale', price: 20 }]; p.knollen = 5; assert.equal(campCommand(W, p, { t: 'buy', i: 0 }), false); for (const c of [null, {}, { t: 'buy', i: 99 }, { t: 'merge', a: 1, b: 1 }, { t: 'sellw', uid: 1 }, { t: 'ench', target: 'w', uid: 5, slot: 9 }, { t: 'card', i: 0 }, { t: 'gear', take: true }, { t: 'wahl', i: 0 }]) assert.ok(!campCommand(W, p, c)); assert.ok(playerSpeed(makePlayer(W, { id: 2, name: 'x', charId: 'gibtsnicht' })) > 0); });

test('Bot mit mehreren Aufstiegen auf einmal hält die Gruppe nicht fest', () => { const W = createWorld({ seed: 33, players: [{ id: 1, name: 'A', charId: 'knolle' }, { id: 2, name: 'B', charId: 'suess', bot: true }], humans: 1 }), [me, bot] = W.players; abhaken(W); bisCamp(W); bot.ready = false; bot.pendingLevels = 4; bot.levelChoices = ['hp_s', 'dmg_s', 'as']; me.levelChoices = null; me.pendingLevels = 0; me.belohnung = null; me.gearQueue.length = 0; me.ready = true; for (let i = 0; i < 14 && W.phase === 'camp'; i++) { botCamp(W, bot); step(W, DT); } assert.equal(W.phase, 'wave'); });

test('Bosse rufen von Anfang an Verstärkung, je Gruppengröße begrenzt', () => {
  for (const [e, id] of [[4, 'alterschimmel'], [8, 'blechkoloss'], [12, 'kartoffelkoenig']]) for (const n of [1, 3, 6]) {
    const W = createWorld({ seed: 11 + n, players: leute(n, false) }), R = BOSSES[id].ruf; starteEbene(W, e); let max = 0, erst = 0, t0 = 0;
    for (let i = 0; i < 30 * 60; i++) { for (const p of W.players) { p.hp = p.maxHp = 1e6; p.weapons.length = 0; p.artifacts.length = 0; schieben(W, p); } step(W, DT); W.ev.length = 0; const b = W.enemies.find((x) => x.boss); if (b && b.spawnT <= 0 && !t0) t0 = W.t; if (b && i === 900) b.hp = b.maxHp * 0.2; max = Math.max(max, W.enemies.length - 1); if (max > 0 && !erst) erst = W.t - t0; }
    assert.equal(W.phase, 'wave'); assert.ok(erst > 0 && erst < 14, `${id}, ${n}: erste Verstärkung nach ${erst.toFixed(1)} s`); assert.ok(max >= 3 + n * 0.8 && max <= R.max + R.maxJe * (n - 1), `${id}, ${n}: ${max} Helfer zugleich`);
  }
});

test('Der König greift schon in der ersten Phase aus der Ferne an: Heiße Kartoffeln landen genau in den angezeigten Kreisen', () => {
  const W = createWorld({ seed: 5, difficulty: 1, players: leute(3, false) }); starteEbene(W, 12); const zuege = {}, kreise = []; let treffer = 0, daneben = 0;
  for (let i = 0; i < 30 * 75; i++) {
    for (const p of W.players) { p.hp = p.maxHp = 1e6; p.stats.dodge = 0; p.weapons.length = 0; p.artifacts.length = 0; p.invuln = 0; schieben(W, p); } const vor = W.players.map((p) => p.dmgTaken), jetzt = W.einschlaege.filter((q) => q.t <= DT).map((q) => ({ ...q })); for (const e of W.enemies) if (!e.boss) e.alive = false; W.hprojs.length = 0; step(W, DT);
    for (const e of W.ev) if (e[0] === 'tell') { if (e[9]) zuege[e[9]] = (zuege[e[9]] || 0) + 1; else if (e[7] === 'circle') kreise.push([e[2], e[3], e[4], W.t + e[5]]); } W.ev.length = 0;
    for (const q of jetzt) { assert.ok(kreise.some(([x, y, r, t]) => Math.abs(x - q.x) < 1 && Math.abs(y - q.y) < 1 && r === q.r && Math.abs(t - W.t) < 0.1), 'jeder Einschlag war angekündigt'); W.players.forEach((p, k) => { const drin = Math.hypot(p.x - q.x, p.y - q.y) < q.r + p.r; if (drin && p.dmgTaken > vor[k]) treffer++; if (!drin && Math.hypot(p.x - q.x, p.y - q.y) > q.r + 60) daneben++; }); }
    const b = W.enemies.find((x) => x.boss); if (b) b.hp = b.maxHp;
  }
  assert.ok(zuege.wurf >= 3 && zuege.sweep >= 3, `erste Phase: ${JSON.stringify(zuege)}`); assert.ok(!zuege.salve && !zuege.rage, 'die übrigen kommen später'); assert.ok(treffer > 5, `${treffer} Treffer auf Stehende`); assert.ok(daneben > 5);
});

test('Bosse treffen in beiden Modi gleich hart, Gruppen härter als Einzelne; zu dritt mehr als beim Überleben üblich', () => {
  const mp = (n, e, modus) => { const W = createWorld({ seed: 1, difficulty: 1, modus, players: leute(n) }); starteEbene(W, e); return [W.mpDmg, W.mpHp]; };
  for (const e of [4, 8, 12]) { for (let n = 1; n <= 6; n++) { assert.deepEqual(mp(n, e, 'kaempfen'), mp(n, e, 'ueberleben')); if (n > 1) assert.ok(mp(n, e, 'ueberleben')[0] > mp(n - 1, e, 'ueberleben')[0]); } assert.ok(mp(3, e, 'ueberleben')[0] > 1.5 * mp(3, 5, 'ueberleben')[0]); }
  assert.equal(GRUPPE.boss.sch.length, 6);
});

test('Jede Waffe lässt sich verzaubern: drei verschiedene je Fassung, nichts doppelt, Punkte zählen, beim Verschmelzen und Verkaufen kommen sie zurück', () => {
  for (const def of Object.values(WEAPONS)) for (let seed = 1; seed <= 6; seed++) {
    const W = createWorld({ seed, players: leute(1, false) }), p = W.players[0]; W.phase = 'camp'; const w = makeWeaponInstance(W, def), alle = w.slots.flatMap((s) => s.options); p.weapons = [w, makeWeaponInstance(W, def)]; p.enchPoints = 20;
    assert.equal(w.slots.length, 1 + Math.min(2, def.tier), def.name); assert.ok(w.slots.every((s) => s.options.length === 3 && !s.chosen)); assert.equal(new Set(alle).size, alle.length, 'keine doppelt'); assert.ok(alle.every((id) => enchFuer(def).includes(id)), `${def.name}: ${alle}`);
    const sicht = privateView(W, p).weapons[0].slots; w.slots.forEach((s, slot) => { assert.deepEqual(sicht[slot].options, s.options, 'die Oberfläche bekommt die Auswahl'); assert.ok(campCommand(W, p, { t: 'ench', target: 'w', uid: w.uid, slot, pick: slot % 3 })); assert.equal(s.chosen, s.options[slot % 3]); assert.equal(s.level, 1); }); assert.ok(campCommand(W, p, { t: 'ench', target: 'w', uid: w.uid, slot: 0 })); assert.equal(w.slots[0].level, 2);
    assert.ok(campCommand(W, p, { t: 'ench', target: 'w', uid: p.weapons[1].uid, slot: 0, pick: 2 })); const drin = punkteIn(w) + 1; assert.equal(p.enchPoints + drin, 20); const up = upgradeOf(def);
    if (up) { assert.ok(campCommand(W, p, { t: 'merge', a: w.uid, b: p.weapons[1].uid })); const m = p.weapons[0]; assert.equal(m.def, up); assert.deepEqual(m.slots.slice(0, w.slots.length), w.slots, 'die besser verzauberte zählt'); assert.ok(m.slots.every((s) => s.options.length === 3)); const o = m.slots.flatMap((s) => s.options); assert.equal(new Set(o).size, o.length); assert.equal(p.enchPoints + punkteIn(m), 20, 'nichts geht verloren'); } else { assert.ok(campCommand(W, p, { t: 'sellw', uid: w.uid })); assert.equal(p.enchPoints + 1, 20); }
  }
  const W = createWorld({ seed: 3, players: leute(1, false) }), p = W.players[0]; W.phase = 'camp'; p.enchPoints = 5; p.armor = makeArmor(W, 1); assert.ok(campCommand(W, p, { t: 'ench', target: 'a', uid: 0, slot: 0, pick: 0 })); p.gearQueue.push(makeArmor(W, 2)); assert.ok(campCommand(W, p, { t: 'gear', take: true })); assert.equal(p.enchPoints, 5, 'auch beim Wechsel der Rüstung');
});

test('Angeboten wird nur, was bei der Waffe auch wirkt', () => {
  // Waffe gegen unbewegliche Gegner, dicht gedrängt und weit verteilt, mit und ohne Verzauberung auf Stufe 3: Wirkt sie, richtet sie mehr Schaden an.
  const schaden = (def, ench, weit) => { const W = createWorld({ seed: 12, players: leute(1, false) }), p = W.players[0]; W.ankunft = 0; W.lift.z = 'weg'; W.welle = 1; W.offen = 1; W.arena.obstacles.length = W.arena.truhen.length = W.arena.waende.length = 0; W.arena.sperren.length = 0; W.arena.halfW = W.arena.halfH = 1e5; p.x = p.y = 0; p.artifacts.length = 0; const w = makeWeaponInstance(W, def); if (ench) w.slots[0] = { options: [ench], chosen: ench, level: 3 }; p.weapons = [w]; recomputeStats(p); const E = []; if (weit) for (let k = 0; k < 5; k++) E.push([70 + k * 165, k % 2 * 40]); else for (let k = 0; k < 16; k++) E.push([44 + k * 24, 0]); if (!weit) for (let k = 0; k < 14; k++) E.push([Math.cos(k * 0.449) * (k % 2 ? 80 : 150), Math.sin(k * 0.449) * (k % 2 ? 80 : 150)]); for (const [x, y] of E) { const e = spawnEnemy(W, 'kaefer', x, y, { wave: 1 }); Object.assign(e, { x, y, hp: 1e9, maxHp: 1e9, spawnT: 0, ox: x, oy: y, dodgeChance: 0, knockRes: 1 }); }
    for (let i = 0; i < 30 * 12; i++) { p.hp = p.maxHp; p.invuln = 1; W.spawnTimer = 1e9; W.ohneTod = 0; for (const e of W.enemies) { e.x = e.ox; e.y = e.oy; e.stunT = 9; } schieben(W, p); step(W, DT); W.ev.length = 0; } return p.dmgDealt; };
  const NUR = ['vielschuss', 'durchschlag', 'abprall', 'wirbel', 'echo'], je = new Map(); for (const d of Object.values(WEAPONS)) if (!je.has(d.pattern + !!d.area)) je.set(d.pattern + !!d.area, d); assert.ok(je.size >= 13);
  for (const def of je.values()) { const ohne = [false, true].map((w) => schaden(def, null, w)); assert.ok(ohne[0] > 0, def.name + ' trifft'); for (const id of NUR) if (enchFuer(def).includes(id)) assert.ok([false, true].some((w, i) => schaden(def, id, w) > ohne[i] * 1.01), `${ENCHANTS[id].name} bei ${def.name} (${def.pattern}) wirkt nicht`); }
  assert.ok(WEAPON_ENCHANTS.length - NUR.length >= 9, 'genug für drei Fassungen, auch wenn keine der fünf passt');
  for (const def of Object.values(WEAPONS)) { const up = upgradeOf(def); if (up) assert.deepEqual(enchFuer(def), enchFuer(up), `${def.name} → ${up.name}: Mitgenommene Verzauberungen wirken weiter`); }
});

test('Rüstungen: höchstens eine je Ebene, dafür für alle zur Wahl, auch für Gefallene; Bosse lassen immer eine fallen', () => {
  let da = 0, ebenen = 0; for (let s = 1; s <= 14; s++) for (const e of [3, 7, 11, 4, 12]) {
    const W = createWorld({ seed: s * 7, modus: 'ueberleben', difficulty: 1, players: leute(3, false) }), [a, b, unten] = W.players; starteEbene(W, e); let besiegt = 0;
    for (let k = 0; k < 30 * 120 && W.phase === 'wave'; k++) { // jeder Gegner fällt, sobald er steht; die erste Kartoffel öffnet alle Truhen, die dritte liegt am Boden
      for (const p of W.players) { p.hp = p.maxHp; schieben(W, p); } if (W.ankunft <= 0 && !W.geschafft) { unten.downed = true; unten.hp = 0; unten.downT = 30; unten.reviveProg = 0; } const t = W.arena.truhen.find((c) => !c.opened); if (W.ankunft <= 0 && t && k % 40 === 0) { a.x = t.x; a.y = t.y; } if (W.geschafft) for (const p of [a, b]) { p.x = W.arena.aufzug.x; p.y = W.arena.aufzug.y; }
      for (const x of W.enemies) if (x.alive && x.spawnT <= 0) { x.burrowed = false; dealDamage(W, x, 1e9, { pl: a, noEffects: true }); besiegt++; } step(W, DT); W.ev.length = 0;
    }
    assert.notEqual(W.phase, 'wave'); if (!istBossEbene(e)) assert.ok(besiegt > 30); const Q = W.players.map((p) => p.gearQueue), zahl = Q[0].length; assert.ok(Q.every((q) => q.length === zahl), 'alle bekommen gleich viele'); assert.ok(zahl <= 1, `Ebene ${e}: ${zahl} Rüstungen`);
    if (istBossEbene(e)) assert.equal(zahl, 1, `Boss auf Ebene ${e}`); else { ebenen++; da += zahl; }
    if (zahl) { assert.ok(Q.every((q) => q[0].name === Q[0][0].name && q[0].armor === Q[0][0].armor)); assert.equal(new Set(Q.map((q) => q[0].uid)).size, 3); if (W.phase === 'camp') { campCommand(W, a, { t: 'gear', take: true }); campCommand(W, b, { t: 'gear', take: false }); assert.ok(a.armor && !b.armor, 'jeder entscheidet für sich'); assert.equal(unten.gearQueue.length, 1, 'auch wer am Boden lag, darf wählen'); } }
  } assert.ok(da / ebenen > 0.25 && da / ebenen < 0.7, `Rüstung in ${(da / ebenen * 100).toFixed(0)} % der gewöhnlichen Ebenen`);
});

test('Ohne Timer: Es geht erst weiter, wenn alle bereit sind oder der Gastgeber losfährt', () => {
  const neu = (timer) => { const W = createWorld({ seed: 21, timer, players: leute(3, false), humans: 3 }); abhaken(W); bisCamp(W); return W; }, bereit = (W, p) => { p.levelChoices = null; p.pendingLevels = 0; p.belohnung = null; campCommand(W, p, { t: 'ready', v: true }); };
  let W = neu(true); assert.ok(W.timed); assert.equal(Math.round(W.campTime), TIMER); for (let i = 0; i < 30 * (TIMER + 1) && W.phase === 'camp'; i++) step(W, DT); assert.equal(W.phase, 'wave', 'mit Timer geht es von selbst weiter');
  W = neu(false); assert.equal(W.timed, false); bereit(W, W.players[0]); bereit(W, W.players[1]); for (let i = 0; i < 30 * 600; i++) step(W, DT); assert.equal(W.phase, 'camp', 'nach zehn Minuten noch da'); const q = joinWorld(W, { id: 9, name: 'Neu', charId: 'suess' }); assert.equal(W.timed, false, 'auch wenn jemand dazukommt'); leaveWorld(W, q); bereit(W, W.players[2]); step(W, DT); assert.equal(W.phase, 'wave', 'alle bereit');
  W = neu(false); bereit(W, W.players[0]); const p = W.players[1], k = p.enchPoints; W.los = true; step(W, DT); assert.equal(W.phase, 'wave'); assert.equal(p.enchPoints, k + 1, 'für die anderen wird entschieden'); assert.equal(W.los, false);
});

test('Allein auf der leichtesten Stufe: genau eine Rettung je Aufstieg, sie übersteht das Speichern', () => { const mk = (d, n) => createWorld({ seed: 3, difficulty: d, players: leute(n, false) }); assert.equal(mk(0, 1).players[0].revivesLeft, 1); assert.equal(mk(1, 1).players[0].revivesLeft, 0); assert.equal(mk(0, 2).players[0].revivesLeft, 0); const W = mk(0, 1); W.players[0].revivesLeft = 0; assert.equal(loadRun(JSON.parse(JSON.stringify(saveRun(W)))).players[0].revivesLeft, 0); });

test('Gruppenaufschlag auf den Schaden: gilt für Gruppen, schrumpft ab „Brutal“, allein ändert die Schwierigkeit nichts daran', () => {
  const mp = (n, D, modus = 'kaempfen') => createWorld({ seed: 1, difficulty: D, modus, players: leute(n) }).mpDmg;
  for (const m of MODI) { assert.equal(mp(1, 0, m), mp(1, 4, m)); assert.equal(mp(6, 0, m), mp(6, 1, m)); } assert.ok(mp(6, 2) < mp(6, 1) && mp(6, 3) < mp(6, 2) && mp(6, 4) > 1); assert.ok(mp(6, 1) > mp(3, 1) && mp(3, 1) > mp(2, 1));
});

test('Schadensfaktor der Schwierigkeit zählt genau einmal: Berührung, Geschoss, König', () => {
  const treffer = (d, art) => { const W = createWorld({ seed: 8, difficulty: d, players: leute(1, false) }), p = W.players[0]; if (art === 'koenig') { starteEbene(W, 12); W.ankunft = 0.001; step(W, DT); } p.stats.dodge = 0; p.stats.armor = 0; p.hp = p.maxHp = 1e6; const e = art === 'koenig' ? W.enemies.find((x) => x.boss) : spawnEnemy(W, 'kaefer', 0, 0, { wave: 5 }); if (art === 'geschoss') { const h = spawnHostile(W, p.x, p.y, 0, { dmg: e.dmg }); h.x = p.x; h.y = p.y; p.invuln = 0; updateProjectiles(W, 0.0001); } else { p.invuln = 0; damagePlayer(W, p, e.dmg, { undodgeable: true }); } return 1e6 - p.hp; };
  for (const art of ['beruehrung', 'geschoss', 'koenig']) { const a = treffer(0, art); assert.ok(a > 1, art + ' trifft'); DIFFICULTIES.forEach((D, i) => { const k = treffer(i, art) / a; assert.ok(Math.abs(k - D.dmgMul) < 0.01, `${art} auf ${D.name}: ×${k.toFixed(2)} statt ×${D.dmgMul}`); }); }
});
