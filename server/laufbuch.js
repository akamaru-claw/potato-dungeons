// Laufbuch: je Aufstieg in einem Raum eine Zeile JSON, damit sich eine gespielte Runde hinterher auswerten lässt.
// Nur Spielzahlen: keine Namen, keine Adressen, kein Raumcode. Wer allein spielt, spielt im Browser und taucht hier nicht auf.
import fs from 'node:fs';
import path from 'node:path';

const GROSS = 4e6; // ab 4 MB beginnt eine neue Datei, die vorige bleibt einmal liegen
const rund = (v, n = 0) => +(+v || 0).toFixed(n);
/** Ausrüstung kurz: „mg_3:schaerfe2,echo1“ */
const teil = (id, slots) => id + ':' + (slots || []).map((s) => (s.chosen ? s.chosen + s.level : '-')).join();

export class Laufbuch {
  constructor(ordner, log = console.error) { this.datei = path.join(ordner, 'laeufe.jsonl'); this.log = log; }

  beginne(r) {
    const W = r.W, B = (r.buch = { v: 1, beginn: new Date().toISOString(), modus: W.modus, stufe: W.diff.id, timer: W.timer, leute: W.players.map((p) => ({ id: p.id, held: p.charId, bot: !!p.bot })), ebenen: [] });
    W.messen = (p, d, o) => { const E = B.ebenen.at(-1), P = E && this.von(E, p); if (!P) return; P.schaden += d / p.maxHp; const q = o.from ? (o.from.boss ? 'boss' : o.from.type) + (o.art ? ' ' + o.art : '') : o.art || 'sonst'; E.wer[q] = (E.wer[q] || 0) + d / p.maxHp; };
  }
  von(E, p) { return E.p[p.id] || (E.p[p.id] = { schaden: 0, um: 0, hilft: 0, dmg0: p.dmgDealt, tot0: p.kills, hilf0: p.revivesGiven | 0 }); }

  /** Nach jedem Rechenschritt, solange W.ev noch gefüllt ist. */
  takt(r, dt) {
    const W = r.W, B = r.buch; if (!B) return; let E = B.ebenen.at(-1);
    if (!E || E.e !== W.ebene) { if (E) this.abfahrt(W, E); E = { e: W.ebene, sek: 0, camp: 0, boss: 0, gegner: 0, wer: {}, p: {} }; B.ebenen.push(E); for (const p of W.players) this.von(E, p); }
    if (W.phase === 'camp') E.camp += dt; else if (W.phase === 'wave' && !W.geschafft && W.ankunft <= 0) { E.sek += dt; E.gegner = Math.max(E.gegner, W.enemies.length); if (W.isBoss && W.enemies.some((e) => e.boss && e.spawnT <= 0)) E.boss += dt; }
    for (const e of W.ev) { const p = e[0] === 'down' && W.players.find((q) => q.id === e[1]); if (p) this.von(E, p).um++; }
  }
  /** Stand beim Verlassen einer Ebene: womit geht es weiter, was blieb liegen? */
  abfahrt(W, E) {
    for (const p of W.players) { const P = this.von(E, p); Object.assign(P, { schaden: rund(P.schaden, 2), dmg: rund(p.dmgDealt - P.dmg0), tot: p.kills - P.tot0, hilft: (p.revivesGiven | 0) - P.hilf0, stufe: p.level, lp: p.maxHp, geld: rund(p.knollen), punkte: p.enchPoints, waffen: p.weapons.map((w) => teil(w.def.id, w.slots)), ruest: p.armor ? `${p.armor.tier}/${p.armor.armor}/${teil('', p.armor.slots)}` : '', dinge: p.items.reduce((n, x) => n + x.count, 0), art: p.artifacts.map((a) => a.id) }); if (p.left) P.weg = true; delete P.dmg0; delete P.tot0; delete P.hilf0; }
    E.sek = rund(E.sek); E.camp = rund(E.camp); E.boss = rund(E.boss); E.wer = Object.fromEntries(Object.entries(E.wer).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => [k, rund(v, 2)]));
  }
  /** Aufstieg vorbei. ausgang: 'sieg', 'verloren' oder 'verlassen'. */
  ende(r, ausgang) {
    const B = r.buch, W = r.W; r.buch = null; if (!B || !W) return; const E = B.ebenen.at(-1); if (E) this.abfahrt(W, E); Object.assign(B, { ausgang, ebene: W.ebene, zeit: rund(W.zeit), besiegt: W.kills }); if (B.zeit < 20) return; // nur kurz hineingeschaut
    const zeile = JSON.stringify(B) + '\n'; fs.stat(this.datei, (_, st) => { try { if (st && st.size > GROSS) fs.renameSync(this.datei, this.datei.replace('.jsonl', '-alt.jsonl')); } catch (e) { this.log('laufbuch', e.message); } fs.appendFile(this.datei, zeile, (e) => { if (e) this.log('laufbuch', e.message); }); });
  }
}
