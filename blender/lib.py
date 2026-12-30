# Modell-Werkstatt: Formen, gemalte Materialien, Skelett, Clips, Backen, Export.
#
# Aufruf immer über Blender headless, siehe blender/README.md. Alles entsteht aus Code,
# keine fremden Modelle. Blickrichtung der Figuren ist -Y (im glTF +Z), Boden liegt bei z = 0,
# 1 Einheit = 1 m. Alle Knochen haben die Ausrichtung der Welt, dadurch sind Drehungen in den
# Clips einfach Euler-Winkel um X (rechts), Y (hinten) und Z (oben).
import bpy, bmesh, math, os, sys, time
import numpy as np
from mathutils import Vector, Matrix, Euler, noise as mnoise
from mathutils.bvhtree import BVHTree

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'build', 'models')
PREV = os.path.join(ROOT, 'build', 'vorschau')
os.makedirs(OUT, exist_ok=True); os.makedirs(PREV, exist_ok=True)
FPS = 30
pi = math.pi
DET = 1.0  # Feinheit: Gegner bekommen weniger Segmente als Helden


def sg(n, lo=5): return n if DET >= 1 else max(lo, round(n * DET))


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.fps = FPS
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.view_settings.view_transform = 'Standard'
    MATS.clear()


def lerp(a, b, t): return a + (b - a) * t
def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def smooth(x): x = clamp(x); return x * x * (3 - 2 * x)
def hexc(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4) for x in c) + (1.0,)
def mulc(c, k): return tuple(min(1, x * k) for x in c[:3]) + (1.0,)
def mixc(a, b, t): return tuple(lerp(x, y, t) for x, y in zip(a[:3], b[:3])) + (1.0,)


# ------------------------------------------------------------------ Formen
def _obj(name, verts, faces, mat=None, smooth_=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.validate(); me.update()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    if mat: me.materials.append(mat)
    if smooth_: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    return o


def fix_normals(o):
    bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data); bm.free(); return o


def xform(o, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    if isinstance(scale, (int, float)): scale = (scale,) * 3
    m = Matrix.LocRotScale(Vector(loc), Euler(rot, 'XYZ'), Vector(scale))
    o.data.transform(m)
    if scale[0] * scale[1] * scale[2] < 0: o.data.flip_normals()
    o.data.update(); return o


def blob(name, r, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, seg=24, rings=14, fn=None):
    """Kugel mit Radien r, optional verformt durch fn(Vector auf Einheitskugel) -> Vector."""
    if isinstance(r, (int, float)): r = (r, r, r)
    seg = sg(seg, 7); rings = sg(rings, 5)
    vs = [Vector((0, 0, 1))]
    for i in range(1, rings):
        th = pi * i / rings
        for j in range(seg):
            ph = 2 * pi * j / seg
            vs.append(Vector((math.sin(th) * math.cos(ph), math.sin(th) * math.sin(ph), math.cos(th))))
    vs.append(Vector((0, 0, -1)))
    f = []
    for j in range(seg): f.append((0, 1 + j, 1 + (j + 1) % seg))
    for i in range(rings - 2):
        for j in range(seg):
            a = 1 + i * seg + j; b = 1 + i * seg + (j + 1) % seg
            f.append((a, a + seg, b + seg, b))
    last = len(vs) - 1; base = 1 + (rings - 2) * seg
    for j in range(seg): f.append((last, base + (j + 1) % seg, base + j))
    out = []
    for v in vs:
        p = fn(v) if fn else v
        out.append(Vector((p.x * r[0], p.y * r[1], p.z * r[2])))
    o = _obj(name, out, f, mat)
    return xform(o, loc, rot)


def lumpy(amount=.06, scale=1.6, seed=0.0):
    off = Vector((seed * 7.3, seed * 3.1, seed * 5.7))
    def f(v): return v * (1 + amount * mnoise.noise(v * scale + off))
    return f


def catmull(pts, n):
    P = [Vector(p) for p in pts]
    if len(P) == 2: return [P[0].lerp(P[1], i / n) for i in range(n + 1)]
    P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    out = []; segs = len(P) - 3
    for i in range(n + 1):
        x = i / n * segs; k = min(int(x), segs - 1); t = x - k
        a, b, c, d = P[k], P[k + 1], P[k + 2], P[k + 3]
        out.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out


def interp(vals, t):
    if isinstance(vals, (int, float)): return vals
    x = clamp(t) * (len(vals) - 1); i = min(int(x), len(vals) - 2)
    return lerp(vals[i], vals[i + 1], smooth(x - i))


def tube(name, pts, rad, mat=None, seg=10, n=12, cap=True, flat=1.0, flat_axis=None, closed=False):
    """Schlauch entlang einer Kurve, rad ist Zahl oder Liste über die Länge. flat staucht den Querschnitt."""
    seg = sg(seg); n = sg(n, 3) if not closed else sg(n, 14)
    C = catmull(pts, n)
    if closed: C = C[:-1]
    m = len(C); T = []
    for i in range(m):
        a = C[(i - 1) % m] if closed else C[max(0, i - 1)]
        b = C[(i + 1) % m] if closed else C[min(m - 1, i + 1)]
        T.append((b - a).normalized())
    up = Vector(flat_axis) if flat_axis else (Vector((0, 0, 1)) if abs(T[0].z) < .9 else Vector((0, 1, 0)))
    vs, f = [], []; N = (up - T[0] * up.dot(T[0])).normalized()
    for i in range(m):
        N = (N - T[i] * N.dot(T[i])).normalized(); B = T[i].cross(N)
        r = interp(rad, i / max(1, (m if closed else m - 1)))
        for j in range(seg):
            a = 2 * pi * j / seg
            vs.append(C[i] + N * math.cos(a) * r * flat + B * math.sin(a) * r)
    rng = m if closed else m - 1
    for i in range(rng):
        for j in range(seg):
            a = i * seg + j; b = i * seg + (j + 1) % seg; k = ((i + 1) % m) * seg
            f.append((a, b, k + (j + 1) % seg, k + j))
    if cap and not closed:
        for end in (0, 1):
            i = 0 if end == 0 else m - 1; r = interp(rad, i / (m - 1)); d = -T[0] if end == 0 else T[-1]
            ring = [i * seg + j for j in range(seg)]
            for h, k in ((.5, .8), (.85, .42)):
                base = len(vs)
                for j in range(seg):
                    c = vs[i * seg + j]; vs.append(C[i] + (c - C[i]) * k + d * r * h * min(flat, 1))
                for j in range(seg):
                    q = (ring[j], ring[(j + 1) % seg], base + (j + 1) % seg, base + j)
                    f.append(q[::-1] if end == 0 else q)
                ring = [base + j for j in range(seg)]
            tip = len(vs); vs.append(C[i] + d * r * min(flat, 1))
            for j in range(seg):
                t = (ring[j], ring[(j + 1) % seg], tip); f.append(t[::-1] if end == 0 else t)
    return fix_normals(_obj(name, vs, f, mat))


def lathe(name, prof, mat=None, seg=24, loc=(0, 0, 0), rot=(0, 0, 0), wob=0.0, sharp=35):
    """Drehkörper aus Profil [(r, z), …]. r = 0 schließt."""
    seg = sg(seg, 10) if seg > 6 else seg
    vs, f, rows = [], [], []
    for r, z in prof:
        if r <= 1e-6: rows.append([len(vs)]); vs.append(Vector((0, 0, z)))
        else:
            row = []
            for j in range(seg):
                a = 2 * pi * j / seg; k = 1 + wob * mnoise.noise(Vector((math.cos(a) * 1.4, math.sin(a) * 1.4, z * 2.2)))
                row.append(len(vs)); vs.append(Vector((math.cos(a) * r * k, math.sin(a) * r * k, z)))
            rows.append(row)
    for A, B in zip(rows, rows[1:]):
        for j in range(seg):
            j2 = (j + 1) % seg
            if len(A) == 1 and len(B) == 1: continue
            if len(A) == 1: f.append((A[0], B[j], B[j2]))
            elif len(B) == 1: f.append((A[j], B[0], A[j2]))
            else: f.append((A[j], B[j], B[j2], A[j2]))
    o = fix_normals(_obj(name, vs, f, mat))
    return xform(sharpen(o, sharp), loc, rot)


def sharpen(o, deg=35):
    me = o.data
    bm = bmesh.new(); bm.from_mesh(me)
    for e in bm.edges:
        if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(deg): e.smooth = False
    bm.to_mesh(me); bm.free(); return o


def box(name, size, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, bevel=.02, seg=2, jitter=0.0, seed=0, taper=1.0, sub=0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        k = taper if v.co.z > 0 else 1.0
        v.co = Vector((v.co.x * size[0] * k, v.co.y * size[1] * k, v.co.z * size[2]))
    if sub: bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=sub, use_grid_fill=True)
    if bevel > 0: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if e.calc_face_angle(0) > .5], offset=bevel, segments=seg, profile=.6, affect='EDGES')
    if jitter:
        rs = Vector((seed * 1.7, seed * 2.9, seed * 4.1))
        for v in bm.verts: v.co += mnoise.noise_vector(v.co * 2.6 + rs) * jitter
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    if mat: me.materials.append(mat)
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    return xform(sharpen(o, 50), loc, rot)


def plate(name, outline, depth, mat=None, bevel=.01, loc=(0, 0, 0), rot=(0, 0, 0), seg=2):
    """Flache Form aus einem Umriss in der XZ-Ebene, Dicke entlang Y."""
    bm = bmesh.new()
    vs = [bm.verts.new((x, -depth / 2, z)) for x, z in outline]
    face = bm.faces.new(vs)
    r = bmesh.ops.extrude_face_region(bm, geom=[face])
    for v in [g for g in r['geom'] if isinstance(g, bmesh.types.BMVert)]: v.co.y += depth
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if e.calc_face_angle(0) > .7], offset=bevel, segments=seg, profile=.6, affect='EDGES')
    bmesh.ops.triangulate(bm, faces=[x for x in bm.faces if len(x.verts) > 4])
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    if mat: me.materials.append(mat)
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    return xform(sharpen(o, 40), loc, rot)


def leaf(name, L, W, mat=None, bend=.35, fold=.25, n=7, loc=(0, 0, 0), rot=(0, 0, 0), thick=.012, wave=0.0, tipw=.0):
    """Blatt entlang +Z, Wölbung nach -Y."""
    vs, f = [], []; cols = 5; sgn = -1 if bend < 0 else 1; bend = abs(bend)
    for i in range(n + 1):
        t = i / n; w = W * (math.sin(pi * min(1, t * .92 + .06)) ** .75) * (1 - .25 * t) + tipw * t
        ang = bend * t * 1.6; z = L * (math.sin(ang) / max(ang, .001)) * t if bend else L * t
        y = -L * (1 - math.cos(ang)) / max(ang, .001) * t if bend else 0
        for j in range(cols):
            s = (j / (cols - 1) - .5) * 2
            vs.append(Vector((s * w / 2, y * sgn + abs(s) * fold * w * .5 + wave * W * math.sin(t * 9 + s * 2) * abs(s), z)))
    for i in range(n):
        for j in range(cols - 1):
            a = i * cols + j; f.append((a, a + 1, a + cols + 1, a + cols))
    o = _obj(name, vs, f, mat)
    m = o.modifiers.new('d', 'SOLIDIFY'); m.thickness = thick; m.offset = 0
    return xform(apply(o), loc, rot)


def apply(o):
    dg = bpy.context.evaluated_depsgraph_get(); dg.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); old = o.data
    o.modifiers.clear(); o.data = me
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    if old.users == 0: bpy.data.meshes.remove(old)
    return o


def subsurf(o, lv=1):
    m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = lv; return apply(o)


def copy(o, name=None):
    c = o.copy(); c.data = o.data.copy(); c.name = name or o.name + '_k'
    bpy.context.scene.collection.objects.link(c); return c


def mirror(o, name, bones=None):
    """Spiegelt an X, Gewichte .L <-> .R."""
    c = copy(o, name); xform(c, scale=(-1, 1, 1))
    for g in c.vertex_groups:
        if g.name.endswith('.L'): g.name = g.name[:-2] + '.R_'
        elif g.name.endswith('.R'): g.name = g.name[:-2] + '.L_'
    for g in c.vertex_groups: g.name = g.name.rstrip('_')
    return c


class Surf:
    """Punkte auf der Oberfläche eines Körpers finden (Gesicht, Knöpfe, Flecken setzen)."""
    def __init__(self, o):
        dg = bpy.context.evaluated_depsgraph_get(); dg.update(); self.b = BVHTree.FromObject(o, dg)
    def front(self, x, z, off=0.0):
        p, n, _, _ = self.b.ray_cast(Vector((x, -5, z)), Vector((0, 1, 0)))
        return (p + n * off, n) if p else (Vector((x, 0, z)), Vector((0, -1, 0)))
    def dir(self, c, d, off=0.0):
        d = Vector(d).normalized(); c = Vector(c)
        p, n, _, _ = self.b.ray_cast(c + d * 5, -d)
        return (p + n * off, n) if p else (c, d)


def look_rot(n):
    """Euler, der die Achse -Y auf n dreht."""
    return Vector((0, -1, 0)).rotation_difference(Vector(n)).to_euler('XYZ')
def up_rot(n):
    return Vector((0, 0, 1)).rotation_difference(Vector(n)).to_euler('XYZ')


# ------------------------------------------------------------------ Gewichte
def bind(o, bone):
    if isinstance(o, (list, tuple)):
        for x in o: bind(x, bone)
        return o
    o.vertex_groups.clear(); g = o.vertex_groups.new(name=bone); g.add(range(len(o.data.vertices)), 1.0, 'REPLACE'); return o


def bind_fn(o, fn):
    o.vertex_groups.clear(); groups = {}
    for v in o.data.vertices:
        ws = {b: w for b, w in fn(v.co).items() if w > .004}; s = sum(ws.values()) or 1
        for b, w in ws.items():
            if b not in groups: groups[b] = o.vertex_groups.new(name=b)
            groups[b].add([v.index], w / s, 'REPLACE')
    return o


def bind_chain(o, joints, soft=.35):
    """joints: [(bone, Punkt), …] entlang eines Glieds; weiche Übergänge an den Punkten."""
    pts = [Vector(p) for _, p in joints]; names = [b for b, _ in joints]
    def f(co):
        best, bi, bt = 1e9, 0, 0
        for i in range(len(pts) - 1):
            d = pts[i + 1] - pts[i]; t = clamp((co - pts[i]).dot(d) / max(d.length_squared, 1e-9)); q = (co - pts[i] - d * t).length
            if q < best: best, bi, bt = q, i, t
        w = {names[bi]: 1.0}
        if bi + 1 < len(names) - 0 and bt > 1 - soft and bi + 1 < len(names) - 0:
            k = (bt - (1 - soft)) / soft * .5
            if bi + 1 < len(names): w = {names[bi]: 1 - k, names[bi + 1]: k}
        if bi > 0 and bt < soft:
            k = (1 - bt / soft) * .5; w = {names[bi]: 1 - k, names[bi - 1]: k}
        return w
    return bind_fn(o, f)


# ------------------------------------------------------------------ Gemalte Materialien
MATS = {}


def paint(name, col, col2=None, shade=None, rough=.62, metal=0.0, n_scale=3.0, n_amt=.5, grad=None, edge=0.0, edge_col=None,
          spots=None, stripes=None, bump=None, glow=0.0, glow_col=None, ao=.75, ao_dist=.3, rough_var=.08, cracks=None, attr=None, rund=0.0, wear=.02):
    """Handgemalter Look als Knotenmaterial: Grundton + großflächige Farbwolken + Verlauf + Schatten in den Ecken + helle Kanten.
    spots=(scale, size, farbe, stärke) · stripes=(achse, frequenz, farbe, breite) · bump=[(art, scale, stärke)] · cracks=(scale, breite, farbe, glow)"""
    if name in MATS: return MATS[name]
    c1 = hexc(col); c2 = hexc(col2) if col2 else mulc(c1, .72); sh = hexc(shade) if shade else mixc(mulc(c1, .28), (.05, .02, .08, 1), .35)
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N = nt.nodes; L = nt.links
    def nd(t, **kw):
        x = N.new(t)
        for k, v in kw.items(): setattr(x, k, v)
        return x
    def mix(fac, a, b, blend='MIX'):
        x = nd('ShaderNodeMix', data_type='RGBA', blend_type=blend)
        for s, v in ((x.inputs[0], fac), (x.inputs[6], a), (x.inputs[7], b)):
            if hasattr(v, 'links'): L.new(v, s)
            else: s.default_value = v
        return x.outputs[2]
    def math_(op, a, b=0.0, cl=False):
        x = nd('ShaderNodeMath', operation=op, use_clamp=cl)
        for s, v in ((x.inputs[0], a), (x.inputs[1], b)):
            if hasattr(v, 'links'): L.new(v, s)
            else: s.default_value = v
        return x.outputs[0]
    def ramp(v, a, b, to0=0.0, to1=1.0, smooth_=True):
        x = nd('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP' if smooth_ else 'LINEAR'); L.new(v, x.inputs[0])
        for i, q in ((1, a), (2, b), (3, to0), (4, to1)): x.inputs[i].default_value = q
        return x.outputs[0]
    geo = nd('ShaderNodeNewGeometry'); pos = geo.outputs['Position']
    sep = nd('ShaderNodeSeparateXYZ'); L.new(pos, sep.inputs[0])
    if attr:  # eigene Koordinaten je Stein/Brett (Attribut „lp“): jedes Teil sieht anders aus, Kacheln bleiben nahtlos
        at = nd('ShaderNodeAttribute', attribute_name=attr); pos = at.outputs['Vector']
    def noise(scale, detail=3, rough_=.55, dist=0.0, vec=None):
        x = nd('ShaderNodeTexNoise'); L.new(vec or pos, x.inputs['Vector']); x.inputs['Scale'].default_value = scale
        x.inputs['Detail'].default_value = detail; x.inputs['Roughness'].default_value = rough_; x.inputs['Distortion'].default_value = dist
        return x.outputs[0]
    big = noise(n_scale, 3); fine = noise(n_scale * 7, 4, .6)
    c = mix(ramp(big, .5 - .28, .5 + .28, 0, n_amt * 1.6), c1, c2)
    c = mix(ramp(fine, .35, .75, 0, n_amt * .35), c, mulc(c1, 1.25))
    glow_f = None; height = None
    def addh(h, k):
        nonlocal height
        h = math_('MULTIPLY', h, k); height = h if height is None else math_('ADD', height, h)
    if stripes:
        ax, freq, scol, wid = stripes[:4]; phase = stripes[4] if len(stripes) > 4 else 0
        coord = sep.outputs[ax] if ax < 3 else math_('ARCTAN2', sep.outputs[0], sep.outputs[1])
        wob = math_('MULTIPLY', math_('SUBTRACT', noise(5, 2), .5), .12)
        v = math_('SINE', math_('ADD', math_('MULTIPLY', math_('ADD', coord, wob), freq), phase))
        fac = ramp(v, wid - .12, wid + .12); c = mix(fac, c, hexc(scol))
    if spots:
        sc, size, scol, k = spots[:4]
        v = nd('ShaderNodeTexVoronoi'); L.new(pos, v.inputs['Vector']); v.inputs['Scale'].default_value = sc; v.inputs['Randomness'].default_value = 1
        jit = math_('ADD', v.outputs['Distance'], math_('MULTIPLY', math_('SUBTRACT', noise(sc * 3, 2), .5), .25))
        fac = ramp(jit, size * .45, size, k, 0); c = mix(fac, c, hexc(scol))
        addh(ramp(jit, 0, size, 0, 1), spots[4] if len(spots) > 4 else .35)
    if cracks:
        sc, wid, ccol, cg = cracks
        v = nd('ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE'); 
        warp = nd('ShaderNodeVectorMath', operation='ADD'); nn = nd('ShaderNodeTexNoise'); nn.inputs['Scale'].default_value = 3.0; L.new(pos, nn.inputs['Vector'])
        sm = nd('ShaderNodeVectorMath', operation='SCALE'); L.new(nn.outputs['Color'], sm.inputs[0]); sm.inputs['Scale'].default_value = .25
        L.new(pos, warp.inputs[0]); L.new(sm.outputs[0], warp.inputs[1]); L.new(warp.outputs[0], v.inputs['Vector']); v.inputs['Scale'].default_value = sc
        mask = math_('MULTIPLY', ramp(v.outputs['Distance'], wid * .3, wid, 1, 0), ramp(noise(1.7, 1), .42, .56))
        c = mix(mask, c, hexc(ccol)); addh(math_('SUBTRACT', 1.0, mask), .7)
        if cg: glow_f = math_('MULTIPLY', mask, cg)
    if grad:
        z0, z1, gcol, k = grad; c = mix(ramp(sep.outputs[2], z0, z1, k, 0), c, hexc(gcol))
    if ao > 0:
        a = nd('ShaderNodeAmbientOcclusion', samples=8); a.inputs['Distance'].default_value = ao_dist
        aov = a.outputs['AO']; c = mix(ramp(aov, .25, .95, ao, 0), c, sh)
    if edge > 0:
        bv = nd('ShaderNodeBevel', samples=6); bv.inputs['Radius'].default_value = wear
        dt = nd('ShaderNodeVectorMath', operation='DOT_PRODUCT'); L.new(bv.outputs[0], dt.inputs[0]); L.new(geo.outputs['Normal'], dt.inputs[1])
        fac = ramp(dt.outputs['Value'], .995, .90, 0, edge); fac = math_('MULTIPLY', fac, ramp(fine, .3, .6, .35, 1))
        c = mix(fac, c, hexc(edge_col) if edge_col else mixc(mulc(c1, 1.7), (1, .95, .85, 1), .35))
    r = math_('ADD', rough, math_('MULTIPLY', math_('SUBTRACT', fine, .5), rough_var * 4), True)
    for kind, sc, k in (bump or []):
        if kind == 'noise': addh(noise(sc, 5, .6), k)
        elif kind == 'grain':
            mp = nd('ShaderNodeMapping'); L.new(pos, mp.inputs[0]); mp.inputs['Scale'].default_value = (sc, sc, sc * .08); addh(noise(1, 4, .65, .4, mp.outputs[0]), k)
        elif kind == 'grainx':
            mp = nd('ShaderNodeMapping'); L.new(pos, mp.inputs[0]); mp.inputs['Scale'].default_value = (sc * .08, sc, sc); addh(noise(1, 4, .65, .4, mp.outputs[0]), k)
        elif kind == 'cells':
            v = nd('ShaderNodeTexVoronoi', feature='SMOOTH_F1'); L.new(pos, v.inputs['Vector']); v.inputs['Scale'].default_value = sc; addh(v.outputs['Distance'], k)
        elif kind == 'weave':
            w1 = math_('SINE', math_('MULTIPLY', math_('ADD', sep.outputs[0], sep.outputs[1]), sc)); w2 = math_('SINE', math_('MULTIPLY', sep.outputs[2], sc)); addh(math_('MULTIPLY', w1, w2), k * .3)
    bs = nd('ShaderNodeBsdfPrincipled'); bs.name = 'BSDF'
    L.new(c, bs.inputs['Base Color']); L.new(r, bs.inputs['Roughness']); bs.inputs['Metallic'].default_value = metal
    if rund > 0:
        br = nd('ShaderNodeBevel', samples=6); br.inputs['Radius'].default_value = rund; L.new(br.outputs[0], bs.inputs['Normal'])
    if height is not None:
        bp = nd('ShaderNodeBump'); bp.inputs['Strength'].default_value = .55; bp.inputs['Distance'].default_value = .02; L.new(height, bp.inputs['Height']); (L.new(br.outputs[0], bp.inputs['Normal']) if rund > 0 else None); L.new(bp.outputs[0], bs.inputs['Normal'])
    if glow > 0 or glow_f is not None:
        L.new(c, bs.inputs['Emission Color'])
        if glow_f is not None:
            L.new(math_('MULTIPLY', glow_f, 2.5), bs.inputs['Emission Strength'])
        else: bs.inputs['Emission Strength'].default_value = glow * 2.5
    out = nd('ShaderNodeOutputMaterial'); out.name = 'OUT'; L.new(bs.outputs[0], out.inputs[0])
    # Ausgänge fürs Backen
    em = nd('ShaderNodeEmission'); em.name = 'BAKE_COL'; L.new(c, em.inputs[0])
    cb = nd('ShaderNodeCombineColor'); ao2 = nd('ShaderNodeAmbientOcclusion', samples=8); ao2.inputs['Distance'].default_value = max(ao_dist, .3) * 1.3
    L.new(ao2.outputs['AO'], cb.inputs[0]); L.new(r, cb.inputs[1]); cb.inputs[2].default_value = metal
    e2 = nd('ShaderNodeEmission'); e2.name = 'BAKE_ORM'; L.new(cb.outputs[0], e2.inputs[0])
    e3 = nd('ShaderNodeEmission'); e3.name = 'BAKE_GLOW'
    if glow_f is not None: L.new(glow_f, e3.inputs[0])
    else: e3.inputs[0].default_value = (glow, glow, glow, 1)
    m['glow'] = 1 if (glow > 0 or glow_f is not None) else 0
    MATS[name] = m
    return m


# ------------------------------------------------------------------ Zusammenfügen, Skelett
def tag(o, off=None, seed=None):
    """Schreibt lokale Koordinaten als Attribut „lp“ (für paint(attr='lp')); off verschiebt das Muster je Teil."""
    if off is None: rr = np.random.default_rng(seed if seed is not None else len(bpy.data.objects)); off = Vector(rr.uniform(-40, 40, 3))
    a = o.data.attributes.new('lp', 'FLOAT_VECTOR', 'POINT'); c = np.array([(v.co + off)[:] for v in o.data.vertices], 'f'); a.data.foreach_set('vector', c.ravel()); return o


def join(objs, name):
    objs = [o for o in objs if o]
    for o in bpy.context.selected_objects: o.select_set(False)
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    with bpy.context.temp_override(active_object=objs[0], selected_editable_objects=objs, selected_objects=objs, object=objs[0]):
        bpy.ops.object.join()
    objs[0].name = name; objs[0].data.name = name
    return objs[0]


def armature(name, bones):
    """bones: {name: (Kopfpunkt, Elternname|None)}. Alle Knochen zeigen nach +Y → Ausrichtung = Welt."""
    ad = bpy.data.armatures.new(name); ao = bpy.data.objects.new(name, ad); bpy.context.scene.collection.objects.link(ao)
    bpy.context.view_layer.objects.active = ao
    for o in bpy.context.selected_objects: o.select_set(False)
    ao.select_set(True); bpy.ops.object.mode_set(mode='EDIT')
    for b, (h, par) in bones.items():
        e = ad.edit_bones.new(b); e.head = Vector(h); e.tail = Vector(h) + Vector((0, .08, 0)); e.roll = 0
        if par: e.parent = ad.edit_bones[par]
    bpy.ops.object.mode_set(mode='OBJECT')
    for pb in ao.pose.bones: pb.rotation_mode = 'QUATERNION'
    return ao


def attach(mesh, arm):
    mesh.parent = arm; m = mesh.modifiers.new('arm', 'ARMATURE'); m.object = arm
    names = set(b.name for b in arm.data.bones)
    miss = [g.name for g in mesh.vertex_groups if g.name not in names]
    if miss: raise RuntimeError('Knochen fehlen: ' + ', '.join(miss))


def limit_weights(o, n=4):
    for v in o.data.vertices:
        gs = sorted(v.groups, key=lambda g: -g.weight)
        if not gs: raise RuntimeError(f'{o.name}: Punkt ohne Gewicht')
        for g in gs[n:]: o.vertex_groups[g.group].remove([v.index])


# ------------------------------------------------------------------ Clips
def K(t, *keys, ease='smooth'):
    """Schlüsselwerte ((zeit, wert), …) weich verbinden; Werte Zahl oder Tupel."""
    if t <= keys[0][0]: return keys[0][1]
    for (t0, a), (t1, b) in zip(keys, keys[1:]):
        if t <= t1:
            k = (t - t0) / max(1e-6, t1 - t0)
            if ease == 'smooth': k = smooth(k)
            elif ease == 'out': k = 1 - (1 - k) ** 3
            elif ease == 'in': k = k ** 3
            return tuple(lerp(x, y, k) for x, y in zip(a, b)) if isinstance(a, tuple) else lerp(a, b, k)
    return keys[-1][1]


def clip(arm, name, dur, fn, loop=False):
    """fn(t in Sekunden) -> {bone: dict(r=(x,y,z) in Grad, p=(x,y,z), s=Zahl|(x,y,z))}. Wird mit 30 Hz abgetastet."""
    act = bpy.data.actions.new(name); arm.animation_data_create(); arm.animation_data.action = act
    n = max(1, round(dur * FPS)); prev = {}
    used = set()
    for i in range(n + 1): used |= set(fn(i / FPS if not (loop and i == n) else 0.0).keys())
    if 'waffe' in used: used.discard('waffe'); used.add('hand.R')
    for i in range(n + 1):
        t = 0.0 if (loop and i == n) else i / FPS
        pose = fn(t)
        # „waffe“: gewünschte Neigung der Waffe nach vorn in Grad; das Handgelenk gleicht Ober- und Unterarm aus
        if 'waffe' in pose:
            w = pose.pop('waffe'); hr = pose.get('hand.R', {}).get('r', (0, 0, 0)); sm = sum(pose.get(b, {}).get('r', (0, 0, 0))[0] for b in ('arm.R', 'fore.R'))
            pose['hand.R'] = {'r': (w - sm, hr[1], hr[2])}
        for b in used:
            pb = arm.pose.bones[b]; d = pose.get(b, {})
            r = d.get('r', (0, 0, 0)); q = Euler([math.radians(a) for a in r], 'XYZ').to_quaternion()
            if b in prev and prev[b].dot(q) < 0: q.negate()
            prev[b] = q; s = d.get('s', 1.0); s = (s, s, s) if isinstance(s, (int, float)) else s
            pb.rotation_quaternion = q; pb.location = d.get('p', (0, 0, 0)); pb.scale = s
            pb.keyframe_insert('rotation_quaternion', frame=i); pb.keyframe_insert('location', frame=i); pb.keyframe_insert('scale', frame=i)
    act.use_fake_user = True
    tr = arm.animation_data.nla_tracks.new(); tr.name = name; st = tr.strips.new(name, 0, act); st.name = name; tr.mute = True
    arm.animation_data.action = None
    clear_pose(arm); return act


def clear_pose(arm):
    for pb in arm.pose.bones: pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0); pb.scale = (1, 1, 1)


def show(arm, name, t):
    clear_pose(arm)
    arm.animation_data.action = bpy.data.actions[name]
    if hasattr(arm.animation_data, 'action_slot') and arm.animation_data.action.slots: arm.animation_data.action_slot = arm.animation_data.action.slots[0]
    bpy.context.scene.frame_set(int(t * FPS), subframe=(t * FPS) % 1)


# ------------------------------------------------------------------ Vorschau
def studio(size=420, samples=20, bg='#39405a'):
    s = bpy.context.scene
    s.render.engine = 'CYCLES'; s.cycles.samples = samples; s.cycles.use_denoising = True; s.cycles.max_bounces = 3
    s.render.resolution_x = s.render.resolution_y = size; s.render.film_transparent = False
    if 'Licht1' not in bpy.data.objects:
        w = bpy.data.worlds.new('W'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = hexc(bg); w.node_tree.nodes['Background'].inputs[1].default_value = .9
        for n, e, col, rot in (('Licht1', 3.4, (1, .86, .66), (48, 0, -38)), ('Licht2', 1.6, (.5, .7, 1), (62, 0, 150))):
            l = bpy.data.lights.new(n, 'SUN'); l.energy = e; l.color = col; l.angle = .2; o = bpy.data.objects.new(n, l); o.rotation_euler = [math.radians(a) for a in rot]; s.collection.objects.link(o)
        c = bpy.data.cameras.new('Kam'); o = bpy.data.objects.new('Kam', c); s.collection.objects.link(o); s.camera = o
        fl = _obj('Boden', [(-30, -30, 0), (30, -30, 0), (30, 30, 0), (-30, 30, 0)], [(0, 1, 2, 3)], None, False)
        m = bpy.data.materials.new('Boden'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs[0].default_value = hexc('#4a5068'); m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .9; fl.data.materials.append(m)


def cam(target, dist, az=25, el=12, fov=32):
    o = bpy.data.objects['Kam']; o.data.angle = math.radians(fov); a, e = math.radians(az), math.radians(el)
    d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))); o.location = Vector(target) + d * dist
    o.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()


def render(path):
    bpy.context.scene.render.filepath = path; bpy.context.scene.render.image_settings.file_format = 'PNG'; bpy.ops.render.render(write_still=True)


def sheet(name, shots, size=400, cols=3, samples=16):
    """shots: Liste von Funktionen, die Kamera/Pose setzen. Ergebnis: ein Bogen build/vorschau/<name>.png"""
    studio(size, samples); tiles = []
    for i, fn in enumerate(shots):
        fn(); p = os.path.join(PREV, f'_t{i}.png'); render(p)
        im = bpy.data.images.load(p); a = np.empty(len(im.pixels), 'f'); im.pixels.foreach_get(a); tiles.append(a.reshape(size, size, 4)); bpy.data.images.remove(im); os.remove(p)
    rows = math.ceil(len(tiles) / cols); A = np.ones((rows * size, cols * size, 4), 'f')
    for i, t in enumerate(tiles):
        r = rows - 1 - i // cols; c = i % cols; A[r * size:(r + 1) * size, c * size:(c + 1) * size] = t
    im = bpy.data.images.new('bogen', cols * size, rows * size); im.pixels.foreach_set(A.ravel()); im.filepath_raw = os.path.join(PREV, name + '.png'); im.file_format = 'PNG'; im.save(); bpy.data.images.remove(im)
    print('BOGEN', os.path.join(PREV, name + '.png'))


# ------------------------------------------------------------------ Backen
def unwrap(o, margin=.004, angle=62):
    bpy.context.view_layer.objects.active = o
    for x in bpy.context.selected_objects: x.select_set(False)
    o.select_set(True); 
    if not o.data.uv_layers: o.data.uv_layers.new(name='UVMap')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=margin, area_weight=.3, scale_to_bounds=False)
    bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(margin=margin, rotate=True, shape_method='AABB')
    bpy.ops.object.mode_set(mode='OBJECT')


def bake(o, name, res=1024, samples=10, hide=()):
    """Farbe (Leuchten im Alphakanal), ORM und Normalen in Texturen backen. Danach hat o genau ein Material."""
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.use_denoising = False; s.render.bake.margin = max(4, res // 128); s.render.bake.margin_type = 'EXTEND'
    for h in hide: h.hide_render = True
    for n in ('Boden',):
        if n in bpy.data.objects: bpy.data.objects[n].hide_render = True
    mats = [m for m in o.data.materials]; bpy.context.view_layer.objects.active = o
    for x in bpy.context.selected_objects: x.select_set(False)
    o.select_set(True); files = {}; has_glow = any(m.get('glow') for m in mats)
    arrs = {}
    for kind in ['COL', 'ORM', 'NOR'] + (['GLOW'] if has_glow else []):
        im = bpy.data.images.new(f'{name}_{kind}', res, res, alpha=False, float_buffer=False); im.colorspace_settings.name = 'sRGB' if kind == 'COL' else 'Non-Color'
        if kind == 'NOR': im.generated_color = (.5, .5, 1, 1)
        for m in mats:
            nt = m.node_tree; t = nt.nodes.get('ZIEL') or nt.nodes.new('ShaderNodeTexImage'); t.name = 'ZIEL'; t.image = im; nt.nodes.active = t
            for l in list(nt.nodes['OUT'].inputs[0].links): nt.links.remove(l)
            src = nt.nodes['BSDF'] if kind == 'NOR' else nt.nodes['BAKE_' + kind]; nt.links.new(src.outputs[0], nt.nodes['OUT'].inputs[0])
        s.cycles.samples = samples if kind != 'GLOW' else 2
        t0 = time.time(); bpy.ops.object.bake(type='NORMAL' if kind == 'NOR' else 'EMIT', use_clear=(kind != 'NOR')); print(f'BACKEN {name} {kind} {time.time() - t0:.0f}s', flush=True)
        a = np.empty(res * res * 4, 'f'); im.pixels.foreach_get(a); arrs[kind] = a.reshape(res, res, 4)
        files[kind] = im
    for m in mats:
        nt = m.node_tree
        for l in list(nt.nodes['OUT'].inputs[0].links): nt.links.remove(l)
        nt.links.new(nt.nodes['BSDF'].outputs[0], nt.nodes['OUT'].inputs[0])
    d = os.path.join(OUT, 'tex'); os.makedirs(d, exist_ok=True)
    if has_glow:
        im = bpy.data.images.new(name + '_rgba', res, res, alpha=True); im.alpha_mode = 'CHANNEL_PACKED'; a = arrs['COL'].copy(); a[..., 3] = 1 - .8 * np.clip(arrs['GLOW'][..., 0], 0, 1); im.pixels.foreach_set(a.ravel())
        files['COL'] = im
    for k in ('COL', 'ORM', 'NOR'): files[k].filepath_raw = os.path.join(d, f'{name}_{k.lower()}.png'); files[k].file_format = 'PNG'; files[k].save()
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    def tex(k, cs):
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.join(d, f'{name}_{k.lower()}.png')); t.image.colorspace_settings.name = cs; t.image.alpha_mode = 'CHANNEL_PACKED'; return t
    tc = tex('COL', 'sRGB'); nt.links.new(tc.outputs[0], b.inputs['Base Color'])
    to = tex('ORM', 'Non-Color'); sp = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(to.outputs[0], sp.inputs[0]); nt.links.new(sp.outputs[1], b.inputs['Roughness']); nt.links.new(sp.outputs[2], b.inputs['Metallic'])
    tn = tex('NOR', 'Non-Color'); nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(tn.outputs[0], nm.inputs[1]); nt.links.new(nm.outputs[0], b.inputs['Normal'])
    o.data.materials.clear(); o.data.materials.append(m)
    o.data.polygons.foreach_set('material_index', [0] * len(o.data.polygons)); o.data.update()
    return m


def lod(o, ratio, name):
    c = copy(o, name); arm = None
    for m in list(c.modifiers):
        if m.type == 'ARMATURE': arm = m.object; c.modifiers.remove(m)
    d = c.modifiers.new('dec', 'DECIMATE'); d.ratio = ratio; d.use_collapse_triangulate = True
    dg = bpy.context.evaluated_depsgraph_get(); dg.update(); me = bpy.data.meshes.new_from_object(c.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg); c.modifiers.clear(); c.data = me; me.name = name
    if arm: c.parent = arm; m = c.modifiers.new('arm', 'ARMATURE'); m.object = arm
    return c


def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)


def export(name, objs, anim=True):
    for x in bpy.context.selected_objects: x.select_set(False)
    for o in objs: o.hide_set(False); o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    p = os.path.join(OUT, name + '.glb')
    bpy.ops.export_scene.gltf(filepath=p, export_format='GLB', use_selection=True, export_yup=True, export_apply=False, export_animations=anim,
                              export_animation_mode='NLA_TRACKS', export_force_sampling=True, export_frame_step=1, export_optimize_animation_size=True,
                              export_skins=True, export_influence_nb=4, export_tangents=False, export_normals=True, export_texcoords=True, export_image_format='AUTO', export_materials='EXPORT', export_extras=True,
                              export_def_bones=False, export_reset_pose_bones=True, export_rest_position_armature=True)
    print('EXPORT', p, os.path.getsize(p) // 1024, 'KB', [(o.name, tris(o)) for o in objs if o.type == 'MESH'], flush=True)


def args():
    a = sys.argv; return a[a.index('--') + 1:] if '--' in a else []
