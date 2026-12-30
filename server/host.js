// Räume für 1–6 Kartoffeln. Die Simulation (shared/sim) läuft hier maßgeblich mit 30 Hz, Browser schicken nur Eingaben.
// Grundlage: lib/pdhost.js der Spielhalle, hier ohne Konten. Räume und Spitznamen leben nur im Speicher. Auf die Platte kommen höchstens Spielzahlen ohne Namen (laufbuch.js), und nur, wenn LAUFBUCH gesetzt ist.
import crypto from 'node:crypto';
import { WebSocketServer } from 'ws';
import { createWorld, step, campCommand, joinWorld, leaveWorld, rollCdMax, summary, restGegner, abkuerzen } from '../shared/sim/world.js';
import { playerSpeed, privateView } from '../shared/sim/player.js';
import { botInput, botCamp } from '../shared/sim/bot.js';
import { buildShared, packSnapshot, selfState, bindSpeedFns, TICK_HZ, SNAP_EVERY } from '../shared/net/protocol.js';
import { STARTER_ARTIFACTS } from '../shared/data/artifacts.js';
import { HELDEN } from '../shared/etappe.js';
import { Laufbuch } from './laufbuch.js';
import { MODI, raumVon } from '../shared/data/turm.js';

bindSpeedFns(playerSpeed, rollCdMax, restGegner);
const MAX_ROOMS = +process.env.MAX_ROOMS || 20, MAX_PLAYERS = 6, MAX_CONN_IP = +process.env.MAX_CONN_IP || 24;
const CODE_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const BOT_NAMES = ['Bot Knubbel', 'Bot Rösti', 'Bot Kloß', 'Bot Püree', 'Bot Gratin', 'Bot Puffer'];
const now = () => Date.now();
const cleanName = (s) => String(s || '').replace(/[\u0000-\u001f\u007f<>\u200b-\u200f\u202a-\u202e]/g, '').trim().slice(0, 14) || 'Knolle';
const cleanCfg = (c = {}) => ({ modus: typeof c.modus === 'string' && Object.hasOwn(MODI, c.modus) ? c.modus : 'kaempfen', diff: Math.max(0, Math.min(4, c.diff | 0)), timer: c.timer !== false });

export class Host {
  constructor({ log = console.error, laufbuch = process.env.LAUFBUCH } = {}) {
    this.log = log; this.buch = laufbuch ? new Laufbuch(laufbuch, log) : null; this.rooms = new Map(); this.ips = new Map(); this.tickStat = { max: 0, sum: 0, n: 0 };
    this.wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024, perMessageDeflate: false });
    this.wss.on('connection', (ws, ip) => this.onConn(ws, ip)); this.startLoop();
  }
  newCode() { for (;;) { let c = ''; for (let i = 0; i < 4; i++) c += CODE_ABC[crypto.randomInt(CODE_ABC.length)]; if (!this.rooms.has(c)) return c; } }
  makeRoom(cfg) {
    if (this.rooms.size >= MAX_ROOMS) return null;
    const r = { code: this.newCode(), hostId: 0, members: new Map(), state: 'lobby', cfg: cleanCfg(cfg), W: null, nextId: 1, created: now(), emptySince: 0, evBuf: [], snapN: 0, wkey: '', botT: 0, paused: false };
    this.rooms.set(r.code, r); return r;
  }
  humans(r) { return [...r.members.values()].filter((m) => !m.bot && m.connected && !m.wait); }
  info(r) { return { t: 'room', code: r.code, host: r.hostId, state: r.state, cfg: r.cfg, players: [...r.members.values()].map((m) => ({ id: m.id, name: m.name, charId: m.charId, artifact: m.artifact, ready: m.ready, connected: m.connected, bot: m.bot, wait: !!m.wait })) }; }
  sendTo(m, msg) { if (m.ws && m.ws.readyState === 1) m.ws.send(JSON.stringify(msg)); }
  broadcast(r, msg) { const s = JSON.stringify(msg); for (const m of r.members.values()) if (m.ws && m.ws.readyState === 1) m.ws.send(s); }
  push(r) { this.broadcast(r, this.info(r)); }

  addMember(r, ws, msg, bot = false) {
    if (r.members.size >= MAX_PLAYERS) return null;
    const m = { id: r.nextId++, name: cleanName(msg.name), charId: HELDEN.includes(msg.charId) ? msg.charId : 'knolle', artifact: STARTER_ARTIFACTS.includes(msg.artifact) ? msg.artifact : 'knollenbombe', ready: bot, ws, token: crypto.randomBytes(12).toString('hex'), connected: true, lastSeen: now(), inputs: 0, inputWin: now(), privSent: -1, bot, wait: false };
    r.members.set(m.id, m); if (!bot && !r.hostId) r.hostId = m.id; if (ws) { ws.member = m; ws.room = r; } return m;
  }
  addBot(r) {
    if (r.members.size >= MAX_PLAYERS || r.state !== 'lobby') return; const used = new Set([...r.members.values()].map((m) => m.name));
    const m = this.addMember(r, null, {}, true); m.name = BOT_NAMES.find((n) => !used.has(n)) || 'Bot'; m.charId = HELDEN[m.id % HELDEN.length]; m.artifact = STARTER_ARTIFACTS[m.id % STARTER_ARTIFACTS.length];
  }
  pickHost(r) { const h = [...r.members.values()].find((m) => !m.bot && m.connected); r.hostId = h ? h.id : 0; }

  startGame(r) {
    const ms = [...r.members.values()].filter((m) => m.connected); if (!ms.some((m) => !m.bot)) return;
    const players = ms.map((m) => ({ id: m.id, name: m.name, charId: m.charId, artifact: m.artifact, bot: m.bot })), seed = crypto.randomInt(1, 2 ** 31);
    r.W = createWorld({ seed, modus: r.cfg.modus, difficulty: r.cfg.diff, timer: r.cfg.timer, players, humans: ms.filter((m) => !m.bot).length }); r.state = 'game'; r.paused = false; r.snapN = 0; r.evBuf = []; this.buch?.beginne(r);
    for (const m of ms) { m.privSent = -1; m.wait = false; } this.broadcast(r, { t: 'start', seed, cfg: r.cfg, players }); this.push(r);
  }
  endGame(r) {
    this.buch?.ende(r, r.W.phase === 'win' ? 'sieg' : 'verloren'); const res = r.W.result; this.broadcast(r, { t: 'end', result: res }); r.state = 'lobby'; r.W = null; r.paused = false;
    for (const m of [...r.members.values()]) { m.ready = m.bot; m.wait = false; if (!m.bot && !m.connected) r.members.delete(m.id); } this.pickHost(r); this.push(r);
  }

  onConn(ws, ip) {
    const n = (this.ips.get(ip) || 0) + 1; this.ips.set(ip, n); ws.isAlive = true;
    ws.on('pong', () => { ws.isAlive = true; });
    ws.on('message', (data, bin) => { if (bin) return; let msg; try { msg = JSON.parse(data.toString()); } catch { return; } if (!msg || typeof msg.t !== 'string') return; try { this.handle(ws, msg); } catch (e) { this.log('ws', e); } });
    ws.on('error', () => {});
    ws.on('close', () => {
      const c = (this.ips.get(ip) || 1) - 1; if (c > 0) this.ips.set(ip, c); else this.ips.delete(ip);
      const m = ws.member, r = ws.room; if (!m || !r || m.ws !== ws) return; m.connected = false; m.ws = null; m.lastSeen = now();
      if (r.W) { const p = r.W.players.find((x) => x.id === m.id); if (p) { p.connected = false; p.inputQ.length = 0; } }
      if (r.state === 'lobby') m.goneAt = now(); // in der Lobby 20 s Zeit zum Wiederkommen (Handy gesperrt, Seite neu geladen)
      if (r.state === 'game' && !this.humans(r).length) r.paused = true; // niemand mehr da: Lauf steht still, bis jemand wiederkommt
      if (r.hostId === m.id) this.pickHost(r); this.push(r);
    });
    if (n > MAX_CONN_IP) ws.close(4008, 'zu viele Verbindungen');
  }

  unpause(r) { if (r.paused) { r.paused = false; this.broadcast(r, { t: 'paused', v: false }); } }
  welcome(r, m, resumed) { this.sendTo(m, { t: 'welcome', id: m.id, token: m.token, code: r.code, resumed: !!resumed }); }
  sendStart(r, m) { this.sendTo(m, { t: 'start', seed: r.W.seed, cfg: r.cfg, players: r.W.players.map((p) => ({ id: p.id, name: p.name, charId: p.charId })), resumed: true, paused: r.paused }); }
  /** Neuer Mitspieler im laufenden Spiel: beim Zwischenstopp sofort, sonst wartet er, bis die Ebene geschafft ist, und kommt mit der nächsten von selbst dazu. */
  enterRun(r, m) {
    if (r.W.phase !== 'camp') { m.wait = true; this.sendTo(m, { t: 'wait', ebene: r.W.ebene, raum: raumVon(r.W.ebene).name, boss: r.W.isBoss, letzte: r.W.ebene >= r.W.ebenen, names: r.W.players.filter((p) => !p.left).map((p) => p.name) }); return; }
    m.wait = false; m.privSent = -1; const p = joinWorld(r.W, { id: m.id, name: m.name, charId: m.charId, artifact: m.artifact }); p.bot = false; this.sendStart(r, m); this.sendSnap(r, m);
  }

  handle(ws, msg) {
    const m = ws.member, r = ws.room, err = (text, x = {}) => ws.send(JSON.stringify({ t: 'err', msg: text, ...x }));
    switch (msg.t) {
      case 'ping': ws.send(JSON.stringify({ t: 'pong', c: msg.c, s: now() })); return;
      case 'create': {
        if (m) return; const room = this.makeRoom(msg.cfg); if (!room) return err('Gerade sind alle Türme belegt. Versuch es gleich noch einmal.', { code: 'full' });
        const me = this.addMember(room, ws, msg); for (let i = 0; i < Math.min(5, msg.bots | 0); i++) this.addBot(room); this.welcome(room, me); if (msg.go) this.startGame(room); else this.push(room); return;
      }
      case 'join': {
        if (m) return; const code = String(msg.code || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4), room = this.rooms.get(code); if (!room) return err(`Den Raum ${code || '?'} gibt es nicht mehr.`, { code: 'gone' });
        const old = msg.token && [...room.members.values()].find((x) => !x.bot && x.token === msg.token);
        if (old) {
          if (old.ws && old.ws !== ws) try { old.ws.close(4000, 'ersetzt'); } catch { /* egal */ }
          old.ws = ws; old.connected = true; old.lastSeen = now(); old.privSent = -1; old.goneAt = 0; ws.member = old; ws.room = room; const p = room.W && room.W.players.find((x) => x.id === old.id); if (p) { p.connected = true; p.inputQ.length = 0; }
          if (!room.hostId) this.pickHost(room); if (this.humans(room).length > 1) this.unpause(room); // zu mehreren gibt es keine Pause
          this.welcome(room, old, true);
          // Pausiert läuft kein Takt: das eine Bild und den Lagerstand gleich mitschicken, sonst bleibt der Schirm leer
          if (room.state === 'game') { if (p) { this.sendStart(room, old); this.sendSnap(room, old); this.sendPrivs(room); } else this.enterRun(room, old); } this.push(room); return;
        }
        if (msg.resume) return err('Dein Platz in diesem Raum ist nicht mehr frei.', { code: 'gone' });
        if (room.members.size >= MAX_PLAYERS) { const bot = room.state === 'lobby' ? [...room.members.values()].reverse().find((x) => x.bot) : null; if (!bot) return err('Der Raum ist voll (6 von 6).', { code: 'voll' }); room.members.delete(bot.id); }
        const me = this.addMember(room, ws, msg); this.welcome(room, me); if (room.state === 'game') { this.unpause(room); this.enterRun(room, me); } this.push(room); return;
      }
    }
    if (!m || !r) return; m.lastSeen = now(); const isHost = m.id === r.hostId;
    switch (msg.t) {
      case 'lobby': if (r.state !== 'lobby' && !m.wait) return; if (HELDEN.includes(msg.charId)) m.charId = msg.charId; if (STARTER_ARTIFACTS.includes(msg.artifact)) m.artifact = msg.artifact; if (msg.name != null) m.name = cleanName(msg.name); if (msg.ready != null) m.ready = !!msg.ready; this.push(r); return;
      case 'cfg': if (r.state === 'lobby' && isHost) { r.cfg = cleanCfg({ ...r.cfg, ...msg.cfg }); this.push(r); } return;
      case 'bot': if (r.state === 'lobby' && isHost) { if (msg.add) this.addBot(r); else { const b = [...r.members.values()].reverse().find((x) => x.bot); if (b) r.members.delete(b.id); } this.push(r); } return;
      case 'start': { if (r.state !== 'lobby' || !isHost) return; const all = [...r.members.values()].filter((x) => x.connected); if (!all.every((x) => x.ready || x.id === r.hostId)) return this.sendTo(m, { t: 'err', msg: 'Noch nicht alle sind bereit.' }); this.startGame(r); return; }
      case 'pause': r.paused = !!msg.v && r.state === 'game' && this.humans(r).length <= 1; this.sendTo(m, { t: 'paused', v: r.paused }); return; // nur allein (oder nur mit Bots)
      case '__end': if (process.env.PDN_TEST !== '1' || !r.W) return; r.W.ebene = msg.ebene || r.W.ebene; r.W.phase = msg.won ? 'win' : 'lose'; r.W.result = summary(r.W, !!msg.won); r.paused = false; return;
      case '__camp': if (process.env.PDN_TEST !== '1' || !r.W || r.W.phase !== 'wave') return; if (msg.stufen) for (const p of r.W.players) p.pendingLevels = msg.stufen | 0; abkuerzen(r.W, !msg.nurKampf); return;
      case 'kick': { if (!isHost || msg.id === m.id || r.state !== 'lobby') return; const k = r.members.get(msg.id); if (k) { this.sendTo(k, { t: 'kicked' }); if (k.ws) k.ws.close(4001, 'entfernt'); r.members.delete(k.id); this.push(r); } return; }
      case 'in': {
        if (!r.W || r.state !== 'game') return; const t = now(); if (t - m.inputWin > 1000) { m.inputWin = t; m.inputs = 0; } if (++m.inputs > 80) return; const p = r.W.players.find((x) => x.id === m.id); if (!p || !Array.isArray(msg.b)) return;
        for (const b of msg.b.slice(0, 8)) if (Array.isArray(b)) p.inputQ.push({ s: b[0] | 0, x: +b[1] || 0, y: +b[2] || 0, dt: +b[3] || 0, r: b[4] | 0, a: [b[5] | 0, b[6] | 0, b[7] | 0, b[8] | 0] }); return;
      }
      case 'cmd': { if (!r.W || r.paused) return; const p = r.W.players.find((x) => x.id === m.id); if (!p || !msg.c || typeof msg.c !== 'object') return; if (msg.c.t === 'los') { if (isHost && r.W.phase === 'camp' && !r.W.timed) r.W.los = true; return; } campCommand(r.W, p, msg.c); return; }
      case 'leave': { r.members.delete(m.id); ws.member = null; try { ws.close(1000, 'tschüss'); } catch { /* egal */ } if (r.W) { const p = r.W.players.find((x) => x.id === m.id); if (p) leaveWorld(r.W, p); } if (r.hostId === m.id) this.pickHost(r); this.push(r); }
    }
  }

  startLoop() {
    const DT = 1 / TICK_HZ; let last = performance.now(), acc = 0;
    this.loop = setInterval(() => {
      const t = performance.now(); acc += Math.min(250, t - last); last = t;
      while (acc >= DT * 1000) { acc -= DT * 1000; const t0 = performance.now(); let on = 0; for (const r of this.rooms.values()) if (r.state === 'game' && r.W && !r.paused) { on++; try { this.tickRoom(r, DT); } catch (e) { this.log('takt', e); this.abort(r); } } if (on) { const ms = performance.now() - t0; this.tickStat.max = Math.max(this.tickStat.max * 0.9995, ms); this.tickStat.sum += ms; this.tickStat.n++; } }
    }, 1000 / TICK_HZ / 2);
    this.sweep = setInterval(() => this.cleanup(), 5000); this.loop.unref?.(); this.sweep.unref?.();
  }
  abort(r) { this.broadcast(r, { t: 'err', msg: 'Im Spiel ist ein Fehler passiert, der Lauf wurde beendet. Das tut uns leid.', code: 'abbruch' }); this.buch?.ende(r, 'abbruch'); r.state = 'lobby'; r.W = null; this.push(r); }

  tickRoom(r, DT) {
    const W = r.W; r.botT++;
    for (const p of W.players) if (p.bot && !p.left) {
      if (W.phase === 'camp') { if (r.botT % 10 === 0) botCamp(W, p); }
      else if (W.phase === 'wave') { const b = botInput(W, p, p.botIn || (p.botIn = { mx: 0, my: 0, roll: false, art: [false, false, false, false] })); p.inputQ.push({ s: W.tick, x: b.mx, y: b.my, dt: DT, r: p.seen.roll + (b.roll ? 1 : 0), a: p.seen.art.map((c, k) => c + (b.art[k] ? 1 : 0)) }); }
    }
    step(W, DT); this.buch?.takt(r, DT); if (W.ev.length) { for (const e of W.ev) r.evBuf.push(e); W.ev.length = 0; } if (r.evBuf.length > 600) r.evBuf.splice(0, r.evBuf.length - 600);
    if (W.phase === 'camp') for (const m of r.members.values()) if (m.wait && m.connected) this.enterRun(r, m);
    r.snapN++;
    if (r.snapN % SNAP_EVERY === 0 || W.phase !== 'wave') {
      if (W.phase !== 'wave' && r.snapN % 6 !== 0 && !r.evBuf.length) { this.sendPrivs(r); return; }
      const wk = W.players.map((p) => p.charId + ':' + p.weapons.map((w) => w.def.id).join()).join('|'), shared = buildShared(W, now(), r.evBuf, r.snapN % 30 === 0 || r.wkey !== wk); r.wkey = wk; r.evBuf = [];
      for (const m of r.members.values()) { if (!m.ws || m.ws.readyState !== 1 || m.wait || m.ws.bufferedAmount > 256 * 1024) continue; const p = W.players.find((x) => x.id === m.id); if (p) m.ws.send(packSnapshot(shared, selfState(W, p))); }
    }
    this.sendPrivs(r);
    if (W.phase === 'win' || W.phase === 'lose') this.endGame(r);
  }
  sendSnap(r, m) { if (!r.W || !m.ws || m.ws.readyState !== 1) return; const p = r.W.players.find((x) => x.id === m.id); if (p) m.ws.send(packSnapshot(buildShared(r.W, now(), [], true), selfState(r.W, p))); }
  sendPrivs(r) { if (!r.W) return; for (const m of r.members.values()) { if (!m.ws || m.ws.readyState !== 1 || m.wait) continue; const p = r.W.players.find((x) => x.id === m.id); if (!p || p.priv === m.privSent) continue; m.privSent = p.priv; this.sendTo(m, { t: 'priv', d: privateView(r.W, p) }); } }

  cleanup() {
    this.sw = (this.sw || 0) + 1; if (this.sw % 3 === 0) for (const ws of this.wss.clients) { if (!ws.isAlive) { ws.terminate(); continue; } ws.isAlive = false; try { ws.ping(); } catch { /* egal */ } }
    const t = now();
    for (const r of this.rooms.values()) {
      let ch = false;
      for (const m of [...r.members.values()]) if (!m.bot && !m.connected && t - m.lastSeen > (r.state === 'lobby' ? 20_000 : 180_000)) { r.members.delete(m.id); if (r.W) { const p = r.W.players.find((x) => x.id === m.id); if (p) leaveWorld(r.W, p); } if (r.hostId === m.id) this.pickHost(r); ch = true; }
      if (![...r.members.values()].some((m) => !m.bot && m.connected)) { if (!r.emptySince) { r.emptySince = t; r.paused = r.state === 'game'; } if (t - r.emptySince > 180_000) { this.buch?.ende(r, 'verlassen'); this.rooms.delete(r.code); } } else if (r.emptySince) { r.emptySince = 0; } // leerer Raum steht still, bis jemand wiederkommt
      if (ch) this.push(r);
    }
  }
  stats() { let players = 0, playing = 0; for (const r of this.rooms.values()) { players += this.humans(r).length; if (r.state === 'game' && this.humans(r).length) playing++; } return { rooms: this.rooms.size, playing, players, tickMax: +this.tickStat.max.toFixed(2), tickAvg: +(this.tickStat.sum / Math.max(1, this.tickStat.n)).toFixed(3), mb: Math.round(process.memoryUsage().rss / 1048576) }; }
  stop() { clearInterval(this.loop); clearInterval(this.sweep); for (const ws of this.wss.clients) ws.terminate(); }
}
