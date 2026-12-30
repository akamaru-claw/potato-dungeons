# Die elf Gegner des Kartoffelkellers.
#   blender -b -P blender/gegner.py -- kaefer [vorschau|backen]
# Clips: laufen (Schleife), angriff, spezial (Ausholen, Sprung, Graben, Aufblähen – je nach Gegner)
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import lib
from helden import eye, hand, shoe, obj, mulc_hex, mouth_grin

S_, C_, T_ = math.sin, math.cos, 2 * pi


def ren(parts, m):
    for o in parts:
        for g in o.vertex_groups:
            if g.name in m: g.name = m[g.name]
    return parts


def angry(parts, c, r, side, iris, lidmat, bone, lid=-20, tilt=22, **k):
    """Auge mit schräg sitzendem Lid, alles an einem Knochen."""
    sx = 1 if side == '.L' else -1; p = []
    eye(p, c, r, side, iris, lidmat, lid=lid, tilt=-tilt * sx, **k); ren(p, {'top': bone, 'eye' + side: bone, 'lid' + side: bone}); parts += p


def add(parts, o, bone): bind(o, bone); parts.append(o); return o


def leg_chain(parts, name, pts, rad, mat, bones, seg=8, n=8):
    t = tube(name, pts, rad, mat, seg=seg, n=n); bind_chain(t, [(b, p) for b, p in zip(bones, pts)] + [(bones[-1], pts[-1])] if len(bones) < len(pts) else list(zip(bones, pts)), .35); parts.append(t); return t


def kaefer():
    shell = paint('panzer', '#ffcf3a', '#f2ab1e', shade='#5a2008', rough=.28, stripes=(0, 24, '#22141c', .1, 1.5), n_amt=.35, bump=[('noise', 8, .15)], ao=.6)
    head = paint('kopf_k', '#ff7a34', '#e2521e', shade='#5a1410', rough=.35, spots=(9, .2, '#22141c', 1, .1), n_amt=.4); dark = paint('chitin', '#3a2430', '#22141c', shade='#0c060c', rough=.35, edge=.3, edge_col='#8a6078')
    p = []
    b = blob('bauch', (.34, .42, .16), (0, .03, .20), mat=dark, seg=20, rings=8); add(p, b, 'body')
    for s, sx in (('.L', 1), ('.R', -1)):
        o = blob('fluegel' + s, (.40, .47, .37), (0, .07, .24), mat=shell, seg=28, rings=16)
        bm = bmesh.new(); bm.from_mesh(o.data); g = lambda: bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.bisect_plane(bm, geom=g(), plane_co=(.008 * sx, 0, 0), plane_no=(-sx, 0, 0), clear_outer=True); bmesh.ops.bisect_plane(bm, geom=g(), plane_co=(0, 0, .20), plane_no=(0, 0, -1), clear_outer=True); bm.to_mesh(o.data); bm.free()
        m = o.modifiers.new('d', 'SOLIDIFY'); m.thickness = .035; m.offset = 0; apply(o); sharpen(o, 60); add(p, o, 'fl' + s)
        for i, (y, a) in enumerate([(-.22, -.5), (.02, .05), (.26, .6)]):
            k = 'bein%d%s' % (i, s); q = [(sx * .26, y, .22), (sx * .50, y + a * .16, .33), (sx * .66, y + a * .34, .02)]; t = tube(k, q, [.045, .048, .03, .034], dark, seg=8, n=8); add(p, t, k)
        add(p, tube('zange' + s, [(sx * .09, -.62, .22), (sx * .19, -.76, .20), (sx * .13, -.90, .19), (sx * .03, -.93, .19)], [.05, .05, .035, .012], dark, seg=8, n=9), 'zange' + s)
        add(p, tube('fuehler' + s, [(sx * .10, -.52, .46), (sx * .17, -.62, .66), (sx * .28, -.74, .72)], [.018, .015, .015], dark, seg=6, n=7), 'kopf'); add(p, blob('fk' + s, .042, (sx * .29, -.75, .725), mat=head, seg=10, rings=7), 'kopf')
        angry(p, (sx * .125, -.58, .41), .125, s, '#7a1c10', head, 'kopf', lid=-26, tilt=24, gaze=(-.12 * sx, .0), pupil=.5)
    add(p, blob('hals', (.31, .16, .20), (0, -.32, .30), mat=head, seg=20, rings=10), 'body'); add(p, blob('kopf', (.25, .22, .21), (0, -.50, .31), mat=head, seg=22, rings=14), 'kopf')
    B = {'root': ((0, 0, 0), None), 'body': ((0, 0, .22), 'root'), 'kopf': ((0, -.36, .30), 'body')}
    for s, sx in (('.L', 1), ('.R', -1)):
        B['fl' + s] = ((.05 * sx, -.36, .46), 'body'); B['zange' + s] = ((sx * .09, -.62, .22), 'kopf')
        for i, y in enumerate((-.22, .02, .26)): B['bein%d%s' % (i, s)] = ((sx * .26, y, .22), 'root')
    def clips(arm):
        def legs(d, a, k=1):
            for s, sx in (('.L', 1), ('.R', -1)):
                for i in range(3):
                    q = a + (pi if (i + (sx > 0)) % 2 else 0); d['bein%d%s' % (i, s)] = {'r': (0, -20 * max(0, S_(q)) * sx * k, 24 * C_(q) * sx * k)}
        def run(t):
            a = T_ * t / .4; d = {'body': {'p': (0, 0, .03 * abs(S_(a))), 'r': (3 * S_(2 * a), 5 * S_(a), 5 * C_(a))}, 'kopf': {'r': (5 * S_(2 * a + 1), 0, -7 * C_(a))}, 'zange.L': {'r': (0, 0, 10 + 10 * S_(a))}, 'zange.R': {'r': (0, 0, -10 - 10 * S_(a))}}; legs(d, a); return d
        clip(arm, 'laufen', .4, run, True)
        def att(t):
            w = K(t, (0, 0), (.1, -1), (.18, 1), (.4, 0)); d = {'body': {'p': (0, -.16 * w, .07 * max(0, w)), 'r': (-14 * w if w > 0 else -18 * w, 0, 0)}, 'kopf': {'r': (22 * w, 0, 0)}, 'zange.L': {'r': (0, 0, 40 * max(0, -w) - 16 * max(0, w))}, 'zange.R': {'r': (0, 0, -40 * max(0, -w) + 16 * max(0, w))}}
            for s, sx in (('.L', 1), ('.R', -1)): d['fl' + s] = {'r': (-16 * abs(w), 26 * abs(w) * sx, 0)}
            legs(d, 1, .4); return d
        clip(arm, 'angriff', .4, att)
    return p, B, clips, (.32, 2.7)


def floh():
    M = paint('floh', '#9a6ae0', '#7446c4', shade='#24104c', rough=.35, stripes=(1, 30, '#c49aff', .72), n_amt=.4, grad=(.1, .5, '#5a34a0', .5)); D = paint('floh_b', '#54309a', '#3c2078', shade='#180a34', rough=.4, edge=.35, edge_col='#b08af0'); L = paint('floh_lid', '#8658d4', '#6a40b8', rough=.35, ao=.4)
    p = []
    add(p, blob('leib', (.215, .33, .29), (0, .06, .38), (-.35, 0, 0), M, 24, 16, lambda v: Vector((v.x, v.y, v.z * (1 + .15 * v.y)))), 'body')
    for i in range(5): a = -.5 + i * .42; add(p, blob('kamm%d' % i, (.035, .07, .055), (0, .06 + .30 * S_(a), .42 + .27 * C_(a)), (-a, 0, 0), D, 8, 6), 'body')
    e = []; eye(e, (0, -.235, .47), .165, '.L', '#ff5a3a', L, lid=-30, tilt=0, gaze=(0, 0), pupil=.45); p += ren(e, {'top': 'body', 'eye.L': 'body', 'lid.L': 'lid'})
    add(p, tube('ruessel', [(0, -.28, .30), (0, -.40, .22), (0, -.46, .08)], [.05, .035, .012], D, seg=8, n=8), 'body')
    for s, sx in (('.L', 1), ('.R', -1)):
        q = [(sx * .14, .16, .34), (sx * .30, .02, .66), (sx * .36, .34, .24), (sx * .38, .16, .03)]
        a = tube('ober' + s, q[:2], [.075, .085, .045], D, seg=10, n=6); add(p, a, 'ober' + s); b = tube('unter' + s, q[1:3], [.05, .038], D, seg=8, n=5); add(p, b, 'unter' + s); c = tube('fuss' + s, [q[2], (sx * .37, .30, .06), q[3], (sx * .38, .02, .03)], [.038, .034, .04, .02], M, seg=8, n=7); add(p, c, 'fuss' + s)
        for i, y in enumerate((-.14, .0)): add(p, tube('vb%d%s' % (i, s), [(sx * .14, y, .28), (sx * .27, y - .08, .22), (sx * .27, y - .14, .02)], [.032, .028, .018], D, seg=6, n=6), 'vorn' + s)
        add(p, tube('fu' + s, [(sx * .06, -.26, .62), (sx * .12, -.36, .78), (sx * .20, -.38, .86)], [.018, .014, .02], D, seg=6, n=6), 'fuehl')
    B = {'root': ((0, 0, 0), None), 'body': ((0, .05, .34), 'root'), 'lid': ((0, -.235, .47), 'body'), 'fuehl': ((0, -.24, .6), 'body')}
    for s, sx in (('.L', 1), ('.R', -1)): B['ober' + s] = ((sx * .14, .16, .34), 'body'); B['unter' + s] = ((sx * .30, .02, .66), 'ober' + s); B['fuss' + s] = ((sx * .36, .34, .24), 'unter' + s); B['vorn' + s] = ((sx * .14, -.07, .28), 'body')
    def clips(arm):
        def run(t):
            a = T_ * t / .5; k = .5 + .5 * S_(a); d = {'body': {'p': (0, 0, -.05 * k), 's': (1 + .06 * k, 1, 1 - .09 * k), 'r': (4 * S_(a), 0, 3 * S_(2 * a))}, 'fuehl': {'r': (10 * S_(2 * a), 0, 0)}, 'lid': {'r': (14 * k, 0, 0)}}
            for s, sx in (('.L', 1), ('.R', -1)): d['ober' + s] = {'r': (-10 * k, 0, 0)}; d['unter' + s] = {'r': (14 * k, 0, 0)}; d['vorn' + s] = {'r': (14 * S_(2 * a), 8 * k * sx, 0)}
            return d
        clip(arm, 'laufen', .5, run, True)
        def hop(t):
            u = K(t, (0, 0), (.08, 1), (.40, 1), (.5, 0)); h = S_(pi * clamp((t - .04) / .48)) ** .8 if .04 < t < .52 else 0; d = {'body': {'p': (0, 0, .75 * h), 'r': (K(t, (0, 0), (.1, -28), (.3, 0), (.45, 24), (.55, 0)), 0, 0), 's': (1 - .08 * u, 1 + .16 * u, 1 - .04 * u)}, 'fuehl': {'r': (40 * u, 0, 0)}}
            for s, sx in (('.L', 1), ('.R', -1)): d['ober' + s] = {'r': (74 * u, 0, 0)}; d['unter' + s] = {'r': (-92 * u, 0, 0)}; d['fuss' + s] = {'r': (50 * u, 0, 0)}; d['vorn' + s] = {'r': (-50 * u, 0, 0)}
            return d
        clip(arm, 'spezial', .55, hop)
        def att(t):
            w = K(t, (0, 0), (.08, -1), (.16, 1), (.34, 0)); return {'body': {'p': (0, -.14 * w, 0), 'r': (26 * w, 0, 0)}, 'lid': {'r': (30 * max(0, w), 0, 0)}}
        clip(arm, 'angriff', .34, att)
    return p, B, clips, (.42, 2.5)


def walker(z0, hipx, armz=None, w=0, arm=.4, foot=.08, spread=.7, extra=None):
    B = {'root': ((0, 0, 0), None), 'body': ((0, 0, z0), 'root'), 'top': ((0, 0, z0 + .25), 'body')}
    for s, sx in (('.L', 1), ('.R', -1)):
        B['leg' + s] = ((hipx * sx, 0, z0), 'root'); B['foot' + s] = ((hipx * sx * 1.05, 0, foot), 'leg' + s)
        if armz:
            sh = Vector((w * sx, 0, armz)); el = sh + Vector((C_(spread) * sx, -.1, -S_(spread))) * arm * .5; ha = el + Vector((C_(spread) * .7 * sx, -.4, -S_(spread))).normalized() * arm * .5
            B['arm' + s] = (tuple(sh), 'top'); B['fore' + s] = (tuple(el), 'arm' + s); B['hand' + s] = (tuple(ha), 'fore' + s)
    if extra: B.update(extra)
    return B


def limb2(p, P, armr, legr, armm, legm):
    for s in ('.L', '.R'):
        if 'arm' + s in P:
            a, f, h = P['arm' + s], P['fore' + s], P['hand' + s]; t = tube('armm' + s, [a, f, h], [armr * 1.1, armr, armr * 1.05], armm, seg=10, n=8); bind_chain(t, [('arm' + s, a), ('fore' + s, f), ('hand' + s, h)], .4); p.append(t)
        a, h = P['leg' + s], P['foot' + s]; t = tube('legm' + s, [a, h], [legr * 1.1, legr], legm, seg=9, n=5); bind_chain(t, [('leg' + s, a), ('foot' + s, h)], .4); p.append(t)


def walk(a, d, step=34, bob=.05, sway=6, lean=4, arms=26, squash=.05, extra_arm=0):
    u = abs(S_(a)); d['body'] = {'p': (0, 0, bob * u), 'r': (lean, sway * C_(a), -sway * .8 * S_(a)), 's': (1 + squash * (1 - u), 1 + squash * (1 - u), 1 - squash * 1.4 * (1 - u) + squash * .5 * u)}; d['top'] = {'r': (2 * S_(2 * a), sway * .5 * C_(a - .5), sway * .6 * S_(a - .4))}
    for s, q, sx in (('.L', 0, 1), ('.R', pi, -1)):
        f = S_(a + q); l = max(0, C_(a + q)); d['leg' + s] = {'r': (-step * f, 0, 0), 'p': (0, 0, bob * 1.4 * l)}; d['foot' + s] = {'r': (step * .5 * f + 16 * l, 0, 0)}
        if arms is not None: d['arm' + s] = {'r': (arms * f + extra_arm, 10 * sx, 0)}; d['fore' + s] = {'r': (-28, 0, 0)}
    return d


def schimmel():
    M = paint('schimmel', '#8fa08a', '#5f7c78', shade='#1a2438', rough=.8, n_scale=2.2, n_amt=.8, grad=(.1, .7, '#4a5a68', .5), spots=(4.2, .30, '#7fe0c0', .95, .9), bump=[('noise', 22, .7), ('noise', 6, .4)], ao=.75)
    L = paint('schimmel_l', '#6f8a84', '#54706e', rough=.8, ao=.4); F = paint('flaum', '#a8f0d4', '#6cc8b4', shade='#1c4a54', rough=.95, bump=[('noise', 40, 1), ('cells', 22, .8)], n_scale=8)
    H = paint('pilzhut', '#ff6a8a', '#d83a6a', shade='#4a0c34', rough=.35, spots=(9, .22, '#fff0e4', 1, .2), n_amt=.4); St = paint('pilzfuss', '#fff0dc', '#e4ccb4', shade='#6a4a5a', rough=.7)
    p = []; zc = .72
    def f(v): k = 1 + .22 * max(0, -v.z); return lumpy(.16, 1.5, 5)(Vector((v.x * k, v.y * k, v.z)))
    b = blob('leib', (.60, .54, .62), (0, .02, zc), mat=M, seg=32, rings=20, fn=f); S = Surf(b); bind_fn(b, lambda c: {'body': 1 - smooth((c.z - .4) / .6), 'top': smooth((c.z - .4) / .6)}); p.append(b)
    B = walker(.30, .27, .72, .56, .72, spread=1.0); P = {k: v[0] for k, v in B.items()}; limb2(p, P, .10, .15, M, M)
    for s, sx in (('.L', 1), ('.R', -1)):
        h = Vector(P['hand' + s]); add(p, blob('pranke' + s, (.17, .16, .16), h, mat=M, seg=14, rings=10, fn=lumpy(.15, 2)), 'hand' + s)
        for i in range(3): add(p, tube('kr%d%s' % (i, s), [h + Vector(((i - 1) * .085, -.10, -.03)), h + Vector(((i - 1) * .10, -.22, -.08))], [.045, .035], M, seg=7, n=4), 'hand' + s)
        add(p, blob('fuss' + s, (.18, .24, .10), (P['foot' + s][0], -.07, .085), mat=M, seg=14, rings=8), 'foot' + s)
        c, n = S.front(sx * .19, .93, -.03); angry(p, c, .125 if sx > 0 else .10, s, '#d8f05a', L, 'top', lid=-12, tilt=16, gaze=(0, -.15), pupil=.35)
    c, n = S.front(0, .62); m = []; mouth_grin(m, S, 0, .64, .20, .075, None, tongue=False); Z = paint('zahn_s', '#e8dcae', '#c4b078', rough=.5)
    for i, x in enumerate((-.12, -.03, .07, .13)): c, n = S.front(x, .66 if i % 2 else .625, .012); m.append(box('z%d' % i, (.045, .035, .07 if i % 2 else .055), c, look_rot(n), Z, .01, 1))
    for o in m: bind(o, 'top')
    p += m
    for i, d in enumerate([(.6, -.5, .55), (-.8, -.2, .5), (.3, .8, .4), (-.4, .6, .9), (.9, .3, .1), (-.5, -.8, -.2)]):
        c, n = S.dir((0, 0, zc), d, -.03); r = .13 + .04 * (i % 3); add(p, blob('fl%d' % i, (r, r, .055), c, up_rot(n), F, 14, 7, lumpy(.35, 3, i)), 'top' if c.z > .75 else 'body')
    for i, (x, y, h, r, t) in enumerate([(-.02, .05, .30, .17, .05), (.22, .02, .20, .12, .45), (-.20, .16, .17, .10, -.5), (.08, -.16, .13, .075, .2)]):
        c, n = S.dir((0, 0, zc), (x, y, 1), -.02); a = [tube('ps%d' % i, [c, c + Vector((t * h * .4, 0, h * .6)), c + Vector((t * h * .7, 0, h))], [r * .36, r * .28, r * .3], St, seg=9, n=6), lathe('ph%d' % i, [(0, r * .75), (r * .5, r * .66), (r * .88, r * .36), (r, r * .02), (r * .9, -r * .06), (r * .3, r * .1), (0, r * .1)], H, 18, loc=c + Vector((t * h * .7, 0, h * .93)), rot=(0, t * .6, 0))]
        for o in a: add(p, o, 'pilz')
    B['pilz'] = ((0, .03, 1.28), 'top')
    def clips(arm):
        def run(t): a = T_ * t / 1.0; d = walk(a, {}, 24, .05, 8, 5, 18, .06, -18); d['pilz'] = {'r': (4 * S_(2 * a - .8), 7 * C_(a - .9), 0)}; return d
        clip(arm, 'laufen', 1.0, run, True)
        def att(t):
            w = K(t, (0, 0), (.16, -1), (.28, 1), (.5, 0)); d = {'body': {'r': (16 * w, 0, 0), 's': (1, 1, 1 - .1 * max(0, w) + .06 * max(0, -w))}, 'pilz': {'r': (-14 * w, 0, 0)}}
            for s, sx in (('.L', 1), ('.R', -1)): d['arm' + s] = {'r': (-120 * max(0, -w) - 60 * max(0, w), 0, 0)}; d['fore' + s] = {'r': (-30, 0, 0)}
            return d
        clip(arm, 'angriff', .5, att)
    return p, B, clips, (.8, 3.8)


def schuetze():
    M = paint('pastinake', '#f0dcae', '#d8b87a', shade='#5a3428', rough=.6, stripes=(2, 42, '#b8925a', .93), grad=(.15, .7, '#b88a58', .55), bump=[('noise', 18, .3)], n_amt=.5); L = paint('past_l', '#e4cb96', '#cba868', rough=.6, ao=.4)
    G = paint('kraut', '#7ed04a', '#46a03c', shade='#0c3a2c', rough=.5, edge=.3, edge_col='#d0f490', n_scale=6); W = paint('astholz', '#8a5a3a', '#643c26', shade='#24100c', rough=.65, bump=[('grain', 40, .6)], edge=.3); E = paint('gummi', '#e2503c', '#b83428', rough=.5); T = paint('tuch_g', '#4c8c4a', '#34683c', shade='#0c2c24', rough=.85, bump=[('weave', 70, .4)])
    p = []; b = lathe('leib', [(0, .97), (.12, .965), (.235, .92), (.29, .82), (.285, .68), (.245, .50), (.19, .36), (.10, .26), (0, .23)], M, 28, wob=.07, sharp=80); S = Surf(b); bind_fn(b, lambda c: {'body': 1 - smooth((c.z - .4) / .3), 'top': smooth((c.z - .4) / .3)}); p.append(b)
    B = walker(.32, .11, .60, .25, .42, spread=.6, foot=.06); B['kraut'] = ((0, 0, .95), 'top'); P = {k: v[0] for k, v in B.items()}
    limb2(p, P, .038, .045, W, W)
    for s, sx in (('.L', 1), ('.R', -1)):
        f = Vector(P['foot' + s])
        for i, a in enumerate((-.7, 0, .7)): add(p, tube('wz%d%s' % (i, s), [f, f + Vector((S_(a) * .10 + sx * .02, -.09 * C_(a), -.02)), f + Vector((S_(a) * .18 + sx * .03, -.16 * C_(a), -.045))], [.042, .034, .014], W, seg=7, n=5), 'foot' + s)
        h = Vector(P['hand' + s]); add(p, blob('hd' + s, .065, h, mat=W, seg=10, rings=8), 'hand' + s)
        c, n = S.front(sx * .105, .77, -.015); angry(p, c, .092 if sx > 0 else .075, s, '#4a9a3a', L, 'top', lid=-30 if sx > 0 else 12, tilt=18, gaze=(-.1 * sx, 0))
    add(p, tube('mund', [S.front(x, .60 + .02 * (1 - (x / .08) ** 2), .004)[0] for x in (-.08, -.03, .03, .08)], .014, paint('strich', '#5a2a1c', rough=.6), seg=6, n=8), 'top')
    ring = [S.dir((0, 0, .505), (S_(a), -C_(a), 0), .012)[0] for a in [T_ * i / 12 for i in range(12)]]; add(p, tube('tuch', ring, [.045, .05, .04, .05, .045], T, seg=8, n=28, closed=True, flat=.7), 'body')
    for i, (a, l, t) in enumerate([(0, .42, .1), (1.3, .36, .55), (2.6, .38, .5), (3.9, .36, .6), (5.2, .38, .5)]):
        o = leaf('kr%d' % i, l, .15, G, bend=.45, fold=.35, n=6, thick=.014, wave=.12); xform(o, rot=(t, 0, a)); xform(o, loc=(0, 0, .95)); add(p, o, 'kraut')
    h = Vector(P['hand.L']); sl = [tube('griff', [h + Vector((0, 0, -.13)), h + Vector((0, 0, .10))], [.03, .034], W, seg=9, n=4)]
    for sx in (-1, 1): sl.append(tube('gab%d' % sx, [h + Vector((0, 0, .09)), h + Vector((sx * .09, 0, .16)), h + Vector((sx * .12, 0, .32))], [.032, .028, .026], W, seg=8, n=6)); sl.append(tube('gum%d' % sx, [h + Vector((sx * .12, 0, .29)), h + Vector((sx * .05, .10, .26)), h + Vector((0, .14, .25))], .011, E, seg=6, n=6))
    sl.append(blob('dorn', (.035, .05, .035), h + Vector((0, .13, .25)), mat=G, seg=8, rings=6))
    for o in sl: add(p, o, 'hand.L')
    def clips(arm):
        def run(t): a = T_ * t / .56; d = walk(a, {}, 36, .05, 7, 5, 20, .04, -20); d['kraut'] = {'r': (-8 + 7 * S_(2 * a - 1), 6 * C_(a - 1), 0)}; return d
        clip(arm, 'laufen', .56, run, True)
        def att(t):
            u = K(t, (0, 0), (.16, 1), (.24, 1), (.28, .2), (.5, 0)); rel = K(t, (.24, 0), (.28, 1), (.5, 0)); return {'body': {'r': (-7 * u + 6 * rel, 0, 0)}, 'top': {'r': (0, 0, -22 * u)}, 'arm.L': {'r': (-66 * u, -24 * u, 0)}, 'fore.L': {'r': (-30 + 22 * u, 0, 0)}, 'arm.R': {'r': (-60 * u + 20 * rel, 20 * u, 0)}, 'fore.R': {'r': (-30 - 70 * u, 0, 0)}, 'kraut': {'r': (14 * u - 26 * rel, 0, 0)}}
        clip(arm, 'angriff', .5, att)
    return p, B, clips, (.62, 3.0)


def stachel():
    M = paint('ruebe', '#d8407a', '#a82462', shade='#34082c', rough=.42, n_scale=2.6, n_amt=.6, grad=(.15, .75, '#7a1c58', .5), stripes=(1, 26, '#f07aa4', .9), bump=[('noise', 14, .3)]); L = paint('ruebe_l', '#b82e68', '#94205a', rough=.45, ao=.4)
    H = paint('horn', '#fff0d0', '#e0be8a', shade='#6a3428', rough=.35, grad=(0, .01, '#fff0d0', 0), edge=.2, stripes=(2, 60, '#d8b07a', .85)); G = paint('kraut2', '#7ccc48', '#3f9238', shade='#0c3424', rough=.5, edge=.3, edge_col='#d0f490'); D = paint('huf', '#4a1c3c', '#30102a', rough=.4, edge=.3)
    p = []; b = blob('leib', (.40, .50, .40), (0, .04, .50), mat=M, seg=30, rings=18, fn=lambda v: lumpy(.08, 1.8, 2)(Vector((v.x * (1 + .1 * -v.y), v.y, v.z * (1 + .08 * -v.y))))); S = Surf(b); add(p, b, 'body')
    add(p, tube('schwanz', [(0, .46, .50), (0, .66, .54), (.05, .82, .66), (.02, .92, .80)], [.16, .08, .045, .012], M, seg=10, n=10), 'schwanz')
    for i, (a, r) in enumerate([(-.55, 1), (-.1, 1.15), (.4, 1.1), (.9, .85)]):
        c, n = S.dir((0, .04, .5), (0, S_(a), C_(a)), -.03); add(p, tube('st%d' % i, [c, c + n * .14 * r, c + n * .26 * r + Vector((0, .05, 0))], [.065 * r, .042 * r, .006], H, seg=8, n=5), 'body')
        for sx in (-1, 1): c, n = S.dir((0, .04, .5), (sx * .75, S_(a), C_(a) * .8), -.03); add(p, tube('sx%d%d' % (i, sx), [c, c + n * .11 * r, c + n * .19 * r + Vector((0, .04, 0))], [.05 * r, .032 * r, .005], H, seg=7, n=4), 'body')
    for i, (a, l) in enumerate([(-.5, .30), (.1, .36), (.6, .30)]): o = leaf('kr%d' % i, l, .15, G, bend=.7, fold=.35, n=6, thick=.014, wave=.1); xform(o, rot=(-.5, 0, pi + a)); xform(o, loc=(0, -.12, .86)); add(p, o, 'schopf')
    for s, sx in (('.L', 1), ('.R', -1)):
        add(p, tube('horn' + s, [(sx * .27, -.30, .70), (sx * .47, -.40, .78), (sx * .52, -.62, .84), (sx * .42, -.80, .90)], [.085, .075, .05, .008], H, seg=10, n=12), 'body')
        c, n = S.front(sx * .155, .60, -.02); angry(p, c, .115, s, '#ffc83a', L, 'body', lid=-12, tilt=30, gaze=(-.1 * sx, 0), pupil=.35); c, n = S.front(sx * .075, .40, .0); add(p, blob('nuest' + s, (.03, .012, .022), c, look_rot(n), D, 10, 6), 'body')
        for k, y in (('v', -.24), ('h', .28)): q = [(sx * .24, y, .34), (sx * .29, y - .02, .10)]; add(p, tube('bn' + k + s, q, [.10, .075], M, seg=9, n=4), 'b' + k + s); add(p, lathe('hf' + k + s, [(0, .12), (.075, .12), (.10, .03), (.095, 0), (0, 0)], D, 12, loc=(sx * .29, y - .03, 0)), 'b' + k + s)
    add(p, tube('maul', [S.front(x, .29 + .5 * x * x, .006)[0] for x in (-.16, -.06, .06, .16)], .018, D, seg=6, n=8), 'body')
    for sx in (-1, 1): c, n = S.front(sx * .10, .30, .0); add(p, tube('hau%d' % sx, [c, c + Vector((sx * .02, -.05, .05)), c + Vector((sx * .02, -.05, .12))], [.03, .024, .004], H, seg=7, n=4), 'body')
    B = {'root': ((0, 0, 0), None), 'body': ((0, 0, .42), 'root'), 'schwanz': ((0, .44, .5), 'body'), 'schopf': ((0, -.12, .86), 'body')}
    for s, sx in (('.L', 1), ('.R', -1)): B['bv' + s] = ((sx * .24, -.24, .36), 'root'); B['bh' + s] = ((sx * .24, .28, .36), 'root')
    def gal(a, d, step, bob):
        d['body'] = {'p': (0, 0, bob * abs(S_(a))), 'r': (7 * S_(a + .6), 4 * C_(a), 0)}; d['schwanz'] = {'r': (12 * S_(a * 2), 0, 22 * S_(a))}; d['schopf'] = {'r': (10 * S_(a * 2 - .7), 0, 0)}
        for s, q in (('.L', 0), ('.R', pi)): d['bv' + s] = {'r': (-step * S_(a + q), 0, 0), 'p': (0, 0, .05 * max(0, C_(a + q)))}; d['bh' + s] = {'r': (-step * S_(a + q + pi), 0, 0), 'p': (0, 0, .05 * max(0, -C_(a + q)))}
        return d
    def clips(arm):
        clip(arm, 'laufen', .56, lambda t: gal(T_ * t / .56, {}, 32, .05), True)
        def ch(t): d = gal(T_ * t / .28, {}, 56, .11); d['body']['r'] = (22 + 5 * S_(T_ * t / .28), 0, 0); return d
        clip(arm, 'angriff', .28, ch, True)
        def wind(t):
            a = T_ * t / .7; k = K(t, (0, 0), (.16, 1), (.6, 1), (.7, .7)); return {'body': {'r': (24 * k, 0, 0), 'p': (0, .12 * k, -.05 * k), 's': (1 + .06 * k, 1 - .06 * k, 1)}, 'bv.R': {'r': (-46 * max(0, S_(a * 3)) * k, 0, 0), 'p': (0, 0, .08 * max(0, S_(a * 3)))}, 'schwanz': {'r': (40 * k, 0, 26 * S_(a * 4))}, 'schopf': {'r': (-16 * k, 0, 0)}}
        clip(arm, 'spezial', .7, wind)
    return p, B, clips, (.5, 3.2)


def faul():
    M = paint('faul', '#7a8a3a', '#4e6430', shade='#141c14', rough=.45, n_scale=2.4, n_amt=.8, spots=(4, .2, '#5a3a5c', .85, .7), cracks=(2.3, .055, '#c8ff4a', 1.0), bump=[('noise', 16, .5)], ao=.6)
    L = paint('faul_l', '#6c7c36', '#526830', rough=.5, ao=.4); W = paint('zuend', '#5a4a34', '#3c3022', rough=.7, bump=[('grain', 40, .5)]); G = paint('glut', '#e8ff7a', '#c0ff3a', rough=.3, ao=0, glow=1.0); D = paint('fuss_f', '#4a5a2c', '#34421f', shade='#0c140c', rough=.6)
    p = []; b = blob('leib', (.44, .42, .43), (0, 0, .56), mat=M, seg=30, rings=18, fn=lumpy(.12, 1.8, 7)); S = Surf(b); add(p, b, 'body')
    for s, sx in (('.L', 1), ('.R', -1)): c, n = S.front(sx * .165, .68, -.03); angry(p, c, .145 if sx > 0 else .12, s, '#c0392a', L, 'body', lid=-66, tilt=0, gaze=(-.2 * sx, .1 * sx), pupil=.3)
    m = []; mouth_grin(m, S, 0, .47, .21, .075, 'row', tongue=False); p += ren(m, {'mouth': 'mund'})
    add(p, tube('zuender', [(0, .02, .94), (.02, .03, 1.08), (.10, .02, 1.16), (.17, 0, 1.14)], [.05, .034, .028, .026], W, seg=8, n=10), 'zuend'); add(p, blob('glut', (.065, .06, .06), (.18, 0, 1.14), mat=G, seg=10, rings=8, fn=lumpy(.3, 3)), 'zuend')
    for i, d in enumerate([(.7, -.3, .5), (-.6, .2, .7), (-.7, -.5, -.1), (.5, .7, .3)]): c, n = S.dir((0, 0, .56), d, -.02); add(p, blob('bl%d' % i, (.075, .075, .05), c, up_rot(n), G if i % 2 else M, 10, 7), 'body')
    B = walker(.26, .17, .48, .40, .26, foot=.06); P = {k: v[0] for k, v in B.items()}; limb2(p, P, .042, .055, D, D)
    for s in ('.L', '.R'): add(p, blob('hd' + s, .07, P['hand' + s], mat=D, seg=10, rings=7), 'hand' + s); add(p, blob('fs' + s, (.10, .15, .07), (P['foot' + s][0], -.05, .06), mat=D, seg=12, rings=7), 'foot' + s)
    B['zuend'] = ((0, .02, .94), 'body'); B['mund'] = (tuple(S.front(0, .47)[0]), 'body')
    def clips(arm):
        def run(t):
            a = T_ * t / .34; d = walk(a, {}, 52, .07, 8, 8, None, .06); d['zuend'] = {'r': (-14 + 12 * S_(2 * a - 1), 8 * C_(a), 0)}; d['mund'] = {'s': (1, 1, 1.2 + .3 * S_(2 * a))}
            for s, sx in (('.L', 1), ('.R', -1)): d['arm' + s] = {'r': (-30 * S_(a + (0 if sx > 0 else pi)), -76 * sx, 0)}
            return d
        clip(arm, 'laufen', .34, run, True)
        def sw(t):
            k = clamp(t / .75); w = S_(T_ * (3 * k + 5 * k * k)); d = {'body': {'s': 1 + .26 * k + .05 * w, 'p': (.02 * w, 0, .04 * k)}, 'zuend': {'r': (12 * w, 0, 0)}, 'mund': {'s': (1.1, 1, 1.4 + .5 * k)}}
            for s, sx in (('.L', 1), ('.R', -1)): d['arm' + s] = {'r': (0, (-70 - 14 * w) * sx, 0)}; d['leg' + s] = {'r': (0, -12 * sx * k, 0)}
            return d
        clip(arm, 'spezial', .75, sw)
        clip(arm, 'angriff', .75, sw)
    return p, B, clips, (.6, 3.1)


def maulwurf():
    M = paint('fell', '#6a5670', '#4a3a54', shade='#140c1c', rough=.9, n_scale=5, n_amt=.6, bump=[('noise', 40, .9), ('grain', 26, .6)]); N = paint('rosa', '#ff9aa8', '#ea6a84', shade='#6a1434', rough=.4, bump=[('noise', 18, .2)]); C = paint('kralle', '#fff0d8', '#d8bc94', rough=.35, shade='#6a3a34')
    Y = paint('helm', '#ffc62e', '#f0a01c', shade='#6a2c08', rough=.35, edge=.5, edge_col='#fff4c0', n_amt=.3, bump=[('noise', 10, .2)]); La = paint('lampe', '#fff6c8', '#ffe89a', rough=.2, ao=0, glow=1.0); Me = paint('metall_m', '#8a94a8', '#687488', rough=.3, metal=.7, edge=.5); Li = paint('latz', '#4a78b8', '#345c98', shade='#101c44', rough=.85, bump=[('weave', 70, .4)])
    p = []
    b = blob('leib', (.36, .36, .46), (0, .03, .50), (.18, 0, 0), M, 28, 18, lambda v: Vector((v.x * (1 - .16 * v.z), v.y * (1 - .12 * v.z), v.z))); S = Surf(b); add(p, b, 'body')
    la = blob('latz', (.36, .36, .46), (0, .03, .50), (.18, 0, 0), Li, 28, 18, lambda v: Vector((v.x * (1 - .16 * v.z), v.y * (1 - .12 * v.z), v.z)) * 1.045); bm = bmesh.new(); bm.from_mesh(la.data); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, .40), plane_no=(0, .1, 1), clear_outer=True); bm.to_mesh(la.data); bm.free(); m = la.modifiers.new('d', 'SOLIDIFY'); m.thickness = .025; apply(la); add(p, la, 'body')
    sn = tube('schnauze', [(0, -.26, .70), (0, -.42, .66), (0, -.53, .66)], [.16, .11, .07], M, seg=14, n=8); add(p, sn, 'body'); add(p, blob('nase', (.065, .05, .06), (0, -.58, .665), mat=N, seg=12, rings=8), 'nase')
    for i in range(9): a = T_ * i / 9; add(p, tube('stern%d' % i, [(S_(a) * .04, -.585, .665 + C_(a) * .04), (S_(a) * .135, -.61, .665 + C_(a) * .13)], [.026, .016], N, seg=7, n=3), 'nase')
    for sx in (-1, 1): add(p, box('zahn%d' % sx, (.045, .03, .08), (sx * .026, -.47, .555), (0, 0, 0), C, .01, 1), 'body')
    for s, sx in (('.L', 1), ('.R', -1)): add(p, blob('aug' + s, .042, (sx * .115, -.30, .815), mat=paint('knopf', '#140a14', rough=.08, ao=0), seg=10, rings=8), 'body'); add(p, blob('ag' + s, .013, (sx * .125, -.340, .832), mat=paint('glanz', '#ffffff', rough=.1, ao=0, glow=.45), seg=6, rings=5), 'body')
    h = [lathe('helm', [(0, .19), (.10, .18), (.20, .13), (.255, .04), (.265, 0), (.33, -.02), (.335, -.035), (.25, -.025), (0, .1)], Y, 28), lathe('fass', [(0, .05), (.06, .05), (.085, .035), (.085, -.02), (0, -.02)], Me, 16, loc=(0, -.245, .085), rot=(pi / 2 - .1, 0, 0)), blob('licht', (.066, .03, .066), (0, -.29, .09), mat=La, seg=14, rings=8), tube('wulst', [(0, -.24, .10), (0, -.1, .20), (0, .1, .19), (0, .25, .05)], .022, Y, seg=7, n=12)]
    for o in h: xform(o, (0, -.07, .90), (.12, 0, 0)); add(p, o, 'helm')
    B = walker(.22, .17, .55, .30, .34, foot=.05, spread=.35); P = {k: v[0] for k, v in B.items()}; limb2(p, P, .07, .07, M, M)
    for s, sx in (('.L', 1), ('.R', -1)):
        c = Vector(P['hand' + s]); add(p, blob('pfote' + s, (.13, .06, .13), c, (.2, 0, 0), N, 14, 9), 'hand' + s); add(p, blob('fuss' + s, (.09, .16, .05), (P['foot' + s][0], -.07, .045), mat=N, seg=12, rings=7), 'foot' + s)
        for i in range(4): a = (i - 1.5) * .42 + sx * .25; add(p, tube('kr%d%s' % (i, s), [c + Vector((S_(a) * .10, -.02, C_(a) * .10)), c + Vector((S_(a) * .19, -.05, C_(a) * .19)), c + Vector((S_(a) * .25, -.11, C_(a) * .25))], [.034, .028, .006], C, seg=7, n=5), 'hand' + s)
    B['helm'] = ((0, -.05, .9), 'body'); B['nase'] = ((0, -.53, .66), 'body')
    def clips(arm):
        def run(t): a = T_ * t / .5; d = walk(a, {}, 34, .05, 9, 6, 30, .05, -30); d['helm'] = {'r': (4 * S_(2 * a - 1), 0, 0), 'p': (0, 0, .02 * max(0, S_(2 * a - 1)))}; d['nase'] = {'s': 1 + .12 * S_(3 * a), 'r': (0, 40 * S_(a), 0)}; return d
        clip(arm, 'laufen', .5, run, True)
        def dig(t):
            k = K(t, (0, 0), (.15, -.2), (.5, 1)); a = t * 40; d = {'root': {'p': (0, 0, -1.15 * max(0, k))}, 'body': {'r': (70 * max(0, k), 0, 0), 'p': (0, 0, .12 * max(0, -k * 5))}}
            for s, sx in (('.L', 1), ('.R', -1)): d['arm' + s] = {'r': (-110 + 40 * S_(a + (0 if sx > 0 else pi)), 0, 0)}
            return d
        clip(arm, 'spezial', .5, dig)
        def att(t):
            w = K(t, (0, 0), (.1, -1), (.2, 1), (.4, 0)); d = {'body': {'r': (12 * w, 0, 0), 'p': (0, -.08 * w, 0)}}
            for s, sx in (('.L', 1), ('.R', -1)): d['arm' + s] = {'r': (-130 * max(0, -w) - 50 * max(0, w), -20 * w * sx, 0)}
            return d
        clip(arm, 'angriff', .4, att)
    return p, B, clips, (.55, 3.0)


def ranke():
    T = paint('terrakotta', '#d8744a', '#b0502f', shade='#3c1018', rough=.7, n_amt=.5, edge=.6, edge_col='#ffc49a', bump=[('noise', 16, .4)], stripes=(2, 18, '#e89468', .9)); Er = paint('erde', '#4a3028', '#32201c', rough=.95, bump=[('noise', 26, 1)])
    G = paint('stiel_r', '#5cb84a', '#3a8a40', shade='#0a3028', rough=.45, n_scale=5, bump=[('noise', 14, .2)]); K1 = paint('kiefer', '#7ed44c', '#4aa63c', shade='#0c3a2c', rough=.35, spots=(9, .16, '#c8f07a', .9, .2)); R = paint('rachen', '#e83a6a', '#a81c50', shade='#3c0824', rough=.3, spots=(12, .14, '#ff8aa0', .8, .2)); Z = paint('zahn_r', '#fff6d8', '#e8d4a0', rough=.3, shade='#6a4030'); L = paint('blatt_r', '#6cc444', '#3e943a', shade='#0c3a2c', rough=.45, edge=.3, edge_col='#c8f08a')
    p = []
    add(p, lathe('topf', [(0, .06), (.20, .06), (.235, .09), (.31, .42), (.36, .43), (.375, .46), (.375, .54), (.35, .555), (.31, .54), (.29, .48), (0, .48)], T, 32, wob=.02), 'body'); add(p, blob('erde', (.30, .30, .07), (0, 0, .49), mat=Er, seg=18, rings=8, fn=lumpy(.3, 3)), 'body')
    for i in range(5): a = T_ * i / 5 + .3; add(p, tube('wz%d' % i, [(S_(a) * .16, -C_(a) * .16, .12), (S_(a) * .30, -C_(a) * .30, .10), (S_(a) * .42, -C_(a) * .42, .02), (S_(a) * .52, -C_(a) * .50, .03)], [.05, .05, .036, .012], G, seg=8, n=8), 'wz%d' % (i % 2))
    st = [(0, .02, .48), (.02, .16, .72), (0, .10, .98), (0, -.10, 1.12)]; t = tube('stiel', st, [.075, .062, .055, .06], G, seg=12, n=16); bind_chain(t, [('s1', st[0]), ('s2', st[1]), ('s3', st[2]), ('kopf', st[3])], .45); p.append(t)
    for nm, up in (('ober', 1), ('unter', -1)):
        def f(v, up=up): return Vector((v.x, v.y, max(v.z * up, -.10) * up))
        o = blob(nm, (.27, .34, .21), (0, -.32, 1.14), mat=K1, seg=26, rings=16, fn=f); add(p, o, nm); q = blob(nm + 'r', (.235, .30, .03), (0, -.325, 1.14 + up * -.012), mat=R, seg=20, rings=6); add(p, q, nm)
        for i in range(7): a = (i - 3) * .42; c = Vector((S_(a) * .235, -.33 - C_(a) * .285, 1.14)); add(p, tube(nm + 'z%d' % i, [c, c + Vector((0, 0, -up * .10))], [.026, .004], Z, seg=6, n=3), nm)
    for s, sx in (('.L', 1), ('.R', -1)): angry(p, (sx * .13, -.33, 1.345), .085, s, '#ff8a2a', K1, 'ober', lid=-14, tilt=26, gaze=(-.1 * sx, 0), pupil=.35)
    for i, (a, l) in enumerate([(.6, .34), (2.4, .38), (4.0, .34), (5.4, .32)]): o = leaf('bl%d' % i, l, .19, L, bend=1.0, fold=.25, n=7, thick=.014, wave=.06); xform(o, rot=(.8, 0, a)); xform(o, loc=(0, .02, .52)); add(p, o, 'body')
    for s, sx in (('.L', 1), ('.R', -1)):
        q = [(sx * .18, .0, .52), (sx * .44, .02, .74), (sx * .62, -.12, .62), (sx * .66, -.32, .72), (sx * .56, -.42, .86)]; t = tube('ranke' + s, q, [.045, .042, .036, .03, .016], G, seg=9, n=16); bind_chain(t, [('r1' + s, q[0]), ('r2' + s, q[1]), ('r3' + s, q[2]), ('r3' + s, q[4])], .4); p.append(t)
    B = {'root': ((0, 0, 0), None), 'body': ((0, 0, .1), 'root'), 's1': (st[0], 'body'), 's2': (st[1], 's1'), 's3': (st[2], 's2'), 'kopf': (st[3], 's3'), 'ober': ((0, -.06, 1.14), 'kopf'), 'unter': ((0, -.06, 1.14), 'kopf'), 'wz0': ((0, 0, .12), 'root'), 'wz1': ((0, 0, .12), 'root')}
    for s, sx in (('.L', 1), ('.R', -1)): B['r1' + s] = ((sx * .18, 0, .52), 'body'); B['r2' + s] = ((sx * .44, .02, .74), 'r1' + s); B['r3' + s] = ((sx * .62, -.12, .62), 'r2' + s)
    def clips(arm):
        def run(t):
            a = T_ * t / .7; h = max(0, S_(a)); q = max(0, -S_(a)); d = {'body': {'p': (0, 0, .11 * h), 'r': (6 * C_(a), 0, 0), 's': (1 + .05 * q, 1 + .05 * q, 1 - .07 * q)}, 's1': {'r': (8 * S_(a - .6), 5 * C_(a), 0)}, 's2': {'r': (-10 * S_(a - .9), 0, 0)}, 's3': {'r': (8 * S_(a - 1.2), 0, 0)}, 'ober': {'r': (-10 - 8 * S_(a), 0, 0)}, 'unter': {'r': (8 + 8 * S_(a), 0, 0)}, 'wz0': {'r': (0, 0, 12 * C_(a)), 'p': (0, 0, .06 * h)}, 'wz1': {'r': (0, 0, -12 * C_(a)), 'p': (0, 0, .06 * h)}}
            for s, sx in (('.L', 1), ('.R', -1)): d['r1' + s] = {'r': (0, 10 * S_(a) * sx, 0)}; d['r2' + s] = {'r': (12 * S_(a - .8), 0, 10 * sx)}; d['r3' + s] = {'r': (18 * S_(a - 1.4), 0, 0)}
            return d
        clip(arm, 'laufen', .7, run, True)
        def att(t):
            w = K(t, (0, 0), (.16, -1), (.28, 1), (.36, .9), (.6, 0)); o = K(t, (0, .2), (.16, 1), (.27, .9), (.31, 0), (.6, .2)); d = {'s1': {'r': (22 * w, 0, 0)}, 's2': {'r': (30 * w, 0, 0)}, 's3': {'r': (16 * w, 0, 0)}, 'kopf': {'r': (-34 * w, 0, 0)}, 'ober': {'r': (-46 * o, 0, 0)}, 'unter': {'r': (30 * o, 0, 0)}}
            for s, sx in (('.L', 1), ('.R', -1)): d['r1' + s] = {'r': (-50 * w, -30 * sx * abs(w), 0)}; d['r2' + s] = {'r': (-30 * w, 0, 0)}
            return d
        clip(arm, 'angriff', .6, att)
    return p, B, clips, (.75, 3.6)


def geist():
    M = paint('geist', '#8af0e0', '#4ac8d8', shade='#2a4aa0', rough=.45, n_scale=2, n_amt=.6, grad=(0, .75, '#3a68d8', .8), ao=.6, glow=.10); A = paint('geist_a', '#fffbd8', '#fff0a0', rough=.3, ao=0, glow=1.0); D = paint('geist_m', '#1a2c5c', '#101c44', rough=.6, ao=0)
    Y = paint('banane', '#ffd93a', '#f2b428', shade='#6a3410', rough=.5, edge=.3, spots=(8, .14, '#8a5420', .9), n_amt=.3); In = paint('banane_i', '#fff2c0', '#f0dc9a', rough=.7)
    p = []; vs, f = [], []; n, R = 30, 16
    for i in range(R + 1):
        t = i / R
        for j in range(n):
            a = T_ * j / n; r = .36 * (S_(min(t * 1.45, 1) * pi / 2) ** .8) * (1 + .10 * t); z = .98 - .30 * (1 - C_(min(t * 1.45, 1) * pi / 2)) - .62 * max(0, t - .3); w = smooth((t - .45) / .55); r *= 1 + w * .16 * S_(a * 6 + t * 3); z += w * .09 * S_(a * 5 + 1); y = -C_(a) * r + .30 * w * t; vs.append(Vector((S_(a) * r, y, z)))
    for i in range(R):
        for j in range(n): a = i * n + j; b = i * n + (j + 1) % n; f.append((a, a + n, b + n, b))
    o = obj('huelle', vs, f, M); m = o.modifiers.new('d', 'SOLIDIFY'); m.thickness = .03; m.offset = -1; apply(o); fix_normals(o); S = Surf(o); bind_fn(o, lambda c: {'body': 1 - smooth((.62 - c.z) / .3), 'saum1': smooth((.62 - c.z) / .3) * (1 - smooth((.4 - c.z) / .25)), 'saum2': smooth((.4 - c.z) / .25)}); p.append(o)
    for s, sx in (('.L', 1), ('.R', -1)):
        c, nn = S.front(sx * .125, .78, -.012); add(p, blob('hoehle' + s, (.082, .025, .10), c, look_rot(nn), D, 14, 8), 'body'); c, nn = S.front(sx * .115, .775, .004); add(p, blob('aug' + s, (.042, .022, .052), c, look_rot(nn), A, 12, 8), 'body')
        q = [(sx * .30, -.08, .66), (sx * .46, -.20, .60), (sx * .50, -.36, .66)]; add(p, tube('arm' + s, q, [.075, .065, .07], M, seg=10, n=8), 'arm' + s)
        for i in range(3): a = (i - 1) * .6; add(p, tube('fi%d%s' % (i, s), [Vector(q[2]), Vector(q[2]) + Vector((S_(a) * .10, -.10 * C_(a), .02 - .05 * abs(a)))], [.034, .022], M, seg=7, n=3), 'arm' + s)
    c, nn = S.front(0, .60, -.012); add(p, blob('mund', (.075, .025, .085), c, look_rot(nn), D, 14, 8), 'mund')
    for i in range(4): a = T_ * i / 4 + .5; o = leaf('sch%d' % i, .34, .17, Y, bend=1.25, fold=.2, n=8, thick=.022); xform(o, rot=(1.0, 0, a)); xform(o, loc=(0, .02, .985)); add(p, o, 'hut')
    add(p, tube('bst', [(0, .02, .97), (0, .03, 1.08), (.04, .03, 1.16)], [.06, .034, .03], Y, seg=8, n=6), 'hut')
    B = {'root': ((0, 0, 0), None), 'body': ((0, 0, .7), 'root'), 'saum1': ((0, .05, .55), 'body'), 'saum2': ((0, .12, .35), 'saum1'), 'hut': ((0, .02, .97), 'body'), 'mund': (tuple(c), 'body'), 'arm.L': ((.30, -.08, .66), 'body'), 'arm.R': ((-.30, -.08, .66), 'body')}
    def clips(arm):
        def run(t): a = T_ * t / 1.0; return {'body': {'p': (0, 0, .10 + .06 * S_(a)), 'r': (10, 5 * S_(a), 0)}, 'saum1': {'r': (16 * S_(a - .8) + 10, 0, 10 * C_(a))}, 'saum2': {'r': (24 * S_(a - 1.6) + 14, 0, 14 * C_(a - .6))}, 'hut': {'r': (5 * S_(a - 1), 0, 0)}, 'arm.L': {'r': (10 * S_(a), 0, 8 * C_(a))}, 'arm.R': {'r': (10 * S_(a + 1), 0, 8 * C_(a))}, 'mund': {'s': (1, 1, 1 + .2 * S_(a))}}
        clip(arm, 'laufen', 1.0, run, True)
        def att(t): w = K(t, (0, 0), (.12, -1), (.22, 1), (.45, 0)); return {'body': {'p': (0, -.16 * w, .1), 'r': (24 * w, 0, 0), 's': (1 + .1 * max(0, w), 1, 1 + .12 * max(0, -w))}, 'mund': {'s': (1.3, 1, 1 + 1.1 * abs(w))}, 'arm.L': {'r': (-50 * abs(w), 0, 0)}, 'arm.R': {'r': (-50 * abs(w), 0, 0)}, 'saum1': {'r': (-20 * w, 0, 0)}}
        clip(arm, 'angriff', .45, att); clip(arm, 'spezial', .45, att)
    return p, B, clips, (.62, 3.0)


def blech():
    M = paint('dose', '#b4c4d4', '#8a9cb0', shade='#1c2440', rough=.25, metal=.8, edge=.8, edge_col='#ffffff', n_scale=4, n_amt=.5, bump=[('noise', 7, .5)]); Et = paint('etikett', '#2e8fd0', '#1f6cac', shade='#0c1c4a', rough=.55, stripes=(2, 23, '#ffe08a', .72, 1.2), edge=.3, edge_col='#ffffff', bump=[('noise', 12, .3)], n_amt=.3); Ro = paint('rost', '#c0683a', '#8a3c24', shade='#2c0c10', rough=.75, bump=[('noise', 24, .8)], n_scale=8)
    Gl = paint('glutauge', '#ffb43a', '#ff7a1c', rough=.3, ao=0, glow=1.0); D = paint('innen', '#1a1624', '#0e0a16', rough=.6, ao=0); St = paint('stiefel_b', '#54607a', '#3c465c', shade='#10142a', rough=.35, metal=.6, edge=.5); Bo = paint('bohne', '#f2ead0', '#d0c09a', rough=.5)
    p = []; prof = [(0, .20), (.36, .20), (.395, .215), (.395, .245), (.37, .26)]
    for i in range(3): z = .84 + i * .05; 
    prof += [(.37, .80), (.385, .82), (.37, .84), (.385, .86), (.37, .88), (.385, .90), (.37, .92), (.37, .985), (.40, 1.0), (.40, 1.03), (.375, 1.035), (.345, 1.02), (.345, .94), (0, .94)]
    add(p, lathe('dose', prof, M, 36, wob=.012), 'body'); add(p, lathe('etikett', [(.374, .28), (.384, .285), (.384, .60), (.374, .605)], Et, 36, wob=.012), 'body')
    sl = blob('schlitz', (.27, .05, .065), (0, -.345, .715), mat=D, seg=20, rings=8); add(p, sl, 'body')
    for s, sx in (('.L', 1), ('.R', -1)): add(p, plate('aug' + s, [(-.055, -.03), (.055, -.03), (.055, .008 if sx > 0 else .038), (-.055, .038 if sx > 0 else .008)], .03, Gl, .008, loc=(sx * .115, -.392, .715), rot=(0, 0, sx * .28)), 'body')
    dk = [lathe('deckel', [(0, .0), (.10, .0), (.12, .012), (.22, .012), (.24, .0), (.34, .0), (.36, .018), (.345, .03), (0, .02)], M, 32, wob=.05)]
    for i in range(20): a = T_ * i / 20; dk.append(plate('za%d' % i, [(-.045, 0), (.045, 0), (0, .06)], .014, M, 0, loc=(S_(a) * .35, -C_(a) * .35, .012), rot=(pi / 2, 0, a)))
    for o in dk: xform(o, (0, -.35, 0)); xform(o, rot=(-1.05, 0, 0)); xform(o, (0, .36, 1.03)); add(p, o, 'deckel')
    for i, (x, y) in enumerate([(-.16, -.1), (.12, .05), (.02, -.2), (-.05, .14), (.2, -.16), (-.2, .1), (.05, -.04)]): add(p, blob('bo%d' % i, (.085, .06, .05), (x, y, .96), (.3 * i, 0, i), Bo, 10, 7), 'body')
    for i, (a, z) in enumerate([(1.9, .66), (2.6, .35), (-2.2, .78)]): add(p, blob('ro%d' % i, (.09, .03, .07), (S_(a) * .37, -C_(a) * .37, z), (0, 0, a), Ro, 10, 7, lumpy(.4, 3, i)), 'body')
    B = walker(.24, .19, .62, .40, .46, foot=.07, spread=.75); B['deckel'] = ((0, .36, 1.03), 'body'); P = {k: v[0] for k, v in B.items()}; limb2(p, P, .05, .07, St, St)
    for s, sx in (('.L', 1), ('.R', -1)):
        h = Vector(P['hand' + s]); add(p, blob('hd' + s, (.095, .095, .095), h, mat=St, seg=12, rings=8), 'hand' + s); add(p, lathe('sf' + s, [(0, .17), (.10, .17), (.125, .10), (.13, .0), (0, 0)], St, 16, loc=(P['foot' + s][0], -.03, 0)), 'foot' + s); add(p, blob('sk' + s, (.12, .14, .08), (P['foot' + s][0], -.13, .06), mat=St, seg=12, rings=7), 'foot' + s)
        add(p, blob('sp' + s, (.12, .11, .10), Vector(P['arm' + s]) + Vector((sx * .03, 0, .03)), mat=M, seg=14, rings=8), 'arm' + s)
    h = Vector(P['hand.R']); g = [tube('gst', [h + Vector((0, .02, -.28)), h + Vector((0, -.02, .42))], [.03, .026], M, seg=9, n=5), blob('gb', (.09, .025, .05), h + Vector((0, -.02, .46)), mat=M, seg=12, rings=7)]
    for i in range(4): x = (i - 1.5) * .05; g.append(tube('gz%d' % i, [h + Vector((x, -.02, .47)), h + Vector((x, -.02, .70))], [.018, .008], M, seg=6, n=4))
    for o in g: add(p, o, 'hand.R')
    h = Vector(P['hand.L']) + Vector((.05, -.09, 0)); sc = [lathe('schild', [(0, .06), (.16, .055), (.22, .03), (.24, -.01), (.225, -.03), (0, .02)], Et, 28)]
    for i in range(18): a = T_ * i / 18; sc.append(blob('kz%d' % i, .026, (S_(a) * .238, -C_(a) * .238, -.012), mat=M, seg=7, rings=5))
    for o in sc: xform(o, rot=(pi / 2, 0, .35)); xform(o, loc=h); add(p, o, 'hand.L')
    def clips(arm):
        def run(t): a = T_ * t / .84; d = walk(a, {}, 26, .035, 9, 2, 14, .015, -26); d['waffe'] = 12; d['deckel'] = {'r': (-6 + 9 * abs(S_(a)), 0, 0)}; return d
        clip(arm, 'laufen', .84, run, True)
        def att(t): w = K(t, (0, 0), (.14, -1), (.24, 1), (.5, 0)); return {'body': {'r': (8 * w, 0, 26 * w)}, 'arm.R': {'r': (-70 * abs(w) + 30 * max(0, -w), 0, 0)}, 'fore.R': {'r': (-28 + 26 * max(0, w), 0, 0)}, 'waffe': K(t, (0, 12), (.14, 60), (.24, 92), (.5, 12)), 'arm.L': {'r': (-30 * abs(w), 0, 0)}, 'deckel': {'r': (-20 * w, 0, 0)}}
        clip(arm, 'angriff', .5, att)
    return p, B, clips, (.62, 3.4)


def magier():
    K1 = paint('kohl', '#a85ad0', '#7a3aac', shade='#240c44', rough=.5, n_scale=4, n_amt=.6, edge=.5, edge_col='#f0b8ff', bump=[('noise', 12, .3)]); K2 = paint('kohl_h', '#c88ae8', '#9a58c8', shade='#34145c', rough=.5, edge=.4, edge_col='#ffe0ff'); F = paint('gesicht', '#e8f0b0', '#c0d880', shade='#3c4a34', rough=.55, n_amt=.4); L = paint('kohl_l', '#d0e094', '#b0c870', rough=.55, ao=.4)
    H = paint('hut', '#4a3aa8', '#33267e', shade='#0c0834', rough=.8, bump=[('weave', 60, .3), ('noise', 8, .4)], spots=(5, .11, '#ffe07a', 1, .1)); B_ = paint('hutband', '#ffb43a', '#e08a20', rough=.4, edge=.5); W = paint('stab', '#8a5a3a', '#5c3824', shade='#1c0c10', rough=.65, bump=[('grain', 40, .6)]); X = paint('kristall', '#ff8af0', '#d040ff', rough=.12, ao=0, glow=1.0, edge=0); Ba = paint('bart', '#fff4dc', '#dcc8a0', shade='#6a4a4a', rough=.8, bump=[('grain', 40, .6)])
    p = []
    add(p, lathe('robe', [(0, .06), (.33, .05), (.35, .09), (.30, .25), (.24, .45), (.17, .58), (0, .60)], K1, 26, wob=.10, sharp=80), 'robe')
    for i in range(9): a = T_ * i / 9; o = leaf('rb%d' % i, .50, .30, K1 if i % 2 else K2, bend=.25, fold=.12, n=6, thick=.014, wave=.12); xform(o, rot=(pi - .40, 0, 0)); xform(o, loc=(0, -.10, .62)); xform(o, rot=(0, 0, a)) ; add(p, o, 'robe')
    b = blob('kopf', (.27, .26, .25), (0, 0, .76), mat=F, seg=24, rings=16, fn=lumpy(.05, 2)); S = Surf(b); add(p, b, 'top')
    for i in range(7): a = T_ * i / 7 + .45; o = leaf('kk%d' % i, .40, .34, K2 if i % 2 else K1, bend=-.75, fold=.08, n=7, thick=.014, wave=.10); xform(o, rot=(.55, 0, 0)); xform(o, loc=(0, -.17, .56)); xform(o, rot=(0, 0, a if abs(a - pi) > 0 else a)); 
    # Blätter nur seitlich und hinten, das Gesicht (−Y) bleibt frei
    for o in [x for x in bpy.data.objects if x.name.startswith('kk')]:
        c = sum((v.co for v in o.data.vertices), Vector()) / len(o.data.vertices)
        if c.y < -.13 and abs(c.x) < .16: bpy.data.objects.remove(o)
        else: add(p, o, 'top')
    for s, sx in (('.L', 1), ('.R', -1)): c, n = S.front(sx * .10, .79, -.015); angry(p, c, .082, s, '#d040ff', L, 'top', lid=-22, tilt=22, gaze=(-.1 * sx, 0), pupil=.4)
    c, n = S.front(0, .72, .02); add(p, blob('nase', (.045, .06, .045), c, mat=paint('nase_m', '#f0a0a8', '#d87a8a', rough=.45), seg=10, rings=7), 'top')
    for i, (x, l) in enumerate([(-.10, .20), (-.05, .28), (0, .34), (.05, .28), (.10, .20)]): c, n = S.front(x, .665, .0); add(p, tube('bt%d' % i, [c, c + Vector((x * .2, -.06, -l * .5)), c + Vector((x * -.3, -.02, -l))], [.045, .038, .008], Ba, seg=8, n=7), 'bart')
    h = [lathe('krempe', [(0, .03), (.20, .03), (.40, -.01), (.415, -.025), (.39, -.03), (.2, .0), (0, .0)], H, 30, wob=.05, sharp=60), lathe('band', [(.205, .015), (.222, .02), (.212, .085), (.195, .09)], B_, 26)]
    q = [(0, 0, .0), (0, .01, .18), (.02, .07, .36), (.05, .20, .47), (.06, .33, .44)]; h.append(tube('kegel', q, [.205, .15, .10, .06, .02], H, seg=18, n=16)); h.append(blob('bommel', .05, (.06, .37, .42), mat=B_, seg=10, rings=8))
    for o in h: xform(o, (0, .03, .93), (-.14, .06, 0))
    for o in h[:2]: add(p, o, 'hut')
    bind_fn(h[2], lambda c: {'hut': 1 - smooth((c.z - 1.12) / .2), 'zipfel': smooth((c.z - 1.12) / .2)}); p.append(h[2]); add(p, h[3], 'zipfel')
    B = walker(.30, .1, .52, .20, .42, spread=.45); [B.pop(k) for k in ('leg.L', 'leg.R', 'foot.L', 'foot.R')]; B.update({'robe': ((0, 0, .55), 'body'), 'bart': ((0, -.24, .66), 'top'), 'hut': ((0, .03, .93), 'top'), 'zipfel': ((.02, .1, 1.26), 'hut')}); P = {k: v[0] for k, v in B.items()}
    for s, sx in (('.L', 1), ('.R', -1)):
        a, f, hh = P['arm' + s], P['fore' + s], P['hand' + s]; t = tube('aermel' + s, [a, f, hh], [.07, .08, .115], K1, seg=12, n=8); bind_chain(t, [('arm' + s, a), ('fore' + s, f), ('hand' + s, hh)], .4); p.append(t); add(p, blob('hd' + s, .07, Vector(hh) + Vector((sx * .03, -.06, -.02)), mat=F, seg=10, rings=8), 'hand' + s)
    g = Vector(P['hand.R']) + Vector((-.03, -.08, -.02)); st = [tube('stab', [g + Vector((0, 0, -.38)), g + Vector((.01, 0, .1)), g + Vector((-.02, 0, .46))], [.026, .03, .034], W, seg=8, n=8)]
    for i in range(3): a = T_ * i / 3; st.append(tube('kl%d' % i, [g + Vector((-.02, 0, .44)), g + Vector((-.02 + S_(a) * .10, C_(a) * .10, .56)), g + Vector((-.02 + S_(a) * .05, C_(a) * .05, .68))], [.026, .022, .008], W, seg=7, n=6))
    st.append(sharpen(lathe('kristall', [(0, .13), (.055, .03), (.055, -.03), (0, -.10)], X, 6, loc=g + Vector((-.02, 0, .60))), 10))
    for o in st: add(p, o, 'hand.R')
    def clips(arm):
        def run(t): a = T_ * t / .9; return {'body': {'p': (0, 0, .03 + .03 * S_(2 * a)), 'r': (4, 5 * S_(a), 0)}, 'robe': {'r': (7 * S_(2 * a - 1), 4 * C_(a), 8 * S_(a)), 's': (1 + .03 * S_(2 * a), 1 + .03 * S_(2 * a), 1)}, 'top': {'r': (0, -4 * S_(a), 6 * S_(a))}, 'bart': {'r': (8 * S_(2 * a - 1), 0, 0)}, 'zipfel': {'r': (14 * S_(2 * a - 1.2), 10 * C_(a), 0)}, 'arm.L': {'r': (12 * S_(a), 0, 0)}, 'arm.R': {'r': (-8 - 8 * S_(a), 0, 0)}, 'hut': {'r': (2 * S_(2 * a), 0, 0)}}
        clip(arm, 'laufen', .9, run, True)
        def att(t): u = K(t, (0, 0), (.22, 1), (.42, 1), (.6, 0)); w = S_(t * 30) * u; return {'body': {'p': (0, 0, .03 + .12 * u), 's': (1 - .03 * u, 1 - .03 * u, 1 + .06 * u)}, 'top': {'r': (-14 * u, 0, 0)}, 'waffe': 6 * u + 8 * w, 'arm.R': {'r': (-120 * u, -10 * u, 0)}, 'arm.L': {'r': (-104 * u, 24 * u, 0)}, 'zipfel': {'r': (-30 * u + 5 * w, 0, 0)}, 'robe': {'r': (0, 0, 6 * w), 's': (1 + .1 * u, 1 + .1 * u, 1)}, 'bart': {'r': (-22 * u, 0, 0)}}
        clip(arm, 'angriff', .6, att); clip(arm, 'spezial', .6, att)
    return p, B, clips, (.68, 3.5)


ENEMIES = dict(kaefer=kaefer, floh=floh, schimmel=schimmel, schuetze=schuetze, stachel=stachel, faul=faul, maulwurf=maulwurf, ranke=ranke, geist=geist, blech=blech, magier=magier)

if __name__ == '__main__':
    a = args(); names = list(ENEMIES) if a[0] == 'alle' else a[0].split(','); mode = a[1] if len(a) > 1 else 'vorschau'
    for name in names:
        reset(); lib.DET = .62; p, B, clips, (cz, dist) = ENEMIES[name]()
        o = join(p, name); limit_weights(o); arm = armature(name + '_rig', B); print('DREIECKE', name, tris(o), 'Knochen', len(B), flush=True)
        if mode == 'backen': unwrap(o, .006); studio(300); bake(o, name, 512, 12)
        attach(o, arm); clips(arm)
        def shot(c, t, az, el, d=dist): return lambda: (show(arm, c, t), cam((0, 0, cz), d, az, el))
        if mode == 'vorschau': sheet('g_' + name, [shot('laufen', 0, 28, 14), shot('laufen', .1, 20, 48), shot('angriff', .2, 60, 20)], 320, 3, 10)
        else:
            arm.animation_data.action = None; clear_pose(arm); l = lod(o, .36, name + '_L1'); export(name, [arm, o, l]); l.hide_render = True; bpy.data.objects['Boden'].hide_render = False
            sheet('g_' + name + '_fertig', [shot('laufen', 0, 28, 14), shot('laufen', .1, 20, 48)], 320, 2, 10)
