"""Makes the yoga clips from poses.py, one TTF1 file per pose, form, and body:

    python3 tools/talktofit/yoga/build.py [pose id ...]

The files go to review/data/clips/ and their records to content/media.json, for the safety review. An approved record stays
approved only while its file is the same. See docs/ASSET-PIPELINE.md.
"""
import os
for name in ('OPENBLAS_NUM_THREADS', 'VECLIB_MAXIMUM_THREADS'): os.environ.setdefault(name, '1')
import hashlib, json, re, struct, sys
from concurrent.futures import ProcessPoolExecutor
from functools import cache
import numpy as np
from engine import ROOT, Figure, Motion, OnLeg, Palm, angle, angles, belly, hollow, rounding, unit
import muscles
import poses, props, strap
from body import around
from rig import Rig

OUT, SITE, RIGS, MEDIA = ROOT / 'review/data/clips', ROOT / 'public/data/clips', ROOT / 'public/data/rigs', ROOT / 'content/media.json'
SKIN, RED = 12437191, 0xD7262F
FIGURES = {}


# --- What Wanda wrote

def slug(label): return re.sub(r'[^a-z0-9]+', '-', label.lower()).strip('-')

def wanda(id):
    """Her muscles and wrong forms of a pose, from content/poses.md."""
    text = (ROOT / 'content/poses.md').read_text(encoding='utf-8')
    block = next(b for b in re.split(r'^### ', text, flags=re.M) if f'- **id**: `{id}`' in b)
    field = lambda name: re.search(rf'^- \*\*{name}\*\*:(.*?)(?=^- \*\*|\Z)', block, re.M | re.S)[1]
    names = lambda name: [] if field(name).strip().startswith('none') else [m.strip() for m in field(name).split(',')]
    return names('muscles_working'), names('muscles_stretched'), [slug(m) for m in re.findall(r'^  - label: (.+)$', field('wrong_form_variants'), re.M)]


# --- TTF1, as in upstream's motions/build.py

def write(path, header, arrays):
    layout, out = {}, b''
    for key, a in arrays.items():
        layout[key] = [len(out), a.nbytes]; out += a.tobytes(); out += b'\0' * (-len(out) % 4)
    text = json.dumps({**header, 'layout': layout}, separators=(',', ':')).encode()
    start = -(-(8 + len(text)) // 16) * 16
    path.write_bytes(b'TTF1' + struct.pack('<I', start) + text.ljust(start - 8) + out)

STEP = 2 ** -15      # the stored poses are rounded to this, 0.03 mm
def read(data):
    start = struct.unpack('<I', data[4:8])[0]; header = json.loads(data[8:start]); layout = header.pop('layout')
    return header, {k: np.frombuffer(data[start + o:start + o + n], '<u2' if n % 4 or k not in ('depth', 'good', 'wrong', 'goodParts', 'wrongParts') else '<f4') for k, (o, n) in layout.items()}

def same(a, b):
    """Whether two files have the same movement. Another processor or Python writes the same one with -0 for 0, or with another last digit."""
    if a == b: return True
    (h, x), (g, y) = read(a), read(b); m, n = h.pop('measured'), g.pop('measured')
    near = lambda v, w: np.allclose(v, w, rtol=0, atol=.101 if np.abs(v).max() > 2 else .000101)       # angles have one digit, and lengths four
    return (h == g and m.keys() == n.keys() and all(near(m[k], n[k]) for k in m)
            and x.keys() == y.keys() and all(x[k].shape == y[k].shape and np.allclose(x[k].astype(float), y[k].astype(float), rtol=0, atol=0 if x[k].dtype.kind == 'u' else 1.01 * STEP) for k in x))

def figure(rig, sex):
    if (rig, sex) not in FIGURES:
        r = Rig(f'body-{rig}-{sex}', RIGS)
        # Both rigs have the same skin, and the muscles are found by the weights of the open hand's rig.
        FIGURES[rig, sex] = Figure(r), hashlib.sha256(r.raw).hexdigest(), muscles.areas(r if rig == 'palm' else Rig(f'body-palm-{sex}', RIGS))
    return FIGURES[rig, sex]

def groups(rig, areas, working, stretched, sides):
    """Triangles for each muscle and side, each used once, and the views that show it. Small muscles take their place first,
    so that a large one next to them does not cover them."""
    side = np.where(rig.rest[rig.tri].mean(1)[:, 0] < 0, 'L', 'R'); used = np.zeros(len(rig.tri), bool); out = []
    for name in sorted({*working, *stretched}, key=lambda n: areas[n].sum()):
        area = areas[name] & ~used; used |= area
        views = {v: sides.get((name, v), 'LR') for v, names in (('working', working), ('stretched', stretched)) if name in names}
        for shown in ({'LR'} if set(views.values()) == {'LR'} else 'LR'):
            seen = [v for v, where in views.items() if shown in where or shown == where]
            if seen: out.append((dict(name=name, views=seen), np.nonzero(area & np.isin(side, list(shown)))[0]))
    # In Wanda's order, so that the first group of each view is her first muscle.
    order = [*working, *stretched]; return sorted(out, key=lambda g: order.index(g[0]['name']))

# The skin to mark for a wrong form: points near a joint, and how far from it. From upstream.
SPOTS = dict(knees=(('knee',), .075), elbows=(('elbow',), .06), wrists=(('wrist',), .055), shoulders=(('shoulder',), .085), hips=(('hip',), .11), feet=(('ankle',), .10), arms=(('elbow', 'wrist'), .055),
             back=(('waist', 'spine_'), .15), ribs=((), 0), torso=(('waist', 'spine_'), .15), chest=(('spine_',), .15), neck=(('neck',), .085))
def spots(f, region, mark='LR', upper=False, span=None):
    q, p = f.rig.rest, f.p; at = {**p, 'spine_': (p['waist'] + p['neck']) / 2 + np.array([0, .04, 0])}; points, r = SPOTS[region]; out = {}
    for sd, k in ((-1, 'L'), (1, 'R')):
        m = np.zeros(len(q), bool)
        # The front of the trunk is far from its joints, so measure there only from the front.
        axes = [0, 1] if region in ('torso', 'chest') else [0, 1, 2]
        for n in points: m |= np.linalg.norm((q - at.get(n + k, at.get(n)))[:, axes], axis=1) < r
        m &= q[:, 0] * sd >= -.002
        # The arms of the resting figure hang close to the trunk, and a mark on the trunk leaves them out.
        if region in ('back', 'torso', 'chest'): m &= ~np.isin(f.rig.weight.argmax(1), [i for i, n in enumerate(f.rig.joints) if n.startswith(('upper', 'fore', 'grip', 'carp'))])
        if region == 'back': m &= (q[:, 2] < p['waist'][2] - .02) & (q[:, 1] > (p['waist'][1] + .08 * f.S if upper else 0))
        if region == 'back' and span: m &= (q[:, 1] > span[0] * f.rig.h) & (q[:, 1] < span[1] * f.rig.h)
        if region == 'chest': m &= q[:, 2] > p['waist'][2] + .02
        # Only the lower ribs in front and the lower back, in shares of the height as in motions/muscles.py. The player adds a soft edge.
        if region == 'ribs':
            trunk = f.rig.weight[:, [i for i, j in enumerate(f.rig.joints) if j.startswith(('chest', 'pelvis', 'spine'))]].sum(1) > .5; u, v, z = abs(q[:, 0]) / f.rig.h, q[:, 1] / f.rig.h, q[:, 2] - p['waist'][2]
            m = trunk & (q[:, 0] * sd >= -.002) & ((z > .02) & (v > .645) & (v < .685) & (u < .07) | (z < -.02) & (v > .585) & (v < .635) & (u < .045))
        out[region + k] = np.nonzero(m)[0].astype('<u2')
    # The player joins both sides, and the gate wants a place in each. So a mark on one side only names that place twice.
    return {region + k: out[region + (k if k in mark else mark)] for k in 'LR'}

def corners(rig):
    """Six far points of the skin of each joint, in the axes of the joint."""
    out = []
    for j in range(len(rig.joints)):
        bind = rig.bind[(rig.bones == j) & (rig.bind[:, 3] > .5)]; q = bind[:, :3] / bind[:, 3:] if len(bind) else np.zeros((1, 3))
        out.append(q[[f(q[:, axis]) for axis in range(3) for f in (np.argmin, np.argmax)]])
    return np.array(out)

def thin(p, tolerance=.001, most=15):
    """Which frames to keep of the points p (frames, points, 3). The player blends the others, less than `tolerance` metres off."""
    keep = [0]
    while keep[-1] < len(p) - 1:
        a = keep[-1]; best = a + 1
        for b in range(a + 2, min(len(p) - 1, a + most) + 1):
            t = np.linspace(0, 1, b - a + 1)[1:-1, None, None]
            if np.linalg.norm(p[a] * (1 - t) + p[b] * t - p[a + 1:b], axis=2).max() > tolerance: break
            best = b
        keep.append(best)
    return keep

def compact(p, M, q, tolerance=.00098):
    """Like thin(), with about a third fewer poses. thin() keeps poses of the movement itself, so the blend is always on the inner side
    of a curve. Here the stored poses go a little to the outer side, so the blend is off by half as much and the steps can be longer.
    The first and last pose stay. Returns the frames, and the poses to store for them."""
    X = M.reshape(len(M), -1); middle = q.mean(1)
    for loose in np.arange(2.2, 1, -.1):
        keep = thin(p, tolerance * loose); B = np.array([np.interp(np.arange(len(p)), keep, e) for e in np.eye(len(keep))]).T; weight = np.ones(len(p))
        if len(keep) < 3: break
        for _ in range(12):
            rest = X - B[:, [0, -1]] @ X[[0, -1]]; K = np.vstack([X[:1], np.linalg.lstsq(B[:, 1:-1] * weight[:, None], rest * weight[:, None], rcond=None)[0], X[-1:]])
            K = np.round(turns(K.reshape(-1, *M.shape[1:]), middle) * 2 ** 13) / 2 ** 13; off = np.linalg.norm(points(q, (B @ K.reshape(len(K), -1)).reshape(M.shape)) - p, axis=2).max(1)
            if off.max() < tolerance: return keep, K
            weight = np.sqrt(weight ** 2 * (off / off.max() + .02)); weight /= weight.max()      # more weight where it is off the most
    keep = thin(p, tolerance); return keep, M[keep]

def turns(M, middle):
    """The nearest poses in which no joint changes its size. The middle of each joint stays in place."""
    U, _, V = np.linalg.svd(M[:, :, :, :3]); R = U @ V
    return np.concatenate([R, (M[:, :, :, 3] + np.einsum('fjab,jb->fja', M[:, :, :, :3] - R, middle))[..., None]], 3)

def points(q, M):
    """The points q of each joint in every frame."""
    return (np.einsum('fjab,jkb->fjka', M[:, :, :, :3], q) + M[:, :, None, :, 3]).reshape(len(M), -1, 3)

def path(motion):
    """The poses to store and where every frame is on them. The transition from the hold to the exit is a cut, so each side keeps its own.
    The start of the hold is a stored pose, because the hold ends on the same one."""
    keys, at = [], np.zeros(len(motion.M)); cut = motion.segments['exit'][0]; q = corners(motion.b.rig)
    skin = points(q, motion.M); stored = np.zeros((0, *motion.M.shape[1:]))
    E = motion.segments['hold'][0]
    for first, last in ((0, E + 1), (E, cut), (cut, len(motion.M))):
        p, M = skin[first:last], motion.M[first:last]; keep, K = compact(p, M, q) if motion.clip.compact else (k := thin(p), M[k])
        start = len(keys) - (first == E); at[first:last] = start + np.interp(np.arange(last - first), keep, np.arange(len(keep))); keys = keys[:start] + [first + k for k in keep]; stored = np.concatenate([stored[:start], K])
    M = np.round(stored / STEP) * STEP + 0.        # which compresses better. + 0. makes 0 of -0
    return (at / (len(keys) - 1)).astype('<f4'), M.astype('<f4')

def contacts(motion):
    """What is on which surface, and in which frames: [part, axis, height, [[first, last], ...]]."""
    runs = {}
    for i, w in enumerate(motion.W):
        for part, task in w['on'].items():
            where = (part, 'y', round(task.y, 4)) if isinstance(task, Palm) else (part, 'leg', 0) if isinstance(task, OnLeg) else (part, 'wall', task.far) if hasattr(task, 'far') else (part, 'y', round(task, 4)); r = runs.setdefault(where, [])
            if r and r[-1][1] == i - 1: r[-1][1] = i
            else: r.append([i, i])
    return [[*where, r] for where, r in runs.items()]

# Wanda's other numbers for a pose, which the check compares with MEASURES in src/content/motion.ts.
NUMBERS = {'seated-forward-fold': ('knee', 'elbow', 'round', 'pelvisTilt', 'slack'), 'cat-cow': ('elbow', 'belly', 'headLift', 'rounded', 'handsAhead'), 'tabletop': ('elbow', 'knee', 'handsAhead', 'bellyHeight', 'rounded'), 'puppy-pose': ('hipsAhead', 'bellyHeight', 'handsWalk'), 'cobra-pose': ('elbow', 'knee', 'trunkUp', 'wrist'), 'sphinx-pose': ('elbow', 'knee', 'trunkUp', 'elbowsAhead', 'shoulderToEars'), 'bridge-pose': ('pelvisUp', 'kneeAhead', 'kneesIn', 'headTurned', 'face', 'elbow'), 'thread-the-needle': ('hipsAhead', 'chestAside', 'spineTurn', 'shoulderUnder', 'armBelow'), 'downward-facing-dog': ('knee', 'hip', 'elbow', 'headToArms', 'round', 'ahead'),
           'warrior-i': ('stance', 'bentKnee', 'straightKnee', 'kneeAhead', 'kneeIn', 'hipsTurned', 'round', 'heelsUp', 'armsUp', 'wrist', 'shoulderTurn'),
           'low-lunge': ('bentKnee', 'kneeAhead', 'kneeIn', 'straightKnee', 'backHip', 'longElbow'),
           'chair-pose': ('knee', 'kneesIn', 'kneesToToes', 'heelsUp', 'depth', 'wrist'),
           'half-forward-fold': ('knee', 'elbow', 'round', 'rounded', 'heelsUp', 'kneesIn', 'wrist'), 'standing-forward-fold': ('knee', 'elbow', 'round', 'rounded', 'heelsUp', 'kneesIn', 'wrist'), 'warrior-ii': ('stance', 'bentKnee', 'straightKnee', 'elbow', 'kneeAhead', 'kneeIn', 'overFront'),
           'knees-to-chest': ('bentHip', 'bentKnee', 'straightKnee', 'elbow', 'handAround', 'handOff', 'handToKnee', 'face', 'bellyGap', 'bothMove'),
           'supine-twist': ('kneesTurned', 'pelvisTurned', 'chestTurned', 'hip', 'knee', 'elbow', 'armsOut', 'face'),
           'tree-pose': ('straightKnee', 'bentKnee', 'kneeOut', 'footBelow', 'soleToLeg', 'pelvisLevel', 'overFoot', 'hipsAside', 'wrist'),
           'garland-pose': ('knee', 'hipsAbove', 'kneesIn', 'feetTurned', 'heelsUp', 'beforeHeels'),
           'savasana': ('knee', 'elbow', 'armsOut', 'face', 'feetOut', 'stance'),
           'bound-angle': ('pelvisTilt', 'chestTilt', 'hollow', 'hipsAbove', 'handsOff', 'feetAhead', 'solesIn', 'solesApart'), 'easy-pose': ('pelvisTilt', 'chestTilt', 'hollow', 'hipsAbove', 'handsOff'), 'staff-pose': ('knee', 'elbow', 'pelvisTilt', 'shoulderUp', 'round', 'hollow', 'wrist'), 'wide-legged-forward-fold': ('stance', 'knee', 'kneeLine', 'elbow', 'round', 'rounded', 'heelsUp', 'wrist'), 'extended-side-angle': ('stance', 'bentKnee', 'straightKnee', 'elbow', 'kneeAhead', 'kneePast', 'kneeIn', 'handAbove', 'round', 'chestUp'), 'triangle-pose': ('stance', 'bentKnee', 'straightKnee', 'elbow', 'kneeIn', 'round', 'chestUp', 'wrist')}

def hands_off(motion):
    """How far the skin of each hand is from the thighs, in metres, in every fifth frame of the whole clip. Below 0 it presses on them."""
    return [-max(motion.b.into_legs(motion.M[t], motion.W[t], k=k)) for t in range(0, len(motion.M), 5) for k in 'LR']

@cache
def soles(motion):
    """Which way each sole looks during the hold, in degrees: 90 is to the other foot, and below 0 away from it. And how far the heel and the ball of each foot are from the middle, in metres, measured on the skin."""
    rig, (first, last) = motion.b.rig, motion.segments['hold']; own = rig.weight.argmax(1); facing, apart = [], []
    for t in (first, (first + last) // 2):
        q = rig.pose(motion.M[t])
        for sd, k in ((-1, 'L'), (1, 'R')):
            facing.append(np.degrees(np.arcsin(np.clip(sd * motion.W[t]['turns'][k][0, 1], -1, 1)))); foot = own == rig.joints.index('foot' + k); z = rig.rest[foot, 2]; share = (z - z.min()) / (z.max() - z.min())
            apart += [np.sort(sd * q[foot][(share > a) & (share < b), 0])[:3].mean() for a, b in ((0, .28), (.6, .82))]
    return facing, apart

@cache
def lying(motion):
    """Of a figure on its back, during the hold: where each hand is around its thigh, in degrees from the back of it (90 is the outside or the inside, and 180 the front), and how far it is from the skin there and from the knee joint;
    how far the face is from looking straight up; and how far the half of each thigh at the knee is from the trunk. Lengths are in metres, and below 0 a hand presses on the skin."""
    b, (first, last) = motion.b, motion.segments['hold']; J, own = b.rig.joints, b.rig.weight.argmax(1); part = lambda *names: np.isin(own, [i for i, j in enumerate(J) if j.startswith(names)]); out = dict(around=[], off=[], knee=[], face=[], belly=[])
    for t in (first, (first + last) // 2):
        M, w = motion.M[t], motion.W[t]; q = b.rig.pose(M); out['face'].append(np.degrees(np.arccos(M[J.index('head'), 1, 2])))
        for k in 'LR':
            if w['ankle' + k][1] < w['hip' + k][1] or 'hand' + k in w['on']: continue      # a leg that stands, or a hand on the mat
            line = unit(w['knee' + k] - w['hip' + k]); shin = w['ankle' + k] - w['knee' + k]; back = unit(shin - line * (shin @ line)); palm = q[part('grip' + k)].mean(0) - w['hip' + k]; palm = unit(palm - line * (palm @ line))
            out['around'].append(np.degrees(np.arccos(palm @ back))); out['off'] += [-deep for deep in b.into_legs(M, w, 'shin', k=k)]; out['knee'].append(np.linalg.norm(q[part('grip' + k)] - w['knee' + k], axis=1).min())
            thigh = q[part('thigh' + k)]; thigh = thigh[(thigh - w['hip' + k]) @ line > .5 * b.thigh]; out['belly'].append(min(np.linalg.norm(thigh - p, axis=1).min() for p in q[part('chest', 'spine')][::3]))
    return out

def both_move(motion):
    """The most that both ankles move at the same time, in metres per second."""
    return np.min([np.linalg.norm(np.diff([w['ankle' + k] for w in motion.W], axis=0), axis=1) for k in 'LR'], axis=0).max() * motion.FPS

def feet_ahead(motion):
    """How far the heels are in front of the pelvis during the hold, in metres, measured on the skin."""
    rig, (first, last) = motion.b.rig, motion.segments['hold']; own = rig.weight.argmax(1); part = lambda *names: np.isin(own, [rig.joints.index(n) for n in names]); pelvis = part('pelvis') & (abs(rig.rest[:, 0]) < .05)
    return [q[part('footL', 'footR'), 2].min() - q[pelvis, 2].max() for q in (rig.pose(motion.M[t]) for t in (first, (first + last) // 2))]

def measured(motion, id):
    """What only the solver knows, for the check: how far a hand or foot stays from its target, and Wanda's numbers during the hold."""
    b, (E, H) = motion.b, motion.segments['hold']; held = motion.W[E:H + 1]; heads = motion.M[E:H + 1, b.rig.joints.index('head'), :, :3]
    span = lambda values, digits: [round(float(f(values)), digits) for f in (min, max)]; both = lambda name: [angles(w)[name + k] for w in held for k in 'LR']
    tilt = lambda A, B: np.degrees(np.arctan2(*(A.T @ B)[[2, 1], [1, 1]]))      # how far B is pitched forwards from A
    front = [min('LR', key=lambda k: angles(w)['knee' + k]) for w in held]; flat = lambda v: v * np.array([1, 0, 1])
    def knee(w, k, axis):
        """The front knee from its ankle, along the foot or to the inside of it."""
        F = w['turns'][k]; toes = flat(F @ np.array([0, 0, 1.])); toes /= np.linalg.norm(toes); inside = np.array([toes[2], 0, -toes[0]]) * (1 if k == 'L' else -1)
        return (w['knee' + k] - w['ankle' + k]) @ (toes if axis == 0 else inside)
    def raised(w):
        """The leg that bends more, and the one that stands."""
        return sorted('LR', key=lambda k: angles(w)['knee' + k])
    def off_line(w, k):
        """How far the knee is beside the plane of the hip, the ankle, and the toes, in a stance that is wider than the hips."""
        side = unit(np.cross(w['hip' + k] - w['ankle' + k], w['turns'][k] @ np.array([0, 0, 1.]))); return (w['knee' + k] - w['ankle' + k]) @ side
    def to_arms(w, H):
        """The head from the upper arms, seen from the side."""
        up = (H @ np.array([0, 1., 0]))[1:]; arm = sum(w['elbow' + k] - w['shoulder' + k] for k in 'LR')[1:]
        return np.degrees(np.arccos(up @ arm / np.linalg.norm(up) / np.linalg.norm(arm)))
    def over(w, k):
        """How far the trunk leans towards the front foot."""
        t = w['neck'] - w['hips']; ahead = flat(w['ankle' + k] - w['hips']); return np.degrees(np.arctan2(t @ ahead / np.linalg.norm(ahead), t[1]))
    def chest_up(w):
        """How far the chest is turned up around the line of the trunk, when that leans to the side. Below 0 it looks to the floor."""
        _, along, front = w['chest'].T; level = np.cross(along, np.array([0, 1., 0])); level /= np.linalg.norm(level); level *= np.sign(level @ front)
        return np.degrees(np.arcsin(np.clip(front @ np.cross(along, level) * np.sign(np.cross(along, level)[1]), -1, 1)))
    @cache
    def feet():
        """How high the lowest point of each heel is, and how far the kneecap is ahead of the tips of the toes, along the foot."""
        own = b.rig.weight.argmax(1); J = b.rig.joints; rest = b.rig.rest; out = []
        for w, M in zip(held, motion.M[E:H + 1]):
            skin = b.rig.pose(M)
            for k in 'LR':
                foot = own == J.index('foot' + k); back = foot & (rest[:, 2] < rest[foot][:, 2].min() + .28 * np.ptp(rest[foot][:, 2])); cap = np.isin(own, [J.index('shin' + k), J.index('thigh' + k)]) & (abs(rest[:, 1] - b.p['knee' + k][1]) < .05)
                toes = flat(w['turns'][k] @ np.array([0, 0, 1.])); toes /= np.linalg.norm(toes); out.append((skin[back][:, 1].min(), (skin[cap] @ toes).max() - (skin[foot] @ toes).max()))
        return out
    def hand_above(k):
        """How far the lowest skin of the hand on the side of the front leg is above its knee joint, along the thigh."""
        hand = np.isin(b.rig.weight.argmax(1), [b.rig.joints.index(name + k) for name in ('carp', 'grip')])
        return [((b.rig.pose(M)[hand] - w['knee' + k]) @ unit(w['hip' + k] - w['knee' + k])).min() for w, M in zip(held, motion.M[E:H + 1])]
    nods = [tilt(w['chest'], H) for w, H in zip(held, heads)]; waist = [w['waist'][1] for w in held]
    def slack():
        """How much longer the piece of the strap between each hand and its foot is than the straight line."""
        loose = strap.slack(b.rig, np.array([motion.M[0], *motion.M[E:H + 1:10]]), *motion.clip.strap); return loose[1:].ravel()
    numbers = dict(
        slack=lambda: span(slack(), 4), knee=lambda: span(both('knee'), 1), hip=lambda: span(both('hip'), 1), elbow=lambda: span(both('elbow'), 1), longElbow=lambda: span([max(angles(w)['elbow' + k] for k in 'LR') for w in held], 1),
        bentKnee=lambda: span([min(angles(w)['knee' + k] for k in 'LR') for w in held], 1), straightKnee=lambda: span([max(angles(w)['knee' + k] for k in 'LR') for w in held], 1),
        belly=lambda: [round(float(waist[0] - min(waist)), 4)] * 2, headLift=lambda: [round(float(nods[0] - min(nods)), 1)] * 2,
        rounded=lambda: [round(float(rounding(b.rig, motion.M[E + int(np.argmax(waist))])), 4)] * 2,
        hollow=lambda: span([hollow(b.rig, M) for M in motion.M[E:H + 1:15]], 4),
        handsAhead=lambda: span([(w['wrist' + k] - w['shoulder' + k])[2] for w in held for k in 'LR'], 4), bellyHeight=lambda: span([low(M) for low in [belly(b)] for M in motion.M[E:H + 1]], 4),
        hipsAhead=lambda: span([(w['hip' + k] - w['knee' + k])[2] for w in held for k in 'LR'], 4), handsWalk=lambda: span([(w['wrist' + k] - motion.W[0]['wrist' + k])[2] for w in held for k in 'LR'], 4),
        pelvisUp=lambda: span([low(M) - low(motion.M[0]) for low in [lambda M: b.back_skin['pelvis'](M)[:, 1].min()] for M in motion.M[E:H + 1]], 4),      # of a figure on its back
        headTurned=lambda: span([abs(np.degrees(np.arctan2(H[0, 2], H[1, 2]))) for H in heads], 1),      # the face of a figure on its back, from straight up to a side
        elbowsAhead=lambda: span([(w['elbow' + k] - w['shoulder' + k])[2] for w in held for k in 'LR'], 4), shoulderToEars=lambda: span([(w['chest'].T @ (w['shoulder' + k] - w['neck']))[1] for w in held for k in 'LR'], 4),      # along the chest, from the base of the neck
        trunkUp=lambda: span([angles(w)['trunk'] - angles(motion.W[0])['trunk'] for w in held], 1),      # how much steeper the trunk is than in the first frame
        headToArms=lambda: span([to_arms(w, H) for w, H in zip(held, heads)], 1), round=lambda: span([tilt(w['pelvis'], w['chest']) for w in held], 1),
        ahead=lambda: span([(w['shoulderL'] + w['shoulderR'])[2] / 2 for w in held], 4), stance=lambda: span([np.linalg.norm(flat(w['ankleL'] - w['ankleR'])) for w in held], 4),
        kneeAhead=lambda: span([knee(w, k, 0) for w, k in zip(held, front)], 4), kneeIn=lambda: span([knee(w, k, 1) for w, k in zip(held, front)], 4),
        kneePast=lambda: [round(float(max(knee(w, front[0], 0) for w in motion.W)), 4)] * 2, handAbove=lambda: span(hand_above(front[0]), 4),      # the first one in the whole clip
        wrist=lambda: [0, round(max(wrists(motion))[0], 1)], kneeLine=lambda: span([off_line(w, k) for w in held for k in 'LR'], 4), kneesIn=lambda: span([knee(w, k, 1) for w in held for k in 'LR'], 4), bentHip=lambda: span([min(angles(w)['hip' + k] for k in 'LR') for w in held], 1), bothMove=lambda: [0, round(float(both_move(motion)), 3)],
        **{name: lambda part=part, digits=digits: span(lying(motion)[part], digits) for name, part, digits in (('handAround', 'around', 1), ('handOff', 'off', 4), ('handToKnee', 'knee', 4), ('face', 'face', 1), ('bellyGap', 'belly', 4))},
        backHip=lambda: span([max(angles(w)['hip' + k] for k in 'LR') for w in held], 1), depth=lambda: span([w['hips'][1] for w in held], 4),
        # Of a figure on one leg: where the raised knee points, seen from above (90 is straight out), how far the highest skin of the raised foot is below the standing knee, how far its sole is from looking straight at the standing
        # leg, how far the pelvis tips to a side, how far the weight is beside the middle of the standing foot, and how far the hips are outside of its ankle.
        kneeOut=lambda: span([np.degrees(np.arctan2(abs(t[0]), t[2])) for w in held for k, _ in [raised(w)] for t in [w['knee' + k] - w['hip' + k]]], 1),
        footBelow=lambda: span([w['knee' + o][1] - b.rig.pose(M)[b.rig.weight.argmax(1) == b.rig.joints.index('foot' + k), 1].max() for w, M in zip(held, motion.M[E:H + 1]) for k, o in [raised(w)]], 4),
        soleToLeg=lambda: span([np.degrees(np.arccos(-w['turns'][k][:, 1] @ unit(flat(w['knee' + o] - w['ankle' + k]) * [1, 0, 0]))) for w in held for k, o in [raised(w)]], 1),
        pelvisLevel=lambda: span([np.degrees(np.arcsin(w['pelvis'][1, 0])) for w in held], 1),
        overFoot=lambda: span([abs((w['com'] - w['ankle' + raised(w)[1]])[0]) for w in held], 4), hipsAside=lambda: span([((w['hips'] - w['ankle' + k]) * (1 if k == 'R' else -1))[0] for w in held for _, k in [raised(w)]], 4),
        # Of a figure on its back: how far the thighs, the pelvis, and the chest are turned to a side around the line from the feet to the head, and how far each arm is from the line to the feet.
        kneesTurned=lambda: span([abs(np.degrees(np.arctan2(*(w['knee' + k] - w['hip' + k])[:2]))) for w in held for k in 'LR' if 'heel' + k not in w['on']], 1), pelvisTurned=lambda: span([abs(np.degrees(np.arctan2(*w['pelvis'][:2, 2]))) for w in held], 1),
        # Of a figure that sits down on a chair: where the toes point, and how far the weight is in front of the backs of the heels in the whole clip, whenever the seat does not carry it.
        feetTurned=lambda: span([abs(np.degrees(np.arctan2(*w['turns'][k][[0, 2], 2]))) for w in held for k in 'LR'], 1), beforeHeels=lambda: span([poses.before_heels(b, w) for w in motion.W if 'seat' not in w['on']], 4),
        feetOut=lambda: span([np.degrees(np.arctan2(sd * w['turns'][k][0, 2], w['turns'][k][1, 2])) for w in held for sd, k in ((-1, 'L'), (1, 'R'))], 1),      # how far the toes of a foot that points up fall to the outside
        chestAside=lambda: span([np.degrees(np.arctan2(abs(w['chest'][0, 2]), -w['chest'][1, 2])) for w in held], 1),
        spineTurn=lambda: span([angle(w['hipR'], w['hipL'], w['hipL'] + w['chest'][:, 0]) for w in held], 1),
        shoulderUnder=lambda: span([min(w['shoulderL'][1], w['shoulderR'][1]) for w in held], 3), armBelow=lambda: span([abs(w['elbowL'][1] - w['elbowR'][1]) for w in held], 3),
        chestTurned=lambda: span([abs(np.degrees(np.arctan2(*w['chest'][:2, 2]))) for w in held], 1), armsOut=lambda: span([np.degrees(np.arctan2(abs((w['wrist' + k] - w['shoulder' + k])[0]), (w['wrist' + k] - w['shoulder' + k])[2])) for w in held for k in 'LR'], 1),
        shoulderUp=lambda: span([w['shoulder' + k][1] - w['hips'][1] for w in held for k in 'LR'], 4), pelvisTilt=lambda: span([np.degrees(np.arcsin(w['pelvis'][2, 1])) for w in held], 1), chestTilt=lambda: span([np.degrees(np.arcsin(w['chest'][2, 1])) for w in held], 1), hipsAbove=lambda: span([w['hip' + k][1] - w['knee' + k][1] for w in held for k in 'LR'], 4), handsOff=lambda: span(hands_off(motion), 4), feetAhead=lambda: span(feet_ahead(motion), 4), solesIn=lambda: span(soles(motion)[0], 1), solesApart=lambda: span(soles(motion)[1], 4), kneesToToes=lambda: span([x for _, x in feet()], 4), heelsUp=lambda: span([y for y, _ in feet()], 4),
        chestUp=lambda: span([chest_up(w) for w in held], 1), shoulderTurn=lambda: span(outward(motion), 1),
        armsUp=lambda: span([np.degrees(np.arcsin((w['wrist' + k] - w['shoulder' + k])[1] / np.linalg.norm(w['wrist' + k] - w['shoulder' + k]))) for w in held for k in 'LR'], 1),
        hipsTurned=lambda: span([abs(np.degrees(np.arctan2(*w['pelvis'][[0, 2], 2]))) for w in held], 1), overFront=lambda: span([over(w, k) for w, k in zip(held, front)], 1))
    return dict(reach=round(max(w['slack'] for w in motion.W), 5), chest=span([angles(w)['trunk'] for w in held], 1), neck=span([w['bent'] for w in held], 1),
                **{name: numbers[name]() for name in NUMBERS.get(id, ()) if name not in ('wrist', 'shoulderTurn') or wrists(motion)})      # only where a hand carries weight

def outward(motion):
    """How far the upper arm of each hand that rests on something is turned out, in degrees. 0 is a forearm that points forward, and 90 one that points straight out, or up from a level arm."""
    out = []
    for w in motion.W:
        for k, out_ in (('L', -1), ('R', 1)):
            if 'hand' + k not in w['on']: continue
            local = lambda a, b: (w['chest'].T @ (w[b + k] - w[a + k])) * np.array([out_, 1, 1]) / np.linalg.norm(w[b + k] - w[a + k])
            upper, fore = local('shoulder', 'elbow'), local('elbow', 'wrist'); across = fore - upper * (fore @ upper); ahead = np.array([0, 0, 1]) - upper * upper[2]
            out.append(float(np.degrees(np.arctan2(np.cross(across, ahead) @ upper, across @ ahead))))
    return out

FOREARM = -10, 180      # degrees that a hand may be turned around its forearm: 0 is the palm up, 90 the thumb up, and 180 the palm down. An arm goes no farther than the two ends
def forearm(motion):
    """Where a hand is turned around its forearm by the least and by the most in the whole clip: [(degrees, frame, side)]."""
    turns = [(float(w['twist' + k]), i, k) for i, w in enumerate(motion.W) for k in 'LR']; return min(turns), max(turns)

WRIST = 85      # degrees that the wrist of a hand that carries weight may bend in all
SIDEWAYS = -20, 30      # of these, degrees to the side of the thumb and of the little finger
def wrists(motion):
    """How far the wrist of each hand that rests on something bends back: [(degrees, frame, side)]. 0 is straight."""
    b = motion.b; out = []; J = b.rig.joints
    for sd, k in ((-1, 'L'), (1, 'R')):
        fingers = -around(k, np.array([-sd, 0., 0]), b)(np.array([0, 0, 1.])).T @ np.array([0, 0, 1.])
        for i, (w, M) in enumerate(zip(motion.W, motion.M)):
            if 'hand' + k not in w['on']: continue
            fore = w['wrist' + k] - w['elbow' + k]; hand = M[J.index('grip' + k), :, :3] @ fingers; out.append((float(np.degrees(np.arccos(fore @ hand / np.linalg.norm(fore) / np.linalg.norm(hand)))), i, k))
    return out

def sideways(motion):
    """How far the wrist of each hand that rests on something bends to the side of the little finger, or of the thumb below 0: [(degrees, frame, side)]. It is how far the forearm is out of the plane in which the wrist bends back."""
    rig = motion.b.rig; J, own, out = rig.joints, rig.weight.argmax(1), []
    for k in 'LR':
        axes = rig.at['gripR' + k]; hand = (rig.rest[own == J.index('grip' + k)] - rig.at['wrist' + k]) @ axes; across = hand[(hand[:, 1] > .08) & (hand[:, 1] < .13), 0]; thumb = np.sign(across[abs(across).argmax()])
        for i, (w, M) in enumerate(zip(motion.W, motion.M)):
            if 'hand' + k in w['on']: fore = w['wrist' + k] - w['elbow' + k]; out.append((float(np.degrees(np.arcsin(thumb * (fore @ M[J.index('grip' + k), :, 0]) / np.linalg.norm(fore)))), i, k))
    return out

ANKLE = 40      # degrees that an ankle may bend the foot toward the shin, in every frame. A real one reaches 20 to 30 in the air, and about 40 with weight on it
ROLLS = {'downward-facing-dog': 72, 'warrior-ii': 52}      # two poses that were approved before this limit, with a foot that rolls over its toes on the way in
def ankles(motion):
    """How far each ankle bends the foot toward the shin: [(degrees, frame, side)]. 0 is a shin that stands straight on the foot."""
    J, out = motion.b.rig.joints, []
    for i, (w, M) in enumerate(zip(motion.W, motion.M)):
        for k in 'LR': shin = (w['knee' + k] - w['ankle' + k]) @ M[J.index('foot' + k), :, :3]; out.append((float(np.degrees(np.arctan2(shin[2], shin[1]))), i, k))
    return out

KNEE = 140      # degrees that a knee may bend while its foot and shin are in the air, where only the muscles hold them. The weight of the body can fold it more, as in Child's Pose
def knees(motion):
    """How far each knee bends whose leg rests on nothing below it: [(degrees, frame, side)]. 0 is straight."""
    return [(180 - angle(w['hip' + k], w['knee' + k], w['ankle' + k]), i, k) for i, w in enumerate(motion.W) for k in 'LR' if not any(part + k in w['on'] for part in ('foot', 'heel', 'ball', 'knee', 'shin'))]

TIP = .01      # metres from the edge of its base that the push on a block stays at least
def tips(motion, parts):
    """How far inside the base of its block the push of each hand on a block meets the floor: [(metres, frame, side)]. The push is between straight down and the line from the shoulder through the palm."""
    rig = motion.b.rig; J, own, out = rig.joints, rig.weight.argmax(1), []; blocks = [p for p in parts if p[3] == props.BLOCK and p[5] == 0]
    for k in 'LR' if blocks else '':
        palm = (own == J.index('grip' + k)) & (((rig.rest - rig.at['wrist' + k]) @ rig.at['gripR' + k])[:, 1] < .11)
        for i, (w, M) in enumerate(zip(motion.W[::3], motion.M[::3])):
            if 'hand' + k not in w['on']: continue
            skin = rig.pose(M)[palm]
            for _, width, depth, _, x, _, z, _, top, _ in blocks:
                half = np.array([width, depth]) / 2; rests = skin[(abs(skin[:, 1] - top) < .006) & (abs(skin[:, [0, 2]] - [x, z]) < half).all(1)]
                if len(rests) < 5: continue
                at = rests.mean(0); arm = at - w['shoulder' + k]; out.append((float(min((half - abs(spot[[0, 2]] - [x, z])).min() for spot in (at, at - arm * top / arm[1]))), 3 * i, k))
    return out

def scene(rig, motion, parts):
    """Bounds, shadows, and camera, as in upstream. The shadows are those of the held pose."""
    E, H = motion.segments['hold']; skins = np.array([rig.pose(M) for M in motion.M[::15]]); held = np.concatenate([rig.pose(M) for M in motion.M[E:H + 1:30]])
    lo, hi = skins.min((0, 1)), skins.max((0, 1)); low = held[held[:, 1] < .12]
    for p in parts:
        for x, y, z in (p[4:7], p[7:10]):
            wall = p[3] == 0xE6E6E6; q = np.array([x, min(y, hi[1] + .05), z]) if wall else np.array([x, y, z]); r = np.array([0, 0, 0]) if wall else np.array([p[1] / 2, 0, p[2] / 2])
            lo, hi = np.minimum(lo, q - r), np.maximum(hi, q + r)
    lo[1] = 0; xz = (low[:, [0, 2]] / .12).round(); cells, n = np.unique(xz, axis=0, return_counts=True); order = np.argsort(-n)[:70]; keep = n[order] > n.max() * .03
    shadows = [[round(float(x) * .12, 3), round(float(z) * .12, 3), .16, .05] for x, z in cells[order][keep]]
    a, e = np.radians(motion.clip.camera); view = np.array([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)]); right = np.cross([0, 1, 0], view); right /= np.linalg.norm(right); up = np.cross(view, right)
    corners = np.array([[x, y, z] for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])]); size = lambda d: round(float(np.ptp(corners @ d)) * 1.12, 3)
    return dict(bounds=[lo.round(3).tolist(), hi.round(3).tolist()], shadows=shadows, camera=dict(center=((lo + hi) / 2).round(3).tolist(), **{'from': view.round(4).tolist()}, height=size(up), width=size(right)))


# --- What the figure does, in numbers that compare with Wanda's text

def measure(motion):
    b, E = motion.b, motion.segments['hold'][0]; w = motion.W[E]; line = lambda *n: [round(angle(*(w[j + k] for j in n))) for k in 'LR']
    slacks = [w['slack'] for w in motion.W]; slack = max(slacks); t = w['neck'] - w['hips']
    out = f"knee {line('hip', 'knee', 'ankle')} elbow {line('shoulder', 'elbow', 'wrist')} hip {line('shoulder', 'hip', 'knee')} trunk {np.degrees(np.arctan2(t[1], np.hypot(t[0], t[2]))):.0f}"
    gap = np.linalg.norm(w['ankleL'] - w['ankleR']); skin = np.array([b.rig.pose(M)[:, 1].min() for M in motion.M[::10]])
    return out + f' ankles {100 * gap:.0f} cm, low {1000 * skin.min():.0f} mm' + (f' REACH {1000 * slack:.0f} mm at {np.argmax(slacks)}' if slack > .001 else '')

def build(job):
    id, sex = job; make, modification, rig = poses.POSES[id]; working, stretched, wrongs = wanda(id); out, lines = {}, []; record = {}
    f, sha, areas = figure(rig, sex)
    for form, clip in make(f).items():
        motion = Motion(f, clip); bend, at, side = max(wrists(motion), default=(0, 0, '')); assert bend <= WRIST, f'{id}{form} {sex}: the wrist of hand{side} bends back {bend:.0f} degrees at frame {at}, and a real one about {WRIST}'; asides = [one for one in sideways(motion) if not SIDEWAYS[0] <= one[0] <= SIDEWAYS[1]]; assert not asides, f'{id}{form} {sex}: a wrist bends to the side by {max(asides, key=lambda one: abs(one[0]))} (degrees, frame, hand), and a real one from {SIDEWAYS[0]} to {SIDEWAYS[1]}'; (least, *_), (most, *_) = turns = forearm(motion); assert FOREARM[0] <= least and most <= FOREARM[1], f'{id}{form} {sex}: a forearm is turned from {turns[0]} to {turns[1]} (degrees, frame, hand), and a real one turns from {FOREARM[0]} to {FOREARM[1]}'; parts = [p for _, some in clip.props for p in some]; depth, M = path(motion)
        bend, at, side = max(ankles(motion)); assert bend <= ROLLS.get(id, ANKLE), f'{id}{form} {sex}: the ankle of foot{side} bends the foot {bend:.0f} degrees toward the shin at frame {at}, and a real one at most {ANKLE}'; bend, at, side = max(knees(motion), default=(0, 0, '')); assert bend <= KNEE, f'{id}{form} {sex}: knee{side} bends {bend:.0f} degrees in the air at frame {at}, and a real one about {KNEE}'; inside, at, side = min(tips(motion, parts), default=(1, 0, '')); assert inside >= TIP, f'{id}{form} {sex}: the push of hand{side} can tip its block at frame {at}, {100 * inside:.1f} cm inside the edge, and not {100 * TIP:.0f}'
        moving, ends = strap.strap(f.rig, M, *clip.strap) if clip.strap else ([], None); track = lambda way: {way + 'Parts': (np.round(ends / STEP) * STEP + 0.).astype('<f4')} if clip.strap else {}
        wrong = form.startswith('__wrong__'); name = f'{id}{form}-{sex}'
        header = dict(rig=f.rig.name, rigHash=sha, fps=Motion.FPS, steps=[[0]])
        shared = dict(segments=motion.segments, contacts=contacts(motion), measured=measured(motion, id))
        if wrong:
            region = REGIONS[f"{id}__{form.removeprefix('__wrong__')}"]
            write(OUT / f'{name}.bin', {**header, 'paths': dict(wrong='wrong'), 'counts': [], 'colors': [], **shared, **({'armsSwing': clip.arms_swing} if clip.arms_swing else {}), **({'bare': clip.bare} if clip.bare else {})}, dict(depth=depth, wrong=M, **track('wrong'), **spots(f, region, clip.mark, clip.upper, clip.span)))
        else:
            g = groups(f.rig, areas, working, stretched, clip.sides); faces = np.concatenate([t for _, t in g]).astype('<u2') if g else np.zeros(0, '<u2')
            header |= dict(paths=dict(good='good'), counts=[3 * (len(f.rig.tri) - len(faces))] + [3 * len(t) for _, t in g], colors=[SKIN] + [RED] * len(g), **shared,
                           breath=[[round(at * Motion.FPS), phase] for at, phase in clip.breath], muscles=[m for m, _ in g], **({'softHips': True} if clip.soft_hips else {}), props=[n for n, _ in clip.props], parts=[[round(x, 4) for x in p] for p in parts + moving], **scene(f.rig, motion, parts))
            write(OUT / f'{name}.bin', header, dict(depth=depth, good=M, **track('good'), faces=faces))
        data = (OUT / f'{name}.bin').read_bytes()
        # An approved clip is in public/ already, and review/ holds only what still needs its approval.
        if (SITE / f'{name}.bin').exists() and same(data, approved := (SITE / f'{name}.bin').read_bytes()): data = approved; (OUT / f'{name}.bin').unlink()
        record[form] = dict(animationUrl=f'/data/clips/{name}.bin', contentHash=hashlib.sha256(data).hexdigest())
        if not wrong: record[form] |= dict(clips={n: dict(startFrame=s[0], endFrame=s[1]) for n, s in motion.segments.items()}, props=[n for n, _ in clip.props], **({'note': clip.note} if clip.note else {}))
        lines.append(f'{name:62}{len(data) // 1024:4} KB {len(M):4} poses  {measure(motion)}')
    return id, sex, modification, record, lines


# --- content/media.json

REGIONS = {id: v['region'] for id, v in json.loads(MEDIA.read_text())['mistakeVariants'].items()}

def merged(old, new, **more):
    """The new record. It stays approved only if the file is the one that was approved."""
    same = (old or {}).get('contentHash') == new['contentHash']
    kept = {k: old[k] for k in ('animationStatus', 'reviewedBy', 'reviewHash') if same and k in old}
    return {**{k: v for k, v in (old or {}).items() if k in ('posterUrl', 'thumbnailUrl', 'keyframeStillUrls', 'stillUrl')}, 'animationStatus': 'pending-review', **more, **new, **kept}

def record(media, id, sex, modification, clips, steps):
    body = media['poses'].setdefault(id, {}); old = body.get(sex, {}); stills = f'/poses/{id}/{sex}'
    entry = merged(old, clips[''], posterUrl=f'{stills}/poster.webp', thumbnailUrl=f'{stills}/thumbnail.webp', keyframeStillUrls=[f'{stills}/keyframe-{i + 1}.webp' for i in range(steps)])
    if entry['animationStatus'] == 'approved': entry |= {k: old[k] for k in ('stillsReviewedBy', 'stillsReviewHash') if k in old}
    if '__left' in clips: entry['mirrored'] = merged(old.get('mirrored'), clips['__left'])
    if '__modified' in clips:
        entry['modifications'] = [merged((old.get('modifications') or [None])[0], clips['__modified'], modificationIndex=modification, stillUrl=f'{stills}/modification-{modification + 1}.webp')]
    body[sex] = entry
    for form, clip in clips.items():
        if form.startswith('__wrong__'):
            variant = media['mistakeVariants'][id + '__' + form.removeprefix('__wrong__')]
            variant[sex] = merged(variant.get(sex), clip, stillUrl=f"{stills}/{form.strip('_').replace('__', '-')}.webp")

def main():
    want = sys.argv[1:] or list(poses.POSES); OUT.mkdir(parents=True, exist_ok=True); media = json.loads(MEDIA.read_text())
    text = (ROOT / 'content/poses.md').read_text(encoding='utf-8')
    with ProcessPoolExecutor() as pool:
        for id, sex, modification, clips, lines in pool.map(build, [(id, sex) for id in want for sex in ('male', 'female')]):
            print(*lines, sep='\n')
            missing = {'', '__modified', *('__wrong__' + w for w in wanda(id)[2])} - set(clips)
            if missing: print(f'MISSING {id}: {sorted(missing)}')
            block = text.split(f'- **id**: `{id}`')[1].split('- **caution_flags**')[0]; steps = len(re.findall(r'^  \d+\. [\d.]+ s — ', block, re.M))
            if clips: record(media, id, sex, modification, clips, steps)
    # A wrong form without a clip stays on one line.
    MEDIA.write_text(re.sub(r'\{\s+("region": "\w+")\s+\}', r'{ \1 }', json.dumps(media, indent=2, ensure_ascii=False)) + '\n')

if __name__ == '__main__': main()
