// Nur für die Spielhalle (spielhalle.example.org/pd/, Bauziel „spielhalle“): Konto, Aufstellung, Einladen, Ergebnis mit XP, Wege zurück zur Wiese.
// Das normale Bauziel bindet hiervon nichts ein (__SPIELHALLE__ ist dort false). Darum steht auf oberster Ebene nichts, was beim Laden schon etwas tut.
//
// Die Aufstellung ist die eine Seite vor dem Turm, für allein, Gruppe und Raum. Welche es ist, folgt allein aus dem Raum, den der Server meldet:
//   kein Raum → allein · room.gruppe → von der Wiese gemeinsam gestartet · sonst → Raum mit Code
// Schnittstelle zum Server: lib/pdhost.js in der Spielhalle, Nachbau für Tests: tools/halle-nachbau.mjs.
import { Conn, frist } from '../../shared/net/client.js';
import { MODI, MODUS_IDS, TIMER, raumVon } from '../../shared/data/turm.js';
import { CHARACTERS } from '../../shared/data/characters.js';
import { ARTIFACTS, STARTER_ARTIFACTS } from '../../shared/data/artifacts.js';
import { DIFFICULTIES } from '../../shared/data/biomes.js';
import { WEAPONS } from '../../shared/data/weapons.js';
import { HELDEN } from '../../shared/etappe.js';
import { st, save, run, room as roomMem, raumMerken } from './core/store.js';
import { ton, folge, setStumm } from './core/ton.js';
import { $, el, btn, ico, iconBtn, bild, emo, schirm, zu, offen, hinweis, nachTipp } from './ui/dom.js';
import { drehenAn, quer, vollKnopf } from './ui/drehen.js';

let K = null; // Zugriff auf main.js, siehe kern()
let token = null, ich = null, lauf = null, freunde = null; // Schlüssel und Spieler der Spielhalle, gemerkter Aufstieg am Konto, Freunde (null = gibt es dort nicht)
let da = null; // Anmeldung, die gerade läuft (die erste schon, während das Spiel noch lädt)
let solo = false; // der Raum auf dem Server gehört nur mir, „Los geht’s“ allein
let wunsch = null; // Raumcode, in den ich gerade will
let losBis = 0, losZahl = -1, raumBild = ''; // Countdown der Gruppe
let lohn = null, endeZeichnen = null, qrDa = null, gastLauf = false, gesperrt = '';
const neuDa = new Map(); // wer gerade dazugekommen ist, jubelt kurz
const FUSS = { x: 0, y: 0 }, KOPF = { x: 0, y: 0 };

export function kern(k) {
  K = k; token = lies('play.token'); tonWieHalle(); anmelden();
  addEventListener('storage', (e) => { if (e.key === 'play.mute') tonWieHalle(); });
  addEventListener('pagehide', () => merken());
  addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); }); // mit „Zurück“ aus der Spielhalle wiedergekommen: Die Leitung von vorhin ist tot
  matchMedia(BREIT).addEventListener?.('change', umbauen); drehenAn(umbauen);
}
const lies = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const schreib = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* gesperrt oder voll */ } };
const BREIT = '(min-width:900px) and (min-height:640px)', breit = () => matchMedia(BREIT).matches;
/** Gedreht oder das Fenster größer gezogen: Nur die Aufstellung ist dann anders gebaut. Was darüber offen ist, bleibt offen. */
const umbauen = () => { if (offen('stell') && !unterwegs()) aufstellung({ gedreht: true }); };
const und = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' und ' + l[l.length - 1]);

// ------------------------------------------------------------------ Geduld mit dem Netz
const PAUSEN = [300, 900, 1800], schlaf = (ms) => new Promise((ok) => setTimeout(ok, ms)), zuSpaet = (was) => Object.assign(new Error(was), { spaet: true });
/** Etwas, das der Server nicht beim ersten Mal schaffen muss: still noch bis zu dreimal, erst dann wirft es. Kommt sofort eine Absage (er startet gerade neu), ist nach gut drei
 *  Sekunden Schluss. Kommt gar nichts zurück, sind es zwei Wiederholungen und rund elf Sekunden. Weiß der Browser selbst, dass er kein Netz hat, wirft es gleich.
 *  fn bekommt die Frist für diesen Anlauf, gilt() sagt, ob ich das überhaupt noch will. */
async function geduldig(fn, gilt = () => !raus) {
  for (let n = 0, spaet = 0; ; n++) {
    if (navigator.onLine === false) throw new Error('kein Netz');
    try { return await fn(n ? 2000 : 6000); } catch (e) { if (e.spaet) spaet++; if (n >= PAUSEN.length || spaet > 2 || !gilt()) throw e; }
    await schlaf(PAUSEN[n]); if (!gilt()) throw new Error('nicht mehr gefragt');
  }
}
let reise = 0; // zählt mit, wohin ich gerade will. Wer einen neuen Weg einschlägt, macht den alten ungültig
/** Zum Server und gleich sagen, was ich will („create“ oder „join“). Fertig ist es erst, wenn er geantwortet hat, mit Ja oder Nein. bitte() entsteht in dem Augenblick, in dem die Leitung steht.
 *  Liefert false, wenn ich inzwischen etwas anderes will, und wirft, wenn es wirklich nicht geht. Zweimal fragen schadet nicht: Jedes Konto hat dort höchstens einen Platz. */
async function hin(bitte) {
  const nr = ++reise, gilt = () => nr === reise && !raus;
  try { await geduldig(async (ms) => { const c = await K.verbinden(ms); if (!gilt()) throw new Error('nicht mehr gefragt'); const a = antwort(c, ms); c.send(bitte()); await a; }, gilt); return true; } catch (e) { if (gilt()) throw e; return false; }
}
const antwort = (c, ms) => new Promise((ok, nein) => {
  const ab = frist(ms, () => { c.weg(); nein(zuSpaet('keine Antwort')); }); for (const t of ['welcome', 'err']) c.on(t, () => { ab(); ok(); }); c.on('close', () => { ab(); nein(new Error('Leitung zu')); });
});

// ------------------------------------------------------------------ Konto der Spielhalle
async function api(art, pfad, body, ms = 8000) {
  const halt = new AbortController(); let spaet = false; const ab = frist(ms, () => { spaet = true; halt.abort(); });
  try {
    const r = await fetch(pfad, { method: art, signal: halt.signal, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
    let data = {}; try { data = await r.json(); } catch { /* leer */ } if (spaet) throw new Error('abgebrochen');
    if (r.status === 401 && token) abgemeldet();
    return { ok: r.ok, status: r.status, data };
  } catch (e) { throw spaet ? zuSpaet('keine Antwort') : e; } finally { ab(); }
}
function abgemeldet() { token = null; ich = null; lauf = null; schreib('play.token', null); }
function angemeldet(u) { ich = u; st.name = u.name; save(); }
/** Anmelden, mit Geduld. Läuft schon eine Anmeldung, wartet man auf die. Danach ist `ich` gesetzt, oder es ging nicht. */
function anmelden() { return da || (da = (async () => {
  if (!token) { st.name = 'Du'; return; }
  try {
    await geduldig(async (ms) => { const r = await api('GET', '/api/me', null, ms); if (r.ok) angemeldet(r.data.user); else if (r.status === 403) gesperrt = r.data.error || 'Dein Konto ist gesperrt.'; else if (r.status >= 500) throw new Error('Server gerade nicht da'); });
    await stand();
  } catch { /* ohne Netz: Der Aufstieg läuft dann hier im Browser */ }
})().finally(() => { da = null; })); }
/** Fortschritt und angefangener Aufstieg am Konto. Was hier ohne Netz oder ohne Spitznamen gespielt wurde, kommt einmal dazu. */
async function stand() {
  if (!ich) return;
  try {
    if (st.offen) { const p = st.pr, r = await api('POST', '/api/me/potato', { progress: { runs: p.runs, wins: p.wins, kills: p.kills, turm: p.turm } }); if (r.ok) { st.offen = false; save(); } }
    const r = await api('GET', '/api/me/potato'); if (r.ok) { lauf = r.data.lauf || null; uebernimm(r.data.progress); }
  } catch { /* später noch einmal */ }
}
function uebernimm(p) {
  if (!p?.turm) return;
  for (const m of MODUS_IDS) { const a = st.pr.turm[m], b = p.turm[m] || {}; a.best = Math.max(a.best, b.best | 0); a.siege = Math.max(a.siege, b.siege | 0); if (b.zeit > 0) a.zeit = a.zeit ? Math.min(a.zeit, b.zeit) : b.zeit; }
  save();
}

/** Kleine Frage nach dem Spitznamen (oder anmelden, wenn es der eigene schon ist). danach() läuft, sobald man drin ist. */
function namensfrage(danach, { grund = 'So sehen dich die anderen, und so stehst du auf der Bestenliste. Bitte nicht deinen echten vollen Namen.', ab = null } = {}) {
  const zeig = (konto, name = '') => {
    const err = el('p.fehlt', { role: 'alert' }), nIn = el('input.text', { value: name, maxLength: 16, autocomplete: konto ? 'username' : 'nickname', autocapitalize: 'off', spellcheck: false, 'aria-label': 'Spitzname', placeholder: 'Dein Spitzname', name: 'spitzname' }), pIn = konto ? el('input.text', { type: 'password', maxLength: 128, autocomplete: 'current-password', 'aria-label': 'Passwort', placeholder: 'Dein Passwort', name: 'passwort' }) : null;
    const los = el('button.knopf.gelb.gross', { type: 'submit' }, konto ? 'Anmelden' : 'Mitspielen');
    const form = el('form.namensfrage', { noValidate: true, on: { submit: async (e) => {
      e.preventDefault(); if (los.disabled) return; const n = nIn.value.trim(); if (n.length < 3) { err.textContent = 'Der Spitzname braucht mindestens drei Zeichen.'; nIn.focus(); return; }
      err.replaceChildren(); los.disabled = true; los.classList.add('laedt'); let r;
      try { r = konto ? await api('POST', '/api/login', { name: n, password: pIn.value }) : await api('POST', '/api/guest', { name: n, avatar: await einhorn() }); } catch { r = { ok: false, data: { error: 'Gerade keine Verbindung. Prüf dein Netz und versuch es noch einmal.' } }; }
      los.disabled = false; los.classList.remove('laedt');
      if (!r.ok) { err.textContent = r.data.error || 'Das hat nicht geklappt. Versuch es noch einmal.'; if (r.data.taken) err.append(' ', el('button.verweis', { type: 'button', text: 'Das bin ich!', on: { click: () => zeig(true, nIn.value) } })); nIn.focus(); return; }
      token = r.data.token; schreib('play.token', token); angemeldet(r.data.user); await stand(); ton('edel', { g: 0.6 }); zu('name'); danach();
    } } }, nIn, pIn, err, los, el('button.verweis', { type: 'button', text: konto ? 'Doch lieber ein neuer Spitzname' : 'Ich habe schon ein Konto', on: { click: () => zeig(!konto, nIn.value) } }));
    schirm('name', el('div.fenster.schmal', { 'data-titel': konto ? 'Anmelden' : 'Spitzname' }, el('header', null, el('h2', { text: konto ? 'Willkommen zurück' : 'Wie heißt du?' }), iconBtn('zu', 'Schließen', () => { zu('name'); ab?.(); }, 'zurueck', { 'data-zurueck': 1 })), konto ? null : el('p.text', { text: grund }), form,
      konto ? null : el('p.klein', null, 'Es gelten die ', el('a', { href: '/regeln', target: '_blank', text: 'Regeln' }), '. Was wir speichern, steht unter ', el('a', { href: '/datenschutz', target: '_blank', text: 'Datenschutz' }), '.')), { over: true, back: () => ab?.() });
    if (matchMedia('(hover:hover)').matches) nIn.focus();
  };
  zeig(false);
}
/** Zufälliges Einhorn wie in der Spielhalle, damit auf der Wiese nicht alle Gäste gleich aussehen. */
async function einhorn() { try { const p = '/lib/unicorn/schema.js', m = await import(p); return { u: m.randomUnicorn() }; } catch { return undefined; } }

// ------------------------------------------------------------------ Einstellungen von der Wiese
const WIESE = { solo: 'spielhalle.solo.potato', gruppe: 'spielhalle.gruppe.potato' };
const wieseRoh = (art) => { try { const x = JSON.parse(lies(WIESE[art])); return x && typeof x === 'object' ? x : {}; } catch { return {}; } };
const ganz = (v, max) => (/^[0-9]$/.test(String(v)) && +v <= max ? +v : 0);
function wieseLesen(art) { const x = wieseRoh(art); st.modus = MODUS_IDS.includes(x.modus) ? x.modus : MODUS_IDS[0]; st.diff = ganz(x.stufe, 4); st.bots = ganz(x.bots, 5); st.timer = !['false', 'aus', 'ohne', '0'].includes(String(x.timer)); }
/** Was man hier ändert, gilt beim nächsten Mal auch auf der Wiese. */
function wieseMerken(art, neu) { schreib(WIESE[art], JSON.stringify({ ...wieseRoh(art), ...neu })); }

// ------------------------------------------------------------------ Ankommen
export async function ankommen(p) {
  const code = (p.get('r') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
  // Die Anmeldung läuft seit dem Öffnen der Seite. Hängt das Netz, kommt die Aufstellung trotzdem gleich und zeichnet sich nach, sobald die Antwort da ist
  if (code.length === 4) { zuRaum(code); return; }
  if (p.get('neu') === '1') { raumOeffnen(); return; }
  const l = ich ? Promise.resolve() : anmelden(); await Promise.race([l, schlaf(1500)]);
  const wer = ich; aufstellung(); l.then(() => { if (ich !== wer && offen('stell') && !K.room) nachTipp(() => { if (offen('stell') && !K.room && !unterwegs()) aufstellung(); }); freundeHolen(); });
}
/** Gerade auf dem Weg zum Server, die Antwort steht noch aus. So lange zeichnet nichts nebenbei die Aufstellung neu. */
const unterwegs = () => !!wunsch && !wunsch.drin, startet = () => !!wunsch?.start && unterwegs();
/** Kurzes Warten mit Ausweg, nie ein leerer Schirm. */
function moment(text) { schirm('moment', el('div.fenster.schmal', { 'data-titel': text }, el('h2', { text }), punkte(), btn('Zurück zur Wiese', heim, 'gross still', { 'data-zurueck': 1 })), { over: true, back: heim }); }
const punkte = () => el('div.punkte3', { 'aria-hidden': 'true' }, el('i'), el('i'), el('i'));

/** Mit Spitznamen weiter: fehlt er, kurz fragen. Wer schon einen hat und nur gerade kein Netz, wird nicht noch einmal gefragt. warten: was solange dasteht. */
async function mitNamen(fn, o) {
  if (token) moment(o.warten); if (!ich && token) { await anmelden(); if (raus) return; if (gesperrt) { meldung('Das geht gerade nicht', gesperrt); return; } if (!ich && token) { keinNetz(o.nochmal); return; } }
  if (ich) fn(); else { zu('moment'); namensfrage(fn, o); }
}
/** Erst nach allen stillen Versuchen. Beim Tipp auf „Noch einmal“ steht der Warteschirm mindestens eine halbe Sekunde, sonst sähe es ohne Netz so aus, als täte der Knopf nichts. */
const keinNetz = (nochmal) => meldung('Gerade keine Verbindung', 'Zusammen spielen geht nur mit Netz. Allein kannst du trotzdem in den Turm.', () => { moment('Ich versuche es noch einmal'); setTimeout(() => { if (!raus) nochmal(); }, 500); });
/** In einen Raum (Link, Gruppe, Neuladen). Erst jetzt ist das Spiel fertig geladen, für den Server heißt „join“ also: spielbereit. */
function zuRaum(code, wieder = false) {
  const nochmal = () => zuRaum(code, wieder), warten = 'Ich bringe dich in den Raum'; wunsch = { code, wieder };
  mitNamen(async () => {
    moment(warten); const alt = roomMem.get(), meiner = alt?.code === code && !!alt.solo;
    try { await hin(() => { solo = meiner; return { t: 'join', code, token: alt?.code === code ? alt.token : null, resume: wieder, charId: st.char, artifact: st.art }; }); } catch { solo = false; if (meiner && alleinWeiter()) return; keinNetz(nochmal); }
  }, { warten, nochmal, ab: () => meldung('Ohne Spitznamen geht es nicht', 'Damit die anderen wissen, wer du bist, brauchst du einen Spitznamen. Allein kannst du auch ohne spielen.', () => zuRaum(code, wieder)) });
}
const alleinWeiter = () => { if (!run.get()) return false; wunsch = null; aufstellung(); return true; };
/** Es gilt, was eben zu sehen war: im Spielfenster der Startseite (/pd/?neu=1) oder in der Aufstellung für einen („Mit Freunden“). Beides liegt unter „solo“. */
function raumOeffnen(danach) {
  const nochmal = () => raumOeffnen(danach), warten = 'Ich mache einen Raum auf'; wieseLesen('solo'); aufstellung.gelesen = false; wunsch = { neu: 1, danach };
  mitNamen(async () => {
    moment(warten); wunsch = { neu: 1, danach };
    try { await hin(() => { solo = false; return { t: 'create', cfg: { modus: st.modus, diff: st.diff, timer: st.timer }, bots: st.bots, charId: st.char, artifact: st.art }; }); } catch { keinNetz(nochmal); }
  }, { warten, nochmal, grund: 'Damit die anderen wissen, wer sie einlädt. Bitte nicht deinen echten vollen Namen.', ab: () => { zu('moment'); wunsch = null; aufstellung(); } });
}
/** Etwas ging nicht: ein Satz, warum, und zwei Wege weiter. */
function meldung(titel, text, nochmal = null) {
  zu('moment'); schirm('meldung', el('div.fenster.schmal', { 'data-titel': titel }, el('h2', { text: titel }), el('p.text', { text }), nochmal ? btn('Noch einmal versuchen', () => { zu('meldung'); nochmal(); }, 'gelb gross') : null, btn('Allein spielen', () => { zu('meldung'); wunsch = null; aufstellung(); }, nochmal ? 'gross' : 'gelb gross'), btn('Zurück zur Wiese', heim, 'gross still', { 'data-zurueck': 1 })), { over: true, back: heim });
}

/** Leitung zum Server der Spielhalle: Anmeldung gehört an jedes „create“ und „join“, auch beim Wiederverbinden. */
export function neueLeitung() {
  const c = new Conn(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/pd/ws`), roh = c.send.bind(c);
  c.send = (o) => roh(o.t === 'create' || o.t === 'join' ? { ...o, tok: token } : o);
  c.on('welcome', (m) => { if (wunsch) wunsch.drin = true; schreib('pdn.raum', null); zu('moment'); zu('meldung'); raumMerken({ code: m.code, token: m.token, t: Date.now(), solo, text: roomMem.get()?.text }); if (!freunde) freundeHolen(); }); // Freunde auch dann, wenn man gleich im Raum ankommt (Gruppe, Link): Davon hängt ab, ob es „Einladen“ gibt
  c.on('heim', () => { raus = true; schreibRaum(null); location.href = '/#/'; });
  c.on('start', () => { if (solo) lauf = null; lohn = null; wunsch = null; losBis = 0; neuDa.clear(); merken(); });
  return c;
}
let raus = false; const schreibRaum = (r) => raumMerken(r);
/** Alle 20 Sekunden: Raum merken, samt dem Satz, wo man gerade ist („Weiterspielen“). */
export function merken() { const alt = roomMem.get(), r = K.room; if (!r || raus) return; raumMerken({ code: r.code, token: K.conn?.token, t: Date.now(), solo, text: r.state === 'game' ? K.standText({ v: 2, modus: r.cfg.modus, ebene: K.net?.latest?.head.eb || 1, phase: K.net?.latest?.head.ph }) : alt?.text }); }

/** Zurück in die Spielhalle. „leave“ sagt dem Server Bescheid: Allein merkt er sich dann den Aufstieg, die anderen spielen weiter. */
export function heim() { if (raus) return; raus = true; K.sichern(); const c = K.conn; if (c) c.close(); schreibRaum(null); setTimeout(() => { location.href = '/#/'; }, c ? 80 : 0); }

/** Der Server sagt Nein. Erst zurück in die Aufstellung für einen, darüber der Satz, warum, und was jetzt geht. */
export function fehler(m) {
  const w = wunsch?.drin ? null : wunsch, name = w?.code, vorher = roomMem.get(); wunsch = null;
  if (!['noauth', 'gone', 'voll', 'gruppe', 'abbruch'].includes(m.code)) { hinweis(m.msg, 'schlimm', 4500); if (w && K.mode === 'menu') raumZu(); return; }
  if (m.code === 'gone' || m.code === 'abbruch') schreibRaum(null); raumZu();
  if (m.code === 'noauth') { abgemeldet(); if (name) zuRaum(name, w.wieder); else if (w?.neu) raumOeffnen(w.danach); else namensfrage(aufstellung); }
  else if (m.code === 'voll' && name) meldung('Der Raum ist voll', 'Höchstens sechs Kartoffeln passen zusammen in den Turm.', () => zuRaum(name));
  else if (m.code === 'gruppe') meldung('Dieser Raum gehört einer Gruppe', 'Lass dich auf der Wiese in die Gruppe einladen, dann bist du dabei.');
  else if (m.code === 'voll') { if (w?.start) { hinweis('Gerade ist viel los. Du spielst diesen Aufstieg auf deinem Gerät, ohne XP.', '', 5200); K.startLokal(); } else meldung('Gerade sind alle Türme belegt', 'Versuch es gleich noch einmal.', () => raumOeffnen(w?.danach)); }
  else if (m.code === 'abbruch') hinweis(m.msg, 'schlimm', 6000);
  else stand().then(() => { if (K.mode !== 'menu' || K.room) return; aufstellung(); if (lauf) hinweis('Dein Aufstieg wartet noch auf dich.', 'gut', 3600); else if (name && !vorher?.solo) meldung('Hier geht es nicht weiter', `${m.msg} Lass dir einen neuen Link schicken oder geh allein in den Turm.`); else hinweis(vorher?.solo ? 'Diesen Aufstieg gibt es leider nicht mehr.' : m.msg, 'schlimm', 5000); });
}
/** Leitung zu, alles vom Raum weg, zurück in die Aufstellung für einen. */
function raumZu() { solo = false; K.raumWeg(true); }

// ------------------------------------------------------------------ Aufstellung
const art = () => (!K.room || solo ? 'allein' : K.room.gruppe ? 'gruppe' : 'raum');
const ichIm = (r) => r.players.find((p) => p.id === K.conn?.id);
const kopf = (held) => el('img.kopfb', { src: K.url('kopf-' + held + '.webp'), alt: '', draggable: false });

/** Neuer Stand vom Server. Der Countdown kommt nur mit, wenn sich etwas tut, dazwischen zählt der Browser selbst (takt). */
export function raumNeu(m) {
  if (m.state === 'lobby' && m.los > 0) { const bis = performance.now() + m.los * 1000; if (!losBis || Math.abs(bis - losBis) > 1200) losBis = bis; } else losBis = 0;
  for (const p of m.players) if (!neuDa.has(p.id)) neuDa.set(p.id, performance.now());
  if (solo && m.players.some((p) => !p.bot && p.id !== K.conn?.id)) { solo = false; merken(); } // jemand ist dazugekommen: Ab jetzt ist es ein Raum
  if (m.state === 'game') merken(); // damit „Weiterspielen“ auch dann zurückfindet, wenn der Browser die Seite einfach beendet
  if (K.mode !== 'menu' || m.state !== 'lobby') { raumBild = ''; return; }
  if (solo && !offen('ende')) return; // allein gibt es keinen Raum zum Aufstellen, der Aufstieg beginnt gleich
  const jetzt = JSON.stringify({ ...m, los: m.los > 0 }); if (jetzt === raumBild && offen('stell') && !wunsch) return; raumBild = jetzt; // der Countdown kommt jede Sekunde: Nur neu zeichnen, wenn sich sonst etwas geändert hat
  const auf = m.auf || m.los > 0; if (offen('ende') && !auf) { nachTipp(() => { if (offen('ende')) endeZeichnen?.(); }); return; }
  nachTipp(() => { if (K.room?.state === 'lobby' && K.mode === 'menu' && (!offen('ende') || auf)) { const f = wunsch?.danach; wunsch = null; aufstellung(); f?.(); } });
}
const setzRaum = (cfg) => { wieseMerken('gruppe', { ...(cfg.modus ? { modus: cfg.modus } : {}), ...(cfg.diff != null ? { stufe: cfg.diff } : {}), ...(cfg.timer != null ? { timer: cfg.timer } : {}) }); K.conn.send({ t: 'cfg', cfg }); };
const setzAllein = (cfg) => { if (cfg.modus) st.modus = cfg.modus; if (cfg.diff != null) st.diff = cfg.diff; if (cfg.bots != null) st.bots = cfg.bots; save(); wieseMerken('solo', { modus: st.modus, stufe: st.diff, bots: st.bots }); aufstellung(); };
function setzBots(n) { const r = K.room; if (!r) { setzAllein({ bots: n }); return; } const b = r.players.filter((p) => p.bot).length; wieseMerken('gruppe', { bots: n }); for (let i = b; i < n; i++) K.conn.send({ t: 'bot', add: true }); for (let i = b; i > n; i--) K.conn.send({ t: 'bot', add: false }); }

/** Wahlkarten nebeneinander: alle auf einen Blick, ein Tipp genügt. */
const karten = (name, ids, cur, inhalt, fn) => el('div.wahlreihe', { role: 'radiogroup', 'aria-label': name }, ids.map((id) => el('button', { type: 'button', role: 'radio', 'aria-checked': id === cur, class: id === cur ? 'an' : '', on: { click: () => { ton('klick', { g: 0.5 }); fn(id); } } }, inhalt(id))));
const lp = { maxHp: ['LP', 0], hpRegen: ['LP je Sekunde', 0], speed: ['Tempo', 1], attackSpeed: ['Angriffstempo', 1], dodge: ['Ausweichen', 1], dmgAll: ['Schaden', 1] };
function kartoffelWahl(cur, fn) {
  const c = CHARACTERS[cur]; return el('div.feld.kartoffel', null, el('span', { text: 'Deine Kartoffel' }), karten('Deine Kartoffel', HELDEN, cur, (id) => [kopf(id), el('b', { text: CHARACTERS[id].name })], fn),
    el('p.klein', { text: breit() ? `${c.tagline}. ${c.traitText}` : c.tagline + '.' }), breit() ? el('div.mehr', null, el('div.chips', null, el('span.chip', null, bild('w_' + WEAPONS[c.weapon].family, 24), WEAPONS[c.weapon].name), Object.entries(c.stats).map(([k, v]) => el('span.chip' + (v > 0 ? '.gut' : '.schlecht'), { text: `${v > 0 ? '+' : '−'}${lp[k][1] ? Math.round(Math.abs(v) * 100) + ' %' : Math.abs(v)} ${lp[k][0]}` })))) : null);
}
const KURZ = { feuerwerk: 'Rakete' }; // „Feuerwerksrakete“ passt auf dem Handy nicht neben zwei andere
const artefaktWahl = (cur, fn) => el('div.feld.artefakt', null, el('span', { text: 'Dein Start-Artefakt' }), karten('Dein Start-Artefakt', STARTER_ARTIFACTS, cur, (id) => [bild('a_' + id, 44), el('b', { text: KURZ[id] || ARTIFACTS[id].name })], fn), el('p.klein', { text: ARTIFACTS[cur].desc.replace(' — ', ', ') }));

const botText = (n) => (n ? (n === 1 ? 'mit einem Bot' : `mit ${n} Bots`) : 'ohne Bots');
/** Eine Zeile sagt, wie gespielt wird. Wer etwas ändern darf, tippt darauf. */
function regelZeile(cfg, bots, darf, mitTimer) {
  const inhalt = [bild(emo(cfg.modus === 'kaempfen' ? '⚔️' : '⏳'), 40), el('span', null, el('b', { text: `${MODI[cfg.modus].name}, ${DIFFICULTIES[cfg.diff].name}` }), el('small', { text: botText(bots) + (mitTimer ? (cfg.timer ? ', mit Timer' : ', ohne Timer') : '') }))];
  return darf ? el('button.regel', { type: 'button', 'aria-label': 'Einstellungen des Aufstiegs ändern', on: { click: () => { ton('klick', { g: 0.5 }); regelFenster(); } } }, inhalt, el('span.aendern', { text: 'Ändern' })) : el('div.regel', null, inhalt);
}
function regelFelder() {
  const r = solo ? null : K.room, cfg = r ? r.cfg : { modus: st.modus, diff: st.diff }, setz = r ? setzRaum : setzAllein, bots = r ? r.players.filter((p) => p.bot).length : st.bots, frei = r ? 6 - r.players.length + bots : 5;
  return [el('div.feld.modusfeld', null, K.segment('Modus', MODUS_IDS.map((m) => [m, MODI[m].name]), cfg.modus, (m) => setz({ modus: m })), el('p.klein', { text: `${MODI[cfg.modus].satz} ${st.pr.turm[cfg.modus].best ? K.modusRekord(cfg.modus) + '.' : ''}` })),
    K.segment('Schwierigkeit', DIFFICULTIES.map((d) => [d.id, d.name]), cfg.diff, (d) => setz({ diff: d })),
    frei > 0 ? K.segment('Bots, die mitkämpfen', [0, 1, 2, 3, 4, 5].filter((n) => n <= frei).map((n) => [n, String(n)]), bots, setzBots) : el('p.klein', { text: 'Ihr seid zu sechst, für Bots ist kein Platz mehr.' }),
    r ? el('div.feld.timerfeld', null, K.segment('Beim Händler', [[true, 'Mit Timer'], [false, 'Ohne Timer']], cfg.timer, (v) => setz({ timer: v })), el('p.klein', { text: cfg.timer ? `Nach ${TIMER} Sekunden geht es von selbst weiter.` : 'Es geht erst weiter, wenn alle fertig sind.' })) : null];
}
function regelFenster() { schirm('regeln', el('div.fenster', { 'data-titel': 'Einstellungen des Aufstiegs' }, el('header', null, el('h2', { text: K.room ? 'Wie wollt ihr spielen?' : 'Wie willst du spielen?' }), iconBtn('zu', 'Schließen', () => zu('regeln'), 'zurueck', { 'data-zurueck': 1 })), el('div.roll', null, regelFelder()), btn('Fertig', () => zu('regeln'), 'gelb gross')), { over: true, back: () => {} }); }

/** Angefangener Aufstieg: am Konto, in einem Raum, der noch offen ist, oder hier im Browser. Der jüngste zählt. */
function angefangen() {
  const l = [], h = run.get(), r = roomMem.get();
  if (h) l.push({ wo: 'hier', at: h.at || 0, text: K.standText(h) }); if (ich && lauf) l.push({ wo: 'konto', at: +lauf.at || 0, text: K.standText({ v: 2, ...lauf }) }); if (ich && r?.solo && r.text) l.push({ wo: 'raum', at: r.t, text: r.text, code: r.code });
  return l.sort((a, b) => b.at - a.at)[0] || null;
}
function weiterspielen(a, b) { if (a.wo === 'hier') { K.weiter(run.get()); return; } if (a.wo === 'raum') { zuRaum(a.code, true); return; } allein(b, true); }

/** Allein los. Mit Spitznamen läuft der Aufstieg auf dem Server (XP, Erfolge, Bestenliste), sonst oder ohne Netz hier im Browser. Dauert der Weg zum Server länger, steht der
 *  Warteschirm da. Auf dem Gerät und ohne XP geht es erst los, wenn auch die stillen Versuche nichts gebracht haben. */
async function allein(b, wieder = false) {
  if (startet()) return; const hier = () => { solo = false; wunsch = null; K.startLokal(); }; if (!token) { hier(); return; }
  b.disabled = true; b.classList.add('laedt'); const w = (wunsch = { start: 1 }), uhr = setTimeout(() => { if (wunsch === w && startet()) moment('Gleich geht es los'); }, 900);
  try {
    if (!ich) await anmelden(); if (raus) return; if (!token) { wunsch = null; aufstellung(); hinweis('Du bist hier nicht mehr angemeldet. Mit einem Spitznamen gibt es XP.', '', 5000); return; } if (!ich) throw new Error('nicht angemeldet'); if (K.conn) K.trennen();
    if (await hin(() => { solo = true; return { t: 'create', cfg: { modus: st.modus, diff: st.diff, timer: st.timer }, bots: st.bots, charId: st.char, artifact: st.art, go: true, ...(wieder ? { weiter: true } : {}) }; }) && !wieder) run.set(null);
  } catch {
    if (wieder) { solo = false; wunsch = null; aufstellung(); hinweis('Dafür brauchst du Netz: Dein Aufstieg liegt in der Spielhalle.', 'schlimm', 4500); return; } hinweis(gesperrt || 'Gerade keine Verbindung. Du spielst auf deinem Gerät, ohne XP.', '', 4500); hier();
  } finally { clearTimeout(uhr); }
}

/** Wer noch lädt und noch keinen Platz in der Liste hat. */
const neue = (r) => (r.fehlt || []).filter((n) => !r.players.some((p) => p.name === n));
function leute(r, leitung) {
  const frei = leitung && !r.gruppe, fehlt = r.fehlt || [], l = [...r.players].sort((a, b) => (a.id === K.conn.id ? -1 : b.id === K.conn.id ? 1 : 0) || a.bot - b.bot || a.id - b.id);
  const zeile = (p) => { const weg = !p.connected, ichs = p.id === K.conn.id, txt = weg ? (fehlt.includes(p.name) ? 'lädt noch' : 'gerade weg') : p.id === r.host ? (r.gruppe ? 'Leitung' : 'Gastgeber') : p.bot ? 'Bot' : p.lvl ? `Stufe ${p.lvl}` : ''; const in_ = [kopf(p.charId), el('span', null, el('b' + (p.name.length > 9 ? '.lang' : ''), { text: p.name, lang: 'de' }), txt ? el('small', null, ichs ? el('i.du', { text: 'du, ' }) : null, txt) : null)]; const kl = 'mensch2' + (weg ? '.weg' : '') + (ichs ? '.ich2' : '');
    return frei && !ichs && !p.bot ? el('button.' + kl, { type: 'button', 'aria-label': `${p.name} aus dem Raum nehmen`, on: { click: () => fragen(`${p.name} aus dem Raum nehmen?`, 'Mit dem Link kann man wieder dazukommen.', 'Herausnehmen', () => K.conn.send({ t: 'kick', id: p.id }), 'Lieber nicht') } }, in_, ico('zu', 16)) : el('div.' + kl, null, in_); };
  return el('div.leute2', { 'data-n': Math.min(6, l.length + neue(r).length) }, l.map(zeile), neue(r).map((n) => el('div.mensch2.fehlt2', null, el('i.kopfb', { 'aria-hidden': 'true' }), el('span', null, el('b', { text: n }), el('small', { text: 'lädt noch' })))));
}
/** Unten: genau eine wichtige Taste, oder der Satz, worauf man wartet. */
function fuss(a, r, leitung, alt) {
  if (a === 'allein') return alt ? btn('Neu anfangen', (e, b) => fragen('Neu anfangen?', 'Dein angefangener Aufstieg geht dabei verloren.', 'Neu anfangen', () => allein(b), 'Lieber weiterspielen'), 'gross') : btn('Los geht’s', (e, b) => allein(b), 'gelb gross' + (startet() ? ' laedt' : ''), { disabled: startet() });
  const wer = r.players.find((p) => p.id === r.host)?.name || 'Die Leitung', zeile = losBis ? el('p.warten', { role: 'status' }, 'Los geht’s in ', el('b', { 'data-los': 1, text: rest() })) : r.fehlt?.length ? el('p.warten', { role: 'status' }, 'Warte auf ', el('b', { text: und(r.fehlt) }), punkte()) : !leitung ? el('p.warten', { role: 'status' }, el('b', { text: wer }), ' startet gleich', punkte()) : null;
  return [zeile, leitung ? btn(a === 'gruppe' ? 'Jetzt los' : 'Los geht’s', (e, b) => { b.disabled = true; setTimeout(() => { b.disabled = false; }, 2500); K.conn.send({ t: 'start' }); }, 'gelb gross') : null];
}
const rest = () => Math.max(0, Math.ceil((losBis - performance.now()) / 1000));
/** Raum: Code, QR und Einladen immer an derselben Stelle. */
const raumKarte = (r) => el('div.raumkarte', null, el('div', null, el('small', { text: 'Raum' }), el('b.code2', { text: r.code }), btn([ico('teilen', 20), 'Einladen'], einladen, 'klein')), el('button.qr2', { type: 'button', 'aria-label': 'QR-Code groß zeigen', on: { click: einladen } }, qr(link(r.code))));

export function aufstellung({ gedreht = false } = {}) {
  if (K.mode !== 'menu') K.menuScene(); if (solo) { solo = false; if (K.conn) K.trennen(); }
  const r = K.room, a = art(), me = r && ichIm(r); if (r && !me) return;
  if (!r && !aufstellung.gelesen) { aufstellung.gelesen = true; wieseLesen('solo'); }
  if (!gedreht) for (const n of ['ende', 'warten', 'moment', 'meldung']) zu(n);
  const leitung = !r || r.host === K.conn.id, alt = r ? null : angefangen(), flach = quer(), neben = flach || breit(), weiter = alt ? btn(['Weiterspielen', el('small', { text: alt.text })], (e, b) => weiterspielen(alt, b), 'gelb gross zweizeilig') : null, held = me ? me.charId : st.char, arte = me ? me.artifact : st.art, bots = r ? r.players.filter((p) => p.bot).length : st.bots, cfg = r ? r.cfg : { modus: st.modus, diff: st.diff }, darf = leitung && a !== 'gruppe';
  const nimm = (x) => { if (x.charId) st.char = x.charId; if (x.artifact) st.art = x.artifact; save(); K.pick = st.char; if (r) K.conn.send({ t: 'lobby', charId: st.char, artifact: st.art }); else aufstellung(); };
  K.pick = held;
  schirm('stell', el('div.stell.' + a + (r && !neben ? ['', '', '', '.eng', '.eng.dicht', '.eng.dicht', '.eng.dicht'][Math.min(6, r.players.length + neue(r).length)] : ''), { 'data-titel': 'Aufstellung' },
    el('div.ecke', null, iconBtn('zurueck', 'Zurück zur Wiese', r ? verlassen : heim, 'zurueck', { 'data-zurueck': 1 }), btn(sym('zahnrad', 25), K.einstellungen, 'rund', { title: 'Einstellungen', 'aria-label': 'Einstellungen' }), vollKnopf()),
    el('div.seite', null, a === 'raum' ? raumKarte(r) : a === 'allein' ? btn([sym('leute'), 'Mit Freunden'], () => raumOeffnen(), 'klein') : freunde ? btn([ico('plus', 20), 'Einladen'], einladen, 'klein') : null),
    el('div.buehne', null, el('b.zahl', { 'aria-hidden': 'true' }), a === 'allein' ? ichSchild() : neben ? leute(r, leitung) : null),
    el('div.blech', null, el('div.roll', null,
      flach ? null : weiter, r && !neben ? leute(r, leitung) : null, kartoffelWahl(held, (id) => nimm({ charId: id })), artefaktWahl(arte, (id) => nimm({ artifact: id })),
      regelZeile(cfg, bots, darf, !!r)), el('footer', null, flach ? weiter : null, fuss(a, r, leitung, alt)))), { back: r ? () => { aufstellung(); verlassen(); } : null });
  if (offen('regeln')) { if (darf) regelFenster(); else zu('regeln'); } losZahl = -1; takt();
}
/** Name und Stufe aus der Spielhalle, unter der eigenen Kartoffel. Ohne Spitznamen steht dort, wozu er gut ist. */
const ichSchild = () => (ich ? el('p.ichschild', null, el('b', { text: ich.name }), ` Stufe ${ich.level || 1}`) : token ? el('p.ichschild', null, el('b', { text: st.name }), ' gerade ohne Netz') : el('button.ichschild', { type: 'button', on: { click: () => namensfrage(() => { aufstellung(); freundeHolen(); }, { grund: 'Mit einem Spitznamen sammelst du XP und Erfolge und stehst auf der Bestenliste. Bitte nicht deinen echten vollen Namen.' }) } }, el('b', { text: 'Spitznamen wählen' }), ' für XP und Erfolge'));
const verlassen = () => { const r = K.room, andere = r?.players.some((p) => !p.bot && p.connected && p.id !== K.conn?.id); if (!andere) { heim(); return; } fragen('Zurück zur Wiese?', r.gruppe ? 'Die anderen gehen dann ohne dich in den Turm.' : 'Die anderen bleiben im Raum.', 'Zurück zur Wiese', heim, 'Hierbleiben'); };
/** Rückfrage ohne Rot: Rot ist für Löschen und Fehler da. */
function fragen(titel, text, ja, fn, nein, bleib = () => {}) { schirm('frage', el('div.fenster.schmal', { 'data-titel': titel }, el('h2', { text: titel }), text ? el('p.text', { text }) : null, btn(ja, () => { zu('frage'); fn(); }, 'gross'), btn(nein, () => { zu('frage'); bleib(); }, 'gelb gross', { 'data-zurueck': 1 })), { over: true, back: () => {} }); }
const SYM = { leute: 'M9 11a3.3 3.3 0 1 0 0-6.6 3.3 3.3 0 0 0 0 6.6zM2.8 19.5c.6-3.4 2.9-5.2 6.2-5.2s5.6 1.8 6.2 5.2M18.5 8v6M21.5 11h-6', zahnrad: 'M10.3 5.2l.1-2.5h3.2l.1 2.5a7 7 0 0 1 1.9.8l1.9-1.7 2.2 2.2L18 8.4a7 7 0 0 1 .8 1.9l2.5.1v3.2l-2.5.1a7 7 0 0 1-.8 1.9l1.7 1.9-2.2 2.2-1.9-1.7a7 7 0 0 1-1.9.8l-.1 2.5h-3.2l-.1-2.5a7 7 0 0 1-1.9-.8l-1.9 1.7-2.2-2.2L6 15.6a7 7 0 0 1-.8-1.9l-2.5-.1v-3.2l2.5-.1A7 7 0 0 1 6 8.4L4.3 6.5l2.2-2.2L8.4 6a7 7 0 0 1 1.9-.8zM12 9.1a2.9 2.9 0 1 0 0 5.8 2.9 2.9 0 0 0 0-5.8z' };
const sym = (n, s = 20) => el('span.ico', { 'aria-hidden': 'true', html: `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="${SYM[n]}"/></svg>` });

function takt() {
  if (!losBis) { const z = $('.stell .zahl'); if (z?.textContent) z.textContent = ''; return; } const s = rest(); if (s === losZahl) return; losZahl = s;
  for (const e of document.querySelectorAll('[data-los]')) e.textContent = s; const z = $('.stell .zahl'); if (z) { z.textContent = s > 0 && s <= 5 ? s : ''; z.classList.remove('hops2'); void z.offsetWidth; z.classList.add('hops2'); } if (s > 0 && s <= 3) ton('glocke', { g: 0.5, p: 1 + (3 - s) * 0.12 });
}
/** Die Kartoffeln hinter dem Schirm: allein alle drei zur Wahl, im Raum meine vorn und die anderen daneben. Hinter dem Ergebnis stehen sie auch. */
export function szene(dt, arena) {
  takt(); const hoch = innerHeight > innerWidth, r = !solo && K.room?.state === 'lobby' ? K.room : null, y = -arena.halfH + 175, HX = { pommes: -62, knolle: 0, suess: 66 }, jetzt = performance.now(); let l, f = 0, n = 3;
  if (r) { const me = ichIm(r), rest_ = r.players.filter((p) => p !== me && p.connected), li = Math.ceil(rest_.length / 2), re = rest_.length - li; n = rest_.length + 1; f = (re - li) * 27; l = [me, ...rest_].filter(Boolean).map((p, i) => { const k = i ? ((i - 1) >> 1) + 1 : 0, s = i % 2 ? -1 : 1; return { id: 100 + p.id, charId: p.charId, x: s * k * 54, y: y + 12 - k * 9, froh: jetzt - (neuDa.get(p.id) || 0) < 2600 }; }); } else { const w = CHARACTERS[st.char] ? st.char : 'knolle'; f = HX[w]; l = HELDEN.map((c) => ({ id: c, charId: c, x: HX[c], y: y + (c === 'knolle' ? 14 : 0), froh: c === w })); }
  // Die Figuren stehen immer ganz auf der freien Fläche zwischen Kopf und Wahl, egal wie viel gerade darunter steht: Größe nach Platz, Füße auf den unteren Rand
  const V = K.V, S = V.sicht || (V.sicht = { zoom: 0.42, pitch: 13, hoch: hoch ? -1.15 : 0.55, seite: hoch ? 0 : 2.1 }), b = $('.stell .buehne'), q = b?.getBoundingClientRect(), tasten = !b && quer() ? $('.ende2>.tasten')?.getBoundingClientRect() : null, schild = b?.lastElementChild, unten = q && (schild.matches('.zahl') ? q.bottom - 10 : schild.getBoundingClientRect().top - 12), ziel = q?.width ? { x: q.left + q.width / 2, y: unten, h: unten - q.top } : tasten ? { x: tasten.left + tasten.width / 2, y: tasten.top - 12, h: tasten.top - 24 } : hoch ? { x: innerWidth / 2, y: innerHeight * 0.24, h: innerHeight * 0.2 } : { x: innerWidth * 0.72, y: innerHeight * 0.62, h: innerHeight * 0.4 };
  // Am Handy quer ist die Bühne schmal: Alle sollen nebeneinander darauf passen (Breite der Reihe in Metern), und keiner höher sein als der Platz über den Namen
  const platz = quer() && (q || tasten)?.width; S.zoom = platz ? Math.max(0.38, innerHeight / 10.8 * (r ? 1.2 + (n - 1) * 1.35 : 4.3) / platz, 0.13 * innerHeight / Math.max(50, ziel.h))
    : Math.max(hoch ? [0.42, 0.42, 0.46, 0.52, 0.66, 0.78, 0.92][n] : [0.4, 0.4, 0.42, 0.44, 0.52, 0.6, 0.68][n], (hoch ? 64 * innerWidth / 390 : 64 * innerHeight / 800) / Math.max(60, ziel.h)); S.pitch = hoch ? 13 : 11;
  if (platz) ziel.y -= 0.3 * Math.max(0, ziel.h - 0.13 * innerHeight / S.zoom); // bleibt oben viel frei (kleine Reihe zu sechst), rücken sie etwas hinauf, sonst schaut man über die Mauer ins Schwarze
  V.toScreen(f / 40, 0, (y + 12) / 40, FUSS); V.toScreen(f / 40, 1, (y + 12) / 40, KOPF); const m = FUSS.y - KOPF.y; if (m > 20) { S.hoch = Math.max(-4, Math.min(3, S.hoch + (ziel.y - FUSS.y) / m)); if (!hoch) S.seite = Math.max(-4, Math.min(6, (V.mx || 0) + (ziel.x - FUSS.x) / m)); }
  K.V.frame({ players: l.map((p) => ({ ...p, facing: Math.PI / 2, moving: false, rolling: 0, downed: false, out: false, hp: 1, maxHp: 1, invuln: 0, weapons: [CHARACTERS[p.charId].weapon], clip: p.froh ? 'jubeln' : 'stehen' })), enemies: [], projs: [], hprojs: [], pickups: [], fields: [], allies: [], turrets: [], mines: [], bombs: [], orbiters: [], arena }, dt, { x: f, y, lookX: 0, lookY: 0 }, { menu: 'nah' });
}

// ------------------------------------------------------------------ Einladen
const link = (code) => `${location.origin}${location.pathname}?r=${code}`;
/** QR-Code. Das Werkzeug dafür kommt erst, wenn es gebraucht wird. */
function qr(text) {
  const k = el('span.qr'); const mal = () => { const q = window.qrcode(0, 'M'); q.addData(text); q.make(); k.innerHTML = q.createSvgTag({ cellSize: 3, margin: 1, scalable: true }); };
  if (window.qrcode) mal(); else { qrDa = qrDa || new Promise((ok) => document.head.append(el('script', { src: K.url('qrcode.js'), on: { load: ok } }))); qrDa.then(mal); } return k;
}
async function freundeHolen() { if (!ich) return; try { const r = await api('GET', '/api/me/freunde'); const neu = r.ok && Array.isArray(r.data.freunde) ? r.data.freunde : null, gab = !!freunde; freunde = neu; if (offen('einladung')) einladenZeichnen(); else if (!!neu !== gab && offen('stell')) nachTipp(() => offen('stell') && !unterwegs() && aufstellung()); } catch { /* bleibt, wie es war */ } }
const gefragt = new Map();
function einladen() { if (!K.room) { raumOeffnen(einladen); return; } einladenZeichnen(); freundeHolen(); clearInterval(einladen.uhr); einladen.uhr = setInterval(() => { if (offen('einladung')) freundeHolen(); else clearInterval(einladen.uhr); }, 15000); }
function einladenZeichnen() {
  const r = K.room; if (!r) return; const on = (freunde || []).filter((f) => f.online && !r.players.some((p) => p.uid === f.id)), offenRaum = !r.gruppe, t = Date.now();
  const einer = (f) => { const schon = t - (gefragt.get(f.id) || 0) < 20000; return el('div.freund', null, el('span', null, el('b', { text: f.name }), f.wo ? el('small', { text: f.wo }) : null), btn(schon ? 'Eingeladen ✓' : 'Einladen', async (e, b) => { b.disabled = true; let q; try { q = await api('POST', '/api/me/einladen', { uid: f.id }); } catch { q = { ok: false, data: {} }; } if (q.ok) { gefragt.set(f.id, Date.now()); setTimeout(() => offen('einladung') && nachTipp(einladenZeichnen), 20100); ton('edel', { g: 0.5 }); b.replaceChildren('Eingeladen ✓'); } else { b.disabled = false; hinweis(q.data.error || 'Das hat nicht geklappt. Versuch es noch einmal.', 'schlimm'); } }, schon ? 'klein' : 'klein gelb', { disabled: schon })); };
  schirm('einladung', el('div.fenster.einladefenster', { 'data-titel': 'Einladen' }, el('header', null, el('h2', { text: 'Einladen' }), iconBtn('zu', 'Schließen', () => zu('einladung'), 'zurueck', { 'data-zurueck': 1 })), el('div.roll', null,
    freunde ? el('div.feld.liste', null, el('span', { text: 'Freunde, die gerade da sind' }), on.length ? on.map(einer) : el('p.text', { text: freunde.length ? 'Gerade ist niemand von deinen Freunden da. Schick ihnen den Link.' : 'Du hast noch keine Freunde in der Spielhalle. Auf der Wiese kannst du welche hinzufügen.' })) : null,
    offenRaum ? el('div.qrgross', null, qr(link(r.code)), el('p.klein', null, 'Mit dem Handy abfotografieren. Der Code ist ', el('b', { text: r.code }), '.')) : null), offenRaum ? btn([ico('teilen', 22), 'Link teilen'], teilen, freunde && on.length ? 'gross' : 'gelb gross') : null), { over: true, back: () => {} });
}
async function teilen() {
  const u = link(K.room.code); try { if (navigator.share) { await navigator.share({ title: 'Potato Dungeons', text: `Komm mit in den Knollenturm, Raum ${K.room.code}`, url: u }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(u); hinweis('Link kopiert', 'gut', 1800); } catch { hinweis(u, '', 9000); }
}

// ------------------------------------------------------------------ Pause, Warten, Einstellungen
export function pauseFenster(stehen) {
  const netz = K.mode === 'netz'; schirm('pause', el('div.fenster.schmal', null, el('header.titel', null, el('h2', { text: stehen ? 'Pause' : 'Menü' }), vollKnopf()), stehen ? null : el('p.text', { text: 'Die anderen spielen weiter, pass auf deine Kartoffel auf.' }), btn('Weiter', K.weiterSpielen, 'gelb gross', { 'data-zurueck': 1 }),
    netz && (freunde || !K.room?.gruppe) ? btn([ico('plus', 20), 'Einladen'], einladen, 'gross') : null, btn('Turmkarte', () => K.karteFenster(K.ebene(), st.char), 'gross'), btn('Einstellungen', K.einstellungen, 'gross'),
    btn('Zurück zur Wiese', () => (stehen ? gehenFrage(netz) : fragen('Zurück zur Wiese?', 'Die anderen spielen ohne dich weiter.', 'Zurück zur Wiese', heim, 'Weiterspielen', K.weiterSpielen)), 'gross still')), { over: true, back: K.weiterSpielen });
}
/** Allein mitten im Aufstieg: nur kurz weg (er wartet) oder beenden (Ergebnis und XP). */
function gehenFrage(netz) {
  schirm('frage', el('div.fenster.schmal', null, el('h2', { text: 'Zurück zur Wiese?' }), el('p.text', { text: 'Dein Aufstieg wartet zwei Wochen lang auf dich.' + (K.phase() === 'wave' ? ' Diese Ebene beginnst du dann von vorn.' : '') }), btn('Weiterspielen', () => { zu('frage'); K.weiterSpielen(); }, 'gelb gross', { 'data-zurueck': 1 }), btn('Zurück zur Wiese', heim, 'gross'),
    btn(['Aufstieg beenden', el('small', { text: netz ? 'mit Ergebnis und XP' : 'mit Ergebnis' })], () => { zu('frage'); if (netz) { K.weiterSpielen(); K.conn.send({ t: 'aufgeben' }); } else K.aufgeben(); }, 'gross still zweizeilig')), { over: true, back: () => {} });
}
export function warteSchirm(m) {
  zu('moment'); const viele = m.names.length > 1, wer = und(m.names); schirm('warten', el('div.fenster.schmal', null, el('h2', { text: 'Gleich bist du dabei' }), el('p.text', { text: m.letzte ? `${wer} ${viele ? 'kämpfen' : 'kämpft'} gerade gegen den König. Danach geht es gemeinsam weiter.` : `${wer} ${viele ? 'sind' : 'ist'} auf Ebene ${m.ebene}, ${m.raum}. Ist sie geschafft, kommst du von selbst dazu.` }), punkte(), btn('Zurück zur Wiese', heim, 'gross', { 'data-zurueck': 1 })), { over: true, replace: offen('warten'), back: heim });
}
const tonWieHalle = () => setStumm(lies('play.mute') === '1');
/** Oben in den Einstellungen: Anleitung und der gemeinsame Tonschalter der Spielhalle. Der Spitzname steht am Konto und lässt sich hier nicht ändern. */
export const einstellungenOben = (neu) => [btn([ico('frage', 22), 'So geht’s'], K.hilfe, 'breit'), el('label.schalter', null, el('span', { text: 'Ton' }), el('input', { type: 'checkbox', role: 'switch', checked: lies('play.mute') !== '1', on: { change: (e) => { schreib('play.mute', e.target.checked ? '0' : '1'); tonWieHalle(); neu(); } } }))];

// ------------------------------------------------------------------ Ergebnis
export function lohnNeu(m) { const alt = ich ? { xp: ich.xp, level: ich.level } : null; lohn = { ...m, alt }; if (m.lohn && ich) { ich.xp = m.lohn.total; ich.level = m.lohn.level; api('GET', '/api/me').then((r) => { if (r.ok) angemeldet(r.data.user); }).catch(() => {}); } if (m.stand) uebernimm(m.stand.progress || m.stand); lauf = null; }
const satz = (a) => { const t = String(a.desc || '').replace(/^Potato Dungeons: /, ''); return t.charAt(0).toUpperCase() + t.slice(1); };
function xpBlock(netz, zeit) {
  const L = netz ? lohn?.lohn : null; if (!L) { if (gastLauf && ich) return el('p.neu', { text: `Schön, dass du da bist, ${ich.name}. Ab dem nächsten Aufstieg gibt es XP.` }); if (gastLauf) return el('div.xpb', null, el('p.text', null, 'Mit einem Spitznamen bekommst du dafür XP und Erfolge. ', el('button.verweis', { type: 'button', text: 'Spitznamen wählen', on: { click: () => namensfrage(() => endeZeichnen?.()) } }))); return el('p.text', { text: !netz ? 'Ohne Netz gespielt, dafür gibt es keine XP.' : zeit < 45 ? 'Für so einen kurzen Versuch gibt es noch keine XP.' : 'XP gab es dafür dieses Mal keine.' }); }
  const u = ich, passt = u && u.nextLevelXp > u.levelXp && L.total >= u.levelXp && L.total <= u.nextLevelXp, k = passt ? (L.total - u.levelXp) / (u.nextLevelXp - u.levelXp) : 1, v = passt && !L.levelUp && lohn.alt ? Math.max(0, (lohn.alt.xp - u.levelXp) / (u.nextLevelXp - u.levelXp)) : 0;
  return el('div.xpb' + (L.levelUp ? '.hoch' : ''), null, el('div', null, el('b', { text: `+${L.xp} XP` }), el('span', { text: L.levelUp ? `Du bist jetzt Stufe ${L.level}!` : `Stufe ${L.level}` })), el('div.xpbalken', { style: { '--v': v, '--k': k } }, el('i')), L.punkte ? el('p.klein', { text: `${L.punkte.toLocaleString('de-DE')} Punkte für die Bestenliste` }) : null, L.achievements?.length ? el('ul.erfolge' + (L.achievements.length > 2 ? '.viele' : ''), null, L.achievements.map((a) => el('li', { title: satz(a) },  el('span.stern', { 'aria-hidden': 'true', html: '<svg viewBox="0 0 24 24" width="30" height="30"><path d="M12 2.2l2.9 6.1 6.7.8-4.9 4.6 1.3 6.6-6-3.3-6 3.3 1.3-6.6L2.4 9.1l6.7-.8z" fill="currentColor"/></svg>' }), el('span', null, el('b', { text: a.title }), L.achievements.length > 2 ? null : el('small', { text: satz(a) }))))) : null);
}
/** Der Aufstieg ging zu Ende, während die Seite neu geladen hat: Ergebnis gleich zeigen. Wer nur gewartet hat, war nicht dabei. */
export function endeSofort(m) { const me = m.result.players.find((p) => p.id === K.conn?.id); if (me) { for (const n of ['moment', 'warten', 'stell']) zu(n); ende(m.result, me, {}, true); } }
/** Ergebnis: was war, was es dafür gibt, und wie es weitergeht. Leitung: nochmal oder alle zurück. Alle anderen: zurück, oder warten, bis sie neu startet. */
export function ende(r, me, n, netz) {
  gastLauf = !netz && !ich; if (!netz) { st.offen = true; save(); } const M = MODI[r.modus].name, meist = Math.max(1, ...r.players.map((p) => p.dmg)), hilfe = r.players.some((p) => p.revives > 0), viele = r.players.length > 1;
  if (netz && lohn?.lohn) { folge([72, 76, 79], { step: 0.08 }); if (lohn.lohn.levelUp) folge([60, 64, 67, 72, 76, 79, 84], { step: 0.09, delay: 0.3, len: 0.5 }); }
  endeZeichnen = () => {
    const R = K.room, host = !!R && R.host === K.conn?.id, andere = R && !solo ? R.players.filter((p) => !p.bot && p.connected && p.id !== K.conn?.id) : [], wer = R?.players.find((p) => p.id === R.host)?.name;
    const start = () => { if (!netz) { K.startLokal(); return; } if (!R) { solo = false; aufstellung(); return; } K.conn.send({ t: 'start' }); };
    const tasten = !andere.length ? [btn('Nochmal', start, 'gelb gross'), btn('Zur Aufstellung', () => { zu('ende'); aufstellung(); }, 'gross'), btn('Zurück zur Wiese', heim, 'gross still', { 'data-zurueck': 1 })]
      : host ? [btn('Nochmal', () => { K.conn.send({ t: 'nochmal' }); zu('ende'); aufstellung(); }, 'gelb gross'), btn('Alle zurück zur Wiese', (e, b) => { b.disabled = true; K.conn.send({ t: 'heim' }); setTimeout(heim, 1500); }, 'gross', { 'data-zurueck': 1 })]
      : [el('p.warten', { role: 'status' }, el('b', { text: wer || 'Die Leitung' }), ' kann eine neue Runde starten', punkte()), btn('Zurück zur Wiese', heim, 'gross', { 'data-zurueck': 1 })];
    schirm('ende', el('div.fenster.ende.ende2' + (r.won ? '.sieg' : ''), { 'data-titel': 'Ergebnis' }, el('h2', { text: r.won ? 'Der Turm ist frei!' : 'Zu Püree verarbeitet' }), el('div.roll', null,
      el('p.text', { text: r.won ? `Der Kartoffelkönig ist besiegt, nach ${K.zeitText(r.time)} Minuten beim ${M}.` : r.ebene >= r.ebenen ? 'Ganz oben, und dann war der König dieses Mal stärker.' : `Ebene ${r.ebene} von ${r.ebenen}: ${raumVon(r.ebene).name}. Weiter ging es beim ${M} dieses Mal nicht.` }),
      n.zeit ? el('p.neu', { text: n.alt ? `Dein schnellster Aufstieg! Vorher: ${K.zeitText(n.alt)}` : 'Dein erster ganzer Aufstieg!' }) : n.best ? el('p.neu', { text: `So hoch warst du beim ${M} noch nie.` }) : null, xpBlock(netz, r.time),
      el('table.tabelle2', null, el('thead', null, el('tr', null, ['', 'Stufe', 'Besiegt', 'Schaden', ...(hilfe ? ['Geholfen'] : [])].map((t) => el('th', { text: t, scope: 'col' })))), el('tbody', null, r.players.map((p) => el('tr' + (p.id === me?.id ? '.ich2' : ''), null, el('th', { scope: 'row' }, el('div', null, kopf(p.charId), el('span', { text: p.id === me?.id && !ich ? 'Du' : p.name }))), [p.level, p.kills, p.dmg.toLocaleString('de-DE'), ...(hilfe ? [p.revives] : [])].map((v, i) => el('td' + (i === 2 && p.dmg === meist && viele ? '.top' : ''), { text: String(v) }))))))), el('div.tasten', null, tasten)), { back: andere.length && host ? () => { endeZeichnen(); fragen('Zurück zur Wiese?', 'Willst du nur für dich gehen? Die anderen bleiben.', 'Nur ich', heim, 'Hierbleiben'); } : heim });
  };
  endeZeichnen();
}
