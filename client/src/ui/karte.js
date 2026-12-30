// Die Turmkarte: gemalter Querschnitt mit allen zwölf Ebenen, Abschnitten, Bossen und der eigenen Kartoffel.
// Kurz zu sehen, während der Aufzug fährt. Sie gehört nicht zu den Schirmen und fängt keine Eingaben ab: Ob sie da ist, folgt allein aus
// der Uhr der Simulation (zeig(true/false) in jedem Bild). Darum kann sie nichts aufhalten, auch nicht bei Pause, Neuladen oder Abriss.
import { el, $, ico } from './dom.js';
import { RAEUME, ABSCHNITTE, EBENEN, abschnittVon } from '../../../shared/data/turm.js';
import { BOSSES } from '../../../shared/data/enemies.js';

let url = (n) => n, da = null, jetzt = '';
export const setKarte = (fn) => { url = fn; };
/** Bilder früh laden, damit die Karte bei der ersten Fahrt schon da ist. */
export const karteVorladen = (helden) => { for (const n of ['turmkarte.webp', ...helden.map((h) => 'kopf-' + h + '.webp')]) new Image().src = url(n); };
/** Anteil der Bildhöhe (von oben), an dem die Mitte der Ebene liegt. Das Bild entsteht in blender/turmbild.py, dort stehen dieselben Zahlen. */
const DACH = 0.085, FUSS = 0.035, H1 = (1 - DACH - FUSS) / EBENEN;
export const hoeheVon = (e) => (1 - FUSS - (e - 0.5) * H1) * 100;

/** Baut die Karte: von = wo die Kartoffel startet, zu = wohin sie fährt (gleich = steht), geschafft = so viele Ebenen sind abgehakt. */
export function karteBauen({ von, zu, held = 'knolle', geschafft = zu - 1 }) {
  const zeile = (e) => { const R = RAEUME[e - 1], boss = R.boss; return el('div.ebene' + (e === zu ? '.ziel' : e <= geschafft ? '.fertig' : '') + (boss ? '.boss' : ''), { style: { top: hoeheVon(e) + '%', height: H1 * 100 + '%' } }, el('b', { text: e }), el('span', null, el('i', { text: R.name }), boss ? el('small', { text: BOSSES[boss].name }) : null), e <= geschafft ? ico('hak', 17) : null); };
  return el('div.turmbild', { style: { '--von': hoeheVon(Math.max(0.35, von)) + '%', '--zu': hoeheVon(zu) + '%', '--mitte': Math.min(82, hoeheVon((Math.max(1, von) + zu) / 2)) /* ganz unten nicht halb in die Erde schauen */ } },
    el('img', { src: url('turmkarte.webp'), alt: '', draggable: false }), ABSCHNITTE.map((a, i) => el('div.abschnitt', { 'data-a': i, style: { top: hoeheVon(a.bis + 0.5) + '%', height: H1 * 100 * (a.bis - a.von + 1) + '%' } }, el('span', { text: a.name }))),
    Array.from({ length: EBENEN }, (_, i) => zeile(i + 1)), el('div.ich' + (von !== zu ? '.faehrt' : ''), null, el('img', { src: url('kopf-' + held + '.webp'), alt: '', draggable: false })));
}

/** Zeigen oder verstecken, in jedem Bild aufrufbar. */
export function zeigKarte(an, o) {
  const k = $('#turmkarte'); if (!k) return;
  if (an) { const s = o.von + '>' + o.zu; if (da && jetzt === s) return; clearTimeout(da?.weg); jetzt = s; da = { weg: 0 }; const R = RAEUME[o.zu - 1]; k.replaceChildren(el('div.turmfenster', null, karteBauen(o)), el('div.turmtitel', null, el('small', { text: `${ABSCHNITTE[abschnittVon(o.zu)].name} · Ebene ${o.zu} von ${EBENEN}` }), el('b', { text: R.name }), el('span', { text: R.satz }))); k.hidden = false; k.classList.remove('weg'); return; }
  if (!da) return; const d = da; da = null; k.classList.add('weg'); d.weg = setTimeout(() => { if (!da) { k.hidden = true; k.replaceChildren(); } }, 320);
}
export const karteDa = () => !!da;
