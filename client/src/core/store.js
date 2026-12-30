// Alles bleibt im Browser: Spitzname, Einstellungen, Fortschritt, angefangener Lauf.
// In der Spielhalle mit der Vorsilbe, die deren „Alles auf diesem Gerät löschen“ schon kennt.
const KEY = __SPIELHALLE__ ? 'potatodungeons.stand' : 'pdn.stand', RUN = __SPIELHALLE__ ? 'potatodungeons.lauf' : 'pdn.lauf', ROOM = __SPIELHALLE__ ? 'potatodungeons.raum' : 'pdn.raum';
const DEF = { name: '', char: 'knolle', art: 'knollenbombe', modus: 'kaempfen', diff: 0, bots: 0, timer: true, seen: 0, set: { q: 'auto', fx: 0.8, mus: 0.45, shake: 1, vib: true, stick: 'links', num: true, fps: false }, pr: { runs: 0, wins: 0, best: 0, kills: 0, beaten: -1 } };
const get = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, put = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const s = get(KEY) || {}; export const st = { ...DEF, ...s, set: { ...DEF.set, ...(s.set || {}) }, pr: { ...DEF.pr, ...(s.pr || {}) } };
// Je Modus: höchste Ebene, schnellster ganzer Aufstieg (Sekunden), Siege. Stände von vor dem Turm: die weiteste Welle zählt als höchste Ebene beim Überleben.
{ const t = s.pr?.turm || {}, leer = { best: 0, zeit: 0, siege: 0 }; st.pr.turm = { kaempfen: { ...leer, ...t.kaempfen }, ueberleben: { ...leer, ...(s.pr?.turm ? t.ueberleben : { best: Math.min(10, s.pr?.best | 0) }) } }; if (!['kaempfen', 'ueberleben'].includes(st.modus)) st.modus = 'kaempfen'; }
const NAMES = ['Knolli', 'Püreline', 'Rösti', 'Gratina', 'Klößchen', 'Krustel', 'Dampfi', 'Puffer', 'Schäli', 'Erdl'];
if (!st.name) st.name = NAMES[Math.floor(Math.random() * NAMES.length)] + ' ' + (10 + Math.floor(Math.random() * 90));
export const save = () => put(KEY, st);
export const run = { get: () => { const r = get(RUN); return r && (r.v === 1 || r.v === 2) && Date.now() - (r.at || 0) < 14 * 864e5 ? r : null; }, set: (r) => put(RUN, r ? { ...r, at: Date.now() } : null) };
export const room = { get: () => { const r = get(ROOM); return r && Date.now() - r.t < 15 * 6e4 ? r : null; }, clear: () => put(ROOM, null), touch: () => { const r = get(ROOM); if (r) put(ROOM, { ...r, t: Date.now() }); } };
/** Nur Spielhalle: Raum mit Zusatz merken (wo man gerade war), damit „Weiterspielen“ nach dem Schließen der Seite zurückfindet. */
export const raumMerken = (r) => put(ROOM, r);
/** Aufstieg verbuchen; sofort aufgegebene (unter 45 s, verloren) zählen nicht. Liefert, was daran neu ist. */
export function book(res, kills) {
  const p = st.pr, t = p.turm[res?.modus]; if (!t || (!res.won && res.time < 45)) return {};
  const out = { best: res.ebene > t.best && t.best > 0, zeit: res.won && (!t.zeit || res.time < t.zeit) ? res.time : 0, alt: t.zeit, diff: res.won && res.difficulty > p.beaten };
  p.runs++; p.kills += kills | 0; t.best = Math.max(t.best, res.ebene);
  if (res.won) { p.wins++; t.siege++; p.beaten = Math.max(p.beaten, res.difficulty); if (out.zeit) t.zeit = res.time; } save(); return out;
}
