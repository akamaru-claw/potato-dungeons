// Touch-Stick (entsteht unter dem Daumen), Tastatur, Controller. Zähler rollN/artN zählen Tastendrücke fürs Netz.
import { st } from './store.js';
export const input = { mx: 0, my: 0, roll: false, art: [false, false, false, false], rollN: 0, artN: [0, 0, 0, 0], rollT: 0, artT: [0, 0, 0, 0], on: false, touch: false, pad: false, menu: null };
const keys = new Set(); let stick = null, sEl, kEl; const R = 54;
export function buzz(ms) { if (st.set.vib && navigator.vibrate) try { navigator.vibrate(ms); } catch { /* egal */ } }
export function press(kind, i = 0) { if (!input.on) return; const t = performance.now(); if (kind === 'roll') { input.roll = true; input.rollT = t; input.rollN++; } else { input.art[i] = true; input.artT[i] = t; input.artN[i]++; } if (input.touch) buzz(10); }
export function initInput(zone, onMenu) {
  input.menu = onMenu; sEl = document.querySelector('#stick'); kEl = sEl.firstElementChild;
  zone.addEventListener('pointerdown', (e) => {
    if (!input.on || stick || e.pointerType === 'mouse') return; input.touch = true; const por = innerHeight > innerWidth, left = st.set.stick !== 'rechts';
    if (!por && (left ? e.clientX > innerWidth * 0.55 : e.clientX < innerWidth * 0.45)) return; stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY }; sEl.hidden = false; put(); e.preventDefault();
  }, { passive: false });
  addEventListener('pointermove', (e) => { if (!stick || e.pointerId !== stick.id) return; stick.x = e.clientX; stick.y = e.clientY; const dx = stick.x - stick.ox, dy = stick.y - stick.oy, d = Math.hypot(dx, dy); if (d > R * 1.5) { const k = (d - R * 1.5) / d; stick.ox += dx * k; stick.oy += dy * k; } put(); }, { passive: true });
  const up = (e) => { if (stick && e.pointerId === stick.id) { stick = null; sEl.hidden = true; } }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
  addEventListener('keydown', (e) => { if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) onMenu(); return; } if (!input.on || e.ctrlKey || e.metaKey) return; keys.add(e.code); input.touch = false; if (e.repeat) return; if (e.code === 'Space' || e.code === 'ShiftLeft') { press('roll'); e.preventDefault(); } const d = /^(?:Digit|Numpad)([1-4])$/.exec(e.code); if (d) press('art', +d[1] - 1); if (e.code === 'KeyQ') press('art', 0); if (e.code === 'KeyE') press('art', 1); if (e.code === 'KeyR') press('art', 2); if (/^Arrow/.test(e.code)) e.preventDefault(); });
  addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', release); document.addEventListener('contextmenu', (e) => { if (input.on) e.preventDefault(); });
}
function put() { const dx = stick.x - stick.ox, dy = stick.y - stick.oy, d = Math.hypot(dx, dy) || 1, k = Math.min(R, d) / d; sEl.style.transform = `translate(${stick.ox}px,${stick.oy}px)`; kEl.style.transform = `translate(${dx * k}px,${dy * k}px)`; }
export function release() { keys.clear(); stick = null; if (sEl) sEl.hidden = true; input.mx = input.my = 0; input.roll = false; input.art.fill(false); }
const pp = {}; const edge = (id, v) => { const w = pp[id]; pp[id] = v; return v && !w; };
/** Controller im Menü: Steuerkreuz/Stick springt zwischen Knöpfen, ✕ drückt, ◯ zurück. */
let nav = 0;
function padMenu(g, B) {
  const x = Math.abs(g.axes[0]) > 0.6 ? Math.sign(g.axes[0]) : (B(15) ? 1 : 0) - (B(14) ? 1 : 0), y = Math.abs(g.axes[1]) > 0.6 ? Math.sign(g.axes[1]) : (B(13) ? 1 : 0) - (B(12) ? 1 : 0), t = performance.now();
  if (edge('a', B(0))) { const a = document.activeElement; if (a && a !== document.body) a.click(); else first(); } if (edge('b', B(1))) document.querySelector('.schirm:last-of-type [data-zurueck]')?.click(); if ((x || y) && t > nav) { nav = t + 210; move(x, y); } if (!x && !y) nav = 0; if (Math.abs(g.axes[3]) > 0.3) document.querySelector('.schirm:last-of-type .roll')?.scrollBy(0, g.axes[3] * 16);
}
const cand = () => { const s = [...document.querySelectorAll('.schirm')].pop(); return s ? [...s.querySelectorAll('button:not([disabled]),input,select,a[href]')].filter((e) => e.offsetParent) : []; };
const first = () => cand()[0]?.focus();
function move(x, y) { const c = cand(), a = document.activeElement; if (!c.includes(a)) return first(); const r = a.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let best = null, bd = 1e9; for (const e of c) { if (e === a) continue; const q = e.getBoundingClientRect(), dx = q.left + q.width / 2 - cx, dy = q.top + q.height / 2 - cy, al = dx * x + dy * y, ac = Math.abs(dx * y) + Math.abs(dy * x); if (al < 4) continue; const d = al + ac * 2.2; if (d < bd) { bd = d; best = e; } } if (best) { best.focus(); best.scrollIntoView({ block: 'nearest' }); } }
export function poll() {
  let x = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0), y = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
  if (stick) { const dx = stick.x - stick.ox, dy = stick.y - stick.oy, d = Math.hypot(dx, dy); if (d > 7) { const k = Math.min(1, (d - 7) / (R - 14)); x = (dx / d) * k; y = (dy / d) * k; } }
  for (const g of navigator.getGamepads ? navigator.getGamepads() : []) { if (!g) continue; const B = (i) => !!g.buttons[i]?.pressed; if (edge('m', B(9))) input.menu(); if (!input.on) { padMenu(g, B); break; } if (Math.hypot(g.axes[0], g.axes[1]) > 0.2) { x = g.axes[0]; y = g.axes[1]; input.touch = false; } if (B(12) || B(13) || B(14) || B(15)) { x = (B(15) ? 1 : 0) - (B(14) ? 1 : 0); y = (B(13) ? 1 : 0) - (B(12) ? 1 : 0); } if (edge('a', B(0) || B(7))) press('roll'); [2, 3, 1, 5].forEach((b, i) => { if (edge('x' + i, B(b))) press('art', i); }); break; }
  const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } input.mx = input.on ? x : 0; input.my = input.on ? y : 0;
}
/** Ein Druck gilt, bis die Simulation ihn verbraucht, höchstens 0,2 s. Früher verfiel er am Ende jedes Bildes: lief in dem Bild kein
 *  Rechenschritt (120-Hz-Handys jedes zweite Bild, Trefferstopp), ging Rolle oder Artefakt einfach verloren (24.12.2026). */
export const endFrame = () => { const t = performance.now(); if (input.roll && t - input.rollT > 200) input.roll = false; for (let i = 0; i < 4; i++) if (input.art[i] && t - input.artT[i] > 200) input.art[i] = false; };
