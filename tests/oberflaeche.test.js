// Hänger in der Oberfläche: Aus jeder Lage muss man mit wenigen Tipps auf die nächste Ebene kommen, in beiden Modi. Läuft ohne Browser (tests/buehne.js).
//   LAEUFE=60 node --test tests/oberflaeche.test.js   für die lange Fassung
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Buehne, Uhr, luft } from './buehne.js';
import { Host } from '../server/host.js';
import { makeRng } from '../shared/core/rng.js';
import { abkuerzen, starteEbene } from '../shared/sim/world.js';

const LAEUFE = +process.env.LAEUFE || 6, MODI = ['kaempfen', 'ueberleben'];
const RUESTUNG = () => ({ uid: 700 + Math.floor(Math.random() * 1e6), kind: 'armor', tier: 1, id: 'x', name: 'Robuste Kartoffelschale', color: '#fff', armor: 8, hp: 12, slots: [{ options: ['leben', 'schutz', 'eile'], chosen: null, level: 0 }] });
const start = (b, bots = 0, modus = 'kaempfen') => { b.P.st.bots = bots; b.P.st.modus = modus; b.P.startLokal(); b.bild(5); };
const lage = (b) => `Schirme ${b.bild_() || '–'} (alle: ${[...b.d.querySelectorAll('.schirm')].map((s) => s.classList[1]).join('+')}), ${b.W?.modus} Phase ${b.W?.phase}, Ebene ${b.W?.ebene}, Aufzug ${b.W?.lift.z}, bereit ${b.W?.players.map((p) => +p.ready)}, Karten ${!!b.W?.players[0].levelChoices}, Belohnung ${!!b.W?.players[0].belohnung}, Pause ${b.P.paused}`;
/** Kampf beenden: 'kurz' = alle Gegner weg, der Aufzug kommt wirklich; 'ganz' = gleich zum Zwischenstopp. Niemand stirbt dabei. */
const ebeneEnde = (b, art = 'ganz') => { for (const p of b.W.players) p.hp = p.maxHp; abkuerzen(b.W, art === 'ganz'); };
/** Wartet der Aufzug, laufen alle hin (die Wege prüft raum.test.js, hier geht es um die Oberfläche). */
const zumAufzug = (W) => { if (W?.phase === 'wave' && W.lift.z === 'da') for (const p of W.players) if (!p.left) { p.x = W.arena.aufzug.x; p.y = W.arena.aufzug.y; } };
/** Tippt vernünftig weiter, bis die nächste Ebene läuft (oder der Endschirm steht). */
function durchkommen(b, wo) {
  const e = b.W.ebene; for (let i = 0; i < 60; i++) {
    if (b.name() === 'ende') return i; if (b.W?.phase === 'wave' && b.W.ebene > e && !b.P.paused && !b.schirme().length) return i;
    if (b.W?.phase === 'wave' && b.W.ebene === e && !b.P.paused) { if (!b.W.geschafft) ebeneEnde(b, i % 2 ? 'kurz' : 'ganz'); else zumAufzug(b.W); } b.weiter(); b.bild(28);
  } assert.fail(`HÄNGER ${wo}: ${lage(b)}`);
}

test('Finger liegt auf, während der Zwischenstopp aufgeht: Aufstieg und Fund liegen immer vorn, nichts wird blind gewählt', async () => {
  const b = await Buehne.neu(); let n = 0;
  for (const was of ['karten', 'fund', 'beides', 'lohn']) for (const wo of ['bild', 'rolle']) for (const ab of [-900, -300, -60, 0, 60, 120, 400]) for (const lang of [60, 400, 1200, 2600]) {
    start(b, 0, MODI[n % 2]); const p = b.W.players[0]; if (was === 'karten' || was === 'beides') p.pendingLevels = 1 + (n % 2); if (was === 'fund' || was === 'beides') p.gearQueue.push(RUESTUNG()); n++;
    ebeneEnde(b, 'kurz'); for (let i = 0; i < 300 && b.W.lift.z !== 'da'; i++) b.bild(); zumAufzug(b.W); for (let i = 0; i < 200 && b.W.lift.z !== 'faehrt'; i++) b.bild(); // jetzt noch 1,35 s bis zum Zwischenstopp
    const ende = b.uhr.t + 1350; while (b.uhr.t < ende + ab) b.bild(); const ziel = wo === 'rolle' ? b.d.querySelector('#hud .rolle') : b.d.querySelector('#bild'); b.runter(ziel); b.bild(Math.round(lang / 16.7)); b.hoch(); b.bild(110);
    const soll = was === 'fund' ? 'lager+fund' : was === 'lohn' ? 'lager' : 'lager+karten'; assert.equal(b.bild_(), soll, `${was}, ${wo}, Finger ab ${ab} ms für ${lang} ms: ${lage(b)}`); assert.ok(p.belohnung, 'Belohnung noch offen'); durchkommen(b, `${was}, ${wo}, ${ab}, ${lang}`);
  }
  assert.deepEqual(b.fehler, []); b.schliessen();
});

test('Jede Ebene mit jedem Übergang: Ankunft mit und ohne Tipp auf die Karte, Aufzug, Belohnung, Händler, bis zum Sieg', async () => {
  for (const modus of MODI) {
    const b = await Buehne.neu(); start(b, 1, modus); const gesehen = { karte: 0, laden: 0, lohn: 0, ansage: new Set() };
    for (let e = 1; e <= 12; e++) {
      assert.equal(b.W.ebene, e, lage(b)); const k = b.d.querySelector('#turmkarte'); b.bild(20); assert.ok(!k.hidden && k.textContent.includes('Ebene ' + e), `Ebene ${e}: Turmkarte zeigt sich`); gesehen.karte++;
      if (e % 2) { b.runter(); b.bild(2); b.hoch(); b.bild(40); assert.ok(k.hidden, 'ein Tipp blendet die Karte aus'); assert.ok(b.W.ankunft < 1.1, 'und der Aufzug kommt gleich an'); }
      for (let i = 0; i < 260 && b.W.ankunft > 0; i++) b.bild(); b.bild(40); assert.ok(k.hidden, `Ebene ${e}: Karte verschwindet von selbst`); gesehen.ansage.add(b.d.querySelector('#ansage').textContent); const text = b.d.querySelector('#hud .welle').textContent; assert.match(text, new RegExp(`Ebene ${e} von 12`)); if (![4, 8, 12].includes(e)) assert.match(text, modus === 'kaempfen' ? /Welle 1\/\d · noch \d+/ : /\d\d$/);
      ebeneEnde(b, 'kurz'); if (e === 12) break; b.bild(30); assert.match(b.d.querySelector('#hud .welle').textContent, /Zum Aufzug!/); for (let i = 0; i < 200 && b.W.lift.z !== 'da'; i++) b.bild(); b.bild(60); assert.equal(b.W.phase, 'wave', 'der Aufzug wartet auf mich'); zumAufzug(b.W); for (let i = 0; i < 200 && b.W.phase === 'wave'; i++) b.bild(); b.bild(20); assert.ok(b.schirme().some((s) => s.classList.contains('lager')), lage(b));
      if (e % 3 === 0) { for (let i = 0; i < 9 && b.name() !== 'lager'; i++) { b.weiter(); b.bild(28); } b.tipp(b.knopf(e % 2 ? 'Ausrüstung' : 'Werte')); assert.match(b.oben().querySelector('footer').textContent, /Zuerst die Belohnung/, 'auf anderen Reitern führt der Hauptknopf zur Belohnung'); }
      for (let i = 0; i < 40 && b.W.phase === 'camp'; i++) { const t = b.oben().dataset.tab; if (t === 'lohn') gesehen.lohn++; if (t === 'laden') gesehen.laden++; b.weiter(); b.bild(28); } assert.equal(b.W.phase, 'wave', lage(b));
    }
    for (let i = 0; i < 400 && b.name() !== 'ende'; i++) b.bild(); assert.equal(b.name(), 'ende'); assert.match(b.oben().textContent, /Der Turm ist frei!/); assert.equal(b.P.st.pr.turm[modus].best, 12); assert.ok(b.P.st.pr.turm[modus].zeit > 0); assert.equal(b.P.st.pr.turm[modus === 'kaempfen' ? 'ueberleben' : 'kaempfen'].best, 0, 'Rekorde je Modus getrennt');
    assert.equal(gesehen.karte, 12); assert.ok(gesehen.laden >= 11 && gesehen.lohn >= 11, JSON.stringify(gesehen)); assert.ok(gesehen.ansage.size >= 9, 'jeder Raum sagt seinen Namen'); assert.deepEqual(b.fehler, []); b.schliessen();
  }
});

test('Menü: Moduswahl, zurück, Weiterspielen mit neuem und altem Spielstand', async () => {
  let b = await Buehne.neu(); b.tipp(b.knopf('Spielen')); assert.equal(b.name(), 'modus'); assert.equal(b.oben().querySelectorAll('.modkarte').length, 2); await b.zurueck(); assert.equal(b.name(), 'start'); b.tipp(b.knopf('Spielen')); b.tipp(b.knopf('Überleben')); assert.equal(b.name(), 'wahl'); assert.match(b.oben().textContent, /Überleben/); await b.zurueck(); assert.equal(b.name(), 'modus'); b.tipp(b.knopf('Kämpfen')); b.tipp(b.knopf('Ab in den Turm')); b.bild(5); assert.equal(b.W.modus, 'kaempfen'); assert.equal(b.W.ebene, 1);
  durchkommen(b, 'Menü'); b.taste('Escape'); b.tipp(b.knopf('Turmkarte')); assert.equal(b.name(), 'turmkarte'); await b.zurueck(); assert.equal(b.name(), 'pause'); const s = b.speicher(); b.schliessen(); b = await Buehne.neu({ speicher: s, uhr: b.uhr }); assert.match(b.knopf('Weiterspielen').textContent, /Kämpfen, Ebene 2: Vorratsgang/); b.tipp(b.knopf('Weiterspielen')); b.bild(5); assert.equal(b.W.ebene, 2); b.schliessen();
  const alt = JSON.parse(fs.readFileSync(new URL('./altstand.json', import.meta.url), 'utf8')); for (const [k, text, e] of [['lager5', /Überleben, nach Ebene 5/, 5], ['welle4', /Überleben, Ebene 4: Gärkeller/, 4]]) { const c = await Buehne.neu({ speicher: { 'pdn.lauf': JSON.stringify({ ...alt[k], at: b.uhr.jetzt() }), 'pdn.stand': JSON.stringify({ name: 'Alt', pr: { runs: 9, wins: 1, best: 10, kills: 5, beaten: 0 } }) }, uhr: b.uhr }); assert.equal(c.P.st.pr.turm.ueberleben.best, 10); assert.match(c.knopf('Weiterspielen').textContent, text); c.tipp(c.knopf('Weiterspielen')); c.bild(30); assert.equal(c.W.ebene, e); assert.equal(c.W.modus, 'ueberleben'); if (k === 'lager5') assert.ok(c.schirme().some((x) => x.classList.contains('lager'))); durchkommen(c, 'alter Stand ' + k); assert.deepEqual(c.fehler, []); c.schliessen(); }
});

test('Waffen verzaubern in einem gewöhnlichen Aufstieg, nur angetippt und ohne Testwaffen', async () => {
  // Bis zum 27.12.2026 stand hier „eine Verzauberung wählen“, aber nichts zum Antippen. Alle anderen Prüfungen benutzten Waffen mit fertiger Auswahl und merkten es nicht.
  for (const modus of MODI) {
    const b = await Buehne.neu(); start(b, 0, modus); const p = () => b.W.players[0]; let verzaubert = 0;
    for (let e = 1; e <= 5; e++) {
      ebeneEnde(b); b.bild(20); for (let i = 0; i < 9 && (b.name() !== 'lager' || p().belohnung); i++) { b.weiter(); b.bild(28); } assert.ok(p().laden && p().shop.length === 6, 'der Händler ist nach jeder Ebene da'); assert.ok(b.knopf('Händler'), 'und hat einen Reiter');
      p().knollen = 400; p().priv++; b.bild(3); b.tipp(b.knopf('Händler')); for (let i = 0; i < 6; i++) { const k = b.oben().querySelector('.laden-sp .preis:not([disabled])'); if (!k) break; b.tipp(k); b.bild(3); }
      b.tipp(b.knopf('Ausrüstung')); b.bild(5); const vorher = p().enchPoints; assert.ok(vorher > 0);
      for (let i = 0; i < 12 && p().enchPoints > 0; i++) { // Waffe für Waffe: erst leere Fassungen, dann steigern
        for (const q of p().weapons) for (const [k, s] of q.slots.entries()) { const platz = b.oben().querySelectorAll('.platz[role=tab]')[p().weapons.indexOf(q)]; b.tipp(platz); b.bild(3); const F = b.oben().querySelectorAll('.waffen-sp .detail')[0].querySelectorAll('.fassung')[k]; if (!s.chosen) { const Z = [...F.querySelectorAll('.zauber')]; assert.equal(Z.length, 3, `${q.def.name}, Fassung ${k + 1}: drei Verzauberungen zur Wahl`); assert.ok(Z.every((z) => z.querySelector('b').textContent && z.querySelector('small').textContent)); if (p().enchPoints > 0) { const n = p().enchPoints; b.tipp(Z[i % 3]); b.bild(3); assert.ok(s.chosen, 'ein Tipp genügt'); assert.equal(p().enchPoints, n - 1); verzaubert++; } } else { const st = F.querySelector('.knopf:not([disabled])'); if (st) { const l = s.level; b.tipp(st); b.bild(3); assert.equal(s.level, l + 1); } } }
        if (![...b.oben().querySelectorAll('.waffen-sp .detail .zauber:not([disabled]), .waffen-sp .detail .fassung .knopf:not([disabled])')].length) break;
      }
      const s = b.P.W.players[0].weapons.map((w) => w.slots.map((x) => x.chosen + x.level)); durchkommen(b, 'nach dem Verzaubern'); assert.deepEqual(p().weapons.map((w) => w.slots.map((x) => x.chosen + x.level)), s, 'bleibt in der nächsten Ebene erhalten');
    }
    assert.ok(verzaubert >= 4, `${verzaubert} Verzauberungen auf ${p().weapons.length} Waffen`); assert.deepEqual(b.fehler, []); b.schliessen();
  }
});

/** Zwei Fenster in einem Raum, mit gemeinsamer Uhr. Liefert a (Gastgeber), c (Gast), den Raum und vor(n) für n Bilder. */
async function zuZweit(vorStart = () => {}) {
  const uhr = new Uhr(), log = [], alle = [], host = new Host({ log: (...a) => log.push(a.map(String).join(' ')) }); Date.now = () => uhr.jetzt(); clearInterval(host.loop); clearInterval(host.sweep); let takt = 0;
  const vor = (n = 1) => { for (let i = 0; i < n; i++) { uhr.vor(1000 / 60); if (++takt % 2 === 0) for (const q of host.rooms.values()) if (q.state === 'game' && q.W && !q.paused) host.tickRoom(q, 1 / 30); for (const b of alle) b.nurBild(1 / 60); } }, bis = async (fn, n = 60) => { for (let i = 0; i < n && !fn(); i++) { vor(3); await luft(); } return fn(); };
  const a = await Buehne.neu({ uhr, host }); alle.push(a); a.tipp(a.knopf('Mit Freunden'), 60, vor); a.tipp(a.knopf('Raum öffnen'), 60, vor); await bis(() => a.P.room && a.name() === 'raum'); const code = a.P.room.code, c = await Buehne.neu({ uhr, host, adresse: '?r=' + code }); alle.push(c); await bis(() => c.name() === 'raum');
  const tipp = async (b, text) => { const z = b.knopf(text); assert.ok(z, `„${text}“ fehlt: ${b.bild_()}`); b.tipp(z, 60, vor); for (let i = 0; i < 6; i++) { vor(4); await luft(); } }; await vorStart({ a, c, tipp }); await tipp(c, 'Ich bin bereit'); await tipp(a, 'Ab in den Turm'); await bis(() => a.P.net?.latest && c.P.net?.latest); return { a, c, raum: host.rooms.get(code), vor, bis, tipp, log, zu() { a.schliessen(); c.schliessen(); host.stop(); } };
}

test('Timer zwischen den Ebenen: Der Gastgeber schaltet ihn im Raum aus, dann wartet das Spiel auf alle; er kann auch ohne die anderen weiter', async () => {
  const echt = Date.now; try {
    let q = await zuZweit(async ({ a, c, tipp }) => { assert.match(c.oben().textContent, /Nach 100 Sekunden geht es von selbst weiter/); assert.ok(!c.knopf('Ohne Timer'), 'nur der Gastgeber stellt um'); await tipp(a, 'Ohne Timer'); assert.match(a.oben().textContent, /wenn alle bereit sind/); assert.match(c.oben().textContent, /Es geht erst weiter, wenn alle bereit sind/, 'der Gast sieht es auch'); }); let { a, c, raum } = q;
    assert.equal(raum.W.timed, false); assert.equal(a.P.st.timer, false, 'bleibt für den nächsten Raum gemerkt'); const lager = async () => { for (const p of raum.W.players) { p.pendingLevels = 0; p.gearQueue.length = 0; } abkuerzen(raum.W, true); for (const p of raum.W.players) { p.levelChoices = null; p.pendingLevels = 0; p.gearQueue.length = 0; p.priv++; } await q.bis(() => a.name() === 'lager' && c.name() === 'lager'); };
    await lager(); assert.ok(a.oben().querySelector('.uhr').hidden, 'keine Uhr zu sehen'); q.vor(60 * 130); await luft(); assert.equal(raum.W.phase, 'camp', 'nach mehr als zwei Minuten noch da'); await q.tipp(a, 'Lieber ein zweiter'); assert.ok(!a.knopf('Ohne die anderen weiter'), 'erst wenn er selbst fertig ist'); await q.tipp(a, 'Weiter nach oben'); assert.ok(a.knopf('Warte auf 1')); assert.ok(!c.knopf('Ohne die anderen weiter'));
    const gast = raum.W.players.find((p) => p.id === c.P.conn.id), punkte = gast.enchPoints; await q.tipp(a, 'Ohne die anderen weiter'); assert.equal(a.name(), 'frage'); await q.tipp(a, 'Abbrechen'); assert.equal(raum.W.phase, 'camp'); await q.tipp(a, 'Ohne die anderen weiter'); await q.tipp(a, 'Weiter'); assert.equal(raum.W.phase, 'wave'); assert.equal(raum.W.ebene, 2); assert.equal(gast.enchPoints, punkte + 1, 'offene Belohnung wird zum Punkt'); await q.bis(() => !a.schirme().length && !c.schirme().length); assert.equal(c.bild_(), '');
    await lager(); c.P.conn.send({ t: 'cmd', c: { t: 'los' } }); q.vor(30); await luft(); assert.equal(raum.W.phase, 'camp', 'ein Gast kann das nicht auslösen'); for (const b of [a, c]) { await q.tipp(b, 'Lieber ein zweiter'); await q.tipp(b, 'Weiter nach oben'); } await q.bis(() => raum.W.phase === 'wave'); assert.equal(raum.W.ebene, 3, 'alle bereit: geht sofort weiter'); assert.deepEqual([...a.fehler, ...c.fehler, ...q.log], []); q.zu();
    q = await zuZweit(); ({ a, c, raum } = q); assert.equal(raum.W.timed, true); await lager(); assert.ok(!a.oben().querySelector('.uhr').hidden); assert.match(a.oben().querySelector('.uhr').textContent, /^(9\d|100) s$/); await q.tipp(a, 'Lieber ein zweiter'); await q.tipp(a, 'Weiter nach oben'); assert.ok(!a.knopf('Ohne die anderen weiter'), 'mit Timer unnötig'); q.vor(60 * 105); await luft(); assert.equal(raum.W.ebene, 2, 'der Timer fährt weiter'); assert.deepEqual([...a.fehler, ...c.fehler, ...q.log], []); q.zu();
  } finally { Date.now = echt; }
});

for (const modus of MODI) test(`Zufälliges Tippen, Zurück, Esc, App-Wechsel und Neuladen (${modus}): es geht immer weiter`, async () => {
  for (let lauf = 0; lauf < LAEUFE; lauf++) {
    const r = makeRng(4242 + lauf * 97 + (modus === 'kaempfen' ? 0 : 7)); let b = await Buehne.neu(); start(b, r.int(0, 2), modus); const spur = [];
    for (let k = 0; k < 90; k++) {
      const x = r.next(); let was = '';
      if (b.P.mode !== 'lokal') { if (b.name() === 'ende') b.tipp(b.knopf('Nochmal')); else start(b, r.int(0, 2), modus); b.bild(5); was = 'neuer Aufstieg'; }
      else if (x < 0.3) { const l = b.knoepfe().filter((e) => !/beenden|Beenden/.test(e.textContent)); const z = l.length ? r.pick(l) : null; was = 'Tipp ' + (z?.getAttribute('aria-label') || z?.textContent || '–').slice(0, 24); b.tipp(z, r.range(20, 260)); }
      else if (x < 0.45) { was = 'Finger'; b.runter(r.chance(0.5) ? undefined : r.pick(b.knoepfe()) || undefined); b.bild(r.int(1, 130)); b.hoch(); }
      else if (x < 0.52) { was = 'Zurück'; await b.zurueck(); }
      else if (x < 0.58) { was = 'Esc'; b.taste('Escape'); }
      else if (x < 0.63) { was = 'App-Wechsel'; b.versteckt(true); b.versteckt(false); }
      else if (x < 0.66) { was = 'Neuladen'; const s = b.speicher(), W = b.W; b.schliessen(); assert.deepEqual(b.fehler, [], spur.slice(-8).join(' → ')); b = await Buehne.neu({ speicher: s, uhr: b.uhr }); const z = b.knopf('Weiterspielen'); if (W && ['wave', 'camp'].includes(W.phase)) assert.ok(z, 'Weiterspielen fehlt nach dem Neuladen: ' + lage(b)); if (z) b.tipp(z); }
      else if (x < 0.8) { was = 'Ebene endet'; const p = b.W?.players[0]; if (b.W?.phase === 'wave' && !b.W.geschafft) { if (r.chance(0.6)) p.pendingLevels += r.int(1, 2); if (r.chance(0.3)) p.gearQueue.push(RUESTUNG()); p.knollen += r.int(0, 120); if (r.chance(0.4)) p.enchPoints += 2; ebeneEnde(b, r.chance(0.5) ? 'ganz' : 'kurz'); } else zumAufzug(b.W); }
      else if (x < 0.83 && b.W?.phase === 'wave' && b.W.players.length > 1) { was = 'umgefallen'; const p = b.W.players[0]; p.hp = 0; p.downed = true; p.downT = 30; }
      else { was = 'warten'; b.bild(r.int(1, 90)); }
      spur.push(was);
      if (k % 6 === 5 && b.P.mode === 'lokal' && ['wave', 'camp'].includes(b.W.phase)) { durchkommen(b, `Lauf ${lauf}, Schritt ${k}: ${spur.slice(-9).join(' → ')}`); if (r.chance(0.1) && b.W) { starteEbene(b.W, r.int(9, 12)); b.bild(3); } }
    }
    assert.deepEqual(b.fehler, [], `Lauf ${lauf}: ${spur.slice(-8).join(' → ')}`); b.schliessen();
  }
});

for (const modus of MODI) test(`Zu zweit online, beide tippen durcheinander (${modus}): beide kommen weiter`, async () => {
  const echt = Date.now, uhr = new Uhr(); Date.now = () => uhr.jetzt();
  try {
    for (let lauf = 0; lauf < Math.ceil(LAEUFE / 3); lauf++) {
      const r = makeRng(777 + lauf * 31 + (modus === 'kaempfen' ? 0 : 5)), log = [], host = new Host({ log: (...a) => log.push(a.map(String).join(' ')) }); clearInterval(host.loop); clearInterval(host.sweep); const alle = []; let takt = 0;
      const vor = (n = 1) => { for (let i = 0; i < n; i++) { uhr.vor(1000 / 60); if (++takt % 2 === 0) for (const q of host.rooms.values()) if (q.state === 'game' && q.W && !q.paused) host.tickRoom(q, 1 / 30); for (const b of alle) b.nurBild(1 / 60); } };
      const a = await Buehne.neu({ uhr, host }); alle.push(a); a.tipp(a.knopf('Mit Freunden'), 60, vor); a.tipp(a.knopf('Raum öffnen'), 60, vor); for (let i = 0; i < 40 && !a.P.room; i++) { vor(3); await luft(); } const code = a.P.room.code; if (r.chance(0.6)) a.tipp(a.knopf('Bot dazu'), 60, vor); vor(10); await luft(); a.tipp(a.knopf(modus === 'kaempfen' ? 'Kämpfen' : 'Überleben'), 60, vor); vor(10);
      const c = await Buehne.neu({ uhr, host, adresse: '?r=' + code }); alle.push(c); for (let i = 0; i < 40 && c.name() !== 'raum'; i++) { vor(3); await luft(); } assert.match(c.oben().textContent, modus === 'kaempfen' ? /Besiege alle Wellen/ : /Halte durch/, 'der Gast sieht den Modus'); c.tipp(c.knopf('Ich bin bereit'), 60, vor); vor(20); a.tipp(a.knopf('Ab in den Turm'), 60, vor); for (let i = 0; i < 40 && !(a.P.net?.latest && c.P.net?.latest); i++) { vor(3); await luft(); }
      const raum = host.rooms.get(code), wo = () => `Raum ${raum.W?.phase} Ebene ${raum.W?.ebene} Aufzug ${raum.W?.lift.z} bereit ${raum.W?.players.map((p) => +p.ready)} Karten ${raum.W?.players.map((p) => +!!p.levelChoices)} Belohnung ${raum.W?.players.map((p) => +!!p.belohnung)}; A ${a.bild_() || '–'}, C ${c.bild_() || '–'}`; assert.ok(raum.W, 'Aufstieg startet: ' + wo()); assert.equal(raum.W.modus, modus); const spur = [];
      const heil = () => { for (const p of raum.W.players) if (!p.downed) p.hp = p.maxHp; };
      for (let k = 0; k < 60; k++) {
        const b = r.pick(alle), wer = b === a ? 'A' : 'C', x = r.next(); let was = ''; heil();
        if (x < 0.34) { const l = b.knoepfe().filter((e) => !/Verlassen|verlassen|Beenden/.test(e.textContent + e.getAttribute('aria-label'))), z = l.length ? r.pick(l) : null; was = 'Tipp ' + (z?.getAttribute('aria-label') || z?.textContent || '–').slice(0, 20); b.tipp(z, r.range(20, 260), vor); }
        else if (x < 0.5) { was = 'Finger'; b.runter(r.chance(0.5) ? undefined : r.pick(b.knoepfe()) || undefined); vor(r.int(1, 120)); b.hoch(); vor(2); }
        else if (x < 0.6) { was = 'Esc'; b.taste('Escape'); vor(3); }
        else if (x < 0.66) { was = 'Abriss'; b.P.conn?.ws.close(1006); vor(200); await luft(); }
        else if (x < 0.7) { was = 'umgefallen'; const p = raum.W?.players.find((q) => q.id === b.P.conn?.id); if (raum.W?.phase === 'wave' && p && raum.W.players.some((q) => q !== p && !q.downed && !q.out)) { p.hp = 0; p.downed = true; p.downT = 3; } vor(r.int(1, 200)); }
        else { was = 'Ebene endet'; if (raum.W?.phase === 'wave' && !raum.W.geschafft) { for (const p of raum.W.players) { if (!p.bot && r.chance(0.6)) p.pendingLevels += r.int(1, 2); if (!p.bot && r.chance(0.25)) p.gearQueue.push(RUESTUNG()); } abkuerzen(raum.W, r.chance(0.4)); } else if (r.chance(0.5)) zumAufzug(raum.W); vor(r.int(1, 90)); }
        spur.push(wer + ' ' + was); if (raum.W && raum.W.ebene >= 10) starteEbene(raum.W, 2);
        if (k % 5 === 4) {
          const e = raum.W.ebene; let i = 0;
          for (; i < 70 && !(raum.W.phase === 'wave' && raum.W.ebene > e && alle.every((q) => !q.schirme().length)); i++) { heil(); if (raum.W.phase === 'wave' && raum.W.ebene === e && !raum.paused) { if (!raum.W.geschafft) abkuerzen(raum.W, i % 2 === 0); else zumAufzug(raum.W); } raum.W.campTime = Math.max(raum.W.campTime, 50); /* die Uhr darf den Hänger nicht verdecken */ for (const q of alle) { q.weiter(vor); await luft(); } vor(24); }
          assert.ok(i < 70, `HÄNGER zu zweit, Lauf ${lauf}, Schritt ${k}: ${wo()} nach ${spur.slice(-9).join(' → ')}`);
        }
      }
      assert.deepEqual([...a.fehler, ...c.fehler, ...log], [], `Lauf ${lauf}: ${spur.slice(-8).join(' → ')}`); a.schliessen(); c.schliessen(); host.stop();
    }
  } finally { Date.now = echt; }
});
