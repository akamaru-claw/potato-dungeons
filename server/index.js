// Webserver: liefert dist/ aus (Hash-Dateinamen ein Jahr, HTML nie zwischengespeichert) und nimmt WebSockets unter /ws an.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Host } from './host.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist'), PORT = +process.env.PORT || 3000;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8' };
const HEAD = { 'X-Robots-Tag': 'noindex, nofollow, noarchive', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'SAMEORIGIN', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy': "default-src 'self'; script-src 'self' 'wasm-unsafe-eval' blob:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' ws: wss: data: blob:; font-src 'self'; media-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'self'" };
const host = new Host();
const cache = new Map();
function file(p) { let f = cache.get(p); if (f) return f; const full = path.join(ROOT, p); if (!full.startsWith(ROOT + path.sep)) return null; try { if (!fs.statSync(full).isFile()) return null; f = { buf: fs.readFileSync(full), br: null }; if (fs.existsSync(full + '.br')) f.br = fs.readFileSync(full + '.br'); if (process.env.NODE_ENV === 'production') cache.set(p, f); return f; } catch { return null; } }

const srv = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x'); let p; try { p = decodeURIComponent(u.pathname); } catch { res.writeHead(400); return res.end(); }
  if (p === '/healthz') { res.writeHead(200, { 'Content-Type': 'text/plain', ...HEAD }); return res.end('ok'); }
  if (p === '/api/stats') { res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...HEAD }); return res.end(JSON.stringify(host.stats())); }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, HEAD); return res.end(); }
  if (p === '/') p = '/index.html'; const f = file(p.slice(1)); if (!f) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', ...HEAD }); return res.end('Hier liegt keine Kartoffel.'); }
  const hashed = /[.-][A-Z0-9]{8}\.[a-z0-9]+$/.test(p), h = { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream', 'Cache-Control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache', ...HEAD };
  let body = f.buf; if (f.br && /\bbr\b/.test(req.headers['accept-encoding'] || '')) { body = f.br; h['Content-Encoding'] = 'br'; h.Vary = 'Accept-Encoding'; } h['Content-Length'] = body.length; res.writeHead(200, h); res.end(req.method === 'HEAD' ? undefined : body);
});
srv.on('upgrade', (req, sock, head) => { if (new URL(req.url, 'http://x').pathname !== '/ws') return sock.destroy(); const ip = String(req.headers['cf-connecting-ip'] || req.headers['x-real-ip'] || sock.remoteAddress); host.wss.handleUpgrade(req, sock, head, (ws) => host.wss.emit('connection', ws, ip)); });
srv.listen(PORT, () => console.log(`Potato Dungeons auf Port ${srv.address().port}`));
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { host.stop(); srv.close(() => process.exit(0)); setTimeout(() => process.exit(0), 1500).unref(); });
