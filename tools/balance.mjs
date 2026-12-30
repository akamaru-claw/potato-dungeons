// Siegquoten je Modus, Gruppengröße und Schwierigkeit, viele Aufstiege mit Bots.
//   node tools/balance.mjs [Läufe] [Schwierigkeiten 0,1,2] [Größen 1,2,6] [Modi kaempfen,ueberleben]      EBENEN=1 zeigt jede Ebene einzeln (Dauer, Schaden in % der LP, Stufe, Knollen), EBENEN=2 auch, wer trifft
// Die Bots nehmen immer die erste Karte und das Teuerste. Die Zahlen taugen zum Vergleichen, nicht als Vorhersage für Menschen.
import { createWorld, step, campCommand, TURM, GRUPPE } from '../shared/sim/world.js'; import { botInput, botCampCommands } from '../shared/sim/bot.js'; import { HELDEN } from '../shared/etappe.js';
// TRAEGE=0.35 FEHLER=0.25: entscheidet nur alle 0,35 s neu und läuft in einem Viertel der Fälle irgendwohin oder bleibt stehen, wie ein ungeübter Mensch
const TR = Math.round((+process.env.TRAEGE || 0) * 30), FE = +process.env.FEHLER || 0;
const N = +process.argv[2] || 30, L = (i, d) => (process.argv[i] || d).split(','), Ds = L(3, '0,1').map(Number), Ns = L(4, '1,2,3,4,5,6').map(Number), Ms = L(5, 'kaempfen,ueberleben'), DT = 1 / 30;
const misch = (z, q) => { for (const k in q) if (q[k] && typeof q[k] === 'object' && !Array.isArray(q[k])) misch(z[k], q[k]); else z[k] = q[k]; }; if (process.env.TURM) misch(TURM, JSON.parse(process.env.TURM)); if (process.env.GRUPPE) misch(GRUPPE, JSON.parse(process.env.GRUPPE));
let WER = {};
export function lauf(modus, n, D, seed, je = null) {
  const W = createWorld({ seed, modus, difficulty: D, players: Array.from({ length: n }, (_, i) => ({ id: i + 1, name: 'T' + i, charId: HELDEN[(i + seed) % 3], bot: true })), humans: 1 });
  if (je) W.messen = (p, d, o) => { const k = `${W.ebene}|${o.from ? (o.from.boss ? 'Boss' : o.from.type) + (o.from.elite ? '*' : '') : ''}${o.art ? ' ' + o.art : ''}`; WER[k] = (WER[k] || 0) + d / p.maxHp / n; };
  let e = 0, t0 = 0, dm = 0;
  for (let k = 0; W.zeit < 2400 && W.t < 4000 && W.phase !== 'win' && W.phase !== 'lose'; k++) {
    if (je && W.ebene !== e) { if (e) je(e, W.zeit - t0, W.players.reduce((a, p) => a + p.dmgTaken, 0) - dm, W); e = W.ebene; t0 = W.zeit; dm = W.players.reduce((a, p) => a + p.dmgTaken, 0); }
    for (const p of W.players) {
      if (W.phase === 'camp') { if (k % 6 === 0) for (const c of botCampCommands(W, p)) campCommand(W, p, c); continue; }
      let b = p.bi || (p.bi = { mx: 0, my: 0, roll: false, art: [false, false, false, false] });
      if (TR) { if (k % TR === 0) { for (let i = 0; i < 6; i++) botInput(W, p, b); p.halt = { ...b, art: [...b.art] }; if (FE && W.rng.chance(FE)) { const a = W.rng.angle(), l = W.rng.chance(0.4) ? 0 : 1; p.halt.mx = Math.cos(a) * l; p.halt.my = Math.sin(a) * l; p.halt.roll = false; } } else p.halt = { ...p.halt, roll: false, art: [false, false, false, false] }; b = p.halt; } else if (k % 2 === 0) botInput(W, p, b); else { b.roll = false; b.art.fill(false); }
      p.inputQ.push({ s: k, x: b.mx, y: b.my, dt: DT, r: p.seen.roll + (b.roll ? 1 : 0), a: p.seen.art.map((c, j) => c + (b.art[j] ? 1 : 0)) });
    }
    step(W, DT); W.ev.length = 0;
  }
  if (je && e) je(e, W.zeit - t0, W.players.reduce((a, p) => a + p.dmgTaken, 0) - dm, W); return W;
}
if (process.argv[1]?.endsWith('balance.mjs')) for (const m of Ms) for (const D of Ds) for (const n of Ns) {
  let w = 0, t = 0, haenger = 0, lvl = 0, tw = 0; const tod = {}, E = {}; WER = {};
  for (let r = 0; r < N; r++) {
    const W = lauf(m, n, D, 5000 * n + r * 77 + 1, (e, s, d, W) => { const q = (E[e] = E[e] || { s: 0, d: 0, n: 0, l: 0, k: 0 }); q.s += s; q.d += d / n / (W.players[0].maxHp || 1); q.n++; q.l += W.players[0].level; q.k += W.players[0].knollen; });
    if (W.phase === 'win') { w++; tw += W.zeit; } else { if (W.phase !== 'lose') haenger++; tod[W.ebene] = (tod[W.ebene] || 0) + 1; } t += W.zeit; lvl += W.players[0].level / W.ebene;
  }
  const q = w / N, f = 1.96 * Math.sqrt(q * (1 - q) / N);
  console.log(`${m.padEnd(10)} Stufe ${D}, ${n} Kartoffel${n > 1 ? 'n' : ' '}: ${(q * 100).toFixed(0).padStart(3)} % Siege (±${(f * 100).toFixed(0)}), Ende auf Ebene ${Object.entries(tod).map(([k, v]) => `${k}:${v}`).join(' ') || '–'}, Kampfzeit ganzer Aufstieg ${w ? (tw / w / 60).toFixed(1) : '–'} min, Stufen je Ebene ${(lvl / N).toFixed(2)}${haenger ? `, HÄNGER ${haenger}` : ''}`);
  if (process.env.EBENEN) console.log('   ' + Object.entries(E).map(([e, q]) => `${e}: ${(q.s / q.n).toFixed(0)}s ${(q.d / q.n * 100).toFixed(0)}% L${(q.l / q.n).toFixed(1)} K${(q.k / q.n).toFixed(0)}`).join(' | '));
  if (process.env.EBENEN > 1) for (const e of Object.keys(E)) console.log(`   ${e}: ` + Object.entries(WER).filter(([k]) => k.startsWith(e + '|')).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k.split('|')[1].trim()} ${(v / E[e].n * 100).toFixed(0)}%`).join(', '));
}
