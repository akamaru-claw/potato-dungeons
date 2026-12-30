// Echte Eingaben für die Browserprüfungen: Tippen, Klicken, Ziehen an Bildschirmkoordinaten.
//
// Lehre vom 23.12.2026: element.click() und PDN.lager().cmd() treffen auch verdeckte und unsichtbare Knöpfe.
// Hier gilt ein Knopf nur dann als getippt, wenn er im Bild liegt, obenauf ist und nicht gesperrt ist.
import { sleep } from './bild.mjs';

/** Wo ist der Knopf, und käme ein Finger dort an? sel = CSS, text = Teil von Beschriftung oder aria-label. */
export const ort = (p, sel, text = '') => p.evaluate((sel, text) => {
  const name = (e) => `${e.getAttribute('aria-label') || ''} ${e.textContent}`;
  const alle = [...document.querySelectorAll(sel)].filter((e) => (!text || name(e).includes(text)) && !e.closest('.drunter') && e.getClientRects().length);
  if (!alle.length) return { fehlt: true };
  let erste = null;
  for (const e of alle) {
    const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, t = document.elementFromPoint(x, y);
    const o = { x, y, w: r.width, h: r.height, name: name(e).trim().slice(0, 40), gesperrt: !!e.disabled, sichtbar: x >= 0 && y >= 0 && x <= innerWidth && y <= innerHeight && getComputedStyle(e).visibility !== 'hidden', trifft: !!t && (t === e || e.contains(t)), darueber: t && !e.contains(t) ? `${t.tagName}.${t.className}` : '' };
    const roll = e.closest('.sp,.roll'); if (roll) { const q = [...(function* (n) { for (; n; n = n.parentElement) yield n; })(e)].find((n) => n.scrollHeight > n.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(n).overflowY)); if (q) { const z = q.getBoundingClientRect(); o.roll = { x: z.x + z.width / 2, y: z.y + z.height / 2, oben: z.top, unten: z.bottom, links: z.left, breit: z.width }; } }
    if (o.sichtbar && o.trifft && !o.gesperrt) return o;
    erste = erste || o;
  }
  return erste;
}, sel, text);

export class Finger {
  constructor(p, touch) { this.p = p; this.touch = touch; this.log = []; }
  async cdp() { return (this._c = this._c || await this.p.createCDPSession()); }
  /** Finger an eine Stelle setzen und wieder heben, mit natürlicher Haltedauer. */
  async stelle(x, y, halten = 60) {
    if (!this.touch) { await this.p.mouse.move(x, y); await this.p.mouse.down(); await sleep(halten); await this.p.mouse.up(); return; }
    const c = await this.cdp(); await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] }); await sleep(halten); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
  /** Liste mit Finger oder Mausrad verschieben. dy > 0 = nach unten blättern. */
  async rollen(x, y, dy) {
    if (!this.touch) { await this.p.mouse.move(x, y); await this.p.mouse.wheel({ deltaY: dy }); await sleep(260); return; }
    const c = await this.cdp(), n = 8; await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
    for (let i = 1; i <= n; i++) { await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - (dy * i) / n, id: 1 }] }); await sleep(16); }
    await sleep(80); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(320);
  }
  /** Knopf suchen, bei Bedarf hinblättern, tippen. Liefert '' oder den Grund, warum es nicht ging. */
  async tipp(sel, text = '', { warten = 1500 } = {}) {
    const bis = Date.now() + warten; let o;
    for (;;) {
      o = await ort(this.p, sel, text);
      if (!o.fehlt && !o.gesperrt && o.roll && (o.y - o.h / 2 < o.roll.oben || o.y + o.h / 2 > o.roll.unten)) {
        const hoch = (o.roll.unten - o.roll.oben) * 0.6, dy = Math.max(-hoch, Math.min(hoch, o.y - (o.roll.oben + o.roll.unten) / 2)); if (Math.abs(dy) > 12) { await this.rollen(o.roll.x, o.roll.y + dy / 2, dy); const n = await ort(this.p, sel, text); if (n.sichtbar && n.trifft) { o = n; break; } if (Date.now() < bis + 4000) continue; }
      }
      if (o.sichtbar && o.trifft && !o.gesperrt) break;
      if (Date.now() > bis) { const grund = o.fehlt ? 'nicht da' : o.gesperrt ? 'gesperrt' : !o.sichtbar ? 'außerhalb des Bildes' : `verdeckt von ${o.darueber}`; this.log.push(`${sel} „${text}“ ${grund}`); return grund; }
      await sleep(80);
    }
    await this.stelle(o.x, o.y); return '';
  }
  /** Zurück-Taste des Handys bzw. des Browsers. */
  async zurueck() { const c = await this.cdp(), h = await c.send('Page.getNavigationHistory'); if (h.currentIndex <= 0) return false; await this.p.evaluate(() => { history.back(); }); await sleep(250); return true; }
}

/** Stand des Spiels, nur lesend. */
export const stand = (p) => p.evaluate(() => { const h = window.PDN?.net?.latest?.head, W = window.PDN?.W, me = W?.players[0]; return { modus: PDN.mode, spiel: W?.modus ?? (h ? ['kaempfen', 'ueberleben'][h.mo] : ''), phase: h?.ph ?? W?.phase ?? '', ebene: h?.eb ?? W?.ebene ?? 0, aufzug: W?.lift.z ?? '', geschafft: h ? !!h.gs : !!W?.geschafft, pause: PDN.paused, schirme: [...document.querySelectorAll('.schirm:not(.drunter)')].map((s) => s.classList[1]).join('+'), reiter: document.querySelector('.schirm.lager')?.dataset.tab || '', knollen: me ? Math.floor(me.knollen) : null, hp: me?.hp, bereit: me?.ready, url: location.href }; });
export const bis = (p, fn, ms = 6000, ...a) => p.waitForFunction(fn, { timeout: ms, polling: 60 }, ...a).then(() => true, () => false);
export const imKampf = () => (PDN.net?.latest?.head.ph ?? PDN.W?.phase) === 'wave';

/** Vom Hauptmenü in den Turm, nur mit Tipps. Liefert '' oder woran es lag. */
export async function losgehen(p, f, { modus = 'Kämpfen', bots = 0, diff = 'Spaziergang' } = {}) {
  const alt = !(await ort(p, '.start .knopf', 'Weiterspielen')).fehlt, W = { warten: 5000 };
  for (const [sel, text] of [['.start .knopf', alt ? 'Neuer Aufstieg' : 'Spielen'], ['.modkarte', modus], ['.wahl .segment button', diff], ['.wahl .segment button', String(bots)], ['.wahl .knopf', 'Ab in den Turm']]) { const g = await f.tipp(sel, text, W); if (g) return `${text}: ${g}`; await sleep(320); }
  if (alt) { const g = await f.tipp('.frage .knopf', 'Neu starten', W); if (g) return g; } return (await bis(p, () => PDN.W?.phase === 'wave')) ? '' : 'Aufstieg startet nicht';
}

/** Laufen über echte Ereignisse: Stick mit dem Finger oder Tasten. r = { x, y, roll, art } oder null zum Loslassen. */
export class Steuer {
  constructor(p, f, ansicht) { this.p = p; this.f = f; this.v = ansicht; this.touch = f.touch; this.tasten = new Set(); this.an = false; this.tipps = 0; }
  async setz(r) {
    if (!this.touch) { const soll = new Set(); if (r) { if (r.x > 0.35) soll.add('KeyD'); if (r.x < -0.35) soll.add('KeyA'); if (r.y > 0.35) soll.add('KeyS'); if (r.y < -0.35) soll.add('KeyW'); } for (const k of [...this.tasten]) if (!soll.has(k)) { await this.p.keyboard.up(k); this.tasten.delete(k); } for (const k of soll) if (!this.tasten.has(k)) { await this.p.keyboard.down(k); this.tasten.add(k); } if (r?.roll) await this.p.keyboard.press('Space'); if (r?.art >= 0) await this.p.keyboard.press('Digit' + (r.art + 1)); return; }
    const c = await this.f.cdp(), T = (type, touchPoints) => c.send('Input.dispatchTouchEvent', { type, touchPoints }), o = this.v === 'hoch' || this.v === 'klein' ? [120, this.v === 'klein' ? 480 : 620] : [150, 260];
    if (!r) { if (this.an) await T('touchEnd', []); this.an = false; return; } const pt = { x: o[0] + r.x * 48, y: o[1] + r.y * 48, id: 1 }; if (!this.an) { await T('touchStart', [{ x: o[0], y: o[1], id: 1 }]); this.an = true; } await T('touchMove', [pt]);
    for (const [ja, sel] of [[r.roll, '.rolle'], [r.art >= 0, `.arts button:nth-child(${r.art + 1})`]]) if (ja) { const k = await ort(this.p, sel); if (k.trifft) { const zwei = { x: k.x, y: k.y, id: 2 }; await T('touchStart', [pt, zwei]); await sleep(30); await T('touchEnd', [zwei]); this.tipps++; /* „touchEnd“ hebt genau die genannten Finger. Bis 25.12.2026 stand hier der Stick-Finger: Danach saß die Stickmitte falsch und der Bot lief nach jeder Rolle schief. */ } }
  }
}
/** Rat des Bots: nur gelesen, daraus werden echte Berührungen. */
export const rat = (p) => p.evaluate(() => { const r = PDN.rat(); if (!r) return null; const l = Math.hypot(r.mx, r.my); return { x: l > 0.12 ? r.mx / l : 0, y: l > 0.12 ? r.my / l : 0, roll: r.roll, art: r.art.findIndex(Boolean) }; });
/** Ist die Ebene geschafft, mit Stick oder Tasten zum Aufzug laufen, bis der Zwischenstopp (oder das Ende) da ist. */
export async function zumAufzug(p, s, ms = 45000) { const bisT = Date.now() + ms; while (Date.now() < bisT) { const z = await stand(p); if (z.phase !== 'wave' || z.pause) { await s.setz(null); return z.phase !== 'wave'; } await s.setz(await rat(p)); await sleep(45); } await s.setz(null); return false; }

/** Den Zwischenstopp durchgehen wie ein Mensch: Karten, Fund, Belohnung, ausrüsten, einkaufen, weiter. Nur über Sichtbares und Antippbares. Liefert '' oder den Grund. */
export async function zwischenstopp(p, f, { kaufen = true, pc = false, foto = null } = {}) {
  const t = async (sel, text = '', o = { warten: 350 }) => { const g = await f.tipp(sel, text, o); if (!g) { f.tipps = (f.tipps || 0) + 1; await sleep(220); } return !g; }, reiter = async (n) => pc || t('.tabs button', n, { warten: 1500 });
  for (let i = 0; i < 30; i++) { const s = (await stand(p)).schirme; if (/karten/.test(s)) { if (!await t('button.karte', '', { warten: 2500 })) return 'Karte nicht antippbar: ' + f.log.at(-1); } else if (/fund/.test(s)) { if (!await t('.fund .knopf', 'Anlegen', { warten: 2500 })) return 'Fund nicht antippbar: ' + f.log.at(-1); } else break; await sleep(320); }
  if (!(await ort(p, '.lohnwahl', '')).fehlt) { await foto?.('belohnung'); if (kaufen ? !await t('.lohn:not([disabled])', '', { warten: 3000 }) && !await t('.punktwahl', '', { warten: 1500 }) : !await t('.punktwahl', '', { warten: 3000 })) return 'Belohnung nicht antippbar: ' + f.log.at(-1); if (!await bis(p, () => !document.querySelector('.lohnwahl'), 4000)) return 'Belohnung bleibt offen'; }
  if (kaufen) {
    if (!(await ort(p, '.laden', '')).fehlt || await t('.tabs button', 'Händler', { warten: 200 })) { await foto?.('haendler'); for (let i = 0; i < 6; i++) if (!await t('.ware .preis:not([disabled])')) break; if (await p.evaluate(() => (PDN.W?.players[0].knollen || 0) > 120)) { if (await t('.laden .zweit', 'Neue Ware')) for (let i = 0; i < 4; i++) if (!await t('.ware .preis:not([disabled])')) break; } }
    await reiter('Ausrüstung'); const ich = (fn) => p.evaluate(fn);
    for (let i = 0; i < 3; i++) { const n = await ich(() => { const w = PDN.lager().priv().weapons; return w.findIndex((a, i) => a.id.slice(-1) < '4' && w.some((b, j) => j !== i && b.id === a.id)); }); if (n < 0) break; await t(`.platz:nth-child(${n + 1})`); if (!await t('.detail .knopf', 'Verschmelzen')) break; }
    for (let i = 0; i < 6; i++) { const n = await ich(() => { const q = PDN.lager().priv(); return q.enchPoints > 0 ? q.weapons.findIndex((w) => w.slots.some((s) => !s.chosen || (s.level < 3 && q.enchPoints > s.level))) : -1; }); if (n < 0) break; await t(`.platz:nth-child(${n + 1})`); if (!await t('.waffen-sp .detail .zauber:not([disabled])') && !await t('.waffen-sp .detail .fassung .knopf:not([disabled])')) return 'Verzaubern geht nicht, obwohl Punkte da sind: ' + f.log.at(-1); }
  }
  if (await t('.lager footer .knopf', '', { warten: 3500 })) return ''; return 'Weiter-Knopf nicht antippbar: ' + f.log.at(-1);
}
