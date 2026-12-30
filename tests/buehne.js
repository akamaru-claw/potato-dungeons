// Prüfbühne ohne Browser: das echte client/src/main.js läuft in einem nachgebauten Dokument (jsdom), nur die 3D-Ansicht ist eine Attrappe.
// Eigene Uhr, darum laufen Minuten in Sekunden. Findet Hänger in Schirmen, Lager und Räumen.
// Grenze: es gibt kein Layout. Ob ein Knopf klein, außerhalb des Bildes oder von etwas überdeckt ist, sieht nur der echte Browser (tools/weiter.mjs, tools/wege.mjs).
import { JSDOM, VirtualConsole } from 'jsdom';
import esbuild from 'esbuild';
import { EventEmitter } from 'node:events';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), BASIS = 1_790_000_000_000;
const ENGINE = `export const QUALITY = { low: { label: 'Niedrig' }, mid: { label: 'Mittel' }, high: { label: 'Hoch' } }, QIDS = ['low', 'mid', 'high'], guessQuality = () => 'low';`;
const VIEW = `export const ENEMY_MODELS = [];
export class View {
  static async create() { return new View(); }
  constructor() { this.gpu = this.kind = 'Attrappe'; this.qid = 'low'; this.heroes = new Map(); this.boss = null; this.stop = 0; this.restDone = true; this.stage = { res: 1 }; this.pace = { auto: false, fps: 60, tick() {} }; this.app = { on: (n, f) => { window.__bild = f; } }; }
  async load(l, f) { f(1); } loadRest() {} setArena() {} events() {} frame() {} setQuality(q) { this.qid = q; } toScreen(x, y, z, o) { o.x = 200; o.y = 300; return o; }
}`;
const HTML = `<!doctype html><html lang="de"><body><canvas id="bild"></canvas><div id="rot"></div><div id="schilder"></div><div id="turmkarte" hidden></div><div id="hud" hidden></div><div id="stick" hidden><i></i></div><div id="blende"></div><div id="ansage" hidden></div><div id="schirme"></div><div id="funk" hidden></div><div id="hinweise"></div><div id="laden"><h1></h1><div class="balken"><i></i></div><span></span></div></body></html>`;
const code = {};
/** halle: Fassung für die Spielhalle (Bauziel „spielhalle“). */
export async function buendel(halle = false) {
  if (!code[halle]) code[halle] = (await esbuild.build({ define: { __SPIELHALLE__: String(halle) }, absWorkingDir: ROOT, entryPoints: ['client/src/main.js'], bundle: true, format: 'iife', target: 'es2022', write: false, legalComments: 'none', logLevel: 'error',
    plugins: [{ name: 'attrappe', setup(b) { b.onResolve({ filter: /render\/(view|engine)\.js$/ }, (a) => ({ path: a.path, namespace: 'attrappe' })); b.onLoad({ filter: /./, namespace: 'attrappe' }, (a) => ({ contents: a.path.includes('view') ? VIEW : ENGINE })); } }] })).outputFiles[0].text;
  return code[halle];
}

/** Gemeinsame Uhr für alle Fenster (und den Server). */
export class Uhr {
  constructor() { this.t = 1000; this.n = 1; this.liste = new Map(); this.sprung = 0; }
  auf(fn, ms = 0, takt = 0) { const id = this.n++; this.liste.set(id, { fn, um: this.t + Math.max(0, +ms || 0), takt }); return id; }
  ab(id) { this.liste.delete(id); }
  /** Etwas, das aus dem Netz kommt. Hat der Browser solange blockiert, sind wie im echten erst die abgelaufenen Uhren dran und dann das Netz (gemessen am 30.12.2026 in Chrome). */
  ausNetz(fn, weg = 0) { const soll = this.t + weg; return this.auf(() => { if (this.t - soll > 300) this.auf(fn, 1); else fn(); }, weg); }
  /** sprung: So lange blockiert der Browser beim nächsten Schritt am Stück (3D-Szene, Shader). */
  vor(ms) { this.t += ms + this.sprung; this.sprung = 0; for (let r = 0; r < 50; r++) { const d = [...this.liste].filter(([, x]) => x.um <= this.t).sort((a, b) => a[1].um - b[1].um || a[0] - b[0]); if (!d.length) return; for (const [id, x] of d) { if (!this.liste.has(id)) continue; if (x.takt) x.um = this.t + x.takt; else this.liste.delete(id); x.fn(); } } }
  jetzt() { return BASIS + this.t; }
}

/** Verbindung zum echten Host (server/host.js) ohne Netz. netz stellt schlechte Leitungen nach: plan(n) sagt für die n-te Leitung 'zu' (abgelehnt), 'still' (meldet sich nie),
 *  'stumm' (geht auf, antwortet aber nie) oder nach wie vielen Millisekunden sie aufgeht, beim(n) läuft, wenn sie bestellt wird. Danach stehen in netz: wege (alle Leitungen),
 *  zugleich (höchstens so viele waren auf einmal offen oder unterwegs) und ersetzt (vom Server verdrängt, Code 4000). */
const leitung = (host, uhr, netz = {}, weg = 20) => class {
  constructor() {
    this.readyState = 0; const c = this, s = (this.s = new EventEmitter()), nr = (netz.wege ||= []).push(this) - 1, plan = netz.plan?.(nr); netz.zugleich = Math.max(netz.zugleich || 0, netz.wege.filter((x) => x.readyState < 2).length); netz.beim?.(nr);
    Object.assign(s, { readyState: 1, bufferedAmount: 0, send(d) { const x = typeof d === 'string' ? d : d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength); uhr.auf(() => { if (c.readyState === 1) c.onmessage?.({ data: x }); }, weg); }, ping() { s.emit('pong'); }, terminate() { s.close(1006); },
      close(code = 1000) { if (s.readyState === 3) return; s.readyState = 3; if (code === 4000) netz.ersetzt = (netz.ersetzt || 0) + 1; uhr.auf(() => { s.emit('close'); if (c.readyState !== 3) { c.readyState = 3; c.onclose?.({ code }); } }, weg); } });
    if (plan === 'zu') { uhr.auf(() => { if (c.readyState !== 0) return; c.readyState = 3; c.onerror?.({}); c.onclose?.({ code: 1006 }); }, weg); return; } if (plan === 'still') return;
    uhr.ausNetz(() => { if (c.readyState !== 0 && !netz.trotzdem) return; c.readyState = 1; if (plan !== 'stumm') host.onConn(s, '10.0.0.1'); c.onopen?.({}); }, typeof plan === 'number' ? plan : weg);
  }
  send(d) { if (this.readyState === 1) uhr.auf(() => { if (this.s.readyState === 1) this.s.emit('message', Buffer.from(String(d)), false); }, weg); }
  close(code = 1005) { if (this.readyState === 3) return; this.readyState = 3; uhr.auf(() => { this.s.readyState = 3; this.s.emit('close'); this.onclose?.({ code }); }, weg); }
};

export const luft = () => new Promise((r) => setImmediate(r));

export class Buehne {
  /** @param o.speicher localStorage-Inhalt (für „neu geladen“), o.uhr gemeinsame Uhr, o.host für Räume, o.adresse z. B. '?r=ABCD', o.halle: Fassung für die Spielhalle, host ist dann ihr Nachbau (tools/halle-nachbau.mjs), o.quer: Das Handy liegt schon quer, o.vorher(w): am Fenster etwas ändern, bevor das Spiel startet, o.netz: schlechtes Netz nachstellen (siehe leitung), dazu abruf(pfad): 'zu', 'still' oder Millisekunden bis zur Antwort */
  static async neu(o = {}) {
    const b = new Buehne(), uhr = (b.uhr = o.uhr || new Uhr()), netz = (b.netz = o.netz || {}); b.fehler = []; b.host = o.host || null;
    b.gegangen = 0; const vc = new VirtualConsole(); for (const k of ['error', 'warn', 'jsdomError']) vc.on(k, (...a) => /navigation/.test(String(a[0]?.message)) ? b.gegangen++ /* jsdom kann keine andere Seite öffnen und meldet das nur */ : b.fehler.push(a.map((x) => (x && x.stack) || String(x)).join(' ').slice(0, 500)));
    const dom = new JSDOM(HTML, { url: (o.halle ? 'https://spielhalle.test/pd/' : 'https://dungeon.test/') + (o.adresse || ''), runScripts: 'outside-only', virtualConsole: vc }), w = (b.w = dom.window); b.dom = dom; b.d = w.document;
    for (const k in o.speicher || {}) w.localStorage.setItem(k, o.speicher[k]);
    w.innerWidth = o.quer ? 844 : 390; w.innerHeight = o.quer ? 390 : 844; Object.defineProperty(w.performance, 'now', { value: () => uhr.t }); w.Date.now = () => uhr.jetzt();
    w.setTimeout = (f, ms, ...a) => uhr.auf(() => f(...a), ms); w.setInterval = (f, ms, ...a) => uhr.auf(() => f(...a), ms, Math.max(1, ms)); w.clearTimeout = w.clearInterval = (id) => uhr.ab(id); w.requestAnimationFrame = (f) => uhr.auf(() => f(uhr.t), 16);
    Object.assign(w, { matchMedia: (q) => b.grenze(q, !!o.halle), fetch: async (u, x = {}) => { const h = o.halle && b.host && !b.ohneNetz && String(u).startsWith('/api/'); const plan = netz.abruf?.(String(u)); if (!h || plan === 'zu') throw new Error('kein Netz'); if (plan != null) await new Promise((ok, nein) => { if (plan !== 'still') uhr.ausNetz(ok, plan); x.signal?.addEventListener('abort', () => nein(new Error('abgebrochen'))); }); const r = b.host.api(x.method || 'GET', String(u), x.body ? JSON.parse(x.body) : {}, (x.headers?.Authorization || '').replace('Bearer ', '')); return { ok: r.status < 400, status: r.status, json: async () => JSON.parse(JSON.stringify(r.data)) }; }, AbortController, TextEncoder, TextDecoder, prompt() {}, PDN_DATEIEN: {}, PDN_BILDER: { ids: ['x'], cols: 12, rows: 9 }, WebSocket: b.host ? leitung(b.host, uhr, netz) : class { constructor() { this.readyState = 3; uhr.auf(() => this.onerror?.({}), 5); } close() {} } });
    Object.defineProperty(w.navigator, 'onLine', { configurable: true, get: () => netz.an !== false });
    w.Element.prototype.scrollTo = w.Element.prototype.scrollIntoView = function () {}; b.d.fonts = { load: async () => [] };
    o.vorher?.(w); w.eval(await buendel(!!o.halle)); for (let i = 0; i < 400 && (!w.PDN || (w.PDN.mode !== 'menu' && w.PDN.mode !== 'netz')); i++) { b.bild(); await luft(); } if (!w.PDN || w.PDN.mode === 'laden') throw new Error('Spiel startet nicht: ' + b.fehler.join(' | ')); return b;
  }
  get P() { return this.w.PDN; }
  get W() { return this.w.PDN.W; }
  speicher() { return Object.fromEntries(Object.entries({ ...this.w.localStorage })); }
  schliessen() { this.w.dispatchEvent(new this.w.Event('pagehide')); this.w.__bild = null; this.dom.window.close(); }
  /** n Bilder weiter (allein; mit Server siehe Raumtest). */
  bild(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) { this.uhr.vor(dt * 1000); this.w.__bild?.(dt); } }
  nurBild(dt) { this.w.__bild?.(dt); }
  // --- Was ist zu sehen, was lässt sich antippen? ---
  schirme() { return [...this.d.querySelectorAll('#schirme > .schirm:not(.drunter)')]; }
  oben() { const s = this.schirme(); return s.filter((x) => x.classList.contains('ueber')).pop() || s.pop() || null; }
  name() { return this.oben()?.classList[1] || ''; }
  bild_() { return this.schirme().map((s) => s.classList[1]).join('+'); }
  knoepfe() {
    const o = this.oben(); if (!o) { const h = this.d.querySelector('#hud'); return h.hidden ? [] : [...h.querySelectorAll('button')]; }
    return [...o.querySelectorAll('button:not([disabled])')].filter((e) => { if (e.closest('[hidden]')) return false; const sp = e.closest('.sp'); return !sp || sp.classList.contains(sp.closest('.roll').dataset.tab + '-sp'); });
  }
  knopf(text) { return this.knoepfe().find((e) => `${e.getAttribute('aria-label') || ''} ${e.textContent}`.includes(text)); }
  // --- Finger ---
  _e(ziel, typ, id = 1) { const e = new this.w.Event(typ, { bubbles: true, cancelable: true }); Object.assign(e, { pointerId: id, pointerType: 'touch', clientX: 90, clientY: 600, button: 0 }); ziel.dispatchEvent(e); }
  runter(ziel = this.d.querySelector('#bild')) { this.finger = ziel; this._e(ziel, 'pointerdown'); }
  hoch() { const z = this.finger; if (!z) return; this.finger = null; const da = z.isConnected; this._e(da ? z : this.d.body, 'pointerup'); if (da && z.tagName === 'BUTTON' && this.knoepfe().includes(z)) z.click(); }
  /** Knopf antippen wie mit dem Finger: Wird er währenddessen ersetzt oder zugedeckt, zählt der Tipp nicht. */
  tipp(z, ms = 60, vor = (n) => this.bild(n)) { if (!z) return false; this.runter(z); vor(Math.max(1, Math.round(ms / 16.7))); this.hoch(); vor(2); return true; }
  taste(code) { const e = new this.w.Event('keydown', { bubbles: true, cancelable: true }); Object.assign(e, { code, repeat: false }); this.d.body.dispatchEvent(e); }
  async zurueck() { this.w.history.back(); for (let i = 0; i < 4; i++) { this.bild(); await luft(); } }
  versteckt(v) { Object.defineProperty(this.d, 'hidden', { value: v, configurable: true }); this.d.dispatchEvent(new this.w.Event('visibilitychange')); }
  /** Bildgrenzen: Nur ob ein Handy quer liegt, folgt aus der Größe, alles andere steht fest wie bisher (Finger, kein großer Bildschirm). */
  grenze(q, halle) { const w = this.w, alle = (this.grenzen ||= new Map()); if (!alle.has(q)) { const m = new w.EventTarget(); Object.defineProperty(m, 'matches', { get: () => (/max-height:480/.test(q) ? w.innerHeight <= 480 && w.innerWidth >= 560 : /display-mode/.test(q) ? false : !(halle && /min-width:900/.test(q))) }); m.war = m.matches; alle.set(q, m); } return alle.get(q); }
  /** Handy drehen: Der Browser meldet erst die neue Größe, dann die Bildgrenzen. */
  drehen(breit, hoch) { const w = this.w; w.innerWidth = breit; w.innerHeight = hoch; w.dispatchEvent(new w.Event('resize')); for (const m of this.grenzen?.values() || []) if (m.matches !== m.war) { m.war = m.matches; const e = new w.Event('change'); e.matches = m.matches; m.dispatchEvent(e); } }
  /** Ein vernünftiger nächster Tipp für den Schirm, der gerade obenauf liegt. Liefert den Namen des Schirms oder null, wenn es nichts zu tippen gibt. */
  weiter(vor) {
    const n = this.name(), z = { karten: () => this.d.querySelector('.schirm.karten button.karte:not([disabled])'), fund: () => this.knopf('Anlegen'), frage: () => this.knoepfe().pop(), einst: () => this.knopf('Schließen'), hilfe: () => this.knopf('Schließen'), pause: () => this.knopf('Weiter'), turmkarte: () => this.knopf('Schließen'),
      // Zwischenstopp: offene Belohnung wählen (abwechselnd ein Angebot und den Punkt), sonst der Hauptknopf unten
      lager: () => (this.oben().dataset.tab === 'lohn' ? (this.nr = (this.nr || 0) + 1) % 3 ? this.oben().querySelector('.lohn:not([disabled])') || this.oben().querySelector('.punktwahl') : this.oben().querySelector('.punktwahl') : this.oben().querySelector('footer .knopf.gross')) }[n]?.();
    if (!z || !this.knoepfe().includes(z)) return null; this.tipp(z, 60, vor); return n;
  }
}
