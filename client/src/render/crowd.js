// Massengegner: je Art ein Zeichenaufruf, Skelett-Animation aus einer Textur.
import { pc, PX, hex } from './engine.js';
import { upgrade } from './shader.js';
import { ENEMIES, ELITES } from '../../../shared/data/enemies.js';

const LEN = 16;
export class Kind {
  static kasten = null; // was gerade im Bild ist, setzt die Ansicht
  constructor(app, models, type, q) {
    this.app = app; this.type = type; const set = models.clips(type), b = set.bake(app.graphicsDevice); this.at = b.at; this.tex = b.tex; this.set = set;
    const res = models.res(type), root = set.root; this.mesh = {}; let mat = null;
    for (const r of root.findComponents('render')) for (const mi of r.meshInstances) { this.mesh[r.entity.name.endsWith('_L1') ? 1 : 0] = mi.mesh; mat = mat || mi.material; }
    this.mat = upgrade(mat, { inst: true, rim: new Float32Array([1.0, 0.40, 0.30, 0.42]), ton: [0.80, 0.77, 0.82, 1.08] }); /* etwas dunkler und satter als die Helden, damit die eigene Kartoffel heraussticht */ this.mat.setParameter('uKnochen', this.tex);
    this.cap = 48; this.data = new Float32Array(this.cap * LEN); this.n = 0; this.ent = new pc.Entity('gegner-' + type); this.app.root.addChild(this.ent); this.setLod(q);
  }
  setLod(q) {
    const cs = q.shadows > 0 && !!q.masse; this.ent.removeComponent('render'); this.vb?.destroy(); this.vb = null;
    const mi = new pc.MeshInstance(this.mesh[q.lod] || this.mesh[0], this.mat, this.ent); mi.cull = false; mi.setCustomAabb(new pc.BoundingBox(new pc.Vec3(0, 1, 0), new pc.Vec3(40, 3, 40))); this.mi = mi; this.make();
    this.ent.addComponent('render', { meshInstances: [mi], castShadows: cs, receiveShadows: true }); mi.castShadow = cs; this.ent.enabled = false;
  }
  make() { this.vb?.destroy(); this.vb = new pc.VertexBuffer(this.app.graphicsDevice, pc.VertexFormat.getDefaultInstancingFormat(this.app.graphicsDevice), this.cap, { usage: pc.BUFFER_DYNAMIC }); this.mi.setInstancing(this.vb); }
  begin() { this.n = 0; }
  row(clip, t, loop) { const a = this.at[clip] || this.at.laufen; let f = t * 30; f = loop ? f % a.n : Math.min(a.n - 0.001, f); return a.row + Math.max(0, f); }
  add(x, y, z, row, yaw, scale, squash, pitch, fx, tint, alt = 0, misch = 0) {
    const q = Kind.kasten; if (q && (x < q[0] || x > q[1] || z < q[2] || z > q[3])) return; // außerhalb des Bildes
    if (this.n >= this.cap) { this.cap *= 2; const d = new Float32Array(this.cap * LEN); d.set(this.data); this.data = d; this.make(); }
    const d = this.data, o = this.n++ * LEN; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = row; d[o + 4] = yaw; d[o + 5] = scale; d[o + 6] = squash; d[o + 7] = pitch;
    d[o + 8] = fx[0]; d[o + 9] = Math.round(fx[1] * 63) + Math.round(fx[2] * 63) * 64 + Math.round(fx[3] * 63) * 4096; d[o + 10] = alt; d[o + 11] = misch; d[o + 12] = tint[0]; d[o + 13] = tint[1]; d[o + 14] = tint[2]; d[o + 15] = tint[3];
  }
  end() { this.ent.enabled = this.n > 0; this.mi.instancingCount = this.n; if (this.n) this.vb.setData(this.data); }
}

const ELITE_COL = Object.fromEntries(Object.entries(ELITES).map(([k, v]) => [k, hex(v.color, 1.1)]));
const NOTINT = [0, 0, 0];
const DEFR = Object.fromEntries(Object.entries(ENEMIES).map(([k, v]) => [k, v.size]));

export class Crowd {
  constructor(app, models, q) { this.app = app; this.models = models; this.q = q; this.kinds = {}; this.st = new Map(); this.dead = []; this.t = 0; this.fx4 = [0, 0, 0, 0]; this.t4 = [0, 0, 0, 0]; }
  kind(type) { let k = this.kinds[type]; if (!k && this.models.has(type)) k = this.kinds[type] = new Kind(this.app, this.models, type, this.q); return k; }
  setQuality(q) { this.q = q; for (const k of Object.values(this.kinds)) k.setLod(q); }
  clear() { this.st.clear(); this.dead.length = 0; for (const k of Object.values(this.kinds)) { k.begin(); k.end(); } }
  act(id, clip, speed = 1) { const s = this.st.get(id); if (s) { s.act = clip; s.actT = 0; s.actS = speed; } }
  /** Treffer: Aufblitzen, Stauchen, kurz stocken und vom Schlag weg kippen. Dauerfeuer blitzt nicht jedes Mal neu, sonst steht alles in Weiß. */
  hit(id, crit, dir) { const s = this.st.get(id); if (!s) return; if (s.flash < 0.25) s.flash = crit ? 1 : 0.75; s.kick = Math.max(s.kick, crit ? 0.34 : 0.2); s.stop = crit ? 0.09 : 0.045; s.seit = 0; if (dir != null) s.kipp = -(crit ? 0.42 : 0.26) * Math.cos(Math.PI / 2 - dir - s.yaw); }
  kill(id, dir, force, vanish) {
    const s = this.st.get(id); if (!s) return null; this.st.delete(id); if (vanish) { s.vanish = 0.3; this.dead.push(s); return s; }
    const f = 2.2 + Math.min(7, force / 55); s.vx = Math.cos(dir) * f; s.vz = Math.sin(dir) * f; s.vy = 2.6 + Math.min(3, force / 140) + Math.random() * 1.2; s.spin = (Math.random() < 0.5 ? -1 : 1) * (5 + Math.random() * 7); s.pitch = 0; s.h = 0.05; s.age = -0.05; s.flash = 1; s.life = 0.6 + Math.random() * 0.15; this.dead.push(s); if (this.dead.length > 40) this.dead.shift(); return s;
  }
  pos(id) { return this.st.get(id); }
  update(list, dt, fx) {
    this.t += dt; for (const k in this.kinds) this.kinds[k].begin(); const F = this.fx4, T = this.t4; const seen = this.frameNo = (this.frameNo || 0) + 1;
    for (const e of list) {
      if (e.boss || e.alive === false) continue; const k = this.kind(e.type); if (!k) continue; let s = this.st.get(e.id); const x = e.x * PX, z = e.y * PX;
      if (!s) { s = { type: e.type, x, z, px: x, pz: z, t: Math.random() * 2, age: 0, flash: 0, kick: 0, yaw: Math.PI / 2 - e.facing, v: 0, kipp: 0, seit: 9, clip: '', alt: 0, misch: 0, row: 0, act: null, actT: 0, actS: 1, bur: 0, stop: 0 }; this.st.set(e.id, s); if (fx) fx.spawn(x, z, e.r * PX, e.elite); }
      s.seen = seen; s.age += dt; const def = ENEMIES[e.type], sc = e.r / DEFR[e.type]; s.sc = sc;
      if (s.stop > 0) s.stop -= dt; const adt = s.stop > 0 || e.frozT > 0 ? 0 : dt;
      const dx = x - s.x, dz = z - s.z, sp = dt > 0 ? Math.min(12, Math.hypot(dx, dz) / dt) : 0; s.v += (sp - s.v) * Math.min(1, dt * 8); s.x = x; s.z = z;
      let ty = Math.PI / 2 - e.facing, da = ty - s.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); s.yaw += da * Math.min(1, dt * 14);
      s.t += adt * (0.55 + Math.min(1.9, s.v / Math.max(0.6, def.speed * PX) * 0.75)) * (e.type === 'geist' ? 0.8 : 1);
      let row; const charging = e.ai === 'charger' && e.st === 2, fuse = e.ai === 'exploder' && e.st === 1;
      if (fuse && s.act !== 'spezial') { s.act = 'spezial'; s.actT = 0; s.actS = 1; }
      if (charging) row = k.row('angriff', s.t * 1.2, true);
      else if (s.act) { s.actT += adt * s.actS; const a = k.at[s.act]; if (!a || s.actT >= a.dur) { if (fuse) { s.actT = a.dur - 0.001; row = k.row(s.act, s.actT, false); } else { s.act = null; row = k.row('laufen', s.t, true); } } else row = k.row(s.act, s.actT, false); }
      else row = k.row('laufen', s.t, true);
      const clip = charging ? 'c' : s.act || 'l'; if (clip !== s.clip) { if (s.clip) { s.alt = s.row; s.misch = 1; } s.clip = clip; } s.misch = Math.max(0, s.misch - dt / 0.13);
      s.row = row; s.seit += dt; s.flash = Math.max(0, s.flash - dt * 8); s.kick = Math.max(0, s.kick - dt * 2.4); s.kipp *= Math.exp(-dt * 9); const vor = fuse ? 0 : Math.min(0.15, s.v * 0.05) + (charging ? 0.22 : 0);
      const sq = 1 - s.kick * Math.cos(s.kick * 26); let y = 0; const up = Math.min(1, s.age / 0.7);
      if (up < 1) y = -1.3 * sc * (1 - up) ** 2; const inn = up < 1 ? 0.6 + 0.4 * up : 1;
      s.bur += ((e.burrowed ? 1 : 0) - s.bur) * Math.min(1, dt * 10); if (s.bur > 0.02) y -= 1.35 * s.bur * sc;
      F[0] = s.flash * s.flash * 0.7; F[1] = e.frozT > 0 ? 1 : e.slowT > 0 ? 0.4 : 0; F[2] = e.burnT > 0 ? 0.8 : 0; F[3] = e.poisT > 0 ? 0.8 : 0;
      const ec = e.elite ? ELITE_COL[e.elite] : NOTINT; const pu = e.elite ? 0.8 + 0.25 * Math.sin(this.t * 5 + e.id) : 1; T[0] = ec[0] * pu; T[1] = ec[1] * pu; T[2] = ec[2] * pu; T[3] = fuse ? 2 + 3 * Math.abs(Math.sin(s.actT * 18)) : 1.2;
      if (y > -1.2 * sc) k.add(x, y, z, row, s.yaw, sc * inn, sq, s.kipp + vor, F, T, s.alt, s.misch * s.misch * (3 - 2 * s.misch));
      s.y = y; s.elite = e.elite;
    }
    for (const [id, s] of this.st) if (s.seen !== seen) this.st.delete(id);
    // Getroffene fliegen weg, drehen sich und schrumpfen
    for (let i = this.dead.length - 1; i >= 0; i--) {
      const s = this.dead[i], k = this.kinds[s.type]; if (!k) { this.dead.splice(i, 1); continue; }
      if (s.vanish != null) { s.vanish -= dt; if (s.vanish <= 0) { this.dead.splice(i, 1); continue; } const q = s.vanish / 0.3; F[0] = 1 - q; F[1] = F[2] = F[3] = 0; T[0] = T[1] = T[2] = 0; T[3] = 1.7; k.add(s.x, 0, s.z, s.row || 0, s.yaw + (1 - q) * 5, (s.sc || 1) * q, 1 + (1 - q) * 0.6, 0, F, T); continue; }
      s.age += dt; if (s.age < 0) { F[0] = 0.9; F[1] = F[2] = F[3] = 0; T[0] = T[1] = T[2] = 0; T[3] = 1.2; k.add(s.x, s.y > -0.1 ? 0 : s.y, s.z, s.row || 0, s.yaw, (s.sc || 1) * 1.08, 0.8, s.kipp || 0, F, T); continue; } // einen Augenblick festhalten, dann fliegt er
      if (s.age > s.life) { this.dead.splice(i, 1); if (fx) fx.gone(s); continue; }
      s.vy -= 17 * dt; s.x += s.vx * dt; s.z += s.vz * dt; s.h += s.vy * dt; if (s.h < 0) { s.h = 0; s.vy = Math.abs(s.vy) * 0.42; s.vx *= 0.6; s.vz *= 0.6; s.spin *= 0.6; if (fx && s.vy > 0.8) fx.thud(s.x, s.z, (s.sc || 1) * 0.5); }
      s.pitch += s.spin * dt; s.flash = Math.max(0, s.flash - dt * 7); const q = s.age / s.life, sh = q > 0.55 ? 1 - ((q - 0.55) / 0.45) ** 2 : 1; F[0] = s.flash; F[1] = F[2] = F[3] = 0; const ec = s.elite ? ELITE_COL[s.elite] : NOTINT; T[0] = ec[0]; T[1] = ec[1]; T[2] = ec[2]; T[3] = 1.4;
      k.add(s.x, s.h + 0.35 * (s.sc || 1) * Math.abs(Math.sin(s.pitch * 0.5)), s.z, s.row || 0, s.yaw, (s.sc || 1) * Math.max(0.02, sh), 1, s.pitch, F, T);
    }
    for (const k in this.kinds) this.kinds[k].end();
  }
}
