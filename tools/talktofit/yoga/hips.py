"""Makes the bodies whose thighs turn outward like real ones, from the bodies with a spine that curves:

    python3 tools/talktofit/yoga/hips.py

When a thigh turns around its own length, the skin of the buttock and the groin stays with the pelvis, and the skin of the middle of the
thigh turns fully. With one joint, the buttock turned along and left the seat of crossed legs. Two joints, hip0 and hip1, go between the
pelvis and each thigh: hip0 swings with the thigh but does not turn, and hip1 turns half as much. The skin at rest stays the same. A body
is `<rig>-hips-<male|female>`, a file of its own, so that clips on the other bodies stay as they are.
"""
import sys
from pathlib import Path
import numpy as np
from spine import Rig, save

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'motions'))
from body import Body  # noqa: E402

NAMES = ('hip0', 'hip1', 'thigh')
TURN = dict(hip0=0, hip1=.5)      # the share of the turn of the thigh
MIDDLES = (.08, .32, .56)      # from the hip (0) to the knee (1): the skin there follows only that joint

def write(name, sex, folder):
    rig = Rig(f'body-{name}-{sex}', folder); p = Body(rig).p; new = [n + k for k in 'LR' for n in NAMES[:2]]; joints = rig.joints + new
    weight = np.hstack([rig.weight, np.zeros((len(rig.rest), len(new)))])
    for k in 'LR':
        line = p['knee' + k] - p['hip' + k]; along = (rig.rest - p['hip' + k]) @ line / (line @ line); whole = weight[:, joints.index('thigh' + k)].copy()
        for n, share in zip(NAMES, np.eye(3)): weight[:, joints.index(n + k)] = whole * np.mean([np.interp(along + d, MIDDLES, share) for d in np.linspace(-.06, .06, 5)], axis=0)
    save(rig, joints, weight, {n + k for k in 'LR' for n in NAMES}, folder / f'body-{name}-hips-{sex}')

if __name__ == '__main__':
    for sex in ('male', 'female'): write('palm-bend-spine', sex, Path(__file__).resolve().parents[3] / 'public/data/rigs')
