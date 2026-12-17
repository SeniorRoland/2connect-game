"""Voxeles test építése és felülethálózás (a petike-a-parkban tpose.py / rebuild.py alapján).

A rács: S méteres kockák egész indexekkel (i, j, k) = (x, y, z); a modell Y-felfelé áll, előre +Z, a bal keze +X felé.
A kocka középpontja (i·S + OFFS[0], j·S + OFFS[1], k·S + OFFS[2]).
"""
import numpy as np

S = 0.04
# x és z: a középső oszlop a tengelyen (páratlan szélesség, szimmetrikus); y: a talp a kockahatáron, y = 0-n
OFFS = np.array([0.0, S / 2, 0.0])

FACES = [((1, 0, 0), [(1, 0, 0), (1, 1, 0), (1, 1, 1), (1, 0, 1)]), ((-1, 0, 0), [(0, 0, 0), (0, 0, 1), (0, 1, 1), (0, 1, 0)]),
         ((0, 1, 0), [(0, 1, 0), (0, 1, 1), (1, 1, 1), (1, 1, 0)]), ((0, -1, 0), [(0, 0, 0), (1, 0, 0), (1, 0, 1), (0, 0, 1)]),
         ((0, 0, 1), [(0, 0, 1), (1, 0, 1), (1, 1, 1), (0, 1, 1)]), ((0, 0, -1), [(0, 0, 0), (0, 1, 0), (1, 1, 0), (1, 0, 0)])]


def srgb(hexcol):
    """0xRRGGBB (sRGB) → lineáris RGB, ahogy a glTF COLOR_0 várja"""
    c = np.array([(hexcol >> 16) & 255, (hexcol >> 8) & 255, hexcol & 255], float) / 255
    return tuple(np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4))


def box(vox, i0, i1, j0, j1, k0, k1, color):
    """kockák kitöltése a zárt indextartományokon (i0..i1, j0..j1, k0..k1); a későbbi hívás felülfesti a korábbit"""
    for i in range(i0, i1 + 1):
        for j in range(j0, j1 + 1):
            for k in range(k0, k1 + 1):
                vox[(i, j, k)] = color


def center(p):
    return np.array(p) * S + OFFS


def bone_at(p, c):
    """a kocka középpontját birtokló csont (sosem esik határsíkra)"""
    x, y, z = p; s = 'Left' if x > 0 else 'Right'; ax = abs(x)
    if c['armBot'] <= y <= c['armTop'] and ax >= c['shoulderX']:
        return s + ('Arm' if ax < c['elbow'] else 'ForeArm' if ax < c['wrist'] else 'Hand')
    if y <= c['hip'] and ax >= c['legInner']:
        return s + ('Foot' if y < c['ankle'] else 'Leg' if y < c['knee'] else 'UpLeg')
    for lim, b in [(c['hipsTop'], 'Hips'), (c['spineTop'], 'Spine'), (c['spine1Top'], 'Spine1'), (c['neck'], 'Spine2'), (c['head'], 'Neck')]:
        if y < lim: return b
    return 'Head'


def parts(a, b):
    """comb és csípő határán mindkét lap megmarad (zárt héj, ha a láb elfordul)"""
    return a != b and ((a.endswith('UpLeg') and b == 'Hips') or (b.endswith('UpLeg') and a == 'Hips'))


def greedy(vox, keyfn):
    """összevont lapok azonos szín + csont szerint; visszaad: pos, nor, col, idx, és csúcsonként a lap csontját"""
    pos, nor, col, idx, vb = [], [], [], [], []
    for F in FACES:
        n = F[0]; a = [abs(t) for t in n].index(1); s = n[a]; u, v = (a + 1) % 3, (a + 2) % 3
        planes = {}
        for p, c in vox.items():
            q = list(p); q[a] += s
            if tuple(q) in vox and not parts(keyfn(p), keyfn(tuple(q))): continue
            planes.setdefault(p[a], {})[(p[u], p[v])] = (c, keyfn(p))
        for pl, cells in planes.items():
            done = set()
            for (u0, v0) in sorted(cells):
                if (u0, v0) in done: continue
                key = cells[(u0, v0)]; w = 1
                while (u0 + w, v0) in cells and (u0 + w, v0) not in done and cells[(u0 + w, v0)] == key: w += 1
                h = 1
                while all((u0 + t, v0 + h) in cells and (u0 + t, v0 + h) not in done and cells[(u0 + t, v0 + h)] == key for t in range(w)): h += 1
                for t in range(w):
                    for r in range(h): done.add((u0 + t, v0 + r))
                lo = [0, 0, 0]; ln = [1, 1, 1]; lo[a] = pl; lo[u] = u0; lo[v] = v0; ln[u] = w; ln[v] = h
                b = len(pos)
                for cc in F[1]:
                    pos.append([(lo[d] + cc[d] * ln[d] - 0.5) * S + OFFS[d] for d in range(3)]); nor.append(n); col.append(key[0]); vb.append(key[1])
                idx += [b, b + 1, b + 2, b, b + 2, b + 3]
    return np.array(pos, np.float32), np.array(nor, np.float32), np.array(col, np.float32), np.array(idx, np.uint32), vb
