"""The yoga poses: key poses for Wanda's keyframes, hold times, modifications, and wrong forms in content/poses.md.

Every function gets the figure and gives its clips by the last part of their id: '' is the default, '__left' the other side,
'__modified' the beginner modification, and '__wrong__<label>' a wrong form. docs/ASSET-PIPELINE.md explains how to add a pose.
"""
import props
from engine import Clip, Flat, Free, Key, Kneel, Moment, Palm, both, fit, np, pose as solve

POSES = {}
def pose(id, modification=None):
    """`modification` is the index of the modified clip in Wanda's list of modifications."""
    def add(f): POSES[id] = f, modification; return f
    return add

SIDE = both(lambda sd: Free((.16, -1, .02), tw=88))  # arms beside the body, palms to the thighs


# --- Mountain Pose

STAND = Key(feet=both(lambda sd: Flat(sd * .092, .06, sd * 4)), hands=SIDE, knee=174, lean=0, bend=4, nod=0)
TALL = STAND.but(hands=both(lambda sd: Free((.17, -1, .0), tw=22)), knee=175.5, bend=1, nod=-1)

def mountain(stand=STAND, tall=TALL, **more):
    # Start (exhale), entry (inhale), pose, exit (exhale)
    return Clip([Moment(2, stand), Moment(2, tall)], 6, [Moment(2, stand)],
                [(0, 'exhale'), (2, 'inhale'), (4, 'exhale'), (7, 'inhale'), (10, 'exhale')], **more)

@pose('mountain-pose', modification=0)
def mountain_pose(f):
    wide = both(lambda sd: Flat(sd * .125, .06, sd * 4)); back = -.162 * f.S      # behind the shoulder blades and the seat
    return {
        '': mountain(),
        '__modified': mountain(STAND.but(feet=wide), TALL.but(feet=wide), props=[('wall', props.wall(back))]),
        '__wrong__ribs-pushed-forward': mountain(tall=TALL.but(lean=6, bend=-9, nod=2)),
        '__wrong__shoulders-raised': mountain(tall=TALL.but(shoulders=both(lambda sd: (0, .030, 0)))),
    }


# --- Hands and knees

def fours(f, apart=.10, y=0, hands=.165):
    """Wrists under the shoulders, knees under the hips, and the back as flat as the length of the arms allows."""
    make = lambda lean, z: Key(feet=both(lambda sd: Kneel(sd * apart, 0, y=y)), hands=both(lambda sd: Palm(sd * hands, z)), hips=(0, .5, 0),
                               lean=lean, nod=5, shoulders=both(lambda sd: (0, 0, -.015)))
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

HEAD_BLANKET = .04      # the thin folded blanket on the floor, under the two blocks
HEAD_NOTE = ('The head support must be firm: put a block on its medium side on top of a second block that lies on its low, wide side. '
             'One thin folded blanket on the floor under them makes up the last few centimeters.')

def childs(f, chest=22, bend=24, nod=11, cushion=False):
    """`chest` is how far the trunk rises above the floor: the hips go where they reach it. The blanket under the shins is 25 mm thick. `cushion` fills the gap between hips and heels.
    The neck stays in line with the spine, so the support comes up to the head."""
    S, y = f.S, .025
    table = fours(f, .30, y, .235)      # the hands go past the blankets under the block
    table = table.but(feet={k: Kneel(t.x, t.z, y=y, toe_in=20) for k, t in table.feet.items()})      # wide knees, and the heels under the hips
    kneel = table.but(hands=both(lambda sd: Free((.36, -1, .0), tw=88)), lean=0, bend=3, nod=0, shoulders=both(lambda sd: (0, 0, 0)))
    top = HEAD_BLANKET + .25
    make = lambda z, back: table.but(hands=both(lambda sd: Palm(sd * .25, z, inward=6)), hips=(0, .4, back), lean=60, bend=bend, nod=nod, breath=(2.5, -1), forehead=top)
    rest = fit(f, make, (.50, -.31), dict(elbowL=155, trunk=chest))
    M, w = solve(f, rest, rest); skin = f.head_skin(M); at = skin[skin[:, 1] < top + .01][:, 2].mean() + .035 * S      # under the forehead, not the mouth
    low, blocks = props.head_stack(at, HEAD_BLANKET); blankets = low + props.blanket(0, -.28 * S, .76, .92 * S, 0, y)
    if cushion: blankets += [cushion_between(f, M, -.385 * S)]
    return Clip([Moment(2, kneel), Moment(3, table), Moment(3, rest, dict(handL=(0, .55), handR=(.15, .7)))], 8, [Moment(2.5, table, dict(handL=(.3, .85), handR=(.45, 1))), Moment(2.5, kneel)],
                [(0, 'exhale'), (2, 'inhale'), (5, 'exhale'), (8, 'inhale'), (12, 'exhale'), (16, 'inhale'), (18.5, 'exhale')],
                props=[('blanket', blankets), ('block', blocks)], note=HEAD_NOTE, rig='palm-bend', camera=(62, 14))

@pose('childs-pose', modification=0)
def childs_pose(f):
    return {'': childs(f), '__modified': childs(f, 20.8, 28, 12, cushion=True)}
