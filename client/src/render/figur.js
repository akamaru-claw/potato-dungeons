// Einzelfiguren: Helden mit Waffen und der Boss.
import { pc, PX, hex } from './engine.js';
import { upgrade } from './shader.js';
import { Player } from './clips.js';
import { WEAPONS, TIER_COLORS } from '../../../shared/data/weapons.js';
import { BOSSES, ENEMIES } from '../../../shared/data/enemies.js';

const QX = new pc.Quat(), QY = new pc.Quat();
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class Figur {
  constructor(app, models, name, lod, shadows, rim) {
    this.app = app; this.name = name; this.set = models.clips(name); this.ent = models.res(name).instantiateRenderEntity(); this.pivot = new pc.Entity('fig-' + name); this.pivot.addChild(this.ent); app.root.addChild(this.pivot);
    this.mats = []; let mat = null; this.renders = this.ent.findComponents('render'); this.shadows = shadows;
    for (const r of this.renders) for (const mi of r.meshInstances) { if (!mat) { mat = upgrade(mi.material, { rim }); this.mats.push(mat); } mi.material = mat; mi.setCustomAabb(new pc.BoundingBox(new pc.Vec3(0, 1, 0), new pc.Vec3(3, 3, 3))); }
    this.mat = mat; this.setLod(lod, shadows); this.p = new Player(this.set, this.ent); this.fx = new Float32Array(4); this.tint = new Float32Array(3); this.glut = 1.6; this.yaw = 0; this.flash = 0; this.kick = 0; this.scale = 1; this.neig = 12; // leicht zur Kamera geneigt, damit man das Gesicht sieht
  }
  setLod(lod, shadows) { for (const r of this.renders) { const l1 = r.entity.name.endsWith('_L1'); r.enabled = l1 === (lod === 1); r.castShadows = shadows; r.receiveShadows = true; } this.shadows = shadows; }
  commit(x, y, z, yaw, dt) {
    this.flash = Math.max(0, this.flash - dt * 7); this.kick = Math.max(0, this.kick - dt * 2.6); const k = this.kick * Math.cos(this.kick * 24), s = this.scale;
    this.pivot.setLocalPosition(x, y, z); QY.setFromAxisAngle(pc.Vec3.UP, yaw * 57.29578); QX.setFromAxisAngle(pc.Vec3.RIGHT, -this.neig); this.pivot.setLocalRotation(QX.mul(QY)); this.pivot.setLocalScale(s * (1 + k), s * (1 - k), s * (1 + k));
    this.fx[0] = this.flash * this.flash * 0.8; this.mat.setParameter('uFx', this.fx); this.mat.setParameter('uTint', this.tint); this.mat.setParameter('uGlut', this.glut); this.p.update(dt);
  }
  show(v) { this.pivot.enabled = v; }
  destroy() { this.pivot.destroy(); this.mat.destroy(); }
}

const HAND = new Set(['arm.R', 'fore.R', 'hand.R', 'arm.L', 'fore.L', 'hand.L', 'grip.R', 'grip.L', 'top', 'mouth', 'brow.L', 'brow.R']);
const CLIP_FOR = { swing: 'angriff', slam: 'zauber', thrust: 'stoss', shoot: 'schuss', shotgun: 'schuss', pierce: 'schuss', chain: 'zauber', cone: 'schuss', beam: 'zauber', boomerang: 'angriff', turret: 'zauber', mine: 'zauber' };
const WS = 1.55;  // Waffen im Spiel größer als „echt“, sonst sind sie aus der Kamera nicht zu lesen
const RANGED = new Set(['shoot', 'shotgun', 'pierce', 'cone']);

export class Held extends Figur {
  constructor(app, models, charId, q, own) {
    super(app, models, charId, own ? q.heroLod : Math.max(q.heroLod, q.lod), q.shadows > 0, new Float32Array(own ? [1.0, 0.86, 0.55, 1.05] : [0.55, 0.72, 1.0, 0.75]));
    this.models = models; this.own = own; this.char = charId; this.weapons = []; this.key = ''; this.maskA = this.p.mask((n) => HAND.has(n)); this.p.loop('stehen'); this.moveK = 0; this.aimK = 0; this.aim = 0; this.t = Math.random() * 9; this.state = ''; this.wmat = models.weaponMats;
    if (own) { this.mat.depthBias = -420000; this.mat.depthBiasSlope = -1; this.mat.setParameter('uTon', new Float32Array([1.12, 1.10, 1.06, 1.06])); this.mat.update(); }
  }
  setWeapons(ids) {
    const key = ids.join(); if (key === this.key) return; this.key = key; for (const w of this.weapons) w.ent.destroy(); this.weapons = [];
    const P = this.models.parts('waffen');
    ids.forEach((id, i) => {
      const def = WEAPONS[id]; if (!def) return; const mesh = P.meshes['w_' + def.family]; if (!mesh) return; const ent = new pc.Entity('w' + i); const mi = new pc.MeshInstance(mesh, this.wmat[def.tier], ent); ent.addComponent('render', { meshInstances: [mi], castShadows: this.shadows && i === 0, receiveShadows: false });
      const orbit = def.pattern === 'orbit' || def.pattern === 'aura' || def.pattern === 'turret' || def.pattern === 'mine', w = { ent, def, i, act: 0, ang: 0, float: true, s: WS * (1 + def.tier * 0.07), orbit, ph: Math.random() * 6 };
      if (i === 0) { w.float = false; const g = this.p.node('grip.R'); g.addChild(ent); ent.setLocalScale(w.s, w.s, w.s); } else this.app.root.addChild(ent);
      this.weapons.push(w);
    });
  }
  attack(wi, ang) {
    const w = this.weapons[wi]; if (!w) return; w.act = 1; w.ang = ang; this.aim = ang;
    if (wi === 0) { this.aimK = 1; const c = CLIP_FOR[w.def.pattern] || 'angriff'; if (!(w.def.cd < 0.3 && this.p.playing(c))) this.p.act(c, { mask: this.maskA, speed: Math.max(1, Math.min(2.2, 0.55 / Math.max(0.12, w.def.cd))) }); }
  }
  hurt() { this.flash = 0.72; this.kick = 0.2; this.p.act('treffer', { mask: null, weight: 0.8 }); }
  update(v, dt, sim) {
    this.t += dt; const x = v.x * PX, z = v.y * PX, down = v.downed || v.out;
    if (down !== this.wasDown) { this.wasDown = down; if (down) this.p.act('umfallen', { hold: true, fadeIn: 0.08 }); else this.p.stop('umfallen'); }
    if (v.rolling > 0 && !this.rolling) this.p.act('rollen', { fadeIn: 0.03, fadeOut: 0.08, speed: 1.25 }); this.rolling = v.rolling > 0;
    this.aimK = Math.max(0, this.aimK - dt * 1.7); const mv = v.moving && !down; if (sim) this.p.loop(sim); else this.p.loop(mv ? 'laufen' : 'stehen', { speed: mv ? 1.06 : 1 });
    // Beine folgen der Laufrichtung, Oberkörper dreht zum Ziel; passt beides nicht, dreht die ganze Figur mit
    let face = Math.PI / 2 - v.facing; const aimY = Math.PI / 2 - this.aim; let tw = wrap(aimY - face); if (this.aimK > 0 && !down) { const over = Math.abs(tw) > 1.15 ? (Math.abs(tw) - 1.15) * Math.sign(tw) : 0; const k = Math.min(1, this.aimK * 2.2); face += over * k; tw = (tw - over) * k; } else tw = 0;
    this.yaw += wrap(face - this.yaw) * Math.min(1, dt * 16); this.tw = (this.tw || 0) + (tw - (this.tw || 0)) * Math.min(1, dt * 18); const twist = this.tw;
    this.p.extra = (p) => { if (Math.abs(twist) > 0.01) p.node('top').rotateLocal(0, twist * 57.3, 0); };
    this.fx[1] = v.chill ? 0.5 : 0; const g = v.invis ? 0.25 : 1; if (this.op !== g) { this.op = g; this.tint.set(v.invis ? [0.25, 0.2, 0.7] : [0, 0, 0]); }
    this.commit(x, this.hoch || 0, z, this.yaw, dt);
    // Weitere Waffen schweben um die Kartoffel und schlagen von dort zu
    const n = this.weapons.length - 1; const gp = this.weapons[0] && this.weapons[0].ent; if (gp) gp.enabled = !down;
    for (const w of this.weapons) {
      if (!w.float) { if (w.act > 0) w.act = Math.max(0, w.act - dt * 3); continue; } w.ent.enabled = !down && !this.rolling; const a = this.t * 0.5 + (w.i / Math.max(1, n)) * 6.283, bob = Math.sin(this.t * 2.6 + w.ph) * 0.06; w.act = Math.max(0, w.act - dt * (RANGED.has(w.def.pattern) ? 4.5 : 3.6));
      const hx = x + Math.cos(a) * 0.78, hz = z + Math.sin(a) * 0.62, hy = 0.95 + bob + (this.hoch || 0); if (w.x == null || Math.hypot(w.x - hx, w.z - hz) > 4) { w.x = hx; w.y = hy; w.z = hz; } const f = Math.min(1, dt * 11); w.x += (hx - w.x) * f; w.y += (hy - w.y) * f; w.z += (hz - w.z) * f;
      const k = w.act > 0 ? Math.sin(Math.min(1, 1 - w.act) * Math.PI) : 0, yaw = Math.PI / 2 - w.ang; let px = w.x, pz = w.z, tilt = 18, y2 = (Math.PI / 2 - a) * 57.3, roll = 0;
      if (w.act > 0) { y2 = yaw * 57.3; if (w.def.pattern === 'swing' || w.def.pattern === 'boomerang') { tilt = 88; y2 += (0.5 - (1 - w.act)) * 190; px += Math.cos(w.ang) * k * 0.55; pz += Math.sin(w.ang) * k * 0.55; } else if (w.def.pattern === 'thrust') { tilt = 90; px += Math.cos(w.ang) * k * 1.3; pz += Math.sin(w.ang) * k * 1.3; } else if (RANGED.has(w.def.pattern)) { tilt = 90; px -= Math.cos(w.ang) * w.act * 0.22; pz -= Math.sin(w.ang) * w.act * 0.22; } else { tilt = 30 + 70 * k; } }
      w.ent.setPosition(px, w.y, pz); w.ent.setEulerAngles(0, 0, 0); w.ent.rotate(tilt, 0, roll); w.ent.rotate(0, y2, 0); const s = w.s * 0.86; w.ent.setLocalScale(s, s, s);
    }
  }
  show(v) { super.show(v); for (const w of this.weapons) if (w.float) w.ent.enabled = v && w.ent.enabled; }
  destroy() { for (const w of this.weapons) w.ent.destroy(); super.destroy(); }
}

/** Waffen- und Beutematerial je Stufe: gleiche Textur, Runen leuchten in der Stufenfarbe. */
export function weaponMaterials(models) {
  const P = models.parts('waffen'); return [0, 1, 2, 3].map((t) => { const m = upgrade(P.src, { rim: new Float32Array([0.9, 0.92, 1, 0.35 + t * 0.12]) }), c = hex(TIER_COLORS[t]); m.setParameter('uTint', new Float32Array(t ? c.map((v) => v * (0.12 + t * 0.10)) : [0, 0, 0])); m.setParameter('uGlut', 1.4 + t * 0.7); m.update(); return m; });
}

const BOSS_CLIP = { slam: 'stampfen', sweep: 'fegen', wurf: 'fegen', salve: 'fegen', summon: 'rufen', rage: 'wut' };
export class Boss extends Figur {
  constructor(app, models, q) { super(app, models, 'koenig', q.heroLod, q.shadows > 0, new Float32Array([1.0, 0.45, 0.28, 0.9])); this.phase = 0; this.t = 0; this.p.loop('stehen'); this.enter = false; this.v = 0; for (const r of this.renders) for (const mi of r.meshInstances) mi.setCustomAabb(new pc.BoundingBox(new pc.Vec3(0, 3, 0), new pc.Vec3(6, 8, 6))); }
  arrive() { this.p.act('auftritt', { fadeIn: 0.001, fadeOut: 0.3 }); this.enter = true; }
  move(name) { const c = BOSS_CLIP[name]; if (c) this.p.act(c, { fadeIn: 0.1, fadeOut: 0.25 }); }
  prall() {}
  setPhase(n) { this.phase = n; this.p.act('phase', { fadeIn: 0.05, fadeOut: 0.25 }); this.flash = 1; }
  die() { this.dying = 0.001; this.p.act('umfallen', { hold: true, fadeIn: 0.06 }); }
  update(e, dt) {
    this.t += dt; if (this.dying) { this.dying += dt; const k = Math.max(0, 1 - Math.max(0, this.dying - 2.6) / 0.8); this.glut = 2.2 * k; this.commit(this.x, -1.2 * (1 - k), this.z, this.yaw, dt); return this.dying < 3.5; }
    const x = e.x * PX, z = e.y * PX, sp = this.x == null || dt <= 0 ? 0 : Math.hypot(x - this.x, z - this.z) / dt; this.v += (Math.min(6, sp) - this.v) * Math.min(1, dt * 6); this.x = x; this.z = z; this.yaw += wrap(Math.PI / 2 - e.facing - this.yaw) * Math.min(1, dt * 7);
    this.p.loop(this.v > 0.25 ? 'laufen' : 'stehen', { fade: 0.2, speed: 0.7 + this.v * 0.28 }); this.scale = e.r * PX / 1.45 * 1.04;
    this.glut = this.phase === 0 ? 0.15 : this.phase === 1 ? 1.4 + 0.5 * Math.sin(this.t * 4) : 3.2 + 1.4 * Math.sin(this.t * 9); this.fx[1] = e.frozT > 0 ? 1 : e.slowT > 0 ? 0.4 : 0; this.fx[2] = e.burnT > 0 ? 0.5 : 0; this.fx[3] = e.poisT > 0 ? 0.5 : 0;
    this.commit(x, 0, z, this.yaw, dt); return true;
  }
}

/** Zwischenboss: ein vergrößerter Gegner. Sein Modell kennt nur Laufen und Angreifen, der Rest (Ausholen, Sprung, Benommenheit, Umfallen) entsteht aus
 *  Stauchen, Hüpfen und Neigen. Eine Krone aus Pilzen bzw. ein Kartoffelstampfer in der Hand machen aus dem Gegner eine Person. */
export class Zwischenboss extends Figur {
  constructor(app, models, q, type) {
    const B = BOSSES[type]; super(app, models, B.art, 0, q.shadows > 0, new Float32Array([1.0, 0.45, 0.28, 0.75])); this.type = type; this.basis = ENEMIES[B.art].size * PX; this.phase = 0; this.t = 0; this.v = 0; this.zug = null; this.auf = null; this.benommen = 0; this.sprung = 0; this.p.loop('laufen'); this.neig = 8;
    this.mat.setParameter('uTon', new Float32Array(type === 'alterschimmel' ? [0.86, 1.0, 0.72, 1.15] : [0.95, 0.90, 0.88, 1.0])); for (const r of this.renders) for (const mi of r.meshInstances) mi.setCustomAabb(new pc.BoundingBox(new pc.Vec3(0, 3, 0), new pc.Vec3(6, 8, 6)));
    this.dran = []; const an = (knochen, mesh, mat, pos, dreh, s) => { const n = this.p.node(knochen); if (!n || !mesh) return; const e = new pc.Entity('dran'), mi = new pc.MeshInstance(mesh, mat, e); e.addComponent('render', { meshInstances: [mi], castShadows: q.shadows > 0, receiveShadows: true }); n.addChild(e); e.setLocalPosition(...pos); e.setLocalEulerAngles(...dreh); e.setLocalScale(s, s, s); this.dran.push(e); };
    const T = models.parts('turm'), D = models.parts('dinge'), WA = models.parts('waffen');
    if (type === 'alterschimmel') { an('top', T.meshes.riesenpilz, T.mat, [0.02, 0.62, 0.02], [0, 0, -8], 0.30); an('top', T.meshes.riesenpilz, T.mat, [0.34, 0.46, 0.06], [8, 40, -26], 0.19); an('top', D.meshes.pilze, D.mat, [-0.34, 0.50, 0.10], [6, 0, 24], 0.85); }
    else { an('hand.R', WA.meshes.w_stampfer, models.weaponMats[2], [0, 0, 0.05], [70, 0, 0], 1.5); }
  }
  arrive() { this.auf = 0; }
  move(name, d = 0.8) { this.zug = { name, t: 0, d }; if (!/charge/.test(name)) this.p.act('angriff', { fadeIn: 0.15, fadeOut: 0.2, speed: 0.5 / Math.max(0.3, d) }); }
  setPhase(n) { this.phase = n; this.flash = 1; this.kick = 0.45; this.zug = null; }
  prall(d) { this.benommen = d; this.zug = null; this.kick = 0.5; this.flash = 0.8; }
  die() { this.dying = 0.001; this.flash = 1; }
  update(e, dt) {
    this.t += dt; const t = this.t;
    if (this.dying) { this.dying += dt; const a = this.dying, k = klemm01((a - 0.5) / 0.7), weg = klemm01((a - 2.4) / 0.8); this.scale = this.gr * (1 + 0.10 * Math.sin(a * 34) * (1 - k)); this.neig = 8 + 96 * k * k; this.glut = 1.4 * (1 - k); this.commit(this.x, -1.4 * weg, this.z, this.yaw, dt); return a < 3.3; }
    const x = e.x * PX, z = e.y * PX, sp = this.x == null || dt <= 0 ? 0 : Math.hypot(x - this.x, z - this.z) / dt; this.v += (Math.min(9, sp) - this.v) * Math.min(1, dt * 6); this.x = x; this.z = z; this.yaw += wrap(Math.PI / 2 - e.facing - this.yaw) * Math.min(1, dt * 7); this.gr = e.r * PX / this.basis;
    let y = 0, st = 1 + 0.02 * Math.sin(t * 3), neig = 8 + Math.min(16, this.v * 2.4);
    if (this.auf != null) { this.auf += dt; const a = this.auf; if (a < 0.75) y = 11 * (1 - a / 0.75) ** 1.5; else if (a < 1.15) st = 1 - 0.34 * Math.sin((a - 0.75) / 0.4 * Math.PI); else if (a < 2.6) st = 1 + 0.07 * Math.sin(a * 26) * (1 - (a - 1.15) / 1.45); else this.auf = null; }
    else if (this.benommen > 0) { this.benommen -= dt; neig = 4 + 13 * Math.sin(t * 5); this.yaw += Math.sin(t * 3.3) * dt * 1.4; st = 0.95 + 0.03 * Math.sin(t * 9); }
    else if (this.zug) {
      const q = this.zug, k = (q.t += dt) / q.d; if (/slam|stomp|burst/.test(q.name)) { if (k < 0.55) st = 1 - 0.26 * Math.sin(k / 0.55 * Math.PI / 2); else if (k < 1) { const u = (k - 0.55) / 0.45; y = (q.name === 'burst' ? 2.6 : 1.7) * Math.sin(u * Math.PI); st = 1.12; } else st = 1 - 0.3 * Math.max(0, 1 - (k - 1) * 4) * Math.cos((k - 1) * 20); }
      else if (q.name === 'charge') neig = k < 1 ? 8 - 24 * k + 3 * Math.sin(t * 50) * k : 26; else st = 1 + 0.10 * Math.sin(t * 38) * Math.min(1, k * 1.4) * (k < 1 ? 1 : 0); if (k > 1.35) this.zug = null;
    }
    this.p.loop('laufen', { speed: 0.35 + this.v * 0.42 }); this.neig += (neig - this.neig) * Math.min(1, dt * 12); this.scale = this.gr; this.stauch = st; this.glut = 1.2 + this.phase * 0.9 + (this.phase ? 0.5 * Math.sin(t * 7) : 0);
    this.fx[1] = e.frozT > 0 ? 1 : e.slowT > 0 ? 0.4 : 0; this.fx[2] = e.burnT > 0 ? 0.5 : 0; this.fx[3] = e.poisT > 0 ? 0.5 : 0; this.commit(x, y, z, this.yaw, dt); return true;
  }
  commit(x, y, z, yaw, dt) { super.commit(x, y, z, yaw, dt); const s = this.scale, q = this.stauch || 1, k = this.kick * Math.cos(this.kick * 24), b = 1 + (1 - q) * 0.6; this.pivot.setLocalScale(s * b * (1 + k), s * q * (1 - k), s * b * (1 + k)); this.stauch = 1; }
}
const klemm01 = (v) => Math.max(0, Math.min(1, v));
/** Der passende Boss zum Typ: der König hat ein eigenes Modell mit eigenen Clips. */
export const bossModell = (type) => BOSSES[type]?.art || 'koenig';
export const neuerBoss = (app, models, q, type) => (type === 'kartoffelkoenig' ? new Boss(app, models, q) : new Zwischenboss(app, models, q, type));
