"""A 2Connect szereplői: a szerelő, négy járókelő, a Glincs és a rendőr kockás (4 cm-es voxel) modellje, 27 csontos Mixamo-csontvázzal.

Futtatás (a projekt gyökeréből):  python tools/model-pipeline/figures.py
Eredmény: public/models/<név>.glb – T-póz, Y felfelé, előre +Z, a talp y = 0-n, méterben.
A GLB-ket ne szerkeszd kézzel: itt írd át a figurát, és generáld újra.
"""
import os
import sys

import numpy as np
from pygltflib import Material, PbrMetallicRoughness

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import rig as RG  # noqa: E402
from voxel import S, box, bone_at, center, greedy, srgb  # noqa: E402

OUT = os.path.join(HERE, '..', '..', 'public', 'models')
DARK = 0x2b2b2b

# n: magasság kockában (a fejtető / sisak teteje); tw: a törzs fél szélessége; zd: a törzs fél mélysége; lw: egy láb szélessége;
# aw: a kar vastagsága (T-pózban a kockarétegek száma)
FIGURES = {
    'szerelo': dict(n=45, tw=4, zd=3, lw=4, aw=4, skin=0xe5ab82, shirt=0x5b6470, vest=0xff8126, stripe=0xf4ffbf, pants=0x203654,
                    shoes=DARK, helmet=0xffcc34, sleeve=99),
    'jarokelo1': dict(n=40, tw=4, zd=3, lw=3, aw=3, skin=0xf4bf91, shirt=0xd84350, pants=0x3d405b, shoes=0x5e503f, hair=0x543b32, long=True, sleeve=4),
    'jarokelo2': dict(n=42, tw=4, zd=3, lw=4, aw=4, skin=0xc98d68, shirt=0x697ada, pants=0x6b705c, shoes=DARK, hair=0x292c33, sleeve=5),
    'jarokelo3': dict(n=44, tw=5, zd=3, lw=4, aw=4, skin=0x9c6a4d, shirt=0xffb536, pants=0x264653, shoes=DARK, hair=0x71533c, sleeve=6),
    'jarokelo4': dict(n=47, tw=4, zd=3, lw=4, aw=3, skin=0xe7b08c, shirt=0x07a695, pants=0x22223b, shoes=0x1d3557, hair=0x342b28, sleeve=99),
    # Glincs Titkos Akciója: saját tervezésű zöld, szőrös Glincs (piros sapka, csíkos sál, pocak) és egyenruhás rendőr
    'glincs': dict(n=49, tw=4, zd=3, lw=3, aw=3, skin=0x7ccb4f, shirt=0x55a83a, pants=0x4b9a33, shoes=0xb3202c, hair=0x55a83a, sleeve=99,
                   fur=0x3f862b, belly=0x8fd65f, hat=0xc4202c, trim=0xf6f3ee, eyes=0xffe14a),
    'rendor': dict(n=46, tw=4, zd=3, lw=4, aw=4, skin=0xe5ab82, shirt=0x2d4a8f, pants=0x1b2746, shoes=DARK, hair=0x1b2746, sleeve=99,
                   cap=0x1b2746, badge=0xffd23a, belt=0xf2f2f2),
}


def landmarks(f):
    """a csonthatárok kockaindexben (y: a határ alatti utolsó réteg + 1 = a határ indexe)"""
    n = f['n']
    L = dict(ankle=2, knee=round(0.28 * n), hip=round(0.47 * n), spineTop=round(0.62 * n), spine1Top=round(0.70 * n), neck=round(0.815 * n))
    L['hipsTop'] = L['hip'] + 2; L['head'] = L['neck'] + 1; L['armTop'] = L['neck']; L['armBot'] = L['neck'] - f.get('aw', 3)
    L['arm'] = round(0.36 * n)            # a kar hossza kockában, ujjhegyig
    return L


def body(f):
    L = landmarks(f); n, tw, zd, lw = f['n'], f['tw'], f['zd'], f['lw']
    col = {k: srgb(v) for k, v in f.items() if isinstance(v, int) and k not in ('n', 'tw', 'zd', 'lw', 'aw', 'sleeve')}
    vox = {}
    top = n - 1                                                         # a legfelső kockaréteg
    # lábak és cipő (a cipő orra előre, +Z)
    for s in (1, -1):
        i0, i1 = sorted((s * 1, s * lw))
        box(vox, i0, i1, L['ankle'], L['hip'] - 1, -1, 1, col['pants'])
        box(vox, i0, i1, 0, L['ankle'] - 1, -1, 3, col['shoes'])
    # csípő (nadrág), törzs (ing vagy mellény)
    box(vox, -tw, tw, L['hip'], L['hipsTop'] - 1, -zd, zd, col['pants'])
    box(vox, -tw, tw, L['hipsTop'], L['neck'] - 1, -zd, zd, col.get('vest', col['shirt']))
    if 'stripe' in col:                                                 # fényvisszaverő csík körbe a mellényen
        box(vox, -tw, tw, L['spineTop'], L['spineTop'], -zd, zd, col['stripe'])
        box(vox, -tw + 1, tw - 1, L['neck'] - 1, L['neck'] - 1, -zd, zd, col['shirt'])   # gallér: az ing a vállnál
    # karok T-pózban (±X), az alsó rész bőr, a kéz 2 kocka
    for s in (1, -1):
        for t in range(L['arm']):
            c = col['shirt'] if t < f['sleeve'] and t < L['arm'] - 2 else col['skin']
            box(vox, s * (tw + 1 + t), s * (tw + 1 + t), L['armBot'], L['armTop'] - 1, -1, 1, c)
    # nyak és fej
    box(vox, -1, 1, L['neck'], L['head'] - 1, -1, 1, col['skin'])
    box(vox, -2, 2, L['head'], top, -2, 2, col['skin'])
    ey = L['head'] + 3
    for i in (-1, 1): vox[(i, ey, 2)] = srgb(0x1c1c22)                  # szem
    if 'helmet' in col:                                                 # sisak: kupola és körbefutó perem
        box(vox, -2, 2, top - 1, top, -2, 2, col['helmet'])
        box(vox, -3, 3, top - 2, top - 2, -3, 3, col['helmet'])
    else:                                                               # haj: fejtető, tarkó, oldalt a fül fölött
        box(vox, -2, 2, top, top, -2, 2, col['hair'])
        box(vox, -2, 2, L['head'] + (1 if f.get('long') else 3), top, -2, -2, col['hair'])
        for i in (-2, 2): box(vox, i, i, top - 2, top, -2, 0, col['hair'])
        if f.get('long'):                                               # hosszú haj a tarkón, a vállig
            box(vox, -2, 2, L['neck'], L['head'], -3, -3, col['hair'])
    if 'fur' in col: glincs(vox, col, L, tw, zd, lw, top, ey)
    if 'cap' in col: police(vox, col, L, tw, zd, top)
    # a csonthatárok méterben (a petike rig.skeleton / bone_at kulcsai)
    c = dict(ankle=L['ankle'] * S, knee=L['knee'] * S, hip=L['hip'] * S, hipsTop=L['hipsTop'] * S, spineTop=L['spineTop'] * S,
             spine1Top=L['spine1Top'] * S, neck=L['neck'] * S, head=L['head'] * S, top=n * S,
             armTop=L['armTop'] * S, armBot=L['armBot'] * S, armW=f.get('aw', 3) * S, armY=(L['armTop'] + L['armBot']) / 2 * S,
             shoulderX=(tw + 0.5) * S, tip=(tw + L['arm'] + 0.5) * S, legInner=0.5 * S, legX=(1 + lw) / 2 * S, toeZ=3.5 * S)
    c['wrist'] = c['tip'] - 2 * S
    c['elbow'] = (tw + 0.5 + round((L['arm'] - 2) / 2)) * S
    return vox, c


def glincs(vox, col, L, tw, zd, lw, top, ey):
    """sötétebb szőrcsomók, világos pocak, sárga szem, sál és hátrabillenő bojtos sapka"""
    for (x, y, z), c in list(vox.items()):                              # szőr: szabályos, de szórt minta
        if c in (col['shirt'], col['pants']) and (x * 7 + y * 5 + z * 3) % 11 < 2: vox[(x, y, z)] = col['fur']
    box(vox, -3, 3, L['hipsTop'], L['spine1Top'] - 1, zd + 1, zd + 1, col['belly'])          # pocak
    for y in range(L['neck'] - 2, L['neck']):                           # piros-fehér csíkos sál
        for x in range(-tw, tw + 1):
            for z in range(-zd, zd + 1):
                if abs(x) == tw or abs(z) == zd: vox[(x, y, z)] = col['hat'] if (x + z) // 2 % 2 else col['trim']
    box(vox, 2, 3, L['neck'] - 7, L['neck'] - 3, zd + 1, zd + 1, col['hat'])                 # a sál lelógó vége
    for i in (-1, 1):                                                   # sárga szem, sötét, befelé lejtő szemöldök
        vox[(i, ey, 2)] = col['eyes']; vox[(i * 2, ey + 1, 2)] = col['fur']; vox[(i, ey + 1, 2)] = srgb(0x1f4214)
    box(vox, -1, 1, ey - 2, ey - 2, 2, 2, srgb(0x1f4214))                # száj
    box(vox, -1, 1, ey - 1, ey - 1, 3, 3, col['belly'])                  # pofa
    box(vox, -3, 3, top - 3, top - 3, -3, 3, col['trim'])                # sapka: szegély, kúp, hátul a bojt
    box(vox, -2, 2, top - 2, top - 1, -3, 2, col['hat'])
    box(vox, -1, 1, top, top, -4, 1, col['hat'])
    box(vox, -1, 1, top - 2, top - 1, -5, -4, col['hat'])
    box(vox, -1, 1, top - 4, top - 3, -6, -5, col['trim'])


def police(vox, col, L, tw, zd, top):
    """tányérsapka ellenzővel, jelvény, öv és vállpánt"""
    box(vox, -tw, tw, L['hipsTop'], L['hipsTop'], -zd, zd, col['belt'])
    box(vox, 2, 3, L['spine1Top'], L['spine1Top'] + 1, zd, zd, col['badge'])
    for s in (1, -1): box(vox, s * 2, s * 2, L['hipsTop'] + 1, L['neck'] - 1, zd, zd, col['belt'] if s < 0 else col['shirt'])
    box(vox, -2, 2, top - 2, top - 2, -2, 2, col['cap'])
    box(vox, -3, 3, top - 1, top, -3, 3, col['shirt'])
    box(vox, -2, 2, top - 2, top - 2, 3, 4, srgb(0x10131a))              # ellenző
    vox[(0, top - 1, 3)] = col['badge']


def build(name):
    f = FIGURES[name]
    vox, c = body(f)
    pos, nor, col, ind, bones = greedy(vox, lambda p: bone_at(center(p), c))
    J = RG.skeleton(c); names = [b for b, _, _ in J]; bi = {b: i for i, b in enumerate(names)}
    # minden csúcs egyetlen csonthoz tartozik: a lapjáéhoz (a játék a merev ízületeket kitöltőkkel zárja)
    Jn = np.zeros((len(pos), 4), np.uint16); Wn = np.zeros((len(pos), 4), np.float32)
    Jn[:, 0] = [bi[b] for b in bones]; Wn[:, 0] = 1
    mat = Material(name=name, pbrMetallicRoughness=PbrMetallicRoughness(baseColorFactor=[1, 1, 1, 1], metallicFactor=0, roughnessFactor=1))
    os.makedirs(OUT, exist_ok=True)
    out = os.path.normpath(os.path.join(OUT, name + '.glb'))
    RG.write_skinned(out, name, pos, nor, col, ind, J, Jn, Wn, mat)
    print(f'{name:10s} {f["n"] * S:.2f} m  csúcs {len(pos):5d}  háromszög {len(ind) // 3:5d}  → {os.path.relpath(out)}')
    return out


if __name__ == '__main__':
    for name in sys.argv[1:] or FIGURES:
        build(name)
