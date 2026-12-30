// Lädt die gepackten glb-Dateien und gibt Netze, Materialien und Clip-Sätze heraus.
import { pc } from './engine.js';
import { ClipSet } from './clips.js';
import { upgrade } from './shader.js';

export class Models {
  constructor(app, url) { this.app = app; this.url = url; this.c = new Map(); this.sets = new Map(); this.bytes = 0; }
  load(name) {
    if (this.c.has(name)) return this.c.get(name).p;
    const e = {}; this.c.set(name, e);
    e.p = new Promise((ok, no) => {
      const a = new pc.Asset(name, 'container', { url: this.url(name + '.glb'), filename: name + '.glb' }); this.app.assets.add(a);
      a.once('load', () => { e.res = a.resource; ok(e.res); }); a.once('error', (err) => { this.c.delete(name); no(new Error(`Modell ${name}: ${err}`)); }); this.app.assets.load(a);
    });
    return e.p;
  }
  res(name) { const e = this.c.get(name); return e && e.res; }
  has(name) { return !!this.res(name); }
  clips(name) { let s = this.sets.get(name); if (!s) { s = new ClipSet(this.res(name)); this.sets.set(name, s); } return s; }
  /** Einzelnetze aus Sammeldateien (mauer, dinge, waffen): Name → Mesh, dazu ein gemeinsames Material. */
  parts(name, opt) {
    const e = this.c.get(name); if (e.parts) return e.parts;
    const root = e.res.instantiateRenderEntity(), meshes = {}; let mat = null;
    for (const r of root.findComponents('render')) for (const mi of r.meshInstances) { meshes[r.entity.name] = mi.mesh; mat = mat || mi.material; mi.mesh.incRefCount?.(); }
    e.parts = { meshes, mat: upgrade(mat, opt), src: mat, opt }; e.root = root; return e.parts;
  }
}

const M4 = 16;
/** Viele gleiche Netze in einem Zeichenaufruf (Mauern, Requisiten, Beute, Trümmer). Jede Instanz ist eine 4×4-Matrix. */
export class Pool {
  constructor(app, mesh, material, cap = 32, { shadow = false, receive = true, half = 60 } = {}) {
    this.app = app; this.cap = cap; this.n = 0; this.data = new Float32Array(cap * M4); this.node = new pc.GraphNode('pool'); this.mi = new pc.MeshInstance(mesh, material, this.node);
    this.mi.cull = false; this.mi.castShadow = shadow; this.mi.receiveShadow = receive; this.mi.setCustomAabb(new pc.BoundingBox(new pc.Vec3(0, 1, 0), new pc.Vec3(half, 3, half)));
    this.make(); this.ent = new pc.Entity('pool'); this.ent.addComponent('render', { meshInstances: [this.mi], castShadows: shadow, receiveShadows: receive }); app.root.addChild(this.ent); this.mi.node = this.ent; this.ent.enabled = false;
  }
  make() { this.vb?.destroy(); this.vb = new pc.VertexBuffer(this.app.graphicsDevice, pc.VertexFormat.getDefaultInstancingFormat(this.app.graphicsDevice), this.cap, { usage: pc.BUFFER_DYNAMIC }); this.mi.setInstancing(this.vb); }
  grow() { this.cap *= 2; const d = new Float32Array(this.cap * M4); d.set(this.data); this.data = d; this.make(); }
  begin() { this.n = 0; }
  /** Ort, Drehung um Y, Größe (Zahl oder je Achse), optional Kippen um X/Z */
  add(x, y, z, ry = 0, sx = 1, sy = sx, sz = sx, rx = 0, rz = 0, blass = 0) {
    if (this.n >= this.cap) this.grow(); const d = this.data, o = this.n++ * M4, cy = Math.cos(ry), s = Math.sin(ry);
    if (rx || rz) { const cx = Math.cos(rx), sX = Math.sin(rx), cz = Math.cos(rz), sZ = Math.sin(rz); // Ry * Rx * Rz
      d[o] = (cy * cz + s * sX * sZ) * sx; d[o + 1] = cx * sZ * sx; d[o + 2] = (-s * cz + cy * sX * sZ) * sx; d[o + 4] = (-cy * sZ + s * sX * cz) * sy; d[o + 5] = cx * cz * sy; d[o + 6] = (s * sZ + cy * sX * cz) * sy; d[o + 8] = s * cx * sz; d[o + 9] = -sX * sz; d[o + 10] = cy * cx * sz;
    } else { d[o] = cy * sx; d[o + 1] = 0; d[o + 2] = -s * sx; d[o + 4] = 0; d[o + 5] = sy; d[o + 6] = 0; d[o + 8] = s * sz; d[o + 9] = 0; d[o + 10] = cy * sz; }
    d[o + 3] = blass; d[o + 7] = d[o + 11] = 0; d[o + 12] = x; d[o + 13] = y; d[o + 14] = z; d[o + 15] = 1;
  }
  /** Feste Töpfe: nur die Instanzen hochladen, die im Kasten [x0, x1, z0, z1] stehen. Die Grafikkarte rechnet sonst jedes Mal den ganzen Raum. */
  schneide(k) {
    const d = this.data, v = this.bild?.length === d.length ? this.bild : (this.bild = new Float32Array(d.length)); let m = 0;
    for (let i = 0, o = 0; i < this.n; i++, o += M4) { const x = d[o + 12], z = d[o + 14]; if (x < k[0] || x > k[1] || z < k[2] || z > k[3]) continue; for (let j = 0, q = m * M4; j < M4; j++) v[q + j] = d[o + j]; m++; }
    this.neu = false; this.mi.instancingCount = m; this.ent.enabled = m > 0; if (m) this.vb.setData(v);
  }
  /** Nur die Ausblendung einer schon gesetzten Instanz ändern (feste Säulen). */
  blass(i, k) { this.data[i * M4 + 3] = k; this.neu = true; }
  end() { this.ent.enabled = this.n > 0; this.mi.instancingCount = this.n; if (this.n) this.vb.setData(this.data.buffer.byteLength === this.cap * 64 ? this.data.buffer : this.data); }
  destroy() { this.ent.destroy(); this.vb.destroy(); }
}
