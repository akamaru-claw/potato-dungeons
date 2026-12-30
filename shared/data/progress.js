// Fortschritt (Läufe, Freischaltungen) – gemeinsam für Browser und Server.
// Mit Spitznamen führt der Server Buch (lib/pdprogress.js), der Browser hält nur eine Kopie;
// ohne Spitznamen bleibt alles im Browser.

import { CHARACTERS } from './characters.js';
import { BIOMES } from './biomes.js';

const COUNTERS = { runs: 1e6, wins: 1e6, kills: 1e8, bestWave: 20, playtime: 1e9, mpRuns: 1e6 };

export const newProgress = () => ({
  runs: 0, wins: 0, kills: 0, bestWave: 0, playtime: 0, totalKnollen: 0,
  unlockedChars: ['knolle', 'pommes', 'suess'], unlockedBiomes: ['keller'], bossesKilled: [], difficultyBeaten: {}, mpRuns: 0,
});

/** Nur bekannte Felder mit gültigen Werten übernehmen (kommt vom Browser). */
export function cleanProgress(x) {
  const out = newProgress();
  if (!x || typeof x !== 'object') return out;
  for (const k in COUNTERS) { const v = Math.floor(Number(x[k])); if (Number.isFinite(v)) out[k] = Math.max(0, Math.min(COUNTERS[k], v)); }
  const ids = (list, table, base) => [...new Set([...base, ...(Array.isArray(list) ? list : []).filter((id) => typeof id === 'string' && Object.hasOwn(table, id))])];
  out.unlockedChars = ids(x.unlockedChars, CHARACTERS, out.unlockedChars);
  out.unlockedBiomes = ids(x.unlockedBiomes, BIOMES, out.unlockedBiomes);
  out.bossesKilled = ids(x.bossesKilled, BIOMES, []);
  const db = x.difficultyBeaten && typeof x.difficultyBeaten === 'object' ? x.difficultyBeaten : {};
  for (const b in BIOMES) if (Number.isInteger(db[b]) && db[b] >= 0 && db[b] <= 4) out.difficultyBeaten[b] = db[b];
  return out;
}

/** Zwei Stände zusammenführen: Freischaltungen vereinen, Zähler nehmen den höheren Wert (nichts geht verloren, nichts zählt doppelt). */
export function mergeProgress(a, b) {
  const x = cleanProgress(a), y = cleanProgress(b);
  for (const k in COUNTERS) x[k] = Math.max(x[k], y[k]);
  for (const k of ['unlockedChars', 'unlockedBiomes', 'bossesKilled']) x[k] = [...new Set([...x[k], ...y[k]])];
  for (const k in y.difficultyBeaten) x.difficultyBeaten[k] = Math.max(x.difficultyBeaten[k] ?? -1, y.difficultyBeaten[k]);
  return x;
}

/** Einen Lauf verbuchen (ändert pr); liefert die neuen Freischaltungen. Texte dazu: UNLOCK_TEXT in core/storage.js. */
export function applyRun(pr, sum) {
  const fresh = [];
  pr.runs++; pr.kills += sum.kills || 0; pr.playtime += sum.time || 0;
  if (sum.players && sum.players.length > 1) pr.mpRuns++;
  if (sum.wave > pr.bestWave) pr.bestWave = sum.wave;
  const unlockChar = (c) => { if (c && !pr.unlockedChars.includes(c)) { pr.unlockedChars.push(c); fresh.push({ kind: 'char', id: c }); } };
  const unlockBiome = (b) => { if (b && !pr.unlockedBiomes.includes(b)) { pr.unlockedBiomes.push(b); fresh.push({ kind: 'biome', id: b }); } };
  if (sum.wave >= 10) unlockChar('chips');
  if (pr.kills >= 400) unlockChar('frost');
  if (pr.runs >= 3) unlockChar('regenbogen');
  if (pr.mpRuns >= 1) unlockChar('golden');
  if (sum.won) {
    pr.wins++;
    const b = BIOMES[sum.biomeId];
    if (b && b.reward) { unlockBiome(b.reward.biome); unlockChar(b.reward.char); }
    if (!pr.bossesKilled.includes(sum.biomeId)) pr.bossesKilled.push(sum.biomeId);
    pr.difficultyBeaten[sum.biomeId] = Math.max(pr.difficultyBeaten[sum.biomeId] ?? -1, sum.difficulty);
  }
  return fresh;
}
