# Klänge wandeln (Blender bringt FFmpeg mit): ogg → mp3 mono, zugeschnitten; Musik → mp3 stereo.
#   blender -b -P blender/klang.py
import aud, os, sys, json, struct
import numpy as np
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); F = os.path.join(R, 'build', 'fremd'); O = os.path.join(R, 'client', 'public', 'a'); T = os.path.join(R, 'build', 'klang'); os.makedirs(O, exist_ok=True); os.makedirs(T, exist_ok=True)
find = {}
for d in ('kenney-rpg', 'cc0-100', 'cc0-rpg80'):
    for w, _, fs in os.walk(os.path.join(F, d)):
        for f in fs:
            if f.endswith('.ogg'): find.setdefault(d + '/' + f[:-4], os.path.join(w, f))
K, S, G = 'kenney-rpg/', 'cc0-100/', 'cc0-rpg80/'
PACK = {'hieb': [K + 'knifeSlice', K + 'knifeSlice2'], 'schwer': [G + 'blade_02', G + 'blade_03'], 'stoss': [K + 'drawKnife2', K + 'drawKnife3'], 'treffer': [S + 'hit_01', S + 'hit_02', S + 'hit_03'], 'krit': [K + 'chop', S + 'hit_04'], 'schuss': [G + 'item_wood_02', G + 'item_wood_03'], 'kanone': [S + 'slam_03'], 'knall': [S + 'explosion'], 'feuer': [G + 'spell_fire_01', G + 'spell_fire_04'], 'zauber': [G + 'spell_01', G + 'spell_02'],
        'muenze': [G + 'item_coins_01', G + 'item_coins_02', G + 'item_coins_03'], 'edel': [G + 'item_gem_01', G + 'item_gem_03'], 'kiste': [G + 'wood_01', S + 'wooden_01', S + 'wooden_02'], 'truhe': [S + 'wooded_box_open', G + 'chain_02'], 'stampf': [S + 'slam_01', S + 'slam_05'], 'tod': [G + 'creature_slime_01', G + 'creature_slime_02', G + 'creature_slime_03'], 'autsch': [S + 'plop_01', S + 'plop_02'], 'umfallen': [S + 'slam_02'],
        'rolle': [K + 'cloth1', K + 'cloth3'], 'bruell': [G + 'creature_roar_01', G + 'creature_roar_02', G + 'creature_roar_03'], 'gong': [S + 'gong_01', S + 'gong_02'], 'klick': [K + 'metalClick'], 'kauf': [K + 'handleCoins', K + 'handleCoins2'], 'blatt': [K + 'bookFlip1', K + 'bookFlip2'], 'schmiede': [K + 'metalPot1', K + 'metalPot2'], 'leder': [K + 'handleSmallLeather'], 'glocke': [S + 'bell_01', S + 'bell_02'], 'tor': [K + 'doorOpen_2'], 'schritt': [K + 'footstep02', K + 'footstep04', K + 'footstep06'], 'spuck': [S + 'spring_03', S + 'plop_02'], 'eis': [S + 'glass_02', S + 'glass_04']}
RATE = 44100; index, blob, used = {}, b'', []
for name, files in PACK.items():
    index[name] = []
    for i, f in enumerate(files):
        if f not in find: print('FEHLT', f); continue
        a = aud.Sound.file(find[f]).resample(RATE, 1).rechannel(1).data()[:, 0]; pk = np.abs(a).max() or 1; on = np.nonzero(np.abs(a) > pk * .02)[0]; a = a[max(0, on[0] - 60):min(len(a), on[-1] + 2000)][:int(RATE * 2.4)].copy(); a = a / pk * .85; n = min(1500, len(a) // 4); a[-n:] *= np.linspace(1, 0, n)
        p = os.path.join(T, f'{name}{i}.mp3'); aud.Sound.buffer(a.reshape(-1, 1).astype('f'), RATE).write(p, RATE, 1, aud.FORMAT_S16, aud.CONTAINER_MP3, aud.CODEC_MP3, 72000); b = open(p, 'rb').read(); index[name].append([len(blob), len(b)]); blob += b; used.append(f)
h = json.dumps(index).encode(); open(os.path.join(O, 'klang.bin'), 'wb').write(struct.pack('<I', len(h)) + h + blob); print('klang.bin', (len(h) + len(blob)) // 1024, 'KB', len(used), 'Klänge')
for s, d in (('great_labyrinth_bpm160_0', 'musik-keller'), ('heavy_dungeon_bpm160_0', 'musik-boss')):
    x = aud.Sound.file(os.path.join(F, 'musik', s + '.ogg')); p = os.path.join(O, d + '.mp3'); x.resample(RATE, 1).write(p, RATE, 2, aud.FORMAT_S16, aud.CONTAINER_MP3, aud.CODEC_MP3, 96000); print(d, os.path.getsize(p) // 1024, 'KB', x.length / x.specs[0], 's')
