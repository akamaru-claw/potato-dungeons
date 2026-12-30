// Kleiner Nachbau der Spielhalle für Tests und zum Ansehen: Konten, /api/me…, Gruppen, Räume unter /pd/ws, alles nur im Speicher.
// Er hält sich an die Schnittstelle, die der echte Server (lib/pdhost.js in der Spielhalle) bedient. Er ersetzt keine Prüfung mit dem echten.
//   node tools/halle-nachbau.mjs            startet auf PORT (3180) und liefert dist-spielhalle unter /pd/ aus
//   BAU=<Ordner> …                          liefert einen anderen Bau aus, zum Vergleichen zweier Fassungen
//   GET /test/gruppe?namen=Lea,Tim&modus=ueberleben&stufe=1&bots=1   legt Konten und einen Gruppenraum an → { code, konten }
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Host } from '../server/host.js';
import { saveRun, loadRun, summary, abkuerzen } from '../shared/sim/world.js';

const LADE_S = 45, ZAEHL_S = 10, jetzt = () => Date.now(), stufe = (xp) => Math.floor(Math.sqrt(Math.max(0, xp) / 50)) + 1, ab = (l) => 50 * (l - 1) * (l - 1);

export class Nachbau extends Host {
  constructor(o = {}) { super({ laufbuch: '', ...o }); this.konten = new Map(); this.uid = 0; this.uhr = setInterval(() => this.zaehle(), 200); this.uhr.unref?.(); this.freundeAn = o.freunde !== false; this.eingeladen = []; }
  stop() { clearInterval(this.uhr); super.stop(); }
  /** FEST=1: immer dieselben Raumcodes, damit sich zwei Fassungen Schirm für Schirm vergleichen lassen (tools/halle-schirme.mjs --fest=1) */
  newCode() { if (!process.env.FEST) return super.newCode(); this.fest = (this.fest || 0) + 1; return 'KNO' + 'ABCDEFGHIJKLMNOP'[this.fest % 16]; }

  // --- Konten ---
  konto(name, xp = 0) { const id = ++this.uid, tok = `tok${id}-${Math.random().toString(36).slice(2, 10)}`, k = { id, name, xp, tok, lauf: null, stand: { turm: {} }, erfolge: new Set() }; this.konten.set(tok, k); return k; }
  wer(tok) { return this.konten.get(String(tok || '')) || null; }
  nutzer(k) { const level = stufe(k.xp); return { id: k.id, name: k.name, xp: k.xp, level, levelXp: ab(level), nextLevelXp: ab(level + 1), avatar: {}, account: false }; }
  /** HTTP-Schnittstelle, auch für die Prüfbühne ohne Netz. Liefert { status, data }. */
  api(art, pfad, body = {}, tok = '') {
    const k = this.wer(tok), u = new URL(pfad, 'http://x'), p = u.pathname, nein = (status, error, x = {}) => ({ status, data: { error, ...x } });
    if (p === '/api/guest' && art === 'POST') { const n = String(body.name || '').trim(); if (n.length < 3 || n.length > 16) return nein(400, 'Der Spitzname muss 3 bis 16 Zeichen haben.'); if ([...this.konten.values()].some((x) => x.name.toLowerCase() === n.toLowerCase())) return nein(400, 'Dieser Spitzname ist schon vergeben.', { taken: true }); const q = this.konto(n); return { status: 200, data: { token: q.tok, user: this.nutzer(q) } }; }
    if (p === '/api/login' && art === 'POST') { const q = [...this.konten.values()].find((x) => x.name.toLowerCase() === String(body.name || '').toLowerCase()); return q && body.password === 'geheim123' ? { status: 200, data: { token: q.tok, user: this.nutzer(q) } } : nein(400, 'Spitzname oder Passwort stimmt nicht.'); }
    if (p.startsWith('/api/me') && !k) return nein(401, 'Nicht angemeldet.');
    if (p === '/api/me') return { status: 200, data: { user: this.nutzer(k), stats: [], recent: [], achievements: [] } };
    if (p === '/api/me/potato' && art === 'POST') { this.misch(k, body.progress); return { status: 200, data: { progress: k.stand } }; }
    if (p === '/api/me/potato') { const L = k.lauf; return { status: 200, data: { progress: k.stand, lauf: L ? { modus: L.modus, diff: L.diff, ebene: L.ebene, phase: L.phase, at: L.at } : null } }; }
    if (p === '/api/me/freunde' && this.freundeAn) return { status: 200, data: { freunde: [...this.konten.values()].filter((x) => x !== k).map((x) => ({ id: x.id, name: x.name, online: x.online !== false, wo: x.wo || 'auf der Wiese' })) } };
    if (p === '/api/me/einladen' && this.freundeAn) { this.eingeladen.push([k.id, body.uid]); for (const r of this.rooms.values()) if (r.gruppe && [...r.members.values()].some((m) => m.uid === k.id && m.connected)) (r.gast ||= new Set()).add(body.uid); return { status: 200, data: { ok: true } }; }
    return nein(404, 'Gibt es nicht.');
  }
  misch(k, p) { for (const [m, b] of Object.entries(p?.turm || {})) { const a = (k.stand.turm[m] = k.stand.turm[m] || { best: 0, zeit: 0, siege: 0 }); a.best = Math.max(a.best, b.best | 0); a.siege = Math.max(a.siege, b.siege | 0); if (b.zeit) a.zeit = a.zeit ? Math.min(a.zeit, b.zeit) : b.zeit; } }

  // --- Räume ---
  info(r) {
    const x = super.info(r), hier = new Set([...r.members.values()].filter((m) => m.connected).map((m) => m.uid)), fehlt = r.gruppe && r.state === 'lobby' && r.lauf === 0 ? [...r.gruppe].filter((u) => !hier.has(u)).map((u) => [...this.konten.values()].find((k) => k.id === u)?.name || '?') : [];
    return { ...x, gruppe: !!r.gruppe, fehlt, los: r.losAt ? Math.max(1, Math.ceil((r.losAt - jetzt()) / 1000)) : 0, auf: r.state === 'lobby' && (!r.lauf || !!r.auf), players: x.players.map(({ ready, ...p }) => { const m = r.members.get(p.id); return { ...p, uid: m.uid || 0, lvl: m.uid ? stufe(this.von(m)?.xp || 0) : 0 }; }) };
  }
  von(m) { return [...this.konten.values()].find((k) => k.id === m.uid); }
  makeRoom(cfg) { const r = super.makeRoom(cfg); if (r) Object.assign(r, { gruppe: null, losAt: 0, auf: false, lauf: 0, spaetest: 0 }); return r; }
  partyRoom({ leader, uids, cfg }) { const r = this.makeRoom({ modus: cfg.modus, diff: cfg.stufe, timer: cfg.timer }); r.gruppe = new Set(uids); r.leitung = leader; r.spaetest = jetzt() + LADE_S * 1000; for (let i = 0; i < Math.min(cfg.bots | 0, 6 - uids.length); i++) this.addBot(r); return r; }
  pickHost(r) { super.pickHost(r); if (r.leitung) { const m = [...r.members.values()].find((x) => x.uid === r.leitung && x.connected); if (m) r.hostId = m.id; } }
  /** Gruppe: Sind alle da, läuft der Countdown. Fehlt jemand, geht es nach 45 Sekunden trotzdem los. */
  pruefe(r) { if (!r.gruppe || r.state !== 'lobby') return; const da = new Set(this.humans(r).map((m) => m.uid)), alle = [...r.gruppe].every((u) => da.has(u)); if (!r.losAt && da.size && (r.lauf === 0 ? alle : r.auf)) r.losAt = jetzt() + ZAEHL_S * 1000; }
  zaehle() { for (const r of this.rooms.values()) { if (r.state === 'lobby' && r.losAt) { const n = Math.ceil((r.losAt - jetzt()) / 1000); if (n !== r.gezeigt) { r.gezeigt = n; this.push(r); } } if (r.state === 'lobby' && ((r.losAt && jetzt() >= r.losAt) || (r.gruppe && !r.lauf && r.spaetest && jetzt() >= r.spaetest && this.humans(r).length))) this.startGame(r); } }
  startGame(r) { r.losAt = 0; r.auf = false; r.lauf++; super.startGame(r); }
  endGame(r) {
    const res = r.W.result, alt = this.broadcast; const lohn = new Map(); for (const m of r.members.values()) { const k = !m.bot && this.von(m); if (!k || (!res.won && res.time < 45 && !process.env.PDN_TEST)) continue; const vor = stufe(k.xp), xp = 24 + res.ebene * 3; k.xp += xp; this.misch(k, { turm: { [res.modus]: { best: res.ebene, zeit: res.won ? res.time : 0, siege: res.won ? 1 : 0 } } }); const neu = []; if (res.ebene >= 5 && !k.erfolge.has('w5')) { k.erfolge.add('w5'); neu.push({ id: 'potato.w5', title: 'Angeschält', desc: 'Potato Dungeons: Ebene 5 erreicht.' }); } if (res.won && !k.erfolge.has('sieg')) { k.erfolge.add('sieg'); neu.push({ id: 'potato.sieg', title: 'Kartoffelkönig', desc: 'Potato Dungeons: Den Kartoffelkönig besiegt.' }); } lohn.set(m.id, { xp, total: k.xp, level: stufe(k.xp), levelUp: stufe(k.xp) > vor, achievements: neu }); }
    this.broadcast = (raum, msg) => { if (msg.t !== 'end') { alt.call(this, raum, msg); return; } for (const m of raum.members.values()) this.sendTo(m, { ...msg, lohn: lohn.get(m.id) || null, stand: this.von(m)?.stand || null }); }; try { super.endGame(r); } finally { this.broadcast = alt; }
  }
  /** Verlässt der einzige Mensch einen laufenden Aufstieg, liegt er danach am Konto. */
  merke(r, m) { const k = this.von(m); if (r.state === 'game' && r.W && k && ['wave', 'camp'].includes(r.W.phase) && !this.humans(r).some((x) => x !== m)) k.lauf = { ...saveRun(r.W), at: jetzt() }; }

  handle(ws, msg) {
    const m = ws.member, r = ws.room, err = (text, code) => ws.send(JSON.stringify({ t: 'err', msg: text, code }));
    if ((msg.t === 'create' || msg.t === 'join') && !m) {
      const k = this.wer(msg.tok); if (!k) { err('Dafür brauchst du einen Spitznamen.', 'noauth'); return; } msg = { ...msg, name: k.name };
      if (msg.t === 'join') { const raum = this.rooms.get(String(msg.code || '')); const alt = raum && [...raum.members.values()].find((x) => x.uid === k.id); if (raum?.gruppe && !raum.gruppe.has(k.id) && !raum.gast?.has(k.id)) { err('Dieser Raum gehört einer Gruppe.', 'gruppe'); return; } if (alt) msg.token = alt.token; }
      const go = msg.go, weiter = msg.weiter && k.lauf; if (msg.weiter && !k.lauf) { err('Diesen Aufstieg gibt es nicht mehr.', 'gone'); return; }
      super.handle(ws, { ...msg, go: go && !weiter }); if (!ws.member) return; ws.member.uid = k.id;
      if (weiter) { const R = ws.room, W = loadRun(k.lauf); k.lauf = null; W.players[0].id = ws.member.id; for (const p of W.players.slice(1)) { this.addBot(R); const b = [...R.members.values()].pop(); p.id = b.id; p.bot = true; } R.W = W; R.state = 'game'; R.lauf++; this.sendStart(R, ws.member); this.sendSnap(R, ws.member); this.sendPrivs(R); } else if (go) k.lauf = null;
      this.pickHost(ws.room); this.pruefe(ws.room); this.push(ws.room); return;
    }
    if (m && r) {
      if (msg.t === 'start') { if (r.state === 'lobby' && m.id === r.hostId) this.startGame(r); return; }
      if (msg.t === 'nochmal') { if (r.state === 'lobby' && m.id === r.hostId && r.lauf) { r.auf = true; this.pruefe(r); this.push(r); } return; }
      if (msg.t === 'heim') { if (m.id === r.hostId) this.broadcast(r, { t: 'heim' }); return; }
      if (msg.t === 'aufgeben' && r.W && this.humans(r).length === 1) { r.W.phase = 'lose'; r.W.result = summary(r.W, false); r.paused = false; return; }
      if ((msg.t === '__ende' || msg.t === '__end') && r.W) { r.W.ebene = msg.ebene || r.W.ebene; r.W.zeit = msg.zeit || r.W.zeit; r.W.phase = msg.won ? 'win' : 'lose'; r.W.result = summary(r.W, !!msg.won); r.paused = false; return; }
      if (msg.t === '__camp' && r.W?.phase === 'wave') { abkuerzen(r.W, !msg.nurKampf); return; }
      if (msg.t === 'leave') this.merke(r, m);
    }
    super.handle(ws, msg);
  }
}

// ---------- Server ----------
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const WURZEL = path.resolve(process.env.BAU || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist-spielhalle')), PORT = +process.env.PORT || 3180, halle = new Nachbau({ freunde: process.env.FREUNDE !== '0' });
  const ART = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webmanifest': 'application/manifest+json', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.md': 'text/plain; charset=utf-8' };
  // Dieselbe Regel für Inhalte wie in der Spielhalle, damit hier auffällt, was dort gesperrt wäre
  const CSP = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' wss: ws:; media-src 'self' data: blob:; worker-src 'self'; manifest-src 'self'; frame-ancestors 'self'; base-uri 'self'; form-action 'self'";
  const srv = http.createServer((q, a) => {
    const u = new URL(q.url, 'http://x'), aus = (status, typ, body, x = {}) => { a.writeHead(status, { 'Content-Type': typ, 'Content-Security-Policy': process.env.CSP ?? CSP, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-cache', ...x }); a.end(body); };
    if (u.pathname.startsWith('/api/')) { let s = ''; q.on('data', (d) => { s += d; }); q.on('end', () => { let b = {}; try { b = JSON.parse(s || '{}'); } catch { /* leer */ } const x = halle.api(q.method, q.url, b, (q.headers.authorization || '').replace('Bearer ', '')); aus(x.status, 'application/json', JSON.stringify(x.data)); }); return; }
    if (u.pathname === '/test/gruppe') { const N = (u.searchParams.get('namen') || 'Lea,Tim').split(','), ks = N.map((n) => [...halle.konten.values()].find((k) => k.name === n) || halle.konto(n, 40 + n.length * 90)); const r = halle.partyRoom({ leader: ks[0].id, uids: ks.map((k) => k.id), cfg: { modus: u.searchParams.get('modus') || 'kaempfen', stufe: +u.searchParams.get('stufe') || 0, bots: +u.searchParams.get('bots') || 0, timer: u.searchParams.get('timer') !== '0' } }); aus(200, 'application/json', JSON.stringify({ code: r.code, konten: ks.map((k) => ({ name: k.name, tok: k.tok })) })); return; }
    if (u.pathname === '/test/konto') { const k = halle.konto(u.searchParams.get('name') || 'Lea', +u.searchParams.get('xp') || 0); aus(200, 'application/json', JSON.stringify({ name: k.name, tok: k.tok })); return; }
    if (u.pathname === '/') { aus(200, ART['.html'], '<!doctype html><title>Wiese</title><h1>Wiese</h1>'); return; }
    if (!u.pathname.startsWith('/pd/')) { aus(404, 'text/plain', 'nichts'); return; }
    const f = path.join(WURZEL, decodeURIComponent(u.pathname.slice(4)) || 'index.html'); if (!f.startsWith(WURZEL)) { aus(404, 'text/plain', 'nichts'); return; } fs.readFile(f, (e, b) => (e ? aus(404, 'text/plain', 'nichts') : aus(200, ART[path.extname(f)] || 'application/octet-stream', b, u.pathname.includes('/a/') ? { 'Cache-Control': 'public, max-age=31536000, immutable' } : {})));
  });
  srv.on('upgrade', (q, s, h) => { if (new URL(q.url, 'http://x').pathname !== '/pd/ws') { s.destroy(); return; } halle.wss.handleUpgrade(q, s, h, (ws) => halle.wss.emit('connection', ws, String(s.remoteAddress))); });
  srv.listen(PORT, () => console.log('Nachbau der Spielhalle auf Port ' + srv.address().port));
}
