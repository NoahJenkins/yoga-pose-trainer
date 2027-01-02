"""Makes the bodies whose hands are closed loosely around a strap, from the bodies with open hands:

    python3 tools/talktofit/yoga/grasp.py

The arms, the legs, and the trunk are those of `palm-bend-spine-hips`, with a wrist that stays straight. `chain()`, `finger()`, `thumb()`, `zones()`, and `ease()` come from
motions/rest.py of TalktoFit, which opens a hand at rest with them (MIT License, Copyright (c) 2026 Mustafa Cihat Aykas). Here every finger bends farther, on both hands.
Hand axes: thumb towards +x, fingers +y, palm +z.
"""
import json, shutil, sys, tempfile
from pathlib import Path
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'motions'))
from body import V, rot, unit  # noqa: E402
from rig import Rig  # noqa: E402
import hips, spine  # noqa: E402

ALONG = {'male': (1, .13, .14), 'female': (1, .15, .06)}         # the line across the knuckles, towards the thumb
PAD = {'male': (-1, 0, .1), 'female': (-1, 0, .1)}             # where the pad of the open thumb looks
# knuckle (x, y, z), tip (x, y, z); the middle and last joint lie at these shares of the way
FINGERS = {'male': [((.034, .040, -.004), (.034, .133, .022)), ((.010, .043, -.008), (-.004, .152, .021)), ((-.014, .039, -.012), (-.033, .138, .017)), ((-.035, .032, -.016), (-.052, .112, .002))],
           'female': [((.022, .030, -.002), (.021, .116, .016)), ((.002, .031, -.006), (-.003, .131, .012)), ((-.018, .027, -.006), (-.028, .121, .018)), ((-.037, .021, -.006), (-.045, .091, .012))]}
MIDDLE, LAST = .45, .72
THUMB = {'male': ((.030, -.045, .012), (.083, .058, .055)), 'female': ((.024, -.040, .012), (.060, .046, .050))}
CLOSED = [(50, 78, 42), (54, 80, 44), (57, 82, 44), (60, 82, 44)]      # degrees at the three joints of each finger, more towards the little finger
OVER = (10, -34, -22, 22, 30)      # the thumb lies in front of the fingers

def smooth(t): t = np.clip(t, 0, 1); return t * t * (3 - 2 * t)

def chain(q, base, tip, joints):
    """Bends the points about a line from base to tip. joints: (place along the line, width of the bend, rotation vector in degrees)."""
    base, tip = V(*base), V(*tip); t = unit(tip - base); s = (q - base) @ t; far = np.linalg.norm(tip - base) + .03
    grid = np.linspace(-.03, far, 90); step = grid[1] - grid[0]; Rs, C = [], [base + grid[0] * t]
    def turn(x):
        R = np.eye(3)
        for at, wide, w in joints:
            a = np.linalg.norm(w)
            if a > 1e-6: R = R @ rot(np.asarray(w) / a, a * smooth((x - at) / wide + .5))
        return R
    for x in grid: Rs.append(turn(x))
    for i in range(1, len(grid)): C.append(C[-1] + turn((grid[i] + grid[i - 1]) / 2) @ t * step)
    Rs, C = np.array(Rs), np.array(C); u = np.clip((s - grid[0]) / step, 0, len(grid) - 1.001); i = u.astype(int); f = (u - i)[:, None]; off = q - base - s[:, None] * t
    R = Rs[i] * (1 - f[..., None]) + Rs[i + 1] * f[..., None]; return np.where((s < grid[0])[:, None], q, C[i] * (1 - f) + C[i + 1] * f + np.einsum('nij,nj->ni', R, off))

def finger(q, sex, n, angles):
    a, b = FINGERS[sex][n]; L = np.linalg.norm(V(*b) - V(*a)); w = .027 if sex == 'male' else .024; u = unit(V(*ALONG[sex]))
    return chain(q, a, b, [(0, w, u * angles[0]), (MIDDLE * L, .019, u * angles[1]), (LAST * L, .015, u * angles[2])])

def thumb(q, sex, p):
    a, b = THUMB[sex]; t = unit(V(*b) - V(*a)); L = np.linalg.norm(V(*b) - V(*a)); pad = V(*PAD[sex]); pad = unit(pad - t * (pad @ t)); flex = np.cross(t, pad)
    return chain(q, a, b, [(.10 * L, .030, p[:3]), (.42 * L, .030, flex * p[3]), (.70 * L, .016, flex * p[4])])

def zones(q, sex):
    """Which finger every point goes with (n, 4) and how much it is the thumb."""
    c = np.array([[np.interp(y, [a[1], b[1]], [a[0], b[0]]) for y in q[:, 1]] for a, b in FINGERS[sex]]).T; d = np.abs(q[:, :1] - c); w = np.exp(-(d / .0065) ** 2) + 1e-12; w /= w.sum(1)[:, None]
    hard = np.eye(4)[d.argmin(1)]; web = np.array([a[1] for a, _ in FINGERS[sex]])[d.argmin(1)] + .018; f = smooth((q[:, 1] - web) / .010)[:, None]
    a, b = (V(*x) for x in THUMB[sex]); t = unit(b - a); s = (q - a) @ t; line = np.linalg.norm(q - a - s[:, None] * t, axis=1); k = 1 if sex == 'male' else .85
    return w * (1 - f) + hard * f, smooth((.034 * k - line) / (.014 * k)) * (s > -.02)

def ease(q, out, T, edges, rounds=10):
    """Evens out the change where the thumb, the fingers and the palm meet."""
    d = out - q; n = np.maximum(np.bincount(edges.ravel(), minlength=len(q)), 1)[:, None]; soft = ((T > .02) & (T < .98)).astype(float)
    for _ in range(2): z = soft.copy(); np.maximum.at(z, edges[:, 0], soft[edges[:, 1]]); np.maximum.at(z, edges[:, 1], soft[edges[:, 0]]); soft = z
    for _ in range(rounds):
        a = np.zeros_like(d); np.add.at(a, edges[:, 0], d[edges[:, 1]]); np.add.at(a, edges[:, 1], d[edges[:, 0]]); d = d + .5 * soft[:, None] * (a / n - d)
    return q + d

def axes(r, k):
    """The axes of a hand for these numbers, and its middle. They are those of the upstream body with a fist."""
    s = -1 if k == 'L' else 1; along = unit(V(s * (.43 if r.sex == 'female' else .35), -1, .1)); side = unit(np.cross(along, V(0, 0, 1))); R = np.stack([side, along, np.cross(side, along)], 1)
    return R, r.at['wrist' + k] + R @ V(0, .09, .015)

def closed(r):
    """The skin at rest with both hands closed."""
    rest = r.rest.copy()
    for k in 'LR':
        R, at = axes(r, k); side = V(-1 if k == 'R' else 1, 1, 1); q = (r.rest - at) @ R * side; hand = np.nonzero(r.weight[:, r.joints.index('grip' + k)] > 0)[0]
        index = np.full(len(q), -1); index[hand] = np.arange(len(hand)); t = index[r.tri]; t = t[(t >= 0).all(1)]; edges = np.unique(np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1), axis=0)
        h = q[hand]; F, T = zones(h, r.sex); out = sum(F[:, n:n + 1] * finger(h, r.sex, n, CLOSED[n]) for n in range(4)); out = ease(h, out * (1 - T[:, None]) + thumb(h, r.sex, OVER) * T[:, None], T, edges)
        rest[hand] = at + (out * side) @ R.T
    return rest

def write(sex, folder):
    r = Rig(f'body-palm-{sex}', folder); rest = closed(r); bind = r.bind.copy()
    for k in 'LR': m = r.bones == r.joints.index('grip' + k); bind[m, :3] = (rest[r.owner[m]] - r.at['grip' + k]) @ r.at['gripR' + k] * bind[m, 3:]
    raw = bytearray(r.raw); o, n = r.header['layout']['bind']; raw[o:o + n] = bind.astype('<f4').tobytes()
    with tempfile.TemporaryDirectory() as made:
        made = Path(made); name = f'body-palm-hold-{sex}'; (made / f'{name}.bin').write_bytes(bytes(raw)); (made / f'{name}.json').write_text(json.dumps(r.header, separators=(',', ':')))
        spine.write('palm-hold', sex, made); hips.write('palm-hold-spine', sex, made)
        for end in ('bin', 'json'): shutil.copy(made / f'body-palm-hold-spine-hips-{sex}.{end}', folder)

if __name__ == '__main__':
    for sex in ('male', 'female'): write(sex, Path(__file__).resolve().parents[3] / 'public/data/rigs')
