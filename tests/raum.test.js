// Räume des Turms: zusammenhängend in jeder Lage, Gegner finden den Weg, Innenmauern halten alles auf.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateArena, collideCircle, sicht, obstacleAt, hazardAt, updateHazards } from '../shared/sim/arena.js';
import { raster, zelle, mitteX, mitteY, gesperrt, freierPlatz, pickSpawnPoint, feld, weglaenge } from '../shared/sim/weg.js';
import { createWorld, step, starteEbene, movePlayer } from '../shared/sim/world.js';
import { spawnEnemy } from '../shared/sim/ai.js';
import { spawnHostile, spawnProjectile, spawnPickup, areaDamage, explodeEnemy, updateProjectiles } from '../shared/sim/combat.js';
import { RAEUME, EBENEN } from '../shared/data/turm.js';
import { makeRng } from '../shared/core/rng.js';

const lagen = (R) => (R.lage === 'frei' ? [0, 1, 2, 3] : [0]).flatMap((dreh) => [false, true].map((spiegel) => ({ dreh, spiegel })));
const name = (e, L, n) => `Ebene ${e} „${RAEUME[e - 1].name}“ Lage ${L.dreh}${L.spiegel ? 'g' : ''}, ${n} Kartoffeln`;

test('Zwölf Räume mit eigenem Namen, Grundriss und Gegnermischung, mindestens sechs mit Innenwänden', () => {
  assert.equal(RAEUME.length, EBENEN); assert.equal(new Set(RAEUME.map((r) => r.name)).size, 12); assert.equal(new Set(RAEUME.map((r) => r.id)).size, 12);
  assert.ok(RAEUME.filter((r) => r.mauern?.length || r.massen?.length || r.gruben?.length).length >= 6);
  const normal = RAEUME.filter((r) => !r.boss); assert.equal(new Set(normal.map((r) => JSON.stringify(r.gegner))).size, normal.length); assert.deepEqual(RAEUME.map((r, i) => (r.boss ? i + 1 : 0)).filter(Boolean), [4, 8, 12]);
});

test('Jeder Raum ist in jeder Lage und für 1 bis 6 Kartoffeln zusammenhängend: Auftauchpunkte, Truhen, Boss und Aufzug sind erreichbar', () => {
  for (let e = 1; e <= EBENEN; e++) for (const L of lagen(RAEUME[e - 1])) for (let n = 1; n <= 6; n++) for (const seed of [3, 71]) {
    const A = generateArena({ seed, ebene: e, players: n, lage: L }), G = raster(A), w = name(e, L, n), da = (x, y) => G.da[zelle(A, G, x, y)] === 1;
    assert.ok(da(A.aufzug.x, A.aufzug.y), w + ': Aufzug'); assert.ok(!gesperrt(A, A.aufzug.x - A.aufzug.halb, A.aufzug.y - A.aufzug.halb, 4) && !gesperrt(A, A.aufzug.x + A.aufzug.halb, A.aufzug.y + A.aufzug.halb, 4), w + ': Aufzug steht frei');
    for (const o of A.obstacles) assert.ok(Math.hypot(o.x - A.aufzug.x, o.y - A.aufzug.y) > o.r + A.aufzug.halb + 20, w + ': nichts steht auf dem Aufzug');
    for (const h of A.hazards) if (!h.moving) assert.ok(Math.hypot(h.x - A.aufzug.x, h.y - A.aufzug.y) > h.r + A.aufzug.halb, w + ': keine Gefahr auf dem Aufzug');
    // Truhen: eine erreichbare Zelle in Griffweite
    for (const t of A.truhen) { let nah = 1e9; for (const c of G.freie) nah = Math.min(nah, Math.hypot(mitteX(A, G, c) - t.x, mitteY(A, G, c) - t.y)); assert.ok(nah < 50 && !gesperrt(A, t.x, t.y, 20), w + ': Truhe erreichbar'); }
    if (A.bossOrt) assert.ok(da(A.bossOrt.x, A.bossOrt.y) && !gesperrt(A, A.bossOrt.x, A.bossOrt.y, 60), w + ': Platz für den Boss');
    let frei = 0; for (let c = 0; c < G.n; c++) if (!G.zu[c]) frei++; assert.ok(G.freie.length / frei > 0.985, `${w}: abgeschnittene Ecken (${G.freie.length} von ${frei} Zellen)`); assert.ok(G.freie.length > 220, w + ': groß genug');
    const r = makeRng(seed + e); for (let i = 0; i < 20; i++) { const p = pickSpawnPoint(A, r, [{ x: A.aufzug.x, y: A.aufzug.y }], 420); assert.ok(da(p.x, p.y) && !gesperrt(A, p.x, p.y, 17), w + ': Auftauchpunkt'); }
    // Kisten stehen nicht in Mauern, Klingen fahren durch keine
    for (const o of A.obstacles) if (o.breakable) assert.ok(!gesperrt(A, o.x, o.y, 14) || A.obstacles.some((q) => !q.breakable && Math.hypot(q.x - o.x, q.y - o.y) < q.r + 60), w + ': Kiste in der Mauer');
    for (const h of A.hazards) if (h.moving) assert.ok(sicht(A, h.ax, h.ay, h.bx, h.by) && A.waende.every((q) => Math.abs(h.ax - q.x) > q.w / 2 + 20 || Math.abs(h.ay - q.y) > q.h / 2 + 20), w + ': Klinge läuft in die Mauer');
  }
});

test('Server und Browser bauen denselben Raum; Drehung und Spiegelung wechseln mit dem Startwert', () => {
  const lagenGesehen = new Set(); for (let s = 1; s < 40; s++) for (const e of [2, 5, 9]) { const a = generateArena({ seed: s, ebene: e, players: 3 }), b = generateArena({ seed: s, ebene: e, players: 3 }); assert.deepEqual(a, b); lagenGesehen.add(e + ':' + a.dreh + a.spiegel); }
  assert.equal(lagenGesehen.size, 24);
});

test('Gegner finden aus jeder Ecke zum Spieler, in jedem Raum und jeder Lage', () => {
  let laengster = 0;
  for (let e = 1; e <= EBENEN; e++) for (const L of lagen(RAEUME[e - 1])) {
    const W = createWorld({ seed: 5, players: [{ id: 1, name: 'A', charId: 'knolle' }] }), p = W.players[0]; starteEbene(W, e); W.arena = generateArena({ seed: 5, ebene: e, players: 1, lage: L }); const A = W.arena, G = raster(A);
    W.ankunft = 0; W.lift.z = 'weg'; W.isBoss = false; W.welle = 1; W.wellen = 1; W.offen = 1e6; W.spawnTimer = 1e9; W.arena.hazards.length = 0; p.weapons.length = 0; p.artifacts.length = 0;
    // Spieler steht nacheinander am Aufzug und in der entferntesten Ecke; je ein Gegner startet in jeder Himmelsrichtung ganz außen
    const f = feld(A, 'probe', A.aufzug.x, A.aufzug.y, 0), weit = G.freie.reduce((a, c) => (f.d[c] > f.d[a] ? c : a)), ecken = [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]];
    for (const [px, py] of [[A.aufzug.x, A.aufzug.y], [mitteX(A, G, weit), mitteY(A, G, weit)]]) {
      p.x = px; p.y = py; p.hp = p.maxHp = 1e9; W.enemies.length = 0; const q = {};
      for (const [sx, sy] of ecken) for (const [art, elite] of [['kaefer', null], ['schimmel', 'gross']]) { const s = freierPlatz(A, sx * A.halfW * 0.95, sy * A.halfH * 0.95), x = spawnEnemy(W, art, s.x, s.y, { wave: 1, elite }); x.spawnT = 0; x.weg = weglaenge(A, feld(A, 'p1', px, py, W.t), s.x, s.y); q[x.id] = x; }
      const soll = Object.values(q); let t = 0; for (; t < 75 && soll.some((x) => !x.da); t += 1 / 30) { p.x = px; p.y = py; p.kx = p.ky = 0; p.hp = 1e9; p.invuln = 9; W.ohneTod = 0; /* ohne die Wut-Regel, die würde Hänger verdecken */ step(W, 1 / 30); W.ev.length = 0; for (const x of soll) if (!x.da && Math.hypot(x.x - px, x.y - py) < x.r + 110) { x.da = t; laengster = Math.max(laengster, t); x.alive = false; } }
      const rest = soll.filter((x) => !x.da); assert.deepEqual(rest.map((x) => `${x.type} bei ${Math.round(x.x)},${Math.round(x.y)}`), [], `${name(e, L, 1)}: kommt nicht an (Spieler ${Math.round(px)},${Math.round(py)})`);
      for (const x of soll) assert.ok(x.da < 6 + x.weg / x.speed * 1.9, `${name(e, L, 1)}: ${x.type} braucht ${x.da.toFixed(0)} s für ${x.weg.toFixed(0)} px`);
    }
  }
});

test('Innenmauern halten Geschosse, Blicke, Rolle, Rückstoß, Explosionen und Beute auf, Gruben nur die Figuren', () => {
  const W = createWorld({ seed: 9, players: [{ id: 1, name: 'A', charId: 'knolle' }] }), p = W.players[0]; starteEbene(W, 6); W.ankunft = 0; W.welle = 1; W.offen = 1e6; W.spawnTimer = 1e9; W.arena = generateArena({ seed: 9, ebene: 6, players: 1, lage: { dreh: 0, spiegel: false } }); const A = W.arena; A.obstacles.length = 0; A.hazards.length = 0; raster(A);
  // Mauer bei x = 0, y von −3,9 bis 3,9 m; Spieler links davon, Gegner rechts
  const L = -45, R = 45; assert.ok(!sicht(A, L, 0, R, 0)); assert.ok(sicht(A, L, 250, R, 250), 'durch den Durchgang sieht man'); assert.ok(obstacleAt(A, 0, 0)); assert.equal(obstacleAt(A, L, 0), null);
  for (const dt of [1 / 120, 1 / 30, 1 / 10]) for (const [mx, my] of [[1, 0], [0.9, 0.4]]) { Object.assign(p, { x: L, y: 0, rolling: 0, rollCd: 0, kx: 0, ky: 0 }); for (let t = 0; t < 1.2; t += dt) movePlayer(A, p, mx, my, t === 0, dt, 400, 1.6); assert.ok(p.x < 0 || Math.abs(p.y) > 150, `Rolle bei ${Math.round(1 / dt)} Bildern/s geht nicht durch die Mauer (${p.x.toFixed(0)}, ${p.y.toFixed(0)})`); }
  Object.assign(p, { x: L, y: 0, kx: 2500, ky: 0, rolling: 0 }); for (let i = 0; i < 30; i++) movePlayer(A, p, 0, 0, false, 1 / 10, 0, 1.6); assert.ok(p.x < 0, 'Rückstoß');
  p.x = L; p.y = 0; p.kx = 0; p.hp = p.maxHp = 1e6; p.invuln = 0; const e = spawnEnemy(W, 'kaefer', R + 5, 0, { wave: 1 }); e.spawnT = 0; e.hp = e.maxHp = 1e6;
  areaDamage(W, L, 0, 300, 50, { pl: p }); assert.equal(e.hp, 1e6, 'Flächenschaden endet an der Mauer'); e.blastRadius = 300; explodeEnemy(W, e); assert.equal(p.hp, 1e6, 'Explosion endet an der Mauer');
  spawnProjectile(W, p, L, 0, 0, { dmg: 9, speed: 900, range: 900 }); spawnHostile(W, R, 0, Math.PI, { dmg: 9, speed: 900 }); for (let i = 0; i < 40; i++) updateProjectiles(W, 1 / 30); assert.equal(e.hp, 1e6); assert.equal(p.hp, 1e6); assert.ok(W.projs.concat(W.hprojs).every((q) => !q.alive), 'Geschosse zerplatzen');
  p.weapons[0].cd = 0; for (let i = 0; i < 60; i++) { p.x = L; p.y = 0; e.x = R + 5; e.y = 0; e.rootT = 9; step(W, 1 / 30, { mx: 0, my: 0, roll: false, art: [] }); } assert.equal(e.hp, 1e6, 'Hiebe gehen nicht durch die Mauer');
  e.x = 60; e.y = 0; e.rootT = 0; e.vx = -4000; const x0 = e.x; step(W, 1 / 30, { mx: 0, my: 0, roll: false, art: [] }); assert.ok(e.x > 0, `Gegner fliegt nicht durch (${x0} → ${e.x.toFixed(0)})`);
  for (let i = 0; i < 60; i++) { const b = spawnPickup(W, L, 0, 'knolle', 1); b.vx = 900; b.vy = 0; } W.enemies.length = 0; p.x = -600; p.y = -300; for (let i = 0; i < 60; i++) step(W, 1 / 30, { mx: 0, my: 0, roll: false, art: [] }); assert.ok(W.pickups.every((b) => b.x < 0), 'Beute bleibt auf ihrer Seite');
  // Grube: drüber schießen ja, hineinlaufen nein
  const F = generateArena({ seed: 9, ebene: 7, players: 1, lage: { dreh: 0, spiegel: false } }), g = F.waende[0]; assert.equal(g.art, 'grube'); assert.ok(sicht(F, g.x - g.w, g.y, g.x + g.w, g.y)); const q = { x: g.x, y: g.y }; collideCircle(F, q, 17); assert.ok(gesperrt(F, g.x, g.y, 5) && !gesperrt(F, q.x, q.y, 10));
});

test('Rost und Pilze: erst Ruhe, dann Warnung, dann Gefahr, nie alle zugleich; Klingen laufen immer', () => {
  for (const e of [3, 6]) { const A = generateArena({ seed: 4, ebene: e, players: 1 }), h = A.hazards[0]; let vorher = 0, warnung = 0, alle = 0; for (let t = 0; t < 40; t += 0.05) { updateHazards(A, t); if (h.aktiv && !vorher) assert.ok(warnung > 0.7, 'Warnung vor der Gefahr: ' + warnung.toFixed(2)); warnung = h.warn > 0 ? h.warn : 0; vorher = h.aktiv; if (A.hazards.every((x) => x.aktiv)) alle++; assert.equal(!!hazardAt(A, h.x, h.y, 0), h.aktiv); } assert.equal(alle, 0); }
  const S = generateArena({ seed: 4, ebene: 10, players: 1 }), x = S.hazards.map((h) => [h.x, h.y]); updateHazards(S, 1.3); assert.ok(S.hazards.every((h, i) => h.aktiv && (h.x !== x[i][0] || h.y !== x[i][1])));
});
