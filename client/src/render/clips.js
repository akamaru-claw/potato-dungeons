// Animationen: glTF-Clips einmal abtasten, danach billig mischen.
//
// Jeder Clip wird zu einer Tabelle [Bild][Knochen] mit Ort (3), Drehung (4), Größe (3).
// Helden und Boss mischen daraus bis zu drei Ebenen (Laufen + Angriff nur oben + Treffer),
// Massengegner bekommen fertige Knochenmatrizen in eine Textur.
import { pc } from './engine.js';

const FPS = 30, STR = 10;

export class ClipSet {
  constructor(resource) {
    const root = resource.instantiateRenderEntity(); this.root = root;
    const render = root.findComponents('render').find((r) => r.meshInstances[0]?.skinInstance); const mi = render.meshInstances[0];
    this.skin = mi.skinInstance.skin; this.names = this.skin.boneNames.slice(); this.n = this.names.length;
    const nodes = this.names.map((n) => root.findByName(n)); this.idx = Object.fromEntries(this.names.map((n, i) => [n, i]));
    this.rest = new Float32Array(this.n * STR); nodes.forEach((g, i) => write(this.rest, i * STR, g));
    this.parent = nodes.map((g) => this.names.indexOf(g.parent.name));
    this.clips = {};
    for (const a of resource.animations) {
      const track = a.resource; const ev = new pc.AnimEvaluator(new pc.DefaultAnimBinder(root)); const clip = new pc.AnimClip(track, 0, 1, false, false); ev.addClip(clip);
      const frames = Math.max(2, Math.round(track.duration * FPS) + 1), data = new Float32Array(frames * this.n * STR);
      for (let f = 0; f < frames; f++) {
        nodes.forEach((g, i) => read(this.rest, i * STR, g));
        clip.time = Math.min(track.duration, f / FPS); ev.update(0); nodes.forEach((g, i) => write(data, (f * this.n + i) * STR, g));
      }
      this.clips[track.name] = { name: track.name, frames, dur: (frames - 1) / FPS, data };
    }
    nodes.forEach((g, i) => read(this.rest, i * STR, g)); this.nodes = nodes;
  }
  /** Knochenmatrizen aller Clips in eine Textur; liefert Startzeile je Clip. */
  bake(device) {
    const list = Object.values(this.clips), rows = list.reduce((s, c) => s + c.frames, 0), w = this.n * 3, buf = new Float32Array(w * rows * 4);
    const inv = this.skin.inverseBindPose, m = new pc.Mat4(), ri = new pc.Mat4(); let row = 0; const at = {};
    // Wurzel des Skeletts: Drehung/Größe der glTF-Hülle bleibt drin, nur die Hülle selbst steht im Ursprung
    this.root.setLocalPosition(0, 0, 0); ri.copy(this.root.getWorldTransform()).invert();
    for (const c of list) {
      at[c.name] = { row, n: c.frames - 1, dur: c.dur };
      for (let f = 0; f < c.frames; f++, row++) {
        this.nodes.forEach((g, i) => read(c.data, (f * this.n + i) * STR, g));
        this.nodes.forEach((g, i) => {
          m.mul2(ri, g.getWorldTransform()); m.mul2(m, inv[i]); const d = m.data, o = (row * w + i * 3) * 4;
          buf[o] = d[0]; buf[o + 1] = d[4]; buf[o + 2] = d[8]; buf[o + 3] = d[12]; buf[o + 4] = d[1]; buf[o + 5] = d[5]; buf[o + 6] = d[9]; buf[o + 7] = d[13]; buf[o + 8] = d[2]; buf[o + 9] = d[6]; buf[o + 10] = d[10]; buf[o + 11] = d[14];
        });
      }
    }
    const tex = new pc.Texture(device, { name: 'knochen', width: w, height: rows, format: pc.PIXELFORMAT_RGBA32F, mipmaps: false, minFilter: pc.FILTER_NEAREST, magFilter: pc.FILTER_NEAREST, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE });
    tex.lock().set(buf); tex.unlock(); this.nodes.forEach((g, i) => read(this.rest, i * STR, g));
    return { tex, at };
  }
}
function write(a, o, g) { const p = g.getLocalPosition(), q = g.getLocalRotation(), s = g.getLocalScale(); a[o] = p.x; a[o + 1] = p.y; a[o + 2] = p.z; a[o + 3] = q.x; a[o + 4] = q.y; a[o + 5] = q.z; a[o + 6] = q.w; a[o + 7] = s.x; a[o + 8] = s.y; a[o + 9] = s.z; }
function read(a, o, g) { g.setLocalPosition(a[o], a[o + 1], a[o + 2]); g.setLocalRotation(a[o + 3], a[o + 4], a[o + 5], a[o + 6]); g.setLocalScale(a[o + 7], a[o + 8], a[o + 9]); }

/** Spielt Clips auf einer Figur ab: Grundebene mit Überblendung, dazu kurze Aktionen mit Knochenmaske. */
export class Player {
  constructor(set, entity) {
    this.set = set; this.nodes = set.names.map((n) => entity.findByName(n)); this.pose = new Float32Array(set.n * STR); this.pose.set(set.rest); this.tmp = new Float32Array(set.n * STR);
    this.base = null; this.prev = null; this.fade = 1; this.fadeT = 0.15; this.acts = []; this.speed = 1; this.extra = null;
  }
  mask(names) { const m = new Float32Array(this.set.n); this.set.names.forEach((n, i) => { m[i] = names(n) ? 1 : 0; }); return m; }
  loop(name, { fade = 0.14, speed = 1, start = null } = {}) {
    if (this.base && this.base.c.name === name) { this.base.speed = speed; return; }
    const c = this.set.clips[name]; if (!c) return;
    this.prev = this.base; this.base = { c, t: start ?? 0, speed, loop: true }; this.fade = this.prev ? 0 : 1; this.fadeT = fade;
  }
  act(name, { mask = null, speed = 1, fadeIn = 0.05, fadeOut = 0.12, hold = false, weight = 1, from = 0 } = {}) {
    const c = this.set.clips[name]; if (!c) return null;
    const a = { c, t: from, speed, mask, fadeIn, fadeOut, hold, weight, out: 0, age: 0 }; this.acts = this.acts.filter((x) => x.c !== c && !x.hold || x.hold && x.c !== c); this.acts.push(a); if (this.acts.length > 3) this.acts.shift(); return a;
  }
  stop(name) { this.acts = this.acts.filter((a) => a.c.name !== name); }
  playing(name) { return this.acts.some((a) => a.c.name === name); }
  sample(c, t, loop, out) {
    const n = this.set.n, last = c.frames - 1; let f = t * FPS; f = loop ? f % last : Math.min(last, f); const i = Math.min(last - 1, f | 0), k = f - i, a = i * n * STR, b = a + n * STR, d = c.data;
    for (let j = 0; j < n * STR; j += STR) {
      out[j] = d[a + j] + (d[b + j] - d[a + j]) * k; out[j + 1] = d[a + j + 1] + (d[b + j + 1] - d[a + j + 1]) * k; out[j + 2] = d[a + j + 2] + (d[b + j + 2] - d[a + j + 2]) * k;
      nl(out, j + 3, d, a + j + 3, d, b + j + 3, k);
      out[j + 7] = d[a + j + 7] + (d[b + j + 7] - d[a + j + 7]) * k; out[j + 8] = d[a + j + 8] + (d[b + j + 8] - d[a + j + 8]) * k; out[j + 9] = d[a + j + 9] + (d[b + j + 9] - d[a + j + 9]) * k;
    }
  }
  mix(from, w, mask) {
    const p = this.pose, n = this.set.n;
    for (let i = 0; i < n; i++) { const k = mask ? w * mask[i] : w; if (k <= 0) continue; const j = i * STR; for (const o of [0, 1, 2, 7, 8, 9]) p[j + o] += (from[j + o] - p[j + o]) * k; nl(p, j + 3, p, j + 3, from, j + 3, k); }
  }
  update(dt) {
    dt *= this.speed; const b = this.base;
    if (b) {
      b.t += dt * b.speed; this.sample(b.c, b.t, true, this.pose);
      if (this.prev && this.fade < 1) { this.fade = Math.min(1, this.fade + dt / this.fadeT); const p = this.prev; p.t += dt * p.speed; this.sample(p.c, p.t, true, this.tmp); this.mix(this.tmp, 1 - this.fade); }
    }
    for (const a of this.acts) {
      a.t += dt * a.speed; a.age += dt; const end = a.c.dur - a.t; let w = Math.min(1, a.age / a.fadeIn); if (!a.hold) w = Math.min(w, Math.max(0, end / a.speed + a.fadeOut) / a.fadeOut); a.w = w;
      this.sample(a.c, Math.max(0, a.t), false, this.tmp); this.mix(this.tmp, w * a.weight, a.mask);
    }
    this.acts = this.acts.filter((a) => a.hold || a.t < a.c.dur + a.fadeOut);
    const p = this.pose, N = this.nodes; for (let i = 0; i < N.length; i++) read(p, i * STR, N[i]);
    if (this.extra) this.extra(this);
  }
  node(name) { return this.nodes[this.set.idx[name]]; }
}
function nl(o, i, a, ai, b, bi, k) {
  let d = a[ai] * b[bi] + a[ai + 1] * b[bi + 1] + a[ai + 2] * b[bi + 2] + a[ai + 3] * b[bi + 3]; const s = d < 0 ? -1 : 1, x = a[ai] + (b[bi] * s - a[ai]) * k, y = a[ai + 1] + (b[bi + 1] * s - a[ai + 1]) * k, z = a[ai + 2] + (b[bi + 2] * s - a[ai + 2]) * k, w = a[ai + 3] + (b[bi + 3] * s - a[ai + 3]) * k; d = 1 / Math.hypot(x, y, z, w); o[i] = x * d; o[i + 1] = y * d; o[i + 2] = z * d; o[i + 3] = w * d;
}
