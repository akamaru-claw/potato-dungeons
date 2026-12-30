// Partikelbilder und Ziffern werden beim Start gemalt (keine Datei nötig). 8×8 Felder zu 128 px.
import { pc } from './engine.js';
export const C = { glow: 0, streak: 1, smokeA: 2, smokeB: 3, star: 4, ring: 5, flame: 6, leaf: 7, shard: 8, bubble: 9, heart: 10, snow: 11, plus: 12, drop: 13, splinter: 14, glint: 15, d0: 16, bang: 26, plusT: 27, minus: 28, bar: 29, arrow: 30, skull: 31, flame2: 32, dust: 33, coin: 34 };
const S = 128;
export function paintAtlas(device, font) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 1024; const g = cv.getContext('2d'); const at = (i, fn) => { g.save(); g.translate((i % 8) * S + S / 2, Math.floor(i / 8) * S + S / 2); g.beginPath(); g.rect(-S / 2, -S / 2, S, S); g.clip(); g.fillStyle = '#fff'; g.strokeStyle = '#fff'; fn(); g.restore(); };
  const rad = (r, stops, x = 0, y = 0) => { const q = g.createRadialGradient(x, y, 0, x, y, r); for (const [t, a] of stops) q.addColorStop(t, `rgba(255,255,255,${a})`); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  at(C.glow, () => rad(60, [[0, 1], [0.18, 0.7], [0.45, 0.22], [1, 0]]));
  at(C.streak, () => { g.scale(1, 0.16); rad(60, [[0, 1], [0.35, 0.85], [1, 0]]); });
  for (const i of [C.smokeA, C.smokeB]) at(i, () => { for (let k = 0; k < 26; k++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 30; rad(14 + rnd() * 16, [[0, 0.30], [0.6, 0.16], [1, 0]], Math.cos(a) * r, Math.sin(a) * r); } });
  at(C.star, () => { for (const r of [0, Math.PI / 2]) { g.save(); g.rotate(r); g.scale(1, 0.09); rad(62, [[0, 1], [0.5, 0.5], [1, 0]]); g.restore(); } rad(22, [[0, 1], [1, 0]]); });
  at(C.ring, () => { g.lineWidth = 9; g.shadowColor = '#fff'; g.shadowBlur = 10; g.beginPath(); g.arc(0, 0, 46, 0, 7); g.stroke(); });
  const flame = (w) => { g.beginPath(); g.moveTo(0, -56); g.bezierCurveTo(w * 0.4, -26, w, -8, w * 0.9, 20); g.bezierCurveTo(w * 0.8, 52, -w * 0.8, 52, -w * 0.9, 20); g.bezierCurveTo(-w, -4, -w * 0.15, -20, 0, -56); };
  for (const [i, w] of [[C.flame, 34], [C.flame2, 26]]) at(i, () => { g.shadowColor = '#fff'; g.shadowBlur = 16; g.globalAlpha = 0.55; flame(w); g.fill(); g.globalAlpha = 1; g.translate(0, 14); g.scale(0.55, 0.6); flame(w); g.fill(); });
  at(C.leaf, () => { g.beginPath(); g.moveTo(-50, 0); g.quadraticCurveTo(0, -40, 50, 0); g.quadraticCurveTo(0, 40, -50, 0); g.fill(); g.globalCompositeOperation = 'destination-out'; g.lineWidth = 3; g.beginPath(); g.moveTo(-40, 0); g.lineTo(40, 0); g.stroke(); });
  at(C.shard, () => { g.beginPath(); g.moveTo(-34, 24); g.lineTo(4, -40); g.lineTo(36, 18); g.lineTo(6, 34); g.fill(); });
  at(C.bubble, () => { rad(44, [[0, 0.08], [0.75, 0.25], [0.9, 1], [1, 0]]); rad(9, [[0, 1], [1, 0.2]], -15, -17); });
  at(C.heart, () => { g.scale(2.6, 2.6); g.beginPath(); for (let t = 0; t <= 6.3; t += 0.1) { const x = 16 * Math.sin(t) ** 3, y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)); g.lineTo(x, y); } g.fill(); });
  at(C.snow, () => { g.lineWidth = 7; g.lineCap = 'round'; for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -48); g.moveTo(0, -28); g.lineTo(13, -42); g.moveTo(0, -28); g.lineTo(-13, -42); g.stroke(); } });
  at(C.plus, () => { g.shadowColor = '#fff'; g.shadowBlur = 8; g.fillRect(-13, -42, 26, 84); g.fillRect(-42, -13, 84, 26); });
  at(C.drop, () => { rad(34, [[0, 1], [0.8, 1], [1, 0]]); });
  at(C.splinter, () => { g.beginPath(); g.moveTo(-52, 4); g.lineTo(-20, -12); g.lineTo(50, -5); g.lineTo(28, 11); g.fill(); });
  at(C.glint, () => { for (let r = 0; r < 4; r++) { g.save(); g.rotate(r * Math.PI / 4); g.scale(1, r % 2 ? 0.05 : 0.1); rad(r % 2 ? 36 : 60, [[0, 1], [0.6, 0.4], [1, 0]]); g.restore(); } });
  const txt = (i, s) => at(i, () => { g.font = `104px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = 'rgba(0,0,0,1)'; g.lineWidth = 20; g.strokeText(s, 0, 8); g.fillText(s, 0, 8); });
  for (let d = 0; d < 10; d++) txt(C.d0 + d, String(d)); txt(C.bang, '!'); txt(C.plusT, '+'); txt(C.minus, '–');
  at(C.bar, () => g.fillRect(-64, -64, 128, 128));
  at(C.arrow, () => { g.beginPath(); g.moveTo(0, 40); g.lineTo(-40, -20); g.quadraticCurveTo(0, -4, 40, -20); g.fill(); });
  at(C.skull, () => { g.beginPath(); g.arc(0, -8, 38, 0, 7); g.fill(); g.fillRect(-22, 20, 44, 26); g.globalCompositeOperation = 'destination-out'; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 15, -6, 10, 0, 7); g.fill(); } g.fillRect(-9, 32, 5, 16); g.fillRect(4, 32, 5, 16); });
  at(C.dust, () => rad(40, [[0, 0.5], [0.5, 0.25], [1, 0]]));
  at(C.coin, () => { rad(40, [[0, 1], [0.96, 1], [1, 0]]); });
  const t = new pc.Texture(device, { name: 'atlas', width: 1024, height: 1024, format: pc.PIXELFORMAT_RGBA8, mipmaps: true, minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE, flipY: false, premultiplyAlpha: false }); t.setSource(cv); return t;
}
