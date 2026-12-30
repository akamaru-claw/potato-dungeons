// Kleine Helfer für die Oberfläche: Elemente, Symbole, Schirme mit Zurück-Taste, Hinweise.
import { ton } from '../core/ton.js';
export const $ = (s, r = document) => r.querySelector(s);
export function el(tag, a, ...kids) { const m = tag.split('.'), e = document.createElement(m[0] || 'div'); if (m.length > 1) e.className = m.slice(1).join(' '); if (a) for (const k in a) { const v = a[k]; if (v == null || v === false) continue; if (k === 'on') for (const n in v) e.addEventListener(n, v[n]); else if (k === 'style') { for (const s in v) s.startsWith('--') ? e.style.setProperty(s, v[s]) : (e.style[s] = v[s]); } else if (k === 'html') e.innerHTML = v; else if (k === 'text') e.textContent = v; else if (k in e && k !== 'list' && k !== 'role') e[k] = v; else e.setAttribute(k, v); } for (const c of kids.flat(3)) if (c != null && c !== false) e.append(c); return e; }
const P = { turm: 'M5 21V8l2-2V3h2v2h2V3h2v2h2V3h2v3l2 2v13zM5 13h14M10 21v-4a2 2 0 0 1 4 0v4', zurueck: 'M15 5l-7 7 7 7', zu: 'M6 6l12 12M18 6L6 18', pause: 'M9 6v12M15 6v12', rad: 'M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.8 1.8M16.7 16.7l1.8 1.8M5.5 18.5l1.8-1.8M16.7 7.3l1.8-1.8', wuerfel: 'M5 5h14v14H5zM9 9h.01M15 15h.01M12 12h.01M15 9h.01M9 15h.01', schloss: 'M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z', offen: 'M7 11V8a5 5 0 0 1 9.6-2M6 11h12v9H6z', link: 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1', teilen: 'M12 15V4M8 8l4-4 4 4M5 13v6h14v-6', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', hak: 'M5 13l4 4L19 7', krone: 'M4 17h16M4 17L3 7l5 4 4-6 4 6 5-4-1 10', bot: 'M6 9h12v9H6zM12 9V5M9 13h.01M15 13h.01M3 12v3M21 12v3', links: 'M14 6l-6 6 6 6', rechts: 'M10 6l6 6-6 6', herz: 'M12 20S4 14.5 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 5.500-8 11-8 11z', frage: 'M9 9a3 3 0 1 1 4 2.800c-.7.4-1 .9-1 1.700M12 17h.01' };
export const ico = (n, s = 24) => el('span.ico', { 'aria-hidden': 'true', html: `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="${P[n]}"/></svg>` });
/** Gemaltes Symbol aus dem Bildbogen (Waffen, Artefakte, Gegenstände). */
let sheet = null; export const setSheet = (s) => { sheet = s; };
export function bild(id, size = 56) { const i = sheet.ids.indexOf(id), c = sheet.cols; if (i < 0) return el('span.bild', { style: { width: size + 'px', height: size + 'px' } }); return el('span.bild', { 'aria-hidden': 'true', style: { width: size + 'px', height: size + 'px', backgroundImage: `url(${sheet.url})`, backgroundSize: `${c * 100}% ${sheet.rows * 100}%`, backgroundPosition: `${(i % c) / (c - 1) * 100}% ${Math.floor(i / c) / (sheet.rows - 1) * 100}%` } }); }
export const emo = (e) => 'e' + [...e.replace(/\ufe0f/g, '')].map((c) => c.codePointAt(0).toString(16)).join('-');
export function btn(label, fn, cls = '', a = {}) { const b = el('button.knopf' + (cls ? '.' + cls.split(' ').join('.') : ''), { type: 'button', ...a, on: { click: (e) => { if (b.disabled) return; ton(cls.includes('zurueck') ? 'leder' : 'klick', { g: 0.5 }); fn(e, b); } } }, label); return b; }
export const iconBtn = (i, title, fn, cls = '', a = {}) => btn(ico(i), fn, 'rund ' + cls, { title, 'aria-label': title, ...a });

// --- Schirme und Zurück-Taste ---
// Im Verlauf liegt höchstens EIN eigener Eintrag (der Wächter). Die Zurück-Taste verbraucht ihn, wir gehen genau einen
// Schritt zurück und legen ihn neu an. Früher hatte jeder Schirm seinen Eintrag; history.go() läuft aber verzögert und
// überholte das gleich danach folgende pushState: im Lauf fehlte der Eintrag dann, und Zurück verließ die Seite (23.12.2026).
const stack = []; let rootBack = null, adr = location.href;
/** fn() führt den Schritt aus, aktiv() sagt, ob es außerhalb der Schirme überhaupt etwas zurückzugehen gibt (laufendes Spiel). */
export const setRootBack = (fn, aktiv) => { rootBack = { fn, aktiv }; };
const zurueckMoeglich = () => !!stack[stack.length - 1]?.back || !!rootBack?.aktiv();
export const wache = () => { if (zurueckMoeglich() && !history.state?.wache) history.pushState({ wache: 1 }, '', adr); };
/** Adresse ändern (Raumcode), ohne einen Verlaufseintrag anzulegen. */
export const adresse = (suche) => { adr = location.origin + location.pathname + suche; history.replaceState(history.state, '', adr); };
/** Ein Schritt zurück, egal ob Handytaste, Esc oder Controller. */
export function einenSchrittZurueck() { const t = stack[stack.length - 1]; if (t?.back) { stack.pop(); t.s.remove(); ordnen(); t.back(); return true; } if (rootBack?.aktiv()) { rootBack.fn(); return true; } return false; }
addEventListener('popstate', () => { if (history.state?.wache) return; if (location.href !== adr) history.replaceState(history.state, '', adr); if (einenSchrittZurueck()) wache(); else history.back(); });

/** Nur der oberste volle Schirm ist sichtbar, Fenster (over) liegen darüber. */
const ordnen = () => { let voll = false; for (let i = stack.length - 1; i >= 0; i--) { stack[i].s.classList.toggle('drunter', voll); if (!stack[i].s.classList.contains('ueber')) voll = true; } };
export function schirm(name, node, { back = null, replace = false, over = false, unter = false } = {}) {
  const s = el('section.schirm.' + name, { role: 'dialog', 'aria-label': node.dataset?.titel || name }, node); if (over) s.classList.add('ueber');
  // Schon offen? Dann genau an seinem Platz austauschen, auch wenn ein Fenster darüberliegt. Vorher landete der neue Schirm
  // obenauf und begrub die Aufstiegskarten: „Weiter geht’s“ wartete dann ewig auf eine unsichtbare Wahl (23.12.2026).
  const i = stack.findIndex((o) => o.name === name);
  if (i >= 0) { const o = stack[i], sc = [...o.s.querySelectorAll('.roll,.sp')].map((r) => r.scrollTop); s.classList.add('still'); o.s.replaceWith(s); stack[i] = { name, s, back }; ordnen(); s.querySelectorAll('.roll,.sp').forEach((r, k) => { if (sc[k]) r.scrollTop = sc[k]; }); wache(); return s; }
  if (replace) { stack.pop()?.s.remove(); s.classList.add('still'); }
  // unter: unter die schon offenen Fenster legen (das Lager darf Aufstiegskarten, Fund und Pause nie zudecken)
  let k = stack.length; if (unter) while (k > 0 && stack[k - 1].s.classList.contains('ueber')) k--;
  if (k < stack.length) stack[k].s.before(s); else $('#schirme').append(s); stack.splice(k, 0, { name, s, back }); ordnen(); wache(); return s;
}
export function zu(name) { for (let i = stack.length - 1; i >= 0; i--) if (!name || stack[i].name === name) { stack.splice(i, 1)[0].s.remove(); ordnen(); if (name) return true; } return !name; }
export const offen = (name) => stack.some((s) => s.name === name);
/** Offen und nicht von einem anderen Schirm zugedeckt. */
export const sichtbar = (name) => stack.some((s) => s.name === name && !s.s.classList.contains('drunter'));
export const oben = () => stack[stack.length - 1]?.name || null;
export const alleZu = () => { while (stack.length) stack.pop().s.remove(); };
/** Rückfrage im eigenen Stil. Die Browser-Rückfrage hält das ganze Spiel an und ist im Vollbild auf manchen Handys unsichtbar. */
export function frage(titel, text, ja, fn, nein = 'Abbrechen') {
  schirm('frage', el('div.fenster.schmal', null, el('h2', { text: titel }), text ? el('p.text', { text }) : null, btn(ja, () => { zu('frage'); fn(); }, 'gross rot'), btn(nein, () => zu('frage'), 'gross', { 'data-zurueck': 1 })), { over: true, back: () => {} });
}
// Liegt gerade ein Finger auf? Dann nichts neu zeichnen, sonst verschwindet der Knopf unter ihm und der Tipp geht verloren.
let unten = 0; addEventListener('pointerdown', () => { unten = performance.now(); }, true); for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => { setTimeout(() => { unten = 0; }, 0); }, true);
// Ein Tipp zählt nur, wenn der Finger auf demselben Knopf aufgesetzt hat. Sonst wählte man beim Loslassen der Rolle blind die
// Aufstiegskarte, die inzwischen darunter erschienen war (25.12.2026). Tastatur, Controller und Vorlesehilfen setzen keinen Finger auf und gehen immer.
let druck = null; const knopfVon = (z) => z?.closest?.('button,a,input,label') || null; addEventListener('pointerdown', (e) => { druck = { z: knopfVon(e.target) }; }, true);
export const falscherTipp = (z) => { const d = druck; druck = null; return !!d && d.z !== knopfVon(z); };
addEventListener('click', (e) => { if (e.isTrusted && e.detail > 0 && falscherTipp(e.target)) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
export const fingerLiegt = () => unten > 0 && performance.now() - unten < 1500;
export function nachTipp(fn) { if (!fingerLiegt()) fn(); else setTimeout(() => nachTipp(fn), 60); }
export function hinweis(text, art = '', ms = 3200) { const h = el('div.hinweis' + (art ? '.' + art : ''), { role: 'status', text }); $('#hinweise').append(h); setTimeout(() => { h.classList.add('weg'); setTimeout(() => h.remove(), 300); }, ms); while ($('#hinweise').children.length > 3) $('#hinweise').firstChild.remove(); }
/** Lange Namen an der Wortfuge trennbar machen (weicher Trennstrich). Der Browser trennt zusammengesetzte deutsche Wörter nicht zuverlässig, auf 360 Pixeln liefen sie sonst in die Werte hinein. */
const FUGE = /(^|\s)(Maschinen|Kartoffel|Knollen|Schmiede|Schnellfeuer|Schraub|Feuerwerks|Beschwörungs|Schatten|Schaschlik|Belagerungs|Gletscher|Präzisions|Kraut|Welten|Leder|Kampf|Sturm|Gewitter|Säure|Wurzel|Ranken|Dornen|Schnell|Erbsen|Wurf|Flammen|Seuchen|Dynamit|Titanen|Küchen|Wirbel|Kriegs|Fleisch|Ast|Doppel|Hand|Jagd|Höllen|Funken|Donner|Sprüh|Sonnen|Geschütz|Schleif|Zielfern|Berserker|Sporen|Phönix|Artefakt|Seelen|Bohnen|Schäl|Kreis|Eisen|Stein|Chili|Feuer|Drachen|Inferno|Frost|Eiszeit|Gift|Sternen|Magnet|Pfeffer|Sprung|Königs|Chitin|Rinden)(?=[a-zäöüß]{3,})/g;
export const weich = (name) => (name.length < 11 ? name : name.replace(FUGE, '$1$2\u00AD'));
