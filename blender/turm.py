# Bauteile des Knollenturms: Kartoffelaufzug, niedrige Innenmauern, Gefahren und Requisiten für die oberen Abschnitte.
#   blender/b.sh turm.py turm [vorschau|backen] [name,name …]
# Steine, Balken und Farben kommen aus dem Kellerbausatz (keller.py), damit alles zusammenpasst.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import lib
import keller
from keller import mats as kellermats, stones, beam, moss, fass_teile, S_, C_, T_, U


def mats():
    m = kellermats()
    m['seil'] = paint('t_seil', '#d8b070', '#a87c44', shade='#3c2418', rough=.9, n_scale=6, bump=[('weave', 90, .8)], ao_dist=.1)
    m['ziegel'] = paint('t_ziegel', '#b8604a', '#8c4038', shade='#2a0f18', rough=.8, n_scale=1.4, n_amt=.8, attr='lp', rund=.03, edge=.7, wear=.04, edge_col='#e8a088', bump=[('noise', 9, .6)], ao_dist=.3)
    m['glut'] = paint('t_glut', '#ff7a1e', '#ff3a08', rough=.6, ao=0, n_scale=4, n_amt=.9, glow=.9, bump=[('noise', 10, .6)])
    m['stahl'] = paint('t_stahl', '#d4dcec', '#98a4bc', shade='#2a3048', rough=.22, metal=.85, n_scale=3, edge=.8, edge_col='#ffffff', bump=[('cells', 12, .2)], ao_dist=.12)
    m['kappe'] = paint('t_kappe', '#b04ad0', '#7a2aa8', shade='#2a0a48', rough=.4, n_scale=2, spots=(3.2, .30, '#e8ffb0', .95, .5), glow=.10, ao=.5, ao_dist=.4)
    m['lamelle'] = paint('t_lamelle', '#c8ff7a', '#7ad84a', shade='#1c5030', rough=.5, n_scale=6, glow=.5, ao=.4)
    m['buch1'] = paint('t_buch1', '#c03a44', '#8c2034', shade='#2a0814', rough=.7, attr='lp', edge=.5); m['buch2'] = paint('t_buch2', '#3a6cc0', '#244a90', shade='#0c1634', rough=.7, attr='lp', edge=.5); m['buch3'] = paint('t_buch3', '#3c9a64', '#226a48', shade='#0a2a20', rough=.7, attr='lp', edge=.5); m['buch4'] = paint('t_buch4', '#e0a838', '#b07a1c', shade='#4a2408', rough=.6, attr='lp', edge=.5)
    m['suppe'] = paint('t_suppe', '#a8e84a', '#6cc02c', shade='#1c5018', rough=.12, n_scale=3, glow=.35, ao=.2, bump=[('cells', 7, .6)])
    return m


# ---------------------------------------------------------------- Aufzug. Mitte = Ursprung, Oberkante der Bretter bei z = 0,16
B = 1.55
def aufzug(m):
    p = []
    for i in range(7): p.append(tag(box('br%d' % i, (2.86, .385, .09), (0, (i - 3) * .405, .115), (0, 0, U(-.006, .006)), m['holzx'], .02, 1, .008, i)))
    for s in (-1, 1): p += [beam(m, (3.18, .20, .22), (0, s * 1.47, .10), mat='dunkel', seed=20 + s), beam(m, (.20, 3.18, .22), (s * 1.47, 0, .10), mat='dunkel', seed=24 + s)]
    for sx in (-1, 1):
        for sy in (-1, 1):
            p += [box('ek%d%d' % (sx, sy), (.40, .40, .26), (sx * 1.44, sy * 1.44, .11), mat=m['eisen'], bevel=.035, seg=1), tube('oe%d%d' % (sx, sy), [(sx * 1.44 + S_(a) * .10, sy * 1.44, .34 + C_(a) * .10) for a in [T_ * i / 10 for i in range(10)]], .028, m['gold'], seg=6, n=14, closed=True)]
            # Seile von den Ecken zum Ring über den Köpfen; vorn dünner, damit sie die Kartoffeln nicht verdecken
            p.append(tube('se%d%d' % (sx, sy), [(sx * 1.44, sy * 1.44, .40), (sx * .74, sy * .74, 2.30), (sx * .10, sy * .10, 4.05)], .034 if sy > 0 else .022, m['seil'], seg=6, n=8, cap=False))
    p.append(tube('ring', [(S_(a) * .17, 0, 4.16 + C_(a) * .17) for a in [T_ * i / 12 for i in range(12)]], .045, m['eisen'], seg=7, n=18, closed=True))
    # Winde hinten: zwei Pfosten, Querbalken mit Trommel, Laternen
    for sx in (-1, 1):
        p += [beam(m, (.19, .19, 1.62), (sx * .92, 1.40, .95), seed=30 + sx), beam(m, (.13, .13, .95), (sx * 1.18, 1.40, .55), (0, sx * -.55, 0), mat='dunkel', seed=33 + sx)]
        p += [lathe('lk%d' % sx, [(0, .30), (.05, .28), (.14, .20), (.14, .17), (.10, .16), (.10, -.02), (.14, -.03), (.14, -.07), (0, -.07)], m['eisen'], 8, loc=(sx * .92, 1.40, 1.86)), blob('ll%d' % sx, (.085, .085, .11), (sx * .92, 1.31, 1.92), mat=m['flamme'], seg=9, rings=7)]
    p += [beam(m, (2.25, .17, .19), (0, 1.40, 1.60), mat='holzx', seed=36), lathe('tr', [(0, -.62), (.20, -.62), (.20, -.55), (.14, -.53), (.14, .53), (.20, .55), (.20, .62), (0, .62)], m['holz'], 14, loc=(0, 1.40, 1.10), rot=(0, pi / 2, 0))]
    for i in range(7): x = -.40 + i * .133; p.append(tube('wi%d' % i, [(x, 1.40 + S_(a) * .165, 1.10 + C_(a) * .165) for a in [T_ * k / 12 for k in range(12)]], .033, m['seil'], seg=5, n=14, closed=True))
    return p
def kurbel(m):
    """Rad mit Griff, Drehachse zeigt nach vorn (-Y)."""
    p = [tube('ra', [(S_(a) * .44, 0, C_(a) * .44) for a in [T_ * i / 18 for i in range(18)]], .055, m['holz'], seg=8, n=26, closed=True), lathe('na', [(0, .10), (.12, .10), (.13, .02), (.10, -.06), (0, -.06)], m['eisen'], 12, rot=(pi / 2, 0, 0)), tube('gr', [(0, -.02, .44), (0, -.30, .44)], [.045, .06], m['gold'], seg=8, n=3)]
    for i in range(5): a = T_ * i / 5; p.append(tube('sp%d' % i, [(S_(a) * .08, 0, C_(a) * .08), (S_(a) * .44, 0, C_(a) * .44)], .034, m['dunkel'], seg=6, n=2))
    return p
def gewicht(m):
    """Gegengewicht: eisenbeschlagener Kartoffelsack am Seil, Aufhängung bei z = 0."""
    p = [blob('s', (.40, .34, .46), (0, 0, -.86), mat=m['sack'], seg=18, rings=13, fn=lambda v: lumpy(.10, 1.8, 3)(Vector((v.x * (1 + .2 * max(0, -v.z)), v.y * (1 + .2 * max(0, -v.z)), max(-.88, v.z))))), lathe('r', [(.15, -.46), (.22, -.36), (.24, -.30), (.17, -.32), (.12, -.44)], m['sack'], 14, wob=.3), tube('sn', [(S_(a) * .165, C_(a) * .165, -.43) for a in [T_ * i / 10 for i in range(10)]], .03, m['eisen'], seg=6, n=16, closed=True)]
    for z, r in ((-.72, .42), (-1.06, .44)): p.append(tube('bd%d' % int(z * 100), [(S_(a) * r, C_(a) * r * .87, z) for a in [T_ * i / 16 for i in range(16)]], .035, m['eisen'], seg=6, n=24, closed=True, flat=.5))
    p += [tube('au', [(S_(a) * .10, 0, -.18 + C_(a) * .10) for a in [T_ * i / 10 for i in range(10)]], .026, m['eisen'], seg=6, n=14, closed=True), tube('zu', [(0, 0, -.28), (0, 0, -.42)], .03, m['seil'], seg=6, n=2)]
    return p
def seil(m): return [tube('s', [(0, 0, 0), (0, 0, 1)], .038, m['seil'], seg=7, n=2, cap=False)]
def rahmen(m):
    """Landeplatz des Aufzugs: Steinrahmen, fast bündig im Boden."""
    p = []; k = 0
    for s in (-1, 1):
        for i in range(5):
            x = (i - 2) * .74
            p.append(tag(box('ra%d' % k, (.71, .36, .16), (x, s * 1.78, .02), (0, 0, U(-.02, .02)), m['stein3' if (i + s) % 2 else 'stein'], .035, 1, .012, k))); k += 1
            p.append(tag(box('rb%d' % k, (.36, .71, .16), (s * 1.78, x, .02), (0, 0, U(-.02, .02)), m['stein' if (i + s) % 2 else 'stein2'], .035, 1, .012, k))); k += 1
    return p
def klappe(m):
    """Geschlossene Bodenklappe mit goldenem Pfeil nach oben: Hier kommt der Aufzug an."""
    p = []
    for i in range(8): p.append(tag(box('kl%d' % i, (.385, 3.14, .06), ((i - 3.5) * .395, 0, .005), mat=m['dunkel' if i % 2 else 'holz'], bevel=.012, seg=1, jitter=.006, seed=50 + i)))
    for y in (-1.05, 1.05): p.append(box('ba%d' % int(y * 10), (3.1, .16, .03), (0, y, .045), mat=m['eisen'], bevel=.008, seg=1))
    pf = plate('pf', [(0, .78), (.70, .02), (.28, .02), (.28, -.70), (-.28, -.70), (-.28, .02), (-.70, .02)], .035, m['goldk'], .010, rot=(-pi / 2, 0, 0), loc=(0, 0, .050)); p.append(pf)
    return p


# ---------------------------------------------------------------- Innenmauern: 2 m lang, 1,1 m dick, 1,1 m hoch. Niedrig, damit man die Figuren dahinter sieht
def mauer_lang(m):
    p = []
    for sd in (0, 1):
        q = stones(m, -1, 1, 0, .94, y=-.55, depth=.26, rows=.46, front=.04, sc=.95); bpy.data.objects.remove(q.pop(0))  # ohne Fugenplatte, der Kern ist einer für beide Seiten
        if sd: [xform(o, rot=(0, 0, pi)) for o in q]
        p += q
    p.append(box('kern', (2, .86, .92), (0, 0, .46), mat=m['fuge'], bevel=0))
    for i in range(3): p.append(tag(box('ka%d' % i, (.645, 1.20 * U(.97, 1.02), .17), ((i - 1) * .665, 0, 1.01), (U(-.012, .012), 0, U(-.015, .015)), m[['stein3', 'stein', 'stein2'][i]], .045, 1, .014, 70 + i)))
    moss(m, p, [(-.5, -.58, .05, .22), (.6, -.60, 1.0, .14)]); return p
def mauer_ende(m):
    """Pfosten für Enden und Ecken, verdeckt die Stöße."""
    p = []; z = 0
    for i, h in enumerate((.40, .36, .32)): p.append(tag(box('e%d' % i, (1.24 * U(.97, 1.02), 1.24 * U(.97, 1.02), h - .03), (0, 0, z + h / 2), (0, 0, U(-.03, .03)), m[['stein', 'stein3', 'stein2'][i]], .06, 1, .016, 80 + i))); z += h
    p += [tag(box('ek', (1.40, 1.40, .20), (0, 0, z + .08), mat=m['stein3'], bevel=.06, seg=1, jitter=.014, seed=88)), blob('ku', (.30, .30, .25), (0, 0, z + .30), mat=m['stein'], seg=14, rings=9)]; tag(p[-1]); return p
def regal_lang(m):
    """Bücherregal der Bibliothek, von beiden Seiten gefüllt."""
    p = [tag(box('mi', (1.98, .10, 1.34), (0, 0, .67), mat=m['dunkel'], bevel=0))]
    for z in (.05, .68, 1.33): p.append(beam(m, (2.0, 1.08, .09), (0, 0, z), mat='holzx', seed=int(z * 30)))
    for x in (-.96, .96): p.append(beam(m, (.10, 1.10, 1.40), (x, 0, .70), mat='holz', seed=int(x * 9)))
    k = 0
    for sd in (-1, 1):
        for z in (.10, .73):
            x = -.88
            while x < .84:
                w = U(.07, .15); h = U(.36, .53); d = U(.26, .36); schr = U(0, 1) < .08
                p.append(tag(box('bu%d' % k, (w - .012, d, h), (x + w / 2, sd * (.50 - d / 2 - U(0, .04)), z + h / 2), (0, .22 if schr else 0, 0), m['buch%d' % int(U(1, 4.99))], .010, 1, 0, k))); x += w + (.07 if schr else 0) + (U(.08, .2) if U(0, 1) < .07 else 0); k += 1
    p += [tag(box('ob1', (.36, .27, .09), (-.5, -.12, 1.42), (0, 0, .4), m['buch1'], .012, 1, 0, 3)), tag(box('ob2', (.33, .25, .08), (-.48, -.10, 1.50), (0, 0, -.2), m['buch4'], .012, 1, 0, 4))]; ke = keller.kerzen(m); [xform(o, loc=(.52, -.1, 1.37)) for o in ke]; p += ke
    return p
def fels(m):
    """Insel aus Fels und Erde, 2 × 2 m, wird passend gestreckt."""
    o = box('f', (1.96, 1.96, 1.0), (0, 0, .48), mat=m['stein2'], bevel=.24, seg=2, jitter=.16, seed=5, sub=2, taper=.86); p = [tag(o)]
    for i in range(9): a = T_ * i / 9 + U(-.2, .2); r = U(.86, 1.02); s = U(.20, .38); p.append(tag(blob('st%d' % i, (s, s * .85, s * .75), (S_(a) * r, C_(a) * r, s * .35), mat=m[['stein', 'stein3', 'stein2'][i % 3]], seg=10, rings=7, fn=lumpy(.35, 1.8, i))))
    p.append(blob('er', (.82, .82, .16), (0, 0, .97), mat=m['moos'], seg=16, rings=7, fn=lumpy(.4, 2.4, 2))); return p
def randstein(m):
    p = []
    for i in range(3): p.append(tag(box('r%d' % i, (.64, .40 * U(.94, 1.06), .17), ((i - 1) * .665, 0, .06), (0, 0, U(-.025, .025)), m[['stein3', 'stein', 'stein3'][i]], .04, 1, .014, 90 + i)))
    return p


# ---------------------------------------------------------------- Gefahren
def riesenpilz(m):
    p = [tube('st', [(0, 0, 0), (.05, .02, .5), (-.02, 0, 1.15)], [.40, .27, .30], m['stiel'], seg=14, n=9), lathe('hu', [(0, 2.02), (.42, 1.94), (.82, 1.70), (1.05, 1.36), (1.10, 1.14), (1.00, 1.06), (.92, 1.10)], m['kappe'], 24, wob=.07, sharp=80), lathe('la', [(.98, 1.08), (.62, 1.16), (.28, 1.08), (0, 1.08)], m['lamelle'], 22), lathe('kr', [(.27, .86), (.44, .78), (.46, .72), (.26, .78)], m['stiel'], 16, wob=.2)]
    for i in range(3): a = 1 + i * 2.2; q = keller.pilze(m); [xform(o, loc=(S_(a) * .62, C_(a) * .62, 0), scale=.7) for o in q[:4]]; p += q[:4]; [bpy.data.objects.remove(o) for o in q[4:]]
    return p
def rost(m):
    p = [tag(box('gl', (1.72, 1.72, .04), (0, 0, .0), mat=m['glut'], bevel=0))]
    for s in (-1, 1): p += [box('ra%d' % s, (2.0, .17, .14), (0, s * .92, .05), mat=m['eisen'], bevel=.03, seg=1), box('rb%d' % s, (.17, 2.0, .14), (s * .92, 0, .05), mat=m['eisen'], bevel=.03, seg=1)]
    for i in range(6): p.append(box('st%d' % i, (.095, 1.76, .07), ((i - 2.5) * .28, 0, .065), mat=m['eisen'], bevel=.015, seg=1))
    p.append(box('qu', (1.76, .09, .06), (0, 0, .055), mat=m['eisen'], bevel=.015, seg=1)); return p
def klinge(m):
    """Sägeblatt, dreht sich flach knapp über dem Boden."""
    n = 12; um = []
    for i in range(n): a = T_ * i / n; um += [(S_(a) * .60, C_(a) * .60), (S_(a + .16) * .84, C_(a + .16) * .84), (S_(a + .30) * .66, C_(a + .30) * .66)]
    p = [plate('bl', um, .05, m['stahl'], .012, rot=(pi / 2, 0, 0), loc=(0, 0, .24), seg=1), lathe('na', [(0, .44), (.10, .42), (.17, .34), (.26, .31), (.28, .20), (.16, .16), (.16, .0), (0, .0)], m['eisen'], 14)]
    for i in range(6): a = T_ * i / 6; p.append(blob('ni%d' % i, (.05, .05, .035), (S_(a) * .40, C_(a) * .40, .275), mat=m['gold'], seg=8, rings=5))
    return p
def schiene(m): return [box('nu', (2.02, .16, .02), (0, 0, .012), mat=m['fuge'], bevel=0)] + [box('sc%d' % s, (2.0, .085, .07), (0, s * .14, .02), mat=m['eisen'], bevel=.015, seg=1) for s in (-1, 1)] + [box('ni%d%d' % (s, i), (.16, .46, .035), ((i - .5) * 1.0, 0, .006), mat=m['eisen'], bevel=.01, seg=1) for s in (1,) for i in range(2)]


# ---------------------------------------------------------------- Requisiten der oberen Abschnitte
def ofen(m):
    """Backofen an der Wand (Rückseite y = 0, Öffnung nach -Y)."""
    p = [box('kern', (2.2, .74, 1.5), (0, -.39, .78), mat=m['fuge'], bevel=0)]; k = 0; r = .56; zc = .72
    for z in [i * .21 for i in range(8)]:
        x = -1.15 - (.13 if round(z / .21) % 2 else 0)
        while x < 1.14:
            w = min(.34, 1.17 - x); c = x + w / 2; w0 = min(w, x + w + 1.16); c = max(x, -1.16) + (x + w - max(x, -1.16)) / 2
            if not (abs(c) < r + .10 and z + .1 < zc or math.hypot(c, z + .1 - zc) < r + .12) and w0 > .08: p.append(tag(box('zi%d' % k, (w0 - .025, .20, .185), (c, -.78 + U(-.015, .02), z + .105), mat=m['ziegel'], bevel=.025, seg=1, jitter=.008, seed=k)))
            x += .34; k += 1
    for i in range(9): a = -pi / 2 * 1.04 + pi * 1.04 * i / 8; o = box('bo%d' % i, (r * pi / 8 * 1.1, .30, .22), mat=m['stein3' if i % 2 else 'stein'], bevel=.03, seg=1, jitter=.01, seed=i); xform(o, loc=(0, -.80, r + .10)); xform(o, rot=(0, a, 0)); xform(o, loc=(0, 0, zc)); p.append(tag(o))
    p += [box('fe', (1.06, .05, 1.16), (0, -.775, .66), mat=m['glut'], bevel=0), beam(m, (2.5, .95, .16), (0, -.45, 1.74), mat='holzx', seed=4), tag(box('ka', (.80, .55, 1.4), (0, -.30, 2.45), mat=m['ziegel'], bevel=.05, seg=1, jitter=.02, seed=9))]
    for i in range(5): p.append(tube('gi%d' % i, [((i - 2) * .21, -.86, .12), ((i - 2) * .21, -.86, .50)], .022, m['eisen'], seg=5, n=2))
    for x, h, r_ in ((-.8, .34, .15), (.75, .26, .19)): p.append(lathe('to%d' % int(x * 10), [(0, .02), (r_, .02), (r_ * 1.1, h), (r_ * .95, h), (r_ * .9, .06), (0, .06)], m['eisen'], 14, loc=(x, -.5, 1.82)))
    return p
def kessel(m):
    p = [lathe('k', [(0, .16), (.30, .18), (.52, .36), (.60, .62), (.54, .84), (.62, .90), (.62, .96), (.50, .94), (.48, .80)], m['eisen'], 22, sharp=70), lathe('su', [(0, .84), (.50, .84)], m['suppe'], 20)]
    for i in range(3): a = T_ * i / 3 + .5; p.append(tube('be%d' % i, [(S_(a) * .36, C_(a) * .36, .30), (S_(a) * .50, C_(a) * .50, 0)], [.06, .045], m['eisen'], seg=7, n=3))
    p += [tube('lo', [(.20, .05, .72), (.42, .22, 1.10), (.56, .34, 1.42)], .035, m['holz'], seg=7, n=6), blob('b1', .09, (-.2, -.15, .86), mat=m['suppe'], seg=9, rings=6), blob('b2', .06, (.05, -.28, .86), mat=m['suppe'], seg=9, rings=6), box('gl', (.9, .9, .05), (0, 0, .02), mat=m['glut'], bevel=.02, seg=1)]
    for i in range(6): a = T_ * i / 6; p.append(tube('ho%d' % i, [(S_(a) * .62, C_(a) * .62, .06), (S_(a) * .12, C_(a) * .12, .12)], .065, m['dunkel'], seg=6, n=2))
    return p
def tisch(m):
    p = [beam(m, (1.9, .34, .11), (0, y, .80), mat='holzx', seed=int(y * 9)) for y in (-.36, 0, .36)]
    for sx in (-1, 1): p += [beam(m, (.15, .15, .76), (sx * .78, sy * .38, .38), mat='dunkel', seed=sx + sy * 3) for sy in (-1, 1)]
    p += [beam(m, (1.6, .10, .10), (0, 0, .26), mat='dunkel', seed=6), box('mk', (.44, .035, .26), (.42, -.12, .99), (.0, .5, .3), m['stahl'], .01, 1), tube('mg', [(.62, -.05, 1.10), (.82, .03, 1.24)], .04, m['holz'], seg=7, n=3), lathe('sc', [(0, .02), (.16, .02), (.27, .13), (.25, .13), (.14, .05), (0, .05)], m['holz'], 14, loc=(-.52, .08, .86))]
    for i in range(6): a = i * 1.1; p.append(tag(blob('ka%d' % i, (.12, .10, .095), (-.52 + S_(a) * .10, .08 + C_(a) * .09, .97 + (i > 3) * .09), mat=m['kart'], seg=9, rings=7, fn=lumpy(.2, 1.8, i))))
    for i in range(3): p.append(tag(blob('sch%d' % i, (.10, .10, .035), (.02 + i * .10, -.22 + i * .05, .88), mat=m['kart'], seg=10, rings=5)))
    return p
def haken(m):
    """Stange mit Pfannen und Kellen, hängt an der Wand (Wandfläche y = 0)."""
    p = [tube('st', [(-1.05, -.16, 0), (1.05, -.16, 0)], .035, m['eisen'], seg=7, n=2)] + [tube('ha%d' % s, [(s * .95, 0, .08), (s * .95, -.16, .0)], .03, m['eisen'], seg=6, n=3) for s in (-1, 1)]
    for i, (x, r, mt) in enumerate([(-.72, .27, 'eisen'), (-.10, .21, 'gold'), (.72, .24, 'eisen')]): p += [tube('gs%d' % i, [(x, -.16, -.02), (x, -.17, -.46)], [.025, .035], m['dunkel'], seg=6, n=3), lathe('pf%d' % i, [(0, .0), (r * .85, 0), (r, .08), (r * .96, .08), (r * .82, .025), (0, .025)], m[mt], 18, loc=(x, -.10, -.46 - r), rot=(pi / 2, 0, 0))]
    for i, x in enumerate((-.42, .28, .46)): p += [tube('ks%d' % i, [(x, -.16, -.02), (x, -.18, -.60)], .02, m['holz'], seg=6, n=3), blob('kk%d' % i, (.09, .05, .10), (x, -.19, -.68), mat=m['stahl'], seg=10, rings=7)]
    return p
def leuchter(m):
    p = [lathe('fu', [(0, .10), (.10, .10), (.14, .05), (.32, .03), (.34, 0), (0, 0)], m['gold'], 16), tube('st', [(0, 0, .06), (0, 0, 1.45)], [.05, .035], m['gold'], seg=8, n=5), blob('kn', (.09, .09, .08), (0, 0, .80), mat=m['gold'], seg=12, rings=8)]
    for i in range(5):
        a = T_ * i / 5; r = .36 if i else 0; a = T_ * i / 4; x, y = S_(a) * r, C_(a) * r; h = 1.50 if i else 1.62
        if i: p.append(tube('ar%d' % i, [(0, 0, 1.18), (x * .7, y * .7, 1.16), (x, y, 1.42)], .028, m['gold'], seg=6, n=8))
        p += [lathe('te%d' % i, [(0, 0), (.09, .02), (.10, .05), (0, .04)], m['gold'], 12, loc=(x, y, h - .06)), lathe('ke%d' % i, [(0, .24), (.045, .24), (.05, 0), (0, 0)], m['wachs'], 9, loc=(x, y, h - .02), wob=.1), blob('fl%d' % i, (.035, .035, .075), (x, y, h + .29), mat=m['flamme'], seg=8, rings=6)]
    return p
def buecher(m):
    p = []; z = 0
    for i, (w, d, h) in enumerate([(.56, .42, .13), (.50, .38, .10), (.52, .36, .12), (.40, .30, .09)]): p += [tag(box('b%d' % i, (w, d, h), (U(-.03, .03), U(-.03, .03), z + h / 2), (0, 0, U(-.4, .4)), m['buch%d' % (i % 4 + 1)], .015, 1, 0, i))]; z += h
    p += [tag(box('of1', (.30, .40, .05), (.62, -.10, .05), (0, .12, .3), m['papier'], .01, 1)), tag(box('of2', (.30, .40, .05), (.90, .0, .05), (0, -.12, .3), m['papier'], .01, 1))]; return p
def goldhaufen(m):
    p = []
    for i in range(46): r = .72 * math.sqrt(U(0, 1)); a = U(0, T_); h = max(0, .46 - r * .62); o = blob('g%d' % i, (U(.09, .14), U(.08, .11), U(.07, .10)), mat=m['goldk'], seg=8, rings=6, fn=lumpy(.2, 1.8, i)); xform(o, (S_(a) * r, C_(a) * r, .06 + h * U(.5, 1)), (U(0, 3), U(0, 3), U(0, 3))); p.append(o)
    kr = [(-.26, .0), (.26, 0), (.34, .30), (.15, .15), (0, .36), (-.15, .15), (-.34, .30)]; p += [plate('kr', kr, .05, m['gold'], .012, loc=(.10, -.18, .42), rot=(-.5, .35, .2)), lathe('be', [(0, .0), (.10, .0), (.03, .05), (.03, .16), (.12, .26), (.13, .38), (.11, .38), (.10, .27), (0, .20)], m['gold'], 14, loc=(-.42, -.22, .22), rot=(.3, -.5, 0))]; return p
def wappen(m):
    """Königswappen für die Wand (Wandfläche y = 0): Schild mit gekreuzten Gabeln."""
    um = [(-.46, .50), (0, .58), (.46, .50), (.44, -.05), (.26, -.42), (0, -.64), (-.26, -.42), (-.44, -.05)]; p = [plate('sc', um, .10, m['blau'], .03, loc=(0, -.10, 0)), plate('ra', [(x * 1.13, z * 1.12) for x, z in um], .06, m['gold'], .02, loc=(0, -.05, 0)), tag(blob('ka', (.22, .07, .26), (0, -.17, -.02), mat=m['kart'], seg=16, rings=10, fn=lumpy(.12, 2, 2)))]
    for s in (-1, 1):
        d = Vector((s * .62, 0, .78)); n = Vector((d.z, 0, -d.x)).normalized(); p.append(tube('ga%d' % s, [(-d.x, -.04, -d.z), (d.x, -.04, d.z)], .03, m['stahl'], seg=7, n=3))
        for q in (-1, 0, 1): a = d + n * .085 * q; p.append(tube('zi%d%d' % (s, q), [a - d * .02 + Vector((0, -.04, 0)), a + d * .26 + Vector((0, -.04, 0))], [.022, .010], m['stahl'], seg=6, n=2))
    return p


TEILE = [aufzug, kurbel, gewicht, seil, rahmen, klappe, mauer_lang, mauer_ende, regal_lang, fels, randstein, riesenpilz, rost, klinge, schiene, ofen, kessel, tisch, haken, leuchter, buecher, goldhaufen, wappen]

if __name__ == '__main__':
    a = args(); mode = a[1] if len(a) > 1 else 'vorschau'; reset(); lib.DET = .8; m = mats(); L = TEILE; step = 4.4; cols = 6; objs = []
    if len(a) > 2: L = [f for f in TEILE if f.__name__ in a[2].split(',')]
    for i, f in enumerate(L):
        o = join(f(m), f.__name__); xform(o, loc=((i % cols) * step, (i // cols) * step, 0)); o['nr'] = i; objs.append(o)
    print('DREIECKE', sum(tris(o) for o in objs), {o.name: tris(o) for o in objs}, flush=True)
    if mode == 'vorschau':
        studio(1300, 14, '#454a6a'); s = bpy.context.scene; s.render.resolution_y = 900; W = (min(cols, len(L)) - 1) * step; R = (len(L) - 1) // cols; cam((W / 2, R * step / 2, .8), (W + step) * 1.32, 0, 44, 45); render(os.path.join(PREV, 'turm.png'))
    else:
        info = {o.name: o['nr'] for o in objs}
        for o in objs: g = o.vertex_groups.new(name=o.name); g.add(range(len(o.data.vertices)), 1, 'REPLACE')
        o = join(objs, 'turm'); unwrap(o, .0015); studio(300); bake(o, 'turm', 2048, 7)
        names = [g.name for g in o.vertex_groups]; out = []
        for g, nm in enumerate(names):
            c = copy(o, nm); bm = bmesh.new(); bm.from_mesh(c.data); dl = bm.verts.layers.deform.active; bmesh.ops.delete(bm, geom=[v for v in bm.verts if g not in v[dl]], context='VERTS'); bm.to_mesh(c.data); bm.free(); c.vertex_groups.clear(); i = info[nm]
            xform(c, loc=(-(i % cols) * step, -(i // cols) * step, 0)); c.data.name = nm
            if 'lp' in c.data.attributes: c.data.attributes.remove(c.data.attributes['lp'])
            out.append(c)
        bpy.data.objects.remove(o); export('turm', out, anim=False)
