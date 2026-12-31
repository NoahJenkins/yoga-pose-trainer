"""The yoga poses: key poses for Wanda's keyframes, hold times, modifications, and wrong forms in content/poses.md.

Every function gets the figure and gives its clips by the last part of their id: '' is the default, '__left' the other side,
'__modified' the beginner modification, and '__wrong__<label>' a wrong form. docs/ASSET-PIPELINE.md explains how to add a pose.
"""
import props
from engine import Clip, Flat, Free, Key, Kneel, Moment, Palm, both, fit, found, np, pose as solve, replace

POSES = {}
def pose(id, modification=None):
    """`modification` is the index of the modified clip in Wanda's list of modifications."""
    def add(f): POSES[id] = f, modification; return f
    return add

SIDE = both(lambda sd: Free((.16, -1, .02), tw=88))  # arms beside the body, palms to the thighs


# --- Mountain Pose

STAND = Key(feet=both(lambda sd: Flat(sd * .092, .06, sd * 4)), hands=SIDE, knee=174, lean=0, bend=10, nod=-9)
TALL = STAND.but(hands=both(lambda sd: Free((.17, -1, .0), tw=22)), knee=175.5, bend=1, nod=-1, long=(.017, .016))

def mountain(stand=STAND, tall=TALL, **more):
    # Start (exhale), entry (inhale), pose, exit (exhale)
    return Clip([Moment(2, stand), Moment(2, tall)], 6, [Moment(2, stand)],
                [(0, 'exhale'), (2, 'inhale'), (4, 'exhale'), (7, 'inhale'), (10, 'exhale')], **more)

@pose('mountain-pose', modification=0)
def mountain_pose(f):
    wide = both(lambda sd: Flat(sd * .125, .06, sd * 4)); back = -.18 * f.S      # just behind the shoulder blades and the seat
    # The pelvis tilts, the lower back arches, and the whole chest with the lower ribs goes 2.5 cm forward. The feet stay.
    tall = found(f, TALL); w = solve(f, tall, tall)[1]; ahead = lambda now: 100 * (now['waist'] - w['waist'])[2]
    ribs = fit(f, lambda z: tall.but(hips=(0, tall.hips[1] - .003, tall.hips[2] + z), lean=6, bend=-5, nod=-1), (.01,), {ahead: 2.5})
    return {
        '': mountain(),
        '__modified': mountain(STAND.but(feet=wide), TALL.but(feet=wide), props=[('wall', props.wall(back))]),
        '__wrong__ribs-pushed-forward': mountain(tall=ribs),
        '__wrong__shoulders-raised': mountain(tall=TALL.but(shoulders=both(lambda sd: (0, .030, 0)))),
    }


# --- Hands and knees

def fours(f, apart=.10, y=0, hands=.165, forward=-.015):
    """Wrists under the shoulders, knees under the hips, and the back as flat as the length of the arms allows."""
    make = lambda lean, z: Key(feet=both(lambda sd: Kneel(sd * apart, 0, y=y)), hands=both(lambda sd: Palm(sd * hands, z)), hips=(0, .5, 0),
                               lean=lean, nod=5, shoulders=both(lambda sd: (0, 0, forward)))
    return fit(f, make, (84, .5), {'elbowL': 158, (lambda w: 100 * (w['wristL'] - w['shoulderL'])[2]): 0})


# --- Child's Pose

def cushion_between(f, M, z, width=.32, depth=.14):
    """A folded blanket on the heels at `z`, tilted like the calves and as thick as the gap there is, so that it carries the hips."""
    skin, own, names = f.rig.pose(M), f.rig.weight.argmax(1), f.rig.joints; part = lambda *n: np.isin(own, [i for i, j in enumerate(names) if j.startswith(n)]) & (abs(skin[:, 0]) < width / 2)
    calves, seat = skin[part('shin', 'foot')], skin[part('pelvis', 'thigh')]; top = lambda at: calves[abs(calves[:, 2] - at) < .015][:, 1].max()
    a, b = z - depth / 2, z + depth / 2; along = np.array([top(b) - top(a), b - a]); along /= np.linalg.norm(along); up = np.array([along[1], -along[0]])
    over = lambda q: q[abs((q[:, 1:] - [0, z]) @ along) < depth / 2][:, 1:] @ up; low = over(calves).max(); high = over(seat[seat[:, 1] > low]).min(); mid = np.array([0, z]) @ along
    assert high - low > .02, f'no room for a blanket between the hips and heels ({1000 * (high - low):.0f} mm)'
    ends = [along * mid + up * h for h in (low, high)]; return [props.BOX, width, depth, props.CLOTH, 0, *ends[0], 0, *ends[1]]

def feet_for_shins(f, make, backs=(0, -.31)):
    """How far the feet turn so that the middle of the shins rests on the ground, on average over a clip that moves the hips over `backs`."""
    def gap(foot):
        out = []
        for back in backs:
            key = make(foot, back); M = solve(f, key, key)[0]; out += [f.mid_shins[k](M)[:, 1].min() - key.feet[k].y for k in 'LR']
        return (min(out) + max(out)) / 2
    low, high = 140., 185.      # more turn brings the ankle down
    for _ in range(12):
        mid = (low + high) / 2; low, high = (mid, high) if gap(mid) > .001 else (low, mid)
    return mid

HEAD_BLANKET = .04      # the thin folded blanket on the floor, under the two blocks
HEAD_NOTE = ('The head support must be firm: put a block on its medium side on top of a second block that lies on its low, wide side. '
             'One thin folded blanket on the floor under them makes up the last few centimeters.')

def childs(f, chest=22, bend=24, nod=11, cushion=False):
    """`chest` is how far the trunk rises above the floor: the hips go where they reach it. The blanket under the shins is 25 mm thick. `cushion` fills the gap between hips and heels.
    The neck stays in line with the spine, so the support comes up to the head."""
    S, y = f.S, .025
    table = fours(f, .30, y, .26, .005)      # the hands go past the blanket under the blocks, and the chest over them
    # Wide knees, and the heels under the hips. The feet go over the back edge of the blanket, so that the shins lie on it.
    on = lambda key, foot: key.but(feet={k: Kneel(t.x, t.z, foot, y=y, toe_in=20, drop=y) for k, t in table.feet.items()})
    table = on(table, feet_for_shins(f, lambda foot, back: on(table, foot).but(hips=(0, .4, back))))
    table = table.but(hands={k: replace(t, el=(1.2, 0, -1)) for k, t in table.hands.items()})      # the elbows stay away from the ribs
    kneel = table.but(hands=both(lambda sd: Free((.36, -1, .0), tw=88)), lean=0, bend=3, nod=0, shoulders=both(lambda sd: (0, 0, 0)))
    top = HEAD_BLANKET + .25
    make = lambda z, back: table.but(hands=both(lambda sd: Palm(sd * .27, z, inward=6, around=.045)), hips=(0, .4, back), lean=60, bend=bend, nod=nod, breath=(2.5, -1), forehead=top)
    rest = fit(f, make, (.50, -.31), dict(elbowL=155, trunk=chest))
    M, w = solve(f, rest, rest); skin = f.head_skin(M); at = skin[skin[:, 1] < top + .01][:, 2].mean() + .035 * S      # under the forehead, not the mouth
    low, blocks = props.head_stack(at, HEAD_BLANKET); blankets = low + props.blanket(0, -.085 * S, .76, .53 * S, 0, y)
    if cushion: blankets += [cushion_between(f, M, -.385 * S)]
    return Clip([Moment(2, kneel), Moment(3, table), Moment(3, rest, dict(handL=(0, .55), handR=(.15, .7)))], 8, [Moment(2.5, table, dict(handL=(.3, .85), handR=(.45, 1))), Moment(2.5, kneel)],
                [(0, 'exhale'), (2, 'inhale'), (5, 'exhale'), (8, 'inhale'), (12, 'exhale'), (16, 'inhale'), (18.5, 'exhale')],
                props=[('blanket', blankets), ('block', blocks)], note=HEAD_NOTE, rig='palm-bend', camera=(62, 14))

@pose('childs-pose', modification=0)
def childs_pose(f):
    return {'': childs(f), '__modified': childs(f, 20.8, 28, 12, cushion=True)}
