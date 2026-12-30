// Der Kartoffelaufzug. Wo er steht und was er tut, sagt die Simulation (v.lift: weg, ankunft, kommt, da, faehrt); hier entsteht daraus die Bewegung.
// Er kommt von unten durch die Bodenklappe, fährt nach oben weg, wenn alle abgestiegen sind, und senkt sich herab, wenn die Ebene geschafft ist.
import { pc, PX } from './engine.js';
import { C } from './atlas.js';

const HOCH = 9.5, BRETT = 0.16, GOLD = [2.2, 1.35, 0.3], klemm = (v) => Math.max(0, Math.min(1, v)), weich = (v) => { v = klemm(v); return v * v * (3 - 2 * v); };

export class Aufzug {
  constructor(app, arena) {
    this.arena = arena; this.neu(); this.licht = new pc.Entity('aufzuglicht'); this.licht.addComponent('light', { type: 'omni', color: new pc.Color(1, 0.76, 0.34), intensity: 0, range: 7.5, castShadows: false, falloffMode: pc.LIGHTFALLOFF_LINEAR }); this.licht.enabled = false; app.root.addChild(this.licht);
  }
  neu() { this.y = HOCH; this.z = ''; this.zeit = 0; this.warte = 0; this.rad = 0; this.x0 = this.z0 = 0; this.da = false; }
  /** So hoch steht eine Figur, die gerade auf den Brettern ist. */
  hoehe(x, z) { if (!this.da || this.y > 7 || Math.abs(x - this.x0) > 1.72 || Math.abs(z - this.z0) > 1.72) return 0; return this.traegt ? this.y + BRETT : this.y < 0.05 ? BRETT : 0; }
  /** ohneSeil: solange die Kamera den Boss vorstellt, hängen keine Seile vor seinem Gesicht. */
  update(dt, v, t, G, S, fx, landung, ohneSeil = false) {
    const T = (n, s = false) => this.arena.pool('turm', n, { shadow: s }, '#'), P = ['aufzug', 'kurbel', 'gewicht', 'seil', 'klappe'].map((n) => { const p = T(n, n === 'aufzug' && this.arena.q.shadows > 0); p.begin(); return p; }), [AU, KU, GE, SE, KL] = P;
    const A = v.arena?.aufzug, L = v.lift; if (!A) { this.da = false; this.licht.enabled = false; for (const p of P) p.end(); return; }
    const x = (this.x0 = A.x * PX), z = (this.z0 = A.y * PX), art = L?.z || 'weg', alt = this.y; if (art !== this.z) { this.z = art; this.zeit = 0; this.warte = 0; } this.zeit += dt;
    this.traegt = art === 'ankunft' || art === 'faehrt';
    if (art === 'ankunft') this.y = -3.5 * weich((L.t - 0.18) / 0.95);
    else if (art === 'kommt') this.y = HOCH * klemm(L.t / 1.7) ** 1.6;
    else if (art === 'da') this.y = 0;
    else if (art === 'faehrt') this.y = 8.5 * klemm(1 - L.t / 1.35) ** 2.2;
    else if (this.y < HOCH) { // weg: warten, bis niemand mehr draufsteht, dann nach oben
      if (this.y <= 0) { this.y = 0; const steht = (v.players || []).some((p) => !p.out && !p.left && Math.abs(p.x * PX - x) < 2 && Math.abs(p.y * PX - z) < 2); if (steht && this.warte < 3) this.warte += dt; else this.y = 0.001; this.zeit = 0; } else this.y = Math.min(HOCH, 0.001 + 9 * (this.zeit / 1.5) ** 2);
    }
    if (art === 'kommt' || art === 'da') { if (alt > 0.02 && this.y <= 0.02 && alt < HOCH) { fx?.dustRing(x, z, 1.7, 18, 0.5); landung?.(); } } this.da = this.y < HOCH - 0.01; const y = this.y, unten = y < -0.04;
    this.rad += (y - alt) * 2.4; if (!unten) KL.add(x, 0, z);
    if (unten) { G.add(x, 0.03, z, 1.57, 0, 0, 0, 1, 19, 0, klemm(-y / 3), 0, 0, t, 1, 0); }
    if (this.da) {
      AU.add(x, y, z); KU.add(x, y + 1.12, z - 1.24, 0, 1, 1, 1, 0, -this.rad); if (!ohneSeil) { SE.add(x, y + 4.3, z, 0, 1, 14, 1); const g = 5.4 - Math.max(-1.5, Math.min(4.2, y * 0.75)); GE.add(x + 2.25, g, z - 0.9, 0.3, 1.05); SE.add(x + 2.25, g - 0.1, z - 0.9, 0, 0.8, 14, 0.8); }
      for (const s of [-1, 1]) S.add(x + s * 0.92, y + 1.94, z - 1.30, 0.62 + 0.05 * Math.sin(t * 9 + s), 1.6, 0.9, 0.25, 0.5, C.glow, 0, 1, 1, 0, 0, 0, 0);
      if (y > 0.1) G.add(x, 0.03, z, 2.3, 0, 0, 0, 0.85 * klemm(1 - y / HOCH), 8, 0, 0, 0, 0, t, 1, 0);
    }
    const ruf = art === 'da' ? 1 : art === 'kommt' ? 0.5 : 0; this.licht.enabled = ruf > 0 || this.traegt; if (this.licht.enabled) { this.licht.setPosition(x, Math.max(0.5, y + 2.2), z + 0.8); this.licht.light.intensity = 2.6 * (0.9 + 0.1 * Math.sin(t * 8)); }
    if (ruf) { // hier herüber: Lichtsäule, pulsierender Ring, hüpfender Pfeil
      const p = 0.5 + 0.5 * Math.sin(t * 4); G.add(x, 0.06, z, 2.35 + 0.18 * p, GOLD[0], GOLD[1], GOLD[2], ruf * (0.55 + 0.4 * p), 16, 0, 0, 0, 0, t, 1, 0.9); S.add(x, 3.2, z, 1.7, 1.5, 0.95, 0.25, 0.16 * ruf, C.glow, 0, 2.4, 1, 0.0001, 1, 0, 0);
      if (art === 'da') { const h = 2.75 + 0.32 * Math.abs(Math.sin(t * 3.4)); S.add(x, h, z + 0.5, 0.62, 0.05, 0.03, 0.02, 0.8, C.arrow, 0, 1, 0, 0, 0, 0, 0); S.add(x, h, z + 0.52, 0.5, 1.7, 1.08, 0.2, 1, C.arrow, 0, 1, 0, 0, 0, 0, 0); if (L.zaehler != null) G.add(x, 0.07, z, 2.75, 1.8, 1.1, 0.2, 0.95, 15, 0, klemm(L.zaehler / 10), 0, 0, t, 1, 0.6); if (fx && Math.random() < dt * 9) fx.twinkle(x + (Math.random() - 0.5) * 3, 0.4 + Math.random() * 1.4, z + (Math.random() - 0.5) * 3); }
    }
    for (const p of P) p.end();
  }
}
