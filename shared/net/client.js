// Mehrspieler-Client: Verbindung mit Wiederverbinden, Lobby, und im Spiel
// Schnappschuss-Interpolation für alle anderen plus Eingabe-Vorhersage mit
// Abgleich (Reconciliation) für den eigenen Spieler.

import { unpackSnapshot, INTERP_DELAY, LIFT } from './protocol.js';
import { generateArena } from '../sim/arena.js';
import { movePlayer } from '../sim/world.js';

/** Frist, die nur Zeit zählt, in der der Browser wirklich drankommt: viele kurze Takte statt einer langen Uhr. Blockiert das Laden (3D-Szene, Shader) neun Sekunden
 *  am Stück, ist das ein Takt. Eine lange Uhr läuft in der Zeit ab und kommt vor allem anderen dran: Am 30.12.2026 schloss sie auf einem langsamen Rechner Leitungen, die
 *  längst offen waren, und dort stand „Gerade keine Verbindung“. Kam der letzte Takt selbst zu spät, gibt es noch einen, damit sich melden kann, was solange gewartet hat.
 *  Liefert eine Funktion zum Abbestellen. */
const TAKT = 200;
export function frist(ms, fn) {
  let n = Math.ceil(ms / TAKT), extra = 1, id = 0;
  const weiter = () => { const soll = performance.now() + TAKT; id = setTimeout(() => { n--; if (n > 0 || (performance.now() - soll > TAKT && extra-- > 0)) weiter(); else fn(); }, TAKT); };
  weiter(); return () => clearTimeout(id);
}

export class Conn {
  constructor(url) {
    this.url = url;
    this.handlers = {};
    this.ws = null;
    this.room = null; this.token = null; this.id = 0;
    this.closedByUser = false;
    this.retry = 0;
    this.status = 'idle';
    this.rtt = 0;
  }
  on(t, fn) { (this.handlers[t] = this.handlers[t] || []).push(fn); return this; }
  emit(t, d) { for (const fn of this.handlers[t] || []) fn(d); }
  /** Leitung öffnen, höchstens ms gezählte Zeit lang (frist). Klappt es nicht, ist der Versuch danach zu und stumm: Er löst nichts mehr aus, auch wenn der Server ihn
   *  später doch noch annimmt. Der Fehler trägt `spaet`, wenn gar nichts zurückkam. */
  open(ms = 6000) {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(this.url); let fertig = false, ab = () => {};
      ws.binaryType = 'arraybuffer';
      this.ws = ws;
      this.status = 'connecting';
      const auf = () => { if (fertig) return; fertig = true; ab(); this.status = 'open'; this.startPing(); resolve(); };
      const aus = (grund, spaet = false) => { if (fertig) return; fertig = true; ab(); this.status = 'closed'; ws.onopen = ws.onerror = ws.onclose = ws.onmessage = null; try { ws.close(); } catch { /* egal */ } reject(Object.assign(new Error(grund), { spaet })); };
      ab = frist(ms, () => { if (ws.readyState === 1) auf(); else aus('Zeitüberschreitung', true); });
      ws.onopen = auf;
      ws.onerror = () => aus('Server nicht erreichbar');
      ws.onclose = (e) => {
        if (!fertig) { aus('Verbindung geschlossen'); return; }
        // Nur die aktuelle, wirklich geöffnete Verbindung zählt (gescheiterte Versuche hören gar nicht mehr zu, siehe aus). Sonst lösten
        // alte Sockets und fehlgeschlagene Versuche je einen eigenen Wiederverbindungs-Strang aus: zwei Sockets desselben Spielers verdrängten
        // sich dann im Sekundentakt gegenseitig (15.12.2026, ~75 Verbindungen in einer Minute).
        if (ws !== this.ws) return;
        clearInterval(this.pingT);
        this.status = 'closed';
        this.emit('close', e);
        // 4000: von einer neueren Verbindung desselben Spielers ersetzt → nicht zurückdrängeln; 4001: gekickt
        if (e.code === 4000) { this.emit('replaced'); return; }
        if (!this.closedByUser && this.room && this.token && e.code !== 4001) this.reconnect();
      };
      ws.onmessage = (ev) => {
        if (typeof ev.data !== 'string') { this.emit('snap', ev.data); return; }
        let m; try { m = JSON.parse(ev.data); } catch { return; }
        if (m.t === 'welcome') { this.retry = 0; this.id = m.id; this.token = m.token; this.room = m.code; try { localStorage.setItem('pdn.raum', JSON.stringify({ code: m.code, token: m.token, t: Date.now() })); } catch { /* egal */ } }
        if (m.t === 'pong') this.rtt = this.rtt ? this.rtt * 0.8 + (performance.now() - m.c) * 0.2 : performance.now() - m.c;
        this.emit(m.t, m);
      };
    });
  }
  startPing() { clearInterval(this.pingT); this.pingT = setInterval(() => this.send({ t: 'ping', c: performance.now() }), 2000); }
  send(o) { if (this.ws && this.ws.readyState === 1) { this.ws.send(JSON.stringify(o)); return true; } return false; }
  /** Genau ein Wiederverbindungs-Strang: neue Versuche, bis es klappt (oder aufgegeben wird). */
  async reconnect() {
    if (this.reconnecting) return;
    this.reconnecting = true;
    try {
      while (!this.closedByUser) {
        this.emit('reconnecting', this.retry);
        const wait = Math.min(8000, 400 * 2 ** this.retry++) * (0.8 + Math.random() * 0.4);
        await new Promise((r) => setTimeout(r, wait));
        if (this.closedByUser) return;
        try {
          await this.open();
          this.send({ t: 'join', code: this.room, token: this.token });
          return; // retry wird erst bei „welcome“ zurückgesetzt (siehe main.js) – sonst Endlosschleife bei sofortigem Abbruch
        } catch { if (this.retry >= 12) { this.emit('lost'); return; } }
      }
    } finally { this.reconnecting = false; }
  }
  close() { this.closedByUser = true; clearInterval(this.pingT); try { this.send({ t: 'leave' }); this.ws && this.ws.close(); } catch { /* egal */ } }
  /** Still auflegen, ohne „leave“: Der Platz im Raum bleibt. Danach verbindet sich hier nichts mehr neu. */
  weg() { this.closedByUser = true; clearInterval(this.pingT); try { this.ws && this.ws.close(); } catch { /* egal */ } }
}

const lerp = (a, b, t) => a + (b - a) * t;
const lerpA = (a, b, t) => { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * t; };

export class NetGame {
  constructor(conn, start) {
    this.conn = conn;
    this.selfId = conn.id;
    this.seed = start.seed;
    this.cfg = start.cfg;
    this.snaps = [];
    this.offset = null;
    this.pending = [];
    this.seq = 1;
    this.pred = { x: 0, y: 0, r: 17, rolling: 0, rollCd: 0, rollDx: 1, rollDy: 0, kx: 0, ky: 0, facing: -Math.PI / 2, moving: false };
    this.vis = { x: 0, y: 0 };
    this.lastRollN = 0; this.ackR = 0;
    this.me = null; this.priv = null;
    this.arenaKey = '';
    this.arena = null;
    this.pw = new Map();
    this.evQueue = [];
    this.sendAcc = 0; this.batch = [];
    this.players = new Map();
    this.stats = { snaps: 0, bytes: 0, corrections: 0, bigCorr: 0 };
    this.unsub = [];
  }

  onSnap(ab) {
    const s = unpackSnapshot(ab);
    this.stats.snaps++; this.stats.bytes += ab.byteLength;
    const now = performance.now();
    const sample = s.head.t - now;
    if (this.offset == null) this.offset = sample;
    else if (sample > this.offset) this.offset += (sample - this.offset) * 0.25;
    else this.offset += (sample - this.offset) * 0.03;
    s.t = s.head.t;
    s.emap = new Map(); for (const e of s.enemies) s.emap.set(e.id, e);
    s.pmap = new Map(); for (const p of s.projs) s.pmap.set(p.id, p);
    s.hmap = new Map(); for (const p of s.hprojs) s.hmap.set(p.id, p);
    s.plmap = new Map(); for (const r of s.head.pl) s.plmap.set(r[0], r);
    if (s.head.pw) for (const [id, name, charId, weapons] of s.head.pw) this.pw.set(id, { name, charId, weapons });
    if (s.head.ev && s.head.ev.length) this.evQueue.push({ t: s.t, ev: s.head.ev });
    this.snaps.push(s);
    if (this.snaps.length > 40) this.snaps.shift();
    this.ensureArena(s.head);
    if (s.head.me) this.reconcile(s.head.me);
    this.latest = s;
  }

  ensureArena(h) {
    const key = h.eb + ':' + h.rf;
    if (key === this.arenaKey) {
      // zerstörte Kisten und Truhe übernehmen
      if (this.arena) {
        for (const id of h.ob) { const o = this.arena.obstacles.find((x) => x.id === id); if (o) o.alive = false; }
        this.arena.truhen.forEach((c, i) => { if (h.ch >> i & 1) c.opened = true; });
      }
      return;
    }
    this.arenaKey = key;
    this.arena = generateArena({ seed: this.seed, ebene: h.eb, players: h.rf });
    this.newArena = true;
    this.pending.length = 0;
  }

  reconcile(me) {
    this.me = me;
    // bestätigte Eingaben verwerfen
    while (this.pending.length && this.pending[0][0] <= me.ack) this.ackR = this.pending.shift()[4];
    const p = this.pred;
    const ox = p.x, oy = p.y;
    p.x = me.x; p.y = me.y; p.rolling = me.ro; p.rollCd = me.rc; p.kx = me.kx; p.ky = me.ky;
    if (!this.arena) return;
    if (me.fe) { this.vis.x = this.vis.y = 0; p.moving = false; return; } // der Aufzug fährt, niemand bewegt sich
    let prevR = this.ackR;
    for (const it of this.pending) {
      const want = it[4] !== prevR; prevR = it[4];
      movePlayer(this.arena, p, it[1], it[2], want, it[3], me.sp, me.rm);
    }
    const ex = ox - p.x, ey = oy - p.y, err = Math.hypot(ex, ey);
    if (err > 160) { this.vis.x = 0; this.vis.y = 0; this.stats.bigCorr++; }
    else if (err > 0.5) { this.vis.x += ex; this.vis.y += ey; this.stats.corrections++; }
  }

  serverNow() { return performance.now() + (this.offset || 0); }

  /** Eingabe anwenden + senden. */
  input(inp, dt, alive) {
    const me = this.me;
    if (!me || !this.arena) return;
    const p = this.pred;
    if (me.fe) { this.lastRollN = inp.rollN; p.rolling = 0; p.moving = false; }
    else if (alive) {
      const want = inp.rollN !== this.lastRollN;
      this.lastRollN = inp.rollN;
      movePlayer(this.arena, p, inp.mx, inp.my, want, dt, me.sp, me.rm);
    }
    const it = [this.seq++, +inp.mx.toFixed(3), +inp.my.toFixed(3), +dt.toFixed(4), inp.rollN, inp.artN[0], inp.artN[1], inp.artN[2], inp.artN[3]];
    this.pending.push(it);
    if (this.pending.length > 120) this.pending.shift();
    this.batch.push(it);
    this.sendAcc += dt;
    if (this.sendAcc >= 1 / 30 || this.batch.length >= 6) {
      this.sendAcc = 0;
      this.conn.send({ t: 'in', b: this.batch });
      this.batch = [];
    }
    const k = Math.exp(-dt * 14);
    this.vis.x *= k; this.vis.y *= k;
  }

  /** Interpolierte Sicht + fällige Ereignisse. */
  view(dt) {
    const n = this.snaps.length;
    if (!n) return null;
    const rt = this.serverNow() - INTERP_DELAY;
    let A = this.snaps[0], B = this.snaps[n - 1];
    for (let i = n - 1; i > 0; i--) { if (this.snaps[i - 1].t <= rt) { A = this.snaps[i - 1]; B = this.snaps[i]; break; } }
    let k = B.t > A.t ? (rt - A.t) / (B.t - A.t) : 1;
    k = Math.max(0, Math.min(1.25, k));
    if (A === B) k = 1;
    // Ereignisse auslösen
    const evs = [];
    while (this.evQueue.length && this.evQueue[0].t <= rt + 10) for (const e of this.evQueue.shift().ev) evs.push(e);
    if (this.evQueue.length > 30) while (this.evQueue.length > 5) for (const e of this.evQueue.shift().ev) evs.push(e);

    const enemies = [];
    for (const e of B.enemies) {
      const a = A.emap.get(e.id);
      if (a && a !== e) enemies.push({ ...e, x: lerp(a.x, e.x, k), y: lerp(a.y, e.y, k), facing: lerpA(a.facing, e.facing, Math.min(1, k)) });
      else enemies.push(e);
    }
    const ip = (list, map) => list.map((p) => { const a = map.get(p.id); return a ? { ...p, x: lerp(a.x, p.x, k), y: lerp(a.y, p.y, k) } : p; });
    const projs = ip(B.projs, A.pmap), hprojs = ip(B.hprojs, A.hmap);

    const players = [];
    const orbiters = [];
    for (const row of B.head.pl) {
      const [id, x, y, fa, aim, flags, hp, maxHp, rev, inv, orb] = row;
      const a = A.plmap.get(id);
      const info = this.pw.get(id) || { name: '', charId: 'knolle', weapons: [] };
      let px = a ? lerp(a[1], x, k) : x, py = a ? lerp(a[2], y, k) : y;
      const self = id === this.selfId;
      const downed = !!(flags & 4);
      if (self && !downed && !(flags & 8)) { px = this.pred.x + this.vis.x; py = this.pred.y + this.vis.y; }
      const pl = {
        id, name: info.name, charId: info.charId, weapons: info.weapons, x: px, y: py,
        facing: self && !downed ? this.pred.facing : (a ? lerpA(a[3], fa, k) : fa), aim, moving: self ? this.pred.moving : !!(flags & 1),
        rolling: self ? this.pred.rolling : (flags & 2 ? 0.1 : 0), downed, out: !!(flags & 8), invis: !!(flags & 16), invuln: inv, hp, maxHp, reviveProg: rev / 100, connected: !!(flags & 64),
      };
      players.push(pl);
      if (orb) for (let i = 0; i < orb.length; i += 4) {
        const cnt = orb[i], r = orb[i + 1], ang = orb[i + 2] + (k * 0.12), color = orb[i + 3];
        for (let j = 0; j < cnt; j++) { const aa = ang + (j / cnt) * Math.PI * 2; orbiters.push({ x: px + Math.cos(aa) * r, y: py + Math.sin(aa) * r, color }); }
      }
    }
    const h = B.head;
    // Uhren laufen rückwärts; zwischen zwei Schnappschüssen rechnen wir sie auf den gezeigten Augenblick um
    const Q = rt < B.t && A.head.li[0] !== h.li[0] && A !== B ? A : B, vor = (Q.t - rt) / 1000;
    const lift = { z: LIFT[Q.head.li[0]], t: Math.max(0, Q.head.li[1] + vor), zaehler: Q.head.li[2] < 0 ? null : Math.max(0, Q.head.li[2] + vor) };
    const map = (rows, f) => rows.map(f);
    return {
      evs,
      view: {
        players, enemies, projs, hprojs, pickups: B.pickups, orbiters, arena: this.arena, ebene: h.eb, phase: h.ph, geschafft: !!h.gs, lift, simT: h.st - (B.t - rt) / 1000,
        fields: map(h.fi, (r) => ({ id: r[0], kind: r[1], x: r[2], y: r[3], r: r[4], t: r[5], max: r[6], color: r[7], hostile: !!r[8] })),
        allies: map(h.al, (r) => ({ id: r[0], x: r[1], y: r[2], facing: r[3] })),
        turrets: map(h.tu, (r) => ({ id: r[0], x: r[1], y: r[2], facing: r[3], color: r[4] })),
        mines: map(h.mi, (r) => ({ id: r[0], x: r[1], y: r[2], arm: r[3] })),
        bombs: map(h.bm, (r) => ({ id: r[0], x: r[1], y: r[2], fuse: r[3], max: r[4] })),
      },
      head: this.latest.head,
    };
  }
}

export function wsUrl() {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  return `${proto}://${location.host}/ws`;
}
