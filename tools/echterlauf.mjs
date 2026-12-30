// Ein ganzer Aufstieg ohne jede Abkürzung: alle Menü-Eingaben sind echte Tipps, gelaufen wird mit echtem Stick bzw. echten Tasten.
//   node tools/echterlauf.mjs --ansicht=hoch|quer|pc --modus=kaempfen|ueberleben [--bots=0] [--diff=0] [--versuche=3] [--q=low] [--fotos=1] [--url=…]
// Der Steuer-Bot liest nur, was auf dem Feld liegt (PDN.rat), und schickt Richtung, Rolle und Artefakt als Touch- oder Tastenereignis. Nichts wird hochgesetzt.
import { browser, seite, sleep, arg, frei } from './bild.mjs'; import { Finger, Steuer, stand, bis, losgehen, rat, zwischenstopp } from './echt.mjs'; import fs from 'node:fs';
const v = arg('ansicht', 'hoch'), modus = arg('modus', 'kaempfen'), bots = +arg('bots', '0'), diff = +arg('diff', '0'), out = `build/shots/echt-${v}-${modus}`; fs.mkdirSync(out, { recursive: true }); const b = await browser(); let bad = 0, sieg = false;
try {
  for (let n = 1; n <= +arg('versuche', '3') && !sieg && !bad; n++) {
    const p = await seite(b, v, arg('url', 'http://localhost:3100') + '/?q=' + arg('q', 'low')), f = new Finger(p, v !== 'pc'), s = new Steuer(p, f, v), t0 = Date.now(), foto = (name) => (arg('fotos', '1') === '1' ? p.screenshot({ path: `${out}/${n}-${name}.png` }).catch(() => {}) : null); await sleep(600);
    const g = await losgehen(p, f, { modus: modus === 'kaempfen' ? 'Kämpfen' : 'Überleben', bots, diff: ['Spaziergang', 'Ernst'][diff] }); if (g) throw new Error(g);
    let ebene = 0, tE = Date.now(), bilder = [], minF = 99, karte = false; const zeiten = [];
    for (;;) {
      const z = await stand(p); if (/ende/.test(z.schirme)) break; if (Date.now() - t0 > 2700000) { bad++; console.log('  ✘ kein Ende nach 45 min', JSON.stringify(z)); break; }
      if (z.phase === 'camp') {
        await s.setz(null); zeiten.push(Math.round((Date.now() - tE) / 1000)); if (!await bis(p, () => document.querySelector('.schirm.lager'), 8000)) { bad++; console.log('  ✘ Zwischenstopp öffnet nicht', JSON.stringify(await stand(p))); break; } await sleep(350);
        const k0 = f.tipps || 0, c0 = Date.now(), r = await zwischenstopp(p, f, { pc: v === 'pc', foto: (w) => foto(`${String(z.ebene).padStart(2, '0')}-${w}`) }); if (r || !await bis(p, (e) => PDN.W?.ebene > e && PDN.W.phase === 'wave', 12000, z.ebene)) { bad++; console.log(`  ✘ HÄNGER nach Ebene ${z.ebene}: ${r || 'Knopf wirkt nicht'}`, JSON.stringify(await stand(p))); await foto('haenger'); break; }
        console.log(`  ✔ Ebene ${z.ebene} geschafft (${zeiten.at(-1)} s im Raum, LP ${Math.round(z.hp)}), Zwischenstopp ${(f.tipps || 0) - k0} Tipps in ${Math.round((Date.now() - c0) / 1000)} s`); tE = Date.now(); continue;
      }
      if (z.phase === 'wave') {
        if (z.ebene !== ebene) { ebene = z.ebene; karte = false; bilder = [['karte', 1300], ['ankunft', 3100], ['kampf', 14000], ['kampf2', 30000]].map(([w, ms]) => [w, Date.now() + ms]); } if (z.aufzug === 'da' && !karte) { karte = true; await foto(`${String(ebene).padStart(2, '0')}-aufzug`); }
        if (bilder.length && Date.now() > bilder[0][1]) { await foto(`${String(ebene).padStart(2, '0')}-${bilder.shift()[0]}`); minF = Math.min(minF, await p.evaluate(() => PDN.V.pace.fps)); } await s.setz(await rat(p)); await sleep(40);
      } else { await s.setz(null); await sleep(200); }
    }
    await sleep(600); const titel = await p.evaluate(() => document.querySelector('.ende h2')?.textContent || ''), text = await p.evaluate(() => document.querySelector('.ende .text')?.textContent || ''); sieg = /frei/.test(titel); await foto('ende');
    console.log(`${sieg ? '✔ SIEG' : '– verloren'} (${v}, ${modus}, ${bots} Bots, Schwierigkeit ${diff}, Versuch ${n}): „${titel}“ ${text} Menü-Tipps ${f.tipps || 0}, Rollen und Artefakte ${s.tipps}, ${Math.round((Date.now() - t0) / 1000)} s, langsamste gemessene Bildrate ${minF.toFixed(0)}, Konsolenfehler ${p.errs.length} ${p.errs[0] || ''}, frei ${frei()} MB`); if (p.errs.length) bad++;
    if (!bad) { const h = await f.tipp('.ende .knopf', 'Zum Menü'); if (h || !await bis(p, () => document.querySelector('.schirm.start'))) { bad++; console.log('  ✘ Endschirm → Menü', h); } } await p.browserContext().close();
  }
} catch (e) { bad++; console.log('  ✘ Abbruch', e.message); } finally { await b.close(); } console.log(bad ? `${bad} Fehler` : sieg ? 'ganzer Aufstieg ohne Hänger' : 'kein Hänger, aber auch kein Sieg'); process.exit(bad ? 1 : sieg ? 0 : 2);
