// Verschluckter Code: Ein Zeilenkommentar mitten in einer langen Zeile schaltet alles dahinter still ab, ohne Fehlermeldung.
// Zweimal passiert (25.12.2026 die Kamerabegrenzung, 26.12.2026 der Abriss-Test der Live-Prüfung).
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import esbuild from 'esbuild';
const wurzel = path.join(import.meta.dirname, '..'), CODE = /\bawait\s+[\w$]+[.(]|=>\s*[\w$({]|\)\s*;\s*\S|\b(?:const|let)\s+[\w$[{]+.*=|[\w$\])]\s*=\s*[^=].*;/;
const dateien = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? dateien(path.join(d, e.name)) : /\.m?js$/.test(e.name) ? [path.join(d, e.name)] : []));
/** Text hinter „//“, wenn davor auf derselben Zeile schon Code steht. */
const hinterCode = (z) => { const m = /^(.*?\S.*?)\s\/\/\s(.*)$/.exec(z); return m && !/^\s*(?:\/\/|\*|\/\*)/.test(z) ? m[2] : ''; };
test('Hinter keinem Kommentar steckt verschluckter Code', () => {
  assert.ok(CODE.test(hinterCode("  ok(da, 'Abriss'); // braucht ein paar Millisekunden await p.waitForFunction(() => PDN.conn); await sleep(900);")), 'die Suche erkennt den Fall vom 26.12.2026');
  const funde = ['client/src', 'shared', 'server', 'tools', 'tests'].flatMap((d) => dateien(path.join(wurzel, d))).filter((f) => !f.endsWith('quelltext.test.js')).flatMap((f) => fs.readFileSync(f, 'utf8').split('\n').map((z, i) => [z, i + 1]).filter(([z]) => CODE.test(hinterCode(z))).map(([z, i]) => `${path.relative(wurzel, f)}:${i} … ${hinterCode(z).slice(0, 140)}`));
  assert.deepEqual(funde, []);
});

// Am 30.12.2026 stand in halle.css eine geschweifte Klammer zu viel. Der Browser ließ dann die ganze nächste Bildgrenze weg, ohne ein Wort.
test('Im Stil geht jede Klammer auf, der Bau hat nichts zu beanstanden', async () => {
  const lies = (f) => fs.readFileSync(path.join(wurzel, 'client/css', f), 'utf8'); for (const [was, css] of [['stil.css', lies('stil.css')], ['stil.css + halle.css', lies('stil.css') + lies('halle.css')]]) assert.deepEqual((await esbuild.transform(css, { loader: 'css', logLevel: 'silent' })).warnings.map((w) => `${was}: ${w.text} (${w.location?.lineText.trim().slice(0, 80)})`), []);
});
