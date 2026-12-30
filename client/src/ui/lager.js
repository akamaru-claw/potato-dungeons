// Der Zwischenstopp nach jeder Ebene: Aufstiegskarten, Belohnung (eins von fünf oder ein zweiter Verzauberungspunkt), Ausrüstung
// (verschmelzen, verzaubern, verkaufen), der Händler, dazu die Werte.
import { weich, el, btn, ico, bild, emo, iconBtn, schirm, zu, offen, sichtbar, fingerLiegt, frage, $ } from './dom.js';
import { WEAPONS, CLASSES, TIER_NAMES, TIER_COLORS, upgradeOf } from '../../../shared/data/weapons.js';
import { ITEMS, itemStatLines, statLine, STAT_LABELS } from '../../../shared/data/items.js';
import { ARTIFACTS } from '../../../shared/data/artifacts.js';
import { ENCHANTS, enchDesc, enchCost } from '../../../shared/data/enchants.js';
import { LEVEL_CARDS } from '../../../shared/data/characters.js';
import { priceWith } from '../../../shared/sim/player.js';
import { EBENEN, raumVon } from '../../../shared/data/turm.js';
import { BOSSES } from '../../../shared/data/enemies.js';
import { ton, folge } from '../core/ton.js';

let tab = '', sel = null, sure = null, key = '', C = null;
export const lagerReset = () => { tab = ''; sel = null; sure = null; key = ''; };
const muenze = (n, cls = '') => el('span.muenze' + (cls ? '.' + cls : ''), null, el('i', { 'aria-hidden': 'true' }), String(n));
const zahl = (v) => (Math.round(v * 10) / 10).toString().replace('.', ',');
const typ = { swing: 'Hieb', slam: 'Schlag', thrust: 'Stoß', shoot: 'Schuss', shotgun: 'Streuschuss', pierce: 'Bolzen', chain: 'Blitz', cone: 'Kegel', beam: 'Strahl', orbit: 'Kreisend', turret: 'Turm', mine: 'Mine', boomerang: 'Wurf', aura: 'Aura' };

function zeilen(w) { const z = [['Schaden', w.dmg + (w.count > 1 && w.pattern !== 'orbit' ? ` ×${w.count}` : '')], ['Tempo', `${zahl(1 / w.cd)}/s`]]; if (w.burn) z.push(['Brand', `${w.burn}/s`]); else if (w.poison) z.push(['Gift', `${w.poison}/s`]); else if (w.heal) z.push(['Heilt', `+${w.heal}`]); else if (w.slow) z.push(['Bremst', `${Math.round(w.slow * 100)} %`]); else if (w.stun) z.push(['Betäubt', `${zahl(w.stun)} s`]); else z.push(['Reichweite', String(w.range)]); return z; }
const tabelle = (z) => el('dl.werte', null, z.map(([k, v, c]) => el('div' + (c ? '.' + c : ''), null, el('dt', { text: k }), el('dd', { text: v }))));

function angebot(o, i, p) {
  const T = o.kind === 'weapon' ? WEAPONS[o.id] : o.kind === 'item' ? ITEMS[o.id] : ARTIFACTS[o.id], t = T.tier | 0, arm = p.knollen < o.price; if (o.sold) return el('article.ware.weg', null, el('p', { text: 'Gekauft' }));
  const twin = o.kind === 'weapon' && p.weapons.some((w) => w.id === o.id) && upgradeOf(T), voll = o.kind === 'weapon' ? p.weapons.length >= p.weaponSlots && !twin : o.kind === 'artifact' && p.artifacts.length >= p.artifactSlots;
  const why = voll ? (o.kind === 'weapon' ? 'Kein Waffenplatz frei' : 'Kein Artefaktplatz frei') : arm ? `Dir fehlen ${o.price - p.knollen}` : '';
  return el('article.ware.t' + t, { style: { '--t': TIER_COLORS[t] } }, el('div.kopf', null, bild(o.kind === 'weapon' ? 'w_' + T.family : o.kind === 'item' ? emo(T.icon) : 'a_' + o.id, 60), iconBtn(o.locked ? 'schloss' : 'offen', o.locked ? 'Angebot freigeben' : 'Angebot für später festhalten', () => C.cmd({ t: 'lock', i }), 'klein' + (o.locked ? ' an' : ''))),
    el('h3', { text: weich(T.name) }), el('p.art', { text: o.kind === 'weapon' ? `${typ[T.pattern]} · ${CLASSES[T.cls].name}` : o.kind === 'item' ? 'Gegenstand' : 'Artefakt' }), o.kind === 'weapon' ? tabelle(zeilen(T)) : o.kind === 'item' ? tabelle(itemStatLines(T).map((l) => [l.label, l.text.replace('-', '−'), l.good ? 'gut' : 'schlecht'])) : el('p.text', { text: T.desc }),
    twin ? el('p.tipp', { text: p.weapons.length >= p.weaponSlots ? 'Verschmilzt beim Kauf' : 'Passt zum Verschmelzen' }) : why ? el('p.tipp.nein', { text: why }) : null, btn(muenze(o.price), () => { ton('kauf'); C.cmd({ t: 'buy', i }); }, 'preis', { disabled: arm || voll, 'aria-label': `${T.name} für ${o.price} Knollen kaufen` }));
}
const laden = (p) => el('div.laden', null, el('div.waren', null, p.shop.map((o, i) => angebot(o, i, p))), btn([ico('wuerfel', 22), 'Neue Ware', muenze(p.rerollCost, 'dunkel')], () => { ton('blatt'); C.cmd({ t: 'reroll' }); }, 'breit zweit', { disabled: p.knollen < p.rerollCost }));

/** Eins von fünf oder ein zweiter Punkt. Angeboten wird nur, was sich auch nehmen lässt; ist inzwischen kein Platz mehr, steht da, warum. */
function belohnung(p) {
  const B = p.belohnung;
  const karte = (o, i) => {
    const T = o.kind === 'weapon' ? WEAPONS[o.id] : o.kind === 'item' ? ITEMS[o.id] : o.kind === 'armor' ? o.armor : ARTIFACTS[o.id], t = T.tier | 0, twin = o.kind === 'weapon' && p.weapons.some((w) => w.id === o.id) && upgradeOf(T);
    const voll = o.kind === 'weapon' ? p.weapons.length >= p.weaponSlots && !twin : o.kind === 'artifact' && p.artifacts.length >= p.artifactSlots, a = p.armor, mehr = (n, m) => (a ? ` (${n - m >= 0 ? '+' : '−'}${Math.abs(n - m)})` : '');
    return el('button.lohn.t' + t, { type: 'button', style: { '--t': TIER_COLORS[t], '--i': i }, disabled: voll, on: { click: (e) => { if (e.currentTarget.disabled) return; e.currentTarget.disabled = true; ton('truhe', { g: 0.7 }); folge([72, 76, 79, 84], { step: 0.05 }); tab = p.laden ? 'laden' : 'waffen'; sel = null; C.cmd({ t: 'wahl', i }); } } },
      bild(o.kind === 'weapon' ? 'w_' + T.family : o.kind === 'item' ? emo(T.icon) : o.kind === 'armor' ? emo('🛡️') : 'a_' + o.id, 62), el('span.was', null, el('small.art', { text: o.kind === 'weapon' ? `${typ[T.pattern]} · ${CLASSES[T.cls].name}` : o.kind === 'item' ? 'Gegenstand' : o.kind === 'armor' ? 'Rüstung' : 'Artefakt' }), el('b', { text: weich(T.name) })),
      o.kind === 'weapon' ? tabelle(zeilen(T)) : o.kind === 'item' ? tabelle(itemStatLines(T).map((l) => [l.label, l.text.replace('-', '−'), l.good ? 'gut' : 'schlecht'])) : o.kind === 'armor' ? tabelle([['Panzerung', `+${T.armor}${mehr(T.armor, a?.armor)}`], ['Max. LP', `+${T.hp}${mehr(T.hp, a?.hp)}`], ['Fassungen', String(T.slots.length)]]) : el('span.text', { text: T.desc }),
      twin ? el('span.tipp', { text: p.weapons.length >= p.weaponSlots ? 'Verschmilzt sofort' : 'Passt zum Verschmelzen' }) : voll ? el('span.tipp.nein', { text: 'Kein Platz frei' }) : o.kind === 'armor' && a ? el('span.tipp', { text: 'Ersetzt deine Rüstung' }) : null);
  };
  return el('div.lohnwahl', null, el('p.lohntext', null, el('b', { text: B.besser ? 'Beute vom Boss: nimm dir eins' : 'Nimm dir eins davon' }), ' oder den Punkt.'), el('div.loehne', null, B.wahl.map(karte)),
    btn([el('span.punkte.gross', { text: '+1' }), 'Lieber ein zweiter Verzauberungspunkt'], (e, b) => { b.disabled = true; folge([76, 83, 88], { step: 0.07 }); tab = p.laden ? 'laden' : 'waffen'; C.cmd({ t: 'wahl', i: -1 }); }, 'breit zweit punktwahl'));
}
function fassung(p, target, uid, s, i, kind) {
  if (s.chosen) { const e = ENCHANTS[s.chosen], c = enchCost(s.level), max = s.level >= 3 || s.fixed; return el('div.fassung', { style: { '--t': e.color } }, el('div', null, el('b', null, e.name, ' ', el('span.stufe', { text: 'I'.repeat(s.level) })), el('small', { text: enchDesc(s.chosen, s.level) }), max ? null : el('small.vor', { text: 'Nächste Stufe: ' + enchDesc(s.chosen, s.level + 1) })), max ? el('span.voll', { text: s.fixed ? 'Fest' : 'Höchste Stufe' }) : btn([`Stufe ${s.level + 1}`, el('span.punkte', { text: c })], () => { folge([76, 83], { step: 0.07 }); C.cmd({ t: 'ench', target, uid, slot: i }); }, 'klein', { disabled: p.enchPoints < c })); }
  return el('div.fassung.leer', null, el('p', { text: `${i + 1}. Fassung: eine Verzauberung wählen` }), el('div.wahl', null, (s.options || []).map((id, k) => { const e = ENCHANTS[id]; return el('button.zauber', { type: 'button', style: { '--t': e.color }, disabled: p.enchPoints < enchCost(0), on: { click: () => { ton('zauber', { g: 0.6 }); folge([72, 79, 84], { step: 0.06 }); C.cmd({ t: 'ench', target, uid, slot: i, pick: k }); } } }, el('b', { text: e.name }), el('small', { text: enchDesc(id, 1) })); })));
}
function ausruestung(p) {
  const w = p.weapons.find((x) => x.uid === sel) || p.weapons[0]; if (w) sel = w.uid; const d = w && WEAPONS[w.id], mate = w && p.weapons.find((x) => x !== w && x.id === w.id), up = d && upgradeOf(d), leer = Math.max(0, p.weaponSlots - p.weapons.length), k = `v${w?.uid}`;
  return el('div.ausr', null,
    el('div.plaetze', { role: 'tablist', 'aria-label': 'Deine Waffen' }, p.weapons.map((x) => { const D = WEAPONS[x.id], paar = p.weapons.some((y) => y !== x && y.id === x.id) && upgradeOf(D), frei = p.enchPoints > 0 && x.slots.some((s) => !s.chosen); return el('button.platz' + (x === w ? '.an' : ''), { type: 'button', role: 'tab', 'aria-selected': x === w, 'aria-label': D.name, style: { '--t': TIER_COLORS[D.tier] }, on: { click: () => { sel = x.uid; sure = null; ton('schmiede', { g: 0.35 }); draw(true); } } }, bild('w_' + D.family, 52), paar ? el('span.marke.paar', { text: '2×' }) : frei ? el('span.marke', { text: '✦' }) : null); }), Array.from({ length: leer }, () => el('span.platz.frei', { 'aria-label': 'Freier Platz' }))),
    w ? el('div.detail', { style: { '--t': TIER_COLORS[d.tier] } }, el('header', null, bild('w_' + d.family, 76), el('div', null, el('h3', { text: d.name }), el('p.art', { text: `${TIER_NAMES[d.tier]} · ${typ[d.pattern]} · ${CLASSES[d.cls].name}` }), el('p.text', { text: d.desc }))),
      mate && up ? btn([`Verschmelzen zu „${up.name}“`], () => { ton('schmiede'); folge([67, 72, 76, 84], { step: 0.07 }); sel = null; C.cmd({ t: 'merge', a: w.uid, b: mate.uid }); }, 'breit gold') : null,
      el('div.titel2', null, el('h4', { text: 'Verzauberungen' }), el('span.punkte.gross', { title: 'Verzauberungspunkte', text: p.enchPoints })), w.slots.map((s, i) => fassung(p, 'w', w.uid, s, i)), /* die Werte erst danach: Auf dem Handy lagen die Verzauberungen sonst halb unter dem Rand */
      tabelle([...zeilen(d), ['Besiegt', String(w.kills)], ['Schaden gesamt', w.damage.toLocaleString('de-DE')]]),
      p.weapons.length > 1 ? btn(sure === k ? 'Wirklich verkaufen?' : [`Verkaufen für`, muenze(Math.round(priceWith(d.sell, p.scaleWave) * 0.8))], () => { if (sure === k) { sure = null; sel = null; ton('kauf'); C.cmd({ t: 'sellw', uid: w.uid }); } else { sure = k; draw(true); setTimeout(() => { if (sure === k) { sure = null; if (offen('lager')) draw(true); } }, 2600); } }, 'breit still' + (sure === k ? ' rot' : '')) : null) : null,
    el('h4', { text: `Artefakte ${p.artifacts.length} von ${p.artifactSlots}` }), el('div.reihe', null, p.artifacts.map((a) => el('div.ding', { style: { '--t': ARTIFACTS[a.id].color } }, bild('a_' + a.id, 48), el('div', null, el('b', { text: ARTIFACTS[a.id].name }), el('small', { text: ARTIFACTS[a.id].desc }))))),
    el('h4', { text: 'Rüstung' }), p.armor ? el('div.detail', { style: { '--t': TIER_COLORS[p.armor.tier] } }, el('header', null, bild(emo('🛡️'), 56), el('div', null, el('h3', { text: p.armor.name }), el('p.art', { text: `+${p.armor.armor} Panzerung · +${p.armor.hp} LP` }))), p.armor.slots.map((s, i) => fassung(p, 'a', 0, s, i))) : el('p.leerhin', { text: 'Noch keine Rüstung. In Truhen und bei den Belohnungen findest du welche.' }),
    p.items.length ? [el('h4', { text: 'Gegenstände' }), el('div.kleinkram', null, p.items.map((x) => { const I = ITEMS[x.id]; return el('span.krams', { title: `${I.name}: ${itemStatLines(I).map((l) => l.label + ' ' + l.text).join(', ')}` }, bild(emo(I.icon), 38), x.count > 1 ? el('b', { text: '×' + x.count }) : null); }))] : null);
}
function werte(p) {
  const keys = ['maxHp', 'hpRegen', 'armor', 'dodge', 'speed', 'dmgAll', 'dmgMelee', 'dmgRanged', 'dmgElem', 'attackSpeed', 'crit', 'critDmg', 'range', 'lifesteal', 'luck', 'harvesting', 'pickupRange', 'engineering', 'thorns'];
  return el('div.stats', null, p.classSteps.length ? el('div.klassen', null, p.classSteps.map((c) => el('div.klasse', { style: { '--t': CLASSES[c.cls].color } }, el('b', { text: `${CLASSES[c.cls].name} ×${c.count}` }), el('small', { text: c.text || `Ab ${c.next.at}: ${c.next.text}` })))) : null, el('dl.werte.gross', null, keys.map((k) => { const v = p.stats[k] || 0, l = k === 'maxHp' ? { text: String(v), good: true } : statLine(k, v); return el('div' + (k === 'maxHp' || !v ? '' : l.good ? '.gut' : '.schlecht'), null, el('dt', { text: STAT_LABELS[k] }), el('dd', { text: k !== 'maxHp' && !v ? '0' : l.text.replace('-', '−') })); })));
}

function draw(force) {
  const p = C.priv(); if (!p) return; if (!p.weapons.some((w) => w.uid === sel)) sel = p.weapons[0]?.uid ?? null;
  // Erster Reiter: solange die Belohnung offen ist sie, danach der Händler, falls er da ist. Passt der gemerkte Reiter nicht mehr, den richtigen nehmen.
  const vorn = p.belohnung ? 'lohn' : p.laden ? 'laden' : null; if (!tab || ((tab === 'lohn' || tab === 'laden') && tab !== vorn)) tab = vorn || 'waffen';
  const others = C.others(), los = p.ready && !p.belohnung && others.some((o) => !o.ready) && C.los?.(), k = [p.priv, tab, sel, sure, !!los, others.map((o) => +o.ready).join('')].join('|'); if (!force && offen('lager') && (k === key || fingerLiegt())) return; key = k; // das erste Zeichnen wartet nie auf den Finger, sonst kämen die Karten vor dem Lager
  const e = C.ebene(), R = raumVon(e + 1), warten = p.ready && !p.belohnung && others.length > 1, neu = p.weapons.some((a, i) => p.weapons.some((b, j) => i < j && a.id === b.id && upgradeOf(WEAPONS[a.id]))) || (p.enchPoints > 0 && [...p.weapons, ...(p.armor ? [p.armor] : [])].some((w) => w.slots.some((s) => !s.fixed && (!s.chosen || (s.level < 3 && p.enchPoints >= enchCost(s.level))))));
  const T = [vorn === 'lohn' ? ['lohn', 'Belohnung'] : vorn ? ['laden', 'Händler'] : null, ['waffen', 'Ausrüstung'], ['werte', 'Werte']].filter(Boolean), zeig = (id) => { tab = id; ton('blatt', { g: 0.5 }); draw(true); };
  const weiter = p.belohnung ? (tab === 'lohn' && !matchMedia('(min-width:900px) and (min-height:481px)').matches ? /* wie in stil.css: nur dort stehen alle Spalten nebeneinander */ el('p.erst', { text: 'Tipp an, was du haben willst' }) : btn('Zuerst die Belohnung', () => zeig('lohn'), 'gross gelb erst'))
    : btn(warten ? (others.some((o) => !o.ready) ? `Warte auf ${others.filter((o) => !o.ready).length} …` : 'Gleich geht’s los …') : R.boss ? (R.boss === 'kartoffelkoenig' ? 'Hoch zum König!' : 'Hoch zum Boss!') : 'Weiter nach oben', () => { ton('tor'); C.cmd({ t: 'ready', v: !p.ready }); }, 'gross ' + (warten ? 'still' : 'gelb'));
  schirm('lager', el('div.blatt' + (vorn ? '' : '.zwei-sp'), null,
    el('header.kopf', null, el('div', null, el('h2', { text: `Ebene ${e} geschafft` }), el('p', null, R.boss ? el('b.warn', { text: `Als Nächstes: ${BOSSES[R.boss].name}` }) : `Als Nächstes: Ebene ${e + 1} von ${EBENEN}, ${R.name}`)), el('div.rechts', null, muenze(p.knollen, 'gross'), el('span.uhr', { hidden: !C.timed() }), iconBtn('turm', 'Turmkarte', () => C.karte()), iconBtn('pause', 'Pause', () => C.pause()))),
    el('nav.tabs', { role: 'tablist', style: { '--n': T.length } }, T.map(([id, t]) => el('button', { type: 'button', role: 'tab', 'aria-selected': tab === id, class: tab === id ? 'an' : '', on: { click: () => { if (tab === id) { $('.lager .roll').scrollTo({ top: 0, behavior: 'smooth' }); return; } zeig(id); } } }, t, id === 'waffen' && neu ? el('i.punkt', { 'aria-label': 'Hier gibt es etwas zu tun' }) : null))),
    el('div.roll', { 'data-tab': tab }, vorn === 'lohn' ? el('div.sp.lohn-sp', null, belohnung(p)) : vorn ? el('div.sp.laden-sp', null, laden(p)) : null, el('div.sp.waffen-sp', null, ausruestung(p)), el('div.sp.werte-sp', null, werte(p))),
    el('footer', null, others.length > 1 ? el('div.bereit', null, others.map((o) => el('span' + (o.ready ? '.ja' : ''), { text: o.name }))) : null, weiter, /* ohne Timer: Schläft jemand ein, kommt der Gastgeber trotzdem weiter */ los ? btn('Ohne die anderen weiter', () => frage('Ohne die anderen weiter?', 'Was bei ihnen noch offen ist, entscheidet das Spiel.', 'Weiter', los), 'still los') : null)), { unter: true });
  $('.lager').dataset.tab = tab;
}

function karten(p) {
  const ab = performance.now() + 300, ids = p.levelChoices; schirm('karten', el('div.mitte', null, el('p.stufe-hoch', { text: p.pendingLevels > 1 ? `Noch ${p.pendingLevels} Aufstiege` : `Stufe ${p.level}` }), el('h2', { text: 'Such dir etwas aus' }), el('div.karten', null, ids.map((id, i) => { const c = LEVEL_CARDS.find((x) => x.id === id), t = c.tier | 0; return el('button.karte.t' + t, { type: 'button', style: { '--t': TIER_COLORS[Math.min(3, t)], '--i': i }, on: { click: (e) => { if (e.currentTarget.disabled || performance.now() < ab) return; /* noch vom Kampf am Tippen */ e.currentTarget.disabled = true; folge([72, 76, 79, 84], { step: 0.05 }); C.cmd({ t: 'card', i }); } } }, bild(emo(c.icon), 68), el('b', { text: c.name }), tabelle(itemStatLines(c).map((l) => [l.label, l.text.replace('-', '−'), l.good ? 'gut' : 'schlecht']))); }))), { over: true });
}
function fund(p) {
  const g = p.gear, a = p.armor, z = (x) => tabelle([['Panzerung', '+' + x.armor], ['Max. LP', '+' + x.hp], ['Fassungen', String(x.slots.length)]]); schirm('fund', el('div.mitte', null, el('p.stufe-hoch', { text: C.others().length > 1 ? 'Für alle gefunden' : 'Gefunden' }), el('h2', { text: weich(g.name) }), g.flavor ? el('p.text', { text: g.flavor }) : null, el('div.vergleich', null, el('div.karte', { style: { '--t': TIER_COLORS[g.tier] } }, el('small', { text: 'Neu' }), bild(emo('🛡️'), 64), z(g)), a ? el('div.karte.alt', { style: { '--t': TIER_COLORS[a.tier] } }, el('small', { text: 'Jetzt an' }), bild(emo('🛡️'), 64), z(a)) : null), el('div.zwei', null, btn([`Verwerten`, muenze('+' + (4 + g.tier * 8))], () => { ton('kauf'); C.cmd({ t: 'gear', take: false }); }, 'still'), btn('Anlegen', () => { ton('schmiede'); C.cmd({ t: 'gear', take: true }); }, 'gelb'))), { over: true });
}

let modal = '';
export function lager(ctrl, force) {
  C = ctrl; const p = C.priv(); if (!p) return; draw(force); const m = p.levelChoices ? 'karten' + p.levelChoices.join() + p.pendingLevels : p.gear ? 'fund' + p.gear.uid : '';
  // „sichtbar“ statt „offen“: liegt das Fenster aus irgendeinem Grund verdeckt, kommt es wieder nach vorn. Ohne die Wahl geht es nicht weiter.
  if (m !== modal || (m && !sichtbar('karten') && !sichtbar('fund'))) { modal = m; zuModal(); if (p.levelChoices) karten(p); else if (p.gear) fund(p); }
}
const zuModal = () => { while (offen('karten')) zu('karten'); while (offen('fund')) zu('fund'); };
export function lagerZu() { modal = ''; zuModal(); while (offen('lager')) zu('lager'); }
export function lagerUhr(t) { const u = $('.lager .uhr'); if (u) { u.hidden = !C.timed(); u.textContent = `${Math.max(0, Math.ceil(t))} s`; u.classList.toggle('eilig', t < 15); } }
