# Kartoffelkeller: Architektur, Requisiten, Aufsammelbares, Bodenplatte.
#   blender -b -P blender/keller.py -- mauer|dinge|boden [vorschau|backen]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import lib
from helden import obj
S_, C_, T_ = math.sin, math.cos, 2 * pi
RNG = np.random.default_rng(7)
def U(a, b): return float(RNG.uniform(a, b))


def mats():
    m = {}
    st = dict(rough=.78, n_scale=1.3, n_amt=.8, attr='lp', rund=.035, edge=.75, wear=.045, bump=[('noise', 9, .5), ('noise', 3, .5), ('cells', 5, .25)], ao=.85, ao_dist=.35)
    m['stein'] = paint('k_stein', '#8288ae', '#5c6088', shade='#171530', edge_col='#c6cdec', **st); m['stein2'] = paint('k_stein2', '#746f9a', '#514f78', shade='#171530', edge_col='#b8b4e0', **st); m['stein3'] = paint('k_stein3', '#7d9aa6', '#54707e', shade='#141c30', edge_col='#c4e4ea', **st)
    m['fuge'] = paint('k_fuge', '#3a3856', '#29273f', shade='#0e0c1c', rough=.95, n_scale=3, bump=[('noise', 12, .8)])
    m['holz'] = paint('k_holz', '#a86c40', '#7a4a2c', shade='#220f14', rough=.65, n_scale=1.6, n_amt=.6, attr='lp', rund=.02, edge=.7, wear=.03, edge_col='#e8b47c', bump=[('grain', 18, .9), ('noise', 5, .3)], ao_dist=.25); m['holzx'] = paint('k_holzx', '#a86c40', '#7a4a2c', shade='#220f14', rough=.65, n_scale=1.6, n_amt=.6, attr='lp', rund=.02, edge=.7, wear=.03, edge_col='#e8b47c', bump=[('grainx', 18, .9), ('noise', 5, .3)], ao_dist=.25)
    m['dunkel'] = paint('k_dunkel', '#6c4434', '#4a2d28', shade='#160a10', rough=.7, n_scale=1.6, attr='lp', rund=.02, edge=.6, wear=.03, edge_col='#b07c5c', bump=[('grain', 18, .9)], ao_dist=.25)
    m['eisen'] = paint('k_eisen', '#5e6884', '#434a66', shade='#0e1026', rough=.42, metal=.7, n_scale=3, edge=.8, edge_col='#b4c4e4', bump=[('cells', 9, .5)], ao_dist=.15); m['gold'] = paint('k_gold', '#ffca44', '#e2962c', shade='#5a2408', rough=.25, metal=.85, edge=.7, edge_col='#fff4c8', n_scale=4, bump=[('cells', 8, .3)], ao_dist=.15)
    m['sack'] = paint('k_sack', '#d2a870', '#ac8250', shade='#3c2020', rough=.92, n_scale=2.4, bump=[('weave', 60, .5), ('noise', 6, .6)], ao_dist=.3); m['kart'] = paint('k_kart', '#e6b060', '#c4863c', shade='#4c2414', rough=.6, n_scale=3, attr='lp', spots=(9, .2, '#94582a', .8, .6), ao_dist=.2)
    m['moos'] = paint('k_moos', '#5f9a4a', '#3c7048', shade='#0e2c2c', rough=.95, n_scale=4, bump=[('noise', 26, 1), ('cells', 14, .8)]); m['kraut'] = paint('k_kraut', '#7cc84a', '#46963c', shade='#0c3428', rough=.5, n_scale=4, edge=.3)
    m['wachs'] = paint('k_wachs', '#fff0cc', '#ecd09a', shade='#8a5040', rough=.45, n_scale=4, ao_dist=.15); m['rot'] = paint('k_rot', '#d43a3c', '#a02234', shade='#380818', rough=.75, n_scale=2, bump=[('noise', 9, .3)]); m['glas'] = paint('k_glas', '#58b890', '#348a78', shade='#082830', rough=.10, n_scale=4, ao_dist=.15); m['glas2'] = paint('k_glas2', '#c85a7a', '#942c58', shade='#300820', rough=.10, n_scale=4, ao_dist=.15); m['glas3'] = paint('k_glas3', '#f0b040', '#d07c24', shade='#4a1c08', rough=.10, n_scale=4, ao_dist=.15)
    m['pilz'] = paint('k_pilz', '#5ae0d8', '#2c9ec0', shade='#0c2850', rough=.35, n_scale=5, glow=.55, ao=.4); m['stiel'] = paint('k_stiel', '#dcecec', '#a8c4d0', shade='#2c3c5c', rough=.7); m['erde'] = paint('k_erde', '#5a4040', '#3c2a30', shade='#120a12', rough=.95, bump=[('noise', 14, 1)], n_scale=3)
    m['flamme'] = paint('k_flamme', '#ffb444', rough=.4, ao=0, n_amt=.2, glow=1.0); m['mond'] = paint('k_mond', '#a8d4ff', rough=.4, ao=0, n_amt=.1, glow=.9); m['herz'] = paint('k_herz', '#ff5a78', '#e03060', shade='#6a0828', rough=.25, glow=.25, edge=.4, ao=.4); m['blatt'] = paint('k_blatt2', '#8ae05a', '#54a840', shade='#0c3428', rough=.45); m['blau'] = paint('k_blau', '#4a8ae0', '#2c60b4', shade='#0c1844', rough=.4, edge=.5, metal=.2, n_scale=3)
    m['goldk'] = paint('k_goldk', '#ffd658', '#f0a830', shade='#7a3408', rough=.28, metal=.35, n_scale=5, glow=.16, spots=(9, .16, '#c87a1c', .7, .6), ao=.4); m['knochen'] = paint('k_knochen', '#f0e4cc', '#cdbb9c', shade='#4c3440', rough=.65, n_scale=4, edge=.3)
    m['papier'] = paint('k_papier', '#f4e2b8', '#dcc08c', shade='#5c3a30', rough=.85); return m


def stones(m, x0, x1, z0, z1, y=0, depth=.30, skip=None, rows=.40, front=.10, jit=.012, sc=1.0):
    p = [box('fuge', (x1 - x0, .12, z1 - z0), ((x0 + x1) / 2, y + depth * .5 + .10, (z0 + z1) / 2), mat=m['fuge'], bevel=0)]; z = z0; k = 0
    while z < z1 - .08:
        h = min(rows * U(.82, 1.2), z1 - z); h = z1 - z if z1 - z - h < .2 else h; x = x0
        while x < x1 - .05:
            w = U(.42, .95) * sc; w = x1 - x if x1 - x - w < .3 else w; c = (x + w / 2, z + h / 2)
            if not (skip and skip(c[0], c[1], w, h)):
                o = box('s%d' % k, (w - .035, depth, h - .035), mat=m[['stein', 'stein', 'stein2', 'stein3'][int(U(0, 4))]], bevel=.045, seg=1, jitter=jit * 1.6, seed=k); xform(o, rot=(U(-.03, .03), U(-.012, .012), U(-.03, .03))); xform(o, loc=(c[0], y + depth / 2 - U(0, front), c[1])); tag(o); p.append(o); k += 1
            x += w
        z += h
    return p


def beam(m, size, loc, rot=(0, 0, 0), mat='holz', seed=0): return tag(box('balken', size, loc, rot, m[mat], min(size) * .10, 1, .012, seed))


def moss(m, p, spots):
    for i, (x, y, z, r) in enumerate(spots): p.append(blob('moos%d' % i, (r, r * .4, r * .35), (x, y, z), mat=m['moos'], seg=9, rings=6, fn=lumpy(.4, 3, i)))


def frame(m, p, W=4, H=3.1):
    """Holzfachwerk vor der Mauer: Sockelsteine, Kopfbalken, zwei Pfosten."""
    p.append(beam(m, (W + .02, .26, .28), (0, -.03, H - .1), mat='holzx', seed=3))
    for sx in (-1, 1): p.append(beam(m, (.13, .22, H - .3), (sx * (W / 2 - .07), -.02, (H - .3) / 2), seed=5 + sx))


def cap(p, m, W=4, H=3.1): p += [o for o in stones(m, -W / 2, W / 2, H + .04, H + .34, y=-.06, depth=.5, front=.05, rows=.3)]


# ---------------------------------------------------------------- Mauer
def wand_a(m): p = stones(m, -2, 2, 0, 3.0); frame(m, p); cap(p, m); moss(m, p, [(-1.1, -.02, .05, .3), (.8, -.03, .9, .16), (1.4, -.02, .04, .35)]); return p
def wand_b(m):
    p = stones(m, -2, 2, 0, 3.0, rows=.5, sc=1.25); frame(m, p); cap(p, m); p += [beam(m, (.12, .14, 3.2), (-1.0, -.10, 1.45), (0, .60, 0), seed=9), beam(m, (.12, .14, 3.2), (1.0, -.10, 1.45), (0, -.60, 0), seed=10)]
    ho = lathe('huf', [(0, .03), (.13, .03), (.15, 0), (0, 0)], m['eisen'], 14, loc=(0, -.17, 2.62), rot=(pi / 2, 0, 0)); p.append(ho); moss(m, p, [(.2, -.03, .04, .4)]); return p
def arch(m, p, r, zc, n=11, d=.4, w=.30):
    for i in range(n):
        a = -pi / 2 * 1.02 + pi * 1.02 * i / (n - 1); o = box('bg%d' % i, (r * pi / (n - 1) * 1.12, d, w * (1.18 if i == n // 2 else 1)), mat=m['stein3' if i % 2 else 'stein'], bevel=.04, seg=1, jitter=.012, seed=i); xform(o, loc=(0, -.08, r + w / 2)); xform(o, rot=(0, a, 0)); xform(o, loc=(0, 0, zc)); p.append(tag(o))
def wand_fass(m):
    r = 1.12; zc = 1.25; p = stones(m, -2, 2, 0, 3.0, skip=lambda x, z, w, h: abs(x) < r + .12 and z < zc or math.hypot(x, z - zc) < r + .22); frame(m, p); cap(p, m); arch(m, p, r + .02, zc)
    for sx in (-1, 1):
        for i in range(3): p.append(tag(box('gw%d%d' % (sx, i), (.30, .4, .40), (sx * (r + .15), -.02, .21 + i * .41), mat=m['stein' if i % 2 else 'stein3'], bevel=.04, seg=1, jitter=.012, seed=i)))
    p.append(box('tief', (2.6, .1, 2.6), (0, .95, 1.25), mat=m['fuge'], bevel=0)); fz = 1.18; R = .98
    p.append(lathe('dk', [(0, -.02), (R * .9, -.02), (R * .9, .04), (0, .04)], m['dunkel'], 28, loc=(0, .10, fz), rot=(pi / 2, 0, 0)))
    for i in range(9): x = (i - 4) * R * .2; hh = 2 * math.sqrt(max(.02, (R * .9) ** 2 - x * x)); p.append(tag(box('db%d' % i, (R * .19, .06, hh * .985), (x, .055, fz), mat=m['holz'], bevel=.015, seg=1, jitter=.006, seed=i)))
    p.append(tube('rf', [(S_(a) * R, 0.02, fz + C_(a) * R) for a in [T_ * i / 24 for i in range(24)]], .075, m['eisen'], seg=7, n=40, closed=True, flat=1)); p.append(beam(m, (1.7, .10, .18), (0, -.02, fz + .32), mat='holzx', seed=21))
    p += [tube('hahn', [(0, .02, .62), (0, -.20, .62), (0, -.26, .52)], [.06, .05, .045], m['gold'], seg=9, n=7), box('hg', (.16, .04, .05), (0, -.17, .73), mat=m['gold'], bevel=.015), lathe('tr', [(0, .0), (.13, 0), (.17, .22), (.155, .22), (.12, .04), (0, .04)], m['holz'], 14, loc=(0, -.28, .0))]
    for sx in (-1, 1): p.append(beam(m, (.36, .5, .28), (sx * .62, .2, .12), (0, -sx * .25, 0), mat='dunkel', seed=30 + sx))
    return p
def wand_regal(m):
    p = stones(m, -2, 2, 0, 3.0); frame(m, p); cap(p, m)
    for sx in (-1.5, 1.5): p.append(beam(m, (.10, .42, 2.5), (sx, -.24, 1.25), mat='dunkel', seed=int(sx * 7)))
    k = 0
    for z in (.42, 1.05, 1.68, 2.3):
        p.append(beam(m, (3.1, .44, .07), (0, -.24, z), mat='holzx', seed=int(z * 10))); x = -1.32
        if z > 2.2: break
        while x < 1.3:
            t = int(U(0, 6)); w = .20
            if t < 2: r = U(.09, .12); h = U(.24, .34); p.append(lathe('gl%d' % k, [(0, 0), (r, 0), (r * 1.05, h * .1), (r * 1.05, h * .72), (r * .75, h * .84), (r * .75, h * .9), (0, h * .9)], m[['glas', 'glas2', 'glas3'][int(U(0, 3))]], 12, loc=(x, -.26 + U(-.05, .05), z + .035))); p.append(lathe('gd%d' % k, [(0, h * .98), (r * .85, h * .98), (r * .85, h * .84), (0, h * .84)], m['rot' if U(0, 1) > .5 else 'sack'], 12, loc=(x, -.26, z + .035))); w = r * 2 + .06
            elif t < 4: h = U(.36, .46); r = .065; p.append(lathe('fl%d' % k, [(0, 0), (r, 0), (r, h * .55), (r * .4, h * .74), (r * .4, h), (0, h)], m[['glas', 'glas3', 'glas2'][int(U(0, 3))]], 10, loc=(x, -.26 + U(-.06, .06), z + .035))); w = .17
            elif t == 4: 
                for j in range(5): p.append(tag(blob('ka%d_%d' % (k, j), U(.075, .10), (x + .1 + (j % 3) * .11 - .1, -.24 + (j % 2) * .07, z + .11 + (j > 2) * .10), mat=m['kart'], seg=9, rings=6, fn=lumpy(.2, 2, j))))
                w = .36
            else: p.append(tag(box('ks%d' % k, (.26, .28, .20), (x + .06, -.25, z + .135), (0, 0, U(-.2, .2)), m['holzx'], .012, 1, .004, k))); w = .34
            x += w + U(.02, .08); k += 1
    return p
def wand_fenster(m):
    p = stones(m, -2, 2, 0, 3.0, skip=lambda x, z, w, h: abs(x) < .72 and 1.55 < z < 2.75); frame(m, p); cap(p, m); p.append(box('him', (1.5, .05, 1.2), (0, .165, 2.15), mat=m['mond'], bevel=0))
    for z, w, h in ((1.52, 1.75, .16), (2.68, 1.7, .22)): p.append(tag(box('si%d' % int(z * 10), (w, .55, h), (0, .0, z), mat=m['stein3'], bevel=.04, seg=1, jitter=.012, seed=int(z * 9))))
    for sx in (-1, 1): p.append(tag(box('la%d' % sx, (.2, .5, 1.05), (sx * .74, .02, 2.1), mat=m['stein'], bevel=.04, seg=1, jitter=.012, seed=sx + 4)))
    for i in range(4): p.append(tube('git%d' % i, [((i - 1.5) * .32, .02, 1.55), ((i - 1.5) * .32, .02, 2.62)], .035, m['eisen'], seg=7, n=3))
    p.append(box('gq', (1.35, .05, .07), (0, .0, 2.12), mat=m['eisen'], bevel=.012)); moss(m, p, [(-.4, -.24, 1.62, .22), (.3, -.25, 1.62, .15), (.45, -.2, 1.45, .13)])
    for i, x in enumerate((-.5, .1, .55)): p.append(tube('ra%d' % i, [(x, -.28, 1.6), (x + .05, -.32, 1.3), (x - .06, -.22, .95 - .1 * i), (x + .02, -.2, .7)], [.022, .02, .014, .005], m['kraut'], seg=6, n=10)); [p.append(leaf('rb%d%d' % (i, j), .15, .10, m['kraut'], loc=(x, -.27, 1.45 - j * .2), rot=(2.0, 0, (-1) ** j * .9))) for j in range(4)]
    return p
def wand_tor(m):
    r = .95; zc = 1.55; p = stones(m, -2, 2, 0, 3.0, skip=lambda x, z, w, h: abs(x) < r + .10 and z < zc or math.hypot(x, z - zc) < r + .2); frame(m, p); cap(p, m); arch(m, p, r + .02, zc, 11, .5, .32); p.append(box('tief', (2.3, .1, 2.8), (0, .75, 1.3), mat=m['fuge'], bevel=0))
    for sx in (-1, 1):
        for i in range(4): p.append(tag(box('gw%d%d' % (sx, i), (.32, .5, .37), (sx * (r + .17), -.05, .20 + i * .385), mat=m['stein' if i % 2 else 'stein3'], bevel=.04, seg=1, jitter=.012, seed=i)))
    for i in range(6): x = (i - 2.5) * .32; h = zc + math.sqrt(max(.01, r * r - x * x)); p.append(box('gs%d' % i, (.08, .07, h), (x, .10, h / 2), mat=m['eisen'], bevel=.014, seg=1))
    for z in (.45, 1.05, 1.65, 2.2): p.append(box('gz%d' % int(z * 10), (1.9 if z < 2 else 1.3, .05, .08), (0, .07, z), mat=m['eisen'], bevel=.012, seg=1))
    q = blob('sch', (.16, .13, .18), (0, -.32, zc + r + .30), mat=m['knochen'], seg=12, rings=9); p.append(q); [p.append(blob('sa%d' % s, (.045, .03, .05), (s * .06, -.44, zc + r + .30), mat=m['fuge'], seg=7, rings=5)) for s in (-1, 1)]; return p
def pfeiler(m):
    p = []; z = 0
    for i in range(6): h = U(.48, .60); p.append(tag(box('e%d' % i, (.92 * U(.94, 1.03), .92 * U(.94, 1.03), h - .03), (0, 0, z + h / 2), (0, 0, U(-.04, .04)), m[['stein', 'stein2', 'stein3'][i % 3]], .06, 1, .02, i))); z += h
    p.append(tag(box('ek', (1.12, 1.12, .30), (0, 0, z + .13), mat=m['stein3'], bevel=.06, seg=1, jitter=.015, seed=8))); p.append(tag(box('es', (1.14, 1.14, .26), (0, 0, .12), mat=m['stein'], bevel=.06, seg=1, jitter=.015, seed=9))); moss(m, p, [(.3, -.55, .2, .3)]); return p
def bruestung(m):
    p = stones(m, -2, 2, 0, .52, y=-.02, depth=.42, rows=.5, front=.06)
    for i in range(5): p.append(tag(box('kr%d' % i, (.79, .60, .16), ((i - 2) * .80, .18, .60), (0, 0, U(-.02, .02)), m['stein3' if i % 2 else 'stein'], .035, 1, .012, 40 + i)))
    return p
def saeule_a(m):
    p = []; z = .30; p.append(tag(box('so', (2.0, 2.0, .24), (0, 0, .12), mat=m['stein3'], bevel=.06, seg=1, jitter=.02, seed=1))); p.append(tag(lathe('wu', [(0, .22), (.90, .22), (.96, .32), (.90, .42), (0, .42)], m['stein'], 14, sharp=60)))
    for i in range(4):
        h = .52; n = 7; z = .42 + i * h
        for j in range(n):
            a = T_ * (j + (i % 2) * .5) / n; o = box('t%d%d' % (i, j), (.72, .34, h - .03), mat=m[['stein', 'stein2', 'stein3', 'stein'][int(U(0, 4))]], bevel=.045, seg=1, jitter=.014, seed=i * 9 + j); xform(o, loc=(0, -.62 + U(-.02, .03), 0)); xform(o, rot=(0, 0, a)); xform(o, loc=(0, 0, z + h / 2)); p.append(tag(o))
    p.append(lathe('kern', [(0, .4), (.6, .4), (.6, 2.5), (0, 2.5)], m['fuge'], 10)); p.append(tag(lathe('ka', [(0, 2.50), (.86, 2.50), (1.0, 2.66), (1.0, 2.80), (0, 2.80)], m['stein3'], 14, sharp=60))); p.append(tube('ri', [(S_(a) * .86, C_(a) * .86, 1.46) for a in [T_ * i / 16 for i in range(16)]], .06, m['eisen'], seg=7, n=30, closed=True)); moss(m, p, [(.4, -.78, .42, .3), (-.6, -.6, .3, .34), (0, .85, .3, .3)]); return p
def saeule_b(m):
    """Fässerstapel als zweite Säulenart."""
    p = []
    for i, (x, y, z, s) in enumerate([(-.46, -.30, 0, 1), (.46, -.34, 0, .97), (.02, .48, 0, 1), (.0, -.06, 1.06, .92)]): q = fass_teile(m, 1.0); [xform(o, rot=(0, 0, i * 1.3), scale=(.46 * s, .46 * s, 1.04 * s)) for o in q]; [xform(o, loc=(x, y, z)) for o in q]; p += q
    p += [blob('sa', (.40, .34, .22), (.52, .42, .22), mat=m['sack'], seg=14, rings=10, fn=lumpy(.2, 1.6, 4))]
    k = kerzen(m); [xform(o, loc=(0, -.06, 2.02)) for o in k]; p += k; return p


# ---------------------------------------------------------------- Dinge
def fass_teile(m, H=1.0):
    """Fass mit Radius ~1 (vor Skalierung) und Höhe H; Dauben einzeln, damit Fugen echt sind."""
    p = []; n = 12
    for i in range(n):
        a = T_ * i / n; vs, f = [], []; w = pi / n * .965
        for k in range(6):
            t = k / 5; r = .84 + .16 * S_(pi * t); 
            for s in (-1, 1):
                for q in (0, 1): rr = r - q * .10; vs.append(Vector((S_(a + s * w) * rr, -C_(a + s * w) * rr, t * H)))
        for k in range(5): b = k * 4; f += [(b, b + 2, b + 6, b + 4), (b + 1, b + 5, b + 7, b + 3), (b, b + 4, b + 5, b + 1), (b + 2, b + 3, b + 7, b + 6)]
        f += [(0, 1, 3, 2), (20, 22, 23, 21)]; o = fix_normals(obj('da%d' % i, vs, f, m['holz' if i % 3 else 'dunkel'])); p.append(tag(sharpen(o, 40)))
    for z in (.12, .34, .66, .88): r = .84 + .16 * S_(pi * z) + .02; p.append(lathe('rf%d' % int(z * 100), [(r - .04, (z - .035) * H), (r + .01, (z - .035) * H), (r + .01, (z + .035) * H), (r - .04, (z + .035) * H)], m['eisen'], 24))
    p.append(tag(lathe('dk', [(0, .95 * H), (.80, .95 * H), (.80, .90 * H), (0, .90 * H)], m['dunkel'], 20))); return p
def fass(m): p = fass_teile(m, 1.0); [xform(o, scale=(.52, .52, 1.12)) for o in p]; return p
def kiste(m):
    p = []; s = .92; h = .74
    for ax in (0, 1):
        for sd in (-1, 1):
            for i in range(3): z = .13 + i * .235; o = box('br%d%d%d' % (ax, sd, i), (s, .05, .21), (0, sd * (s / 2 - .03), z + .02), mat=m['holzx'], bevel=.012, seg=1, jitter=.008, seed=i + ax * 3 + sd); xform(o, rot=(0, 0, ax * pi / 2)); p.append(tag(o))
    for sx in (-1, 1):
        for sy in (-1, 1): p.append(beam(m, (.11, .11, h + .06), (sx * (s / 2 - .01), sy * (s / 2 - .01), h / 2 + .03), mat='dunkel', seed=sx * 2 + sy))
    p.append(tag(box('bo', (s * .94, s * .94, .05), (0, 0, .06), mat=m['dunkel'], bevel=0)))
    for i in range(17): r = .30 * math.sqrt(U(0, 1)); a = U(0, T_); o = blob('k%d' % i, (U(.12, .17), U(.11, .14), U(.10, .13)), mat=m['kart'], seg=11, rings=8, fn=lumpy(.2, 1.8, i)); xform(o, (S_(a) * r, C_(a) * r, .64 + (i % 3) * .05 + (.12 if r < .16 else 0)), (U(0, 3), U(0, 3), U(0, 3))); p.append(tag(o))
    return p
def t_daube(m): return [tag(box('d', (.16, .05, .62), mat=m['holz'], bevel=.012, seg=1, jitter=.02, seed=3, sub=1))]
def t_brett(m): return [tag(box('d', (.40, .05, .17), mat=m['holzx'], bevel=.012, seg=1, jitter=.02, seed=5, sub=1))]
def t_ring(m): return [tube('r', [(S_(a) * .42, C_(a) * .42, .05 * S_(a * 2)) for a in [lerp(0, 4.4, i / 14) for i in range(15)]], .035, m['eisen'], seg=6, n=18)]
def t_stein(m): return [tag(box('d', (.26, .22, .18), mat=m['stein'], bevel=.04, seg=1, jitter=.03, seed=5))]
def truhe_u(m):
    p = [];
    for i in range(3): p.append(tag(box('v%d' % i, (1.06, .70, .17), (0, 0, .12 + i * .175), mat=m['holzx' if i % 2 else 'dunkel'], bevel=.018, seg=1, jitter=.006, seed=i)))
    p.append(box('innen', (.94, .58, .04), (0, 0, .545), mat=m['goldk'], bevel=.01))
    for sx in (-.40, .40): p.append(box('b%d' % int(sx * 10), (.11, .74, .56), (sx, 0, .29), mat=m['gold'], bevel=.014, seg=1))
    for i in range(12): p.append(tag(blob('go%d' % i, .075, (U(-.42, .42), U(-.22, .22), .58), mat=m['goldk'], seg=9, rings=6, fn=lumpy(.2, 2, i))))
    p.append(box('sl', (.20, .06, .22), (0, -.37, .42), mat=m['gold'], bevel=.02)); return p
def truhe_d(m):
    """Deckel, Drehpunkt an der hinteren Kante."""
    n = 7; p = []
    for i in range(n): a = lerp(-pi / 2, pi / 2, (i + .5) / n); o = box('d%d' % i, (1.06, .17, .06), mat=m['holzx' if i % 2 else 'dunkel'], bevel=.014, seg=1, jitter=.004, seed=i); xform(o, loc=(0, 0, .34)); xform(o, rot=(-a, 0, 0)); p.append(tag(o))
    for sx in (-.40, .40): p.append(tube('b%d' % int(sx * 10), [(sx, S_(a) * .37, C_(a) * .37) for a in [lerp(-pi / 2, pi / 2, i / 10) for i in range(11)]], .045, m['gold'], seg=7, n=14, flat=.6))
    for o in p: xform(o, scale=(1, 1, .72)); xform(o, loc=(0, -.35, 0))
    p.append(box('sl', (.18, .05, .12), (0, -.73, .02), mat=m['gold'], bevel=.02)); return p
def sack(m):
    p = [blob('s', (.42, .36, .46), (0, 0, .40), mat=m['sack'], seg=18, rings=13, fn=lambda v: lumpy(.12, 1.8, 3)(Vector((v.x * (1 + .18 * max(0, -v.z)), v.y * (1 + .18 * max(0, -v.z)), max(-.86, v.z))))), lathe('r', [(.17, .74), (.26, .84), (.30, .92), (.24, .90), (.14, .80)], m['sack'], 16, wob=.3)]
    p.append(tube('sn', [(S_(a) * .19, C_(a) * .19, .77) for a in [T_ * i / 10 for i in range(10)]], .025, m['rot'], seg=6, n=18, closed=True)); [p.append(tag(blob('k%d' % i, (.11, .10, .09), (S_(i * 2.1) * .10, C_(i * 2.1) * .10, .88 + .03 * i), mat=m['kart'], seg=9, rings=7, fn=lumpy(.2, 2, i)))) for i in range(4)]; return p
def kartoffeln(m): 
    p = []
    for i in range(16): r = .42 * math.sqrt(U(0, 1)); a = U(0, T_); o = blob('k%d' % i, (U(.12, .18), U(.10, .14), U(.10, .13)), mat=m['kart'], seg=10, rings=7, fn=lumpy(.2, 1.8, i)); xform(o, (S_(a) * r, C_(a) * r, .09 + max(0, .26 - r * .7) * U(.3, 1)), (U(0, 3), U(0, 3), U(0, 3))); p.append(tag(o))
    return p
def kerzen(m):
    p = []
    for i, (x, y, h, r) in enumerate([(0, 0, .26, .06), (.13, .05, .16, .05), (-.10, .09, .20, .045), (.03, -.12, .10, .055)]): p += [lathe('k%d' % i, [(0, h - .015), (r * .8, h), (r, h - .02), (r, .03), (r * 1.7, .0), (0, 0)], m['wachs'], 10, loc=(x, y, 0), wob=.1, sharp=70), blob('f%d' % i, (.022, .022, .05), (x, y, h + .05), mat=m['flamme'], seg=7, rings=6)]
    return p
def wandfackel(m):
    """Hängt an der Wand (Wandfläche y = 0, zeigt nach -Y)."""
    p = [box('pl', (.20, .05, .42), (0, -.02, 0), mat=m['eisen'], bevel=.02), tube('ar', [(0, -.04, -.10), (0, -.22, -.12), (0, -.30, .02)], [.03, .028, .03], m['eisen'], seg=7, n=7), tube('st', [(0, -.24, -.24), (0, -.36, .26)], [.045, .065], m['dunkel'], seg=9, n=4)]
    p.append(lathe('ko', [(0, -.02), (.07, -.02), (.13, .10), (.15, .16), (.12, .15), (.06, .04), (0, .04)], m['eisen'], 12, loc=(0, -.37, .26), rot=(.22, 0, 0))); p.append(blob('gl', (.09, .09, .06), (0, -.40, .40), mat=m['flamme'], seg=9, rings=6)); return p
def laterne(m):
    p = [lathe('d', [(0, .16), (.04, .15), (.15, .05), (.16, .0), (0, .0)], m['eisen'], 8, loc=(0, 0, .16)), lathe('b', [(0, .04), (.13, .04), (.14, 0), (0, 0)], m['eisen'], 8, loc=(0, 0, -.18)), blob('l', (.085, .085, .13), (0, 0, .0), mat=m['flamme'], seg=9, rings=7)]
    for i in range(4): a = T_ * i / 4 + pi / 4; p.append(tube('s%d' % i, [(S_(a) * .125, C_(a) * .125, -.15), (S_(a) * .125, C_(a) * .125, .17)], .014, m['eisen'], seg=5, n=2))
    p.append(tube('h', [(-.05, 0, .30), (0, 0, .38), (.05, 0, .30)], .012, m['eisen'], seg=5, n=6)); return p
def pilze(m):
    p = []
    for i, (x, y, h, r, t) in enumerate([(0, 0, .34, .17, .1), (.22, .08, .20, .11, .4), (-.18, .10, .24, .12, -.4), (.05, -.17, .13, .08, .2), (-.12, -.12, .10, .06, -.2)]): c = Vector((x, y, 0)); e = c + Vector((t * h * .5, 0, h)); p += [tube('s%d' % i, [c, c + Vector((t * h * .2, 0, h * .5)), e], [r * .34, r * .24, r * .28], m['stiel'], seg=8, n=6), lathe('h%d' % i, [(0, r * .8), (r * .5, r * .68), (r * .9, r * .34), (r, 0), (r * .85, -r * .05), (r * .3, r * .15), (0, r * .15)], m['pilz'], 14, loc=e - Vector((0, 0, r * .1)), rot=(0, t * .6, 0))]
    return p
def wurzel(m):
    p = []
    for i, q in enumerate([[(-.7, 0, .0), (-.35, .10, .16), (.05, -.05, .12), (.45, .08, .05), (.8, .0, -.02)], [(-.1, -.03, .12), (.05, -.28, .10), (.25, -.48, -.02)], [(-.35, .1, .14), (-.40, .34, .08), (-.55, .52, -.02)]]): p.append(tube('w%d' % i, q, [.09, .10, .075, .03] if i == 0 else [.06, .045, .015], m['dunkel'], seg=8, n=14))
    return p
def knochen(m):
    p = []
    for i, (x, y, a, l) in enumerate([(0, 0, .3, .22), (.16, .12, 1.4, .18), (-.12, .10, 2.3, .16)]):
        d = Vector((S_(a), C_(a), 0)) * l; c = Vector((x, y, .05 + i * .02)); p.append(tube('k%d' % i, [c - d, c, c + d], [.032, .024, .032], m['knochen'], seg=7, n=5))
        for s in (-1, 1): [p.append(blob('e%d%d%d' % (i, s, q), .042, c + d * s + Vector((C_(a), -S_(a), 0)) * .03 * q, mat=m['knochen'], seg=7, rings=5)) for q in (-1, 1)]
    return p
def fahne(m):
    vs, f = [], []; nx, nz = 8, 14; out = [(.0)]
    for i in range(nz + 1):
        for j in range(nx + 1): x = lerp(-.5, .5, j / nx); z = -1.9 * i / nz - (.28 * (1 - abs(x) * 2) if i == nz else 0); vs.append(Vector((x, -.10 - .05 * S_(i * .6 + x * 4), z)))
    for i in range(nz):
        for j in range(nx): a = i * (nx + 1) + j; f.append((a, a + 1, a + nx + 2, a + nx + 1))
    o = obj('fa', vs, f, m['rot']); k = o.modifiers.new('d', 'SOLIDIFY'); k.thickness = .02; apply(o); p = [fix_normals(o), tube('st', [(-.62, -.10, .02), (.62, -.10, .02)], .035, m['holzx'], seg=8, n=3)]; [p.append(blob('kn%d' % s, .06, (s * .64, -.10, .02), mat=m['gold'], seg=9, rings=7)) for s in (-1, 1)]
    p.append(tag(blob('wa', (.24, .04, .28), (0, -.17, -.85), mat=m['kart'], seg=16, rings=9, fn=lumpy(.12, 2, 2)))); kr = [(-.2, .0), (.2, 0), (.25, .22), (.11, .11), (0, .26), (-.11, .11), (-.25, .22)]; p.append(plate('kr', kr, .05, m['gold'], .012, loc=(0, -.18, -.56))); [p.append(blob('au%d' % s, (.03, .02, .04), (s * .08, -.215, -.80), mat=m['fuge'], seg=7, rings=5)) for s in (-1, 1)]; return p
def thron(m):
    p = [tag(box('so', (3.4, 2.4, .30), (0, 0, .15), mat=m['stein3'], bevel=.06, seg=1, jitter=.02, seed=1)), tag(box('s2', (2.7, 1.9, .28), (0, .15, .43), mat=m['stein'], bevel=.06, seg=1, jitter=.02, seed=2))]
    p += [beam(m, (1.7, 1.2, .30), (0, .15, 1.05), mat='holzx', seed=4), beam(m, (1.8, .28, 2.6), (0, .85, 2.0), mat='dunkel', seed=5)]
    for sx in (-1, 1): p += [beam(m, (.30, 1.3, .22), (sx * .95, .2, 1.55), mat='holz', seed=6), beam(m, (.26, .26, 1.0), (sx * .95, -.3, 1.0), seed=7), blob('kn%d' % sx, .20, (sx * .95, -.45, 1.62), mat=m['gold'], seg=12, rings=9), beam(m, (.26, .32, 3.0), (sx * .98, .85, 2.1), seed=8 + sx), lathe('sp%d' % sx, [(0, .45), (.10, .22), (.20, .10), (.16, 0), (0, 0)], m['gold'], 12, loc=(sx * .98, .85, 3.6))]
    p += [blob('po', (.72, .5, .16), (0, .05, 1.24), mat=m['rot'], seg=18, rings=9), blob('lp', (.66, .12, .85), (0, .68, 2.15), mat=m['rot'], seg=18, rings=12), plate('kr', [(-.6, 0), (.6, 0), (.78, .62), (.34, .30), (0, .78), (-.34, .30), (-.78, .62)], .16, m['gold'], .04, loc=(0, .85, 3.2))]
    for i in range(22): a = U(0, T_); o = blob('go%d' % i, (.13, .11, .10), mat=m['goldk'], seg=9, rings=7, fn=lumpy(.2, 2, i)); xform(o, (S_(a) * U(1.0, 1.6), -abs(C_(a)) * U(.7, 1.2), .36 + U(0, .15)), (U(0, 3), U(0, 3), 0)); p.append(o)
    return p
def eimer(m): return [tag(lathe('e', [(0, .02), (.20, .02), (.27, .40), (.25, .40), (.19, .06), (0, .06)], m['holz'], 14)), lathe('r', [(.215, .08), (.232, .08), (.24, .14), (.222, .14)], m['eisen'], 14), tube('h', [(-.26, 0, .38), (-.15, -.10, .52), (.15, -.10, .52), (.26, 0, .38)], .014, m['eisen'], seg=5, n=10)]
def stroh(m):
    p = []
    for i in range(26): a = U(0, T_); r = U(0, .5); l = U(.12, .3); b = U(0, pi); c = Vector((S_(a) * r, C_(a) * r, U(.01, .05))); d = Vector((S_(b) * l, C_(b) * l, U(-.01, .04))); p.append(tube('s%d' % i, [c - d, c + d], [.012, .007], m['papier'], seg=4, n=2, cap=False))
    return p
# Aufsammelbares und Spielteile
def g_knolle(m): return [blob('k', (.19, .15, .15), mat=m['goldk'], seg=16, rings=11, fn=lumpy(.16, 1.7, 5)), blob('g', (.03, .012, .05), (-.07, -.135, .05), (0, .6, 0), m['wachs'], 7, 5)]
def g_herz(m):
    h = plate('h', [(.24 * S_(a) ** 3, .24 * (13 * C_(a) - 5 * C_(2 * a) - 2 * C_(3 * a) - C_(4 * a)) / 16) for a in [T_ * i / 30 for i in range(30)]], .15, m['herz'], .05, seg=3); p = [h]; [p.append(leaf('b%d' % i, .20, .11, m['blatt'], bend=.6, rot=(.6, (i - 1) * .7, 0), loc=(0, 0, .12))) for i in range(3)]; return p
def g_ruestung(m):
    p = [blob('t', (.26, .17, .28), mat=m['blau'], seg=18, rings=12, fn=lambda v: Vector((v.x * (1 - .2 * max(0, -v.z)), v.y, max(-.9, min(.7, v.z)))))]; [p.append(blob('s%d' % s, (.12, .13, .10), (s * .25, 0, .17), mat=m['gold'], seg=12, rings=8)) for s in (-1, 1)]; p += [box('g', (.44, .34, .05), (0, 0, -.12), mat=m['gold'], bevel=.015), blob('w', (.07, .03, .08), (0, -.165, .06), mat=m['kart'], seg=10, rings=7)]; return p
def g_magnet(m):
    q = [(-.17, 0, .20), (-.17, 0, .0), (-.10, 0, -.14), (.10, 0, -.14), (.17, 0, .0), (.17, 0, .20)]; p = [tube('m', q, .07, m['rot'], seg=10, n=22)]; [p.append(lathe('s%d' % s, [(0, .12), (.075, .12), (.078, 0), (0, 0)], m['stiel'], 12, loc=(s * .17, 0, .17))) for s in (-1, 1)]; return p
def g_dorn(m): return [tube('d', [(0, .16, 0), (0, 0, 0), (0, -.20, 0)], [.03, .05, .004], m['kraut'], seg=8, n=6)]
def g_erbse(m): return [blob('e', .13, mat=m['blatt'], seg=12, rings=8)]
def g_brocken(m): return [tag(blob('b', .15, mat=m['kart'], seg=12, rings=8, fn=lumpy(.35, 2, 4)))]
def g_verb(m):
    """Verbündeter: kleine Kartoffel mit Blatt-Hut, hüpft im Spiel als Ganzes."""
    b = blob('k', (.25, .22, .28), (0, 0, .34), mat=m['kart'], seg=16, rings=12, fn=lumpy(.12, 1.6, 8)); p = [tag(b), lathe('h', [(0, .24), (.09, .16), (.22, .05), (.27, .0), (.2, .02), (0, .04)], m['kraut'], 16, loc=(0, 0, .54))]
    for s in (-1, 1): p += [blob('w%d' % s, (.065, .04, .08), (s * .09, -.19, .42), mat=m['knochen'], seg=10, rings=8), blob('a%d' % s, (.034, .02, .045), (s * .085, -.225, .42), mat=m['fuge'], seg=8, rings=6), blob('f%d' % s, (.08, .12, .05), (s * .11, -.05, .05), mat=m['dunkel'], seg=10, rings=6)]
    p += [tube('sp', [(-.28, -.12, .12), (-.28, -.14, .85)], .018, m['holz'], seg=6, n=3), lathe('ss', [(0, .16), (.045, .02), (0, 0)], m['eisen'], 8, loc=(-.28, -.14, .84))]; return p


MAUER = [wand_a, wand_b, wand_fass, wand_regal, wand_fenster, wand_tor, pfeiler, bruestung, saeule_a, saeule_b]
DINGE = [fass, kiste, t_daube, t_brett, t_ring, t_stein, truhe_u, truhe_d, sack, kartoffeln, kerzen, wandfackel, laterne, pilze, wurzel, knochen, fahne, thron, eimer, stroh, g_knolle, g_herz, g_ruestung, g_magnet, g_dorn, g_erbse, g_brocken, g_verb]


TS = 5.0  # Kantenlänge der Bodenkachel in Metern
def boden(mode):
    """4×4-m-Bodenplatte, nahtlos: Platten am Rand werden gegenüber wiederholt, Muster hängt am Attribut lp."""
    m = {}
    st = dict(rough=.72, n_scale=.9, n_amt=.75, attr='lp', rund=.03, edge=.55, wear=.05, bump=[('noise', 7, .45), ('noise', 2.4, .5), ('cells', 4, .2)], ao=.8, ao_dist=.16)
    m = [paint('f1', '#8d8894', '#6d6874', shade='#2a2430', edge_col='#bdb8c4', **st), paint('f2', '#9a8f86', '#776c66', shade='#2c2428', edge_col='#cfc4b8', **st), paint('f3', '#7f8a90', '#606b72', shade='#222630', edge_col='#b2c0c6', **st),
         paint('f4', '#8a8490', '#68636e', shade='#2a2430', edge_col='#bdb8c4', cracks=(1.5, .03, '#544c58', 0), **st), paint('f5', '#7a7480', '#5a5560', shade='#241f2a', edge_col='#a8a2ae', cracks=(2.2, .026, '#4e4652', 0), **st)]
    fu = paint('ff', '#4a4450', '#38323e', shade='#1e1a24', rough=.95, attr='lp', n_scale=2, bump=[('noise', 10, .8)]); mo = paint('fm', '#5c7a4c', '#445c40', shade='#1a2820', rough=.95, attr='lp', n_scale=3, bump=[('noise', 18, 1)])
    objs = []; rng = np.random.default_rng(5); k = 0; Z = 10; cell = TS / Z; frei = np.ones((Z, Z), bool)
    # Unregelmäßiger Verband auf einem Ring aus 10×10 Zellen: keine durchlaufenden Fugen, an allen Rändern nahtlos
    groessen = [(3, 2), (2, 3), (2, 2), (3, 1), (1, 2), (2, 1), (1, 1)]
    for iy in range(Z):
        for ix in range(Z):
            if not frei[iy, ix]: continue
            opt = [q for q in groessen if all(frei[(iy + dy) % Z, (ix + dx) % Z] for dy in range(q[1]) for dx in range(q[0]))]; p = np.array([[5, 5, 5, 2, 2, 2, .4][groessen.index(q)] for q in opt]); w_, h_ = opt[int(rng.choice(len(opt), p=p / p.sum()))]
            for dy in range(h_):
                for dx in range(w_): frei[(iy + dy) % Z, (ix + dx) % Z] = False
            w, h = w_ * cell, h_ * cell; cx, cy = -TS / 2 + ix * cell + w / 2, -TS / 2 + iy * cell + h / 2; o0 = Vector(rng.uniform(-30, 30, 3)); tl = (float(rng.uniform(-.016, .016)), float(rng.uniform(-.016, .016)), float(rng.uniform(-.012, .012))); dz = float(rng.uniform(-.025, .02)); mt = m[int(rng.choice(len(m), p=[.36, .28, .24, .07, .05]))]; sd = int(rng.integers(0, 999))
            for dx in (-TS, 0, TS):
                for dy in (-TS, 0, TS):
                    if abs(cx + dx) < TS / 2 + w and abs(cy + dy) < TS / 2 + h:
                        o = box('p%d' % k, (w - .045, h - .045, .16), rot=tl, mat=mt, bevel=.04, seg=2, jitter=.03, seed=sd, sub=3); tag(o, o0); xform(o, loc=(cx + dx, cy + dy, dz)); objs.append(o); k += 1
    for i in range(12):
        x, yy, r = float(rng.uniform(-TS / 2, TS / 2)), -TS / 2 + cell * int(rng.integers(0, Z)), float(rng.uniform(.03, .07)); o0 = Vector(rng.uniform(-30, 30, 3))
        for dx in (-TS, 0, TS):
            for dy in (-TS, 0, TS):
                if abs(x + dx) < TS / 2 + .4 and abs(yy + dy) < TS / 2 + .4: o = blob('m%d' % k, (r * 2, r, .045), mat=mo, seg=12, rings=7, fn=lumpy(.6, 3, i)); tag(o, o0); xform(o, loc=(x + dx, yy + dy, .05)); objs.append(o); k += 1
    g = obj('grund', [(-TS, -TS, 0), (TS, -TS, 0), (TS, TS, 0), (-TS, TS, 0)], [(0, 1, 2, 3)], fu); tag(g, Vector((0, 0, 0))); objs.append(g); hi = join(objs, 'hoch')
    lo = lib._obj('boden', [(-TS / 2, -TS / 2, .0), (TS / 2, -TS / 2, .0), (TS / 2, TS / 2, .0), (-TS / 2, TS / 2, .0)], [(0, 1, 2, 3)], None, False); uv = lo.data.uv_layers.new(name='UVMap'); [setattr(uv.data[i], 'uv', c) for i, c in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)])]; xform(lo, loc=(0, 0, .3))
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 12; s.cycles.use_denoising = False; b = s.render.bake; b.use_selected_to_active = True; b.cage_extrusion = .0; b.max_ray_distance = 0; b.margin = 0; b.use_cage = False
    d = os.path.join(OUT, 'tex'); os.makedirs(d, exist_ok=True); res = 1280; lm = bpy.data.materials.new('lo'); lm.use_nodes = True; lo.data.materials.append(lm); t = lm.node_tree.nodes.new('ShaderNodeTexImage'); lm.node_tree.nodes.active = t
    for x in bpy.context.selected_objects: x.select_set(False)
    hi.select_set(True); lo.select_set(True); bpy.context.view_layer.objects.active = lo
    for kind in ('COL', 'ORM', 'NOR'):
        im = bpy.data.images.new('boden_' + kind, res, res); im.colorspace_settings.name = 'sRGB' if kind == 'COL' else 'Non-Color'; t.image = im
        for q in hi.data.materials:
            nt = q.node_tree; [nt.links.remove(l) for l in list(nt.nodes['OUT'].inputs[0].links)]; nt.links.new((nt.nodes['BSDF'] if kind == 'NOR' else nt.nodes['BAKE_' + kind]).outputs[0], nt.nodes['OUT'].inputs[0])
        t0 = time.time(); bpy.ops.object.bake(type='NORMAL' if kind == 'NOR' else 'EMIT'); print('BACKEN boden', kind, f'{time.time() - t0:.0f}s', flush=True); im.filepath_raw = os.path.join(d, f'boden_{kind.lower()}.png'); im.file_format = 'PNG'; im.save()


if __name__ == '__main__':
    a = args(); what = a[0]; mode = a[1] if len(a) > 1 else 'vorschau'; reset(); lib.DET = .8
    if what == 'boden': boden(mode); sys.exit(0)
    m = mats(); L = MAUER if what == 'mauer' else DINGE; step = 5 if what == 'mauer' else 2.6; cols = 5 if what == 'mauer' else 7; objs = []
    if len(a) > 2: L = [f for f in L if f.__name__ in a[2].split(',')]
    for i, f in enumerate(L):
        o = join(f(m), f.__name__); xform(o, loc=((i % cols) * step, (i // cols) * step, 0)); o['nr'] = i; objs.append(o)
    print('DREIECKE', {o.name: tris(o) for o in objs}, flush=True)
    if mode == 'vorschau':
        studio(1300, 12, '#454a6a'); s = bpy.context.scene; s.render.resolution_y = 760; W = (min(cols, len(L)) - 1) * step; R = (len(L) - 1) // cols; cam((W / 2, R * step / 2, .8), (W + step) * 1.35, 0, 38, 45); render(os.path.join(PREV, what + '.png'))
    else:
        info = {o.name: o['nr'] for o in objs}
        for o in objs: g = o.vertex_groups.new(name=o.name); g.add(range(len(o.data.vertices)), 1, 'REPLACE')
        o = join(objs, what); unwrap(o, .0015); studio(300); bake(o, what, 2048, 7)
        names = [g.name for g in o.vertex_groups]; out = []
        for g, nm in enumerate(names):
            c = copy(o, nm); bm = bmesh.new(); bm.from_mesh(c.data); dl = bm.verts.layers.deform.active; bmesh.ops.delete(bm, geom=[v for v in bm.verts if g not in v[dl]], context='VERTS'); bm.to_mesh(c.data); bm.free(); c.vertex_groups.clear(); i = info[nm]
            xform(c, loc=(-(i % cols) * step, -(i // cols) * step, 0)); c.data.name = nm
            if 'lp' in c.data.attributes: c.data.attributes.remove(c.data.attributes['lp'])
            out.append(c)
        bpy.data.objects.remove(o); export(what, out, anim=False)
