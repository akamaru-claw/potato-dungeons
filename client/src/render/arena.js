// Baut aus der Simulations-Arena den sichtbaren Raum: Außen- und Innenmauern, Säulen, Fässer, Truhen, Gefahren, Requisiten, Licht.
// Wie ein Raum aussieht, steht in stimmung.js; Boden, Lichtfeld und Gruben in boden.js; der Aufzug in aufzug.js.
import { pc, PX } from './engine.js';
import { Pool } from './models.js';
import { upgrade } from './shader.js';
import { Boden } from './boden.js';
import { STIMMUNG } from './stimmung.js';
import { C } from './atlas.js';
import { GEFAHR } from './quads.js';
import { makeRng } from '../../../shared/core/rng.js';

/** Grundhelligkeit der Mauern und Dinge ohne echtes Umgebungslicht, so gewählt, dass sie gleich hell bleiben (tools/wand.mjs). */
const AMB = 1.0;
const ROT = GEFAHR, TON = { gold: [[0.62, 0.47, 0.30, 1.2], 1.0], kalt: [[0.15, 0.145, 0.17, 0.10], 0], heiss: [[1.0, 0.34, 0.14, 1.2], 1.0] };
/** Seiten der Mauern. Der Name sagt, wo die Mauer vom Boden aus steht: hinten (zur Kamera gewandt), rechts, vorn (niedrige Brüstung), links. */
const HINTEN = 0, RECHTS = 1, VORN = 2, LINKS = 3;

/** Alle Stücke der Grenze zwischen Boden und Leere: { s: Seite, a, b: Anfang und Ende längs, c: Lage quer }, in Metern.
 *  Die Außenwand gehört dazu und jeder gemauerte Block, der sie berührt (Ecken, Nischen). */
export function kanten(A) {
  const HX = A.halfW * PX, HZ = A.halfH * PX, M = A.waende.filter((w) => w.rand).map((w) => ({ l: (w.x - w.w / 2) * PX, r: (w.x + w.w / 2) * PX, o: (w.y - w.h / 2) * PX, u: (w.y + w.h / 2) * PX }));
  const innen = (x, z) => x < -HX || x > HX || z < -HZ || z > HZ || M.some((m) => x > m.l && x < m.r && z > m.o && z < m.u), L = [];
  const zug = (s, a, b, c) => { // Strecke an allen Blockkanten teilen und nur behalten, wo davor wirklich Boden liegt
    const quer = s === HINTEN || s === VORN, vor = s === HINTEN || s === LINKS ? 0.05 : -0.05, P = [a, b, ...M.flatMap((m) => (quer ? [m.l, m.r] : [m.o, m.u]))].filter((v) => v >= a && v <= b).sort((x, y) => x - y); let von = null, bis = 0;
    for (let i = 0; i + 1 < P.length; i++) {
      if (P[i + 1] - P[i] < 0.02) continue; const m = (P[i] + P[i + 1]) / 2;
      if (!(quer ? innen(m, c + vor) : innen(c + vor, m))) { von ??= P[i]; bis = P[i + 1]; } else if (von != null) { L.push({ s, a: von, b: bis, c }); von = null; }
    }
    if (von != null) L.push({ s, a: von, b: bis, c });
  };
  zug(HINTEN, -HX, HX, -HZ); zug(VORN, -HX, HX, HZ); zug(LINKS, -HZ, HZ, -HX); zug(RECHTS, -HZ, HZ, HX);
  for (const m of M) { if (m.u < HZ - 0.02) zug(HINTEN, m.l, m.r, m.u); if (m.o > -HZ + 0.02) zug(VORN, m.l, m.r, m.o); if (m.r < HX - 0.02) zug(LINKS, m.o, m.u, m.r); if (m.l > -HX + 0.02) zug(RECHTS, m.o, m.u, m.l); }
  return L.filter((k) => k.b - k.a > 0.05);
}

export class ArenaView {
  constructor(app, models, tex) {
    this.app = app; this.models = models; this.pools = {}; this.lights = []; this.props = new Map(); this.A = null; this.t = 0; this.HX = this.HZ = 15; this.S = STIMMUNG.fasslager; this.gefahr = [];
    this.boden = new Boden(app, tex);
  }
  get floor() { return this.boden.ent; }
  pool(set, name, opt, tag = '') {
    const k = set + '/' + name + tag; let p = this.pools[k];
    if (!p) {
      const P = this.models.parts(set, { rim: new Float32Array([0.5, 0.55, 0.9, 0.10]) }), mesh = P.meshes[name]; if (!mesh) throw new Error('Teil fehlt: ' + k);
      const bl = /^(saeule|fass|kiste|riesenpilz)/.test(name); if (bl && !P.blass) { P.blass = upgrade(P.src, { ...P.opt, blass: true }); this.faerbe(set, P); }
      // Eigene Farbtöne: Gold überstrahlt im Fackellicht sonst zu Weiß, und ein kalter Rost darf nicht aussehen wie ein heißer
      const ton = /^(goldhaufen|leuchter)$/.test(name) ? 'gold' : name === 'rost' ? (tag === '#heiss' ? 'heiss' : 'kalt') : ''; if (ton && !P[ton]) { P[ton] = upgrade(P.src, { ...P.opt, ton: TON[ton][0] }); P[ton].setParameter('uGlut', TON[ton][1]); this.faerbe(set, P); }
      p = this.pools[k] = new Pool(this.app, mesh, ton ? P[ton] : bl ? P.blass : P.mat, 24, opt); p.begin();
    } return p;
  }
  /** Farbton der Stimmung auf Mauern und Dinge legen. */
  faerbe(set, P) {
    const t = new Float32Array(set === 'mauer' ? this.S.stein : this.S.ding), echt = !this.q || this.q.licht, g = new Float32Array(echt ? [0, 0, 0] : this.S.grund.map((v) => v * AMB));
    for (const m of [P.mat, P.blass, P.gold, P.kalt, P.heiss]) if (m) { if (m === P.mat || m === P.blass) m.setParameter('uTon', t); m.setParameter('uAmb', g); m.useSkybox = echt; m.update(); }
  }
  light(x, y, z, c, range, k, flick = 1) {
    if (!this.q.licht) { this.fest.push([x, y, z, c, range, k]); return null; }
    const e = new pc.Entity('fackel'); e.addComponent('light', { type: 'omni', color: new pc.Color(c[0], c[1], c[2]), intensity: k, range, castShadows: false, falloffMode: pc.LIGHTFALLOFF_LINEAR }); e.setPosition(x, y, z); this.app.root.addChild(e); this.lights.push({ e, k, ph: Math.random() * 99, flick, x, y, z, d: 0 }); return e;
  }
  glow(x, y, z, c, r, k, f = 1) { this.light(x, y, z, c, r, k, f); }
  flamme(x, y, z, s) { this.flames.push({ x, y, z, s }); }
  clear() { for (const l of this.lights) l.e.destroy(); this.lights = []; this.fest = []; this.flames = []; this.shafts = []; this.dampf = []; this.props.clear(); this.saeulen = []; this.truhen = []; this.gefahr = []; for (const p of Object.values(this.pools)) { p.begin(); p.end(); } }

  build(A, q) {
    this.clear(); this.A = A; this.q = q; const S = (this.S = STIMMUNG[A.raum] || STIMMUNG.fasslager), HX = (this.HX = A.halfW * PX), HZ = (this.HZ = A.halfH * PX), rng = (this.rng = makeRng(A.seed ^ 0x1234567)), sh = q.shadows > 0;
    for (const set of ['mauer', 'dinge', 'turm']) if (this.models.has(set)) this.faerbe(set, this.models.parts(set, { rim: new Float32Array([0.5, 0.55, 0.9, 0.10]) }));
    for (const p of Object.values(this.pools)) p.begin();
    this.M = (n) => this.pool('mauer', n, { shadow: false }); this.D = (n, s = sh) => this.pool('dinge', n, { shadow: s }); this.T = (n, s = sh) => this.pool('turm', n, { shadow: s });
    this.kanten = kanten(A); this.wandstuecke = []; this.bloecke = A.waende.filter((w) => w.rand).map((w) => ({ l: (w.x - w.w / 2) * PX, r: (w.x + w.w / 2) * PX, o: (w.y - w.h / 2) * PX, u: (w.y + w.h / 2) * PX }));
    for (const k of this.kanten) this.mauer(k);
    this.ecken(); this.innenmauern(); this.saeulenUndDinge(); this.gefahren(); this.gruben();
    if (A.aufzug) this.T('rahmen', false).add(A.aufzug.x * PX, 0, A.aufzug.y * PX);
    this.requisiten(); if (A.raum === 'thronsaal') this.thron();
    this.feste = []; for (const [k, p] of Object.entries(this.pools)) if (!/dinge\/(fass|kiste|truhe_[ud])$|#/.test(k)) { p.end(); if (p.n) this.feste.push(p); } this.kasten = null; // die festen Töpfe schneidet zeigNur() aufs Bild zu
    this.boden.setze(A, q, S, this.fest, this.teppiche(), rng.range(0, 60));
    // Nur die wichtigsten Lichter behalten
    this.lights.sort((a, b) => b.k - a.k); while (this.lights.length > q.lights) this.lights.pop().e.destroy();
  }

  // ---------------------------------------------------------------- Mauern
  /** Ein Stück Grenze mit Mauerteilen von rund 4 m füllen, dazu Fackeln, Fenster und was an der Wand hängt. */
  mauer(k) {
    const { s, a, b, c } = k, L = b - a, S = this.S, rng = this.rng, licht = S.licht;
    if (s === VORN) {
      const n = Math.max(1, Math.round(L / 4)), w = L / n; for (let i = 0; i < n; i++) this.M('bruestung').add(a + (i + 0.5) * w, 0, c + 0.12, Math.PI, w / 4, 0.62, 1);
      const m = Math.floor(L / 7); for (let i = 0; i < m; i++) { const x = a + (i + 0.5) * L / m + rng.range(-0.8, 0.8); this.D('laterne', false).add(x, 0.72, c + 0.32, 0.4, 1.3); this.light(x, 1.1, c - 0.25, S.fackel, 9, 2.6 * licht); } return;
    }
    const n = Math.max(1, Math.round(L / 4)), w = L / n, sx = w / 4, ry = s === HINTEN ? 0 : s === RECHTS ? -Math.PI / 2 : Math.PI / 2, ort = (t, tief = 0) => (s === HINTEN ? [t, c + tief] : s === RECHTS ? [c - tief, t] : [c + tief, t]);
    const fackeln = Math.max(L > 3 ? 1 : 0, Math.round(L / (s === HINTEN ? 6.5 : 8))), F = Array.from({ length: fackeln }, (_, i) => a + (i + 0.5) * L / fackeln + (fackeln > 1 ? rng.range(-0.6, 0.6) : 0));
    const G = Object.entries(S.waende); let last = '';
    for (let i = 0; i < n; i++) {
      const m = a + (i + 0.5) * w, nah = F.some((f) => Math.abs(f - m) < 1.0), thron = this.A.raum === 'thronsaal' && s === HINTEN && Math.abs(m) < 5;
      let art = 'wand_a'; if (w < 2.6 || thron) art = 'wand_b'; else if (nah) art = rng.chance(0.6) ? 'wand_a' : 'wand_b'; else for (let v = 0; v < 6; v++) { art = rng.weighted(G, (g) => g[1])[0]; if (art !== last || art === 'wand_a') break; } last = art;
      const [x, z] = ort(m); this.M(art).add(x, 0, z, ry, sx, 1, 1); this.wandstuecke.push({ s, m, w, art, x, z, nah });
      if (art === 'wand_fenster') this.fenster(x, z, s);
      else if (S.haengt && !nah && !thron && w > 2.6 && /wand_[ab]$/.test(art) && rng.chance(S.haengt[1])) { const [hx, hz] = ort(m, 0.10), t = S.haengt[0]; if (t === 'fahne') this.D('fahne', false).add(hx, 2.9, hz, ry, 1.1); else if (art === 'wand_a' || t === 'wappen') this.T(t, false).add(hx, t === 'haken' ? 2.25 : 1.75, hz, ry, t === 'haken' ? 1.25 : 1.35); }
    }
    for (const f of F) {
      const [x, z] = ort(f, 0.04), [lx, lz] = ort(f, 0.58); this.D('wandfackel', false).add(x, 1.75, z, ry, 1.25); this.flamme(lx, 2.32, lz, 0.30); const [px, pz] = ort(f, 0.93); this.light(px, 2.45, pz, S.fackel, s === HINTEN ? 12 : 11, 4.2 * licht);
    }
  }
  /** Eckpfeiler verdecken die Stöße zwischen den Mauern. Vorn stehen sie tiefer, damit sie den Blick nicht verstellen. */
  ecken() {
    const P = new Map(); for (const k of this.kanten) for (const t of [k.a, k.b]) { const x = k.s === HINTEN || k.s === VORN ? t : k.c, z = k.s === HINTEN || k.s === VORN ? k.c : t, id = Math.round(x * 5) + ':' + Math.round(z * 5), e = P.get(id) || { x, z, hoch: true }; if (k.s === VORN) e.hoch = false; P.set(id, e); }
    for (const e of P.values()) this.M('pfeiler').add(e.x, e.hoch ? 0 : -1.9, e.z);
  }
  fenster(x, z, s) {
    const d = 2.2, fx = s === RECHTS ? x - d : s === LINKS ? x + d : x, fz = s === HINTEN ? z + d : z, M = this.S.mond[0]; this.shafts.push({ x: fx, z: fz, rot: s === HINTEN ? Math.PI / 2 : 0, wx: x, wz: z, c: [0.36 * M[0], 0.64 * M[1], 1.25 * M[2]] });
    this.light(s === HINTEN ? x : fx + (s === RECHTS ? 0.8 : -0.8), 2.0, s === HINTEN ? z + 1.4 : z, [0.52 * M[0], 0.74 * M[1], M[2]], 6, 1.5, 0);
  }
  /** Dünne Innenmauern und freistehende Blöcke: niedrig, damit man die Figuren dahinter sieht. */
  innenmauern() {
    const A = this.A, S = this.S, HX = this.HX, HZ = this.HZ, enden = new Map(), T = this.T, kerze = S.kerzen || [0.5, 1.3, 5];
    for (const w of A.waende) {
      const x = w.x * PX, z = w.y * PX, bw = w.w * PX, bh = w.h * PX; if (w.art === 'grube' || w.rand) continue;
      if (w.art === 'masse') { const nx = Math.max(1, Math.round(bw / 2.6)), nz = Math.max(1, Math.round(bh / 2.6)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const fx = x - bw / 2 + (i + 0.5) * bw / nx, fz = z - bh / 2 + (j + 0.5) * bh / nz; T('fels').add(fx, 0, fz, 0, bw / nx / 2, 1.1, bh / nz / 2); } for (let i = 0; i < 5; i++) { const px = x + this.rng.range(-0.35, 0.35) * bw, pz = z + this.rng.range(-0.3, 0.3) * bh; this.D('pilze', false).add(px, 1.10, pz, this.rng.angle(), this.rng.range(1.5, 2.6)); } this.glow(x, 2.2, z, [0.2, 0.9, 0.9], 7, 2.6, 0); continue; }
      const quer = bw >= bh, L = quer ? bw : bh, mitte = quer ? x : z, n = Math.max(1, Math.round(L / 2)), l = L / n, teil = S.mauer, dick = (quer ? bh : bw) / 1.1;
      for (let i = 0; i < n; i++) { const t = mitte - L / 2 + (i + 0.5) * l; T(teil).add(quer ? t : x, 0, quer ? z : t, quer ? (i % 2 && teil !== 'regal_lang' ? Math.PI : 0) : Math.PI / 2, l / 2, 1, dick); }
      if (teil === 'regal_lang') { if (L > 5) { const t = mitte + this.rng.range(-0.25, 0.25) * L; this.flamme(quer ? t : x, 1.72, quer ? z : t, 0.09); this.glow(quer ? t : x, 2.1, quer ? z : t, S.fackel, 6.5, 1.8); } continue; }
      for (const s of [-1, 1]) { const t = mitte + s * (L / 2 - 0.55), px = quer ? t : x, pz = quer ? z : t; if (Math.abs(px) > HX - 1 || Math.abs(pz) > HZ - 1) continue; enden.set(Math.round(px * 3) + ':' + Math.round(pz * 3), [px, pz]); }
    }
    for (const [x, z] of enden.values()) { T('mauer_ende').add(x, 0, z, 0, 0.92, 1, 0.92); if (this.rng.chance(kerze[0])) { this.D('kerzen', false).add(x, 1.30, z, this.rng.angle(), 1.4); this.flamme(x, 1.74, z, 0.09); this.glow(x, 2.0, z, S.fackel, kerze[2], kerze[1]); } }
  }
  gruben() { // Steinkranz um jede Grube
    for (const w of this.A.waende) if (w.art === 'grube') { const x = w.x * PX, z = w.y * PX, bw = w.w * PX, bh = w.h * PX, R = this.T('randstein', false), g = this.S.grube?.glut || [2, 1, 0.3];
      for (const [quer, L, cx, cz] of [[1, bw, x, z - bh / 2], [1, bw, x, z + bh / 2], [0, bh, x - bw / 2, z], [0, bh, x + bw / 2, z]]) { const n = Math.max(1, Math.round((L + 0.4) / 2)), l = (L + 0.4) / n; for (let i = 0; i < n; i++) { const t = -L / 2 - 0.2 + (i + 0.5) * l; R.add(cx + (quer ? t : 0), 0, cz + (quer ? 0 : t), quer ? 0 : Math.PI / 2, l / 2, 1, 1); } }
      const c = g.map((v) => Math.min(1, v / 2.6)); for (const s of [-0.25, 0.25]) this.glow(x, 0.5, z + s * bh, c, 6.5, 2.2, 0.6); }
  }

  // ---------------------------------------------------------------- Inhalt
  saeulenUndDinge() {
    const A = this.A, sh = this.q.shadows > 0, D = this.D, boss = A.boss, warm = this.S.fackel;
    for (const o of A.obstacles) {
      const x = o.x * PX, z = o.y * PX, r = o.r * PX; if (o.kind !== 'pillar') { this.props.set(o.id, { kind: o.kind, x, z, rot: o.rot || 0, r, alive: o.alive, o, wob: 0 }); continue; }
      const art = o.art, teil = art === 'pilz' ? 'riesenpilz' : art === 'faesser' ? 'saeule_b' : 'saeule_a', P = this.pool(art === 'pilz' ? 'turm' : 'mauer', teil, { shadow: sh }), h = art === 'pilz' ? 1.35 : art === 'faesser' ? 0.80 : boss ? 0.78 : 0.62, s = art === 'pilz' ? 1.3 : r / 0.98, drehung = o.id * 1.3;
      this.saeulen.push({ x, z, r, h: art === 'pilz' ? 2.4 : art === 'faesser' ? 2.4 : boss ? 2.35 : 1.8, k: 0, P, i: P.n }); P.add(x, 0, z, drehung, s, h, s);
      if (art === 'pilz') this.glow(x, 2.6, z, [0.75, 0.35, 1.0], 6.5, 2.2, 0.4);
      else if (art === 'faesser') { this.glow(x, 2.1, z, [1, 0.62, 0.25], 4.5, 1.3); this.flamme(x, 1.95, z, 0.10); }
      else if (art === 'kerze' || boss || o.id % 2) { const kx = x + r * 0.95, kz = z + r * 0.75; D('kerzen', false).add(kx, 0, kz, o.id, 1.5); this.flamme(kx, 0.48, kz, 0.09); this.glow(kx, 0.9, kz, warm, 3.6, 1.1); if (art === 'kerze') { D('kerzen', false).add(x, h * 2.8, z, o.id, 2.6); this.flamme(x, h * 2.8 + 0.85, z, 0.14); this.glow(x, 3.0, z, warm, 7, 2.2); } }
    }
    for (const t of A.truhen) { this.truhen.push({ x: t.x * PX, z: t.y * PX, rot: t.rot, c: t, k: t.opened ? 1 : 0 }); this.glow(t.x * PX, 0.9, t.y * PX + 0.3, [1, 0.78, 0.25], 3.2, 1.3); }
  }
  gefahren() {
    for (const h of this.A.hazards) {
      const g = { h, aus: 0, dreh: Math.random() * 6 }; this.gefahr.push(g);
      if (h.moving) { const ax = h.ax * PX, az = h.ay * PX, bx = h.bx * PX, bz = h.by * PX, L = Math.hypot(bx - ax, bz - az) + 0.8, n = Math.max(1, Math.round(L / 2)), ry = Math.abs(bx - ax) > Math.abs(bz - az) ? 0 : Math.PI / 2; for (let i = 0; i < n; i++) { const t = ((i + 0.5) / n - 0.5) * L; this.T('schiene', false).add((ax + bx) / 2 + (ry ? 0 : t), 0, (az + bz) / 2 + (ry ? t : 0), ry, L / n / 2, 1, 1); } }
      else if (h.kind === 'poison') this.glow(h.x * PX, 0.5, h.y * PX, [0.5, 1, 0.2], h.r * PX * 2.2, 1.3, 0.5);
    }
  }
  /** Teppiche liegen in den Königsgemächern quer durch den Raum: [x, z, halbe Breite, halbe Tiefe] */
  teppiche() {
    const A = this.A, HX = this.HX, HZ = this.HZ; if (!this.S.boden.teppich) return [];
    if (A.raum === 'thronsaal') return [[0, -0.8, 2.6, HZ - 2.2]]; if (A.raum === 'schatzkammer') return [[0, 0, 5.2 * A.halfW / 660, 4.8 * A.halfW / 660]];
    return A.halfW >= A.halfH ? [[0, 0, HX - 2.2, A.raum === 'bibliothek' ? 1.5 : 2.5]].concat(A.raum === 'bibliothek' ? [[0, 0, 1.6, HZ - 2.2]] : []) : [[0, 0, A.raum === 'bibliothek' ? 1.5 : 2.5, HZ - 2.2]].concat(A.raum === 'bibliothek' ? [[0, 0, HX - 2.2, 1.6]] : []);
  }
  /** Requisiten: größere Stücke an der Rückwand, Kleinkram am Rand (kein Hindernis: Figuren halten 0,8 m Abstand) und flach auf dem Boden. */
  requisiten() {
    const A = this.A, S = this.S, q = this.q, rng = this.rng, D = this.D, T = this.T, warm = S.fackel, belegt = [];
    const nah = (x, z, d = 0.8) => A.obstacles.some((o) => Math.hypot(o.x * PX - x, o.y * PX - z) < o.r * PX + d) || A.truhen.some((o) => Math.hypot(o.x * PX - x, o.y * PX - z) < 1.1 + d) || (A.aufzug && Math.hypot(A.aufzug.x * PX - x, A.aufzug.y * PX - z) < 2.3 + d) || belegt.some((b) => Math.abs(b[0] - x) < b[2] && Math.abs(b[1] - z) < b[3]);
    const stein = this.wandstuecke.filter((w) => w.s === HINTEN && /wand_[ab]$/.test(w.art) && w.w > 2.6 && !(A.raum === 'thronsaal' && Math.abs(w.m) < 6)); rng.shuffle(stein);
    for (const [teil, zahl] of S.gross || []) for (let i = 0; i < zahl && stein.length; i++) {
      const w = stein.pop(), t = teil === 'kessel' ? 0.72 : teil === 'tisch' ? 0.52 : teil === 'goldhaufen' ? 0.62 : 0; if (nah(w.x, w.z + 0.6, 0.3)) continue; T(teil).add(w.x + (w.nah ? 0.9 : 0), 0, w.z + 0.02 + t, teil === 'goldhaufen' ? rng.angle() : rng.range(-0.05, 0.05), teil === 'goldhaufen' ? rng.range(1, 1.4) : teil === 'ofen' ? 1.05 : 1); belegt.push([w.x, w.z, 1.5, 1.5]);
      if (teil === 'ofen') { this.glow(w.x, 0.9, w.z + 1.5, [1, 0.42, 0.10], 6.5, 3.2); this.flamme(w.x + (w.nah ? 0.9 : 0), 0.45, w.z + 0.98, 0.22); } if (teil === 'kessel') { this.glow(w.x, 1.4, w.z + 1.0, [0.55, 1, 0.25], 5, 2.0, 0.5); this.dampf.push([w.x, 1.0, w.z + 0.74]); } if (teil === 'goldhaufen') this.glow(w.x, 0.9, w.z + 0.9, [1, 0.78, 0.25], 4, 1.6, 0.3);
    }
    const rand = this.kanten.filter((k) => k.s !== VORN), lang = rand.reduce((a, k) => a + k.b - k.a, 0), G = Object.entries(S.deko), zahl = Math.round(lang * 0.62 * q.deko);
    for (let i = 0; i < zahl; i++) {
      const k = rng.weighted(rand, (r) => r.b - r.a), t = rng.range(k.a + 0.7, k.b - 0.7), off = rng.range(0.32, 0.62), x = k.s === HINTEN ? t : k.s === RECHTS ? k.c - off : k.c + off, z = k.s === HINTEN ? k.c + off : t; if (k.b - k.a < 2 || nah(x, z, 0.15)) continue; belegt.push([x, z, 0.75, 0.75]);
      const w = this.wandstuecke.find((v) => v.s === k.s && Math.abs(v.m - t) < v.w / 2 && Math.abs((k.s === HINTEN ? v.z : v.x) - k.c) < 0.1); if (w && /regal|fass|tor/.test(w.art) && rng.chance(0.75)) continue; const teil = rng.weighted(G, (g) => g[1])[0], ry = rng.angle();
      if (teil === 'pilze') { D('pilze', false).add(x, 0, z, ry, rng.range(0.9, 1.7) * (A.raum === 'pilzgrotte' ? 1.4 : 1)); if (i % 3 === 0) this.glow(x, 0.5, z, [0.2, 0.75, 0.9], 3, 1.0, 0); }
      else if (teil === 'kerzen') { D('kerzen', false).add(x, 0, z, ry, 1.3); this.flamme(x, 0.42, z, 0.08); this.glow(x, 0.8, z, warm, 3.4, 0.9); }
      else if (teil === 'leuchter') { T('leuchter').add(x, 0, z, ry, 1.05); this.flamme(x, 2.0, z, 0.11); this.glow(x, 2.1, z, warm, 5, 1.6); }
      else if (teil === 'buecher' || teil === 'goldhaufen') T(teil, false).add(x, 0, z, ry, teil === 'buecher' ? rng.range(0.9, 1.25) : rng.range(0.6, 0.95));
      else D(teil, teil === 'sack').add(x, 0, z, ry, teil === 'eimer' ? 1 : rng.range(0.72, 1));
    }
    const lose = S.boden.fliese ? ['t_brett', 'knochen', 'g_brocken'] : S.boden.teppich ? ['g_knolle'] : ['knochen', 't_brett', 'g_brocken'];
    for (let i = 0; i < Math.round((S.boden.teppich ? (A.raum === 'schatzkammer' ? 26 : 5) : 11) * q.deko); i++) { const x = rng.range(-this.HX + 1.5, this.HX - 1.5), z = rng.range(-this.HZ + 1.5, this.HZ - 1.5); if (nah(x, z) || A.waende.some((w) => Math.abs(w.x * PX - x) < w.w * PX / 2 + 0.6 && Math.abs(w.y * PX - z) < w.h * PX / 2 + 0.6)) continue; const t = rng.pick(lose); if (t === 'g_knolle') T('goldhaufen', false).add(x, -0.10, z, rng.angle(), rng.range(0.28, 0.42)); else D(t, false).add(x, 0.02, z, rng.angle(), rng.range(0.8, 1.3)); }
  }
  thron() { const HZ = this.HZ, D = this.D, warm = this.S.fackel; D('thron').add(0, 0, -HZ + 1.35, 0, 1.12); for (const x of [-5.2, -2.9, 2.9, 5.2]) D('fahne', false).add(x, 3.0, -HZ + 0.12, 0, 1.15); for (const s of [-1, 1]) { D('kerzen', false).add(s * 2.3, 0, -HZ + 2.3, s, 2.1); this.flamme(s * 2.3, 0.68, -HZ + 2.3, 0.13); this.glow(s * 2.3, 1.2, -HZ + 2.5, warm, 6, 2.0); this.T('goldhaufen').add(s * 3.9, 0, -HZ + 1.2, s, 1.3); } }

  // ---------------------------------------------------------------- Im Spiel
  breakProp(id) { const p = this.props.get(id); if (!p || !p.alive) return null; p.alive = false; return p; }
  /** Säulen, Fässer und Kisten, hinter denen gerade jemand steht, werden durchsichtig. leute = [x, z, x, z, …], tan = Neigung der Kamera. */
  freieSicht(leute, tan, dt) {
    const f = Math.min(1, dt * 9), pr = (o, h, max) => { let v = 0; for (let i = 0; i < leute.length; i += 2) { const dz = o.z - leute[i + 1], dx = Math.abs(o.x - leute[i]); if (dz > 0 && dz < o.r + h / tan && dx < o.r + 0.55) { v = max; break; } } o.k = (o.k || 0) + (v - (o.k || 0)) * f; return o.k; };
    for (const s of this.saeulen) { const alt = s.k, k = pr(s, s.h, 0.66); if (Math.abs(k - alt) > 0.002) s.P.blass(s.i, k < 0.02 ? 0 : k); } for (const p of this.props.values()) if (p.alive) pr(p, 1.05, 0.55);
  }
  /** Nur zeichnen, was im Bild steht. Neu gerechnet wird erst, wenn sich die Kamera gut einen halben Meter bewegt hat (dafür ist der Kasten etwas größer). */
  zeigNur(kasten) {
    const a = this.kasten, neu = !a || Math.abs(a[0] - kasten[0]) > 0.6 || Math.abs(a[1] - kasten[1]) > 0.6 || Math.abs(a[2] - kasten[2]) > 0.6 || Math.abs(a[3] - kasten[3]) > 0.6; if (neu) this.kasten = [...kasten];
    for (const p of this.feste || []) if (neu || p.neu) p.schneide(this.kasten);
  }
  imBild(x, z) { const k = this.kasten; return !k || (x > k[0] && x < k[1] && z > k[2] && z < k[3]); }
  nudge(x, z, r) { for (const p of this.props.values()) if (p.alive && Math.hypot(p.x - x, p.z - z) < r + p.r) p.wob = 1; }
  update(dt, G, S, fx, cx, cz, ruhe = false) {
    this.t += dt; const t = this.t; if (!this.A) return;
    for (const l of this.lights) if (l.flick) l.e.light.intensity = l.k * (0.88 + 0.09 * Math.sin(t * 11 + l.ph) + 0.07 * Math.sin(t * 23.7 + l.ph * 3) + 0.05 * Math.sin(t * 4.1 + l.ph));
    this.boden.flackern(t);
    const F = this.pool('dinge', 'fass'), K = this.pool('dinge', 'kiste'), U = this.pool('dinge', 'truhe_u'), L = this.pool('dinge', 'truhe_d'); F.begin(); K.begin(); U.begin(); L.begin();
    for (const p of this.props.values()) { if (!p.alive || (p.o && !p.o.alive && !fx) || !this.imBild(p.x, p.z)) continue; p.wob = Math.max(0, p.wob - dt * 2.5); const a = Math.sin(p.wob * 22) * p.wob * 0.09; (p.kind === 'fass' ? F : K).add(p.x, 0, p.z, p.rot, 1.04, 1.04 * (1 + a * 0.4), 1.04, a, a * 0.7, p.k > 0.02 ? p.k : 0); G.add(p.x, 0.025, p.z, 0.72, 0, 0, 0, 0.75, 8, 0, 0, 0, 0, t, 1, 0); }
    for (const c of this.truhen) { const open = c.c.opened; c.k += ((open ? 1 : 0) - c.k) * Math.min(1, dt * 9); if (!this.imBild(c.x, c.z)) continue; const yaw = c.rot; U.add(c.x, 0, c.z, yaw, 1); const s = Math.sin(yaw), co = Math.cos(yaw), hx = c.x - s * 0.35, hz = c.z - co * 0.35; L.add(hx, 0.555, hz, yaw, 1, 1, 1, -1.95 * c.k); G.add(c.x, 0.025, c.z, 0.85, 0, 0, 0, 0.8, 8, 0, 0, 0, 0, t, 1, 0); if (!open) { const p = 0.5 + 0.5 * Math.sin(t * 3); G.add(c.x, 0.03, c.z, 1.15, 1.6, 1.0, 0.25, 0.35 + 0.25 * p, 16, 0, 0, 0, 1, t, 1, 1); if (fx && Math.random() < dt * 5) fx.twinkle(c.x + (Math.random() - 0.5) * 0.9, 0.7 + Math.random() * 0.5, c.z + (Math.random() - 0.5) * 0.6); } }
    F.end(); K.end(); U.end(); L.end();
    for (const f of this.flames) { const d = Math.abs(f.x - cx) + Math.abs(f.z - cz); if (d > 30) continue; const fk = this.S.fackel, gr = fk[1] / 0.55, bl = fk[2] / 0.2; for (let i = 0; i < 2; i++) { const p = f.x * 3 + i * 1.7, w = 1 + 0.18 * Math.sin(t * 13 + p) + 0.1 * Math.sin(t * 29 + p * 2); S.add(f.x + Math.sin(t * 7 + p) * f.s * 0.08, f.y + f.s * (0.35 + i * 0.12), f.z + 0.03 * i, f.s * w * (1 - i * 0.35), (i ? 5.5 : 3.6) * Math.min(1, fk[0]), (i ? 3.6 : 1.35) * gr, (i ? 1.3 : 0.25) * bl, 0.9, i ? 32 : 6, Math.sin(t * 5 + p) * 0.12, 0.78, 0.85, 0, 0, 0, 0); } S.add(f.x, f.y + f.s * 0.3, f.z, f.s * 3.6, fk[0], 0.42 * gr, 0.10 * bl, 0.30 + 0.05 * Math.sin(t * 9 + f.x), 0, 0, 1, 1, 0, 0, 0, 0); if (fx && f.s > 0.2 && Math.random() < dt * 1.6) fx.ember(f.x, f.y + 0.2, f.z); }
    for (const s of this.shafts) { const c = s.c; G.add(s.x, 0.03, s.z, 1.5, c[0], c[1], c[2], 0.34, 17, s.rot, 0, 0, s.x, t, 0.75, 1); const ox = (s.x - s.wx) / 5, oz = (s.z - s.wz) / 5; for (let i = 0; i < 5; i++) S.add(s.wx + ox * (i + 0.7), 2.2 - i * 0.44, s.wz + oz * (i + 0.7), 0.95 + i * 0.12, c[0] * 0.62, c[1] * 0.62, c[2] * 0.64, 0.085, 0, 0, 1, 1, 0, 0, 0, 0); }
    if (fx) for (const d of this.dampf) if (Math.random() < dt * 2.2) fx.part(d[0] + (Math.random() - 0.5) * 0.5, d[1], d[2] + (Math.random() - 0.5) * 0.3, 0, 0.7, 0, 1.6, 0.18, 0.55, [0.30, 0.42, 0.22], C.smokeA, { add: 0, drag: 0.4, a: 0.35, fin: 0.3, spin: 0.6 });
    this.zeigGefahren(dt, G, S, fx, ruhe);
  }
  /** Gefahr ist rot umrandet, immer. Ruhende Roste und Pilze zeigen ihren Bereich nur schwach, die Warnung füllt sich, dann brennt oder pustet es. */
  zeigGefahren(dt, G, S, fx, ruhe) {
    const t = this.t, BL = this.gefahr.some((g) => g.h.moving) ? this.pool('turm', 'klinge', { shadow: false }, '#') : null, rost = this.gefahr.some((g) => g.h.kind === 'rost'), RK = rost ? this.pool('turm', 'rost', { shadow: false }, '#kalt') : null, RH = rost ? this.pool('turm', 'rost', { shadow: false }, '#heiss') : null; BL?.begin(); RK?.begin(); RH?.begin();
    for (const g of this.gefahr) {
      const h = g.h, x = h.x * PX, z = h.y * PX, r = h.r * PX; g.aus += ((ruhe ? 1 : 0) - g.aus) * Math.min(1, dt * 3); const an = 1 - g.aus;
      if (h.moving) { g.dreh += dt * 15 * an; BL.add(x, -0.55 * g.aus, z, g.dreh, 1.06); if (an > 0.05) { G.add(x, 0.03, z, 1.05, 0, 0, 0, 0.8 * an, 8, 0, 0, 0, 0, t, 1, 0); G.add(x, 0.05, z, 1.12, ROT[0], ROT[1], ROT[2], 0.95 * an, 18, 0, 0, 0, 0, t, 1, 0.3); if (fx && Math.random() < dt * 9 * an) fx.sparks(x, 0.25, z, 2, [4.5, 2.6, 0.8], 3); } continue; }
      if (h.kind === 'poison' || h.kind === 'oil') { const c = h.kind === 'oil' ? [0.85, 0.50, 0.08] : [0.28, 0.80, 0.12]; G.add(x, 0.028, z, r * 1.08, c[0], c[1], c[2], 0.92 * (0.4 + 0.6 * an), 5, 0, 0, 0, (x * 7.3) % 5, t, 1, 0.08); if (an > 0.05) G.add(x, 0.05, z, r * 1.06, ROT[0], ROT[1], ROT[2], 0.75 * an, 18, 0, 0, 0, 0, t, 1, 0.2); continue; }
      if (h.kind === 'rost') (!ruhe && (h.aktiv || (h.warn > 0 && Math.sin(t * (10 + 26 * h.warn)) > 0)) ? RH : RK).add(x, 0, z, 0, r * 0.98, 1, r * 0.98); // in der Warnung flackert er auf
      if (an < 0.1) continue;
      if (!h.warn && !h.aktiv) { G.add(x, 0.05, z, r * 1.04, ROT[0], ROT[1], ROT[2], 0.26, 18, 0, 0, 0, 0, t, 1, 0.2); continue; }
      if (h.warn) { G.add(x, 0.055, z, r * 1.06, ROT[0], ROT[1], ROT[2], 1, 0, 0, h.warn, 0, 0, t, 1, 0.25); if (fx && Math.random() < dt * 12) h.kind === 'rost' ? fx.ember(x + (Math.random() - 0.5) * r * 1.6, 0.2, z + (Math.random() - 0.5) * r * 1.6) : fx.part(x + (Math.random() - 0.5), 2.1, z + (Math.random() - 0.5) * 0.6, 0, 0.8, 0, 0.6, 0.06, 0.03, [1.2, 2.6, 0.5], C.glow, {}); continue; }
      G.add(x, 0.055, z, r * 1.08, ROT[0], ROT[1], ROT[2], 0.95, 18, 0, 0, 0, 0, t, 1, 0.3);
      if (h.kind === 'rost') { for (let i = 0; i < 5; i++) { const a = i * 1.2566 + 0.4, q = i ? r * 0.55 : 0; G.add(x + Math.cos(a) * q, 0.06 + i * 0.001, z + Math.sin(a) * q, r * 0.62, 3, 1.2, 0.2, 0.9 * Math.min(1, h.glut * 4), 4, 0, 0, 0, i * 3.1, t, 1, 0.7); } if (fx) for (let i = 0; i < 2; i++) if (Math.random() < dt * 40) fx.part(x + (Math.random() - 0.5) * r * 1.6, 0.2, z + (Math.random() - 0.5) * r * 1.5, 0, 2.2 + Math.random() * 2, 0, 0.45, 0.42, 0.08, [4.4, 1.5, 0.25], C.flame, { drag: 1 }); if (fx && !g.an) fx.light(x, 1, z, [1, 0.45, 0.1], r * 4, 5, 0.9); }
      else { G.add(x, 0.04, z, r * 1.05, 0.45, 0.85, 0.22, 0.62 * Math.min(1, h.glut * 5, (1 - h.glut) * 8 + 0.2), 5, 0, 0, 0, 2.2, t, 1, 0.1); if (fx && Math.random() < dt * 16) { const a = Math.random() * 6.3; fx.part(x, 1.7, z, Math.cos(a) * r * 1.1, 0.3, Math.sin(a) * r * 1.1, 1.1, 0.35, 1.0, [0.38, 0.60, 0.20], C.smokeB, { add: 0, drag: 1.4, a: 0.42, fin: 0.15, spin: 1 }); } if (fx && !g.an) fx.light(x, 1.4, z, [0.6, 1, 0.3], r * 3, 3, 0.8); }
      g.an = true; if (h.glut < 0.05) g.an = false;
    }
    BL?.end(); RK?.end(); RH?.end();
  }
}
