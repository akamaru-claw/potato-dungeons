// PlayCanvas ohne Editor: Gerät, Kamera, Licht, Nachbearbeitung, Qualitätsstufen.
import * as pc from 'playcanvas';
import { MeshoptDecoder } from 'meshoptimizer/decoder';

export { pc };
export const PX = 1 / 40;               // Simulation rechnet in Pixeln, 40 px = 1 m
export const hex = (h, k = 1) => { const n = parseInt(String(h || '#ffffff').slice(1, 7), 16); const f = (v) => { v /= 255; return (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4) * k; }; return [f((n >> 16) & 255), f((n >> 8) & 255), f(n & 255)]; };

export const QUALITY = {
  low: { label: 'Niedrig', licht: false, maxDpr: 1.35, scale: 0.92, shadows: 0, post: false, ssao: false, lights: 10, lod: 1, heroLod: 1, parts: 500, deko: 0.5, samples: 1, blob: true, fein: false, aniso: 2 },
  mid: { label: 'Mittel', licht: false, maxDpr: 1.5, scale: 1, shadows: 1024, masse: false, post: false, ssao: false, lights: 18, lod: 1, heroLod: 0, parts: 1100, deko: 0.8, samples: 1, blob: true, fein: false, aniso: 4 },
  high: { label: 'Hoch', licht: true, maxDpr: 2, scale: 1, shadows: 2048, masse: true, post: true, ssao: true, lights: 28, lod: 0, heroLod: 0, parts: 2000, deko: 1, samples: 4, blob: false, fein: true, aniso: 8 },
};
export const QIDS = ['low', 'mid', 'high'];

/** Grobe Einschätzung vor dem ersten Bild; danach regelt Tempo (unten) nach Messung. */
export function guessQuality(gpu) {
  const g = (gpu || '').toLowerCase(), mem = navigator.deviceMemory || 4, mobile = /android|iphone|ipad|mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && innerWidth < 1100);
  if (/swiftshader|llvmpipe|software/.test(g)) return 'low';
  if (/rtx|radeon rx|geforce gtx 1[0-9]|apple m\d|arc a/.test(g) && !mobile) return 'high';
  if (/intel.*(hd|uhd) graphics (4|5)|mali-(4|g5[0-7]|t)|adreno.*(3|4|5)\d\d|powervr/.test(g)) return 'low';
  if (mobile) return mem >= 6 || /iphone/i.test(navigator.userAgent) ? 'mid' : 'low';
  return 'mid';
}

/** Texturen schon beim Entpacken verkleinern (Niedrig, Mittel): auf Handybreite sieht man den Unterschied kaum, sie brauchen aber rund ein Drittel
 *  des Grafikspeichers. Farbtexturen tragen als einzige einen Alphakanal (Leuchtmaske), daran erkennen wir sie. */
async function kleineTextur(blob) {
  const k = new DataView(await blob.slice(0, 32).arrayBuffer()), vp8x = k.byteLength > 30 && k.getUint32(12) === 0x56503858, alpha = vp8x && !!(k.getUint8(20) & 16), o = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
  const b = await createImageBitmap(blob, o), w = b.width, ziel = alpha ? (w >= 2048 ? 1024 : w) : w === 1280 ? 768 : w >= 512 ? w / 2 : w; if (ziel >= w) return b;
  const n = await createImageBitmap(blob, { ...o, resizeWidth: ziel, resizeHeight: Math.round(b.height * ziel / w), resizeQuality: 'high' }); b.close(); return n;
}

export async function createEngine(canvas, fein = () => true) {
  pc.meshoptInitialize({ decoder: MeshoptDecoder });
  // Nur WebGL2. WebGPU bringt PlayCanvas mit, unsere Shader-Bausteine gibt es dafür aber noch nicht, und auf dem Prüfrechner
  // liefert Chrome keinen WebGPU-Adapter: ungemessen schalten wir es nicht ein (docs/TECHNIK.md).
  const device = new pc.WebglGraphicsDevice(canvas, { antialias: false, alpha: false, depth: true, stencil: false, powerPreference: 'high-performance' });
  const o = new pc.AppOptions();
  o.graphicsDevice = device;
  o.componentSystems = [pc.RenderComponentSystem, pc.CameraComponentSystem, pc.LightComponentSystem];
  o.resourceHandlers = [pc.TextureHandler, pc.ContainerHandler, pc.AnimClipHandler].filter(Boolean);
  const app = new pc.AppBase(canvas);
  app.init(o);
  app.setCanvasFillMode(pc.FILLMODE_NONE);
  app.setCanvasResolution(pc.RESOLUTION_FIXED, 16, 16);
  app.autoRender = true;
  if (!fein(device.unmaskedRenderer || '') && device.supportsImageBitmap) { const p = app.loader.getHandler('texture').imgParser; p._loadImageBitmapFromBlob = (blob, fertig) => { kleineTextur(blob).then((b) => fertig(null, b)).catch((e) => fertig(e)); }; }
  return { app, device, gpu: device.unmaskedRenderer || '', kind: 'WebGL2' };
}

/** Umgebungslicht: gemaltes Panorama (oben kühl, Fackelnester warm), daraus Reflexion und Grundhelligkeit. */
export function makeEnv(device) {
  const w = 512, h = 256, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#8b93b8'); l.addColorStop(0.42, '#5a5670'); l.addColorStop(0.55, '#5a4a54'); l.addColorStop(1, '#44363c'); g.fillStyle = l; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'lighter';
  for (const [x, y, r, col] of [[60, 110, 60, '255,150,60'], [190, 118, 50, '255,130,50'], [330, 108, 64, '255,160,70'], [450, 116, 46, '255,120,50'], [256, 26, 90, '150,180,255'], [120, 40, 50, '110,150,255']]) {
    const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${col},.95)`); q.addColorStop(0.4, `rgba(${col},.35)`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(0, 0, w, h);
  }
  const src = new pc.Texture(device, { name: 'umgebung', width: w, height: h, format: pc.PIXELFORMAT_SRGBA8, projection: pc.TEXTUREPROJECTION_EQUIRECT, mipmaps: true, addressU: pc.ADDRESS_REPEAT, addressV: pc.ADDRESS_CLAMP_TO_EDGE, minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR });
  src.setSource(c);
  const lighting = pc.EnvLighting.generateLightingSource(src, { size: 64 });
  const atlas = pc.EnvLighting.generateAtlas(lighting, { size: 256, numReflectionSamples: 256, numAmbientSamples: 512 });
  lighting.destroy(); src.destroy();
  return atlas;
}

/** Ohne Nachbearbeitung steckt die Farbstimmung (Kontrast, Sättigung) in der Tonkurve selbst, das kostet nichts extra. */
function farbstimmung(device, an) {
  const ch = pc.ShaderChunks.get(device, pc.SHADERLANGUAGE_GLSL); farbstimmung.alt = farbstimmung.alt || ch.get('tonemappingAces2PS');
  ch.set('tonemappingAces2PS', an ? farbstimmung.alt.replace('color = clamp(color, 0.0, 1.0);', 'color = clamp(color, 0.0, 1.0); color = mix(vec3(dot(color, vec3(0.3, 0.55, 0.15))), color, 1.10); color = clamp((color - 0.22) * 1.16 + 0.20, 0.0, 1.0);') : farbstimmung.alt);
}

export class Stage {
  constructor(app, q) {
    this.app = app; this.q = q; this.res = 1; this.w = 1; this.h = 1;
    const sc = app.scene;
    sc.envAtlas = makeEnv(app.graphicsDevice); sc.skyboxIntensity = 0.33;
    sc.ambientLight = new pc.Color(0.03, 0.03, 0.05); sc.exposure = 1;
    sc.clusteredLightingEnabled = true;
    const L = sc.lighting; L.cells = new pc.Vec3(14, 1, 14); L.maxLightsPerCell = 32; /* mehr, als „Hoch“ je zugleich hat (lights: 28): Was nicht hineinpasst, fehlt sonst kachelweise, zu sehen als eckige dunkle Flecken */ L.areaLightsEnabled = false; L.cookiesEnabled = false; L.shadowsEnabled = false;
    sc.fog.type = pc.FOG_LINEAR; sc.fog.color = new pc.Color(...[0.030, 0.022, 0.060]); sc.fog.start = 26; sc.fog.end = 52;

    this.cam = new pc.Entity('kamera');
    this.cam.addComponent('camera', { clearColor: new pc.Color(0.030, 0.022, 0.060), nearClip: 1, farClip: 80, fov: 34, layers: [pc.LAYERID_WORLD, pc.LAYERID_DEPTH, pc.LAYERID_IMMEDIATE, pc.LAYERID_UI], toneMapping: pc.TONEMAP_ACES2, gammaCorrection: pc.GAMMA_SRGB });
    app.root.addChild(this.cam);

    this.sun = new pc.Entity('mondlicht');
    this.sun.addComponent('light', { type: 'directional', color: new pc.Color(0.80, 0.84, 1.0), intensity: 1.75, castShadows: q.shadows > 0, shadowResolution: q.shadows || 512, shadowDistance: 40, shadowBias: 0.25, normalOffsetBias: 0.06, shadowType: q.shadows > 1024 ? pc.SHADOW_PCF3_32F : pc.SHADOW_PCF1_32F, shadowIntensity: 0.85 });
    this.sun.setEulerAngles(40, 34, 0); app.root.addChild(this.sun);
    this.buildPost();
  }
  buildPost() {
    const q = this.q, cam = this.cam.camera;
    if (this.frame) { this.frame.destroy(); this.frame = null; }
    farbstimmung(this.app.graphicsDevice, !q.post); document.documentElement.classList.toggle('vignette', !q.post);
    if (!q.post) { cam.toneMapping = pc.TONEMAP_ACES2; this.app.scene.exposure = 1.0; return; }
    const f = new pc.CameraFrame(this.app, cam); this.frame = f;
    f.rendering.toneMapping = pc.TONEMAP_ACES2; f.rendering.samples = q.samples; f.rendering.sceneDepthMap = !!q.ssao;
    f.bloom.intensity = 0.012; f.bloom.blurLevel = q.ssao ? 12 : 6;
    f.grading.enabled = true; f.grading.saturation = 1.06; f.grading.contrast = 1.08; f.grading.brightness = 1.0;
    f.vignette.intensity = 0.42; f.vignette.inner = 0.55; f.vignette.outer = 1.25; f.vignette.curvature = 0.6;
    if (q.ssao) { f.ssao.type = pc.SSAOTYPE_LIGHTING; f.ssao.intensity = 0.55; f.ssao.radius = 0.7; f.ssao.samples = 8; f.ssao.scale = 0.5; f.ssao.power = 4; f.ssao.minAngle = 10; f.ssao.blurEnabled = true; }
    f.update();
  }
  /** Licht von oben und Nebel des Raums. */
  stimmung(S) { const [f, k] = S.mond, l = this.sun.light; l.color = new pc.Color(f[0], f[1], f[2]); l.intensity = k; const n = new pc.Color(S.luft[0], S.luft[1], S.luft[2]); this.app.scene.fog.color = n; this.cam.camera.clearColor = n; }
  setQuality(q) {
    this.q = q; const l = this.sun.light;
    l.castShadows = q.shadows > 0; if (q.shadows) l.shadowResolution = q.shadows;
    this.buildPost(); this.resize(true);
  }
  resize(force) {
    const c = this.app.graphicsDevice.canvas, w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, this.q.maxDpr) * this.q.scale * this.res;
    const W = Math.max(2, Math.round(w * dpr)), H = Math.max(2, Math.round(h * dpr));
    if (!force && W === this.w && H === this.h) return;
    this.w = W; this.h = H; c.style.width = w + 'px'; c.style.height = h + 'px';
    this.app.setCanvasResolution(pc.RESOLUTION_FIXED, W, H); this.app.graphicsDevice.resizeCanvas?.(W, H); c.width = W; c.height = H;
  }
}

/** Bildraten-Regler: erst Auflösung senken, dann Stufe. Reagiert auf den Median, nicht auf einzelne Ruckler. */
export class Pace {
  constructor(stage, onDrop) { this.s = stage; this.onDrop = onDrop; this.h = []; this.fps = 60; this.bad = 0; this.good = 0; this.auto = true; this.hold = 3; }
  tick(dt) {
    this.h.push(dt); if (this.h.length < 45) return;
    const a = this.h.slice().sort((x, y) => x - y), med = a[a.length >> 1], p80 = a[Math.floor(a.length * 0.8)]; this.h.length = 0; this.fps = 1 / med;
    if (!this.auto) return;
    if (this.hold > 0) { this.hold--; return; }
    if (p80 > 1 / 48) { this.good = 0; if (++this.bad >= 2) { this.bad = 0; if (this.s.res > 0.62) { this.s.res = Math.max(0.6, this.s.res - (p80 > 1 / 32 ? 0.2 : 0.1)); this.s.resize(); this.hold = 1; } else if (this.onDrop) { this.onDrop(); this.hold = 4; } } }
    else if (p80 < 1 / 57) { this.bad = 0; if (++this.good >= 14 && this.s.res < 1) { this.good = 0; this.s.res = Math.min(1, this.s.res + 0.05); this.s.resize(); } }
    else { this.bad = 0; this.good = 0; }
  }
}
