// Querformat am Handy, nur in der Spielhalle: wann quer gebaut wird, Vollbild an und aus, Rollstand beim Drehen, und „Quer spielen“ trotz Drehsperre.
//
// Viele haben am Handy „Automatisch drehen“ ausgeschaltet. Dann dreht kein Browser das Bild, egal wie man das Handy hält. Der Lagesensor merkt es trotzdem:
// Liegt das Handy quer in der Hand und das Bild bleibt hochkant, erscheint am Rand ein kleiner Knopf, schon in Leserichtung gedreht. Ein Tipp darauf macht
// Vollbild und legt das Bild quer. Ab da folgt es der Hand von selbst, denn umsperren darf man im Vollbild ohne neuen Tipp. Wer das Vollbild verlässt, hat wieder
// alles wie vorher. Das geht nur, wo der Browser beides kann (Android). Überall sonst zeigt diese Datei nichts an und hört auch nicht auf den Sensor.
import { $, el, btn, hinweis } from './dom.js';
import { lage, haltung } from '../core/lage.js';

/** Dieselbe Grenze wie in halle.css und stil.css: ein Handy, das quer liegt. */
export const QUER = '(max-height:480px) and (min-width:560px)';
let mq = null; export const quer = () => (mq ||= matchMedia(QUER)).matches;

// ------------------------------------------------------------------ Lage des Handys
/* So lange (ms) muss es ruhig quer liegen, bis der Knopf kommt bzw. das Bild folgt: Mit „Automatisch drehen“ ist das Handy schneller als GEDULD. Mitten im Kampf bleibt nach LESEZEIT nur das Symbol stehen,
   damit der Knopf niemanden stört, der auf der Seite liegt und lieber hochkant spielt */
const GEDULD = 1100, UMSPERREN = 450, LESEZEIT = 6000;
let knopf = null, folgt = false, hoert = false, kannNicht = false, seit = 0, zuletzt = 0, sperrt = false, geprueft = 0, erschien = 0;
const S = () => screen.orientation, bildwinkel = () => S()?.angle || 0, bildQuer = () => innerWidth > innerHeight, voll = () => !!document.fullscreenElement;
/** Vollbild gibt es nur auf Geräten zum Anfassen, am Rechner hat jeder Browser dafür seine Taste. Vom Startbildschirm geöffnet ist das Spiel schon im Vollbild, dann braucht es keinen Knopf. */
export const kannVoll = () => !!document.fullscreenEnabled && matchMedia('(pointer:coarse)').matches && (voll() || !matchMedia('(display-mode:fullscreen)').matches);
/** iPhones haben kein Vollbild und keine Sperre, damit fallen sie hier heraus. DeviceOrientationEvent.requestPermission taugt nicht als Merkmal: Das hat Chrome inzwischen auch (gemessen am 30.12.2026, Fassung 159),
 *  und dort kommen die Ereignisse, ohne dass man es aufruft. */
const kannDrehen = () => !kannNicht && kannVoll() && typeof S()?.lock === 'function' && 'ondeviceorientation' in window;

function sensor(e) {
  const h = haltung(lage(e.beta, e.gamma), bildwinkel()), jetzt = performance.now(); if (h == null) return; if (h !== zuletzt) { zuletzt = h; seit = jetzt; if (!h) zeig(0); return; }
  if (!h) return; /* Das Bild liegt auf der Seite, und zwar schon eine Weile */
  if (folgt) { if (jetzt - seit > UMSPERREN && !sperrt) sperre(bildQuer() ? 'portrait' : 'landscape'); } else if (!bildQuer() && jetzt - seit > GEDULD) { zeig(h); if (jetzt - geprueft > 300) { geprueft = jetzt; platz(); } }
}
/** Bild auf 'landscape' oder 'portrait' legen. Meldet sich der Browser nicht zurück (geteilter Bildschirm), zählt nach zweieinhalb Sekunden, wie das Bild steht. */
async function sperre(wie) {
  sperrt = true; let uhr = 0; const steht = () => bildQuer() === (wie === 'landscape');
  try { return await Promise.race([S().lock(wie).then(() => true), new Promise((ok) => { uhr = setTimeout(() => ok(steht()), 2500); })]); } catch { return false; } finally { clearTimeout(uhr); sperrt = false; seit = performance.now(); }
}
/** Nur zuhören, wenn es etwas zu tun gibt: solange das Bild hochkant ist, oder wenn es der Hand folgen soll. */
function hoeren() { const soll = kannDrehen() && (folgt || !bildQuer()); if (soll === hoert) return; hoert = soll; if (soll) addEventListener('deviceorientation', sensor); else { removeEventListener('deviceorientation', sensor); zuletzt = 0; zeig(0); } }

/** Der Knopf am Rand, gedreht wie das Handy. 0 = weg. */
function zeig(grad) {
  if (!grad) { knopf?.remove(); knopf = null; return; } if (knopf?.dataset.grad === String(grad)) return; knopf?.remove();
  knopf = btn([el('span.ico', { 'aria-hidden': 'true', html: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="12.5" width="16" height="8.5" rx="2"/><path d="M8 8.5a7 7 0 0 1 11.5 2.2M20.5 6.5l-.8 4.4-4.2-1.3"/></svg>' }), el('span', { text: 'Quer spielen' })], querSpielen, '', { id: 'drehen', 'data-grad': grad, 'aria-label': 'Quer spielen' }); document.body.append(knopf); erschien = performance.now(); platz();
}
/** Eine freie Stelle am Rand suchen: Der Knopf soll nichts verdecken, was man antippen kann. Wechselt der Schirm darunter, wandert er mit. */
function platz() {
  if (!knopf) return; const s = [...document.querySelectorAll('#schirme>.schirm:not(.drunter)')].pop(); knopf.classList.toggle('nurbild', !s && performance.now() - erschien > LESEZEIT);
  const H = innerHeight, halb = knopf.offsetWidth / 2 + 6, links = knopf.dataset.grad === '-90', da = [...(s || $('#hud')).querySelectorAll('button,input,a')].map((e) => e.getBoundingClientRect()).filter((q) => q.width && (links ? q.left < 60 : q.right > innerWidth - 60));
  const zu = (y) => da.reduce((n, q) => n + Math.max(0, Math.min(q.bottom, y + halb) - Math.max(q.top, y - halb)), 0), stellen = (s ? [172, 110, H * 0.36, H * 0.5, H * 0.66, H * 0.8] : [H * 0.5, H * 0.4, H * 0.3]).filter((y) => y - halb > 4 && y + halb < H - 4);
  knopf.style.top = `${Math.round(stellen.reduce((a, y) => (zu(y) < zu(a) ? y : a), stellen[0] ?? H / 2))}px`;
}
async function querSpielen() {
  zeig(0); const vorher = voll(); try { if (!vorher) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch { /* vielleicht geht die Sperre auch ohne */ }
  if (await sperre('landscape')) { folgt = true; hoeren(); return; }
  kannNicht = true; hoeren(); if (!vorher && voll()) document.exitFullscreen().catch(() => {}); hinweis('Dein Browser kann das Bild nicht selbst drehen. Schalte am Handy „Automatisch drehen“ ein, dann geht es.', '', 6500);
}

// ------------------------------------------------------------------ Vollbild
const ECKEN = { an: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', aus: 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5' };
const bildVoll = () => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="${ECKEN[voll() ? 'aus' : 'an']}"/></svg>`, nameVoll = () => (voll() ? 'Vollbild aus' : 'Vollbild');
/** Knopf für Vollbild an und aus, oder null, wo es das nicht gibt. */
export function vollKnopf() {
  if (!kannVoll()) return null; return btn(el('span.ico', { 'aria-hidden': 'true', html: bildVoll() }), () => { (voll() ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' })).catch(() => {}); }, 'rund vollbild', { title: nameVoll(), 'aria-label': nameVoll() });
}
function vollNeu() {
  if (!voll() && folgt) { folgt = false; try { S().unlock(); } catch { /* macht der Browser dann selbst */ } }
  document.documentElement.classList.toggle('vollbild-an', voll()); for (const k of document.querySelectorAll('.knopf.vollbild')) { k.firstChild.innerHTML = bildVoll(); k.title = nameVoll(); k.setAttribute('aria-label', nameVoll()); } hoeren();
}

// ------------------------------------------------------------------ Rollstand
// Beim Drehen wird eine Liste kürzer oder länger, und der Browser schiebt sie dabei irgendwohin. Darum merkt sich jede Liste je Lage, wo sie stand. Dreht man zurück,
// ohne geblättert zu haben, steht sie wieder genau dort. Beim ersten Mal gilt derselbe Anteil.
const rollen = new WeakMap(); let lageWar = null;
const ist = () => (bildQuer() ? 'quer' : 'hoch'), weit = (r) => Math.max(0, r.scrollHeight - r.clientHeight);
function gerollt(e) { const r = e.target; if (!(r instanceof Element) || ist() !== lageWar) return; const m = rollen.get(r); if (m && Math.abs(m.soll - r.scrollTop) < 2) return; rollen.set(r, { [lageWar]: r.scrollTop, anteil: weit(r) ? r.scrollTop / weit(r) : 0, soll: -9 }); }
function gedreht() {
  const neu = ist(); if (neu === lageWar) return; lageWar = neu;
  for (const r of document.querySelectorAll('.schirm .roll,.schirm .sp,.schirm .liste')) { const m = rollen.get(r); if (!m) continue; m.soll = m[neu] ?? Math.round(m.anteil * weit(r)); r.scrollTop = m.soll; m.soll = m[neu] = r.scrollTop; }
}

/** umbauen(): Die Seite steht jetzt anders herum, was anders gebaut ist, neu zeichnen. */
export function drehenAn(umbauen) {
  lageWar = ist(); matchMedia(QUER).addEventListener?.('change', umbauen); addEventListener('scroll', gerollt, { capture: true, passive: true });
  addEventListener('resize', () => { gedreht(); if (bildQuer()) zeig(0); hoeren(); }); S()?.addEventListener?.('change', hoeren); document.addEventListener('fullscreenchange', vollNeu); hoeren();
}
