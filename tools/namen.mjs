// Passt jeder Name auf seine Karte? Alle Waffen, Gegenstände, Artefakte und Rüstungen als Belohnung, in jedem Format.
//   node tools/namen.mjs [--ansicht=klein,hoch,quer,querbreit,pc] [--url=…]
// Gemessen wird der gezeichnete Text (Range), nicht der Kasten: Ein Name darf weder aus der Karte ragen noch in die Werte laufen.
import { browser, seite, sleep, arg } from './bild.mjs'; import { Finger, bis, losgehen } from './echt.mjs'; import fs from 'node:fs';
import { WEAPONS } from '../shared/data/weapons.js'; import { ITEMS } from '../shared/data/items.js'; import { ARTIFACTS } from '../shared/data/artifacts.js';
const base = arg('url', 'http://localhost:3100'), out = 'build/shots/namen'; fs.mkdirSync(out, { recursive: true }); const b = await browser(); let bad = 0, n = 0;
const alles = [...Object.keys(WEAPONS).map((id) => ({ kind: 'weapon', id })), ...Object.keys(ITEMS).map((id) => ({ kind: 'item', id })), ...Object.keys(ARTIFACTS).map((id) => ({ kind: 'artifact', id }))];
try {
  for (const v of arg('ansicht', 'klein,hoch,quer,querbreit,pc').split(',')) {
    const p = await seite(b, v, base + '/?q=low'), f = new Finger(p, v !== 'pc'); await sleep(400); const g = await losgehen(p, f, {}); if (g) { bad++; console.log('  ✘', v, g); continue; }
    await p.evaluate(() => PDN_TEST({ ende: 'ganz', auto: false })); if (!await bis(p, () => document.querySelector('.lohnwahl'), 9000)) { bad++; console.log('  ✘', v, 'keine Belohnung'); continue; }
    const zuViel = []; for (let i = 0; i < alles.length; i += 5) {
      const r = await p.evaluate(async (w) => {
        const q = PDN.W.players[0]; q.belohnung.wahl = w; q.priv = (q.priv || 0) + 1; for (let k = 0; k < 4; k++) await new Promise((r) => requestAnimationFrame(r));
        const text = (e) => { const R = document.createRange(); R.selectNodeContents(e); return R.getBoundingClientRect(); };
        return [...document.querySelectorAll('.lohn')].map((k) => { const K = k.getBoundingClientRect(), name = k.querySelector('.was b'), N = text(name), A = text(k.querySelector('.art')), W = k.querySelector('.werte')?.getBoundingClientRect(), T = k.querySelector('.tipp'), rechts = Math.max(N.right, A.right, T ? text(T).right : 0), grenze = W ? W.left : K.right - 6; const enge = [...k.querySelectorAll('.werte div')].filter((d) => { const a = text(d.children[0]), z = text(d.children[1]); return a.right > z.left + 0.5 && a.bottom > z.top + 2 && z.bottom > a.top + 2; }).length; return { name: name.textContent.replaceAll('\u00AD', ''), drueber: Math.round((rechts - grenze) * 10) / 10, unten: Math.round((Math.max(N.bottom, W?.bottom || 0) - K.bottom) * 10) / 10, enge }; });
      }, alles.slice(i, i + 5));
      n += r.length; if (r.length !== alles.slice(i, i + 5).length) zuViel.push(`nur ${r.length} Karten gezeichnet`); for (const x of r) if (x.drueber > 0.5 || x.unten > 0.5 || x.enge) zuViel.push(`${x.name}: ${x.drueber > 0.5 ? x.drueber + ' px in die Werte ' : ''}${x.unten > 0.5 ? x.unten + ' px unten raus ' : ''}${x.enge ? 'Wertezeile zu eng' : ''}`);
    }
    await p.evaluate((w) => { const q = PDN.W.players[0]; q.belohnung.wahl = w; q.priv++; }, ['schraubschluessel_1', 'wrench_1'].filter((id) => WEAPONS[id]).map((id) => ({ kind: 'weapon', id })).concat(Object.entries(WEAPONS).filter(([, w]) => /Schraubschl|Maschinenschl|Kartoffelstampfer|Knollenr/.test(w.name)).slice(0, 4).map(([id]) => ({ kind: 'weapon', id })))); await sleep(500); await p.screenshot({ path: `${out}/${v}.png` });
    console.log(zuViel.length ? '  ✘' : '  ✔', `${v}: ${alles.length} Namen`, zuViel.join(' | ')); bad += zuViel.length; if (p.errs.length) { bad++; console.log('  ✘', v, p.errs.slice(0, 2).join(' | ')); } await p.browserContext().close();
  }
} catch (e) { bad++; console.log('  ✘ Abbruch', e.message); } finally { await b.close(); } console.log(bad ? bad + ' Fehler' : `alle Namen passen (${n} Karten)`); process.exit(bad ? 1 : 0);
