// Baut dist/: Bündel mit esbuild, alle Dateien mit Hash im Namen, Bildbogen, Service Worker, Brotli.
//   node tools/build.mjs [--dev]
//   node tools/build.mjs --ziel spielhalle     zweites Ziel: dist-spielhalle/ für spielhalle.example.org/pd/ (Schalter __SPIELHALLE__)
import esbuild from 'esbuild';
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
const HALLE = /--ziel[= ]spielhalle\b/.test(process.argv.join(' ')), dev = process.argv.includes('--dev'), D = HALLE ? 'dist-spielhalle' : 'dist', B = 'build', Q = 'client/quelle'; fs.mkdirSync(B, { recursive: true }); fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D + '/a', { recursive: true });
const hash = (b) => crypto.createHash('sha256').update(b).digest('hex').slice(0, 8).toUpperCase(), files = {};
const put = (name, buf, dir = 'a/') => { const e = path.extname(name), p = `${dir}${name.slice(0, -e.length)}-${hash(buf)}${e}`; fs.writeFileSync(path.join(D, p), buf); files[name] = p; return p; };
// Bildbogen: eigene Waffen-/Artefaktbilder aus Blender + Gegenstandssymbole (Fluent Emoji 3D, MIT)
async function sheet() {
  const own = fs.readdirSync(Q + '/icons').filter((f) => f.endsWith('.png')).map((f) => [f.slice(0, -4), path.join(Q, 'icons', f)]); const src = ['items', 'characters'].map((f) => fs.readFileSync(`shared/data/${f}.js`, 'utf8')).join(''), dir = Q + '/symbole/';
  const em = [...new Set([...src.matchAll(/icon: '([^']+)'|I\('[a-z_]+', '[^']+', '([^']+)'/g)].map((m) => m[1] || m[2]).concat('🛡️'))]; const cp = (s) => [...s].map((c) => c.codePointAt(0).toString(16)).join('-'), list = own.slice(); const seen = new Set(); for (const e of em) { const c = cp(e.replace(/\ufe0f/g, '')); if (seen.has(c)) continue; seen.add(c); const f = [cp(e), c].map((x) => dir + x + '.webp').find((x) => fs.existsSync(x)); if (f) list.push(['e' + c, f]); else console.warn('Symbol fehlt', e); }
  const S = 128, cols = 12, rows = Math.ceil(list.length / cols); const parts = await Promise.all(list.map(async ([, f], i) => ({ input: await sharp(f).resize(S - 8, S - 8, { fit: 'contain', background: '#0000' }).png().toBuffer(), left: (i % cols) * S + 4, top: Math.floor(i / cols) * S + 4 }))); const buf = await sharp({ create: { width: cols * S, height: rows * S, channels: 4, background: '#0000' } }).composite(parts).webp({ quality: 82, alphaQuality: 85, effort: 6 }).toBuffer(); put('bilder.webp', buf); return { ids: list.map((l) => l[0]), cols, rows };
}
const bilder = await sheet();
for (const f of fs.readdirSync('client/public/a')) put(f, fs.readFileSync('client/public/a/' + f));
for (const f of fs.readdirSync(Q + '/koepfe')) put('kopf-' + f.replace('.png', '.webp'), await sharp(Q + '/koepfe/' + f).resize(168).webp({ quality: 84, alphaQuality: 88 }).toBuffer()); // Spielmarken für die Turmkarte
put('qrcode.js', fs.readFileSync('client/vendor/qrcode.js')); const f1 = put('bagel.woff2', fs.readFileSync(Q + '/bagel.woff2')), f2 = put('figtree.woff2', fs.readFileSync(Q + '/figtree.woff2'));
const icon = put('icon.png', fs.readFileSync('client/icon.png')), og = HALLE ? '' : put('teilen.jpg', fs.readFileSync('client/teilen.jpg')); // in der Spielhalle liegt das Vorschaubild bei den anderen (/og/potato.jpg)
const css = (await esbuild.transform((fs.readFileSync('client/css/stil.css', 'utf8') + (HALLE ? fs.readFileSync('client/css/halle.css', 'utf8') : '')).replaceAll('%FONT1%', '../' + f1).replaceAll('%FONT2%', '../' + f2), { loader: 'css', minify: !dev })).code, cssP = put('stil.css', Buffer.from(css));
// Das normale Ziel liest halle.js gar nicht erst ein: So kommt Bit für Bit dasselbe Bündel heraus wie vor der Spielhalle (tests/spielhalle.test.js)
const ohneHalle = { name: 'ohne-halle', setup(b) { b.onLoad({ filter: /[\\/]halle\.js$/ }, () => ({ contents: '' })); } };
const r = await esbuild.build({ plugins: HALLE ? [] : [ohneHalle], logOverride: { 'import-is-undefined': 'silent' }, entryPoints: ['client/src/main.js'], bundle: true, format: 'esm', target: 'es2022', minify: !dev, sourcemap: dev ? 'inline' : false, write: false, legalComments: 'none', metafile: true, loader: { '.js': 'js' }, define: { 'process.env.NODE_ENV': '"production"', __SPIELHALLE__: String(HALLE) } });
const jsP = put('spiel.js', Buffer.from(r.outputFiles[0].contents)); const conf = put('dateien.js', Buffer.from(`window.PDN_DATEIEN=${JSON.stringify(files)};window.PDN_BILDER=${JSON.stringify(bilder)};`));
// Die Seite der Spielhalle hat einen eigenen Kopf (Titel, Vorschau, kein noindex), alles darunter ist gleich
const seite = fs.readFileSync('client/index.html', 'utf8'), kopf = /<title>[\s\S]*?<meta name="twitter:card"[^>]*>/; if (HALLE && !kopf.test(seite)) throw new Error('Kopf der Seite nicht gefunden');
fs.writeFileSync(D + '/index.html', (HALLE ? seite.replace(kopf, () => fs.readFileSync('client/halle-kopf.html', 'utf8').trim()) : seite).replaceAll('%CSS%', cssP).replaceAll('%JS%', jsP).replaceAll('%CONF%', conf).replaceAll('%FONT1%', f1).replaceAll('%ICON%', icon).replaceAll('%OG%', og));
if (!HALLE) fs.writeFileSync(D + '/robots.txt', 'User-agent: *\nDisallow: /\n'); fs.copyFileSync('CREDITS.md', D + '/CREDITS.md'); fs.writeFileSync(D + '/manifest.webmanifest', JSON.stringify({ name: 'Potato Dungeons', short_name: 'Potato', start_url: './', scope: './', display: 'fullscreen', orientation: 'any', background_color: '#17101f', theme_color: '#17101f', lang: 'de', icons: [{ src: icon, sizes: '512x512', type: 'image/png', purpose: 'any maskable' }] }));
// Service Worker: Dateien mit Hash dauerhaft, HTML zuerst aus dem Netz. Dadurch läuft „Spielen“ auch ohne Netz.
const all = Object.values(files).filter((f) => !/teilen/.test(f)), ver = hash(Buffer.from(all.join())); if (!HALLE) fs.writeFileSync(D + '/sw.js', `const V='pdn-${ver}',A=${JSON.stringify(all)};
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(V).then(async c=>{await c.addAll(['./','manifest.webmanifest']);for(const f of A){try{if(!await caches.match(f))await c.add(f);else await c.put(f,await caches.match(f))}catch{}}}))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V&&x.startsWith('pdn-')).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/api')||u.pathname==='/ws'||e.request.headers.get('range'))return;if(u.pathname.includes('/a/'))e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)));else if(e.request.mode==='navigate')e.respondWith(fetch(e.request).then(r=>{const k=r.clone();if(r.ok)caches.open(V).then(c=>c.put('./',k));return r}).catch(()=>caches.match('./')))});
`);
// In der Spielhalle liegt er unter /pd/sw.js und gilt nur dort. Er fasst nichts außerhalb von /pd/ an und räumt nur seinen eigenen Vorrat auf („potato-…“).
// Fehlt dort etwas (der Service Worker der Spielhalle räumt nach einem Update auch auf), holt er es beim nächsten Abruf nach.
if (HALLE) fs.writeFileSync(D + '/sw.js', `const V='potato-${ver}',S=new URL('./',location.href).pathname,A=${JSON.stringify(all)};
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(V).then(async c=>{await c.addAll(['./','manifest.webmanifest']);for(const f of A){try{const r=await caches.match(f);if(r)await c.put(f,r);else await c.add(f)}catch{}}}))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V&&x.startsWith('potato-')).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||!u.pathname.startsWith(S)||u.pathname===S+'ws'||e.request.headers.get('range'))return;
if(u.pathname.startsWith(S+'a/'))e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request).then(n=>{if(n.ok&&n.status===200){const k=n.clone();e.waitUntil(caches.open(V).then(c=>c.put(e.request,k)))}return n})));
else if(e.request.mode==='navigate')e.respondWith(fetch(e.request).then(r=>{if(r.ok){const k=r.clone();e.waitUntil(caches.open(V).then(c=>c.put('./',k)))}return r}).catch(()=>caches.match('./')))});
`);
let start = 0; const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? walk(d + '/' + x.name) : [d + '/' + x.name])); const first = /index|stil|spiel|dateien|bagel|figtree|bilder|boden|mauer|dinge|\/turm-|waffen|kaefer|floh|knolle|pommes|suess/; let tot = 0; const zeilen = [];
for (const f of walk(D)) { const b = fs.readFileSync(f); let n = b.length; if (/\.(js|css|html|glb|webmanifest|md)$/.test(f) && !dev) { /* Spielhalle: nur messen, die vorgepackten Dateien baut sie selbst */ const c = zlib.brotliCompressSync(b, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: /\.glb$/.test(f) ? 6 : 11 } }); if (c.length < b.length * 0.97) { if (!HALLE) fs.writeFileSync(f + '.br', c); n = c.length; } } tot += n; if (first.test(f.slice(D.length))) start += n; zeilen.push([n, f]); }
fs.writeFileSync(B + (HALLE ? '/groesse-spielhalle.json' : '/groesse.json'), JSON.stringify({ start, tot })); console.log(`${D} fertig: Start bis spielbar ${(start / 1048576).toFixed(2)} MB, alles ${(tot / 1048576).toFixed(2)} MB; ${bilder.ids.length} Symbole`); if (process.argv.includes('--liste')) zeilen.sort((a, b) => b[0] - a[0]).slice(0, 30).forEach(([n, f]) => console.log((n / 1024).toFixed(0).padStart(6), 'KB', f));
if (dev || process.argv.includes('--liste')) { const o = Object.entries(r.metafile.inputs).map(([k, v]) => [v.bytes, k]).sort((a, b) => b[0] - a[0]).slice(0, 5); console.log('Bündel', (r.outputFiles[0].contents.length / 1024).toFixed(0), 'KB', o.map((x) => x[1].split('/').pop()).join(', ')); }
