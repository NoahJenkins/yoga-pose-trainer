"""Makes the bodies with a spine that curves, from the bodies with one joint at the waist:

    python3 tools/talktofit/yoga/spine.py

The skin, the picture, and the arms and legs stay the same. Only the trunk changes: three joints, spine1 to spine3, go between the
pelvis and the chest, and the skin between the top of the pelvis and the lower chest follows the joints next to its height. A body is
`<rig>-spine-<male|female>`, a file of its own, so that clips on the other bodies stay as they are.
"""
import json
import sys
from pathlib import Path
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'motions'))
from rig import Rig  # noqa: E402

NAMES = ('pelvis', 'spine1', 'spine2', 'spine3', 'chest')
# Heights as shares of the body height. The skin at a middle follows only that joint. The pelvis and chest are stiff below and above theirs.
MIDDLES = np.array((.565, .610, .655, .700, .745))
# The places where two neighbours turn: half way between their middles, and nearer to the back than to the belly, like a spine.
TURNS = (MIDDLES[1:] + MIDDLES[:-1]) / 2
DEPTH = -.020
SHARE = np.linspace(0, 1, len(NAMES))      # of the bend between the pelvis and the chest

def smooth(x, low, high):
    t = np.clip((x - low) / (high - low), 0, 1); return t * t * (3 - 2 * t)

def shares(y, z):
    """How much the skin at each height and depth follows each joint. The averages round off the corners of the curve.
    The ribs in front are stiff, so they go with the chest from lower down than the back does."""
    y = y + (MIDDLES[-1] - .70) * smooth(y, .60, .70) * smooth(z, .0, .04)
    return np.array([np.mean([np.interp(y + d, MIDDLES, e) for d in np.linspace(-.014, .014, 5)], axis=0) for e in np.eye(len(NAMES))]).T

def write(name, sex, folder):
    rig = Rig(f'body-{name}-{sex}', folder); J = rig.joints; joints = J + [n for n in NAMES if n not in J]
    trunk = [J.index('pelvis'), J.index('chest')]; weight = np.hstack([rig.weight, np.zeros((len(rig.rest), len(joints) - len(J)))])
    whole = weight[:, trunk].sum(1); weight[:, trunk] = 0
    weight[:, [joints.index(n) for n in NAMES]] = shares(rig.rest[:, 1] / rig.h, rig.rest[:, 2] / rig.h) * whole[:, None]
    save(rig, joints, weight, NAMES, folder / f'body-{name}-spine-{sex}')

def save(rig, joints, weight, changed, path):
    """Writes the body with other joints and weights. Only the numbers of the joints in `changed` are new."""
    weight[weight < .002] = 0; spans, bones, bind = [], [], []; old = {}
    for k, (v, b) in enumerate(zip(rig.owner, rig.bones)): old[v, b] = rig.bind[k]
    for v, row in enumerate(weight):
        used = np.nonzero(row)[0]; total = row.sum(); spans.append(len(used)); bones += list(used)
        for b in used:
            # Arms and legs keep their numbers, because a hand is stored in its own axes.
            bind.append((old[v, b] if joints[b] not in changed else np.append(rig.rest[v] * row[b], row[b])) / total)
    def raw(key): o, n = rig.header['layout'][key]; return rig.raw[o:o + n]
    layout, out = {}, b''
    for key, data in dict(weld=raw('weld'), uv=raw('uv'), indices=raw('indices'), spans=np.array(spans, 'u1').tobytes(), bones=np.array(bones, 'u1').tobytes(), bind=np.array(bind, '<f4').tobytes()).items():
        out += b'\0' * (-len(out) % 4); layout[key] = [len(out), len(data)]; out += data
    path.with_suffix('.bin').write_bytes(out); path.with_suffix('.json').write_text(json.dumps({**rig.header, 'layout': layout, 'joints': joints}, separators=(',', ':')) + '\n')
    new = Rig(path.name, path.parent); still = np.zeros((len(joints), 3, 4)); still[:, :, :3] = np.eye(3)
    for i, n in enumerate(joints):
        if n.startswith('grip'): still[i, :, :3], still[i, :, 3] = rig.at['gripR' + n[-1]], rig.at['grip' + n[-1]]
    print(f'{path.name}: {len(out) // 1024} KB, the resting skin differs by {1000 * abs(new.pose(still) - rig.rest).max():.3f} mm')

if __name__ == '__main__':
    for sex in ('male', 'female'): write('palm-bend', sex, Path(__file__).resolve().parents[3] / 'public/data/rigs')
