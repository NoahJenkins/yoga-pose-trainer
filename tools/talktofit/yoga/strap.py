"""A strap that goes around both feet, with one end in each hand of a figure on a `palm-hold` rig. It moves with the hands.

It is a chain of flat boxes, which the player draws as moving parts. From one hand to the other: the end that hangs over the fist, the piece in the fist, the slack
piece to the foot, and the band around both soles. A slack piece hangs in a curve and keeps its length."""
import numpy as np
import grasp, props

THIN, WIDE, GATHERED = .004, .038, .024      # metres. The fist gathers the strap
IN_FIST = {'male': ((-.055, .024, .010), (0, .026, .022), (.052, .028, .031)), 'female': ((-.050, .014, .020), (0, .018, .026), (.045, .022, .034))}      # the line through the fist, in the axes of the hand, from the little finger to the thumb
SLACK, SOLES, OVER = 12, 10, ((.014, .014), (-.004, .027), (-.030, .035), (-.058, .034), (-.086, .024), (-.104, .002))      # how many pieces, and how the end goes over the fist: (palm +, thumb +) from where it leaves the fist

def across(a, b): return a[..., 0] * b[..., 1] - a[..., 1] * b[..., 0]

def round_soles(rig, M, high):
    """The line of the band around both soles, from the outer edge of one foot to that of the other, at the height `high`."""
    own = rig.weight.argmax(1); q = rig.pose(M)[np.isin(own, [rig.joints.index('foot' + k) for k in 'LR'])]; q = q[abs(q[:, 1] - high) < WIDE / 2][:, [0, 2]]
    a = np.linspace(0, 2 * np.pi, 12, endpoint=False); gap = THIN / 2 + .001; q = (q[:, None] + gap * np.column_stack([np.cos(a), np.sin(a)])).reshape(-1, 2); line = []
    for p in q[np.lexsort((q[:, 1], q[:, 0]))]:
        while len(line) > 1 and across(line[-1] - line[-2], p - line[-2]) >= 0: line.pop()
        line.append(p)
    # The points that keep the line closest to its curve.
    keep = [0, len(line) - 1]; line = np.array(line)
    while len(keep) < min(SOLES + 1, len(line)):
        far = []
        for a, b in zip(keep, keep[1:]): d = line[b] - line[a]; off = abs(across(d, line[a:b + 1] - line[a])) / np.linalg.norm(d); far.append((off.max(), a + int(off.argmax())))
        keep = sorted({*keep, max(far)[1]}) if max(far)[0] > 1e-6 else sorted({*keep, next(i for i in range(len(line)) if i not in keep)})
    return np.array([(x, high, z) for x, z in line[keep]])

def slack_piece(a, b, length):
    """A piece of this length that hangs between a and b, and lies on the floor where it would go below it."""
    t = np.linspace(0, 1, SLACK + 1)[:, None]; low, deep = 0., length; chord = np.linalg.norm(b - a); assert chord <= length, f'the strap is {1000 * (chord - length):.0f} mm too short'
    def hang(s): p = a + (b - a) * t - np.array([0, s, 0]) * 4 * t * (1 - t); p[1:-1, 1] = np.maximum(p[1:-1, 1], WIDE / 2 + .001); return p
    for _ in range(40): s = (low + deep) / 2; low, deep = (s, deep) if np.linalg.norm(np.diff(hang(s), axis=0), axis=1).sum() < length else (low, s)
    return hang(low)

TAUT = .004      # metres that a strap which is pulled tight is longer than the straight line

def in_hand(rig, M, k, q):
    """Where a point of the axes of a hand is."""
    A, at = grasp.axes(rig, k); J = M[rig.joints.index('grip' + k)]; q = np.array(q) * [-1 if k == 'R' else 1, 1, 1]; return J[:, :3] @ ((at + A @ q - rig.at['grip' + k]) @ rig.at['gripR' + k]) + J[:, 3]

def slack(rig, poses, length, end, high, pulled=False, feet=None):
    """How much longer each slack piece is than the straight line between its hand and its foot: (poses, 2). See strap()."""
    if feet is None: feet = round_soles(rig, poses[0], high)[[0, -1]]
    far = np.array([[np.linalg.norm(foot - in_hand(rig, M, k, IN_FIST[rig.sex][0])) for k, foot in zip('LR', feet)] for M in poses]); near, most = far.min(0), far[0]
    return TAUT + (length - most - TAUT) * np.clip((far - near) / (most - near), 0, 1) if pulled else length - far

def strap(rig, poses, length, end, high, pulled=False):
    """The parts, and both ends of each in every pose: (poses, parts, 6). `length` is that of the slack piece between a hand and a foot, `end` that of the end that hangs over a fist,
    and `high` how high the band is on the soles. A strap that is `pulled` loses its slack while the hands come to the feet, and the ends over the fists get longer by as much."""
    sole = round_soles(rig, poses[0], high); feet = sole[[0, -1]]; places = []; line = IN_FIST[rig.sex]; x, y, z = line[-1]
    for M, loose in zip(poses, slack(rig, poses, length, end, high, pulled, feet)):
        chain = []
        for k, foot, extra in zip('LR', feet, loose):
            fist = [in_hand(rig, M, k, q) for q in line]; free = np.linalg.norm(foot - fist[0]) + extra; over = [fist[-1]] + [in_hand(rig, M, k, (x + up, y, z + side)) for side, up in OVER]
            down = over[-1] - [0, max(.02, end + length - free - np.linalg.norm(np.diff(over, axis=0), axis=1).sum()), 0]; hangs = slack_piece(fist[0], foot, free); half = SLACK // 2
            # Each piece starts at its lower end: the shortest turn of a box that points straight down is not the same from one frame to the next.
            chain += [(down, over[-1]), *zip(over[1:], over), *zip(fist, fist[1:]), *zip(hangs[1:half + 1], hangs), *zip(hangs[half:], hangs[half + 1:])]
        places.append(np.array([*chain, *zip(sole, sole[1:])]).reshape(-1, 6))
    one = [GATHERED] * (1 + len(OVER) + 2) + list(np.linspace(GATHERED, WIDE, SLACK))
    return [[props.BOX, THIN, deep, props.STRAP] for deep in one * 2] + [[props.BOX, WIDE, THIN, props.STRAP]] * SOLES, np.array(places)
