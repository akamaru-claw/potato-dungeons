// Wie hart sind die Ebenen, vor allem die Bosse, und wie viele Rüstungen fallen? Viele ganze Aufstiege mit Bots, je Ebene ausgewertet.
//   node tools/bosse.mjs [Läufe] [Schwierigkeit] [Kartoffeln] [Modus]        BASIS=build/alt vergleicht mit einer anderen Fassung (Ordner mit shared/)
// Die Bots spielen wie ungeübte Menschen (TRAEGE, FEHLER wie in balance.mjs). OHNE_VERZ=1: Waffen werden nicht verzaubert. PROZESSE=4 rechnet auf vier Kernen.
import path from 'node:path'; import { pathToFileURL, fileURLToPath } from 'node:url'; import { execFile } from 'node:child_process';
const basis = path.resolve(process.env.BASIS || path.join(import.meta.dirname, '..')), lade = (f) => import(pathToFileURL(path.join(basis, f)).href);
const { createWorld, step, campCommand, TURM, GRUPPE } = await lade('shared/sim/world.js'), { botInput, botCampCommands } = await lade('shared/sim/bot.js'), { HELDEN } = await lade('shared/etappe.js');
const misch = (z, q) => { for (const k in q) if (q[k] && typeof q[k] === 'object' && !Array.isArray(q[k])) misch(z[k] = z[k] || {}, q[k]); else z[k] = q[k]; }; if (process.env.TURM) misch(TURM, JSON.parse(process.env.TURM)); if (process.env.GRUPPE) misch(GRUPPE, JSON.parse(process.env.GRUPPE));
const N = +process.argv[2] || 8, D = +(process.argv[3] ?? 1), n = +process.argv[4] || 3, modus = process.argv[5] || 'ueberleben', SAAT = +process.env.SAAT || 0, DT = 1 / 30, TR = Math.round((+(process.env.TRAEGE ?? 0.35)) * 30), FE = +(process.env.FEHLER ?? 0.25), OHNE = process.env.OHNE_VERZ === '1';
let E = {}, wer = {}, ende = {}, siege = 0, dauer = 0; const PR = +process.env.PROZESSE || 1, leer = () => ({ n: 0, zeit: 0, schaden: 0, um: 0, ruest: 0, boss: 0, bn: 0, knapp: 0, geld: 0, helfer: 0 });
if (PR > 1) { // auf mehrere Prozesse verteilen und die Summen zusammenzählen
  const plus = (z, q) => { for (const k in q) if (typeof q[k] === 'object') plus(z[k] = z[k] || {}, q[k]); else z[k] = (z[k] || 0) + q[k]; };
  const teile = await Promise.all(Array.from({ length: PR }, (_, i) => new Promise((ok, nein) => execFile(process.execPath, [fileURLToPath(import.meta.url), String(Math.floor(N / PR) + (i < N % PR ? 1 : 0)), String(D), String(n), modus], { env: { ...process.env, PROZESSE: '', ROH: '1', SAAT: String(SAAT + i * 1000) }, maxBuffer: 1e8 }, (f, aus) => (f ? nein(f) : ok(JSON.parse(aus))))))); const S = { E: {}, wer: {}, ende: {}, siege: 0, dauer: 0 }; for (const t of teile) plus(S, t); ({ E, wer, ende, siege, dauer } = S);
} else for (let r = 0; r < N; r++) {
  const W = createWorld({ seed: 9000 + (r + SAAT) * 131 + n, modus, difficulty: D, players: Array.from({ length: n }, (_, i) => ({ id: i + 1, name: 'T' + i, charId: HELDEN[(i + r) % 3], bot: true })), humans: 1 });
  let e = 0, z = null, lag = new Set(), gesehen = new Set(), t0 = 0; W.messen = (p, d, o) => { const q = E[W.ebene] || (E[W.ebene] = leer()); q.schaden += d / p.maxHp / n; if (W.isBoss) { const k = `${W.ebene}|${o.from ? (o.from.boss ? 'Boss' : 'Helfer') : 'sonst'}${o.art ? ' ' + o.art : ''}`; wer[k] = (wer[k] || 0) + d / p.maxHp / n; } };
  for (let k = 0; W.zeit < 2400 && W.t < 4200 && W.phase !== 'win' && W.phase !== 'lose'; k++) {
    if (W.ebene !== e) { e = W.ebene; z = E[e] || (E[e] = leer()); z.n++; t0 = W.zeit; z.geld += W.players[0].knollen; var bossDa = 0, min = n; }
    for (const p of W.players) {
      for (const g of p.gearQueue) if (!gesehen.has(g.uid)) { gesehen.add(g.uid); z.ruest += 1 / n; }
      if (W.phase === 'camp') { if (k % 6 === 0) for (const c of botCampCommands(W, p)) if (!(OHNE && c.t === 'ench' && c.target === 'w')) campCommand(W, p, c); continue; }
      if (p.downed && !lag.has(p.id)) { lag.add(p.id); z.um++; } else if (!p.downed) lag.delete(p.id);
      const b = p.bi || (p.bi = { mx: 0, my: 0, roll: false, art: [false, false, false, false] }); let q;
      if (TR) { if (k % TR === 0) { for (let i = 0; i < 6; i++) botInput(W, p, b); p.halt = { ...b, art: [...b.art] }; if (FE && W.rng.chance(FE)) { const a = W.rng.angle(), l = W.rng.chance(0.4) ? 0 : 1; p.halt.mx = Math.cos(a) * l; p.halt.my = Math.sin(a) * l; p.halt.roll = false; } } else p.halt = { ...p.halt, roll: false, art: [false, false, false, false] }; q = p.halt; } else { botInput(W, p, b); q = b; }
      p.inputQ.push({ s: k, x: q.mx, y: q.my, dt: DT, r: p.seen.roll + (q.roll ? 1 : 0), a: p.seen.art.map((c, j) => c + (q.art[j] ? 1 : 0)) });
    }
    step(W, DT); W.ev.length = 0;
    if (W.isBoss && W.phase === 'wave') { const b = W.enemies.find((x) => x.boss); if (b && b.spawnT <= 0) { z.boss += DT; if (!bossDa) { bossDa = 1; z.bn++; } z.helfer += (W.enemies.length - 1) * DT; min = Math.min(min, W.players.filter((p) => !p.downed && !p.out).length); } else if (bossDa === 1 && !b) { bossDa = 2; z.knapp += min; } }
    if (W.geschafft && z && !z['f' + r]) { z['f' + r] = 1; z.zeit += W.zeit - t0; }
  }
  if (W.phase === 'win') siege++; else ende[W.ebene] = (ende[W.ebene] || 0) + 1; dauer += W.zeit;
}
if (process.env.ROH) console.log(JSON.stringify({ N, siege, ende, dauer, E, wer }));
else {
  console.log(`${modus}, Stufe ${D}, ${n} Kartoffeln, ${N} Aufstiege: ${siege} Siege, Ende auf ${JSON.stringify(ende)}, im Schnitt ${(dauer / N / 60).toFixed(1)} min in den Ebenen`);
  for (const [e, q] of Object.entries(E)) console.log(`  Ebene ${String(e).padStart(2)}: ${(q.zeit / q.n).toFixed(0).padStart(4)} s, Schaden ${(q.schaden / q.n * 100).toFixed(0).padStart(4)} % der LP je Kopf, umgefallen ${(q.um / q.n).toFixed(1)}, Rüstungen je Kopf ${(q.ruest / q.n).toFixed(1)}, Geld ${(q.geld / q.n).toFixed(0)}${q.bn ? ` | Boss ${(q.boss / q.bn).toFixed(0)} s, Helfer im Schnitt ${(q.helfer / q.boss).toFixed(1)}, ${Object.entries(wer).filter(([k]) => k.startsWith(e + '|')).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => `${k.split('|')[1]} ${(v / q.n * 100).toFixed(0)} %`).join(', ')}` : ''}`);
}
