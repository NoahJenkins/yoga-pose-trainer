"""The yoga poses: key poses for Wanda's keyframes, hold times, modifications, and wrong forms in content/poses.md.

Every function gets the figure and gives its clips by the last part of their id: '' is the default, '__left' the other side,
'__modified' the beginner modification, and '__wrong__<label>' a wrong form. docs/ASSET-PIPELINE.md explains how to add a pose.
"""
from functools import cache
import props
from engine import OTHER, Clip, Flat, Free, Hang, Key, Kneel, Lie, Moment, OnBody, OnLeg, OnWall, Palm, Rounded, angles, belly, both, fit, found, lerp, mirrored, rounding, np, pose as solve, replace, pitch, roll, yaw

POSES = {}
def pose(id, modification=None, rig='palm'):
    """`modification` is the index of the modified clip in Wanda's list of modifications. `rig` is the body: see docs/ASSET-PIPELINE.md."""
    def add(f): POSES[id] = f, modification, rig; return f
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
    if f.arm < .50: ribs = ribs.but(hands=both(lambda sd: Free((.20, -1, .0), tw=22)))      # clear of the thighs, which go forward
    return {
        '': mountain(),
        '__modified': mountain(STAND.but(feet=wide), TALL.but(feet=wide), props=[('wall', props.wall(back))]),
        '__wrong__ribs-pushed-forward': mountain(tall=ribs),
        '__wrong__shoulders-raised': mountain(tall=TALL.but(shoulders=both(lambda sd: (0, .030, 0)))),
    }


# --- Chair Pose

PRAYER = both(lambda sd: OnBody((.002, -.125, .27), (0, 1, .35), (-1, 0, 0)))      # palms together in front of the breastbone
CHAIR = STAND.but(hands=PRAYER, bend=4, nod=-4)

CHAIR_NOTE = 'The chair stands ready behind you in case you need to sit down. Use a stable one, and put it against a wall so that it cannot slide.'

def sit(f, stand=CHAIR, knee=125, trunk=62.5, **more):
    """The hips go back and down. The middle of the feet carries the weight, and the trunk leans from the hips."""
    return found(f, fit(f, lambda lean: stand.but(knee=knee, lean=lean, bend=9, nod=-20, **more), (32,), dict(trunk=trunk)))

def chair(f, held, stand=CHAIR, **more):
    return Clip([Moment(2, stand), Moment(4, held)], 6, [Moment(4, stand)], [(0, 'inhale'), (2, 'exhale'), (6, 'inhale'), (9, 'exhale'), (12, 'inhale')], **more)

@pose('chair-pose', modification=1, rig='palm-bend-spine')
def chair_pose(f):
    held = sit(f); _, y, z = held.hips; seat = -.165 * f.S - .225      # the front edge of the seat is just behind the calves
    ready = dict(props=[('chair', props.chair(0, seat))], note=CHAIR_NOTE, camera=(50, 10))
    # One hand is on a wall from the start, a little above the shoulder, so that the wrist does not bend back too far. The bend of the knees is small.
    feet = dict(L=Flat(-.06, -.092, -90), R=Flat(-.06, .092, -90)); by = lambda far: CHAIR.but(feet=feet, turn=-90, hands=dict(PRAYER, R=OnWall(.17, 1.51, far)))
    wall = fit(f, by, (.48 * f.S,), dict(elbowR=155)); far = wall.hands['R'].far      # soft while standing, so that the arm does not pull the body along
    w = solve(f, held, held)[1]; rib = lambda now: 100 * (now['waist'] - w['waist'])[2]
    return {
        '': chair(f, held, **ready),
        '__modified': chair(f, sit(f, wall, 150, 73), wall, props=[('wall', props.wall(-far, 'x'))], camera=(25, 10)),
        '__wrong__knees-slightly-inward': chair(f, held.but(knees_in=dict(L=.025, R=.025)), **ready),
        # The heels come up, and the knees and the trunk go forward over the toes.
        '__wrong__weight-toward-toes': chair(f, held.but(feet={k: replace(t, heel=4) for k, t in held.feet.items()}, hips=(0, y + .004, z + .045)), **ready),
        # The pelvis tips 7° forward and the lower back arches. The depth stays.
        '__wrong__ribs-flaring': chair(f, fit(f, lambda ahead: held.but(lean=held.lean + 7, bend=held.bend - 9, hips=(0, y, z + ahead)), (.01,), {rib: 1.9}), **ready),
    }


# --- Half Forward Fold and Standing Forward Fold

UPRIGHT = STAND.but(feet=both(lambda sd: Flat(sd * .105, .06, sd * 4)), bend=4, nod=-4)      # the feet under the outside of the hips, so that the kneecaps stay in line with the middle toes
# For the deep fold the feet are 3 cm farther out and the weight is 2 cm more to the front, so that the belly finds more room.
OPEN = UPRIGHT.but(feet=both(lambda sd: Flat(sd * .135, .06, sd * 8)), ahead=.02)
NECK = -12      # from the chest, which looks further down than the line of a flat back

@cache
def flat(f):
    """The bend of a flat back: the lower back is hollow by 4-6 cm when standing, and here by 3.1 cm, near the 2.6 cm of Tabletop on the female body."""
    low, high = 0., 60.
    for _ in range(12):
        mid = (low + high) / 2; key = UPRIGHT.but(hips=(0, 1, 0), lean=60, bend=mid, hands=SIDE); low, high = (mid, high) if rounding(f.rig, solve(f, key, key)[0]) < -.031 else (low, mid)
    return mid

def on_thighs(f, down, make):
    """`make(hands)` is a key. Gives it with the palms on the skin of the front of the thighs, `down` metres below the hip joints, and along their slope. The skin gives way by 3 mm."""
    hands = lambda front, slope: both(lambda sd: OnBody((.035, -down, front), (-.08, -1, slope), (0, -slope, -1), (1, .2, -.35), 'thigh', .018)); front, slope = .11, 0.
    for _ in range(12):
        key = make(hands(front, slope)); heel, fingers = (deep - .003 for deep in f.into_legs(*solve(f, key, key)))
        if max(abs(heel), abs(fingers)) < .0015: break
        front += .5 * (heel + fingers) / f.S; slope += .5 * (fingers - heel) / .10
    return make(hands(front, slope))

def upright(f, base=UPRIGHT): return on_thighs(f, .05, lambda hands: found(f, base.but(hands=hands)))

def hinge(f, trunk, knee, down, base=UPRIGHT):
    """The hips go back, the trunk tilts from them with a long back to `trunk` degrees above the floor, and the middle of the feet carries the weight. The hands are on the thighs."""
    return on_thighs(f, down, lambda hands: found(f, fit(f, lambda lean: base.but(knee=knee, lean=lean, hands=hands, bend=flat(f), nod=NECK), (70 - trunk,), dict(trunk=trunk))))

def supported(f, trunk, x, y, base=UPRIGHT):
    """The same with both hands on a support, `x` to each side and `y` metres high, and `trunk` below 0 when the head is lower than the hips. 
    The elbows point back and the hands are 4 cm ahead of the shoulders, so that the wrists bend back less than a right angle. The shoulders go forward to the hands as much as the arms need, 2-4 cm."""
    hands = lambda z: both(lambda sd: Palm(sd * x, z, y=y, clear=.09, el=(.45, 0, -1))); ahead = lambda w: 100 * (w['wristL'] - w['shoulderL'])[2]
    return found(f, fit(f, lambda lean, z, forward: base.but(knee=149.5, lean=lean, hands=hands(z), shoulders=both(lambda sd: (0, 0, forward)), breath=(-.8, .6), bend=flat(f), nod=NECK), (75 - trunk, .2, .03), {'trunk': trunk, 'elbowL': 152, ahead: 4}))

SEAT_NOTE = 'Use a stable chair without wheels, and put it on a mat or a floor where it cannot slide. Keep your face clear of its back.'      # not against a wall, which would be just in front of the head

def on_chair(f, base=UPRIGHT):
    """A flat back 20° above the floor needs a support of about 48 cm, so the hands are on the seat of a chair, not on a block of 23 cm. Gives the key and the chair."""
    held = supported(f, 17, .165, .45, base); return held, ('chair', props.chair(0, held.hands['L'].z * f.S + .13, back=1))

def rounded(f, held, bend, elbow=152, **more):
    """The back is `bend` degrees rounder, and the hands stay on their support."""
    return found(f, fit(f, lambda lean: held.but(hips=None, lean=lean, bend=held.bend + bend, **more), (held.lean,), dict(elbowL=elbow)))

# One hand reaches the support, or leaves it, before the other. The feet carry the weight all the time.
LAND, LEAVE = dict(handL=(0, .95), handR=(.08, 1)), dict(handL=(0, .8), handR=(.05, .9))

@pose('half-forward-fold', modification=1, rig='palm-bend-spine')
def half_forward_fold(f):
    stand, half, high = upright(f), hinge(f, 45, 155, .25), hinge(f, 45, 150, .15); held, chair = on_chair(f)
    breath = [(0, 'inhale'), (2, 'exhale'), (4, 'inhale'), (6, 'exhale'), (8, 'inhale'), (12, 'exhale'), (16, 'inhale')]
    fold = lambda held, **more: Clip([Moment(2, stand), Moment(3, half), Moment(3, held, LAND)], 8, [Moment(2.3, half, LEAVE), Moment(2.7, stand)], breath, props=[chair], note=SEAT_NOTE, camera=(75, 10), soft_hips=True, **more)
    return {
        '': fold(held),
        '__modified': Clip([Moment(2, stand), Moment(4, high)], 8, [Moment(5, stand)], [(0, 'inhale'), (2, 'exhale'), (6, 'inhale'), (10, 'exhale'), (14, 'inhale')], camera=(60, 10)),
        '__wrong__upper-back-rounded': fold(rounded(f, held, 14.5, nod=held.nod + 8), upper=True),
    }

@pose('standing-forward-fold', modification=0, rig='palm-bend-spine')
def standing_forward_fold(f):
    # On the way out the trunk stops about halfway, with the hands on the thighs, and is never faster than in Half Forward Fold.
    stand, half, level = upright(f, OPEN), hinge(f, 45, 150, .25, OPEN), hinge(f, 30, 149, .29, OPEN); seat, chair = on_chair(f, OPEN); held = supported(f, -20.5, .235, .15, OPEN)
    blocks = 'block', [p for sd in (-1, 1) for p in props.block(sd * .215 * f.S, held.hands['L'].z * f.S, .15, turned=True)]
    breath = [(0, 'inhale'), (2, 'exhale'), (5, 'inhale'), (7, 'exhale'), (10, 'inhale'), (14, 'exhale'), (18, 'inhale'), (21, 'exhale')]
    fold = lambda held, prop, out=(Moment(2.9, level, LEAVE), Moment(3.1, stand)), **more: Clip([Moment(2, stand), Moment(4, half), Moment(4, held, LAND)], 8, [*out], breath, props=[prop], soft_hips=True, **more)
    return {
        '': fold(held, blocks, camera=(60, 10)),
        '__modified': fold(seat, chair, (Moment(2.6, half, LEAVE), Moment(3.4, stand)), note=SEAT_NOTE, camera=(75, 10)),
        '__wrong__legs-straightened': fold(rounded(f, held, 9, 155, knee=167), blocks, camera=(60, 10)),
    }


# --- Hands and knees

def fours(f, apart=.10, y=0, hands=.165, forward=-.015, elbow=158, bend=0, blocks=0, start=84):
    """Wrists under the shoulders, knees under the hips, and the back as flat as the length of the arms allows."""
    make = lambda lean, z: Key(feet=both(lambda sd: Kneel(sd * apart, 0, y=y)), hands=both(lambda sd: Palm(sd * hands, z, y=blocks)), hips=(0, .5, 0),
                               lean=lean, bend=bend, nod=5, shoulders=both(lambda sd: (0, 0, forward)))
    return fit(f, make, (start, .5), {'elbowL': elbow, (lambda w: 100 * (w['wristL'] - w['shoulderL'])[2]): 0})


# --- Child's Pose

def cushion_between(f, M, z, width=.32, depth=.14):
    """A folded blanket on the heels at `z`, tilted like the calves and as thick as the gap there is, so that it carries the hips."""
    skin, own, names = f.rig.pose(M), f.rig.weight.argmax(1), f.rig.joints; part = lambda *n: np.isin(own, [i for i, j in enumerate(names) if j.startswith(n)]) & (abs(skin[:, 0]) < width / 2)
    calves, seat = skin[part('shin', 'foot')], skin[part('pelvis', 'thigh')]; top = lambda at: calves[abs(calves[:, 2] - at) < .015][:, 1].max()
    a, b = z - depth / 2, z + depth / 2; along = np.array([top(b) - top(a), b - a]); along /= np.linalg.norm(along); up = np.array([along[1], -along[0]])
    over = lambda q: q[abs((q[:, 1:] - [0, z]) @ along) < depth / 2][:, 1:] @ up; low = over(calves).max(); high = over(seat[seat[:, 1] > low]).min(); mid = np.array([0, z]) @ along
    assert high - low > .02, f'no room for a blanket between the hips and heels ({1000 * (high - low):.0f} mm)'
    ends = [along * mid + up * h for h in (low, high)]; return [props.BOX, width, depth, props.CLOTH, 0, *ends[0], 0, *ends[1]]

def feet_for_shins(f, make, backs=(0, -.31), above=.001):
    """How far the feet turn so that the middle of the shins rests on the ground, on average over a clip that moves the hips over `backs`."""
    def gap(foot):
        out = []
        for back in backs:
            key = make(foot, back); M = solve(f, key, key)[0]; out += [f.mid_shins[k](M)[:, 1].min() - key.feet[k].y for k in 'LR']
        return (min(out) + max(out)) / 2
    low, high = 140., 185.      # more turn brings the ankle down
    for _ in range(12):
        mid = (low + high) / 2; low, high = (mid, high) if gap(mid) > above else (low, mid)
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
    make = lambda z, back: table.but(hands=both(lambda sd: Palm(sd * .27, z, inward=6, clear=.12, el=(1.2, 0, -1))), hips=(0, .4, back), lean=60, bend=bend, nod=nod, breath=(2.5, -1), forehead=top)
    rest = fit(f, make, (.50, -.31), dict(elbowL=155, trunk=chest))
    # The palms stay where they are while the hips go back and come forward again. The hips of the table follow them, so that the shoulders are over the wrists. The lungs are full there, which makes the elbows about 15° straighter.
    table = fit(f, lambda lean, back: table.but(hands=rest.hands, hips=(0, .5, back), lean=lean), (table.lean, 0), {'elbowL': 145, (lambda w: 100 * (w['wristL'] - w['shoulderL'])[2]): 0}); kneel = kneel.but(feet=table.feet)
    one = table.but(hands=dict(table.hands, L=Free((.60, -1, -.45), (.3, .3, -1), 108, 150)))      # on the way up one hand is off the ground, beside the blocks, before the other leaves it
    M, w = solve(f, rest, rest); skin = f.head_skin(M); at = skin[skin[:, 1] < top + .01][:, 2].mean() + .035 * S      # under the forehead, not the mouth
    low, blocks = props.head_stack(at, HEAD_BLANKET); blankets = low + props.blanket(0, -.085 * S, .76, .53 * S, 0, y)
    if cushion: blankets += [cushion_between(f, M, -.385 * S)]
    return Clip([Moment(2, kneel), Moment(3, table), Moment(3, rest)], 8, [Moment(1.6, table), Moment(.8, one), Moment(2.6, kneel, dict(handR=(0, .9)))],
                [(0, 'exhale'), (2, 'inhale'), (5, 'exhale'), (8, 'inhale'), (12, 'exhale'), (16, 'inhale'), (18.4, 'exhale')],
                props=[('blanket', blankets), ('block', blocks)], note=HEAD_NOTE, camera=(62, 14))

@pose('childs-pose', modification=0, rig='palm-bend')
def childs_pose(f):
    return {'': childs(f), '__modified': childs(f, 20.8, 28, 12, cushion=True)}


# --- Cat–Cow

def beside(f):
    """Where the hands are below the shoulders, a little to the outside, so that the arms stay out of the chest."""
    return f.p['shoulderR'][0] / f.S + .018

def shins_down(f, key, **more):
    """The same kneeling key, with the feet turned so that the shins rest on the ground. The feet turn only until their tops
    lie flat, because more would lift the toes. A thin shin gets the last millimetres from knees and feet that give way."""
    on = lambda foot, press=0: key.but(feet={k: replace(t, foot=foot, press=press, **more) for k, t in key.feet.items()})
    foot = min(152, feet_for_shins(f, lambda foot, back: on(foot), backs=(0,), above=.003)); flat = on(foot); M = solve(f, flat, flat)[0]
    return on(foot, max(0, max(f.mid_shins[k](M)[:, 1].min() - t.y for k, t in flat.feet.items()) - .0053))

def cat_cow(f, y=0, cow=None, **more):
    """The loop is Cow (inhale), Cat (exhale), and back to neutral (inhale)."""
    table = shins_down(f, fours(f, y=y, hands=beside(f), forward=-.01, elbow=163, bend=24), drop=y).but(breath=(-.4, .3))      # on a blanket, the feet go over its back edge. The movement is the breath
    # The pelvis tilts forward, the belly comes down by 3-4 cm, and the head follows the chest.
    arch = fit(f, lambda lean: table.but(lean=lean, bend=-10, nod=-8), (table.lean + 20,), dict(elbowL=163))
    # The pelvis tucks, the whole back rounds, and the arms stay long and soft. A round back is shorter, so the hips come a little forward to keep the shoulders over the wrists.
    curl = lambda w: np.degrees(np.arctan2(w['chest'][2, 1], w['chest'][1, 1])) + angles(w)['trunk'] - 90      # of the chest from the line between hips and neck
    ahead = lambda w: 100 * (w['shoulderL'] - w['wristL'])[2]
    cat = fit(f, lambda lean, bend, z: table.but(hips=(0, .5, z), lean=lean, bend=bend, nod=6, shoulders=both(lambda sd: (0, 0, .03))), (table.lean - 38, 84, .05), {'elbowL': 150, curl: 40, ahead: -3})
    table, arch = cow(table, arch) if cow else (table, arch)
    return Clip([Moment(2, table)], [Moment(4, arch), Moment(4, cat), Moment(2, table)], [Moment(2, table)],
                [(0, 'exhale'), (2, 'inhale'), (6, 'exhale'), (10, 'inhale'), (12, 'exhale')], camera=(62, 12), **more)

@pose('cat-cow', modification=0, rig='palm-bend-spine')
def cat_cow_pose(f):
    def sag(key):
        """The chest sinks between the shoulder blades, which stay where they are, as do the elbows."""
        return fit(f, lambda lean: key.but(lean=lean, shoulders=both(lambda sd: (.015, 0, -.040))), (key.lean + 6,), dict(elbowL=angles(solve(f, key, key)[1])['elbowL'] + 1))
    return {
        '': cat_cow(f),
        '__modified': cat_cow(f, .03, props=[('blanket', props.blanket(0, -.085 * f.S, .50, .53 * f.S, 0, .03))]),
        '__wrong__mostly-the-neck-moves': cat_cow(f, cow=lambda table, cow: (table, table.but(nod=table.nod - 10))),
        '__wrong__sagging-between-shoulders': cat_cow(f, cow=lambda table, cow: (sag(table), sag(cow))),
    }


# --- Tabletop

def tabletop(f, y=0, change=lambda table: table, **more):
    """From upright kneeling the trunk hinges at the hips until both palms are on the ground. On the way out the hips go back a little, and one hand is off the ground before the other leaves it."""
    hands = beside(f); table = shins_down(f, fours(f, y=y, hands=hands, forward=-.01, elbow=168, bend=40), drop=y)
    level = lambda key, elbow=168: fit(f, lambda lean: key.but(lean=lean), (key.lean,), dict(elbowL=elbow)); table = level(table.but(nod=-1, hands={k: replace(t, clear=.12) for k, t in table.hands.items()}))      # again, because the shins are lower now
    kneel = table.but(hands=both(lambda sd: Free((.28, -1, .04), tw=88)), lean=0, bend=8, nod=-5, shoulders=both(lambda sd: (0, 0, 0))); held = change(table)
    land, back = level(held, 154), level(held.but(hips=(0, .5, -.05)), 150)      # soft elbows, so that a hand does not drag when it lands or leaves
    one = back.but(hands=dict(back.hands, L=Free((.30, -1, -.55), (.3, .3, -1), 108, 150)))      # the other palm still rests
    return Clip([Moment(2, kneel), Moment(3.3, land), Moment(.7, held)], 8, [Moment(.6, back), Moment(1, one), Moment(2.4, kneel, dict(handR=(0, .9)))],
                [(0, 'inhale'), (2, 'exhale'), (6, 'inhale'), (10, 'exhale'), (14, 'inhale')], camera=(62, 12), **more)

@pose('tabletop', modification=0, rig='palm-bend-spine')
def tabletop_pose(f):
    def forward(table):
        """The hands go 7 cm forward, and the shoulders stay."""
        w = solve(f, table, table)[1]; ahead = lambda now: 100 * (now['wristL'] - now['shoulderL'])[2]
        return fit(f, lambda z, lean: table.but(hands={k: replace(t, z=z) for k, t in table.hands.items()}, lean=lean), (table.hands['L'].z + .07, table.lean), {ahead: ahead(w) + 7, 'elbowL': 168})
    def sag(table):
        """The pelvis tips forward and the back arches, so that the belly comes down. The head stays in line with the chest."""
        low = belly(f); start = low(solve(f, table, table)[0])
        drop = lambda bend: fit(f, lambda lean: table.but(lean=lean, bend=bend), (table.lean + (table.bend - bend) / 2,), dict(elbowL=168))
        a, b = table.bend - 50, table.bend
        for _ in range(12):
            mid = (a + b) / 2; key = drop(mid); a, b = (mid, b) if start - low(solve(f, key, key)[0]) > .035 else (a, mid)
        return key
    return {
        '': tabletop(f),
        '__modified': tabletop(f, .03, props=[('blanket', props.blanket(0, -.085 * f.S, .50, .53 * f.S, 0, .03))]),
        '__wrong__hands-too-far-forward': tabletop(f, change=forward),
        '__wrong__back-slightly-sagging': tabletop(f, change=sag),
    }


# --- Thread the Needle

def deltoid(f, M, w, k='L'):
    """The skin around a shoulder joint."""
    skin = f.rig.pose(M)[f.rig.weight.argmax(1) == f.rig.joints.index('upper' + k)]; return skin[np.linalg.norm(skin - w['shoulder' + k], axis=1) < .095 * f.S]

ACROSS = Free((-.14, .5, 1), (1, .45, 0), 66, 60, chest=True)      # the arm hangs from the turned chest, with the hand below the breastbone
GLIDE = Free((-.7, .4, 1), (1, .5, 0), 40, 22, chest=True)         # the same arm, farther to the left, with the palm up

def threaded(f, table, top):
    """The right arm lies below the left one, and the right shoulder and the side of the head rest at the height `top`. The chest turns to the left by about 42 degrees from the pelvis, and the neck bends to the side until both of them rest.
    The left hand stands farther out, so that the head has room beside it. The pelvis turns a little to the right, so that the head comes down between the fingers of hands and knees. It does not shift to the side, because the shins would roll.
    The right shoulder reaches forward, or its arm would press into the chest. `L` is the right side of the figure."""
    hands = dict(L=Palm(.39, .386, inward=92, up=20, clear=.08, el=(0, .18, -1)), R=replace(table.hands['R'], x=.312, z=table.hands['R'].z + .09, inward=-29, el=(1, 0, -.2))); a, b = -45., 45.
    sink = .0085 if f.arm > .50 else .004      # the arm beside the shoulder is a little lower, and lies on the blanket too
    for _ in range(14):
        tilt = (a + b) / 2; key = found(f, table.but(hands=hands, turn=-11.6, twist=41.5, side=6.4, look=8, tilt=tilt, bend=33, nod=0, lean=118, hips=(0, .5, -.016), forehead=top, shoulders=dict(L=(.026, .003, .068), R=(0, 0, .03)), rests=dict(upperL=top), breath=(-.3, .2)))
        M, w = solve(f, key, key); a, b = (a, tilt) if deltoid(f, M, w)[:, 1].min() > top + sink else (tilt, b)
    return key

def two_blankets(f, low, high, sd=1):
    """One folded blanket behind the hands for the shoulder, and one ahead of the thumbs and between the fingers for the head. In hands and knees no single one has room for both between the hands.
    The shoulder and the head rest 5 cm or more from every edge, where the blanket does not give way. `sd` -1 is for the other side."""
    x, width, back, wide = (-.139, .187, .614, .30) if f.arm > .50 else (-.104, .166, .592, .22)
    return [*props.blanket(sd * x, .3, width, .174, low, high), *props.blanket(0, back + .12, wide, .24, low, high)]

NEEDLE_NOTE = 'Fold a thin blanket under your knees and shins. Before you start, fold two blankets, each about 15 cm high: lay one just behind your right hand, where your right shoulder comes down, and one between your fingertips for the side of your head. First step your left hand out to the side, so that your head has room beside it. For the other side, move the shoulder blanket behind your left hand, and step your right hand out.'

@pose('thread-the-needle', modification=1, rig='palm-bend-spine-hips')
def thread_the_needle(f):
    table = shins_down(f, fours(f, y=PAD, hands=beside(f) + .012, forward=-.01, elbow=158, bend=35), drop=PAD); table = table.but(hands=dict(L=replace(table.hands['L'], clear=.243, el=(.8, 0, -.7)), R=replace(table.hands['R'], clear=.10, around=.04)))
    def thread(top=.15, side=lambda key: key, above=False, **more):
        """The arm goes below the other one only after the chest has turned, so that it stays clear of the ribs. With `above`, the shoulder and the head stay up, without blankets for them."""
        held = threaded(f, table, .15)
        wide = fit(f, lambda lean: table.but(lean=lean, hands={**table.hands, 'R': held.hands['R']}), (table.lean + 6,), {'elbowR': 161})      # the chest sinks while the left hand steps out, or that arm would be too short and pull the body down in one frame
        part = lambda x, lean, hand, rest=held: wide.but(**{n: lerp(getattr(wide, n), getattr(rest, n), x) for n in ('turn', 'twist', 'side', 'look', 'tilt', 'bend')}, hips=tuple(lerp(np.array(wide.hips), np.array(rest.hips), x)), nod=0, lean=lean, hands={**held.hands, 'L': hand})
        over = lambda x, hand: fit(f, lambda lean: part(x, lean, hand), (table.lean + 8,), {'elbowR': 155})      # the chest comes down as it turns, or the left arm would not reach the floor
        across = over(.3, ACROSS)
        if above:
            forward = dict(L=(.019, .02, .05), R=(0, 0, 0)); under = []
            held = fit(f, lambda lean, x: part(.6, lean, replace(held.hands['L'], x=x, z=.42, el=(0, -.6, -.8))).but(shoulders=forward), (table.lean + 10, .36), {'elbowL': 160, 'elbowR': 160}).but(breath=(-.3, .2)); glide = over(.36, GLIDE)
        else:
            held = threaded(f, table, top); glide = over(.3, GLIDE); sd = -1 if side is mirrored else 1
            under = [('bolster', [*two_blankets(f, .115, top, sd), *two_blankets(f, 0, .115, sd)][0 if top > .115 else 2:])]      # the upper layers first, because the wrong form is without them
        glide = glide.but(shoulders=held.shoulders)
        # The way out is no faster than the way in.
        moments = [Moment(2, table), Moment(1.2, wide), Moment(2.2, across), Moment(1.4, glide), Moment(2.2, held)], [Moment(2.2, glide), Moment(1.4, across), Moment(2.2, wide), Moment(1.2, table)]
        enter, leave = ([Moment(m.seconds, side(m.key)) for m in some] for some in moments)
        return Clip(enter, 8, leave, [(0, 'inhale'), (2, 'exhale'), (5, 'inhale'), (7, 'exhale'), (9, 'inhale'), (13, 'exhale'), (17, 'inhale')], props=[*under, ('blanket', props.blanket(0, -.085 * f.S, .50, .53 * f.S, 0, PAD))], soft_hips=True, **dict(dict(camera=(62, 14), note=NEEDLE_NOTE), **more))
    return {
        '': thread(), '__left': thread(side=mirrored, camera=(-62, 14)),
        '__modified': thread(above=True, note='Fold a thin blanket under your knees and shins. First step your other hand out to the side. Rest the back of your moving hand on the floor on the other side, and keep your shoulder and your head up.'),
        '__wrong__head-support-removed': thread(top=.115, bare=2),
    }


# --- Puppy Pose

PUPPY_NOTE = 'Fold a thick blanket, about 6 cm high, under your knees and shins. Lay the block on its low, wide side where your forehead comes down, and let it carry only the weight of your head.'
KNEES = .06      # the folded blanket under the knees and shins. It lets the trunk slope more than a thin one, with the same neck

def puppy(f, far=.30, out=.03, top=.10, under=0, bend=None, nod=-18, sag=0, prop=None, note=PUPPY_NOTE, **more):
    """From hands and knees the hands walk forward, one after the other, while the hips stay over the knees. Then the chest comes down between the arms until the forearms rest at the height `under` and the forehead at `top`.
    `far` is how far the hands walk, and `sag` how much lower the belly is than in the correct form. The back is as long as on hands and knees: with more of a hollow, the belly goes into the thighs."""
    bend = bend or (38 if f.arm > .50 else 30)
    own, names = f.rig.weight.argmax(1), f.rig.joints; fore = Rounded(f.rig, np.flatnonzero(np.isin(own, [i for i, j in enumerate(names) if j.startswith('fore')])))
    h = beside(f) + (.005 if f.arm > .50 else .037)      # the thumbs stay beside the block
    hand = lambda sd, at, x=0: Palm(sd * (h + x), at, y=under, el=(.6, -1, -.3), around=.03, clear=.05)
    table = shins_down(f, fours(f, .17, y=KNEES, hands=h, forward=-.01, elbow=158, bend=35, blocks=under, start=60 if under else 84), drop=KNEES); z = table.hands['L'].z; table = table.but(hands=both(lambda sd: hand(sd, z)))
    def rest(bend, correct=None):
        """The shoulders come down until the forearms touch. A sagging back pushes the head forward: half of that goes into the hips, and the head moves by the rest. `correct` is the skin of the head in the correct form."""
        down = along = 0.
        for _ in range(30):
            key = found(f, table.but(hands=both(lambda sd: hand(sd, z + far, out)), bend=bend, nod=nod, forehead=top, lean=120, shoulders=both(lambda sd: (0, .5 * down, down)), hips=(0, table.hips[1], along), rests=dict(foreL=under, foreR=under), breath=(-.2, .12)))
            M = solve(f, key, key)[0]; low = fore(M)[:, 1].min() - under; head = f.head_skin(M); off = 0 if correct is None else (correct - head)[correct[:, 1] < top + .006][:, 2].mean() - along
            if max(abs(low), abs(off)) < .0005: break
            down += .8 * low; along += .4 * off
        return key, belly(f)(M), head
    held, high, correct = rest(bend)
    if sag:
        a, b = bend - 45., bend
        for _ in range(12): mid = (a + b) / 2; held, now, _ = rest(mid, correct); a, b = (mid, b) if high - now > sag else (a, mid)
    def walk(left, right, elbow):
        """The chest sinks as far as the straighter arm needs for its `elbow`, so that it does not pull the hips forward."""
        low, high = table.lean, table.lean + 50
        for _ in range(14):
            lean = (low + high) / 2; key = table.but(hands=dict(L=hand(-1, z + left, left / far * out), R=hand(1, z + right, right / far * out)), lean=lean, bend=35, nod=-4); a = angles(solve(f, key, key)[1])
            low, high = (lean, high) if max(a['elbowL'], a['elbowR']) > elbow else (low, lean)
        return key
    steps = [walk(far / 2, 0, 160), walk(far / 2, far, 158), walk(far, far, 156)]
    return Clip([Moment(2, table), Moment(1.2, steps[0]), Moment(1.5, steps[1]), Moment(1.3, steps[2]), Moment(3, held)], 8, [Moment(1.2, steps[2]), Moment(1.1, steps[1]), Moment(1.6, steps[0]), Moment(1.1, table)],
                [(0, 'inhale'), (2, 'exhale'), (5, 'inhale'), (7, 'exhale'), (9, 'inhale'), (13, 'exhale'), (17, 'inhale')], props=[('blanket', props.blanket(0, -.085 * f.S, .55, .53 * f.S, 0, KNEES)), prop(f, held)], note=note, camera=(62, 12), soft_hips=True, **more)

def under_forehead(f, key):
    M = solve(f, key, key)[0]; skin = f.head_skin(M); return 'block', props.block(0, skin[skin[:, 1] < key.forehead + .006][:, 2].mean(), key.forehead, turned=True)      # its narrow side leaves the hands room

CUSHION = .12      # a firm cushion, 70 x 50 cm, that carries the hands, the forearms, and the forehead

def cushion_for_arms(f, key):
    M, w = solve(f, key, key); own = f.rig.weight.argmax(1); arm = f.rig.pose(M)[np.isin(own, [i for i, j in enumerate(f.rig.joints) if j.startswith(('fore', 'grip', 'carp'))])]
    return 'bolster', props.blanket(0, (arm[:, 2].min() + arm[:, 2].max()) / 2, .70, .50, 0, CUSHION)

@pose('puppy-pose', modification=0, rig='palm-bend-spine-hips')
def puppy_pose(f):
    soft = 'Fold a thick blanket, about 6 cm high, under your knees and shins. Use a firm bolster or folded blankets, about 12 cm high, wide and deep enough for both hands, your forearms, and your forehead.'
    return {'': puppy(f, prop=under_forehead), '__modified': puppy(f, far=.20, top=CUSHION, under=CUSHION, nod=-5, prop=cushion_for_arms, note=soft), '__wrong__lower-back-slightly-sagging': puppy(f, sag=.022, prop=under_forehead, span=(.56, .68))}


# --- Downward-Facing Dog

def dog(f, table, held, pose=None):
    """The feet step back one after the other before the hips rise: from hands and knees they stand too near for a long back.
    `pose` is a wrong form of the held pose."""
    tucked = table.but(feet={k: replace(t, foot=60, press=0) for k, t in table.feet.items()})
    away = fit(f, lambda y, z: table.but(feet=held.feet, hips=(0, y, z), lean=.6 * table.lean + .4 * held.lean, bend=4), (.56, -.21), dict(elbowL=160, kneeL=125)); steps = dict(footL=(0, .5), footR=(.5, 1))
    return Clip([Moment(2, table), Moment(2, tucked), Moment(2, away, steps), Moment(2, pose or held)], 8, [Moment(1.7, away), Moment(1.7, tucked, steps), Moment(1.6, table)],
                [(0, 'exhale'), (2, 'inhale'), (4, 'exhale'), (8, 'inhale'), (12, 'exhale'), (16, 'inhale'), (17, 'exhale')], camera=(75, 10), note=TOES_NOTE, compact=True)

TOES_NOTE = 'Tuck your toes under before lifting your hips.'

def dog_at_wall(f):
    """Hands on a wall and the head above the heart. The figure faces -x, so that the wall does not hide it."""
    feet = dict(L=Flat(-.06, -.10, -90), R=Flat(-.06, .10, -90))
    def make(far, y):
        hands = both(lambda sd: OnWall(beside(f), y, far * f.S)); return Key(feet=feet, hands=hands, turn=-90, lean=62, bend=2, nod=0, knee=163)
    held = fit(f, make, (.63, 1.45), {'elbowL': 165, 'armL': 160}); far = held.hands['L'].far; stand = STAND.but(feet=feet, turn=-90, bend=3, nod=0)
    if f.arm < .50: stand = stand.but(hands=both(lambda sd: Free((.22, -1, .02), tw=88)))      # the thighs of the female body are wider, and the hands would hang in them
    raised = stand.but(hands=both(lambda sd: Free((.35, -.5, .85), (.7, -1, 0), 80, 120)))
    return Clip([Moment(2, stand), Moment(2, raised), Moment(4, held)], 8, [Moment(3, raised), Moment(2, stand)],
                [(0, 'exhale'), (2, 'inhale'), (4, 'exhale'), (8, 'inhale'), (12, 'exhale'), (16, 'inhale'), (17, 'exhale')], props=[('wall', props.wall(-far, 'x'))], camera=(25, 10))

@pose('downward-facing-dog', modification=0, rig='palm-bend')
def downward_facing_dog(f):
    table = shins_down(f, fours(f, hands=beside(f), elbow=165, bend=8)); ahead = lambda w: 100 * w['shoulderL'][2]
    def key(y, z, lean, feet, bend=0, up=.02):
        return table.but(feet=both(lambda sd: Flat(sd * .10, feet, sd * 2, 27)), hips=(0, y, z), lean=lean, bend=bend, nod=9, shoulders=both(lambda sd: (0, up, 0)))
    # The stance is as long as the arms need to come in line with the trunk, so that the head hangs between them without a bent neck.
    held = fit(f, key, (.71, -.27, 129, -.78), dict(kneeL=140, hipL=82, elbowL=165, armL=160)); _, y, z = held.hips; feet = held.feet['L'].z
    straight = fit(f, lambda y, z, lean: key(y, z, lean, feet, bend=8), (y, z, held.lean), dict(kneeL=165, elbowL=165, armL=160))
    # The hands and feet stay, the shoulders sink towards the hands, and the hips follow a little. The knees and hips stay bent.
    forward = fit(f, lambda y, z, lean: key(y, z, lean, feet, up=.045), (y + .02, z, held.lean - 3), {'hipL': 86.5, 'elbowL': 156, ahead: ahead(solve(f, held, held)[1]) + 4.4})
    return {'': dog(f, table, held), '__modified': dog_at_wall(f),
            '__wrong__legs-too-straight-back-rounded': dog(f, table, held, straight), '__wrong__weight-shifted-toward-hands': dog(f, table, held, forward)}


# --- Warrior I

@cache
def on_hips(f, up=.145):
    """The palms on the sides of the hips, with the fingers to the front and the elbows out. The skin gives way by 3 mm."""
    hands = lambda out, slope: both(lambda sd: OnBody((out, up, .0), (-slope, -.35, 1), (-1, -.1, -slope), (1, 0, -.9), 'pelvis')); out, slope = .17, .3
    for _ in range(20):
        key = STAND.but(hips=(0, 1, 0), hands=hands(out, slope)); heel, fingers = (deep - .003 for deep in f.into_legs(*solve(f, key, key), 'spine', 'chest'))
        if max(abs(heel), abs(fingers)) < .0015: break
        out += .35 * (heel + fingers) / f.S; slope += .35 * (heel - fingers) / .10
    return hands(out, slope)

def lunge(f, bent=122, hands=None, side=lambda key: key, wrong=lambda key: key, arms=(None, None, None), back=.58, mark='LR', **more):
    """The right foot (L) stays in front and points to +z. The left foot goes back and a little to the left, and points 45° out. The pelvis turns only as far to the front as that foot lets it.
    `wrong` changes the held pose. `arms` is where the hands are on the way to it, when both feet stand, and at the next two moments on the way out, if not at `hands`."""
    hands = hands or on_hips(f); front = Flat(-.092, .06, -2); ankle = lambda axis: lambda w: 100 * (w['kneeL'] - w['ankleL'])[axis]
    start = STAND.but(feet=dict(L=front, R=Flat(.092, .06, 4, tips=True)), hands=hands, bend=4, nod=-4)
    def make(y, z, back, out):
        return Key(feet=dict(L=replace(front, knee=(out, 0, 1)), R=Flat(.19, .06 - back, 45, tips=True)), hands=hands, hips=(.01, y, z), turn=16, twist=-12, look=-4, lean=3, bend=2, nod=-3)
    held = fit(f, make, (.78, -.36, .86, 0), {'kneeL': bent, 'kneeR': 168, ankle(2): 0, ankle(0): 0})
    stance = found(f, held.but(hips=None, knee=168, weight=back))      # both knees are almost straight, with this share of the weight on the back foot
    # The weight goes to the front foot before the other one leaves the floor. The toes come down first, and then the heel.
    ready = found(f, start.but(knee=166, weight=.10)); reach = found(f, held.but(feet=dict(held.feet, R=replace(held.feet['R'], heel=28)), hips=None, knee=164, weight=.43, lean=9, turn=10, twist=-8, look=-2)); start = found(f, start)
    back_leg = 'L' if side is mirrored else 'R'; held = wrong(held); with_arms = lambda key, hands: key.but(hands=hands) if hands else key
    turned = lambda *moments: [Moment(seconds, side(key)) for seconds, key in moments]
    return Clip(turned((2, start), (1.1, ready), (1.7, reach), (1.2, with_arms(stance, arms[0])), (4, held)), 8,
                turned((1, with_arms(stance, arms[1])), (1.1, with_arms(reach, arms[2])), (1.6, ready), (.8, start)),
                [(0, 'inhale'), (2, 'exhale'), (6, 'inhale'), (10, 'exhale'), (14, 'inhale'), (18, 'exhale')],
                sides={('Hip Flexors', 'stretched'): back_leg, ('Calves', 'stretched'): back_leg}, mark=mark, **dict(dict(camera=(50, 10), compact=True), **more))

WALL_NOTE = 'Stand beside the wall, close enough that one hand can rest on it all the time.'

@pose('warrior-i', modification=0, rig='palm-bend-spine')
def warrior_i(f):
    # A shorter stance and a small bend, with one hand on a wall from the start. It stays there while the body goes back and down. The hand is as high as the face,
    # beside the shoulder at the start and in front of it in the hold, with the fingers up and 31° forward, in line with the forearm of the hold, so that neither the shoulder, the forearm, nor the wrist turns far. The wall is beside the front leg, so that it is behind the figure from the side and from three-quarters.
    far = f.p['shoulderR'][0] + .42 * f.S; wall = lunge(f, 150, dict(on_hips(f), L=OnWall(.03, 1.63, far, (1.25, -.75, 2), turn=-90, inward=31)), back=.52, props=[('wall', props.wall(-far, 'x'))], note=WALL_NOTE, camera=(40, 10))
    def follow(key, ahead=0):
        """The hips go where both feet can stay, with the front knee `ahead` cm in front of its ankle and the back knee as soft as before."""
        return fit(f, lambda y, z: key.but(hips=(key.hips[0], y, z)), key.hips[1:], {(lambda w: 100 * (w['kneeL'] - w['ankleL'])[2]): ahead, 'kneeR': 168})
    raised = both(lambda sd: Free((.22, .84, .54), (1, 0, -.2), 12, 90, chest=True)); rib = lambda w: 100 * w['waist'][2]
    # In front of the hips and of the chest, so that the arms are clear of the body, and come down slowly.
    low = both(lambda sd: Free((.5, -.75, .6), (.6, -.5, -.6), 25, 90, chest=True)); level = both(lambda sd: Free((.36, -.1, .9), (.6, -.5, -.2), 18, 90, chest=True))
    def flaring(key):
        """The arms go up, the pelvis tips forward, and the skin over the ribs goes about 2.5 cm forward. The hollow of the lower back stays as it was."""
        before = rib(solve(f, key, key)[1]); return fit(f, lambda lean: key.but(hands=raised, lean=lean, bend=key.bend), (10,), {rib: before + 1.5})
    return {
        '': lunge(f), '__left': lunge(f, side=mirrored), '__modified': wall,
        '__wrong__front-knee-forward': lunge(f, wrong=lambda key: follow(key, 3.5), mark='L'),
        '__wrong__hips-turned-farther-forward': lunge(f, wrong=lambda key: follow(key.but(turn=key.turn - 10, twist=key.twist + 10))),
        '__wrong__ribs-flaring': lunge(f, wrong=flaring, arms=(low, level, low), arms_swing=True),
    }


# --- Low Lunge

PAD = .04      # the folded blanket under the knees and shins
LUNGE_NOTE = 'Stand two stable blocks upright, at their highest, just outside your shoulders, so that your front foot and knee have room between them. Turn their long sides forward, put each hand on the inner half of its block, and press straight down, so that they do not tip.'

def as_high(f, make, elbow):
    """The key with the trunk as high as hands on the floor let it, with this angle of the elbows."""
    high, low = 0., 85.
    for _ in range(14):
        mid = (high + low) / 2; key = make(mid); w = solve(f, key, key)[1]; high, low = (mid, low) if w['lean'] > mid + .05 or angles(w)['elbowR'] > elbow else (high, mid)      # the solver bends a trunk down whose hands do not reach
    return make(low)

def low(f, y=PAD, chair=False, side=lambda key: key, wrong=lambda key: key, **more):
    """From hands and knees the right foot (L) steps between the hands, and then the trunk comes up. They are on high blocks, so that the thigh has room below the chest, and the knee between the arms.
    With `chair`, the hand beside the kneeling leg goes from its block to the seat of a chair. `wrong` changes the held pose."""
    def start(y):
        table = shins_down(f, fours(f, y=y, hands=f.p['shoulderR'][0] / f.S + (.125 if f.arm > .50 else .10), forward=-.01, elbow=155, bend=20, blocks=.23), drop=y).but(breath=(-.5, .3)); return table.but(hands={k: replace(t, around=.10, el=(1.2, 0, -1)) for k, t in table.hands.items()})
    upright = dict(hands={k: replace(t, come=.10, el=(1, 0, -.5)) for k, t in on_hips(f, .23).items()}, lean=2, bend=3, nod=-3, shoulders=both(lambda sd: (0, 0, 0))); pads = start(PAD)
    held = fit(f, lambda foot: pads.but(feet=dict(L=Flat(-.10, foot, -2, level=.7, around=.17 if y else .235), R=pads.feet['R']), hips=(0, .5, .09), **upright), (.70,), {over_ankle: 0}); front = held.feet['L']
    table = start(y); back = replace(table.feet['R'], press=table.feet['R'].press + .001); held = held.but(feet=dict(L=front, R=back)); z = table.hands['L'].z; props_ = [('blanket', props.blanket(0, -.115 * f.S, .36, .47 * f.S, 0, PAD)), ('block', [p for sd in (-1, 1) for p in props.block(sd * (table.hands['R'].x * f.S + .02), z * f.S + .025, .23, across=.10)])]
    down = lambda feet, elbow: as_high(f, lambda lean: table.but(feet=feet, hips=(0, .5, 0), lean=lean, bend=50, nod=4, shoulders=both(lambda sd: (0, 0, .05))), elbow); ready, landed = down(table.feet, 155), down(held.feet, 160)
    held = wrong(held); leg = dict(L='L', R='R') if side is not mirrored else OTHER; turned = lambda *moments: [Moment(seconds, side(key), {name[:-1] + leg[name[-1]]: part for name, part in when.items()}) for seconds, key, when in moments]
    if chair:
        x, z = .39 if f.arm > .50 else .36, .14; held = held.but(hands=dict(held.hands, R=Palm(x, z, y=.45, inward=-12, around=.10, el=(1, 0, -1)))); props_.append(('chair', props.chair(x * f.S + .11, z * f.S - .12, open=True)))
    return Clip(turned((2, table, {}), (1.2, ready, {}), (2.8, landed, {}), (4, held, {})), 8, turned((2.8, landed, {}), (2.8, ready, {}), (.9, table, {})),
                [(0, 'inhale'), (2, 'exhale'), (6, 'inhale'), (10, 'exhale'), (14, 'inhale'), (18, 'exhale')], props=props_, note=LUNGE_NOTE + (' Put a stable chair without wheels beside your back leg, where it cannot slide.' if chair else ''), lift=.018, soft_hips=True,
                sides={('Hip Flexors', 'stretched'): leg['R'], ('Quads', 'stretched'): leg['R'], ('Quads', 'working'): leg['L'], ('Glutes', 'working'): leg['L']}, **dict(dict(camera=(50, 10)), **more))

def over_ankle(w): return 100 * (w['kneeL'] - w['ankleL'])[2]

@pose('low-lunge', modification=0, rig='palm-bend-spine')
def low_lunge(f):
    def forward(held):
        """The hips go forward until the front knee is 3.5 cm past its ankle. The heel stays down."""
        return fit(f, lambda z: held.but(hips=(0, .5, z)), (held.hips[2] + .04,), {over_ankle: 3.5})
    def arched(held):
        """The pelvis tips forward and the lower back arches, so that the lower ribs go 2.5 cm forward."""
        ribs = lambda w: 100 * w['waist'][2]; before = ribs(solve(f, held, held)[1]); return fit(f, lambda lean: held.but(lean=lean, bend=held.bend - 1.2 * (lean - held.lean)), (held.lean + 8,), {ribs: before + 1.6})
    return {
        '': low(f), '__left': low(f, side=mirrored), '__modified': low(f, chair=True),
        '__wrong__front-knee-too-far-forward': low(f, wrong=forward, mark='L'),
        '__wrong__lower-back-slightly-arched': low(f, wrong=arched, span=(.58, .68)),
        '__wrong__no-knee-padding': low(f, y=0, mark='R', bare=1),
    }


# --- Warrior II

def warrior(f, bent=122, back=.52, side=lambda key: key, wrong=lambda key: key, mark='LR'):
    """The right foot (L) is in front, towards -x, and the chest opens to +z. `back` is where the ball of the back foot stands."""
    start = TALL.but(feet=dict(L=Flat(-.06, -.092, -90), R=Flat(-.06, .092, -90)), hands=both(lambda sd: Free((.21, -1, .02), tw=88)), knee=174, turn=-90, long=(0, 0))
    # The arms stay level, also when the trunk leans. They are in the axes of the pelvis, which looks 12° towards the front foot.
    c, s = np.cos(np.radians(12)), np.sin(np.radians(12)); arms = both(lambda sd: Free((c, -.03, -sd * s), (-sd * s, -.45, -c), 9, 172))
    def make(x, y, front, out):
        return Key(feet=dict(L=Flat(-front, 0, -90, knee=(-1, 0, out)), R=Flat(back, .07, -8)), hands=arms, hips=(x, y, -.01), turn=-12, lean=1.5, twist=12, look=-62)
    knee = lambda axis: lambda w: 100 * (w['kneeL'] - w['ankleL'])[axis]      # over the ankle, and in line with the middle toes
    held = fit(f, make, (0, .76, .62, .1), {'kneeL': bent, 'kneeR': 173, knee(0): 0, knee(2): 0})
    low = both(lambda sd: Free((.52, -1, .06), tw=88))      # clear of the thighs, which go apart
    stance = found(f, held.but(hands=low, hips=None, knee=172, weight=.53, look=-20))      # both knees are almost straight
    # One foot after the other. In between, both feet stand and share the weight.
    between = found(f, start.but(feet=dict(L=held.feet['L'], R=start.feet['R']), turn=-75, knee=168, weight=.5, hands=low))
    turned = lambda *moments: [Moment(seconds, side(key)) for seconds, key in moments]
    back_leg = 'L' if side is mirrored else 'R'      # its hip is the one that opens
    return Clip(turned((2, start), (2, between), (2, stance), (4, wrong(held))), 8, turned((1.2, stance), (1.4, between), (1.4, start)),
                [(0, 'inhale'), (2, 'exhale'), (6, 'inhale'), (10, 'exhale'), (14, 'inhale'), (18, 'exhale')],
                sides={('Hip Flexors', 'stretched'): back_leg}, camera=(20, 10), compact=True, mark=mark)

@pose('warrior-ii', modification=0)
def warrior_ii(f):
    return {
        '': warrior(f), '__left': warrior(f, side=mirrored), '__modified': warrior(f, 142, .44),
        '__wrong__front-knee-slightly-inward': warrior(f, wrong=lambda key: key.but(knees_in=dict(L=.025, R=0)), mark='L'),
        # The legs and pelvis stay. The waist bends until the line from the hips to the neck leans 10°.
        '__wrong__torso-leaning-forward': warrior(f, wrong=lambda key: key.but(side=12.5)),
        '__wrong__shoulders-shrugged': warrior(f, wrong=lambda key: key.but(shoulders=both(lambda sd: (0, .030, 0)))),
    }


# --- Tree

TREE_NOTE = 'Stand beside the wall, close enough that one hand can rest on it all the time.'
ON_CALF = OnLeg(.07, 10, -.03, -8, knee=(.93, 0, .37))

def one_leg(stands='R'):
    """The muscles of the leg that stands work, and the raised leg stretches."""
    return {**{(name, 'working'): stands for name in ('Glutes', 'Abductors', 'Quads', 'Calves', 'Tibialis')}, **{(name, 'stretched'): OTHER[stands] for name in ('Adductors', 'Glutes')}}

def tree(f, side=lambda key: key, wrong=lambda key: key):
    """The left leg (R) stands. The weight goes over it first, then the right heel (L) comes up, and the sole goes to the calf."""
    start, kick = (kickstand(f, CHAIR.but(knee=173, bend=3, nod=-3), share) for share in (.5, 1)); held = found(f, kick.but(feet=dict(kick.feet, L=ON_CALF)))
    turned = lambda *moments: [Moment(seconds, side(key), {'foot' + ('R' if side is mirrored else 'L'): when}) for seconds, key, when in moments]
    return Clip(turned((2, start, (0, 1)), (3, kick, (.3, 1)), (3, wrong(held), (0, 1))), 8, turned((2, kick, (0, 1)), (2, start, (0, 1))),
                [(0, 'inhale'), (2, 'exhale'), (5, 'inhale'), (8, 'exhale'), (12, 'inhale'), (16, 'exhale')], mark='L', camera=(25, 10), sides=one_leg('L' if side is mirrored else 'R'))

def kickstand(f, stand, weight):
    """With the weight on the left foot, the right foot has turned out on the tips of its toes, which stay where they are, and its heel is up beside the left ankle. With half of the weight on each foot, both stand."""
    foot = replace(stand.feet['L'], tips=True, pivots=True); tip = f.tips['L'] - (f.ball - f.p['ankleL']) * (0, 0, 1)
    if weight != .5: x, _, z = (yaw(foot.turn) @ tip - yaw(-38) @ tip) / f.S; foot = replace(foot, x=foot.x + x, z=foot.z + z, turn=-38, heel=42, knee=(-1, 0, .8))
    return found(f, stand.but(feet=dict(stand.feet, L=foot), weight=weight))

@pose('tree-pose', modification=0, rig='palm-bend-spine-hips')
def tree_pose(f):
    hips = on_hips(f); wall = lambda far: CHAIR.but(knee=173, bend=3, nod=-3, hands=dict(hips, L=OnWall(0, 1.46, far, (1, -1, 0), turn=-90, inward=22)))
    kick = fit(f, lambda far: kickstand(f, wall(far), .85), (.50 * f.S,), dict(elbowL=150)); far = kick.hands['L'].far; start = kickstand(f, wall(far), .5)      # soft in the hold, so that the arm does not pull the body along
    def aside(key):
        """The pelvis goes 3.5 cm to the side of the raised leg. The left knee stays as soft as it was, and the chest stays where it was."""
        x, y, z = key.hips; neck = lambda w: 100 * w['neck'][0]; before = solve(f, key, key)[1]; d = before['hipR'] - before['ankleR']
        y += (float(np.sqrt(d @ d - (d[0] - .035) ** 2 - d[2] ** 2)) - d[1]) / f.S; return fit(f, lambda side: key.but(hips=(x - .035 / f.S, y, z), side=side), (-6,), {neck: neck(before)})
    return {
        '': tree(f), '__left': tree(f, mirrored),
        '__modified': Clip([Moment(2, start), Moment(4, kick, dict(footL=(.25, 1)))], 8, [Moment(4, start, dict(footL=(0, .75)))], [(0, 'inhale'), (2, 'exhale'), (6, 'inhale'), (10, 'exhale'), (14, 'inhale')],
                           props=[('wall', props.wall(-far, 'x'))], note=TREE_NOTE, camera=(25, 10), sides=one_leg()),
        '__wrong__hip-pushed-sideways': tree(f, wrong=aside),
    }


# --- Triangle

CHAIR_NOTE = 'Use a stable chair without wheels, and put it on a mat or a floor where it cannot slide.'

def mid(a, b, share):
    """The trunk of a key between two others."""
    return a.but(**{name: lerp(getattr(a, name), getattr(b, name), share) for name in ('lean', 'pside', 'side', 'twist', 'bend', 'nod')})

OVER, DOWN = .5, (.55, -1, .35)
def triangle(f, wide=1.2, height=.45, front=170, side=8, twist=14, ahead=.20, elbow=164, side_to=lambda key: key, wrong=lambda key: key):
    """The right foot (L) is in front, towards -x, the chest opens to +z, and the stance stays. The pelvis tilts over the front leg, and the right hand comes down on a support on the inside of the shin, straight below the shoulder when seen from the front."""
    hands = on_hips(f); feet = dict(L=Flat(-wide / 2, 0, -90), R=Flat(wide / 2, .07, -8)); across = lambda w: 100 * (w['wristL'] - w['shoulderL'])[0]
    make = lambda x, y, tilt, at: Key(feet=feet, hands=dict(hands, L=Palm(at, ahead, y=height, clear=.09)), hips=(x, y, .015), turn=-15, lean=3, pside=tilt, side=side, twist=twist, bend=2, nod=-3, breath=(-.8, .6))
    held = fit(f, make, (.05, .68, 42, -wide / 2 + .15), {'kneeL': front, 'kneeR': 172, across: 0, 'elbowL': elbow})
    straight = lambda key: fit(f, lambda x, y: key.but(hips=(x, y, .015)), (.05, .75), {'kneeL': max(front, 170), 'kneeR': 172})      # both legs are almost straight while the trunk is up
    start = straight(Key(feet=feet, hands=hands, turn=-15, twist=3, bend=4, nod=-4)); c, s = np.cos(np.radians(12)), np.sin(np.radians(12))
    reach = straight(start.but(hands=dict(hands, L=Free((c, -.03, s), (s, -.45, -c), 10, 172)), pside=6, side=3, twist=6))
    # Halfway, the arm points down to the seat, so that the hand arrives from above and the trunk never waits for it.
    over = straight(mid(reach, held, OVER).but(hands=dict(hands, L=Free(DOWN, (.3, -.3, -1), 14, 172))))
    low, high, sd = ('R', 'L', -1) if side_to is mirrored else ('L', 'R', 1); x, z = sd * held.hands['L'].x * f.S, held.hands['L'].z * f.S
    # The chair is as near to the leg as the thigh and shin let it. The block lies on its wide side, all of it well behind the front edge of the seat.
    support = [('chair', props.chair(x, z + .095 - (ahead - .20) * f.S, back=1, open=True))] + ([('block', props.block(x, z, .10, y=.45))] if height > .45 else [])
    turned = lambda *moments: [Moment(seconds, side_to(key)) for seconds, key in moments]
    return Clip(turned((2, start), (3, reach), (2, over), (2, wrong(held))), 8, turned((1.5, over), (1.4, reach), (2.1, start)),
                [(0, 'inhale'), (1, 'exhale'), (2, 'inhale'), (5, 'exhale'), (9, 'inhale'), (13, 'exhale'), (17, 'inhale'), (20, 'exhale')],
                props=support, note=CHAIR_NOTE + (' Lay the block on its wide side, with all of it on the seat, a few centimeters behind the front edge.' if height > .45 else ''), soft_hips=True, camera=(-20 * sd, 10), compact=True,
                sides={('Hamstrings', 'stretched'): low, ('Obliques', 'working'): low, ('Obliques', 'stretched'): high})

@pose('triangle-pose', modification=0, rig='palm-bend-spine')
def triangle_pose(f):
    def down(key):
        """The chest turns to the floor and the back rounds. The legs, the pelvis, and the hand stay, and the shoulder goes as far to the hand as the arm needs."""
        return fit(f, lambda out: key.but(twist=key.twist - 10, bend=key.bend + 7, shoulders=dict(key.shoulders, L=(out, 0, 0))), (.015,), {'elbowL': 164})
    return {'': triangle(f), '__left': triangle(f, side_to=mirrored), '__modified': triangle(f, height=.55, front=160, side=4, ahead=.22, elbow=160),
            '__wrong__chest-leaning-down': triangle(f, wrong=down)}


# --- Extended Side Angle

def forearm_down(f, key, theta=5, behind=-.04):
    """The right forearm (L) lies across the front thigh, `theta` degrees from straight across it, with the elbow `behind` metres from its middle and the hand hanging on the inside. The upper arm
    goes straight to the shoulder, so the elbow is where that meets the thigh, on the side of the knee. The skin gives way by 3 mm."""
    c, s = np.cos(np.radians(theta)), np.sin(np.radians(theta)); d = np.array([c, -s, 0]); high = .11; grip = np.linalg.norm(f.grip['L']); hangs = np.array([c, -s, -.3]) / np.hypot(1, .3); palm = np.array([-.3 * c, .3 * s, -1]) / np.hypot(1, .3)
    for _ in range(20):
        w = solve(f, key, key)[1]; up = (w['hipL'] - w['kneeL']) / np.linalg.norm(w['hipL'] - w['kneeL']); toes = w['turns']['L'] @ np.array([0, 0, 1.]); ahead = toes - up * (toes @ up); ahead /= np.linalg.norm(ahead)
        A = np.column_stack([np.cross(up, ahead), up, ahead]); shoulder = A.T @ (w['shoulderL'] - w['hipL'])
        left = f.upper ** 2 - (shoulder[0] - behind) ** 2 - (shoulder[2] - high) ** 2
        elbow = np.array([behind, shoulder[1] - np.sqrt(max(left, 0)), high]); at = (elbow + d * f.fore + hangs * grip) / f.S + palm * PALM; pole = elbow - (shoulder + elbow + d * f.fore) / 2
        key = key.but(hands=dict(key.hands, L=OnBody((-at[0], at[1], at[2]), (-hangs[0], *hangs[1:]), (-palm[0], *palm[1:]), (-pole[0], pole[1], pole[2]), 'thigh')))
        deep = f.deepest(solve(f, key, key)[0], ('fore0L', 'fore1L', 'fore2L'), ('thighL', 'shinL')); high += .8 * (deep - .003)
        if abs(deep - .003) < .0005: break
    if np.sqrt(f.upper ** 2 - min(left, 0)) > f.upper + .001: print(f'the elbow is {1000 * (np.sqrt(f.upper ** 2 - left) - f.upper):.1f} mm too far from the shoulder')
    return key

def palm_down(f, key, down=.26):
    """The right palm (L) lies across the front thigh, `down` metres below the hip joint, with a soft arm, so that the fingertips end above the kneecap. The skin gives way by 3 mm."""
    front, slope = .11, 0.
    for _ in range(12):
        key = key.but(hands=dict(key.hands, L=OnBody((-.01, -down, front), (-1.5, -1, slope), (0, -slope, -1), (1, .2, .2), 'thigh'))); heel, fingers = (deep - .003 for deep in f.into_legs(*solve(f, key, key)))
        if max(abs(heel), abs(fingers)) < .0015: break
        front += .5 * (heel + fingers) / f.S; slope += .5 * (fingers - heel) / .10
    return key

PALM = .03      # from the middle of the hand to the skin of the palm
def side_angle(f, trunk, knee=120, back=.58, front=None, turn=-15, side=12, twist=14, rest=forearm_down, side_to=lambda key: key, wrong=lambda key: key, **more):
    """The right foot (L) is in front, towards -x, and the chest opens to +z, as in Warrior II. The stance stays. The front knee bends over the ankle, or as far as it gets with the `front` foot at a fixed place, the pelvis tilts over the front thigh, and the forearm comes to rest on it."""
    hands = on_hips(f); ahead = lambda axis: lambda w: 100 * (w['kneeL'] - w['ankleL'])[axis]; goals = {'kneeL': knee, 'kneeR': 171}; feet = lambda front, out: dict(L=Flat(-front, 0, -90, knee=(-1, 0, out)), R=Flat(back, .07, -8))
    tilted = lambda tilt: Key(feet=feet(.42, .05), hands=hands, hips=(.15, .82, 0), turn=turn, lean=3, pside=tilt, side=side, twist=twist, bend=2, nod=-3, breath=(-.8, .6))
    down = fit(f, tilted, (80 - trunk,), dict(trunk=trunk)); legs_down = lambda goals, at: fit(f, lambda x, y, out, front=front: down.but(feet=feet(front, out), hips=(x, y, 0)), at, goals)
    down = legs_down({**goals, ahead(2): 0}, (.12, .74, .05)) if front else legs_down({**goals, ahead(2): 0, ahead(0): 0}, (.12, .74, .05, .36))
    held = rest(f, down); stand = held.feet; legs = lambda key, front: fit(f, lambda x, y: key.but(hips=(x, y, 0)), (.05, .78), {'kneeL': front, 'kneeR': 172})
    def bend(key):
        """The front knee bends to `knee`, but never past the ankle. The tilt of the pelvis lifts the back hip, so the knee bends less over the ankle while the trunk is up."""
        key = legs(key, knee); w = solve(f, key, key)[1]
        return key if ahead(0)(w) >= 0 else fit(f, lambda x, y: key.but(hips=(x, y, 0)), (.05, .78), {ahead(0): 0, 'kneeR': 172})
    start = legs(Key(feet=stand, hands=hands, turn=turn, twist=3, bend=4, nod=-4), 170); bent = bend(start.but(lean=1.5, twist=10, bend=2, nod=-3))
    # Halfway, the arm reaches over the front thigh, so that the forearm arrives from above.
    over = bend(mid(bent, down, .5).but(hands=dict(hands, L=Free((.8, -.75, .45), (.5, -.3, -1), 50, 172))))
    low, high, sd = ('R', 'L', -1) if side_to is mirrored else ('L', 'R', 1); turned = lambda *moments: [Moment(seconds, side_to(key)) for seconds, key in moments]
    return Clip(turned((2, start), (3, bent), (2, over), (2, wrong(held))), 8, turned((1.4, over), (1.4, bent), (1.6, start)),
                [(0, 'inhale'), (1.5, 'exhale'), (3.5, 'inhale'), (5, 'exhale'), (9, 'inhale'), (13, 'exhale'), (17, 'inhale'), (19.5, 'exhale')],
                soft_hips=True, compact=True, sides={('Obliques', 'working'): low, ('Obliques', 'stretched'): high, ('Lats', 'stretched'): high}, **dict(dict(camera=(-20 * sd, 10)), **more))

@pose('extended-side-angle', modification=1, rig='palm-bend-spine')
def extended_side_angle(f):
    def chest_down(key):
        """The chest turns to the floor. The legs, the pelvis, and the forearm stay, and the shoulder follows the arm."""
        elbow = solve(f, key, key)[1]['elbowL']; gap = lambda axis: lambda w: 100 * (w['elbowL'] - elbow)[axis]
        return fit(f, lambda out, up, ahead: key.but(twist=key.twist - 15, shoulders=dict(key.shoulders, L=(out, up, ahead))), (.01, .01, .01), {gap(0): 0, gap(1): 0, gap(2): 0})
    # Shallower: a smaller bend and a shorter stance, with the palm on the thigh, and the back close to a wall.
    # On the male body, whose thigh is thicker and arm longer, the forearm would come down on the kneecap. So the trunk is 2.5° higher, and the shoulder draws in by 2 cm.
    def on_thigh(f, key):
        return forearm_down(f, key.but(shoulders=dict(key.shoulders, L=(-.02 * (trunk > 37), 0, 0))))
    trunk = 37; key = side_angle(f, trunk, rest=on_thigh).enter[-1].key; w = solve(f, key, key)[1]; thigh = w['hipL'] - w['kneeL']
    if (w['elbowL'] - w['kneeL']) @ thigh / np.linalg.norm(thigh) < .07: trunk = 39.5
    # The wall is 3 cm behind the elbows while the hands are on the hips.
    easy = side_angle(f, 56, 140, front=.38, side=6, rest=palm_down); wall = min(f.rig.pose(solve(f, m.key, m.key)[0])[:, 2].min() for m in easy.enter) - .03; note = 'Stand with your back close to the wall, so that it can steady you. Do not lean your weight on it. Rest your hand above your knee, not on it.'
    return {'': side_angle(f, trunk, rest=on_thigh), '__left': side_angle(f, trunk, rest=on_thigh, side_to=mirrored), '__modified': replace(easy, props=[('wall', props.wall(wall))], note=note),
            '__wrong__chest-turning-downward': side_angle(f, trunk, rest=on_thigh, wrong=chest_down)}


# --- Wide-Legged Forward Fold

@pose('wide-legged-forward-fold', modification=0, rig='palm-bend-spine')
def wide_legged_forward_fold(f):
    """The feet are about 1.5 times as far apart as the shoulders, and they stay. The hands are on the hips, and on the seat of a chair in the hold, as in Half Forward Fold."""
    ahead = lambda w: 100 * (w['wristL'] - w['shoulderL'])[2]; hips = on_hips(f)
    def fold(knee, high, wide=.31, **more):
        apart, out = (.15, .45) if high == .45 else (.135 / f.S, .8)      # two blocks are side by side on the seat, and the elbows point out a little more
        base = UPRIGHT.but(feet=both(lambda sd: Flat(sd * wide, .06, 0)), hands=hips); stand = found(f, base)
        half = found(f, fit(f, lambda lean: base.but(knee=165, lean=lean, bend=flat(f), nod=NECK), (30,), dict(trunk=40)))
        # The height of the support, the soft knees, and the soft arms give the slope of the back.
        held = found(f, fit(f, lambda lean, z: base.but(knee=knee, lean=lean, hands=both(lambda sd: Palm(sd * apart, z, y=high, clear=.09, el=(out, 0, -1))), shoulders=both(lambda sd: (0, 0, .025)), breath=(-.8, .6), bend=flat(f), nod=NECK),
                                     (58, .25), {ahead: 4, 'elbowL': 154}))
        # Halfway, the arms hang beside the thighs, so that the hands come from the hips around the body.
        over = found(f, mid(half, held, .5).but(hands=both(lambda sd: Free((.45, -1, .25), (.5, .1, -1), 25, 130))))
        x, z = apart * f.S, held.hands['L'].z * f.S; props_ = [('chair', props.chair(0, z + (.13 if high == .45 else .075), back=1, open=True))] + ([('block', [p for sd in (-1, 1) for p in props.block(sd * x, z, .10, y=.45, turned=True)])] if high > .45 else [])
        return Clip([Moment(2, stand), Moment(4, half), Moment(1.5, over), Moment(1.5, held, LAND)], 8, [Moment(1.1, over, LEAVE), Moment(1.2, half), Moment(3.3, stand)], [(0, 'inhale'), (2, 'exhale'), (4, 'inhale'), (6, 'exhale'), (9, 'inhale'), (13, 'exhale'), (17, 'inhale')],
                    props=props_, note=SEAT_NOTE + (' Lay the blocks side by side on their wide sides, with all of each on the seat.' if high > .45 else ''), camera=(38, 12), soft_hips=True, **more)
    return {'': fold(164, .45), '__modified': fold(160, .55), '__wrong__stance-a-little-too-wide': fold(164, .45, wide=.31 + .0875 / f.S)}


# --- Sitting

BLOCK_NOTE = 'Use blocks that are high enough for soft elbows, or rest your hands on your thighs.'
BLANKET = .05      # a folded blanket that a figure sits on, in metres

def legs_out(f, key, knee, apart=.10, up=80):
    """Both legs are forward on the floor, and the heels are where the knees bend to `knee` degrees."""
    return fit(f, lambda z: key.but(feet=both(lambda sd: Lie(sd * apart, z, up, sd * 4))), (.80,), dict(kneeL=knee))

def roll_under(f, key):
    """A rolled blanket on the floor under both knees, as thick as the space there. The skin gives way by 2 mm."""
    M, w = solve(f, key, key); q = f.rig.pose(M); z = w['kneeL'][2] - .025; near = q[(abs(q[:, 2] - z) < .15) & (abs(q[:, 0]) < .25)]; low, high = .01, .2
    for _ in range(20):
        r = (low + high) / 2; low, high = (r, high) if (np.hypot(near[:, 1] - r, near[:, 2] - z) - r).min() > -.002 else (low, r)
    return props.bolster(0, z, .50, 2 * r, along='x')

@pose('staff-pose', modification=1, rig='palm-bend-spine')
def staff_pose(f):
    """The figure sits on a folded blanket, with both legs forward. The hands go from the thighs to blocks beside the hips, and the feet flex. An arm is too short for a flat hand on the floor beside a raised seat."""
    high, out, slump = (.10, .315, 32) if f.arm > .50 else (.15, .29, 40)      # a shorter arm needs a higher block for a soft elbow, and narrower hips a closer one. A back that is more hollow bends more until it has lost most of its hollow
    down = both(lambda sd: Palm(sd * out / f.S, 0, y=high, clear=.06, el=(.3, 0, -1))); base = Key(feet=None, hands=down, hips=(0, .15, 0), sit=BLANKET, bend=3, nod=-3, breath=(-.8, .6))
    resting = lambda hands: {k: replace(hand, over=0) for k, hand in hands.items()}      # they stay on the thighs in the first and last seconds
    def sit(knee, wrong=lambda key: key, roll=False, **more):
        tall = legs_out(f, base, knee, up=84); feet = {k: replace(task, up=62) for k, task in tall.feet.items()}      # the heels stay
        start = on_thighs(f, .24, lambda hands: base.but(feet=feet, hands=resting(hands), lean=-4, bend=8, nod=-4))
        # Halfway, the hands are in the air beside the thighs, so that they go around them.
        over = mid(start, tall, .5).but(feet={k: replace(task, up=73) for k, task in tall.feet.items()}, hands=both(lambda sd: Free((1.1, -1, -.25), (.3, 0, -1), 102, 150)))
        support = [('blanket', props.blanket(0, -.03, .38, .36, 0, BLANKET) + (roll_under(f, tall) if roll else [])), ('block', [p for sd in (-1, 1) for p in props.block(sd * out, .03, high, turned=True)])]
        return Clip([Moment(2, start), Moment(1.5, over), Moment(2, wrong(tall))], 8, [Moment(2, over), Moment(1.5, start)], [(0, 'exhale'), (2, 'inhale'), (5.5, 'exhale'), (9.5, 'inhale'), (13.5, 'exhale')], props=support, soft_hips=roll, note=BLOCK_NOTE, camera=(50, 12), **more)
    return {'': sit(167), '__modified': sit(150, roll=True), '__wrong__lower-back-rounded': sit(167, lambda key: key.but(lean=-15, bend=key.bend + slump, nod=-12), span=(.58, .68)),
            '__wrong__shoulders-shrugged': sit(167, lambda key: key.but(shoulders=both(lambda sd: (0, .026, 0))))}

@pose('seated-forward-fold', modification=0, rig='palm-hold-spine-hips')
def seated_forward_fold(f):
    """The figure sits on a folded blanket with soft knees and a strap around both feet, and tips forward from the hips. The hands hold the ends of the strap, which hang in a curve all the time, and the fists go forward less than the chest."""
    male = f.arm > .50
    def held(key, x, y, z, tw=88):
        """Both fists with the wrists at these places, in metres."""
        at = lambda axis: lambda w: 100 * w['wristR'][axis]
        return fit(f, lambda out, ahead, eb: key.but(hands=both(lambda sd: Free((out, -1, ahead), (.2, 0, -1), eb, tw))), (.15, .6, 60), {at(0): 100 * x, at(1): 100 * y, at(2): 100 * z})
    def fold(knee, high, trunk, start, end, loose, wrong=lambda key: key, pulled=None, **more):
        base = legs_out(f, Key(feet=None, hands=SIDE, hips=(0, .2, 0), sit=high, bend=3, nod=-3, breath=(-.8, .6)), knee, up=78)
        sit = held(base.but(lean=-3, bend=8, nod=-2), *start); tall = held(base, *start)
        low = fit(f, lambda lean: base.but(lean=lean, bend=6, nod=-2), (30,), dict(trunk=trunk)); low = held(wrong(low), *(pulled or end))
        return Clip([Moment(2, sit), Moment(3, tall), Moment(4, low)], 8, [Moment(4, sit)], [(0, 'exhale'), (2, 'inhale'), (5, 'exhale'), (9, 'inhale'), (13, 'exhale'), (17, 'inhale')],
                    props=[('blanket', props.blanket(0, -.03, .38, .36, 0, high)), ('strap', [])], strap=loose, soft_hips=True, camera=(75, 12), **more)
    start, end, pulled = ((.205, .36, .41), (.205, .345, .53), (.215, .345, .49)) if male else ((.19, .35, .37), (.19, .33, .49), (.20, .335, .45)); loose = (.525, .27, .13) if male else (.51, .26, .12)
    back = lambda place: (place[0], place[1] + .03, place[2] - .04)      # the feet are closer and the thighs higher when the knees bend more
    return {'': fold(155, BLANKET, 55, start, end, loose), '__modified': fold(135, .10, 60, back(start), back(end), (loose[0] - .02, *loose[1:])),
            '__wrong__pulling-on-the-strap': fold(155, BLANKET, 53, start, end, (*loose, True), pulled=pulled),
            '__wrong__back-rounded-forward': fold(155, BLANKET, 55, start, end, loose, lambda key: key.but(lean=key.lean - 4, bend=key.bend + 14, nod=key.nod + 6), upper=True)}

def on_knees(f, key, down):
    """The palms lie on top of the thighs of crossed legs, `down` metres from the hip joints, with the fingers to the knees. The skin gives way by 3 mm."""
    _, w = solve(f, key, key); hands = {}; Y = np.array([0, 1., 0])
    for sd, k in ((-1, 'L'), (1, 'R')):
        up = w['hip' + k] - w['knee' + k]; up /= np.linalg.norm(up); ahead = np.array(key.feet[k].knee, float); ahead -= up * (ahead @ up); ahead /= np.linalg.norm(ahead)
        A = np.column_stack([np.cross(up, ahead), up, ahead]); top = Y - up * up[1]; top /= np.linalg.norm(top); own = lambda v: tuple(A.T @ v * np.array([sd, 1, 1]))
        high, slope = .09, 0.
        for _ in range(14):
            hands[k] = OnBody(own(top * high - up * down), own(top * slope - up), own(-top - up * slope), own(np.array([sd, -.3, -.5])), 'thigh')
            now = key.but(hands={**key.hands, **hands}); heel, fingers = (deep - .003 for deep in f.into_legs(*solve(f, now, now), k=k))
            if max(abs(heel), abs(fingers)) < .0015: break
            high += .5 * (heel + fingers) / f.S; slope += .5 * (fingers - heel) / .10
    return key.but(hands=hands)

def crossed(numbers):
    """Crossed legs, the right one in front. For each leg: the ankle beyond the middle and in front of the hips, where the knee points (up, and out from the front), and how far the foot points and its sole turns."""
    legs = {}
    for sd, k, (x, z, up, out, point, sole) in zip((-1, 1), 'LR', numbers):
        e, a = np.radians((up, out)); legs[k] = Lie(-sd * x, z, point, 0, sole, (float(sd * np.cos(e) * np.sin(a)), float(np.sin(e)), float(np.cos(e) * np.cos(a))), 0, True)
    return legs

@pose('easy-pose', modification=1, rig='palm-bend-spine-hips')
def easy_pose(f):
    """The figure sits on a folded blanket with crossed legs, the right shin in front, or on a chair with both feet flat. The legs never move. The numbers of the crossed legs come from a search for places where both sides of the seat rest and no skin goes into other skin."""
    SEAT, CHAIR_SEAT = .12, .45
    legs = ((.112, .410, 9.1, 84.3, 36.9, -23), (.090, .222, 13.4, 75.6, 36.9, -24.4)) if f.arm > .50 else ((0.132, 0.410, -11.0, 41.7, 40.0, -24.9), (0.111, 0.219, -13.7, 34.1, 43.5, -24.5))
    base = Key(feet=None, hands=SIDE, hips=(0, .2, 0), bend=3, nod=-3, breath=(-.8, .6))
    def sit(tall, support, wrong=lambda key: key, **more):
        start = tall.but(lean=-3, bend=9, nod=2)
        return Clip([Moment(2, start), Moment(3, wrong(tall))], 12, [Moment(3, start)], [(0, 'exhale'), (2, 'inhale'), (5, 'exhale'), (8, 'inhale'), (11, 'exhale'), (14, 'inhale'), (17, 'exhale')], props=[support], camera=(25, 14), **more)
    floor = on_knees(f, base.but(feet=crossed(legs), sit=SEAT, front=.07), .27), ('blanket', props.blanket(0, -.10, .36, .34, 0, SEAT))
    high = fit(f, lambda z: base.but(hips=(0, CHAIR_SEAT + .1, 0), sit=CHAIR_SEAT, feet=both(lambda sd: Flat(sd * .10, z, sd * 4))), (.53,), dict(kneeL=95))
    chair_ = on_thighs(f, .27, lambda hands: high.but(hands={k: replace(hand, over=0) for k, hand in hands.items()})), ('chair', props.chair(0, 0, seat=CHAIR_SEAT))
    return {'': sit(*floor), '__modified': sit(*chair_, note=CHAIR_NOTE), '__wrong__slightly-slumped': sit(*floor, lambda key: key.but(lean=-10, bend=key.bend + 24, nod=3, hips=(0, .2, -.002)), span=(.58, .80))}

def joined(numbers):
    """The soles of the feet are together, and the knees are out to the sides. The ankles beside the middle and in front of the hips, where the knees point (up, and out from the front), and how each foot turns out, points up, and rolls: about -90, so that it lies on its outer edge and the soles face each other."""
    x, z, up, out, turn, toes, edge = numbers; e, a = np.radians((up, out))
    return both(lambda sd: Lie(sd * x, z, toes, sd * turn, edge, (float(sd * np.cos(e) * np.sin(a)), float(np.sin(e)), float(np.cos(e) * np.cos(a)))))

@pose('bound-angle', modification=1, rig='palm-bend-spine-hips')
def bound_angle(f):
    """The legs go from straight ahead to the soles together, and a block holds each outer thigh, where its underside is almost level. The numbers of the legs come from a search for places where the thighs lie well inside their blocks,
    both sides of the seat rest, and no skin goes into other skin."""
    male = f.arm > .50; SEAT, HIGH = .14 if male else .12, .10
    good, near, far = ((.087, .522, -7.5, 59.7, 1.7, 11.4, -95), (.087, .464, -8.2, 59.3, 1.6, 11.1, -95), (.086, .605, -8.5, 52.4, 1.4, 12.6, -95)) if male else ((.087, .520, -6.1, 65.8, 2.7, 9.4, -95), (.087, .464, -4.0, 73.1, 2.6, 9.4, -95), (.086, .607, 3.4, 97.8, 1.6, 11.2, -83.1))
    place, wide = ((.315, .083), (.290, .118)) if male else ((.285, .050), (.270, .105))
    base = Key(feet=None, hands=SIDE, hips=(0, SEAT + .1, 0), sit=SEAT - (.001 if male else 0), front=.07, bend=3, nod=-3, breath=(-.8, .6))
    # A folded blanket gives way 1 mm more below the heavier body, so that both sitting bones rest on it while the thighs turn.
    def sit(legs, block, over=.007 if male else .009, wrong=lambda key: key, **more):
        around_ = lambda key, over=0: key.but(hands={k: replace(hand, over=over, round=True) for k, hand in key.hands.items()}, feet={k: replace(task, slides=True) for k, task in key.feet.items()})
        held = around_(on_knees(f, base.but(feet=joined(legs), thighs=HIGH), .27))
        ahead = legs_out(f, base, 160, up=72); start = around_(on_thighs(f, .24, lambda hands: ahead.but(hands={k: replace(hand, over=0) for k, hand in hands.items()})), over)      # a thigh is thicker beside its front, where the hands pass first
        support = [('blanket', props.blanket(0, -.10, .36, .34, 0, SEAT)), ('block', [p for sd in (-1, 1) for p in props.block(sd * block[0], block[1], HIGH, turned=True)])]
        # The feet slide in while the knees fall open, so that no thigh presses into the belly, and the knees come down onto the blocks last.
        opens, closes = ({'knee' + k: knee for k in 'LR'} | {'foot' + k: foot for k in 'LR'} for knee, foot in (((0, .9), (.3, .85)), ((.1, 1), (.15, .7))))
        return Clip([Moment(2, start), Moment(4, wrong(held), opens)], 8, [Moment(4, start, closes)], [(0, 'inhale'), (2, 'exhale'), (6, 'inhale'), (10, 'exhale'), (14, 'inhale')], props=support, camera=(25, 18), **more)
    return {'': sit(good, place), '__modified': sit(far, wide), '__wrong__feet-pulled-closer': sit(near, place, .006 if male else .009),
            '__wrong__chest-collapsed': sit(good, place, wrong=lambda key: key.but(bend=key.bend + 17, lean=-4, nod=3, shoulders=both(lambda sd: (0, 0, .015))))}


# --- Supported Garland Pose

GARLAND_NOTE = 'Put a stable chair without wheels directly behind you, against a wall, so that it cannot slide. Choose one on which your hips are at the height of your knees or a little higher.'

def knee_in(w, k):
    """How far a knee is to the inside of the line from its ankle to the toes, in metres."""
    toes = w['turns'][k] @ np.array([0, 0, 1.]); inside = np.array([toes[2], 0, -toes[0]]) * (1 if k == 'L' else -1); return (w['knee' + k] - w['ankle' + k]) @ inside / np.hypot(toes[0], toes[2])

def before_heels(f, w):
    """How far the weight is in front of the backs of the heels of two flat feet, in metres."""
    return float(min((w['com'] - w['ankle' + k] - w['turns'][k] @ np.array([0, 0, f.heel - f.p['ankle' + k][2]]))[2] for k in 'LR'))

def heels_on(f, feet, high, deep=.045):
    """Lays the heels of two standing feet on a folded blanket that is `high` and reaches `deep` under them. Gives the feet and the blanket. The sole is rigid and slopes, so it is as far in the blanket at its front edge as it is above it at the back."""
    def sole(tilt):
        task = replace(feet['R'], heel=tilt, under=high); ankle, F = f.plant(task, 'R'); skin = f.foot['R'] @ F.T + ankle; back = skin[:, 2].min(); return task, skin[skin[:, 2] < back + deep], back
    low, tilt = 0., 20.
    for _ in range(20): mid_ = (low + tilt) / 2; low, tilt = (mid_, tilt) if sole(mid_)[1][:, 1].min() < high - .005 else (low, mid_)
    _, _, back = sole(tilt); return {k: replace(task, heel=tilt, under=high) for k, task in feet.items()}, ('blanket', props.blanket(0, back + deep - .07, .80, .14, 0, high))

@pose('garland-pose', modification=1, rig='palm-bend-spine-hips')
def garland_pose(f):
    """A shallow squat down to the front half of a chair. The feet stay, wider than the hips and turned out, and the knees go where the toes point.
    The trunk leans far enough that the feet carry all of the weight until the figure sits, comes upright on the seat, and leans again before the figure gets up."""
    def squat(blanket=0, wrong=lambda key: key):
        seat = (.51 if f.arm > .50 else .48) + blanket / 2      # a little above the knees of each body, which are higher when the heels are
        feet = both(lambda sd: Flat(sd * .285, .06, sd * 22, tracks=18)); feet, *cloth = heels_on(f, feet, blanket) if blanket else (feet,); stand = CHAIR.but(feet=feet)
        # The hands come up and the elbows go out a little, so that the forearms stay clear of the thighs while the trunk leans.
        hands = both(lambda sd: OnBody((.002, -.06 if f.arm > .50 else -.09, .30), (0, 1, .35), (-1, 0, 0), (1, -.3, 0))); base = stand.but(hands=hands, hips=(0, seat + .1, 0), sit=seat - .0015, bend=9); edge = lambda z: z * f.S + .09      # where the seat ends in front, seen from the hips. Farther back, the thighs would press on that edge
        down = fit(f, lambda lean, z: base.but(hips=(0, seat + .1, z), front=edge(z), lean=lean, bend=14, nod=-26), (36, -.36), {'trunk': 46, lambda w: 100 * before_heels(f, w): 5})
        # The pelvis rolls back on the sitting bones, so the hips go back only a little and nothing slides over the seat.
        z = down.hips[2] - .020 / f.S; held = fit(f, lambda lean: base.but(hips=(0, seat + .1, z), front=edge(z), lean=lean, nod=-26), (24,), {'trunk': 65}); down = down.but(front=held.front)
        return Clip([Moment(2, stand), Moment(3.3, down), Moment(1.7, wrong(held))], 6, [Moment(1.7, down), Moment(3.3, stand)], [(0, 'inhale'), (2, 'exhale'), (7, 'inhale'), (10, 'exhale'), (13, 'inhale')],
                    props=[('chair', props.chair(0, held.front - .21, seat=seat)), *cloth], note=GARLAND_NOTE + (' Fold the blanket flat, so that both heels rest on it at the same height, and keep it clear of the legs of the chair.' if blanket else ''), camera=(40, 12), soft_hips=True)
    return {'': squat(), '__modified': squat(blanket=.02), '__wrong__knees-slightly-inward': squat(wrong=lambda key: key.but(knees_in=dict(L=.023, R=.023)))}


# --- Poses on the back

def supine(f, **more):
    """The figure lies on its back with its knees bent, its feet flat, and its arms beside it. A thin folded blanket under the head keeps the face level. The back of the male body is thicker, so its blanket is higher."""
    male = f.arm > .50; pillow = .095 if male else .02
    key = Key(feet=both(lambda sd: Flat(sd * .10, .74, sd * 3, knee=(sd * .02, 1, .3))), hands=both(lambda sd: Palm(sd * (.22 if male else .19), .12 if male else .09, el=(1, -.5 if male else -.4, 0), clear=.02)), hips=(0, .1, 0), lean=-90, back=(0, pillow), bend=1, **more)
    return key, [('blanket', props.blanket(0, -.745 * f.S, .36, .25, 0, pillow))]

def touching(f, key, k, place, turn, *more, way=1):
    """Hand `k` rests on the skin of the thigh, `turn` degrees around. `place(far, turn)` is its task, `far` from the bone. The skin gives way by 3 mm."""
    far, more_turn = .13, 0.
    for _ in range(20):
        now = key.but(hands={**key.hands, k: place(far, turn, more_turn)}); heel, fingers = (deep - .003 for deep in f.into_legs(*solve(f, now, now), *more, k=k))
        if max(abs(heel), abs(fingers)) < .0015: break
        far += .4 * (heel + fingers) / f.S; more_turn += way * .5 * np.degrees((fingers - heel) / .10)
    return now

def behind_thigh(f, key, k, down, around):
    """The palm holds the thigh from behind, `down` metres from the hip joint and `around` degrees from the back of the thigh to its outside, with the fingers to the middle."""
    sin = lambda *degrees: np.sin(np.radians(degrees))
    def place(far, at, turn): (out, back), (s, c) = sin(at, 90 - at), sin(at + turn, 90 - at - turn); return OnBody((out * far, -down, -back * far), (-c, -.2, -s), (-s, 0, c), (1, .3, -.3), 'thigh')
    return touching(f, key, k, place, around)

def on_kneecap(f, key, k, slope=60, come=.265):
    """The palm lies on the kneecap of a bent knee, with the fingers to the shin. `slope` is how many degrees the kneecap looks up from the front of the thigh to its end."""
    sin = lambda *degrees: np.sin(np.radians(degrees)); knee = f.thigh / f.S
    def place(far, at, turn): (up, front), (s, c) = sin(at, 90 - at), sin(at + turn, 90 - at - turn); return OnBody((0, -knee - up * far, front * far), (-.1, -c, -s), (0, s, -c), (1, -.2, -.3), 'thigh', come=come)
    return touching(f, key, k, place, slope, 'shin', way=-1)


# --- Knees-to-Chest

@pose('knees-to-chest', modification=0, rig='palm-bend-spine-hips')
def knees_to_chest(f):
    """One leg comes up after the other, and each hand holds its own thigh from behind. `L` is the right side of the figure, which goes first."""
    male = f.arm > .50; up = Hang(100 if male else 105, 100, out=5, sway=2); hold = (.23, 56) if male else (.22, 58)
    start, under = supine(f, shoulders=both(lambda sd: (0, -.01, .025)))
    def hug(touch=lambda key, k: behind_thigh(f, key, k, *hold), legs='LR', around=.08 if f.arm > .50 else .12, swing=False, reach=.35, **more):
        begin = start.but(hands={k: replace(hand, around=around) for k, hand in start.hands.items()}); held = begin.but(feet=dict(L=up, R=up))
        for k in 'LR': held = touch(held, k)
        keys = [begin]; one = len(legs) == 1
        for k in legs: keys.append(keys[-1].but(feet={**keys[-1].feet, k: up}, hands={**keys[-1].hands, k: held.hands[k]}))
        keys[-1] = keys[-1].but(**more); lifts = lambda k: {'foot' + k: (0, .75), 'hand' + k: (reach, 1)}
        lowers = dict(handL=(0, .5), footL=(.2, 1)) if one else dict(handR=(0, .5), footR=(.05, .5), handL=(.45, .95), footL=(.5, 1))
        breath = [(0, 'inhale'), (2, 'exhale'), (5, 'inhale'), (9, 'exhale'), (13, 'inhale')] if one else [(0, 'inhale'), (2, 'exhale'), (8, 'inhale'), (12, 'exhale'), (16, 'inhale')]
        return Clip([Moment(2, begin)] + [Moment(3, key, lifts(k)) for key, k in zip(keys[1:], legs)], 8, [Moment(4, begin, lowers)], breath, props=under, camera=(60, 18), soft_hips=True, arms_swing=swing, note='A folded blanket under your head keeps your face level. Leave it out if your head rests well on the mat.',
                    sides={(muscle, view): 'L' for muscle, view in (('Hip Flexors', 'working'), ('Biceps', 'working'), ('Forearms', 'working'), ('Glutes', 'stretched'))} if one else {})
    return {'': hug(), '__modified': hug(legs='L'), '__wrong__hands-on-knees': hug(lambda key, k: on_kneecap(f, key, k), around=.2, swing=40, reach=.27), '__wrong__head-lifted': hug(head_up=.055)}


# --- Supine Spinal Twist

def under_shin(f, key, k, length=.60, thick=.20):
    """A bolster along the lower shin of `key`, on folded blankets that are as high as it takes. Gives the props and the height of the top."""
    M, w = solve(f, key, key); q = f.rig.pose(M)[f.rig.weight.argmax(1) == f.rig.joints.index('shin' + k)]; x = (w['knee' + k][0] + w['ankle' + k][0]) / 2; near = w['knee' + k][2] + .11
    q = q[(q[:, 2] > near) & (abs(q[:, 0] - x) < thick / 2)]; top = float((q[:, 1] + thick / 2 - np.sqrt((thick / 2) ** 2 - (q[:, 0] - x) ** 2)).min()) + .003; z = near + length / 2
    return [('blanket', props.blanket(x, z, .26, length - .03, 0, top - thick)), ('bolster', props.bolster(x, z, length, thick, y=top - thick))], top

@pose('supine-twist', modification=1, rig='palm-bend-spine-hips')
def supine_twist(f):
    """The knees come up, the arms open to a T with the palms up, and then the pelvis and both legs turn to one side while the chest stays flat. `L` is the right side of the figure."""
    male = f.arm > .50; palms = lambda x, z, out, el: both(lambda sd: Palm(sd * x, z, inward=-out, around=.1, up=29 if male else 18, el=el))
    # The arms start beside the bolster. They stay long, with the elbows to the mat, so that the shoulder blades hardly move. Straighter than this, a breath makes the elbows snap.
    start, pillow = supine(f); start = fit(f, lambda z: start.but(hands=palms(.50 if male else .475, z, 32, (.15, -1, 0))), (.03 if male else 0.,), {'elbowL': 157})
    def legs(roll, one): leg = Hang(90, 90, out=-3, roll=roll); return dict(L=leg, R=start.feet['R'] if one else leg)
    wide = fit(f, lambda x: start.but(feet=legs(0, False), hands=palms(x, -.45, 90, (0, -1, 0))), (.72,), {'elbowL': 157})
    def twist(pelvis=30, knees=40, one=False, side_to=lambda key: key, lifts=0, shoulder=0, note='A folded blanket under your head keeps your face level. Leave it out if your head rests well on the mat.', **more):
        up = wide.but(feet=legs(0, one)); turned = lambda x: up.but(feet=legs(knees, one), swivel=-pelvis, twist=pelvis - lifts, look=lifts, shoulders=dict(L=(0, 0, 0), R=(0, 0, shoulder)), hips=(x, .1, 0)); middle = lambda x: solve(f, turned(x), turned(x))[1]['neck'][0]
        x = -middle(0) / f.S; x -= middle(x) / f.S; held = side_to(turned(x)); low = 'R' if side_to is mirrored else 'L'
        support, top = under_shin(f, held, low); held = held.but(rests={'shin' + low: top}); first, ready = side_to(start), side_to(up)
        return Clip([Moment(2, first), Moment(3, ready), Moment(4, held)], 8, [Moment(2.1, ready), Moment(1.9, first)], [(0, 'exhale'), (2, 'inhale'), (5, 'exhale'), (9, 'inhale'), (13, 'exhale'), (17, 'inhale')], props=pillow + support, camera=(25, 30), soft_hips=True, sides={('Glutes', 'stretched'): 'L' if one else 'R'}, note=note, **more)
    return {'': twist(), '__left': twist(side_to=mirrored), '__modified': twist(22, one=True), '__wrong__opposite-shoulder-lifting': twist(lifts=1.9 if male else 2.8, mark='R', shoulder=.014)}

def fallen(up, out, sd):
    """The turn of a foot whose toes point `up` degrees from the floor and then fall `out` degrees to the outside, as the feet of a figure that lies relaxed. Its knee falls out with it."""
    R = roll(-sd * out) @ pitch(-up); ahead = R[:, 2]; turn, high = np.degrees(np.arctan2(ahead[0], ahead[2])), np.degrees(np.arcsin(ahead[1])); own = pitch(high) @ yaw(-turn) @ R
    return dict(up=high, turn=turn, roll=sd * np.degrees(np.arctan2(own[1, 0], own[0, 0])), knee=(sd * np.sin(np.radians(out)), np.cos(np.radians(out)), .1))

@pose('savasana', modification=0, rig='palm-bend-spine-hips')
def savasana(f):
    """The heels slide forward, one after the other, until both legs rest. The arms and the back never move."""
    male = f.arm > .50; arm = lambda w: np.degrees(np.arctan2(*(w['wristR'] - w['shoulderR'])[[0, 2]]))
    start, pillow = supine(f); start = start.but(feet=both(lambda sd: Lie(sd * .10, .62, 0, sd * 3, knee=(sd * .02, 1, .3), slides=True)))
    palms = lambda x, z: both(lambda sd: Palm(sd * x, z, inward=-22, up=27 if male else 18, el=(.15, -1, 0)))
    start = fit(f, lambda x, z: start.but(hands=palms(x, z)), (.43, .05), {'elbowR': 157, arm: 25})
    def rest(knee=172, props_=lambda key: [], wrong=lambda key: key, **more):
        long = fit(f, lambda z: start.but(feet=both(lambda sd: Lie(sd * .125, z, slides=True, **fallen(62, 22, sd)))), (1.0,), {'kneeL': knee})
        out, back = {'footL': (0, .62), 'footR': (.38, 1)}, {'footL': (.38, 1), 'footR': (0, .62)}
        return Clip([Moment(2, wrong(start)), Moment(4, wrong(long), out)], 12, [Moment(5, wrong(start), back)], [(0, 'inhale'), (2, 'exhale'), (6, 'inhale'), (9, 'exhale'), (12, 'inhale'), (15, 'exhale'), (18, 'inhale')], props=pillow + props_(long), camera=(25, 30), note='A folded blanket under your head keeps your face level. Leave it out if your head rests well on the mat.', **more)
    tense = lambda key: key.but(shoulders=both(lambda sd: (0, .026, 0)), hands={k: replace(hand, z=hand.z - .026 / f.S) for k, hand in key.hands.items()})      # the arms come along, and the tension is there from the start, so that the hands rest
    return {'': rest(), '__modified': rest(145, lambda key: [('bolster', roll_under(f, key))]), '__wrong__tense-shoulders': rest(wrong=tense)}


# --- Lying face down

FOREHEAD = .08      # the folded blanket under the forehead. The chest is thick: on the mat the neck would bend by 40°, and on a higher blanket the nose would rest too

def bisect(low, high, falls):
    """Where `falls` changes from true to false."""
    for _ in range(18): mid = (low + high) / 2; low, high = (mid, high) if falls(mid) else (low, mid)
    return high

def face_down(f, hands):
    """The tops of the feet, the thighs, the pelvis, the chest, and the forehead rest. The head points to +z. The pelvis tips so that it rests together with the thicker thighs."""
    male = f.arm > .50; feet = lambda z: both(lambda sd: Lie(sd * .09, z, -152, knee=(0, -1, 0))); flat = Key(feet=feet(-.88), hands=hands, hips=(0, .14, 0), lean=97.3 if male else 94, prone=0, thighs=0, breath=(0, 0))
    flat = flat.but(feet=feet(solve(f, flat, flat)[1]['ankleL'][2] / f.S + .0003))      # where the legs are as long as they get
    lowest = lambda skin, key: skin(solve(f, key, key)[0])[:, 1].min()
    flat = flat.but(bend=bisect(-60, 20, lambda bend: lowest(f.front_skin['chest'], flat.but(bend=bend)) > -.004))
    return flat.but(nod=bisect(-30, 60, lambda nod: lowest(f.head_skin, flat.but(nod=nod)) > FOREHEAD - .0005), rests=dict(back=0, head=FOREHEAD))

COBRA_NOTE = 'Lay a folded blanket, about 8 cm high, under your forehead. Leave your nose and mouth free, so that you can breathe easily.'

@pose('cobra-pose', modification=0, rig='palm-bend-spine')
def cobra(f):
    start = face_down(f, both(lambda sd: Palm(sd * .28, .285, el=(.15, 1, -1)))); low = angles(solve(f, start, start)[1])['trunk']
    face = f.head_skin(solve(f, start, start)[0]); brow = face[face[:, 1] < FOREHEAD + .004][:, 2].mean()
    def lift(rise, shrug=-.01):
        """The chest comes up until the trunk rises by `rise` degrees, with a soft push of the hands. The neck stays in line with the back, and `shrug` is how far the shoulders come up to the ears."""
        held = fit(f, lambda bend: start.but(bend=bend, nod=0, rests={}, breath=(-.8, .6), shoulders=both(lambda sd: (0, shrug, 0))), (start.bend - 20,), dict(trunk=low + rise))
        near = start.but(nod=start.nod - 12, rests={})      # the chest comes down first, and then the forehead
        return Clip([Moment(2, start), Moment(4, held)], 6, [Moment(2.8, near), Moment(1.2, start)], [(0, 'exhale'), (2, 'inhale'), (6, 'exhale'), (9, 'inhale'), (12, 'exhale')],
                    props=[('blanket', props.blanket(0, brow + .06, .30, .17, 0, FOREHEAD))], note=COBRA_NOTE, camera=(70, 12))
    return {'': lift(16), '__modified': lift(6), '__wrong__elbows-too-far-straightened': lift(22.5, .042)}      # the trunk comes up by 3–5 cm more, and that alone hardly straightens the elbows: the shoulders do the rest


# --- Sphinx

@pose('sphinx-pose', modification=0, rig='palm-bend-spine')
def sphinx(f):
    """The forearms lie beside the chest. They step in under the shoulders one after the other, each while the other one carries, and the chest comes up as far as the upper arms are long."""
    male = f.arm > .50; near, wide, out = (.225, .30, .245) if male else (.23, .27, .208); down, ahead = (-.010, .015) if male else (-.021, .037)      # the shoulders press away from the ears and toward the mat
    hand = lambda x, z: lambda sd: Palm(sd * x, z, el=(1, 0, 0), fore=True, clear=.04)
    start = face_down(f, both(hand(wide, .62))); start = start.but(bend=start.bend - .3, nod=start.nod + .3); face = f.head_skin(solve(f, start, start)[0]); brow = face[face[:, 1] < FOREHEAD + .004][:, 2].mean()
    def lift(z, shrug=0., press=0.):
        """The hands come to `z`. `shrug` is how far the shoulders come up to the ears, and `press` how much farther they go toward the mat then."""
        high = lambda bend: start.but(bend=bend, nod=0 if male else -6, rests={}, breath=(-.3, .6), hands=both(hand(near, z)), shoulders=both(lambda sd: (0, down + shrug, ahead + press)))
        apart = lambda key: (lambda w: (w['elbowR'] - w['elbowL'])[0] / 2)(solve(f, key, key)[1]); held = high(bisect(start.bend - 60, start.bend, lambda bend: apart(high(bend)) < out * f.S))      # the higher the chest, the nearer the elbows come to the middle
        half = start.but(bend=lerp(start.bend, held.bend, .65), nod=lerp(start.nod, held.nod, .65), rests={}, hands=dict(L=held.hands['L'], R=start.hands['R']), shoulders=both(lambda sd: (0, .65 * down, .65 * ahead)))
        low = start.but(nod=start.nod - 12, rests={})      # the chest comes down first, and then the forehead
        return Clip([Moment(2, start), Moment(1.9, half, dict(handL=(.2, 1))), Moment(2.1, held, dict(handR=(.05, .7)))], 8, [Moment(1.6, half), Moment(1.5, low), Moment(.9, start)], [(0, 'exhale'), (2, 'inhale'), (6, 'exhale'), (10, 'inhale'), (14, 'exhale')],
                    props=[('blanket', props.blanket(0, brow + .06, .18, .17, 0, FOREHEAD))], note=COBRA_NOTE, camera=(70, 12))
    return {'': lift(.78), '__modified': lift(.87), '__wrong__shoulders-shrugged': lift(.78, .03, .026)}


# --- Bridge

@pose('bridge-pose', modification=0, rig='palm-bend-spine-hips')
def bridge(f):
    """The feet, the arms, the upper back, and the back of the head stay, and the pelvis lifts between them. The chest slopes then, so the head needs a lower blanket than in the other poses on the back, or none."""
    male = f.arm > .50; pillow = .065 if male else 0.; start, _ = supine(f)
    start = start.but(back=(0, pillow), feet={k: replace(foot, z=.51 if male else .47, knee=(0, 1, .3)) for k, foot in start.feet.items()}, hands={k: replace(hand, el=(1, -.37, 0)) for k, hand in start.hands.items()})
    neck = solve(f, start, start)[1]['neck'][2] / f.S; start = start.but(up=(0., neck))
    def lift(high, **more):
        """The skin of the pelvis comes up by `high` metres. On the way down the back gets round, so that it comes to the mat from the top to the sacrum."""
        up = start.but(up=(high, neck + .005), bend=-5, **more); down = start.but(up=(.5 * high, neck), bend=3)
        return Clip([Moment(2, start), Moment(4, up)], 6, [Moment(2.8, down), Moment(2, start)], [(0, 'exhale'), (2, 'inhale'), (6, 'exhale'), (9, 'inhale'), (12, 'exhale')],
                    props=[('blanket', props.blanket(0, neck * f.S - .17, .36, .25, 0, pillow))] if male else [], camera=(68, 14), soft_hips=True, note='A thin folded blanket under your head, about 6 cm high, keeps your face level. Leave it out if your head rests well on the mat.' if male else None)
    return {'': lift(.125), '__modified': lift(.07), '__wrong__head-turned-slightly': lift(.125, look=15), '__wrong__knees-slightly-apart': lift(.125, knees_in=dict(L=-.035, R=-.035))}
