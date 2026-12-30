// Mehrere Bilder zu einem Kontaktbogen: node tools/bogen.mjs ziel.png a.png b.png … [--spalten=2]
import sharp from 'sharp';
const [out, ...rest] = process.argv.slice(2);
const cols = +(rest.find((x) => x.startsWith('--spalten='))?.split('=')[1] || 1);
const files = rest.filter((x) => !x.startsWith('--'));
const metas = await Promise.all(files.map((f) => sharp(f).metadata()));
const w = Math.max(...metas.map((m) => m.width)), h = Math.max(...metas.map((m) => m.height)), rows = Math.ceil(files.length / cols);
await sharp({ create: { width: w * cols, height: h * rows, channels: 3, background: '#222' } })
  .composite(files.map((f, i) => ({ input: f, left: (i % cols) * w, top: Math.floor(i / cols) * h }))).png().toFile(out);
