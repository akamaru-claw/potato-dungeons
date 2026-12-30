# 27 Waffenfamilien und 12 Artefakte. Griff im Ursprung, Waffe zeigt nach +Z, Vorderseite -Y.
#   blender -b -P blender/waffen.py -- [vorschau|backen|icons]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import lib
from helden import obj
S_, C_, T_ = math.sin, math.cos, 2 * pi


def M():
    m = {}
    m['stahl'] = paint('w_stahl', '#c4d0e0', '#94a4ba', shade='#2a3050', rough=.22, metal=.85, edge=.8, edge_col='#ffffff', n_scale=8, bump=[('noise', 14, .3)], ao_dist=.1)
    m['eisen'] = paint('w_eisen', '#5c667c', '#424a60', shade='#10142a', rough=.35, metal=.75, edge=.8, edge_col='#b8c8e0', n_scale=8, bump=[('cells', 18, .4)], ao_dist=.1)
    m['gold'] = paint('w_gold', '#ffcc48', '#e09a30', shade='#5a2808', rough=.25, metal=.85, edge=.7, edge_col='#fff4c8', n_scale=8, ao_dist=.1)
    m['holz'] = paint('w_holz', '#b87844', '#8a5230', shade='#2c1410', rough=.6, edge=.5, n_scale=6, bump=[('grain', 50, .6)], ao_dist=.1)
    m['dunkel'] = paint('w_dunkel', '#6a4230', '#4a2c22', shade='#180c0c', rough=.6, edge=.4, n_scale=8, bump=[('grain', 50, .6)], ao_dist=.1)
    m['leder'] = paint('w_leder', '#8a4a3a', '#64302a', shade='#200c10', rough=.7, n_scale=9, stripes=(2, 95, '#4a221c', .6), bump=[('noise', 30, .3)], ao_dist=.08)
    m['rot'] = paint('w_rot', '#ec4634', '#c02a28', shade='#480a18', rough=.35, n_scale=6, edge=.4, ao_dist=.1); m['gruen'] = paint('w_gruen', '#7cc84a', '#4a9a3c', shade='#0e3a28', rough=.45, n_scale=6, edge=.3, ao_dist=.1)
    m['blau'] = paint('w_blau', '#4a9ae0', '#2c6cb8', shade='#0c1c4c', rough=.4, n_scale=6, edge=.4, ao_dist=.1); m['violett'] = paint('w_violett', '#a070e8', '#7044c0', shade='#200c50', rough=.4, n_scale=6, edge=.4, ao_dist=.1)
    m['erbse'] = paint('w_erbse', '#a4e05a', '#6cb83c', shade='#1c4a20', rough=.35, n_scale=8, ao_dist=.1); m['kart'] = paint('w_kart', '#e4b064', '#c48a42', shade='#4c2414', rough=.6, n_scale=8, spots=(22, .2, '#94582a', .8, .5), ao_dist=.1)
    m['creme'] = paint('w_creme', '#fff2d8', '#e4d0ac', shade='#6a4a4a', rough=.6, n_scale=8, ao_dist=.1); m['rosa'] = paint('w_rosa', '#ff9ab4', '#e8648c', shade='#5a1030', rough=.45, ao_dist=.1)
    for k, c in dict(feuer='#ffa02c', eis='#9aeaff', blitz='#c8f8ff', gift='#b4ff4a', sonne='#ffe25a', rune='#ffffff', heil='#8affa0', magenta='#ff7af0').items(): m['g_' + k] = paint('w_g_' + k, c, rough=.25, n_amt=.15, ao=0, glow=1.0)
    return m


def handle(p, m, L=.20, r=.022, mat='leder', knob='gold', z0=-.09):
    p.append(tube('griff', [(0, 0, z0), (0, 0, z0 + L)], [r, r * .92], m[mat], seg=10, n=6)); p.append(blob('knauf', (r * 1.55, r * 1.55, r * 1.3), (0, 0, z0 - .01), mat=m[knob], seg=10, rings=7))


def rune(p, m, z, y=-.02, s=.016, x=0): p.append(blob('rune', (s, .012, s * 1.4), (x, y, z), mat=m['g_rune'], seg=8, rings=6))


def blade(name, outline, mat, th=.022, loc=(0, 0, 0)):
    """Klinge aus Umriss (x = Schneide nach -Y): plate liegt in XZ, wird um Z gedreht, damit die Schneide nach vorn zeigt."""
    o = plate(name, outline, th, mat, .008); xform(o, rot=(0, 0, pi / 2)); xform(o, loc=loc); return o


# --- jede Funktion gibt eine Liste Teile zurück -------------------------------------
def messer(m):
    p = []; handle(p, m, .19); p.append(box('parier', (.03, .09, .03), (0, 0, .11), mat=m['gold'], bevel=.008)); p.append(blade('kl', [(.025, .12), (.075, .16), (.085, .36), (.06, .47), (-.03, .56), (-.03, .12)][::-1], m['stahl'])); rune(p, m, .2, -.0, .012, .014); return p
def sense(m):
    p = [tube('st', [(0, 0, -.30), (0, .02, .1), (0, 0, .52)], [.022, .024, .02], m['holz'], seg=10, n=10)]; o = [(.0, .0), (.16, .05), (.32, .02), (.44, -.10), (.48, -.22), (.38, -.12), (.26, -.06), (.12, -.05), (0, -.06)]
    k = blade('kl', o[::-1], m['stahl'], .02, (0, .02, .52)); p += [k, lathe('zw', [(.02, -.05), (.04, -.04), (.04, .04), (.02, .05)], m['gold'], 14, loc=(0, 0, .50))]; rune(p, m, .5, -.05, .014); return p
def kreisel(m):
    p = [lathe('nabe', [(0, .03), (.05, .03), (.07, .01), (.07, -.01), (.05, -.03), (0, -.03)], m['gold'], 16)]
    for i in range(6): o = plate('z%d' % i, [(-.05, .06), (.05, .06), (.09, .15), (.02, .24), (-.02, .13)], .018, m['stahl'], .006); xform(o, rot=(0, T_ * i / 6, 0)); xform(o, rot=(pi / 2, 0, 0)); p.append(o)
    p.append(blob('ru', .03, (0, 0, .03), mat=m['g_rune'], seg=10, rings=7)); return p
def pfanne(m):
    p = [tube('gr', [(0, 0, -.12), (0, 0, .24)], [.022, .026], m['dunkel'], seg=10, n=6)]; o = [lathe('pf', [(0, -.02), (.17, -.02), (.215, .015), (.23, .055), (.215, .055), (.195, .02), (.165, .0), (0, .0)], m['eisen'], 30)]
    for q in o: xform(q, rot=(pi / 2, 0, 0)); xform(q, loc=(0, 0, .46)); p.append(q)
    p.append(tube('st2', [(0, .0, .2), (0, .02, .27)], [.03, .034], m['eisen'], seg=8, n=3)); p.append(blob('ru', (.03, .012, .03), (0, -.0 + .025, .46), mat=m['g_rune'], seg=10, rings=6)); return p
def stampfer(m):
    p = [tube('gr', [(0, 0, -.16), (0, 0, .36)], [.026, .022], m['holz'], seg=10, n=6), box('quer', (.15, .035, .035), (0, 0, -.17), mat=m['holz'], bevel=.012)]
    for s in (-1, 1): p.append(tube('b%d' % s, [(0, 0, .34), (s * .10, 0, .39), (s * .11, 0, .52)], .018, m['stahl'], seg=8, n=8))
    pl = lathe('pl', [(0, .03), (.15, .028), (.165, .015), (.165, -.015), (.15, -.028), (0, -.03)], m['stahl'], 26, loc=(0, 0, .54)); p.append(pl)
    for i in range(7): a = T_ * i / 7; p.append(blob('l%d' % i, (.024, .024, .008), (S_(a) * .10, C_(a) * .10, .57), mat=m['eisen'], seg=8, rings=5))
    p.append(blob('ru', (.024, .024, .012), (0, 0, .572), mat=m['g_rune'], seg=8, rings=5)); return p
def hammer(m):
    p = [tube('gr', [(0, 0, -.22), (0, 0, .46)], [.024, .028], m['holz'], seg=10, n=6), box('ko', (.17, .34, .18), (0, -.02, .46), mat=m['eisen'], bevel=.03, seg=3), box('ba1', (.185, .045, .195), (0, -.13, .46), mat=m['gold'], bevel=.012), box('ba2', (.185, .045, .195), (0, .09, .46), mat=m['gold'], bevel=.012)]
    for s in (-1, 1): p.append(blob('ru%d' % s, (.012, .035, .04), (s * .088, -.02, .46), mat=m['g_rune'], seg=8, rings=6))
    return p
def gabel(m):
    p = []; handle(p, m, .24, .02); p.append(tube('hals', [(0, 0, .14), (0, 0, .34)], [.018, .022], m['stahl'], seg=9, n=5)); p.append(box('joch', (.16, .025, .04), (0, 0, .36), mat=m['stahl'], bevel=.012))
    for i in range(4): x = (i - 1.5) * .045; p.append(tube('z%d' % i, [(x, 0, .36), (x, -.008, .50), (x, 0, .60)], [.015, .013, .003], m['stahl'], seg=7, n=6))
    rune(p, m, .36, -.012, .014); return p
def speer(m):
    p = [tube('st', [(0, 0, -.42), (0, 0, .55)], [.018, .02], m['holz'], seg=9, n=6), blade('sp', [(-.055, .56), (0, .82), (.055, .56), (.02, .50), (-.02, .50)][::-1], m['stahl'], .024), lathe('ma', [(.02, -.04), (.034, -.03), (.034, .03), (.02, .04)], m['gold'], 12, loc=(0, 0, .52)), tube('wi', [(0, -.022, .40), (.02, 0, .42), (0, .022, .44), (-.02, 0, .46), (0, -.022, .48)], .009, m['rot'], seg=6, n=16)]
    for s in (-1, 1): p.append(leaf('fr%d' % s, .15, .05, m['rot'], bend=.4, rot=(pi, s * .4, 0), loc=(s * .01, 0, .47)))
    rune(p, m, .61, -.0, .012, .014); return p
def dreizack(m):
    p = [tube('st', [(0, 0, -.42), (0, 0, .42)], [.018, .021], m['blau'], seg=9, n=6), lathe('ma', [(.02, -.04), (.04, -.02), (.04, .02), (.02, .04)], m['gold'], 14, loc=(0, 0, .42)), tube('mi', [(0, 0, .42), (0, 0, .76)], [.02, .004], m['gold'], seg=8, n=5)]
    for s in (-1, 1): p.append(tube('z%d' % s, [(0, 0, .43), (s * .10, 0, .46), (s * .12, 0, .56), (s * .11, 0, .70)], [.018, .019, .017, .003], m['gold'], seg=8, n=10))
    rune(p, m, .47, -.03, .02); return p
def schleuder(m):
    p = [tube('st', [(0, 0, -.13), (0, 0, .13)], [.026, .028], m['holz'], seg=9, n=5)]
    for s in (-1, 1): p += [tube('g%d' % s, [(0, 0, .12), (s * .08, 0, .19), (s * .11, 0, .34)], [.027, .024, .022], m['holz'], seg=9, n=8), tube('b%d' % s, [(s * .11, 0, .31), (s * .06, .09, .30), (0, .13, .29)], .010, m['rot'], seg=6, n=7), lathe('w%d' % s, [(.02, -.015), (.03, 0), (.02, .015)], m['leder'], 10, loc=(s * .11, 0, .31))]
    p += [blob('ta', (.045, .02, .032), (0, .135, .29), mat=m['leder'], seg=10, rings=7), blob('ge', .036, (0, .115, .29), mat=m['erbse'], seg=12, rings=8)]; rune(p, m, .14, -.026, .016); return p
def rohr(m, L=.62, r=.055, mat='eisen', ring='gold', funnel=0, back=.18):
    """Geschütz: Lauf entlang +Z (zeigt beim Zielen nach vorn), Griff nach hinten unten."""
    p = [lathe('lauf', [(0, -back), (r * .9, -back), (r * 1.15, -back + .04), (r, -back + .08), (r * .92, L - .06), (r * (1.2 + funnel), L), (r * (1.0 + funnel), L + .012), (r * .7, L - .05), (0, L - .09)], m[mat], 22, loc=(0, -.07, 0))]
    for z in (-.02, L * .55): p.append(lathe('ri%d' % int(z * 100), [(r * .85, -.02), (r * 1.18, -.016), (r * 1.18, .016), (r * .85, .02)], m[ring], 20, loc=(0, -.07, z)))
    p.append(tube('griff', [(0, .0, -.03), (0, .03, -.02), (0, .07, -.05)], [.03, .03, .026], m['holz'], seg=9, n=5)); return p
def kanone(m):
    p = rohr(m, .48, .085, 'eisen', 'gold', .15); p += [blob('ku', (.05, .05, .045), (0, -.07, .45), mat=m['kart'], seg=12, rings=8), tube('lu', [(0, -.14, -.12), (.02, -.18, -.16), (0, -.2, -.22)], [.012, .010, .008], m['creme'], seg=6, n=6), blob('gl', .02, (0, -.2, -.23), mat=m['g_feuer'], seg=8, rings=6)]; rune(p, m, .12, -.155, .022); return p
def schrot(m):
    p = []
    for s in (-1, 1): p.append(lathe('l%d' % s, [(0, -.10), (.036, -.10), (.034, .46), (.044, .48), (.03, .49), (.024, .44), (0, .42)], m['stahl'], 16, loc=(s * .038, -.07, 0)))
    p += [box('sch', (.12, .09, .2), (0, -.055, -.02), mat=m['holz'], bevel=.02), tube('ko', [(0, -.04, -.10), (0, .02, -.20), (0, .05, -.32)], [.04, .045, .055], m['holz'], seg=10, n=6), box('ba', (.13, .06, .035), (0, -.075, .24), mat=m['gold'], bevel=.01)]; rune(p, m, .02, -.105, .02); return p
def mg(m):
    p = rohr(m, .50, .034, 'blau', 'gold'); p += [lathe('tr', [(0, .05), (.09, .05), (.10, .03), (.10, -.03), (.09, -.05), (0, -.05)], m['gruen'], 20, loc=(0, .05, .10), rot=(0, pi / 2, 0))]
    for i in range(7): a = T_ * i / 7; p.append(blob('e%d' % i, .026, (.055, .05 + S_(a) * .062, .10 + C_(a) * .062), mat=m['erbse'], seg=9, rings=7))
    p.append(box('gk', (.075, .09, .20), (0, -.05, .04), mat=m['blau'], bevel=.018)); rune(p, m, .04, -.098, .018); return p
def armbrust(m):
    p = [box('sch', (.05, .06, .52), (0, -.05, .12), mat=m['holz'], bevel=.014), tube('bo', [(-.26, 0, .18), (-.17, -.03, .29), (0, -.05, .34), (.17, -.03, .29), (.26, 0, .18)], [.012, .022, .03, .022, .012], m['stahl'], seg=9, n=20), tube('se', [(-.26, 0, .18), (0, -.03, .06), (.26, 0, .18)], .006, m['creme'], seg=5, n=8), tube('bz', [(0, -.09, .04), (0, -.09, .46)], .010, m['dunkel'], seg=7, n=4), blade('sp', [(-.025, .45), (0, .54), (.025, .45)][::-1], m['stahl'], .02, (0, -.09, 0))]
    for s in (-1, 1): p.append(leaf('f%d' % s, .10, .04, m['rot'], bend=.1, loc=(s * .012, -.09, .02), rot=(0, 0, s * .8)))
    rune(p, m, .30, -.083, .016); return p
def boomerang(m):
    o = [(-.03, -.16), (.05, -.14), (.10, .10), (.10, .16), (.16, .18), (.36, .16), (.38, .22), (.14, .28), (.02, .26), (-.02, .16)]; k = plate('b', o[::-1], .035, m['holz'], .013, loc=(-.06, 0, .02)); p = [k]
    for x, z, r in ((.0, -.06, -.1), (.26, .24, -1.45)): p.append(box('st%d' % int(x * 10), (.10, .042, .03), (x - .035, 0, z), (0, r, 0), m['rot'], .006))
    p.append(blob('ru', (.025, .022, .025), (.02, 0, .22), mat=m['g_rune'], seg=9, rings=6)); return p
def chili(m):
    q = [(0, 0, -.12), (0, -.02, .08), (.03, -.05, .28), (.02, -.14, .44), (-.02, -.24, .50)]; p = [tube('sch', q, [.05, .085, .078, .045, .008], m['rot'], seg=14, n=18), tube('sti', [(0, 0, -.12), (.01, .01, -.19), (.04, .03, -.24)], [.03, .018, .014], m['gruen'], seg=8, n=6), lathe('ke', [(.02, .03), (.058, .0), (.075, -.05), (.05, -.02), (.02, .01)], m['gruen'], 12, loc=(0, 0, -.10), rot=(pi, 0, 0))]
    for i, (z, y) in enumerate([(.10, -.10), (.24, -.128), (.36, -.155)]): p.append(blob('gl%d' % i, (.022, .014, .03), (0, y, z), mat=m['g_feuer'], seg=8, rings=6))
    return p
def flammen(m):
    p = rohr(m, .44, .05, 'rot', 'gold', .5); p += [lathe('ta', [(0, .14), (.05, .13), (.065, .08), (.065, -.08), (.05, -.13), (0, -.14)], m['stahl'], 18, loc=(.0, .06, .06)), blob('fl', (.045, .045, .06), (0, -.07, .46), mat=m['g_feuer'], seg=10, rings=8), tube('sl', [(0, .06, .20), (.05, 0, .28), (0, -.03, .26)], .013, m['dunkel'], seg=7, n=8)]; return p
def frostbeutel(m):
    p = [tube('st', [(0, 0, -.26), (0, 0, .30)], [.019, .022], m['blau'], seg=9, n=6)]
    for i, (a, t, l) in enumerate([(0, 0, .22), (.4, .55, .15), (2.4, .6, .16), (4.4, .6, .14)]): o = sharpen(lathe('kr%d' % i, [(0, l), (.045, l * .7), (.05, l * .2), (0, 0)], m['g_eis'], 6), 10); xform(o, rot=(t, 0, a)); xform(o, loc=(0, 0, .31)); p.append(o)
    for i in range(4): a = T_ * i / 4 + .6; p.append(tube('kl%d' % i, [(0, 0, .27), (S_(a) * .07, C_(a) * .07, .32), (S_(a) * .065, C_(a) * .065, .40)], [.016, .014, .005], m['stahl'], seg=7, n=6))
    return p
def gewitter(m):
    p = [tube('wu', [(0, 0, -.28), (.02, .01, -.05), (-.015, 0, .16), (.01, 0, .32)], [.018, .026, .024, .03], m['dunkel'], seg=9, n=12)]
    for i in range(3): a = T_ * i / 3; p.append(tube('as%d' % i, [(0, 0, .28), (S_(a) * .10, C_(a) * .10, .38), (S_(a) * .09, C_(a) * .09, .50), (S_(a) * .02, C_(a) * .02, .57)], [.024, .02, .015, .004], m['dunkel'], seg=8, n=10))
    p += [blob('ku', .065, (0, 0, .43), mat=m['g_blitz'], seg=14, rings=10)]; return p
def gift(m):
    p = [lathe('fl', [(0, -.16), (.085, -.16), (.10, -.12), (.10, .02), (.05, .10), (.035, .14), (0, .14)], m['g_gift'], 20), lathe('et', [(.1005, -.10), (.106, -.09), (.106, -.01), (.1005, 0)], m['creme'], 20), box('kopf', (.06, .12, .06), (0, -.02, .19), mat=m['violett'], bevel=.014), tube('du', [(0, -.08, .20), (0, -.14, .20)], [.02, .026], m['gold'], seg=9, n=3), tube('he', [(0, .02, .17), (0, -.06, .13), (0, -.07, .07)], [.014, .013, .01], m['violett'], seg=7, n=6)]
    for s in (-1, 1): p.append(blob('to%d' % s, (.014, .008, .016), (s * .025, -.108, -.045), mat=m['dunkel'], seg=7, rings=5))
    return p
def sonne(m):
    p = [tube('st', [(0, 0, -.28), (0, 0, .28)], [.02, .022], m['gold'], seg=10, n=6), blob('so', .085, (0, 0, .42), mat=m['g_sonne'], seg=18, rings=12)]
    for i in range(10): a = T_ * i / 10; o = plate('st%d' % i, [(-.028, .11), (.028, .11), (0, .20 if i % 2 else .16)], .016, m['gold'], .005); xform(o, rot=(0, a, 0)); xform(o, loc=(0, 0, .42)); p.append(o)
    p.append(tube('ri', [(S_(a) * .11, 0, .42 + C_(a) * .11) for a in [T_ * i / 14 for i in range(14)]], .013, m['gold'], seg=7, n=32, closed=True)); return p
def schluessel(m):
    o = [(-.028, -.20), (.028, -.20), (.026, .24), (.085, .30), (.095, .42), (.045, .46), (.04, .36), (-.04, .36), (-.045, .46), (-.095, .42), (-.085, .30), (-.026, .24)]; p = [plate('s', o[::-1], .04, m['stahl'], .012), tube('gr', [(0, 0, -.14), (0, 0, .08)], .034, m['rot'], seg=10, n=5), lathe('ri', [(.02, -.02), (.05, 0), (.02, .02)], m['stahl'], 12, loc=(0, 0, -.2), rot=(pi / 2, 0, 0))]; rune(p, m, .29, -.022, .018); return p
def mine(m):
    p = [blob('k', (.13, .13, .10), (0, 0, .06), mat=m['kart'], seg=20, rings=13, fn=lumpy(.1, 2)), lathe('ri', [(.12, -.018), (.145, -.012), (.145, .012), (.12, .018)], m['eisen'], 24, loc=(0, 0, .06)), blob('kn', (.035, .035, .025), (0, 0, .16), mat=m['g_feuer'], seg=10, rings=7)]
    for i in range(6): a = T_ * i / 6; p.append(tube('za%d' % i, [(S_(a) * .13, C_(a) * .13, .06), (S_(a) * .19, C_(a) * .19, .07)], [.02, .008], m['eisen'], seg=7, n=3))
    return p
def turm(m):
    p = [lathe('so', [(0, .02), (.13, .02), (.15, .0), (.15, -.04), (0, -.04)], m['holz'], 18), tube('sa', [(0, 0, .0), (0, 0, .14)], [.04, .03], m['eisen'], seg=10, n=4), blob('ko', (.09, .10, .085), (0, 0, .21), mat=m['gruen'], seg=16, rings=11), tube('la', [(0, -.07, .22), (0, -.24, .23)], [.04, .034], m['gruen'], seg=11, n=4), blob('er', .034, (0, -.24, .23), mat=m['erbse'], seg=10, rings=7), blob('ru', (.014, .03, .03), (.088, -.01, .22), mat=m['g_rune'], seg=8, rings=6)]; return p
def rankenpeitsche(m):
    p = []; handle(p, m, .17); q = [(0, 0, .08), (0, -.05, .22), (0, .03, .36), (0, -.08, .46), (0, -.22, .44), (0, -.27, .32), (0, -.18, .28)]; p.append(tube('ra', q, [.03, .028, .025, .022, .018, .013, .006], m['gruen'], seg=9, n=26)); C = catmull(q, 12)
    for i in range(2, 12, 2): p.append(tube('do%d' % i, [C[i], C[i] + Vector((.045 * (1 if i % 4 else -1), 0, .02))], [.012, .002], m['creme'], seg=6, n=3))
    for i in (3, 7): p.append(leaf('bl%d' % i, .12, .07, m['gruen'], rot=(.4, .9 * (1 if i == 3 else -1), 0), loc=C[i]))
    return p
def dornen(m):
    p = [tube('kr', [(S_(a) * .13, C_(a) * .13, .02 * S_(3 * a)) for a in [T_ * i / 12 for i in range(12)]], .026, m['gruen'], seg=9, n=32, closed=True)]
    for i in range(9): a = T_ * i / 9; d = Vector((S_(a), C_(a), .15 * (-1) ** i)); p.append(tube('d%d' % i, [d * .13, d * .24], [.026, .002], m['creme'], seg=7, n=3))
    p.append(blob('ru', .04, (0, 0, 0), mat=m['g_heil'], seg=10, rings=7)); return p
def heilpilz(m):
    p = [tube('fu', [(0, 0, -.18), (.01, 0, .04), (0, 0, .22)], [.04, .034, .045], m['creme'], seg=12, n=8), lathe('hu', [(0, .19), (.09, .175), (.16, .11), (.185, .02), (.17, -.005), (.06, .03), (0, .03)], m['rot'], 24, loc=(0, 0, .20))]
    for i, (a, t) in enumerate([(0, 0), (.6, .75), (2.0, .85), (3.3, .7), (4.5, .85), (5.5, 1.1)]): p.append(blob('p%d' % i, (.032, .032, .014), (S_(a) * S_(t) * .185, C_(a) * S_(t) * .185, .20 + .19 * C_(t) ** .9), up_rot((S_(a) * S_(t), C_(a) * S_(t), C_(t))), m['g_heil'], 9, 6))
    return p


WEAPONS = dict(messer=messer, sense=sense, kreisel=kreisel, pfanne=pfanne, stampfer=stampfer, hammer=hammer, gabel=gabel, speer=speer, dreizack=dreizack, schleuder=schleuder, kanone=kanone, schrot=schrot, mg=mg, armbrust=armbrust, boomerang=boomerang, chili=chili, flammen=flammen,
               frostbeutel=frostbeutel, gewitter=gewitter, gift=gift, sonne=sonne, schluessel=schluessel, mine=mine, turm=turm, rankenpeitsche=rankenpeitsche, dornen=dornen, heilpilz=heilpilz)


# --- Artefakte (Symbole, einige auch im Spiel) ------------------------------------------
def a_heiltotem(m):
    p = [box('f', (.22, .22, .06), (0, 0, .03), mat=m['holz'], bevel=.02)]
    for i, (w, mat) in enumerate(((.18, 'holz'), (.16, 'gruen'), (.18, 'holz'))): p.append(lathe('k%d' % i, [(0, 0), (w * .5, 0), (w * .62, .04), (w * .62, .12), (w * .5, .16), (0, .16)], m[mat], 14, loc=(0, 0, .06 + i * .16)))
    for s in (-1, 1): p += [blob('au%d' % s, (.028, .02, .034), (s * .045, -.108, .30), mat=m['g_heil'], seg=9, rings=7), leaf('fl%d' % s, .22, .11, m['gruen'], bend=.4, rot=(0, s * 1.1, 0), loc=(s * .08, 0, .46))]
    p += [box('mu', (.09, .03, .025), (0, -.105, .235), mat=m['dunkel'], bevel=.008), blob('kr', (.05, .05, .07), (0, 0, .61), mat=m['g_heil'], seg=10, rings=8)]; return p
def a_feuerwerk(m):
    p = [lathe('ra', [(0, -.14), (.075, -.14), (.08, .16), (0, .16)], m['rot'], 20), lathe('sp', [(0, .16), (.10, 0), (0, .0)], m['gold'], 20, loc=(0, 0, .16)), tube('st', [(0, .08, -.42), (0, .08, .1)], .014, m['holz'], seg=7, n=4), blob('fl', (.05, .05, .09), (0, 0, -.20), mat=m['g_feuer'], seg=10, rings=8)]
    for z in (-.08, .1): p.append(lathe('b%d' % int(z * 100), [(.075, -.02), (.086, -.016), (.086, .016), (.075, .02)], m['creme'], 20, loc=(0, 0, z)))
    for i in range(3): a = T_ * i / 3; o = plate('fi%d' % i, [(.07, -.15), (.17, -.20), (.15, -.08), (.07, .0)], .016, m['gold'], .005); xform(o, rot=(0, 0, a)); p.append(o)
    return p
def a_eisnebel(m):
    p = []
    for i in range(6):
        a = T_ * i / 6; d = lambda r, da=0: (S_(a + da) * r, 0, C_(a + da) * r); p.append(tube('ar%d' % i, [d(0), d(.28)], [.026, .018], m['g_eis'], seg=6, n=3))
        for s in (-1, 1): q = Vector(d(.17)); p.append(tube('az%d%d' % (i, s), [q, q + Vector(d(.11, s * .8))], [.018, .010], m['g_eis'], seg=6, n=3))
    p.append(sharpen(blob('mi', .06, mat=m['blau'], seg=6, rings=5), 5)); return p
def a_donnerpilz(m):
    p = heilpilz({**m, 'rot': m['violett'], 'g_heil': m['g_blitz']}); p.append(plate('bl', [(-.02, .30), (.09, .30), (.04, .16), (.10, .16), (-.05, -.10), (-.0, .08), (-.07, .08)][::-1], .035, m['g_sonne'], .008, loc=(.12, -.14, -.04))); return p
def a_horn(m):
    q = [(-.20, 0, .20), (-.16, 0, .0), (0, 0, -.12), (.17, 0, -.04), (.22, 0, .16)]; p = [tube('ho', q, [.018, .04, .065, .09, .115], m['creme'], seg=16, n=18, cap=False), lathe('ra', [(.09, -.02), (.125, -.01), (.13, .02), (.10, .025), (.08, -.0), (0, -.03)], m['gold'], 22, loc=q[-1], rot=(0, .15, 0)), blob('mu', (.03, .03, .035), q[0], mat=m['gold'], seg=9, rings=7), blob('inn', (.09, .09, .02), q[-1], mat=m['dunkel'], seg=14, rings=5)]
    for t in (4, 9): c = catmull(q, 14)[t]; n = (catmull(q, 14)[t + 1] - c).normalized(); p.append(lathe('b%d' % t, [(.05 + t * .003, -.015), (.062 + t * .0035, 0), (.05 + t * .003, .015)], m['gold'], 18, loc=c, rot=up_rot(n)))
    return p
def a_schleier(m):
    p = []; vs, f = [], []; n, R = 26, 12
    for i in range(R + 1):
        t = i / R
        for j in range(n): a = T_ * j / n; r = .20 * (S_(min(1, t * 1.6) * pi / 2) ** .7) * (1 + .12 * S_(a * 5) * t); vs.append(Vector((S_(a) * r, -C_(a) * r, .30 - .10 * (1 - C_(min(1, t * 1.6) * pi / 2)) - .42 * max(0, t - .25) + .03 * S_(a * 5) * t)))
    for i in range(R):
        for j in range(n): a = i * n + j; b = i * n + (j + 1) % n; f.append((a, a + n, b + n, b))
    o = obj('tuch', vs, f, m['violett']); k = o.modifiers.new('d', 'SOLIDIFY'); k.thickness = .015; apply(o); p.append(o)
    for s in (-1, 1): p.append(blob('au%d' % s, (.03, .02, .022), (s * .06, -.175, .17), (0, s * .3, 0), m['g_magenta'], 9, 7))
    p.append(blob('sch', (.12, .03, .09), (0, -.155, .165), mat=m['dunkel'], seg=16, rings=8)); return p
def a_wutguertel(m):
    p = [tube('gu', [(S_(a) * .24, -C_(a) * .17, .02 * S_(2 * a)) for a in [T_ * i / 20 for i in range(20)]], .055, m['leder'], seg=9, n=44, closed=True, flat=.32, flat_axis=(1, 0, 0)), lathe('sc', [(0, .03), (.09, .03), (.115, .01), (.115, -.02), (0, -.02)], m['gold'], 22, loc=(0, -.19, 0), rot=(pi / 2, 0, 0)), sharpen(blob('st', (.055, .03, .055), (0, -.225, 0), mat=m['g_feuer'], seg=8, rings=5), 5)]
    for i in range(6): a = .7 + i * .75; p.append(blob('n%d' % i, .018, (S_(a) * .262, -C_(a) * .19, 0), mat=m['gold'], seg=7, rings=5))
    return p
def a_wurzelfalle(m):
    p = [blob('er', (.20, .20, .05), (0, 0, .0), mat=m['dunkel'], seg=16, rings=7, fn=lumpy(.3, 3))]
    for i in range(6): a = T_ * i / 6; d = Vector((S_(a), C_(a), 0)); p.append(tube('w%d' % i, [d * .16, d * .24 + Vector((0, 0, .12)), d * .15 + Vector((0, 0, .27)), d * .03 + Vector((0, 0, .30))], [.038, .034, .024, .004], m['gruen'], seg=8, n=11))
    p.append(blob('ke', .05, (0, 0, .11), mat=m['g_gift'], seg=10, rings=8)); return p
def a_knollenbombe(m):
    p = [blob('ko', (.17, .16, .17), mat=m['kart'], seg=22, rings=15, fn=lumpy(.12, 1.8, 3)), lathe('ka', [(0, .05), (.045, .05), (.055, 0), (.0, -.01)], m['eisen'], 14, loc=(0, 0, .165)), tube('zu', [(0, 0, .20), (.02, 0, .27), (.08, 0, .30)], .014, m['creme'], seg=7, n=7), blob('fu', (.034, .034, .034), (.09, 0, .305), mat=m['g_feuer'], seg=8, rings=6, fn=lumpy(.4, 4)), tube('b', [(-.16, -.05, .02), (0, -.17, .0), (.16, -.05, .02)], .016, m['rot'], seg=7, n=12)]
    return p
def a_zeitsand(m):
    p = [lathe('gl', [(0, -.17), (.10, -.17), (.11, -.12), (.03, 0), (.11, .12), (.10, .17), (0, .17)], m['g_sonne'], 20)]
    for z in (-.19, .19): p.append(lathe('d%d' % int(z * 100), [(0, .022), (.13, .022), (.145, .0), (.13, -.022), (0, -.022)], m['holz'], 20, loc=(0, 0, z)))
    for i in range(3): a = T_ * i / 3; p.append(tube('s%d' % i, [(S_(a) * .125, C_(a) * .125, -.19), (S_(a) * .125, C_(a) * .125, .19)], .013, m['gold'], seg=7, n=3))
    return p
def a_seelenheiler(m):
    hz = [(.20 * S_(a) ** 3, .20 * (13 * C_(a) - 5 * C_(2 * a) - 2 * C_(3 * a) - C_(4 * a)) / 16) for a in [T_ * i / 30 for i in range(30)]]; p = [plate('he', hz, .11, m['g_magenta'], .035, seg=3)]
    p.append(tube('ri', [(S_(a) * .26, C_(a) * .10, .04 * S_(a)) for a in [T_ * i / 16 for i in range(16)]], .014, m['gold'], seg=7, n=36, closed=True)); return p
def a_bohnenkanone(m):
    p = kanone({**m, 'eisen': m['gruen'], 'kart': m['erbse']}); return p


ARTS = dict(heiltotem=a_heiltotem, feuerwerk=a_feuerwerk, eisnebel=a_eisnebel, donnerpilz=a_donnerpilz, horn=a_horn, schleier=a_schleier, wutguertel=a_wutguertel, wurzelfalle=a_wurzelfalle, knollenbombe=a_knollenbombe, zeitsand=a_zeitsand, seelenheiler=a_seelenheiler, bohnenkanone=a_bohnenkanone)


def grid(objs, dx=1.4, cols=8):
    for i, o in enumerate(objs): o.location = ((i % cols) * dx, 0, -(i // cols) * dx)


if __name__ == '__main__':
    a = args(); mode = a[0] if a else 'vorschau'; reset(); lib.DET = .8; m = M(); objs = []
    items = [('w_' + k, f) for k, f in WEAPONS.items()] + [('a_' + k, f) for k, f in ARTS.items()]
    if len(a) > 1: items = [i for i in items if i[0] in a[1].split(',')]
    for i, (k, f) in enumerate(items):
        o = join(f(m), k); xform(o, loc=((i % 8) * 1.5, 0, -(i // 8) * 1.5)); o['nr'] = i; objs.append(o)
    print('DREIECKE', sum(tris(o) for o in objs), {o.name: tris(o) for o in objs}, flush=True)
    if mode == 'vorschau':
        studio(1200, 10, '#5a6484'); bpy.data.objects['Boden'].hide_render = True; bpy.context.scene.render.resolution_y = 780
        c = bpy.data.objects['Kam']; c.data.type = 'ORTHO'; c.data.ortho_scale = 12; c.location = (5.2, -14, -2.3); c.rotation_euler = (math.radians(76), 0, math.radians(0)); c.location.z = .9
        for o in objs: ctr = Vector((o['nr'] % 8 * 1.5, 0, -(o['nr'] // 8) * 1.5)); o.data.transform(Matrix.Translation(ctr) @ Matrix.Rotation(-.5, 4, 'Z') @ Matrix.Rotation(.45, 4, 'Y') @ Matrix.Scale(1.45, 4) @ Matrix.Translation(-ctr))
        render(os.path.join(PREV, 'waffen.png'))
    if mode == 'icons':
        d = os.path.join(ROOT, 'build', 'icons'); os.makedirs(d, exist_ok=True); studio(192, 24, '#8a90b0'); s = bpy.context.scene; s.render.film_transparent = True; s.render.image_settings.color_mode = 'RGBA'; bpy.data.objects['Boden'].hide_render = True
        bpy.data.objects['Licht1'].data.energy = 4.6; c = bpy.data.objects['Kam']; c.data.type = 'ORTHO'
        for o in objs:
            for q in objs: q.hide_render = q is not o
            ctr = Vector((o['nr'] % 8 * 1.5, 0, -(o['nr'] // 8) * 1.5)); tilt = .75 if o.name.startswith('w_') and o.name[2:] not in ('kreisel', 'mine', 'turm', 'dornen') else .12
            o.data.transform(Matrix.Rotation(-.55, 4, 'Z') @ Matrix.Rotation(tilt, 4, 'Y') @ Matrix.Translation(-ctr))
            if o.name in ('w_kreisel', 'w_dornen'): o.data.transform(Matrix.Rotation(1.0, 4, 'X'))
            co = np.array([v.co[:] for v in o.data.vertices]); e = math.radians(18); up = co[:, 2] * math.cos(e) + co[:, 1] * math.sin(e); x0, x1, z0, z1 = co[:, 0].min(), co[:, 0].max(), up.min(), up.max()
            sc = max(x1 - x0, z1 - z0) * 1.10; c.data.ortho_scale = sc; cx, cu = (x0 + x1) / 2, (z0 + z1) / 2
            d_ = Vector((0, -math.cos(e), math.sin(e))); upv = Vector((0, math.sin(e), math.cos(e))); c.location = Vector((cx, 0, 0)) + upv * cu + d_ * 6; c.rotation_euler = (-d_).to_track_quat('-Z', 'Y').to_euler()
            render(os.path.join(d, o.name + '.png'))
        print('ICONS', len(objs))
    if mode == 'backen':
        info = {o.name: o['nr'] for o in objs}; n0 = {o.name: len(o.data.vertices) for o in objs}
        for o in objs:
            g = o.vertex_groups.new(name=o.name); g.add(range(len(o.data.vertices)), 1, 'REPLACE')
        o = join(objs, 'waffen'); unwrap(o, .003); studio(300); bake(o, 'waffen', 1024, 10)
        bpy.context.view_layer.objects.active = o; out = []; names = [g.name for g in o.vertex_groups]
        for g, nm in enumerate(names):
            c = copy(o, nm); bm = bmesh.new(); bm.from_mesh(c.data); dl = bm.verts.layers.deform.active; bmesh.ops.delete(bm, geom=[v for v in bm.verts if g not in v[dl]], context='VERTS'); bm.to_mesh(c.data); bm.free(); c.vertex_groups.clear(); i = info[nm]
            xform(c, loc=(-(i % 8) * 1.5, 0, (i // 8) * 1.5)); c.data.name = nm; out.append(c)
        bpy.data.objects.remove(o); export('waffen', out, anim=False)
