// Räume: Aufbau aus shared/data/turm.js, Kollision, Sichtlinien, Gefahren.
//
// Ein Raum entsteht deterministisch aus (seed, ebene, spieler). Server und Clients bauen ihn unabhängig voneinander und
// kommen auf exakt dieselben Mauern und Hindernisse, darum muss er nie übers Netz (nur die drei Zahlen, siehe protocol.js).
//
// Koordinaten in Pixeln (40 px = 1 m), Ursprung ist die Raummitte. Alles, was eine Innenmauer aufhalten soll, geht durch
// collideCircle (Figuren, Beute), obstacleAt (Geschosse) oder sicht/strahl (Blicke, Hiebe, Flächen). Wege darum herum: weg.js.

import { makeRng } from '../core/rng.js';
import { resolveCircleRect } from '../core/math.js';
import { HAZARDS } from '../data/biomes.js';
import { raumVon, RAUM_JE, MAUER_DICKE, AUFZUG } from '../data/turm.js';

const M = 40, RAND = 14;               // Pixel je Meter, Abstand der Figuren zur Außenwand

export function arenaSeed(seed, ebene) {
  return (Math.imul(seed ^ 0x5bd1e995, 2654435761) + ebene * 7919) >>> 0;
}

/** lage: { dreh: 0…3, spiegel: true|false } erzwingt eine Lage (Tests, Menübild, Fotos), sonst würfelt der Startwert. */
export function generateArena({ seed, ebene = 1, players = 1, lage = null }) {
  const R = raumVon(ebene), rng = makeRng(arenaSeed(seed, ebene)), f = (1 + RAUM_JE * (Math.max(1, players) - 1)) * M;
  let dreh = rng.int(0, 3), spiegel = rng.chance(0.5);
  if (lage) { dreh = lage.dreh | 0; spiegel = !!lage.spiegel; }
  if (R.lage !== 'frei') dreh = 0;
  const quer = dreh % 2 === 1, hw = Math.round(R.groesse[0] * f), hh = Math.round(R.groesse[1] * f);
  const A = {
    seed: arenaSeed(seed, ebene), ebene, raum: R.id, players, dreh, spiegel, boss: !!R.boss,
    halfW: quer ? hh : hw, halfH: quer ? hw : hh,
    waende: [],      // {x,y,w,h,art,sicht}: Mitte und volle Kantenlängen; art mauer|masse|grube, sicht = hält Blicke und Geschosse auf
    sperren: [],     // Auswahl aus waende, die Blicke und Geschosse aufhält
    obstacles: [],   // {id,kind,art,x,y,r,hp,maxHp,breakable,alive}
    hazards: [],     // {kind,x,y,r,aktiv,warn,…}
    truhen: [],      // {x,y,r,opened,rot}
    aufzug: null, bossOrt: null,
  };
  /** Meter im Bauplan → Pixel im fertigen Raum */
  const P = (x, y) => { x *= f; y *= f; if (spiegel) x = -x; for (let i = 0; i < dreh; i++) [x, y] = [-y, x]; return [x, y]; };

  // --- Mauern, Blöcke, Gruben ---
  const rechteck = (x1, y1, x2, y2, art, rand) => {
    const [ax, ay] = P(x1, y1), [bx, by] = P(x2, y2);
    let l = Math.min(ax, bx) - rand, r = Math.max(ax, bx) + rand, o = Math.min(ay, by) - rand, u = Math.max(ay, by) + rand;
    l = Math.max(l, -A.halfW); r = Math.min(r, A.halfW); o = Math.max(o, -A.halfH); u = Math.min(u, A.halfH);
    const w = { x: (l + r) / 2, y: (o + u) / 2, w: r - l, h: u - o, art, sicht: art !== 'grube' };
    // Berührt der Block die Außenwand, gehört er optisch zur Außenwelt (hohe Mauer), sonst ist er eine Insel (niedrig)
    w.rand = art === 'masse' && (l <= -A.halfW + 1 || r >= A.halfW - 1 || o <= -A.halfH + 1 || u >= A.halfH - 1);
    A.waende.push(w); if (w.sicht) A.sperren.push(w);
  };
  for (const q of R.massen || []) rechteck(...q, 'masse', 0);
  for (const q of R.gruben || []) rechteck(...q, 'grube', 0);
  for (const q of R.mauern || []) rechteck(...q, 'mauer', MAUER_DICKE * M / 2);

  const [ax, ay] = P(...R.aufzug); A.aufzug = { x: ax, y: ay, halb: AUFZUG.halb * M };
  if (R.bossOrt) { const [bx, by] = P(...R.bossOrt); A.bossOrt = { x: bx, y: by }; }

  // --- Säulen, Truhen, Gefahren ---
  let oid = 1;
  for (const [x, y, r, art] of R.saeulen || []) { const [px, py] = P(x, y); A.obstacles.push({ id: oid++, kind: 'pillar', art, x: px, y: py, r: r * M, breakable: false, alive: true, hp: 0, maxHp: 0 }); }
  for (const [x, y] of rng.sample(R.truhen || [], R.truhenZahl | 0)) { const [px, py] = P(x, y); A.truhen.push({ x: px, y: py, r: 26, opened: false, rot: rng.range(-0.5, 0.5) }); }
  if (R.gefahr) {
    const g = R.gefahr, H = HAZARDS[g.art];
    rng.sample(g.orte, g.zahl).forEach((o, i) => {
      if (g.art === 'saw') {
        const [x1, y1] = P(o[0], o[1]), [x2, y2] = P(o[2], o[3]), z = rng.chance(0.5);
        A.hazards.push({ kind: g.art, moving: true, ax: z ? x1 : x2, ay: z ? y1 : y2, bx: z ? x2 : x1, by: z ? y2 : y1, r: 30, period: o[4] * f / M, x: x1, y: y1, aktiv: true, warn: 0 });
      } else {
        const [x, y] = P(o[0], o[1]), h = { kind: g.art, x, y, r: o[2] * M, moving: false, aktiv: !H.takt, warn: 0 };
        if (H.takt) h.ph = (i / g.zahl) * H.takt + rng.range(0, 0.6);   // reihum, nie alle zugleich
        A.hazards.push(h);
      }
    });
  }

  // --- Fässer und Kisten: feste Plätze (nicht immer alle), dazu ein paar lose ---
  const kisten = R.kistenArt || ['kiste'], hp = 26 + ebene * 4;
  const kiste = (x, y) => { A.obstacles.push({ id: oid++, kind: rng.pick(kisten), x, y, r: 22, breakable: true, alive: true, hp, maxHp: hp, rot: rng.angle() }); };
  for (const [x, y] of R.kisten || []) if (rng.chance(0.86)) { const [px, py] = P(x, y); kiste(px + rng.range(-6, 6), py + rng.range(-6, 6)); }
  const lose = rng.int(...(R.lose || [0, 0])) + Math.floor((players - 1) / 2);
  for (let i = 0, versuch = 0; i < lose && versuch < 160; versuch++) {
    const x = rng.range(-A.halfW + 90, A.halfW - 90), y = rng.range(-A.halfH + 90, A.halfH - 90);
    if (!platzFrei(A, x, y, 22)) continue;
    kiste(x, y); i++;
  }
  updateHazards(A, 0);
  return A;
}

/** Platz für lose Kisten: weg von Mauern (Durchgänge bleiben offen), Aufzug, Truhen, Gefahren und anderem Kram. */
function platzFrei(A, x, y, r) {
  if (Math.hypot(x - A.aufzug.x, y - A.aufzug.y) < 170 + r) return false;
  if (A.bossOrt && Math.hypot(x - A.bossOrt.x, y - A.bossOrt.y) < 200) return false;
  for (const w of A.waende) if (Math.abs(x - w.x) < w.w / 2 + r + 72 && Math.abs(y - w.y) < w.h / 2 + r + 72) return false;
  for (const o of A.obstacles) if (Math.hypot(o.x - x, o.y - y) < o.r + r + 62) return false;
  for (const t of A.truhen) if (Math.hypot(t.x - x, t.y - y) < t.r + r + 50) return false;
  for (const h of A.hazards) {
    if (!h.moving) { if (Math.hypot(h.x - x, h.y - y) < h.r + r + 16) return false; continue; }
    const l = Math.min(h.ax, h.bx) - 70, q = Math.max(h.ax, h.bx) + 70, o = Math.min(h.ay, h.by) - 70, u = Math.max(h.ay, h.by) + 70;
    if (x > l && x < q && y > o && y < u) return false;
  }
  return true;
}

// --- Kollision -----------------------------------------------------------

const RC = { x: 0, y: 0, hit: false };
/** Kreis aus Mauern, Gruben, Hindernissen und der Außenwand herausschieben. Gibt true zurück, wenn kollidiert. Flieger stört nur die Außenwand. */
export function collideCircle(A, ent, r, flying = false) {
  let hit = rahmen(A, ent, r);
  if (flying) return hit;
  const W = A.waende;
  if (W.length) {
    let nochmal = false;
    for (let i = 0; i < W.length; i++) { const w = W[i]; resolveCircleRect(ent.x, ent.y, r, w.x, w.y, w.w, w.h, RC); if (RC.hit) { ent.x = RC.x; ent.y = RC.y; hit = nochmal = true; } }
    // In Ecken schiebt eine Mauer in die nächste: ein zweiter Durchgang löst das auf
    if (nochmal) { for (let i = 0; i < W.length; i++) { const w = W[i]; resolveCircleRect(ent.x, ent.y, r, w.x, w.y, w.w, w.h, RC); if (RC.hit) { ent.x = RC.x; ent.y = RC.y; } } rahmen(A, ent, r); }
  }
  const obs = A.obstacles; let weg = false;
  for (let i = 0; i < obs.length; i++) { const o = obs[i]; if (o.alive && kreisWeg(ent, r, o)) hit = weg = true; }
  for (const c of A.truhen) if (!c.opened && kreisWeg(ent, r, c)) weg = true;
  if (weg) rahmen(A, ent, r); // ein Fass in der Ecke darf niemanden aus dem Raum drücken
  return hit;
}
function rahmen(A, ent, r) {
  const lx = A.halfW - r - RAND, ly = A.halfH - r - RAND; let hit = false;
  if (ent.x < -lx) { ent.x = -lx; hit = true; } else if (ent.x > lx) { ent.x = lx; hit = true; }
  if (ent.y < -ly) { ent.y = -ly; hit = true; } else if (ent.y > ly) { ent.y = ly; hit = true; }
  return hit;
}
function kreisWeg(ent, r, o) {
  const dx = ent.x - o.x, dy = ent.y - o.y, rr = r + o.r, d2 = dx * dx + dy * dy;
  if (d2 >= rr * rr) return false;
  const d = Math.sqrt(d2) || 0.001, push = rr - d;
  ent.x += (dx / d) * push; ent.y += (dy / d) * push;
  return true;
}

/** Weg von (x0, y0) zur jetzigen Stelle in kleinen Schritten nachgehen. Ohne das überspringt ein kräftiger Rückstoß eine Mauer. */
export function schieb(A, ent, x0, y0, r, flying = false) {
  const dx = ent.x - x0, dy = ent.y - y0, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 12)); let hit = false;
  ent.x = x0; ent.y = y0;
  for (let i = 0; i < n; i++) { ent.x += dx / n; ent.y += dy / n; if (collideCircle(A, ent, r, flying)) hit = true; }
  return hit;
}

/** Trifft ein Punkt etwas Festes? (für Geschosse) Gruben halten nichts auf. */
export function obstacleAt(A, x, y, r = 0) {
  if (Math.abs(x) > A.halfW - 10 || Math.abs(y) > A.halfH - 10) return { wall: true };
  for (const w of A.sperren) if (Math.abs(x - w.x) < w.w / 2 + r && Math.abs(y - w.y) < w.h / 2 + r) return { wall: true, innen: true };
  for (const o of A.obstacles) {
    if (!o.alive) continue;
    const dx = x - o.x, dy = y - o.y, rr = o.r + r;
    if (dx * dx + dy * dy < rr * rr) return o;
  }
  return null;
}

// --- Sichtlinien ----------------------------------------------------------

/** Wo tritt die Strecke in das Rechteck ein? Anteil 0…1, oder 2 für „gar nicht“. */
function eintritt(x, y, dx, dy, w, pad) {
  const hw = w.w / 2 + pad, hh = w.h / 2 + pad; let a = 0, b = 1;
  if (Math.abs(dx) < 1e-9) { if (Math.abs(x - w.x) >= hw) return 2; } else { let p = (w.x - hw - x) / dx, q = (w.x + hw - x) / dx; if (p > q) { const t = p; p = q; q = t; } if (p > a) a = p; if (q < b) b = q; if (a >= b) return 2; }
  if (Math.abs(dy) < 1e-9) { if (Math.abs(y - w.y) >= hh) return 2; } else { let p = (w.y - hh - y) / dy, q = (w.y + hh - y) / dy; if (p > q) { const t = p; p = q; q = t; } if (p > a) a = p; if (q < b) b = q; if (a >= b) return 2; }
  return a;
}
/** Wie weit kommt ein Strahl von 1 nach 2, bis eine Innenmauer ihn aufhält? 1 = ganz frei. */
export function strahl(A, x1, y1, x2, y2) {
  let t = 1; const W = A.sperren;
  for (let i = 0; i < W.length; i++) { const e = eintritt(x1, y1, x2 - x1, y2 - y1, W[i], -1); if (e < t) t = e; }
  return t;
}
/** Freie Sicht zwischen zwei Punkten? Säulen und Fässer zählen nicht, Gruben auch nicht. */
export function sicht(A, x1, y1, x2, y2) {
  const W = A.sperren;
  for (let i = 0; i < W.length; i++) if (eintritt(x1, y1, x2 - x1, y2 - y1, W[i], -1) <= 1) return false;
  return true;
}
/** Kommt eine Figur mit Halbmesser r geradeaus dorthin? Auch Fässer und geschlossene Truhen zählen: zwischen zweien blieben Käfer sonst einfach stecken (gefunden mit tests/raum.test.js). */
export function wegFrei(A, x1, y1, x2, y2, r) {
  const dx = x2 - x1, dy = y2 - y1, W = A.waende, O = A.obstacles, T = A.truhen, pad = Math.max(2, r - 3), l2 = dx * dx + dy * dy || 1;
  const quer = (o) => { const t = ((o.x - x1) * dx + (o.y - y1) * dy) / l2; if (t <= 0 || t >= 1) return false; const ex = x1 + dx * t - o.x, ey = y1 + dy * t - o.y, rr = o.r + pad * 0.8; return ex * ex + ey * ey < rr * rr; };
  for (let i = 0; i < W.length; i++) if (eintritt(x1, y1, dx, dy, W[i], pad) <= 1) return false;
  for (let i = 0; i < O.length; i++) if (O[i].alive && quer(O[i])) return false;
  for (let i = 0; i < T.length; i++) if (!T[i].opened && quer(T[i])) return false;
  return true;
}
/** Zielpunkt eines Wurfs: bleibt vor der ersten Mauer liegen. */
export function wurfZiel(A, x1, y1, x2, y2, r = 12) {
  const t = strahl(A, x1, y1, x2, y2), d = Math.hypot(x2 - x1, y2 - y1) || 1, k = t >= 1 ? 1 : Math.max(0, t - r / d);
  const p = { x: x1 + (x2 - x1) * k, y: y1 + (y2 - y1) * k }; collideCircle(A, p, r); return p;
}

// --- Gefahren am Boden ------------------------------------------------------

/** Bewegt die Klingen und schaltet Rost und Pilze: Ruhe → Warnung (warn 0…1) → aktiv. Hängt nur an der Zeit, darum rechnet der Client es selbst. */
export function updateHazards(A, t) {
  for (const h of A.hazards) {
    if (h.moving) { const k = 0.5 - 0.5 * Math.cos((t / h.period) * Math.PI * 2); h.x = h.ax + (h.bx - h.ax) * k; h.y = h.ay + (h.by - h.ay) * k; continue; }
    const H = HAZARDS[h.kind]; if (!H.takt) continue;
    const p = (((t + h.ph) % H.takt) + H.takt) % H.takt, ruhe = H.takt - H.vor - H.an;
    h.aktiv = p >= ruhe + H.vor; h.warn = p < ruhe || h.aktiv ? 0 : (p - ruhe) / H.vor;
    h.glut = h.aktiv ? 1 - (p - ruhe - H.vor) / H.an : h.warn;
  }
}
export function hazardAt(A, x, y, r = 0) {
  for (const h of A.hazards) {
    if (!h.aktiv) continue;
    const dx = x - h.x, dy = y - h.y, rr = h.r + r * 0.5;
    if (dx * dx + dy * dy < rr * rr) return h;
  }
  return null;
}
