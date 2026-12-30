# Die drei Kartoffel-Helden: Knolle, Pommes, Süßkartoffel.
#   blender -b -P blender/helden.py -- knolle [vorschau|backen]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *


def eye(parts, c, r, side, iris, lidmat, lid=-32, white=None, tilt=0, squash=(1, .9, 1.12), pupil=.5, gaze=(0, 0)):
    """Auge aus Augapfel, Iris, Pupille, Glanzlicht und Oberlid. c = Mittelpunkt."""
    s = side; W = white or paint('augweiss', '#fffaf0', '#f2e6d8', shade='#8a6a78', rough=.18, n_amt=.1, ao=.55, ao_dist=.12)
    e = blob('eye' + s, (r * squash[0], r * squash[1], r * squash[2]), c, mat=W, seg=20, rings=12); bind(e, 'head_' if False else 'top'); parts.append(e)
    # Iris als aufliegende Kugelkappe, gehört zum Knochen eye.X (dreht um die Augenmitte)
    I = paint('iris_' + iris, iris, mulc_hex(iris, .45), shade='#1a0c08', rough=.12, n_scale=14, n_amt=.5, ao=0)
    P = paint('pupille', '#120a10', rough=.08, n_amt=0, ao=0); G = paint('glanz', '#ffffff', rough=.1, n_amt=0, ao=0, glow=.45)
    def cap(name, ang, k, mat, seg=18, rings=4, cx=0, cz=0):
        vs = [Vector((0, -k, 0))]; f = []
        for i in range(1, rings + 1):
            a = ang * i / rings
            for j in range(seg): p = 2 * pi * j / seg; vs.append(Vector((math.sin(a) * math.cos(p), -math.cos(a) * k, math.sin(a) * math.sin(p))))
        for j in range(seg): f.append((0, 1 + (j + 1) % seg, 1 + j))
        for i in range(rings - 1):
            for j in range(seg):
                a = 1 + i * seg + j; b = 1 + i * seg + (j + 1) % seg; f.append((a, b, b + seg, a + seg))
        o = fix_normals(obj(name, vs, f, mat))
        xform(o, rot=(cz, 0, cx)); xform(o, scale=(r * squash[0], r * squash[1], r * squash[2])); xform(o, loc=c); return o
    gx, gz = gaze
    ia = .62
    ir = cap('iris' + s, ia, 1.035, I, cx=gx, cz=gz); pu = cap('pup' + s, ia * pupil * 1.15, 1.065, P, cx=gx, cz=gz)
    g1 = cap('gl' + s, .15, 1.09, G, seg=10, rings=2, cx=gx - .26, cz=gz - .3); g2 = cap('gm' + s, .07, 1.09, G, seg=8, rings=2, cx=gx + .24, cz=gz + .24)
    for o in (ir, pu, g1, g2): bind(o, 'eye' + s); parts.append(o)
    # Oberlid: Halbkugelschale
    k = 1.14; vs, f = [], []; seg = 20; rg = 6
    for i in range(rg + 1):
        a = (pi / 2 + .10) * i / rg
        for j in range(seg): p = 2 * pi * j / seg; vs.append(Vector((math.sin(a) * math.cos(p), math.sin(a) * math.sin(p), math.cos(a))) * k)
    for i in range(rg):
        for j in range(seg):
            a = i * seg + j; b = i * seg + (j + 1) % seg; f.append((a, a + seg, b + seg, b))
    L = obj('lid' + s, vs, f, lidmat); m = L.modifiers.new('d', 'SOLIDIFY'); m.thickness = .11; m.offset = -.2; apply(L)
    xform(L, rot=(math.radians(lid), math.radians(tilt), 0)); xform(L, scale=(r * squash[0], r * squash[1], r * squash[2])); xform(L, loc=c)
    bind(L, 'lid' + s); parts.append(L)


def obj(name, vs, f, mat):
    from lib import _obj
    return _obj(name, vs, f, mat)


def mulc_hex(h, k):
    h = h.lstrip('#'); return '#' + ''.join('%02x' % int(min(255, int(h[i:i + 2], 16) * k)) for i in (0, 2, 4))


def hand(parts, c, r, side, mat, cuff=None, elbow=None):
    """Handschuh-Faust, die einen senkrechten Griff umschließt (Griffachse durch c + (0,-r*.55,0))."""
    s = -1 if side == '.R' else 1; H = 'hand' + side; c = Vector(c)
    out = [blob('palm' + side, (r * .92, r * .98, r * 1.05), c, mat=mat, seg=16, rings=10, fn=lumpy(.05, 2))]
    for i, dz in enumerate((.52, 0, -.5)):
        k = [1, 1.04, .94][i]; z = c.z + dz * r * .95
        pts = [(c.x + s * r * .55, c.y - r * .45, z), (c.x + s * r * .5, c.y - r * 1.15, z), (c.x - s * r * .1, c.y - r * 1.4 * k, z), (c.x - s * r * .6, c.y - r * 1.05, z)]
        out.append(tube('fi%d%s' % (i, side), pts, [r * .31, r * .33, r * .29], mat, seg=9, n=8))
    out.append(tube('th' + side, [(c.x - s * r * .5, c.y - r * .2, c.z + r * .5), (c.x - s * r * .75, c.y - r * .75, c.z + r * .85), (c.x - s * r * .35, c.y - r * 1.25, c.z + r * .95)], [r * .33, r * .34, r * .27], mat, seg=9, n=7))
    if cuff:
        d = (Vector(elbow) - c).normalized(); q = up_rot(d)
        out.append(lathe('cuff' + side, [(r * .45, r * .1), (r * .80, r * .1), (r * .98, r * .35), (r * 1.0, r * .75), (r * .86, r * .98), (r * .5, r * .9)], cuff, 16, loc=c + d * r * .45, rot=q))
    for o in out: bind(o, H)
    parts += out


def shoe(parts, c, L, side, mat, sole, lace=None):
    F = 'foot' + side; x, y, z = c
    def f(v):
        k = 1.0 + .22 * max(0, -v.y); zz = v.z * (1.0 if v.y > -.1 else 1 - .28 * smooth(-v.y)); return Vector((v.x * k, v.y, max(zz, -.62)))
    a = blob('shoe' + side, (L * .46, L * .78, L * .62), (x, y - L * .28, z + L * .44), mat=mat, seg=18, rings=12, fn=f)
    def f2(v): k = 1.0 + .22 * max(0, -v.y); return Vector((v.x * k, v.y, clamp(v.z * 2, -1, 1)))
    b = blob('sole' + side, (L * .51, L * .85, L * .1), (x, y - L * .28, z + L * .1), mat=sole, seg=18, rings=8, fn=f2)
    e = tube('rim' + side, [(x + L * .3 * math.cos(q), y + L * .06 + L * .3 * math.sin(q), z + L * .95) for q in [i * pi / 4 for i in range(8)]] + [(x + L * .3, y + L * .06, z + L * .95)], L * .1, mat, seg=8, n=16, cap=False)
    out = [a, b, e]
    if lace:
        for i in range(2): out.append(tube('lace%d%s' % (i, side), [(x - L * .26, y - L * (.42 + .2 * i), z + L * (.86 - .1 * i)), (x, y - L * (.46 + .2 * i), z + L * (1.0 - .1 * i)), (x + L * .26, y - L * (.42 + .2 * i), z + L * (.86 - .1 * i))], L * .055, lace, seg=6, n=6))
    for o in out: bind(o, F)
    parts += out


def limbs(parts, P, skin, armr=.062, legr=.07, legmat=None):
    for s, sx in (('.L', 1), ('.R', -1)):
        sh, el, ha = P['arm' + s], P['fore' + s], P['hand' + s]
        t = tube('armm' + s, [sh, el, ha], [armr * 1.12, armr, armr * .92], skin, seg=12, n=12); bind_chain(t, [('arm' + s, sh), ('fore' + s, el), ('hand' + s, ha)], .4); parts.append(t)
        h, k, f = P['leg' + s], P['shin' + s], P['foot' + s]
        t = tube('legm' + s, [h, k, f], [legr * 1.1, legr, legr * .92], legmat or skin, seg=12, n=10); bind_chain(t, [('leg' + s, h), ('shin' + s, k), ('foot' + s, f)], .4); parts.append(t)


def skeleton(z0, zc, ztop, w, armz, eyes, mouth, brow, arm_len=.34, hipx=.15, tails=(), hat=None, armspread=.62):
    """Gemeinsames Skelett. z0 Hüfthöhe, zc Körpermitte, ztop Oberkörper-Gelenk, w halbe Breite an der Schulter."""
    B = {'root': ((0, 0, 0), None), 'spin': ((0, 0, zc), 'root'), 'hip': ((0, 0, z0), 'spin'), 'body': ((0, 0, z0), 'hip'), 'top': ((0, 0, ztop), 'body')}
    for s, sx in (('.L', 1), ('.R', -1)):
        e = eyes; B['eye' + s] = ((e[0] * sx, e[1], e[2]), 'top'); B['lid' + s] = ((e[0] * sx, e[1], e[2]), 'top'); B['brow' + s] = ((brow[0] * sx, brow[1], brow[2]), 'top')
        sh = Vector((w * sx, 0, armz)); a = armspread
        d = Vector((math.cos(a) * sx, -.08, -math.sin(a))); el = sh + d * arm_len * .5; ha = el + Vector((d.x * .8, -.35, d.z * .9)).normalized() * arm_len * .5
        B['arm' + s] = (tuple(sh), 'top'); B['fore' + s] = (tuple(el), 'arm' + s); B['hand' + s] = (tuple(ha), 'fore' + s)
        B['leg' + s] = ((hipx * sx, 0, z0 + .04), 'hip'); B['shin' + s] = ((hipx * sx * 1.05, -.015, z0 * .58), 'leg' + s); B['foot' + s] = ((hipx * sx * 1.08, .01, .1), 'shin' + s)
    B['mouth'] = (tuple(mouth), 'top')
    if hat: B['hat'] = (tuple(hat), 'top')
    par = 'top'
    for i, t in enumerate(tails): B['tail%d' % (i + 1)] = (tuple(t), par); par = 'tail%d' % (i + 1)
    return B


def grip_bones(B, r):
    for s in ('.L', '.R'):
        h = Vector(B['hand' + s][0]); B['grip' + s] = ((h.x, h.y - r * .62, h.z), 'hand' + s)


def body_bind(o, z0, z1):
    return bind_fn(o, lambda co: {'body': 1 - smooth((co.z - z0) / (z1 - z0)), 'top': smooth((co.z - z0) / (z1 - z0))})


# ------------------------------------------------------------------ Clips (für alle Helden gleich, Skalierung über st)
def hero_clips(arm, st):
    """st: Stil je Figur. bounce, sway, lean, armswing, speed"""
    S = math.sin; C = math.cos; T = 2 * pi; has = set(b.name for b in arm.data.bones)
    bo, sw, le, asw = st['bounce'], st['sway'], st['lean'], st['arms']
    def tails(d, a, b=0):
        for i in (1, 2, 3):
            if 'tail%d' % i in has: d['tail%d' % i] = {'r': (a * (1 + .35 * i), b * (1 + .3 * i), 0)}
        return d
    A0 = {'arm.L': (8, 28, 0), 'arm.R': (-14, -22, 0), 'fore.L': (-38, 0, -12), 'fore.R': (-52, 0, 14)}
    def base(**kw):
        d = {k: {'r': v} for k, v in A0.items()}; d['waffe'] = 14; d['hand.L'] = {'r': (18, 0, 0)}; d.update(kw); return d
    def blink(t, at, d):
        k = K(t, (at, 0), (at + .06, 1), (at + .1, 1), (at + .2, 0)); 
        for s in ('.L', '.R'): d['lid' + s] = {'r': (78 * k, 0, 0)}
        return d
    def idle(t):
        p = t / 2.4; b = S(T * p * 2); d = base(); br = S(T * p * 2 - .6)
        d['body'] = {'s': (1 - .012 * b, 1 - .012 * b, 1 + .022 * b), 'r': (0, 1.8 * S(T * p) * sw, 0)}
        d['hip'] = {'p': (.012 * S(T * p), 0, -.006 + .006 * b)}
        d['top'] = {'r': (1.5 * br, 0, 5 * S(T * p + .5) * sw)}
        d['arm.L'] = {'r': (8 + 3 * br, 28 - 3 * b, 0)}; d['arm.R'] = {'r': (-14 + 3 * br, -22 + 3 * b, 0)}
        for s, sx in (('.L', 1), ('.R', -1)): d['leg' + s] = {'r': (0, -1.6 * S(T * p) * sw, 0)}; d['eye' + s] = {'r': (0, 0, K(t, (0, 0), (.5, 0), (.6, 16), (1.25, 16), (1.35, -12), (2.0, -12), (2.1, 0)))}
        d['brow.L'] = {'p': (0, 0, .008 * br)}; d['brow.R'] = {'p': (0, 0, K(t, (.55, 0), (.7, .022), (1.2, .022), (1.35, 0)))}
        if 'hat' in has: d['hat'] = {'r': (1.2 * br, 1.5 * S(T * p + .3), 0)}
        return blink(t, 1.28, tails(d, 5 * S(T * p * 2 - .9), 4 * S(T * p)))
    clip(arm, 'stehen', 2.4, idle, True)
    dur = .46
    def run(t):
        p = t / dur; a = T * p; d = {}
        up = abs(S(a)); land = abs(C(a)) ** 3
        d['hip'] = {'p': (.03 * S(a) * sw, 0, .075 * up * bo - .02), 'r': (0, 0, 9 * S(a))}
        d['body'] = {'r': (9 * le, 5 * C(a) * sw, -8 * S(a)), 's': (1 + .05 * land * bo, 1 + .05 * land * bo, 1 - .07 * land * bo + .04 * up * bo)}
        d['top'] = {'r': (5 * le + 3 * S(2 * a - .6), 3.5 * S(a - .5) * sw, 6 * S(a - .4))}
        for s, q in (('.L', 0), ('.R', pi)):
            f = S(a + q); kn = max(0, S(a + q + 1.15)); d['leg' + s] = {'r': (-46 * f + 6, 0, 0)}; d['shin' + s] = {'r': (64 * kn ** 1.3 + 4, 0, 0)}; d['foot' + s] = {'r': (-14 * f + 12 * kn, 0, 0)}
            sx = 1 if s == '.L' else -1
            d['arm' + s] = {'r': (44 * f * asw - 6, 22 * sx, 0)}; d['fore' + s] = {'r': (-62 - 16 * f, 0, -12 * sx)}; d['waffe'] = 26 + 10 * S(a)
            d['brow' + s] = {'p': (0, 0, -.006)}
        if 'hat' in has: d['hat'] = {'r': (-3 + 4 * S(2 * a - 1), 3 * S(a - .8), 0), 'p': (0, 0, .02 * max(0, S(2 * a - 1.4)) * bo)}
        return tails(d, -34 + 12 * S(2 * a - 1.2), 14 * S(a - 1))
    clip(arm, 'laufen', dur, run, True)
    # Schwung: weiter Hieb von rechts oben nach links unten
    def swing(t):
        d = base(); w = K(t, (0, 0), (.09, -1), (.2, 1), (.3, 1.12), (.46, 0)); 
        d['top'] = {'r': (7 * abs(w), 0, 30 * w)}; d['body'] = {'r': (4 * abs(w), 0, 16 * w), 's': (1, 1, 1 + K(t, (0, 0), (.09, .05), (.2, -.07), (.32, .02), (.46, 0)))}
        d['arm.R'] = {'r': K(t, (0, A0['arm.R']), (.09, (-120, -58, 24)), (.2, (-62, 34, 96)), (.3, (-44, 38, 112)), (.46, A0['arm.R']))}
        d['fore.R'] = {'r': K(t, (0, A0['fore.R']), (.09, (-70, 0, 0)), (.2, (-14, 0, 0)), (.3, (-24, 0, 0)), (.46, A0['fore.R']))}
        d['waffe'] = K(t, (0, 14), (.09, -58), (.2, 96), (.3, 118), (.46, 14))
        d['arm.L'] = {'r': K(t, (0, A0['arm.L']), (.12, (-30, 40, 0)), (.24, (40, 46, 0)), (.46, A0['arm.L']))}
        for s in ('.L', '.R'): d['brow' + s] = {'p': (0, 0, -.018 * min(1, abs(w)))}
        d['mouth'] = {'s': (1 + .1 * abs(w), 1, 1 + .6 * max(0, w))}
        return tails(d, -16 * w, 22 * w)
    clip(arm, 'angriff', .46, swing)
    def thrust(t):
        d = base(); w = K(t, (0, 0), (.08, -1), (.16, 1), (.24, .9), (.4, 0))
        d['top'] = {'r': (10 * max(0, w), 0, 24 * w)}; d['body'] = {'r': (6 * w, 0, 12 * w)}; d['hip'] = {'p': (0, -.05 * w, 0)}
        d['arm.R'] = {'r': K(t, (0, A0['arm.R']), (.08, (30, -30, 0)), (.16, (-88, 4, 10)), (.24, (-86, 4, 10)), (.4, A0['arm.R']))}
        d['fore.R'] = {'r': K(t, (0, A0['fore.R']), (.08, (-112, 0, 0)), (.16, (-4, 0, 0)), (.24, (-10, 0, 0)), (.4, A0['fore.R']))}
        d['waffe'] = K(t, (0, 14), (.08, 78), (.16, 90), (.24, 90), (.4, 14))
        return tails(d, -20 * w)
    clip(arm, 'stoss', .4, thrust)
    def shoot(t):
        d = base(); k = K(t, (0, 0), (.05, 1), (.13, .5), (.3, 0)); q = K(t, (0, .8), (.03, 1), (.22, 1), (.34, 0))
        d['arm.R'] = {'r': tuple(lerp(a, b, q) for a, b in zip(A0['arm.R'], (-84 - 16 * k, 0, 8)))}; d['fore.R'] = {'r': tuple(lerp(a, b, q) for a, b in zip(A0['fore.R'], (-10 - 22 * k, 0, 0)))}; d['waffe'] = lerp(14, 88 - 26 * k, q)
        d['arm.L'] = {'r': tuple(lerp(a, b, q) for a, b in zip(A0['arm.L'], (-66, -8, 0)))}; d['fore.L'] = {'r': tuple(lerp(a, b, q) for a, b in zip(A0['fore.L'], (-34, 0, 30)))}
        d['top'] = {'r': (-8 * k, 0, 6 * q)}; d['hip'] = {'p': (0, .035 * k, 0)}; return tails(d, 14 * k)
    clip(arm, 'schuss', .34, shoot)
    def cast(t):
        d = base(); w = K(t, (0, 0), (.16, -1), (.28, 1), (.42, .8), (.62, 0)); u = max(0, -w); v = max(0, w)
        d['arm.R'] = {'r': K(t, (0, A0['arm.R']), (.16, (-168, -16, 0)), (.28, (-70, -10, 0)), (.42, (-66, -10, 0)), (.62, A0['arm.R']))}; d['fore.R'] = {'r': K(t, (0, A0['fore.R']), (.16, (-30, 0, 0)), (.28, (-8, 0, 0)), (.62, A0['fore.R']))}
        d['arm.L'] = {'r': K(t, (0, A0['arm.L']), (.16, (-150, 20, 0)), (.28, (-60, 30, 0)), (.62, A0['arm.L']))}
        d['waffe'] = K(t, (0, 14), (.16, -14), (.28, 62), (.42, 56), (.62, 14)); d['body'] = {'r': (-7 * u + 12 * v, 0, 0), 's': (1 - .05 * u + .05 * v, 1 - .05 * u + .05 * v, 1 + .09 * u - .09 * v)}; d['hip'] = {'p': (0, 0, .05 * u - .02 * v)}
        d['mouth'] = {'s': (1, 1, 1 + 1.2 * max(u, v))}; 
        for s in ('.L', '.R'): d['brow' + s] = {'p': (0, 0, .02 * u - .015 * v)}
        return tails(d, -24 * v + 14 * u)
    clip(arm, 'zauber', .62, cast)
    def roll(t):
        p = clamp(t / .36); d = {}; q = smooth(p); c = K(t, (0, 0), (.07, 1), (.27, 1), (.36, 0))
        d['waffe'] = 40; d['spin'] = {'r': (360 * q, 0, 0), 'p': (0, 0, -.14 * c)}; d['body'] = {'s': (1 + .06 * c, 1 + .06 * c, 1 - .16 * c), 'r': (14 * c, 0, 0)}; d['top'] = {'r': (18 * c, 0, 0)}
        for s, sx in (('.L', 1), ('.R', -1)):
            d['leg' + s] = {'r': (-96 * c, 0, 0)}; d['shin' + s] = {'r': (104 * c, 0, 0)}; d['arm' + s] = {'r': (-74 * c, 18 * sx, 0)}; d['fore' + s] = {'r': (-86 * c - 20, 0, 0)}; d['lid' + s] = {'r': (62 * c, 0, 0)}
        return tails(d, -50 * c)
    clip(arm, 'rollen', .36, roll)
    def hit(t):
        k = K(t, (0, 0), (.05, 1), (.14, .6), (.32, 0)); d = base(); d['body'] = {'r': (-17 * k, 6 * k, 0), 's': (1 + .1 * k, 1 + .1 * k, 1 - .13 * k)}; d['top'] = {'r': (-13 * k, 0, 9 * k)}; d['hip'] = {'p': (0, .06 * k, 0)}
        for s, sx in (('.L', 1), ('.R', -1)): d['arm' + s] = {'r': tuple(lerp(a, b, k) for a, b in zip(A0['arm' + s], (-50, 62 * sx, 0)))}; d['lid' + s] = {'r': (70 * k, 0, 0)}; d['brow' + s] = {'p': (0, 0, .03 * k), 'r': (0, 16 * sx * k, 0)}
        d['mouth'] = {'s': (.8, 1, 1 + 1.4 * k)}
        if 'hat' in has: d['hat'] = {'p': (0, 0, .06 * k), 'r': (-10 * k, 0, 0)}
        return tails(d, 26 * k)
    clip(arm, 'treffer', .32, hit)
    def fall(t):
        # taumeln, nach hinten kippen, einmal nachfedern, Augen zu
        d = {}; w = K(t, (0, 0), (.18, 1), (.34, -.4), (.4, 0)); f = K(t, (.3, 0), (.62, 1), (.72, .93), (.84, 1), ease='smooth'); b = K(t, (.58, 0), (.64, 1), (.78, -.3), (.95, 0))
        d['waffe'] = lerp(10, 40, f); d['root'] = {'r': (-80 * f, 0, 14 * f), 'p': (0, .12 * f, st['lie'] * f)}
        d['body'] = {'r': (-9 * w, 12 * w, 0), 's': (1 + .1 * b, 1 - .12 * b, 1 + .04 * b)}; d['top'] = {'r': (6 * f, 0, 16 * w)}
        for s, sx in (('.L', 1), ('.R', -1)):
            d['arm' + s] = {'r': (lerp(-20, -10, f), lerp(20, 34, f) * sx - 40 * w * sx, 0)}; d['fore' + s] = {'r': (-30 * (1 - f) - 8, 0, 0)}; d['leg' + s] = {'r': (lerp(8 * w * sx, -26 - 12 * sx, f), 0, 0)}; d['shin' + s] = {'r': (30 * f, 0, 0)}
            d['lid' + s] = {'r': (86 * K(t, (.1, 0), (.3, .5), (.6, 1)), 0, 0)}; d['brow' + s] = {'p': (0, 0, .02), 'r': (0, 14 * sx, 0)}
        d['mouth'] = {'s': (1, 1, 1 + 1.3 * K(t, (0, 0), (.2, 1), (.9, .5)))}
        if 'hat' in has: d['hat'] = {'p': (0, 0, .07 * f), 'r': (-20 * f, 8 * f, 0)}
        return tails(d, 30 * w + 20 * f)
    clip(arm, 'umfallen', 1.0, fall)
    def cheer(t):
        p = t / .9; a = T * p; j = max(0, S(a)) ; q = max(0, -S(a)); d = {}
        d['waffe'] = 4 - 14 * j; d['hip'] = {'p': (0, 0, .2 * j - .035 * q)}; d['body'] = {'s': (1 - .05 * j + .07 * q, 1 - .05 * j + .07 * q, 1 + .08 * j - .11 * q), 'r': (-5 * j, 0, 0)}; d['top'] = {'r': (-7 * j, 0, 9 * S(a * .5) if False else 6 * C(a))}
        for s, sx in (('.L', 1), ('.R', -1)):
            d['arm' + s] = {'r': (-152 - 16 * j, 26 * sx + 8 * C(a) * sx, 0)}; d['fore' + s] = {'r': (-24 - 26 * q, 0, 0)}; d['leg' + s] = {'r': (-30 * j - 16 * q, 0, 0)}; d['shin' + s] = {'r': (56 * j + 34 * q, 0, 0)}; d['foot' + s] = {'r': (-18 * q + 16 * j, 0, 0)}
            d['lid' + s] = {'r': (30, 0, 0)}; d['brow' + s] = {'p': (0, 0, .024)}
        d['mouth'] = {'s': (1.15, 1, 2.1)}
        if 'hat' in has: d['hat'] = {'p': (0, 0, .07 * max(0, S(a - .5)))}
        return tails(d, -20 * C(a))
    clip(arm, 'jubeln', .9, cheer, True)


# ------------------------------------------------------------------ Figuren
def mouth_grin(parts, S, x, z, w, h, teeth='gap', tongue=True):
    """Mund als dunkle Mulde mit Zähnen und Zunge; Knochen „mouth“ öffnet ihn über z-Skalierung."""
    D = paint('mund', '#6a1828', '#3a0a16', rough=.4, n_amt=.3, ao=.4); Z = paint('zahn', '#fff6df', '#efdcb8', rough=.25, n_amt=.15, ao=.5, ao_dist=.08); T = paint('zunge', '#f0707a', '#d0505f', rough=.35, ao=.4)
    p, n = S.front(x, z); r = look_rot(n); out = []
    def smile(v):
        q = Vector(v); q.z = v.z * (.55 if v.z > 0 else 1.25) * (1 - .35 * v.x * v.x) + 1.05 * v.x * v.x - .3; return q
    out.append(blob('mund', (w, .03, h), p + n * .002, r, D, 22, 10, smile))
    if tongue: out.append(blob('zunge', (w * .5, .026, h * .42), p + n * .012 + Vector((0, 0, -h * .55)), r, T, 14, 8))
    if teeth == 'gap':
        for sx in (-1, 1): out.append(box('zahn%d' % sx, (w * .4, .03, h * .62), p + n * .018 + Vector((sx * w * .25, 0, h * .14)), r, Z, .012, 2))
    elif teeth == 'row':
        for i in range(-2, 3): out.append(box('zahn%d' % i, (w * .27, .028, h * (.5 - .05 * abs(i))), p + n * (.014 - .004 * abs(i)) + Vector((i * w * .3, 0, h * (.16 + .1 * abs(i)))), (r.x, r.y, r.z + i * .12), Z, .009, 2))
    for o in out: bind(o, 'mouth')
    parts += out


def brow(parts, S, x, z, w, r, mat, ang, off=.03, side='.L'):
    s = 1 if side == '.L' else -1; pts = []
    for k in (-1, -.3, .4, 1): 
        q, n = S.front(s * (x + k * w), z + math.sin(ang) * k * w + .02 * (1 - k * k), off); pts.append(q)
    o = tube('brow' + side, pts, [r * .55, r, r * 1.05, r * .5], mat, seg=9, n=9, flat=.8); bind(o, 'brow' + side); parts.append(o)


def knolle():
    skin = paint('schale', '#eab868', '#d99a48', shade='#5a2a1c', rough=.55, n_scale=2.6, n_amt=.55, grad=(.28, .8, '#bd7436', .6), spots=(6.5, .19, '#a8662e', .75, .6), bump=[('noise', 30, .12), ('noise', 9, .2)], ao=.7)
    lid = paint('lid_k', '#e0a656', '#cc8c40', shade='#5a2a1c', rough=.55, n_amt=.3, ao=.5)
    boot = paint('stiefel', '#6a4030', '#4c2c22', shade='#1c0c10', rough=.5, n_scale=6, edge=.4, bump=[('noise', 24, .2)]); sole = paint('sohle', '#e8d2a4', '#c8ac7c', rough=.7)
    red = paint('schal', '#e23c3c', '#c02430', shade='#4a0c22', rough=.75, n_scale=5, stripes=(3, 26, '#f06a4a', .93), bump=[('weave', 70, .4), ('noise', 14, .25)])
    pot = paint('topf', '#8fa3b8', '#6d8299', shade='#1e2440', rough=.3, metal=.75, n_scale=5, n_amt=.5, edge=.7, edge_col='#e8f2ff', bump=[('cells', 13, .5), ('noise', 6, .3)]); hg = paint('griff', '#8a4a2c', '#6a3420', rough=.5, edge=.3, bump=[('grain', 40, .4)])
    brs = paint('messing', '#f2c14a', '#d09a30', shade='#5a3010', rough=.28, metal=.8, edge=.6)
    glove = paint('handschuh', '#f4e4c4', '#e0c89c', shade='#7a4a3a', rough=.7, bump=[('noise', 26, .25)]); dark = paint('braue', '#5c3018', '#40200f', rough=.7, bump=[('noise', 40, .5)])
    pants = paint('hose', '#3c6a9c', '#2c5080', shade='#101c3c', rough=.8, bump=[('weave', 80, .4)], n_scale=6)
    parts = []; zc = .80
    def f(v):
        k = 1 + .13 * max(0, -v.z) - .05 * max(0, v.z); w = Vector((v.x * k + .05 * v.z * v.z, v.y * k, v.z)); return lumpy(.10, 1.5, 3)(w)
    body = blob('body', (.44, .385, .50), (0, 0, zc), mat=skin, seg=40, rings=26, fn=f); S = Surf(body); body_bind(body, .45, 1.0); parts.append(body)
    e = (.158, -.305, .95)
    mouth_p = S.front(0.02, .735)[0]
    B = skeleton(.36, zc, .72, .43, .74, e, mouth_p, (.17, -.34, 1.09), arm_len=.46, tails=[(-.2, .30, .60), (-.24, .40, .56), (-.27, .52, .52)], hat=(0, .10, 1.18))
    grip_bones(B, .118); P = {k: v[0] for k, v in B.items()}
    # Hose mit Latz-Bund
    def fp(v): w = f(v); return w * 1.035
    hos = blob('hose', (.44, .385, .50), (0, 0, zc), mat=pants, seg=40, rings=26, fn=fp)
    bm = bmesh.new(); bm.from_mesh(hos.data)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, .585), plane_no=(.04, .06, 1), clear_outer=True); bm.to_mesh(hos.data); bm.free(); m = hos.modifiers.new('d', 'SOLIDIFY'); m.thickness = .03; m.offset = .2; apply(hos); body_bind(hos, .45, 1.0); parts.append(hos)
    SH = Surf(hos)
    ring = [SH.dir((0, 0, .575), (math.sin(a), -math.cos(a), 0), .008)[0] for a in [2 * pi * i / 14 for i in range(14)]]
    bund = tube('bund', ring, .032, hg, seg=8, n=36, closed=True, flat=.55); bind(bund, 'body'); parts.append(bund)
    p, n = SH.front(0, .575, .02); b = lathe('schnalle', [(0, .02), (.04, .02), (.055, .008), (.055, -.012), (0, -.012)], brs, 16, rot=(pi / 2, 0, 0)); xform(b, p + n * .01, look_rot(n)); bind(b, 'body'); parts.append(b)
    limbs(parts, P, skin, .066, .082, pants)
    for s in ('.L', '.R'): hand(parts, P['hand' + s], .12, s, glove, red, P['fore' + s]); shoe(parts, (P['foot' + s][0], P['foot' + s][1], 0), .235, s, boot, sole, sole)
    for s, sx in (('.L', 1), ('.R', -1)):
        eye(parts, (e[0] * sx, e[1], e[2]), .142, s, '#3f86d0', lid, lid=-52, tilt=-4 * sx, gaze=(-.10 * sx, .04)); brow(parts, S, .175, 1.125, .095, .032, dark, .02 if sx > 0 else .20, .05, s)
    mouth_grin(parts, S, .02, .74, .15, .058, 'gap')
    # Schal: zwei übereinanderliegende, faltige Stofflagen
    for i, (z, w, off, ph) in enumerate([(.625, .062, .028, 0.0), (.56, .072, .05, 1.7)]):
        ring = [S.dir((0, 0, z), (math.sin(a), -math.cos(a), 0), off + .014 * math.sin(5 * a + ph))[0] + Vector((0, .0, .03 * math.sin(a + ph) + .012 * math.sin(3 * a + ph * 2))) for a in [2 * pi * k / 24 for k in range(24)]]
        sc = tube('schal%d' % i, ring, [w * q for q in (1, 1.15, .9, 1.2, .95, 1.1, .88, 1.12, 1)], red, seg=14, n=60, closed=True, flat=.62, flat_axis=(1, 0, 0))
        for v in sc.data.vertices:
            an = math.atan2(v.co.x, v.co.y); v.co += Vector((v.co.x, v.co.y, 0)).normalized() * .012 * math.sin(v.co.z * 95 + 3 * math.sin(an * 2 + i))
        bind(sc, 'body'); parts.append(sc)
    kn = blob('knoten', (.085, .075, .08), (-.2, .30, .62), mat=red, seg=14, rings=10, fn=lumpy(.15, 2)); bind(kn, 'body'); parts.append(kn)
    for i, dx in enumerate((-.05, .06)):
        pts = [(-.2, .31, .61), (-.24 + dx, .40, .57), (-.27 + dx * 1.6, .52, .53 - .05 * i), (-.28 + dx * 2, .66, .50 - .09 * i)]
        t = tube('zipfel%d' % i, pts, [.045, .068, .085, .078], red, seg=10, n=14, flat=.26, flat_axis=(0, .2, 1)); bind_chain(t, [('body', pts[0]), ('tail1', pts[0]), ('tail2', pts[1]), ('tail3', pts[2]), ('tail3', pts[3])], .4); parts.append(t)
    # Kochtopf als Helm, leicht schief
    hut = [lathe('topf', [(0, .205), (.13, .205), (.225, .194), (.25, .17), (.262, .09), (.27, .0), (.312, -.012), (.318, -.03), (.295, -.036), (.258, -.02), (.245, .08), (.22, .15), (0, .165)], pot, 36, wob=.012),
           tube('stiel', [(.265, .02, .06), (.39, .05, .085), (.56, .09, .10)], [.026, .03, .044, .036], hg, seg=10, n=10, flat=.75), lathe('ring', [(.02, 0), (.045, .0), (.05, .015), (.045, .03), (.02, .03)], brs, 14, loc=(.315, .034, .068), rot=(0, pi / 2, .1))]
    for a in (0, 1, 2, 3, 4, 5): 
        q = a / 6 * 2 * pi + .3; hut.append(blob('niet%d' % a, .02, (math.cos(q) * .265, math.sin(q) * .265, .035), mat=brs, seg=8, rings=6))
    hut.append(tube('henkel', [(-.255, -.05, .09), (-.33, -.03, .10), (-.33, .05, .10), (-.255, .07, .09)], .018, brs, seg=8, n=10))
    for o in hut: xform(o, (.01, .10, 1.17), (-.30, .14, 0)); bind(o, 'hat')
    parts += hut
    return parts, B, dict(bounce=1, sway=1, lean=1, arms=1, lie=.30), (.62, 1.45)


def pommes():
    fry = paint('pommes', '#ffd24a', '#f3a92c', shade='#7a3410', rough=.5, n_scale=3.2, n_amt=.55, grad=(.25, .62, '#e08a26', .55), bump=[('noise', 26, .3), ('noise', 8, .35)], edge=.5, edge_col='#c8701c')
    crisp = paint('kruste', '#d88a2a', '#b0601a', shade='#5a2410', rough=.6, bump=[('noise', 18, .7)], n_scale=8)
    lid = paint('lid_p', '#ffc93e', '#ee9f28', shade='#7a3410', rough=.5, n_amt=.3, ao=.5)
    tuete = paint('tuete', '#f04438', '#d42c30', shade='#4c0a1c', rough=.55, n_amt=.25, stripes=(3, 9, '#fff4e0', .12), edge=.4, edge_col='#fff0e0', bump=[('noise', 12, .2)])
    band = paint('stirnband', '#2f9e8f', '#1f7c78', shade='#0a2c38', rough=.75, bump=[('weave', 75, .4)], n_scale=6); shoe_m = paint('turnschuh', '#35b6a4', '#239084', shade='#0a2c38', rough=.55, edge=.3); sole = paint('sohle2', '#fff8ec', '#e4d8c4', rough=.6)
    dark = paint('braue_p', '#8a4418', '#6a3010', rough=.7, bump=[('noise', 40, .5)]); wrap = paint('bandage', '#fff0d4', '#e6cfa6', shade='#7a4a3a', rough=.8, stripes=(2, 120, '#d8bd92', .75), bump=[('noise', 30, .3)])
    parts = []; zc = .86
    body = box('body', (.50, .40, .98), (0, 0, zc + .06), mat=fry, bevel=.075, seg=4, jitter=.03, seed=4, sub=9, taper=.94)
    for v in body.data.vertices: a = (v.co.z - .4) * .10; v.co.x += a * a * 1.2 - .01; v.co.y += .05 * math.sin((v.co.z - .3) * 2.2)
    S = Surf(body); body_bind(body, .5, 1.05); parts.append(body)
    k = blob('kappe', (.235, .185, .05), (.02, .035, 1.405), mat=crisp, seg=20, rings=8, fn=lumpy(.25, 3, 2)); bind(k, 'top'); parts.append(k)
    e = (.128, -.195, 1.02); B = skeleton(.33, .84, .76, .27, .78, e, S.front(0, .81)[0], (.13, -.22, 1.16), arm_len=.46, hipx=.125, tails=[(.12, .20, 1.17), (.16, .32, 1.15), (.2, .46, 1.10)])
    grip_bones(B, .098); P = {k: v[0] for k, v in B.items()}
    # Pommestüte als Schürze mit gezacktem Rand
    vs, f = [], []; n = 40; rows = 7
    for i in range(rows + 1):
        t = i / rows
        for j in range(n):
            a = 2 * pi * j / n; cx, cy = math.cos(a), math.sin(a); q = (abs(cx) ** 3.2 + abs(cy) ** 3.2) ** (-1 / 3.2)
            w = lerp(.245, .345, t); d = lerp(.20, .30, t); z = lerp(.33, .665, t) + (.055 * abs(math.sin(a * 5)) * (t > .99)) + .07 * max(0, cy) * t
            vs.append(Vector((cx * q * w, cy * q * d, z)))
    for i in range(rows):
        for j in range(n): a = i * n + j; b = i * n + (j + 1) % n; f.append((a, b, b + n, a + n))
    f.append(tuple(range(n))[::-1]); t = obj('tuete', vs, f, tuete); m = t.modifiers.new('d', 'SOLIDIFY'); m.thickness = .022; apply(t); sharpen(t, 45); bind(t, 'body'); parts.append(t)
    # kleine Pommes schauen heraus
    for i, (x, y, h, r) in enumerate([(-.27, .10, .34, .16), (-.22, .22, .42, .08), (.02, .27, .38, -.05), (.25, .2, .36, -.14), (.29, .04, .28, -.22)]):
        q = box('klein%d' % i, (.07, .07, h), (x, y, .56 + h * .3), (0, r, .3 * i), fry, .016, 2, .008, i); bind(q, 'body'); parts.append(q); c = box('kk%d' % i, (.062, .062, .02), (x + math.sin(r) * h * .5, y, .56 + h * .3 + math.cos(r) * h * .5), (0, r, .3 * i), crisp, .008, 1); bind(c, 'body'); parts.append(c)
    p, nn = Surf(t).front(0, .49, .004); st = plate('stern', [(math.sin(a) * (.085 if i % 2 == 0 else .036), math.cos(a) * (.085 if i % 2 == 0 else .036)) for i, a in enumerate([pi * i / 5 for i in range(10)])], .02, paint('stern', '#ffd84a', '#f0b030', rough=.35, edge=.5), .008); xform(st, p, look_rot(nn)); bind(st, 'body'); parts.append(st)
    limbs(parts, P, fry, .052, .056)
    for s in ('.L', '.R'):
        hand(parts, P['hand' + s], .096, s, wrap, band, P['fore' + s]); shoe(parts, (P['foot' + s][0], P['foot' + s][1], 0), .225, s, shoe_m, sole, sole)
    for s, sx in (('.L', 1), ('.R', -1)):
        eye(parts, (e[0] * sx, e[1], e[2]), .135 if sx > 0 else .125, s, '#3cae74', lid, lid=-48, tilt=5 * sx, gaze=(-.12 * sx, 0), pupil=.42); brow(parts, S, .135, 1.205, .085, .026, dark, .42, .03, s)
    mouth_grin(parts, S, .0, .80, .125, .06, 'row')
    # Stirnband mit flatternden Enden
    ring = [S.dir((.02, .02, 1.19), (math.sin(a), -math.cos(a), 0), .008)[0] for a in [2 * pi * i / 20 for i in range(20)]]
    r = tube('band', ring, .042, band, seg=8, n=52, closed=True, flat=.42, flat_axis=(1, 0, 0)); bind(r, 'top'); parts.append(r)
    kn = blob('knoten', (.05, .045, .05), (.11, .235, 1.18), mat=band, seg=12, rings=8, fn=lumpy(.2, 2)); bind(kn, 'top'); parts.append(kn)
    for i, dz in enumerate((0, -.07)):
        pts = [(.11, .24, 1.18), (.15 + .03 * i, .33, 1.17 + dz * .4), (.19 + .06 * i, .47, 1.13 + dz), (.21 + .1 * i, .62, 1.10 + dz * 1.8)]
        t = tube('ende%d' % i, pts, [.028, .046, .055, .042], band, seg=8, n=14, flat=.22, flat_axis=(1, 0, .3)); bind_chain(t, [('top', pts[0]), ('tail1', pts[0]), ('tail2', pts[1]), ('tail3', pts[2]), ('tail3', pts[3])], .4); parts.append(t)
    return parts, B, dict(bounce=1.25, sway=.8, lean=1.5, arms=1.25, lie=.22), (.70, 1.5)


def suess():
    skin = paint('suess', '#ee7440', '#cf4f3c', shade='#56143a', rough=.52, n_scale=2.4, n_amt=.6, grad=(.3, .85, '#b8385a', .75), spots=(7, .12, '#a03448', .6, .5), bump=[('noise', 26, .15), ('noise', 7, .3)], stripes=(2, 34, '#b84038', .96))
    lid = paint('lid_s', '#e4683c', '#c84a3a', shade='#56143a', rough=.52, n_amt=.3, ao=.5)
    leafm = paint('blatt', '#6cc24a', '#3f9a3c', shade='#0e3a2c', rough=.45, n_scale=5, n_amt=.6, edge=.3, edge_col='#c8f08a', bump=[('noise', 12, .25)]); stem = paint('stiel_s', '#8a5a7a', '#6a3a5c', rough=.6)
    mitt = paint('ofenhandschuh', '#4a74c0', '#355aa0', shade='#101c48', rough=.85, spots=(16, .16, '#fff0d8', 1, .2), bump=[('cells', 11, .5), ('noise', 30, .2)]); cuff = paint('buendchen', '#fff0d8', '#e4ceaa', rough=.8)
    apr = paint('schuerze', '#fff3dc', '#ecd8b4', shade='#6a4a5a', rough=.8, n_amt=.25, bump=[('weave', 60, .35), ('noise', 9, .3)]); trim = paint('saum', '#4a74c0', '#355aa0', rough=.8, shade='#101c48')
    clog = paint('holzschuh', '#d8a05c', '#b87c3e', shade='#4a2010', rough=.5, edge=.4, bump=[('grainx', 40, .5)], n_scale=5); dark = paint('braue_s', '#7a2440', '#5a1830', rough=.7, bump=[('noise', 40, .5)])
    heart = paint('herz', '#f04a5a', '#d02c48', rough=.4, edge=.4); parts = []; zc = .84
    def f(v):
        z = v.z; k = (1 - .34 * max(0, z) ** 1.6) * (1 + .10 * max(0, -z)); t = 1 + (.18 * max(0, z) ** 5) - .0
        return lumpy(.085, 1.7, 9)(Vector((v.x * k + .07 * z * z * (1 if z > 0 else -.3), v.y * k, z * t)))
    body = blob('body', (.50, .43, .55), (0, 0, zc), mat=skin, seg=40, rings=28, fn=f); S = Surf(body); body_bind(body, .48, 1.05); parts.append(body)
    e = (.15, -.335, .985); B = skeleton(.36, zc, .76, .45, .78, e, S.front(0, .80)[0], (.16, -.34, 1.12), arm_len=.48, hipx=.17, tails=[(.06, .02, 1.40), (.07, .03, 1.52), (.09, .05, 1.64)], armspread=.7)
    grip_bones(B, .125); P = {k: v[0] for k, v in B.items()}
    limbs(parts, P, skin, .076, .09)
    for s in ('.L', '.R'): hand(parts, P['hand' + s], .126, s, mitt, cuff, P['fore' + s]); shoe(parts, (P['foot' + s][0], P['foot' + s][1], 0), .255, s, clog, clog)
    for s, sx in (('.L', 1), ('.R', -1)):
        eye(parts, (e[0] * sx, e[1], e[2]), .148, s, '#8a4a24', lid, lid=-42, tilt=8 * sx, gaze=(-.08 * sx, .04), pupil=.55); brow(parts, S, .165, 1.155, .085, .026, dark, -.22, .035, s)
        c, n = S.front(.27 * sx, .845, -.012); b = blob('wange' + s, (.062, .02, .045), c, look_rot(n), paint('wange', '#ff9a7a', '#ff8a70', shade='#c04050', rough=.6, n_amt=.2, ao=.3), 14, 8); bind(b, 'top'); parts.append(b)
    mouth_grin(parts, S, 0, .80, .10, .038, None, tongue=True)
    # Schürze: Latz auf der Vorderseite
    vs, fa = [], []; nx, nz = 14, 12
    for i in range(nz + 1):
        z = lerp(.33, .715, i / nz); w = lerp(.92, .50, smooth((i / nz - .35) / .5))
        for j in range(nx + 1): a = lerp(-w, w, j / nx) * 1.25; q, _ = S.dir((0, 0, max(z, .43)), (math.sin(a), -math.cos(a), 0), .02 + .03 * (1 - i / nz) ** 2); vs.append(Vector((q.x, q.y - .05 * max(0, .43 - z), z)))
    for i in range(nz):
        for j in range(nx): a = i * (nx + 1) + j; fa.append((a, a + 1, a + nx + 2, a + nx + 1))
    ap = obj('schuerze', vs, fa, apr); m = ap.modifiers.new('d', 'SOLIDIFY'); m.thickness = .018; m.offset = 1; apply(ap); fix_normals(ap); bind(ap, 'body'); parts.append(ap)
    edge = [vs[j] for j in range(nx + 1)] + [vs[i * (nx + 1) + nx] for i in range(1, nz + 1)] + [vs[nz * (nx + 1) + j] for j in range(nx - 1, -1, -1)] + [vs[i * (nx + 1)] for i in range(nz - 1, 0, -1)]
    sa = tube('saum', edge[::2], .013, trim, seg=6, n=70, closed=True); bind(sa, 'body'); parts.append(sa)
    ring = [S.dir((0, 0, .565), (math.sin(a), -math.cos(a), 0), .012)[0] for a in [2 * pi * i / 14 for i in range(14)]]; t = tube('gurt', ring, .022, trim, seg=8, n=40, closed=True, flat=.5); bind(t, 'body'); parts.append(t)
    for sx in (-1, 1):
        t = tube('schleife%d' % sx, [(0, .43, .575), (.09 * sx, .47, .64), (.17 * sx, .48, .60), (.09 * sx, .47, .55), (0, .43, .565)], .024, trim, seg=8, n=16, flat=.5, flat_axis=(0, 1, 0)); bind(t, 'body'); parts.append(t)
    p, n = Surf(ap).front(0, .60, .004); hz = [(.055 * 16 * math.sin(a) ** 3 / 16, .055 * (13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a)) / 16) for a in [2 * pi * i / 24 for i in range(24)]]
    h = plate('herz', hz, .022, heart, .007); xform(h, p, look_rot(n)); bind(h, 'body'); parts.append(h)
    # Blätterschopf
    base = Vector(S.dir((0, 0, .9), (.05, 0, 1))[0]); st = tube('stamm', [base - Vector((0, 0, .04)), base + Vector((.01, 0, .07))], [.05, .035], stem, seg=10, n=4); bind(st, 'top'); parts.append(st)
    for i, (a, L, tl, w) in enumerate([(0.2, .44, .30, .25), (1.45, .40, .85, .23), (2.7, .42, .8, .24), (3.9, .40, .95, .23), (5.1, .43, .75, .24), (.9, .32, 1.25, .2), (3.3, .32, 1.3, .2), (4.6, .3, 1.3, .2)]):
        l = leaf('blatt%d' % i, L, w, leafm, bend=.5, fold=.3, n=8, thick=.014, wave=.05); xform(l, rot=(tl, 0, a)); xform(l, loc=base + Vector((.01, 0, .05)))
        z0 = base.z + .05; bind_fn(l, lambda co, z0=z0, L=L: {'top': 1 - smooth((co - base).length / (L * .5)), 'tail1': smooth((co - base).length / (L * .5))}); parts.append(l)
    return parts, B, dict(bounce=.75, sway=1.5, lean=.6, arms=.8, lie=.36), (.70, 1.55)


HEROES = {'knolle': knolle, 'pommes': pommes, 'suess': suess}

if __name__ == '__main__':
    a = args(); name = a[0]; mode = a[1] if len(a) > 1 else 'vorschau'
    reset(); parts, B, st, (cz, h) = HEROES[name](); 
    for p in parts:
        if not p.vertex_groups: raise RuntimeError('ohne Gewicht: ' + p.name)
    o = join(parts, name); limit_weights(o); arm = armature(name + '_rig', B); print('DREIECKE', name, tris(o), 'Knochen', len(B))
    if mode == 'backen': unwrap(o); studio(400); bake(o, name, 1024, 10)
    attach(o, arm); hero_clips(arm, st)
    def shot(c, t, az, el, d=3.6): 
        def f(): show(arm, c, t); cam((0, 0, cz), d, az, el)
        return f
    if mode == 'vorschau': sheet(name, [shot('stehen', 0, 22, 10), shot('stehen', 0, 160, 15), shot('stehen', .8, 0, 5), shot('laufen', .11, 35, 20), shot('stehen', .8, 25, 47, 4.2), shot('angriff', .18, 20, 25)][:: 1] if len(a) < 3 else [shot('stehen', 0, 22, 10), shot('laufen', .11, 35, 20), shot('stehen', .8, 25, 47, 4.2)], 420, 3)
    elif mode == 'clips': sheet(name + '_clips', [shot('laufen', .0, 60, 10), shot('laufen', .115, 60, 10), shot('laufen', .23, 60, 10), shot('laufen', .345, 60, 10), shot('angriff', .09, 30, 30), shot('angriff', .2, 30, 30), shot('stoss', .16, 50, 20), shot('schuss', .06, 50, 20), shot('zauber', .16, 20, 15), shot('zauber', .3, 20, 15), shot('rollen', .12, 60, 15), shot('treffer', .06, 30, 15), shot('umfallen', .35, 30, 25), shot('umfallen', 1.0, 30, 35), shot('jubeln', .2, 15, 10), shot('jubeln', .65, 15, 10)], 260, 4, 8)
    if mode == 'backen':
        arm.animation_data.action = None; clear_pose(arm); bpy.context.scene.frame_set(0)
        l = lod(o, .38, name + '_L1'); export(name, [arm, o, l])
        l.hide_render = True; bpy.data.objects['Boden'].hide_render = False
        sheet(name + '_fertig', [shot('stehen', 0, 22, 10), shot('stehen', .8, 25, 52, 4.2)], 420, 2)
