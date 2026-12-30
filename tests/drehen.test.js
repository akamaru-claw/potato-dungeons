// Querformat in der Spielhalle, ohne Browser: Drehen setzt nichts zurück, und mit eingeschalteter Drehsperre hilft „Quer spielen“ (client/src/ui/drehen.js).
// Wie es aussieht, prüft tools/halle-schirme.mjs --ansicht=quer, echtes Drehen im Browser tools/halle-drehen.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Buehne, Uhr, luft } from './buehne.js';
import { Nachbau } from '../tools/halle-nachbau.mjs';
import { lage, haltung } from '../client/src/core/lage.js';
import { createWorld, saveRun } from '../shared/sim/world.js';

/** Richtung, in der oben ist (Handyachsen: x nach rechts, y zur Oberkante, z aus dem Bild heraus) → Winkel, die der Sensor dafür meldet. */
const sensor = (x, y, z) => { const n = Math.hypot(x, y, z), b = Math.asin(y / n), g = Math.atan2(-x / n, z / n); /* gamma geht nur von -90 bis 90: Schaut das Bild nach unten, kippt beta über 90 Grad */ return Math.abs(g) <= Math.PI / 2 ? [b * 180 / Math.PI, g * 180 / Math.PI] : [180 - b * 180 / Math.PI, (g > 0 ? g - Math.PI : g + Math.PI) * 180 / Math.PI]; };

test('Lage: aufrecht, quer nach links und rechts, auf dem Kopf, flach auf dem Tisch, auch nach hinten und über Kopf geneigt', () => {
  for (const neig of [0, 20, 45, 65, 100]) { const r = neig * Math.PI / 180, oben = Math.cos(r), raus = Math.sin(r), nah = (a, b, was) => assert.ok(a != null && Math.abs(((a - b) % 360 + 540) % 360 - 180) < 1, `${was}, ${neig}° geneigt: ${a}`); if (Math.abs(oben) < 0.36) { assert.equal(lage(...sensor(oben, 0, raus)), null); continue; }
    nah(lage(...sensor(0, oben, raus)), 0, 'aufrecht'); nah(lage(...sensor(oben, 0, raus)), 90, 'rechte Kante oben'); nah(lage(...sensor(-oben, 0, raus)), -90, 'linke Kante oben'); nah(lage(...sensor(0, -oben, raus)), 180, 'auf dem Kopf'); }
  assert.equal(lage(0, 0), null, 'flach auf dem Tisch'); assert.equal(lage(5, -8), null); assert.equal(lage(null, null), null, 'Rechner ohne Sensor');
  assert.equal(haltung(0, 0), 0); assert.equal(haltung(88, 0), 90); assert.equal(haltung(-95, 0), -90); assert.equal(haltung(90, 90), 0, 'Bild hat mitgedreht'); assert.equal(haltung(-90, 270), 0); assert.equal(haltung(0, 90), -90, 'Bild liegt quer, Handy steht'); assert.equal(haltung(45, 0), null, 'dazwischen bleibt es, wie es ist'); assert.equal(haltung(180, 0), null); assert.equal(haltung(null, 0), null);
});

/** Eine Seite mit nachgestelltem Android: Vollbild nur nach einem echten Tipp, Sperre nur im Vollbild, Drehsperre an. */
async function seite(fn, { sperreGeht = true, vollbildGeht = true, konto = true, fenster = null, bisZu = 'stell', lauf = null, gruppe = false, ...o } = {}) {
  const echt = Date.now, uhr = new Uhr(); Date.now = () => uhr.jetzt(); const host = new Nachbau({ log() {} }); clearInterval(host.loop); clearInterval(host.sweep); clearInterval(host.uhr); let takt = 0, b; const A = { sperren: [], voll: null, tipp: false };
  const vor = (n = 1) => { for (let i = 0; i < n; i++) { uhr.vor(1000 / 60); if (++takt % 2 === 0) for (const q of host.rooms.values()) if (q.state === 'game' && q.W && !q.paused) host.tickRoom(q, 1 / 30); if (takt % 12 === 0) host.zaehle(); b?.nurBild(1 / 60); } }, sek = async (s) => { for (let i = 0; i < s * 10; i++) { vor(6); await luft(); } }, bis = async (f, n = 120) => { for (let i = 0; i < n && !f(); i++) { vor(3); await luft(); } return f(); };
  const vorher = (w) => {
    const so = new w.EventTarget(), dreh = (g, br, ho) => { so.angle = g; so.type = g ? 'landscape-primary' : 'portrait-primary'; b.drehen(br, ho); so.dispatchEvent(new w.Event('change')); }; Object.assign(so, { angle: 0, type: 'portrait-primary', lock: async (wie) => { A.sperren.push(wie); if (!sperreGeht) throw new Error('NotSupportedError'); if (!A.voll) throw new Error('SecurityError'); if (wie === 'landscape') dreh(90, 844, 390); else dreh(0, 390, 844); }, unlock: () => { A.sperren.push('frei'); if (so.angle) dreh(0, 390, 844); } });
    Object.defineProperty(w.screen, 'orientation', { value: so, configurable: true }); Object.defineProperty(w.document, 'fullscreenEnabled', { value: vollbildGeht }); Object.defineProperty(w.document, 'fullscreenElement', { get: () => A.voll }); w.ondeviceorientation = null; w.DeviceOrientationEvent = class { static requestPermission() { throw new Error('nie fragen'); } }; /* hat Chrome auch auf Android */
    A.neu = (v) => { A.voll = v; w.document.dispatchEvent(new w.Event('fullscreenchange')); }; w.document.documentElement.requestFullscreen = async () => { if (!A.tipp) throw new Error('kein Tipp'); A.neu(w.document.documentElement); }; w.document.exitFullscreen = async () => { A.neu(null); if (so.angle) dreh(0, 390, 844); }; fenster?.(w);
  };
  const halt = async (s, x, y, z = 0.5) => { const [beta, gamma] = sensor(x, y, z); for (let i = 0; i < s * 10; i++) { const e = new b.w.Event('deviceorientation'); e.beta = beta; e.gamma = gamma; b.w.dispatchEvent(e); vor(6); await luft(); } }, tipp = async (z) => { const k = typeof z === 'string' ? b.knopf(z) : z; assert.ok(k, `„${z}“ fehlt auf ${b.bild_()}`); A.tipp = true; if (k.closest('.schirm')) b.tipp(k, 60, vor); else k.click(); A.tipp = false; for (let i = 0; i < 6; i++) { vor(4); await luft(); } };
  try { const k = konto ? host.konto('Karlo', 100) : null; if (lauf) k.lauf = { ...saveRun(createWorld({ seed: 7, modus: lauf.modus, difficulty: lauf.diff, players: [{ id: 1, name: k.name, charId: 'knolle', artifact: 'knollenbombe' }], humans: 1 })), at: Date.now() }; if (gruppe) o.adresse = '?r=' + host.partyRoom({ leader: k.id, uids: [k.id], cfg: {} }).code;
    b = await Buehne.neu({ uhr, host, halle: true, adresse: '?play=1', vorher, ...o, speicher: { ...(k ? { 'play.token': k.tok } : {}), ...o.speicher } }); await bis(() => b.name() === bisZu); await fn({ b, A, uhr, vor, sek, bis, halt, tipp, host, k, gruppe, dreh: () => b.d.querySelector('#drehen') }); assert.deepEqual(b.fehler, []); } finally { b?.schliessen(); host.stop(); Date.now = echt; }
}

test('Drehsperre an: Quer gehalten kommt der Knopf, ein Tipp macht Vollbild und quer, hochkant dreht es von selbst zurück und wieder quer', () => seite(async ({ b, A, halt, tipp, dreh }) => {
  await halt(1, 0, 1); assert.ok(!dreh(), 'aufrecht: nichts'); await halt(0.5, 1, 0); assert.ok(!dreh(), 'nicht sofort, das Handy dreht vielleicht gleich selbst'); await halt(0.8, 1, 0); assert.equal(dreh()?.textContent, 'Quer spielen'); assert.equal(dreh().dataset.grad, '90'); await halt(0.3, 0, 1); assert.ok(!dreh(), 'wieder aufrecht: weg');
  await halt(1.5, -1, 0); assert.equal(dreh()?.dataset.grad, '-90', 'andersherum gehalten, andersherum gedreht'); await tipp(dreh()); assert.ok(A.voll, 'Vollbild'); assert.deepEqual(A.sperren, ['landscape']); assert.equal(b.w.innerWidth, 844); assert.ok(!dreh(), 'der Knopf ist weg'); assert.ok(b.d.querySelector('.stell .buehne'), 'die Aufstellung steht noch');
  await halt(1, 1, 0); assert.deepEqual(A.sperren, ['landscape'], 'quer gehalten, quer gezeigt: bleibt'); await halt(0.2, 0, 1); assert.equal(A.sperren.length, 1, 'kurz gekippt zählt nicht'); await halt(1, 0, 1); assert.deepEqual(A.sperren, ['landscape', 'portrait']); assert.equal(b.w.innerWidth, 390, 'ohne neuen Tipp zurück'); await halt(1.2, 1, 0); assert.equal(A.sperren.at(-1), 'landscape', 'und wieder quer'); assert.equal(b.w.innerWidth, 844);
  A.neu(null); assert.equal(A.sperren.at(-1), 'frei', 'Vollbild verlassen: Sperre weg'); assert.equal(b.w.innerWidth, 390); const n = A.sperren.length; await halt(1.5, 1, 0); assert.equal(A.sperren.length, n, 'ab da dreht nichts mehr von selbst'); assert.ok(dreh(), 'aber der Knopf ist wieder da');
}));

test('Auch mitten im Aufstieg: Er läuft weiter, das Bild dreht, die Pause hat einen Knopf für Vollbild an und aus', () => seite(async ({ b, A, halt, tipp, bis, dreh, host }) => {
  await tipp('Los geht'); assert.ok(await bis(() => b.P.mode === 'netz' && b.P.net?.latest)); const r = [...host.rooms.values()][0]; await halt(1.5, 1, 0); assert.ok(dreh()); assert.ok(!dreh().classList.contains('nurbild')); await halt(7, 1, 0); assert.ok(dreh().classList.contains('nurbild'), 'im Kampf bleibt nach ein paar Sekunden nur das Symbol'); const t = r.W.t; await tipp(dreh()); await halt(1, 1, 0); assert.ok(r.W.t > t + 0.8, 'der Aufstieg läuft weiter'); assert.equal(b.w.innerWidth, 844); assert.equal(b.bild_(), '', 'keine Pause, kein Fenster');
  b.taste('Escape'); assert.equal(b.name(), 'pause'); assert.ok(b.knopf('Vollbild aus')); await tipp('Vollbild aus'); assert.equal(A.voll, null); assert.equal(b.name(), 'pause', 'die Pause bleibt offen'); assert.equal(b.w.innerWidth, 390); assert.equal(b.oben().querySelector('.vollbild').getAttribute('aria-label'), 'Vollbild'); await tipp(b.oben().querySelector('.vollbild')); assert.ok(A.voll); assert.equal(A.sperren.at(-1), 'frei', 'Vollbild allein sperrt nichts'); await halt(1.5, 1, 0); assert.ok(dreh(), 'und dreht nicht ungefragt');
}));

test('„Automatisch drehen“ an, Rechner, iPhone oder ein Browser ohne Vollbild: Es erscheint nichts', async () => {
  await seite(async ({ b, halt, dreh, A }) => { await halt(0.4, 1, 0); b.w.screen.orientation.angle = 90; b.drehen(844, 390); await halt(3, 1, 0); assert.ok(!dreh(), 'das Bild hat selbst gedreht'); assert.ok(b.knopf('Vollbild'), 'quer gibt es Vollbild in der Aufstellung'); assert.deepEqual(A.sperren, []); });
  const ohneSperre = (w) => { delete w.screen.orientation.lock; }, ohneSensor = (w) => { delete w.ondeviceorientation; }, maus = (w) => { const alt = w.matchMedia; w.matchMedia = (q) => (/pointer:coarse/.test(q) ? { matches: false, addEventListener() {} } : alt(q)); };
  for (const [was, voll, o] of [['iPhone', false, { vollbildGeht: false, fenster: ohneSperre }], ['iPad', true, { fenster: ohneSperre }], ['kein Sensor', true, { fenster: ohneSensor }], ['kein Vollbild erlaubt', false, { vollbildGeht: false }], ['Rechner mit Maus', false, { fenster: maus }]]) await seite(async ({ b, halt, dreh, A }) => { await halt(2.5, 1, 0); assert.ok(!dreh(), was); assert.deepEqual(A.sperren, [], was); assert.equal(!!b.oben().querySelector('.vollbild'), voll, was); }, o);
});

test('Lässt sich das Bild doch nicht drehen, steht da, was hilft, das Vollbild geht wieder zu, und der Knopf kommt nicht noch einmal', () => seite(async ({ b, A, halt, tipp, dreh }) => {
  await halt(1.5, 1, 0); await tipp(dreh()); assert.equal(A.voll, null); assert.match(b.d.querySelector('#hinweise').textContent, /Automatisch drehen/); await halt(2, 0, 1); await halt(2, 1, 0); assert.ok(!dreh());
}, { sperreGeht: false }));

test('Meldet sich die Sperre nie zurück, geht es trotzdem weiter: Steht das Bild quer, folgt es ab da, sonst kommt der Satz', async () => {
  const still = (dreht) => (w) => { const so = w.screen.orientation, alt = so.lock; so.lock = (wie) => { if (dreht) alt(wie); return new Promise(() => {}); }; };
  await seite(async ({ b, A, halt, tipp, dreh }) => { await halt(1.5, 1, 0); await tipp(dreh()); await halt(3, 1, 0); assert.equal(b.w.innerWidth, 844); await halt(1, 0, 1); assert.equal(A.sperren.at(-1), 'portrait', 'folgt der Hand'); assert.equal(b.d.querySelector('#hinweise').textContent, ''); }, { fenster: still(true) });
  await seite(async ({ b, A, halt, tipp, dreh }) => { await halt(1.5, 1, 0); await tipp(dreh()); await halt(3, 1, 0); assert.equal(A.voll, null); assert.match(b.d.querySelector('#hinweise').textContent, /Automatisch drehen/); assert.ok(!dreh()); }, { fenster: still(false) });
});

test('Drehen setzt nichts zurück: Kartoffel, Artefakt, offene Fenster, Meldungen, Countdown, Weiterspielen', async () => {
  await seite(async ({ b, tipp, sek }) => {
    await tipp('Pommes'); await tipp('Rakete'); const an = () => [...b.oben().querySelectorAll('.wahlreihe .an')].map((x) => x.textContent), quer = async () => { b.drehen(844, 390); await sek(0.3); }, hoch = async () => { b.drehen(390, 844); await sek(0.3); }; assert.deepEqual(an(), ['Pommes', 'Rakete']); await quer(); assert.deepEqual(an(), ['Pommes', 'Rakete']); assert.ok(b.knopf('Los geht')); await tipp('Süßkartoffel'); await hoch(); assert.deepEqual(an(), ['Süßkartoffel', 'Rakete']);
    for (const [auf, name] of [['Einstellungen des Aufstiegs', 'regeln'], ['Einstellungen', 'einst']]) { await tipp(auf); assert.equal(b.name(), name); await quer(); assert.equal(b.name(), name); await hoch(); assert.equal(b.name(), name); assert.equal(b.bild_(), 'stell+' + name); await tipp('Schließen'); }
    await tipp('Einstellungen des Aufstiegs'); await quer(); await tipp('Überleben'); await tipp('Brutal'); await hoch(); await tipp('Fertig'); assert.match(b.oben().textContent, /Überleben, Brutal/);
  });
  await seite(async ({ b, sek, bis, tipp }) => {
    const ordnung = () => [...b.oben().querySelectorAll('.knopf.gross')].map((x) => x.textContent.slice(0, 13)); assert.deepEqual(ordnung(), ['Weiterspielen', 'Neu anfangen']); assert.ok(b.oben().querySelector('.roll .gelb'), 'hochkant oben in der Wahl'); b.drehen(844, 330); await sek(0.2); assert.deepEqual(ordnung(), ['Weiterspielen', 'Neu anfangen']); assert.ok(b.oben().querySelector('footer .gelb'), 'quer unter dem Daumen'); assert.equal(b.oben().querySelectorAll('.knopf.gelb').length, 1);
    await tipp('Neu anfangen'); b.drehen(390, 844); await sek(0.2); assert.equal(b.name(), 'frage'); await tipp('Lieber weiterspielen'); await tipp('Weiterspielen'); assert.ok(await bis(() => b.P.mode === 'netz' && b.P.net?.latest));
  }, { lauf: { modus: 'kaempfen', diff: 0 } });
  await seite(async ({ b, sek, bis, host, gruppe }) => {
    const zahl = () => +b.oben().querySelector('[data-los]')?.textContent; assert.ok(await bis(() => zahl() > 0)); assert.equal(b.oben().querySelectorAll('.leute2').length, 1); const n = zahl(); await sek(1); b.drehen(844, 390); await sek(1); assert.ok(Math.abs(zahl() - (n - 2)) <= 1, `${n} → ${zahl()}`); assert.ok(b.oben().querySelector('.buehne .leute2'), 'quer stehen die Namen unter den Kartoffeln'); assert.equal(b.oben().querySelectorAll('.leute2').length, 1); b.drehen(390, 844); await sek(1); assert.ok(Math.abs(zahl() - (n - 3)) <= 1); assert.ok(b.oben().querySelector('.roll .leute2')); assert.ok(gruppe && host.rooms.size === 1);
  }, { gruppe: true });
  await seite(async ({ b, sek }) => { assert.equal(b.name(), 'meldung'); for (const [w, h] of [[844, 390], [844, 330], [390, 844]]) { b.drehen(w, h); await sek(0.2); assert.equal(b.name(), 'meldung', 'die Meldung bleibt stehen'); } }, { adresse: '?r=ZZZZ', bisZu: 'meldung' });
});
