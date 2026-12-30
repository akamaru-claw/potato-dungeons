# Der Kartoffelkönig: Boss des Kellers, rund 3,6 m hoch.
#   blender -b -P blender/boss.py -- [vorschau|clips|backen]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from helden import eye, obj, limbs, body_bind, look_rot, up_rot, mouth_grin
S_, C_, T_ = math.sin, math.cos, 2 * pi


def build():
    skin = paint('b_schale', '#c98a4e', '#9a5c36', shade='#2c1020', rough=.55, n_scale=.9, n_amt=.7, grad=(.6, 2.4, '#7a3c34', .6), spots=(2.2, .17, '#6a3828', .8, .8), cracks=(.62, .035, '#ff7a2a', 1.0), bump=[('noise', 9, .4), ('noise', 3, .4)], ao=.75, ao_dist=.8)
    lid = paint('b_lid', '#a86a40', '#8a5034', shade='#2c1020', rough=.55, n_scale=2, ao=.5, ao_dist=.4); dark = paint('b_braue', '#4a2418', '#2c1410', rough=.85, bump=[('grainx', 16, .8), ('noise', 12, .6)], n_scale=4)
    gold = paint('b_gold', '#ffc93c', '#e0932a', shade='#5a2408', rough=.25, metal=.85, edge=.8, edge_col='#fff4c0', n_scale=3, n_amt=.5, bump=[('cells', 6, .4)]); ruby = paint('b_rubin', '#ff3a5a', '#c01038', rough=.08, ao=.2, glow=.35); smar = paint('b_smaragd', '#3af0a0', '#109a6a', rough=.08, ao=.2, glow=.35)
    red = paint('b_samt', '#b82238', '#84102c', shade='#2a0418', rough=.9, n_scale=1.6, n_amt=.6, bump=[('noise', 7, .4)], ao_dist=.6); fur = paint('b_pelz', '#fff4e2', '#e2ccb0', shade='#7a5a66', rough=.95, spots=(3.2, .13, '#2c1a20', 1, .0), bump=[('noise', 14, 1), ('cells', 9, .8)], n_scale=3)
    wood = paint('b_holz', '#a8683c', '#7c4628', shade='#24100c', rough=.6, n_scale=2, bump=[('grain', 14, .8)], edge=.5); iron = paint('b_eisen', '#7a8498', '#586074', shade='#141830', rough=.35, metal=.8, edge=.8, edge_col='#e0ecff', n_scale=3, bump=[('cells', 6, .5)])
    boot = paint('b_stiefel', '#4a2a3c', '#321a2a', shade='#0c060c', rough=.45, edge=.5, n_scale=3, bump=[('noise', 9, .3)]); root = paint('b_wurzel', '#ecd9a8', '#c8a870', shade='#5a3428', rough=.6, n_scale=3, bump=[('noise', 10, .4)]); spr = paint('b_trieb', '#a8e05a', '#5cae44', shade='#0c3a2c', rough=.45, n_scale=4)
    p = []; zc = 1.78
    def add(o, b): bind(o, b); p.append(o); return o
    def f(v):
        k = 1 + .20 * max(0, -v.z) - .10 * max(0, v.z); return lumpy(.12, 1.4, 11)(Vector((v.x * k, v.y * k - .10 * max(0, -v.z) * (1 if v.y < 0 else 0), v.z)))
    b = blob('leib', (1.22, 1.08, 1.32), (0, 0, zc), mat=skin, seg=52, rings=34, fn=f); S = Surf(b); body_bind(b, 1.0, 2.3); p.append(b)
    B = {'root': ((0, 0, 0), None), 'spin': ((0, 0, zc), 'root'), 'hip': ((0, 0, .85), 'spin'), 'body': ((0, 0, .85), 'hip'), 'top': ((0, 0, 1.7), 'body'), 'krone': ((0, .06, 3.02), 'top'), 'mouth': (tuple(S.front(0, 1.62)[0]), 'top'), 'bartl': ((0, -1.1, 1.85), 'top')}
    e = (.40, -.84, 2.24)
    for s, sx in (('.L', 1), ('.R', -1)):
        sh = Vector((1.12 * sx, 0, 1.95)); el = sh + Vector((.42 * sx, -.10, -.42)); ha = el + Vector((.16 * sx, -.46, -.26))
        B['eye' + s] = ((e[0] * sx, e[1], e[2]), 'top'); B['lid' + s] = B['eye' + s]; B['brow' + s] = ((.42 * sx, -.95, 2.62), 'top')
        B['arm' + s] = (tuple(sh), 'top'); B['fore' + s] = (tuple(el), 'arm' + s); B['hand' + s] = (tuple(ha), 'fore' + s); B['grip' + s] = ((ha.x, ha.y - .2, ha.z), 'hand' + s)
        B['leg' + s] = ((.46 * sx, 0, .85), 'hip'); B['shin' + s] = ((.50 * sx, -.03, .52), 'leg' + s); B['foot' + s] = ((.52 * sx, .02, .22), 'shin' + s); B['cape' + s] = ((.5 * sx, .95, 2.35), 'top')
    B['cape1'] = ((0, 1.02, 1.9), 'top'); B['cape2'] = ((0, 1.35, 1.1), 'cape1'); B['cape3'] = ((0, 1.6, .5), 'cape2')
    P = {k: v[0] for k, v in B.items()}
    limbs(p, P, skin, .20, .25, boot)
    for s, sx in (('.L', 1), ('.R', -1)):
        # Fäuste mit dicken Fingern und Ringen
        c = Vector(P['hand' + s]); r = .30
        add(blob('faust' + s, (r * .95, r, r * 1.05), c, mat=skin, seg=20, rings=14, fn=lumpy(.08, 2)), 'hand' + s)
        for i, dz in enumerate((.60, .2, -.2, -.58)):
            z = c.z + dz * r; add(tube('f%d%s' % (i, s), [(c.x + sx * r * .6, c.y - r * .4, z), (c.x + sx * r * .5, c.y - r * 1.15, z), (c.x - sx * r * .15, c.y - r * 1.35, z), (c.x - sx * r * .6, c.y - r * .95, z)], [r * .27, r * .29, r * .24], skin, seg=10, n=9), 'hand' + s)
        add(tube('d' + s, [(c.x - sx * r * .5, c.y - r * .2, c.z + r * .6), (c.x - sx * r * .8, c.y - r * .8, c.z + r * .98), (c.x - sx * r * .3, c.y - r * 1.25, c.z + r * 1.05)], [r * .32, r * .34, r * .27], skin, seg=10, n=8), 'hand' + s)
        add(lathe('ring' + s, [(r * .30, -.05), (r * .37, -.045), (r * .37, .045), (r * .30, .05)], gold, 18, loc=(c.x + sx * r * .1, c.y - r * 1.22, c.z + .2 * r), rot=(0, pi / 2, .15 * sx)), 'hand' + s); add(sharpen(blob('stein' + s, (.07, .05, .07), (c.x + sx * r * .1, c.y - r * 1.62, c.z + .2 * r), mat=ruby if sx > 0 else smar, seg=7, rings=5), 5), 'hand' + s)
        d = (Vector(P['fore' + s]) - c).normalized(); add(lathe('manschette' + s, [(.14, .1), (.27, .1), (.33, .16), (.34, .30), (.29, .36), (.15, .34)], fur, 24, loc=c + d * .10, rot=up_rot(d), wob=.12, sharp=80), 'hand' + s)
        # Stiefel
        x, y = P['foot' + s][0], P['foot' + s][1]
        add(blob('stf' + s, (.33, .56, .36), (x, y - .20, .28), mat=boot, seg=24, rings=16, fn=lambda v: Vector((v.x * (1 + .16 * max(0, -v.y)), v.y, max(-.7, v.z * (1 if v.y > 0 else 1 - .25 * -v.y))))), 'foot' + s)
        add(blob('sohle' + s, (.37, .61, .06), (x, y - .20, .06), mat=wood, seg=24, rings=8, fn=lambda v: Vector((v.x * (1 + .16 * max(0, -v.y)), v.y, clamp(v.z * 2, -1, 1)))), 'foot' + s); add(lathe('stfr' + s, [(.24, .50), (.33, .50), (.35, .58), (.30, .66), (.22, .64)], fur, 22, loc=(x, y, 0), wob=.12, sharp=80), 'foot' + s)
        add(plate('schnalle' + s, [(-.12, -.09), (.12, -.09), (.12, .09), (-.12, .09)], .05, gold, .025, loc=(x, y - .66, .44), rot=(-.5, 0, 0)), 'foot' + s)
        eye(p, (e[0] * sx, e[1], e[2]), .30 if sx > 0 else .27, s, '#ff9a2a', lid, lid=-20, tilt=-20 * sx, gaze=(-.10 * sx, -.02), pupil=.34)
        q = [S.front(sx * x_, z_, .11)[0] for x_, z_ in ((.10, 2.47), (.32, 2.55), (.58, 2.66), (.80, 2.66))]; add(tube('braue' + s, q, [.09, .15, .14, .05], dark, seg=12, n=14, flat=.85), 'brow' + s)
        for i in range(4): c0 = q[0].lerp(q[3], .2 + .22 * i); add(tube('bh%d%s' % (i, s), [c0, c0 + Vector((sx * .10, -.05, .13)), c0 + Vector((sx * .20, -.02, .17))], [.05, .035, .006], dark, seg=7, n=5), 'brow' + s)
        # Schnurrbart aus Wurzeln
        for i in range(3):
            n0, _ = S.front(sx * .10, 1.93 - .05 * i, .08); add(tube('schn%d%s' % (i, s), [n0, n0 + Vector((sx * .28, -.08, -.06 - .07 * i)), n0 + Vector((sx * .56, .06, .02 - .15 * i)), n0 + Vector((sx * .74, .10, .20 - .20 * i))], [.085, .08, .055, .012], root, seg=10, n=12), 'bartl')
        # Triebe an den Schläfen
        for i, (a, z) in enumerate([(1.15, 2.72), (1.5, 2.45), (1.75, 2.80)]):
            c0, n0 = S.dir((0, 0, z), (S_(a) * sx, -C_(a), .1), -.03); add(tube('tr%d%s' % (i, s), [c0, c0 + n0 * .16 + Vector((0, 0, .05)), c0 + n0 * .26 + Vector((0, 0, .20)), c0 + n0 * .24 + Vector((0, 0, .34))], [.075, .06, .05, .06], spr, seg=9, n=9), 'top')
    add(blob('nase', (.20, .24, .19), S.front(0, 2.03, .05)[0], mat=lid, seg=20, rings=14, fn=lumpy(.08, 2)), 'bartl')
    # Maul mit Unterbiss und Goldzahn
    D = paint('mund', '#6a1828', '#3a0a16', rough=.4, n_amt=.3, ao=.4); Z = paint('b_zahn', '#fff2d0', '#e0c898', rough=.3, shade='#6a3a34', ao=.5, ao_dist=.2)
    q, n = S.front(0, 1.60); add(blob('maul', (.52, .08, .16), q, look_rot(n), D, 28, 12, lambda v: Vector((v.x, v.y, v.z * (1 - .2 * v.x * v.x) - .7 * v.x * v.x + .25))), 'mouth')
    for i, x in enumerate((-.36, -.21, -.06, .09, .24, .37)):
        q, n = S.front(x, 1.54 - .30 * x * x, .05); h = .19 if i in (0, 5) else .13; add(box('zahn%d' % i, (.115, .07, h), q, look_rot(n), gold if i == 4 else Z, .03, 2, .006, i, .75), 'mouth')
    # Gürtel mit Krone-Schnalle
    ring = [S.dir((0, 0, 1.10), (S_(a), -C_(a), 0), .035)[0] for a in [T_ * i / 24 for i in range(24)]]; add(tube('guertel', ring, .11, boot, seg=10, n=72, closed=True, flat=.35, flat_axis=(1, 0, 0)), 'body')
    q, n = S.front(0, 1.10, .10); add(lathe('schn', [(0, .06), (.17, .06), (.24, .03), (.26, -.04), (0, -.04)], gold, 28, loc=q, rot=(pi / 2 + .18, 0, 0)), 'body'); add(sharpen(blob('schst', (.10, .06, .10), q + n * .06, mat=ruby, seg=8, rings=5), 5), 'body')
    # Umhang mit Pelzkragen
    vs, fa = [], []; nx, nz = 22, 16
    for i in range(nz + 1):
        t = i / nz; z = lerp(2.62, .16, t); w = lerp(1.15, 1.75, t)
        for j in range(nx + 1):
            a = lerp(-w, w, j / nx); rr = lerp(1.08, 1.75, t ** 1.2) + .09 * t * S_(j * 1.45 + 1); c0 = S.dir((0, 0, max(z, 1.0)), (S_(a), C_(a), 0), .07)[0]; h = Vector((c0.x, c0.y, 0)); h = h.normalized() * max(h.length, rr if t > .2 else h.length); vs.append(Vector((h.x, h.y, z + .05 * S_(j * .9))))
    for i in range(nz):
        for j in range(nx): a = i * (nx + 1) + j; fa.append((a, a + 1, a + nx + 2, a + nx + 1))
    cp = obj('umhang', vs, fa, red); m = cp.modifiers.new('d', 'SOLIDIFY'); m.thickness = .05; m.offset = 1; apply(cp); fix_normals(cp)
    def cw(c):
        t = clamp((2.62 - c.z) / 2.4); return {'top': 1 - smooth(t / .3), 'cape1': smooth(t / .3) * (1 - smooth((t - .35) / .3)), 'cape2': smooth((t - .35) / .3) * (1 - smooth((t - .7) / .3)), 'cape3': smooth((t - .7) / .3)}
    bind_fn(cp, cw); p.append(cp)
    sm = tube('pelzsaum', [vs[nz * (nx + 1) + j] + Vector((0, 0, -.02)) for j in range(nx + 1)], .11, fur, seg=10, n=60); bind(sm, 'cape3'); p.append(sm)
    ring = [S.dir((0, 0, 2.58 - .42 * (.5 + .5 * C_(a))), (S_(a), -C_(a), 0), .05)[0] for a in [lerp(.62, T_ - .62, i / 25) for i in range(26)]]; k = tube('kragen', ring, [.10, .17, .20, .22, .20, .17, .10], fur, seg=14, n=60)
    for v in k.data.vertices: v.co += v.normal * .035 * mnoise.noise(v.co * 5)
    add(k, 'top')
    # Krone, schief
    def zack(name, r, h, n, mat):
        vs, fa = [], []; N = n * 8; th = .05
        for side in (0, 1):
            for lay in range(3):
                for j in range(N):
                    a = T_ * j / N; u = (j % 8) / 8; pk = (1 - abs(u - .5) * 2) ** 1.15; z = [0, .16, .22 + h * pk][lay]; rr = (r + (.05 if lay == 2 else 0) + z * .16) - side * th; vs.append(Vector((S_(a) * rr, -C_(a) * rr, z)))
        for side in (0, 1):
            for lay in range(2):
                for j in range(N): a = side * 3 * N + lay * N + j; b_ = side * 3 * N + lay * N + (j + 1) % N; q = (a, b_, b_ + N, a + N); fa.append(q if side == 0 else q[::-1])
        for lay in (0, 2):
            for j in range(N): a = lay * N + j; b_ = lay * N + (j + 1) % N; q = (a, b_, b_ + 3 * N, a + 3 * N); fa.append(q[::-1] if lay == 0 else q)
        return sharpen(fix_normals(obj(name, vs, fa, mat)), 40)
    kr = [zack('krone', .56, .42, 7, gold), tube('kr_r', [(S_(a) * .58, -C_(a) * .58, .03) for a in [T_ * i / 16 for i in range(16)]], .055, gold, seg=9, n=48, closed=True), blob('samt', (.52, .52, .34), (0, 0, .12), mat=red, seg=22, rings=12, fn=lumpy(.15, 2))]
    for i in range(7):
        a = T_ * (i + .5) / 7; kr.append(blob('kk%d' % i, .075, (S_(a) * .74, -C_(a) * .74, .69), mat=gold, seg=12, rings=9)); a = T_ * i / 7; kr.append(sharpen(blob('ke%d' % i, (.075, .075, .09), (S_(a) * .60, -C_(a) * .60, .135), mat=ruby if i % 2 else smar, seg=7, rings=5), 5))
    for o in kr: xform(o, (.05, .06, 2.93), (-.16, .13, 0)); add(o, 'krone')
    # Zepter: riesiger Kartoffelstampfer
    g = Vector(P['grip.R']); z = [tube('zst', [g + Vector((0, 0, -.55)), g + Vector((0, 0, 1.55))], [.085, .075], wood, seg=12, n=6), lathe('zk', [(0, .0), (.12, 0), (.15, .07), (.12, .14), (0, .16)], gold, 18, loc=g + Vector((0, 0, -.72))), lathe('zb', [(.08, 0), (.15, .02), (.15, .16), (.08, .18)], gold, 18, loc=g + Vector((0, 0, 1.38)))]
    for sx in (-1, 1): z.append(tube('zg%d' % sx, [g + Vector((0, 0, 1.52)), g + Vector((sx * .34, 0, 1.62)), g + Vector((sx * .42, 0, 1.92)), g + Vector((sx * .42, 0, 2.18))], [.075, .07, .065], iron, seg=10, n=12))
    pl = lathe('zp', [(0, .11), (.60, .10), (.64, .05), (.64, -.05), (.60, -.10), (0, -.11)], iron, 36, loc=g + Vector((0, 0, 2.24))); z.append(pl)
    for i in range(9): a = T_ * i / 9; z.append(blob('zl%d' % i, (.085, .085, .02), g + Vector((S_(a) * .42, C_(a) * .42, 2.35)), mat=dark, seg=10, rings=6)); z.append(blob('zm%d' % i, (.05, .05, .05), g + Vector((S_(a + .35) * .64, C_(a + .35) * .64, 2.24)), mat=gold, seg=8, rings=6))
    for o in z: add(o, 'hand.R')
    return p, B


def clips(arm):
    A = {'arm.L': (4, 14, 0), 'arm.R': (-10, -8, 0), 'fore.L': (-28, 0, 0), 'fore.R': (-34, 0, 0)}
    def base(**k): d = {b: {'r': v} for b, v in A.items()}; d['waffe'] = 8; d.update(k); return d
    def cape(d, a, w=0): d['cape1'] = {'r': (a * .6, 0, w)}; d['cape2'] = {'r': (a, 0, w * 1.4)}; d['cape3'] = {'r': (a * 1.2, 0, w * 1.6)}; return d
    def mix(k, a, b): return tuple(lerp(x, y, k) for x, y in zip(a, b))
    def idle(t):
        q = T_ * t / 2.6; d = base(); b = S_(q); d['body'] = {'s': (1 + .018 * b, 1 + .018 * b, 1 - .02 * b)}; d['top'] = {'r': (2 * b, 0, 6 * S_(q))}; d['krone'] = {'r': (2 * S_(q - .6), 1.5 * C_(q), 0)}; d['bartl'] = {'r': (3 * S_(q - 1), 0, 0)}; d['mouth'] = {'s': (1, 1, 1 + .12 * b)}; k = K(t, (1.5, 0), (1.58, 1), (1.64, 1), (1.76, 0))
        for s in ('.L', '.R'): d['lid' + s] = {'r': (70 * k, 0, 0)}; d['brow' + s] = {'p': (0, 0, .02 * b)}
        return cape(d, -3 + 3 * S_(q - 1.2), 2 * C_(q))
    clip(arm, 'stehen', 2.6, idle, True)
    def walk(t):
        a = T_ * t / 1.0; u = abs(S_(a)); l = (1 - u) ** 2; d = base(); d['hip'] = {'p': (.12 * S_(a), 0, .14 * u - .04)}; d['body'] = {'r': (5, 8 * S_(a), -7 * S_(a)), 's': (1 + .05 * l, 1 + .05 * l, 1 - .07 * l)}; d['top'] = {'r': (3 * C_(2 * a), -4 * S_(a - .5), 9 * S_(a - .4))}; d['krone'] = {'r': (4 * S_(2 * a - 1), 4 * S_(a - .8), 0), 'p': (0, 0, .05 * max(0, S_(2 * a - 1)))}; d['bartl'] = {'r': (8 * S_(2 * a - 1), 0, 0)}
        for s, q, sx in (('.L', 0, 1), ('.R', pi, -1)): f = S_(a + q + pi / 2); li = max(0, S_(a + q)); d['leg' + s] = {'r': (-34 * f, 0, 0), 'p': (0, 0, .05 * li)}; d['shin' + s] = {'r': (40 * li, 0, 0)}; d['foot' + s] = {'r': (12 * f - 10 * li, 0, 0)}
        d['arm.L'] = {'r': (30 * C_(a) + 4, 16, 0)}; d['arm.R'] = {'r': (-18 * C_(a) - 14, -8, 0)}; return cape(d, -16 + 8 * S_(2 * a - 1), 8 * S_(a - .8))
    clip(arm, 'laufen', 1.0, walk, True)
    def slam(t):  # Ausholen 0,8 s, Einschlag bei 0,8
        w = K(t, (0, 0), (.45, -1), (.68, -1.12), (.8, 1), (1.05, .95), (1.5, 0)); u, v = max(0, -w), max(0, w); i = K(t, (.78, 0), (.82, 1), (1.0, .3), (1.3, 0)); d = base()
        d['hip'] = {'p': (0, .15 * u - .35 * v, .16 * u - .22 * i)}; d['body'] = {'r': (-14 * u + 30 * v, 0, 0), 's': (1 - .06 * u + .12 * i, 1 - .06 * u + .12 * i, 1 + .10 * u - .16 * i)}; d['top'] = {'r': (-16 * u + 22 * v, 0, 0)}
        d['arm.R'] = {'r': mix(abs(w), A['arm.R'], (-172, -4, 24) if w < 0 else (-44, 0, 22))}; d['arm.L'] = {'r': mix(abs(w), A['arm.L'], (-165, 10, -30) if w < 0 else (-46, 0, -30))}; d['fore.R'] = {'r': mix(abs(w), A['fore.R'], (-34, 0, 0) if w < 0 else (-8, 0, 0))}; d['fore.L'] = {'r': mix(abs(w), A['fore.L'], (-36, 0, 0) if w < 0 else (-12, 0, 0))}; d['waffe'] = K(t, (0, 8), (.45, -30), (.68, -42), (.8, 62), (1.05, 58), (1.5, 8))
        d['mouth'] = {'s': (1.05, 1, 1 + .9 * abs(w))}; d['krone'] = {'p': (0, 0, .22 * i), 'r': (-12 * i, 0, 0)}
        for s, sx in (('.L', 1), ('.R', -1)): d['brow' + s] = {'p': (0, 0, .12 * u - .05 * v), 'r': (0, 10 * sx * v, 0)}; d['leg' + s] = {'r': (-18 * v, -8 * sx * v, 0)}; d['shin' + s] = {'r': (30 * v, 0, 0)}
        return cape(d, 14 * u - 40 * v)
    clip(arm, 'stampfen', 1.5, slam)
    def sweep(t):  # Ausholen 0,6 s, dann volle Drehung
        w = K(t, (0, 0), (.4, 1), (.6, 1), (.68, 0)); r = K(t, (.58, 0), (1.15, 1)); o = K(t, (.55, 0), (.7, 1), (1.05, 1), (1.35, 0)); d = base(); d['root'] = {'r': (0, 0, -34 * w + 360 * r)}; d['body'] = {'r': (6 * o, 0, -26 * w), 's': (1 + .06 * w, 1 + .06 * w, 1 - .08 * w)}
        d['arm.R'] = {'r': mix(max(w, o), A['arm.R'], (-30, -70, 0))}; d['fore.R'] = {'r': mix(max(w, o), A['fore.R'], (-10, 0, 0))}; d['waffe'] = 8 + 78 * max(w, o); d['arm.L'] = {'r': mix(max(w, o), A['arm.L'], (-20, 70, 0))}; d['mouth'] = {'s': (1, 1, 1 + .8 * o)}
        for s, sx in (('.L', 1), ('.R', -1)): d['leg' + s] = {'r': (0, -12 * sx * o, 0)}
        return cape(d, -34 * o, 20 * o)
    clip(arm, 'fegen', 1.4, sweep)
    def roar(t, dur=1.4):
        u = K(t, (0, 0), (.35, -1), (.6, 1), (1.05, 1), (dur, 0)); v = max(0, u); q = S_(t * 46) * v; d = base(); d['body'] = {'r': (12 * max(0, -u) - 14 * v, 0, 0), 's': (1 + .05 * v, 1 + .05 * v, 1 + .05 * v + .06 * min(0, u))}; d['top'] = {'r': (-20 * v + 1.5 * q, 0, 2 * q)}; d['mouth'] = {'s': (1.12, 1, 1 + 2.4 * v)}; d['krone'] = {'r': (-8 * v + 2 * q, 0, 0), 'p': (0, 0, .05 * v)}; d['bartl'] = {'r': (-16 * v + 4 * q, 0, 0), 'p': (0, 0, .06 * v)}
        d['arm.R'] = {'r': mix(v, A['arm.R'], (-150, -36, 0))}; d['arm.L'] = {'r': mix(v, A['arm.L'], (-130, 54, 0))}; d['fore.L'] = {'r': mix(v, A['fore.L'], (-20, 0, 0))}; d['waffe'] = 8 - 24 * v
        for s, sx in (('.L', 1), ('.R', -1)): d['brow' + s] = {'p': (0, 0, -.06 * v), 'r': (0, 12 * sx * v, 0)}
        return cape(d, -20 * v + 4 * q)
    clip(arm, 'rufen', 1.4, roar)
    def rage(t):
        k = K(t, (0, 0), (.15, 1), (.95, 1), (1.3, 0)); b = S_(t * 22); d = base(); d['body'] = {'r': (-6 * k, 0, 9 * b * k), 's': (1 + .05 * k, 1 + .05 * k, 1 - .04 * k + .04 * abs(b) * k)}; d['top'] = {'r': (-10 * k, 0, 0)}; d['arm.L'] = {'r': mix(k, A['arm.L'], (-66 - 24 * b, -20, 0))}; d['fore.L'] = {'r': mix(k, A['fore.L'], (-96 + 20 * b, 0, 40))}; d['arm.R'] = {'r': mix(k, A['arm.R'], (-66 + 24 * b, 14, 0))}; d['fore.R'] = {'r': mix(k, A['fore.R'], (-96 - 20 * b, 0, -30))}; d['mouth'] = {'s': (1.1, 1, 1 + 1.6 * k)}; d['krone'] = {'p': (0, 0, .08 * abs(b) * k)}
        for s, sx in (('.L', 1), ('.R', -1)): d['brow' + s] = {'p': (0, 0, -.08 * k), 'r': (0, 14 * sx * k, 0)}
        return cape(d, -14 * k + 6 * b * k)
    clip(arm, 'wut', 1.3, rage)
    def phase(t):  # taumelt, fängt sich, brüllt
        if t > .7: return roar(t - .7 + .2, 1.6)
        k = K(t, (0, 0), (.12, 1), (.45, .7), (.7, 0)); d = base(); d['body'] = {'r': (-22 * k, 14 * k * S_(t * 9), 0), 's': (1 + .1 * k, 1 + .1 * k, 1 - .14 * k)}; d['hip'] = {'p': (0, .4 * k, 0)}; d['krone'] = {'p': (0, 0, .25 * k), 'r': (-24 * k, 14 * k, 0)}
        for s, sx in (('.L', 1), ('.R', -1)): d['lid' + s] = {'r': (70 * k, 0, 0)}; d['arm' + s] = {'r': mix(k, A['arm' + s], (-40, 60 * sx, 0))}
        return cape(d, 20 * k)
    clip(arm, 'phase', 2.0, phase)
    def enter(t):  # fällt vom Himmel, Einschlag bei 0,75, richtet sich auf, brüllt
        z = K(t, (0, 9), (.75, 0), ease='in') if t < .75 else 0; z = 9 * (1 - (t / .75) ** 2) if t < .75 else 0; i = K(t, (.74, 0), (.80, 1), (1.15, .8), (1.7, 0)); d = base(); d['root'] = {'p': (0, 0, z)}; d['hip'] = {'p': (0, 0, -.34 * i)}; d['body'] = {'r': (20 * i, 0, 0), 's': (1 + .20 * K(t, (.74, 0), (.8, 1), (.95, .2), (1.2, 0)),) * 2 + (1 - .26 * K(t, (.74, 0), (.8, 1), (.95, .2), (1.2, 0)),)}; d['top'] = {'r': (22 * i, 0, 0)}; d['krone'] = {'p': (0, 0, K(t, (.7, 0), (.8, .1), (1.0, .7), (1.25, 0), ease='out') if t < 1.3 else 0)}
        for s, sx in (('.L', 1), ('.R', -1)): d['leg' + s] = {'r': (-30 * i, -14 * sx * i, 0)}; d['shin' + s] = {'r': (56 * i, 0, 0)}; d['foot' + s] = {'r': (-24 * i, 0, 0)}; d['arm' + s] = {'r': mix(max(i, 1 if t < .75 else 0), A['arm' + s], (-30, 52 * sx, 0) if t > .75 else (-130, 30 * sx, 0))}
        if t > 1.7:
            q = roar(t - 1.7 + .1, 1.4); q['root'] = {}; return q
        return cape(d, 46 if t < .75 else 46 * (1 - smooth((t - .75) / .4)) - 10 * i)
    clip(arm, 'auftritt', 3.0, enter)
    def die(t):
        w = K(t, (0, 0), (.2, 1), (.9, .8), (1.2, 0)); f = K(t, (1.0, 0), (1.55, 1), ease='in'); b = K(t, (1.52, 0), (1.62, 1), (1.85, -.2), (2.1, 0)); d = base(); d['root'] = {'r': (-82 * f, 0, 8 * f), 'p': (0, .5 * f, 1.05 * f)}; d['body'] = {'r': (-10 * w, 13 * w * S_(t * 8), 0), 's': (1 + .1 * b, 1 - .14 * b, 1 + .05 * b)}; d['top'] = {'r': (8 * w * S_(t * 11), 0, 16 * w * S_(t * 6))}; d['krone'] = {'p': (0, 0, 1.1 * K(t, (1.3, 0), (1.7, .7), (2.2, 1))), 'r': (-150 * K(t, (1.3, 0), (2.2, 1)), 0, 40 * f)}; d['mouth'] = {'s': (1, 1, 1 + 1.4 * w + .4 * f)}
        for s, sx in (('.L', 1), ('.R', -1)): d['lid' + s] = {'r': (84 * K(t, (.2, .2), (.9, .5), (1.5, 1)), 0, 0)}; d['arm' + s] = {'r': mix(max(w, f), A['arm' + s], (-30, 66 * sx, 0))}; d['leg' + s] = {'r': (-24 * f - 14 * sx * f, 0, 0)}; d['brow' + s] = {'p': (0, 0, .1), 'r': (0, -14 * sx, 0)}
        return cape(d, 10 * w)
    clip(arm, 'umfallen', 2.4, die)


if __name__ == '__main__':
    a = args(); mode = a[0] if a else 'vorschau'; reset(); p, B = build(); o = join(p, 'koenig'); limit_weights(o); arm = armature('koenig_rig', B); print('DREIECKE', tris(o), 'Knochen', len(B), flush=True)
    if mode == 'backen': unwrap(o, .003); studio(400); bake(o, 'koenig', 1024, 12)
    attach(o, arm); clips(arm)
    def shot(c, t, az, el, d=9.5, z=1.7): return lambda: (show(arm, c, t), cam((0, 0, z), d, az, el))
    if mode == 'vorschau': sheet('koenig', [shot('stehen', 0, 22, 8), shot('stehen', .5, 0, 45, 11), shot('stehen', 0, 165, 15), shot('stampfen', .6, 30, 15, 11, 2.2), shot('stampfen', .85, 30, 25, 11), shot('rufen', .8, 10, 5, 10, 2)], 420, 3, 12)
    elif mode == 'clips': sheet('koenig_clips', [shot('laufen', 0, 40, 12), shot('laufen', .25, 40, 12), shot('fegen', .5, 20, 30, 12), shot('fegen', .85, 20, 30, 12), shot('wut', .5, 10, 10), shot('phase', .15, 40, 15), shot('auftritt', .85, 20, 15), shot('umfallen', 2.2, 30, 30, 12)], 280, 4, 8)
    else:
        arm.animation_data.action = None; clear_pose(arm); l = lod(o, .4, 'koenig_L1'); export('koenig', [arm, o, l]); l.hide_render = True; bpy.data.objects['Boden'].hide_render = False
        sheet('koenig_fertig', [shot('stehen', 0, 22, 8), shot('stehen', .5, 0, 45, 11)], 420, 2, 12)
