# Turmkarte: Querschnitt durch den Knollenturm, zwölf Zimmer übereinander, gerendert aus den fertigen Bauteilen.
#   blender/b.sh turmbild.py turm [vorschau]     → build/models/turmkarte.png
#   blender/b.sh turmbild.py koepfe              → client/quelle/koepfe/<held>.png (Spielmarken)
# Maße wie in client/src/ui/karte.js: oben 8,5 % Dach, unten 3,5 % Erde, dazwischen zwölf gleich hohe Ebenen. Der Schacht liegt bei 62 % der Breite.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import lib
W_, GES, DACH, FUSS = 17.385, 46.36, .085, .035; TH = math.radians(9); HV = GES * (1 - DACH - FUSS) / 12; H = HV / math.cos(TH); IN = 6.95; SX = W_ * (.62 - .5)
rng = np.random.default_rng(12)
def U(a, b): return float(rng.uniform(a, b))
def lade(n):
    vor = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(OUT, n + '.glb')); return [o for o in bpy.data.objects if o not in vor]
T = {}
def teile(*namen):
    for n in namen:
        for o in lade(n):
            if o.type == 'MESH': T[o.name.split('.')[0]] = o; o.hide_render = True; o.hide_set(True)
def setz(n, x, y, z, rz=0, s=1.0, sx=None, sz=None):
    q = T[n]; c = q.copy(); bpy.context.scene.collection.objects.link(c); c.hide_render = False; c.hide_set(False); c.matrix_world = Matrix.LocRotScale(Vector((x, y, z)), Euler((0, 0, rz)), Vector((sx or s, s, sz or s))) @ q.matrix_basis; return c
def figur(name, x, y, z, rz=0, s=1.0, clip='laufen', t=0.0):
    neu = lade(name); wurzeln = [o for o in neu if o.parent is None]; arm = next(o for o in neu if o.type == 'ARMATURE')
    for o in neu:
        if o.name.split('.')[0].endswith('_L1'): o.hide_render = True
    act = next((a for a in bpy.data.actions if a.name.startswith(clip) and arm.animation_data and any(st.action == a for tr in arm.animation_data.nla_tracks for st in tr.strips)), None)
    if act:
        for tr in arm.animation_data.nla_tracks: tr.mute = not any(st.action == act for st in tr.strips)
    halt = bpy.data.objects.new('halt', None); bpy.context.scene.collection.objects.link(halt); [setattr(o, 'parent', halt) for o in wurzeln]; halt.location = (x, y, z); halt.rotation_euler = (0, 0, rz); halt.scale = (s, s, s); return halt, arm
def mat(name, col, rough=.8, glow=0, kachel=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = hexc(col); b.inputs['Roughness'].default_value = rough
    if glow: b.inputs['Emission Color'].default_value = hexc(col); b.inputs['Emission Strength'].default_value = glow
    if kachel:
        tc = nt.nodes.new('ShaderNodeTexCoord'); ch = nt.nodes.new('ShaderNodeTexChecker'); ch.inputs['Scale'].default_value = kachel[1]; ch.inputs[1].default_value = hexc(col); ch.inputs[2].default_value = hexc(kachel[0]); mp = nt.nodes.new('ShaderNodeMapping'); nt.links.new(tc.outputs['Object'], mp.inputs[0]); nt.links.new(mp.outputs[0], ch.inputs['Vector']); nt.links.new(ch.outputs[0], b.inputs['Base Color'])
    return m
def licht(x, y, z, col, e, gr=1.6):
    l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.color = col; l.size = gr; o = bpy.data.objects.new('l', l); o.location = (x, y, z); o.rotation_euler = (math.radians(20), 0, 0); bpy.context.scene.collection.objects.link(o)
def punkt(x, y, z, col, e, r=.25):
    l = bpy.data.lights.new('p', 'POINT'); l.energy = e; l.color = col; l.shadow_soft_size = r; o = bpy.data.objects.new('p', l); o.location = (x, y, z); bpy.context.scene.collection.objects.link(o)

# Je Ebene: Mauerstücke (vier), Bodenfarbe [zweite Fliesenfarbe], Lichtfarbe, Stärke, Einrichtung (Teil, x, y, Drehung, Größe), Bewohner (Modell, x, Größe)
Z = [
 (['wand_fass', 'wand_a', 'wand_fass', 'wand_fass'], ('#7a5a48', None), (1, .62, .30), 1.0, [('fass', -6.1, .2, 0, 1), ('fass', -5.1, .7, 1, 1), ('saeule_b', -3.6, .9, .4, .8), ('fass', 4.6, -.2, 2, 1), ('fass', 6.0, .5, 2, 1), ('sack', 5.4, -.7, 0, 1)], ('kaefer', -.8, 1.35)),
 (['wand_regal', 'wand_regal', 'wand_fenster', 'wand_regal'], ('#5a5a80', None), (.60, .74, 1), 1.0, [('kiste', -5.9, 0, .3, 1), ('sack', -4.6, .3, 0, 1.1), ('kartoffeln', -3.6, -.4, 0, 1.2), ('truhe_u', 5.2, .1, -.2, 1.1), ('kiste', 6.3, .6, .1, .9)], ('floh', -1.2, 1.6)),
 (['wand_a', 'wand_a', 'wand_a', 'wand_a'], ('#3c6a54', None), (.35, 1, .72), .9, [('riesenpilz', -5.4, .6, 0, 1.0), ('pilze', -3.9, -.3, 1, 2.0), ('riesenpilz', 5.6, .7, 2, .85), ('pilze', 4.3, -.5, 0, 1.7), ('pilze', -6.5, -.6, 2, 1.4), ('wurzel', -2.8, .4, 0, 1.2)], ('faul', -1.2, 1.35)),
 (['wand_fass', 'wand_a', 'wand_b', 'wand_fass'], ('#66703c', None), (.85, 1, .38), 1.0, [('fass', -6.2, .4, 0, 1), ('saeule_b', 5.6, .8, 0, .85), ('pilze', 4.2, -.5, 0, 1.5)], ('schimmel', -3.3, 2.0)),
 (['wand_a', 'wand_regal', 'wand_a', 'wand_a'], ('#e6d2b0', ('#5e4a3e', 1.0)), (1, .86, .66), 1.1, [('tisch', -5.4, .2, 0, 1.1), ('ofen', 5.2, 1.7, 0, 1.0), ('eimer', -3.8, -.4, 0, 1.2)], ('stachel', -1.8, 1.4)),
 (['wand_b', 'wand_a', 'wand_a', 'wand_b'], ('#6a6e8c', ('#383c58', 1.0)), (.84, .78, 1), 1.0, [('ofen', -5.0, 1.7, 0, 1.0), ('ofen', 5.0, 1.7, 0, 1.0), ('rost', -2.2, -.3, 0, .8)], ('blech', -.4, 1.25)),
 (['wand_a', 'wand_tor', 'wand_a', 'wand_fass'], ('#dce0c4', ('#2e7058', 1.0)), (1, .94, .78), 1.0, [('kessel', -5.6, .4, 0, 1.2), ('kessel', 5.4, .5, 1, 1.1), ('eimer', 4.1, -.5, 0, 1.1)], ('maulwurf', -2.4, 1.45)),
 (['wand_b', 'wand_b', 'wand_a', 'wand_b'], ('#7c98ac', ('#3c4c60', 1.0)), (.62, .88, 1), 1.0, [('kessel', -6.1, .6, 0, .95), ('saeule_a', 5.6, .8, 0, .72)], ('blech', -3.1, 2.15)),
 (['wand_fenster', 'wand_a', 'wand_fenster', 'wand_a'], ('#544a78', None), (.74, .66, 1), .95, [('regal_lang', -5.6, .9, 0, 1.15), ('regal_lang', -3.3, .9, 0, 1.15), ('regal_lang', 5.0, .9, 0, 1.15), ('buecher', 6.2, -.6, 0, 1.1), ('leuchter', 3.7, -.1, 0, .95)], ('geist', -1.4, 1.45)),
 (['wand_a', 'wand_fenster', 'wand_a', 'wand_fenster'], ('#8a8894', None), (1, .92, .82), 1.0, [('saeule_a', -5.8, .9, 0, .66), ('klinge', -3.6, -.4, 0, 1.2), ('schiene', -3.6, -.4, 0, 1.2), ('saeule_a', 5.8, .9, 0, .66), ('leuchter', 4.2, .2, 0, 1)], ('schuetze', -1.3, 1.4)),
 (['wand_a', 'wand_b', 'wand_tor', 'wand_a'], ('#40445a', None), (1, .85, .48), 1.1, [('goldhaufen', -5.8, .3, 0, 1.5), ('truhe_u', -4.0, -.2, .2, 1.15), ('goldhaufen', 5.6, .4, 1, 1.4), ('truhe_u', 4.0, .1, -.2, 1.1), ('leuchter', -6.6, .9, 0, 1)], ('magier', -1.7, 1.35)),
 (['wand_a', 'wand_b', 'wand_b', 'wand_a'], ('#5e4e6c', None), (1, .74, .56), 1.2, [('thron', -3.5, 1.2, 0, .62), ('fahne', -6.0, 1.95, 0, 1.0), ('fahne', -1.1, 1.95, 0, 1.0), ('fahne', 5.6, 1.95, 0, 1.0), ('goldhaufen', -6.2, .2, 0, 1.0), ('leuchter', 4.2, .4, 0, 1.05), ('goldhaufen', 6.0, .0, 2, 1.1)], ('koenig', -3.5, .74)),
]

def turm(vorschau):
    teile('mauer', 'dinge', 'turm'); s = bpy.context.scene
    haus = mat('h', '#4a4668', .9); holz = mat('b', '#6a4430', .7); erde = mat('erde', '#241814', 1); schacht = mat('sch', '#120d18', 1)
    tuch = [mat('t%d' % i, c, .9) for i, c in enumerate(('#2a3c8c', '#1c7470', '#94661c', '#6c1440'))]
    for i, (w, (bc, k), lc, le, dinge, (wer, wx, ws)) in enumerate(Z):
        z = i * H
        for j, n in enumerate(w): setz(n, -IN + (j + .5) * IN / 2, 2.15, z, 0, 1, IN / 8, .93)
        fl = mat('f%d' % i, bc, .75, 0, k); box('boden%d' % i, (IN * 2, 4.4, .16), (0, .1, z - .02), mat=fl, bevel=0); box('decke%d' % i, (IN * 2 + .3, .42, .34), (0, -2.0, z - .16), mat=holz, bevel=.05, seg=2)
        if i > 7: box('tep%d' % i, (IN * 2 - 1, 1.5, .03), (0, -.5, z + .08), mat=tuch[i - 8], bevel=0)
        for sx in (-1, 1):
            for y in (-1.7, -.4): setz('pfeiler', sx * (IN + .42), y, z - .1, U(0, 3), 1, .98, .985)
        for n, x, y, r, g in dinge: setz(n, x, y, z + .07 if n != 'fahne' else z + 2.75, r, g)
        # Schacht des Aufzugs: dunkle Rückwand, Balken, Seil
        box('sr%d' % i, (1.9, .06, H), (SX, 1.62, z + H / 2), mat=schacht, bevel=0)
        for sx in (-1, 1): box('sb%d%d' % (i, sx), (.15, .2, H), (SX + sx * .98, 1.35, z + H / 2), mat=holz, bevel=.02)
        box('sq%d' % i, (2.1, .22, .16), (SX, 1.35, z + H - .32), mat=holz, bevel=.03); setz('seil', SX, 1.0, z, 0, 1, 1.1, H + .1)
        licht(-3.4, -2.6, z + 2.5, lc, 250 * le, 2.6); licht(4.4, -2.6, z + 2.5, lc, 180 * le, 2.2); punkt(-IN + 1, .9, z + 2.3, lc, 62 * le); punkt(IN - 1, .9, z + 2.3, lc, 62 * le)
        if wer: figur(wer, wx, -.5, z + .08, .35 if wx < 0 else -.35, ws, 'stehen' if wer == 'koenig' else 'laufen', .3)
    # Zinnen, Dach, Fahnen
    z = 12 * H; box('kranz', (IN * 2 + 2.6, 4.6, .5), (0, .1, z + .1), mat=haus, bevel=.08, seg=2)
    for j in range(6): setz('mauer_ende', -IN - .1 + j * (IN * 2 + .2) / 5, -1.7, z + .34, 0, 1.05)
    dach = mat('dach', '#8c2c3c', .7); lathe('kegel', [(0, 3.4), (.4, 2.5), (1.5, .9), (2.6, .0), (2.4, -.12), (0, -.12)], dach, 28, loc=(SX, .4, z + 1.2)); lathe('trommel', [(0, 0), (2.0, 0), (2.0, 1.3), (0, 1.3)], haus, 28, loc=(SX, .4, z)); blob('knauf', .22, (SX, .4, z + 4.6), mat=mat('gold', '#ffc83c', .25))
    for x in (-5.2, -2.0): setz('fahne', x, -.9, z + 2.95, 0, 1.05); [box('mast', (.09, .09, 2.7), (x, -.75, z + 1.6), mat=holz, bevel=0)]
    # Draußen: unten Erde mit Steinen, oben Nachthimmel mit Mond und Sternen
    g = 4 * H; box('erde', (60, .3, g + 20), (0, 3.6, g / 2 - 10), mat=erde, bevel=0); box('erdeunten', (60, 8, 6), (0, 0, -3.12), mat=erde, bevel=0)
    for k in range(34): r = U(.14, .5); x = U(IN + 1.1, IN + 1.9) * (-1) ** k; blob('st%d' % k, (r, r * .5, r * .75), (x, 2.6, U(-1, g - .6)), mat=haus, seg=9, rings=6, fn=lumpy(.4, 1.8, k))
    gras = mat('gras', '#3c6a3c', 1); [blob('gr%d' % k, (U(.5, .9), 1.2, .26), (U(IN + .9, IN + 2.6) * (-1) ** k, 1.6, g + .02), mat=gras, seg=9, rings=6, fn=lumpy(.5, 2, k)) for k in range(10)]
    him = bpy.data.materials.new('himmel'); him.use_nodes = True; nt = him.node_tree; nt.nodes.clear(); tc = nt.nodes.new('ShaderNodeNewGeometry'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value = g; mr.inputs[2].default_value = 13 * H; cr = nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color = hexc('#5a4a86'); cr.color_ramp.elements[1].color = hexc('#141230'); em = nt.nodes.new('ShaderNodeEmission'); em.inputs[1].default_value = .8; o = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(tc.outputs['Position'], sp.inputs[0]); nt.links.new(sp.outputs[2], mr.inputs[0]); nt.links.new(mr.outputs[0], cr.inputs[0]); nt.links.new(cr.outputs[0], em.inputs[0]); nt.links.new(em.outputs[0], o.inputs[0]); box('himmel', (90, .2, 80), (0, 9, g + 38), mat=him, bevel=0)
    stern = mat('stern', '#fff4d8', 1, 5); [blob('s%d' % k, U(.025, .07), (U(-9, 9), 8, U(g + 1, 13.6 * H)), mat=stern, seg=6, rings=4) for k in range(90)]; blob('mond', .95, (-6.4, 7.6, 12 * H + 3.6 + .6), mat=mat('mond', '#ffeec0', 1, 2.2), seg=30, rings=18)
    w = bpy.data.worlds.new('W'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = hexc('#6a6c9c'); w.node_tree.nodes['Background'].inputs[1].default_value = .55
    c = bpy.data.cameras.new('Kam'); c.type = 'ORTHO'; c.ortho_scale = GES; c.clip_end = 300; k = bpy.data.objects.new('Kam', c); s.collection.objects.link(k); s.camera = k
    v = GES * (.5 - FUSS); up = Vector((0, math.sin(TH), math.cos(TH))); vor = Vector((0, math.cos(TH), -math.sin(TH))); k.location = up * v - vor * 60; k.rotation_euler = (pi / 2 - TH, 0, 0)
    s.frame_set(9); s.render.engine = 'CYCLES'; s.cycles.samples = 12 if vorschau else 40; s.cycles.use_denoising = True; s.cycles.max_bounces = 4; s.render.resolution_x, s.render.resolution_y = (450, 1200) if vorschau else (900, 2400); s.render.film_transparent = False; s.view_settings.view_transform = 'Standard'
    render(os.path.join(PREV if vorschau else OUT, 'turmkarte.png')); print('FERTIG', flush=True)

def koepfe():
    d = os.path.join(ROOT, 'client', 'quelle', 'koepfe'); os.makedirs(d, exist_ok=True)
    for h, (hz, dist) in {'knolle': (.62, 2.9), 'pommes': (.66, 3.0), 'suess': (.66, 3.05)}.items():
        reset(); studio(224, 40); bpy.data.objects['Boden'].hide_render = True; bpy.context.scene.render.film_transparent = True; bpy.context.scene.render.image_settings.color_mode = 'RGBA'; figur(h, 0, 0, 0, .25, 1, 'jubeln'); bpy.context.scene.frame_set(8); cam((0, 0, hz), dist, 0, 10, 36); render(os.path.join(d, h + '.png'))

if __name__ == '__main__':
    a = args(); reset(); lib.DET = 1
    if a[0] == 'koepfe': koepfe()
    else: turm(len(a) > 1 and a[1] == 'vorschau')
