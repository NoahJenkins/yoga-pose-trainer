"""Turns key poses into motion on one body, with TalktoFit's solver (../motions/body.py).

A clip is a list of moments. Each moment has a Key: the angles of the trunk, and what every foot and hand does. Between two
moments the angles are eased, the hands and feet go from one task to the next, and the solver finds the limbs in every frame.

Lengths are for a body of 1.82 m and scale with its height, except the sizes of props. y points up and the floor is y = 0.
`L` is the side of negative x, which is the right hand and right foot of a figure that faces +z. This follows TalktoFit.
"""
import math
import sys
from dataclasses import dataclass, field, replace
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / 'tools/talktofit/motions'))
import fast  # noqa: E402
import hips as hips_  # noqa: E402
import spine  # noqa: E402
from body import V, X, Y, Z, Body, around, ease, pitch, roll, rot, unit, yaw  # noqa: E402

SIDES = ((-1, 'L'), (1, 'R'))
OTHER = dict(L='R', R='L')


# --- What a foot does

@dataclass(frozen=True)
class Flat:
    """The foot stands with its ball at (x, z). `turn` is where the toes point (0 is +z, -90 is -x), `heel` lifts the heel."""
    x: float
    z: float
    turn: float = 0
    heel: float = 0
    knee: tuple | None = None  # where the knee points; the direction of the toes if not given
    y: float = 0  # height of the surface, in metres
    tips: bool = False  # the heel lifts while the tips of the toes stay where they are, not the ball
    pivots: bool = False  # the foot turns without a step, and stays on the ground
    level: float = 1  # the share of a step from a kneeling leg after which the foot is level, and it comes up soon, over the edge of a blanket. Until the shin is almost upright, the foot trails behind it. The way back to the knee is the same
    around: float = 0  # metres that the foot swings to the outside in such a step, past the blanket, so that the knee folds less. It is back before the foot comes to a block in front
    tracks: float = 0  # in a wide squat, the degrees that the knee may turn to the outside from where the toes point, so that it stays over the line of the toes on the way down. `knee` is not used then
    under: float = 0  # height of a folded blanket under the heel, which rests on it in every frame. `heel` must tilt the foot as far as that: see heels_on()

@dataclass(frozen=True)
class Kneel:
    """The knee is on the ground at (x, z) and the shin points to -z. `foot` is the turn of the foot: 152 lays its top
    down, 60 stands on its ball with the toes tucked under. The toes go `toe_in` to the middle. `y` is the height of what is
    under the knee and shin, and the foot rests `drop` lower, for example over the edge of a blanket. `press` is how far the
    skin of the knee and foot gives way, some millimetres, so that a shin that is thinner than both rests too."""
    x: float
    z: float
    foot: float = 152
    y: float = 0
    toe_in: float = 0
    drop: float = 0
    press: float = 0

@dataclass(frozen=True)
class Lie:
    """The foot of a leg that lies on the ground, with the ankle above (x, z) and the lowest skin of the foot at the height `y`. `up` is how far the toes point up from the floor:
    90 stands the foot on the back of its heel. `roll` below 0 turns the sole to the middle: -90 lays the foot on its outer edge, and 90 on its inner edge, which no ankle can do with the knee out. The knee points to `knee`.
    With `shin`, the foot keeps its angle to the shin, as in crossed legs: `up` is then how far its toes point away from the shin, and the shin may rest on the ground too."""
    x: float
    z: float
    up: float = 80
    turn: float = 0
    roll: float = 0
    knee: tuple = (0, 1, 0)
    y: float = 0
    shin: bool = False
    slides: bool = False  # it stays on the ground while it moves to another place


@dataclass(frozen=True)
class Hang:
    """A leg in the air, of a figure that lies on its back with its feet to +z. `hip` is how far the thigh is bent up from the floor: 90 points it straight up. `knee` is the inside angle of the knee.
    The leg goes `out` degrees to the side, or towards the other leg below 0, and the toes point `toes` degrees away from a right angle with the shin. A full breath moves the thigh `sway` degrees away from the belly."""
    hip: float
    knee: float = 100
    out: float = 0
    toes: float = 15
    sway: float = 0
    roll: float = 0  # degrees that the whole leg leans from upright towards -x, around a line from the feet to the head


@dataclass(frozen=True)
class OnLeg:
    """The sole rests on the inner side of the calf of the other leg, which stands, and moves along with it. The toes point down that shin and `ahead` degrees forward, and lean to it until the heel and the ball both touch, but by `lean` degrees at most, because the ankle cannot point them farther. The back of the heel is `below`
    metres under the middle of the knee and `front` metres in front of it, and the sole looks `face` degrees back from the other side. The skin gives way by `press` metres.
    On its way from the ground or back to it, the foot goes `out` metres away from that leg."""
    below: float
    ahead: float = 10
    front: float = 0
    face: float = 0
    lean: float = 8
    knee: tuple = (1, 0, .6)  # where the knee points, as (out, up, forward)
    press: float = .003
    out: float = .08


# --- What a hand does

@dataclass(frozen=True)
class Free:
    """The arm from its angles, as (out, up, forward): `u` upper arm, `el` where the elbow points, `eb` bend of the elbow,
    `tw` turn of the forearm (0 palm up or forwards, 90 thumb forwards, 180 palm down)."""
    u: tuple
    el: tuple = (.3, 0, -1)
    eb: float = 9
    tw: float = 88
    chest: bool = False  # the axes of the chest instead of those of the room

@dataclass(frozen=True)
class Palm:
    """The palm lies on the ground, with its middle at (x, z), and the fingers point to +z, `inward` to the middle.
    On its way to or from another place on the ground, the hand goes `around` to the outside, past a prop between the hands. So does a hand that comes from a thigh of a figure on its back or goes there, past the hip, and one that goes from a prop to the hip or to a higher prop without `clear`, in a bow past a front leg.
    A hand that comes from the air or goes there is `clear` metres up before it moves along the ground or turns. A hand that walks from place to place rises by so much, and it moves ahead mostly while it is up."""
    x: float
    z: float
    y: float = 0
    inward: float = 0
    around: float = 0
    clear: float = 0
    el: tuple = (.5, 0, -1)
    up: float = 0  # above 0 the back of the hand lies on the ground, the palm looks up, and the fingers point down from the forearm by these degrees, so that the knuckles rest and a thick forearm has room
    fore: bool = False  # the forearm lies on the ground too, of a figure on its elbows: `el` says only to which side the elbow goes when the shoulder comes down

@dataclass(frozen=True)
class OnWall:
    """The palm lies on a wall that the figure faces, at `out` from the middle and height `y`. The wall is `far` metres from the origin."""
    out: float
    y: float
    far: float
    el: tuple = (.9, -1, 0)
    turn: float | None = None  # where the wall is, like Key.turn, when the pelvis does not face it
    inward: float = 0  # turns the fingers from straight up to the middle, in degrees

@dataclass(frozen=True)
class OnBody:
    """The palm stays at one place of the body, for example on the hips, or on the other palm in front of the chest, and moves along with it. `at` is where
    the middle of the palm is, from the neck in the axes of the chest, from the hips in those of the pelvis, or from the hip joint in those of the thigh, where up is from the knee to the hip and forward is where
    the knee points, as (out, up, forward) like `fingers`, where the fingers point, and `palm`, where the palm looks."""
    at: tuple
    fingers: tuple
    palm: tuple
    el: tuple = (1, -1, 0)
    part: str = 'chest'
    over: float = 0  # metres that a hand comes up in the middle of its way along a thigh, which is thickest there
    round: bool = False  # the hand stays on top of a thigh that turns below it, and comes up by `over` from it, most near the key with the larger `over`
    come: float = 0  # of a figure on its back, or of a hand in a bow: a hand from the floor comes straight down onto this place, and starts to do so about half of these metres away


@dataclass(frozen=True)
class Key:
    """A key pose. Angles in degrees: positive `lean` and `bend` go forwards, `nod` lowers the chin."""
    feet: dict
    hands: dict
    hips: tuple | None = None  # with Kneel the height follows from the knees; None finds the hips from `knee` and `weight`
    knee: float = 175  # inside angle of the straighter knee, when the hips are found
    weight: float = .5  # share of the weight on foot R, when the hips are found
    ahead: float = 0  # metres that the weight is in front of the middle of the feet, when the hips are found
    turn: float = 0  # where the pelvis looks, like Flat.turn
    lean: float = 0
    pside: float = 0
    swivel: float = 0  # of a figure that lies on its back: how far the pelvis turns around the line from the feet to the head, to its left. `twist` turns the chest from there, so -swivel leaves it flat
    twist: float = 0
    side: float = 0
    bend: float = 0
    look: float = 0
    tilt: float = 0
    nod: float = 0
    shoulders: dict = field(default_factory=lambda: dict(L=(0, 0, 0), R=(0, 0, 0)))  # shift (out, up, forward) of each, in metres
    knees_in: dict = field(default_factory=lambda: dict(L=0, R=0))  # metres that a knee moves to the inside of the leg
    forehead: float | None = None  # height of the prop below the head: `lean` is found, so that the head rests on it
    sit: float | None = None  # height of what the seat rests on: then the height of the hips is found
    front: float | None = None  # z of the front edge of that, 36 cm wide, because the thighs of crossed legs go down in front of it and beside it
    thighs: float | None = None  # height of the blocks that the outer thighs rest on. Says only that they do: the numbers of the legs must fit
    rests: dict = field(default_factory=dict)  # {'shinL': height} of a leg that lies on a prop. Says only that it does: the prop must fit
    back: tuple | None = None  # heights of what the back and the head of a figure lie on: then `lean`, `nod`, and the height of the hips are found, so that the pelvis, the shoulder blades, and the head rest, with the given `bend` between them. Start with `lean` at -90
    up: tuple | None = None  # with `back`: metres that the skin of the pelvis is above that, and z of the neck in units of S, which stays there while the hips rise
    prone: float | None = None  # height of what the front of the pelvis and the thighs lie on, of a figure that lies face down, with its feet to -z and `lean` near 90: then the height of the hips is found
    head_up: float = 0  # metres that the back of the head of a figure that lies comes up, by the neck alone
    long: tuple = (0, 0)  # metres that the trunk and the neck get longer, because the figure has no spine that straightens. Only with free hands
    breath: tuple = (-1.6, 1.1)  # degrees that a full breath adds to `bend` and `nod`

    def but(self, **changes): return replace(self, **changes)

ANGLES = ('turn', 'lean', 'pside', 'swivel', 'twist', 'side', 'bend', 'look', 'tilt', 'nod')
FLIPPED = ('turn', 'pside', 'swivel', 'twist', 'side', 'look', 'tilt')
both = lambda task: dict(L=task(-1), R=task(1))

def mirrored(key):
    """The same pose on the other side."""
    def flip(task):
        if isinstance(task, (Flat, Lie)): return replace(task, x=-task.x, turn=-task.turn, knee=task.knee and (-task.knee[0], *task.knee[1:]))
        if isinstance(task, (Kneel, Palm)): return replace(task, x=-task.x)
        if isinstance(task, Hang): return replace(task, roll=-task.roll)
        return task
    swap = lambda d, f=lambda v: v: {OTHER[k]: f(v) for k, v in d.items()}
    return key.but(feet=swap(key.feet, flip), hands=swap(key.hands, flip), shoulders=swap(key.shoulders), knees_in=swap(key.knees_in), rests={part[:-1] + OTHER[part[-1]]: y for part, y in key.rests.items()},
                   hips=key.hips and (-key.hips[0], *key.hips[1:]), weight=1 - key.weight, **{n: -getattr(key, n) for n in FLIPPED})


# --- Geometry

def slerp(A, B, t):
    """Between two rotations."""
    if t <= 0: return A
    if t >= 1: return B
    R = B @ A.T; w = math.acos(max(-1, min(1, (np.trace(R) - 1) / 2)))
    if w < 1e-6: return B
    return rot(unit(V(R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1])), math.degrees(w) * t) @ A

def aim(a, b, t):
    v = a * (1 - t) + b * t
    return unit(v) if np.linalg.norm(v) > 1e-3 else a

def lerp(a, b, t): return a + (b - a) * t
def angle(a, m, c): return math.degrees(math.acos(max(-1, min(1, unit(a - m) @ unit(c - m)))))


class Skinned:
    """Some vertices of the skin, posed quickly."""
    def __init__(self, rig, vertices):
        keep = np.isin(rig.owner, vertices); index = np.full(len(rig.spans), -1); index[vertices] = np.arange(len(vertices))
        self.parts = index[rig.owner[keep]], rig.bones[keep], rig.bind[keep], len(vertices)
    def __call__(self, M): return fast.skin(M, *self.parts)


class Rounded(Skinned):
    """The same, as the player draws it: skin that hangs on an arm too bends with dual quaternions. At the shoulder blades that makes some centimetres of difference."""
    def __init__(self, rig, vertices):
        super().__init__(rig, vertices); arm = [i for i, j in enumerate(rig.joints) if j.startswith(('upper', 'fore'))]; keep = (rig.weight[vertices][:, arm] > 0).any(1)
        self.arm = np.nonzero(keep)[0]; self.weight = rig.weight[vertices[keep]]; self.rest = np.column_stack([rig.rest[vertices[keep]], np.zeros(len(self.arm))])
    def __call__(self, M):
        q = super().__call__(M); R = M[:, :, :3]; real = np.array([quaternion(r) for r in R]); dual = .5 * product(np.column_stack([M[:, :, 3], np.zeros(len(M))]), real); lead = self.weight.argmax(1)
        w = self.weight * np.where(real[lead] @ real.T < 0, -1, 1); a, b = w @ real, w @ dual; n = np.linalg.norm(a, axis=1)[:, None]; a, b = a / n, b / n; back = a * [-1, -1, -1, 1]
        q[self.arm] = (product(product(a, self.rest), back) + 2 * product(b, back))[:, :3]; return q

def product(a, b):
    """Of quaternions (x, y, z, w)."""
    u, v = a[:, :3], b[:, :3]; return np.column_stack([a[:, 3:] * v + b[:, 3:] * u + np.cross(u, v), a[:, 3] * b[:, 3] - (u * v).sum(1)])

def quaternion(R):
    K = np.array([[R[0, 0] - R[1, 1] - R[2, 2], 0, 0, 0], [R[0, 1] + R[1, 0], R[1, 1] - R[0, 0] - R[2, 2], 0, 0], [R[0, 2] + R[2, 0], R[1, 2] + R[2, 1], R[2, 2] - R[0, 0] - R[1, 1], 0], [R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1], np.trace(R)]])
    return np.linalg.eigh(K)[1][:, -1]      # of the lower triangle


def belly(b):
    """A function of the posed joints that gives the height of the belly of a figure on hands and knees: the front of the trunk between the ribs and the pelvis."""
    q = b.rig.rest / b.rig.h; trunk = np.isin(b.rig.weight.argmax(1), [i for i, j in enumerate(b.rig.joints) if j.startswith(('pelvis', 'spine', 'chest'))])
    skin = Skinned(b.rig, np.nonzero(trunk & (abs(q[:, 0]) < .03) & (q[:, 2] > .02) & (q[:, 1] > .575) & (q[:, 1] < .665))[0]); return lambda M: float(skin(M)[:, 1].mean())

def rounding(rig, M):
    """How far the middle of the back is above the straight line from the sacrum to the upper back, at least, in a figure on hands and knees or in a fold."""
    trunk = np.isin(rig.weight.argmax(1), [i for i, j in enumerate(rig.joints) if j.startswith(('pelvis', 'spine', 'chest'))]); rest = rig.rest / rig.h
    middle = trunk & (abs(rest[:, 0]) < .025) & (rest[:, 2] < -.02); skin = rig.pose(M)
    low, *back, high = (skin[middle & (abs(rest[:, 1] - y) < .011)].mean(0)[1:] for y in (.56, .60, .62, .64, .66, .68, .70, .72, .78))
    line = (high - low) / np.linalg.norm(high - low); up = np.array([line[1], -line[0]]) * np.sign(line[1]); return min((q - low) @ up for q in back)

def hollow(rig, M):
    """How deep the hollow of the lower back is, at most, in front of the straight line from the sacrum to the upper back, in a figure that sits or stands."""
    trunk = np.isin(rig.weight.argmax(1), [i for i, j in enumerate(rig.joints) if j.startswith(('pelvis', 'spine', 'chest'))]); rest = rig.rest / rig.h
    middle = trunk & (abs(rest[:, 0]) < .025) & (rest[:, 2] < -.02); skin = rig.pose(M)
    low, *back, high = (skin[middle & (abs(rest[:, 1] - y) < .011)].mean(0)[1:] for y in (.56, .60, .62, .64, .66, .68, .78))
    line = (high - low) / np.linalg.norm(high - low); return max((q - low) @ np.array([-line[1], line[0]]) for q in back)

def reach(points, triangles, way):
    """How far the points can go along `way`, at least, until one of them meets a triangle. Below 0 one is past it."""
    a, u, v = triangles[:, 0], triangles[:, 1] - triangles[:, 0], triangles[:, 2] - triangles[:, 0]; n = np.cross(u, v); d = n @ way; meets = d < -1e-9      # from outside
    a, u, v, n, d = a[meets], u[meets], v[meets], n[meets], d[meets]; from_ = points[:, None] - a[None]; c = np.cross(from_, way)
    s, t = -(c * v[None]).sum(2) / d, (c * u[None]).sum(2) / d; inside = (s >= 0) & (t >= 0) & (s + t <= 1); far = -(from_ * n[None]).sum(2) / d
    return float(far[inside].min()) if inside.any() else math.inf

class Figure(Body):
    """TalktoFit's body, with feet and hands that find the ground by themselves."""
    def __init__(self, rig):
        super().__init__(rig)
        self.hips = [n for n in rig.joints if n.startswith('hip')]      # a body of hips.py. Everywhere else, its upper thigh counts as thigh
        for n in self.hips: rig.weight[:, rig.joints.index('thigh' + n[-1])] += rig.weight[:, rig.joints.index(n)]; rig.weight[:, rig.joints.index(n)] = 0
        self.hand = {}; self.soles = {}; self.S = rig.h / 1.82; J = rig.joints; own = rig.weight.argmax(1); q = rig.rest
        near = lambda k, joint, r: np.linalg.norm(q - self.p[joint + k], axis=1) < r
        self.foot = {k: q[rig.weight[:, J.index('foot' + k)] > .8] - self.p['ankle' + k] for k in 'LR'}
        low = {k: (foot @ pitch(28).T)[:, 1] for k, foot in self.foot.items()}; self.tips = {k: self.foot[k][low[k] < low[k].min() + .004].mean(0) for k in 'LR'}      # what touches the floor when the heel is up
        # The front of the knee and the shin, without the calf, which is on the other side.
        self.shins = {k: Skinned(rig, np.nonzero(np.isin(own, [J.index('shin' + k), J.index('thigh' + k)]) & near(k, 'knee', .13 * self.S))[0]) for k in 'LR'}
        # The middle 60% of the shin, which rests on the ground too.
        self.mid_shins = {}
        for k in 'LR':
            a, d = self.p['knee' + k], self.p['ankle' + k] - self.p['knee' + k]; t = (q - a) @ d / (d @ d)
            self.mid_shins[k] = Skinned(rig, np.nonzero((own == J.index('shin' + k)) & (t > .2) & (t < .8))[0])
        self.head_skin = Skinned(rig, np.nonzero(own == J.index('head'))[0])
        # The skin that a seated figure sits on.
        self.seat_skin = Skinned(rig, np.nonzero(np.isin(own, [J.index('pelvis'), J.index('thighL'), J.index('thighR')]) & (q[:, 1] > self.p['hipL'][1] - .22 * self.S) & (q[:, 1] < self.p['hipL'][1] + .05 * self.S))[0])
        # The skin of the back, which a figure that lies rests on.
        behind = q[:, 2] < 0; self.back_skin = {n: Rounded(rig, np.nonzero(behind & np.isin(own, [i for i, j in enumerate(J) if j.startswith(names)]))[0]) for n, names in dict(pelvis=('pelvis',), back=('chest',)).items()}
        front = q[:, 2] > 0; self.front_skin = {n: Skinned(rig, np.nonzero(front & np.isin(own, [i for i, j in enumerate(J) if j.startswith(names)]))[0]) for n, names in dict(pelvis=('pelvis', 'thigh'), chest=('spine', 'chest')).items()}      # of a figure that lies face down
        self.skull = Skinned(rig, np.nonzero(behind & (own == J.index('head')) & (q[:, 1] > self.p['neck'][1] + .09 * self.S))[0])      # not the nape
        # The back of the heel bends with the shin, so the height of an ankle that lies follows from the skin, as that of a knee that kneels.
        self.feet_skin = {k: Skinned(rig, np.nonzero(own == J.index('foot' + k))[0]) for k in 'LR'}; self.low_legs = {k: Skinned(rig, np.nonzero(np.isin(own, [J.index('foot' + k), J.index('shin' + k)]))[0]) for k in 'LR'}; self.ankle_y = dict(L=.07 * self.S, R=.07 * self.S)
        # The half of the forearm at the elbow, and the elbow itself.
        self.fore_skin = {k: Rounded(rig, np.nonzero(np.isin(own, [i for i, j in enumerate(J) if j.startswith(('upper', 'fore')) and j.endswith(k)]) & near(k, 'elbow', .5 * self.fore))[0]) for k in 'LR'}; self.elbow_y = dict(L=.045 * self.S, R=.045 * self.S)
        self.knee_y = .05 * self.S      # height of the middle of a knee that kneels
        self.curves = 'spine1' in J      # a body of spine.py

    def backhand(self, k, R):
        """How high the middle of a hand is that lies on its back, from the fingers to the wrist."""
        if k not in self.hand: self.hand[k] = self.rig.rest[np.isin(self.rig.weight.argmax(1), [i for i, j in enumerate(self.rig.joints) if j.startswith(('grip', 'carp')) and j.endswith(k)])] - self.p['grip' + k]
        return -(self.hand[k] @ R.T)[:, 1].min()

    def elbow_down(self, shoulder, wrist, el, y):
        """Where the elbow points, so that it is at the height `y`, on the side of `el`, or as low as the arm lets it. Also says whether it gets there."""
        d = wrist - shoulder; n = min(np.linalg.norm(d), SOFT * self.arm); d = unit(d); along = (self.upper ** 2 - self.fore ** 2 + n ** 2) / (2 * n); r = math.sqrt(max(1e-9, self.upper ** 2 - along ** 2))
        up = Y - d * d[1]; s = np.linalg.norm(up); up = up / s; side = np.cross(d, up); side = side * (1 if side @ el > 0 else -1); c = (y - shoulder[1] - along * d[1]) / (r * s)
        return max(-1, min(1, c)) * up + math.sqrt(max(0, 1 - c * c)) * side, abs(c) < 1

    def into_legs(self, M, w, *more, k='L'):
        """How deep the heel and the fingers of a hand, the right one if not said, are in the skin of the legs, the pelvis, and `more`, in metres, or how far away below 0. The fifth deepest point of each counts, as in src/content/motion.ts."""
        J, own, tri = self.rig.joints, self.rig.weight.argmax(1), self.rig.tri; part = lambda *names: np.isin(own, [i for i, j in enumerate(J) if j.startswith(names)])
        q = self.rig.pose(M); normal = np.zeros_like(q); cross = np.cross(q[tri[:, 1]] - q[tri[:, 0]], q[tri[:, 2]] - q[tri[:, 0]])
        for i in range(3): np.add.at(normal, tri[:, i], cross)
        hand = q[part('grip' + k, 'carp' + k)]; near = part('thigh', 'pelvis', *more) & (q > hand.min(0) - .05).all(1) & (q < hand.max(0) + .05).all(1); skin, normal = q[near], normal[near] / np.linalg.norm(normal[near], axis=1)[:, None]
        i = ((hand[:, None] - skin[None]) ** 2).sum(2).argmin(1); deep = ((skin[i] - hand) * normal[i]).sum(1)
        far = (hand - w['wrist' + k]) @ unit(hand.mean(0) - w['wrist' + k]); middle = (far.min() + far.max()) / 2; return [float(np.sort(deep[half])[-5]) for half in (far < middle, far > middle)]

    def deepest(self, M, names, others):
        """How deep the skin of some joints goes into the skin of others, in metres, or how far away it is below 0."""
        J, own, tri = self.rig.joints, self.rig.weight.argmax(1), self.rig.tri; part = lambda names: np.isin(own, [i for i, j in enumerate(J) if j in names])
        q = self.rig.pose(M); normal = np.zeros_like(q); cross = np.cross(q[tri[:, 1]] - q[tri[:, 0]], q[tri[:, 2]] - q[tri[:, 0]])
        for i in range(3): np.add.at(normal, tri[:, i], cross)
        mine = q[part(names)]; near = part(others) & (q > mine.min(0) - .08).all(1) & (q < mine.max(0) + .08).all(1); skin, normal = q[near], normal[near] / np.linalg.norm(normal[near], axis=1)[:, None]
        i = ((mine[:, None] - skin[None]) ** 2).sum(2).argmin(1); return float(((skin[i] - mine) * normal[i]).sum(1).max())

    def chain(self, hips, P, C):
        """The joints of a spine that curves from the pelvis P to the chest C: [(name, turn, move)], from the pelvis up."""
        out = [('pelvis', P, hips - P @ self.p['hips'])]
        for name, share, y in zip(spine.NAMES[1:], spine.SHARE[1:], spine.TURNS):
            at = V(0, y, spine.DEPTH) * self.h; _, R, move = out[-1]; now = slerp(P, C, share); out.append((name, now, R @ at + move - now @ at))
        return out

    def waist(self, hips, P, C):
        """Where the chest would start if it turned at the waist, as it does without more joints."""
        if not self.curves: return hips + P @ (self.p['waist'] - self.p['hips'])
        _, R, move = self.chain(hips, P, C)[-1]; return R @ self.p['waist'] + move

    def solve(self, pose):
        if not self.curves: return super().solve(pose)
        M, w = super().solve(pose); chain = self.chain(pose['hips'], pose['pelvis'], pose['chest'])
        for name, R, move in chain[1:-1]: M[self.index[name]] = np.column_stack([R, move])
        _, R, move = chain[1]; w['waist'] = R @ self.p['waist'] + move
        for n in self.hips:
            k = n[-1]; rest = unit(self.p['knee' + k] - self.p['hip' + k]); T = pose['pelvis'].T @ M[self.index['thigh' + k]][:, :3]; now = T @ rest
            swing = rot(unit(np.cross(rest, now)), math.degrees(math.acos(max(-1, min(1, rest @ now))))) if np.linalg.norm(np.cross(rest, now)) > 1e-6 else np.eye(3)
            turn = swing.T @ T; side = unit(np.cross(rest, Z)); angle_ = math.degrees(math.atan2(np.cross(side, turn @ side) @ rest, side @ turn @ side))
            R = pose['pelvis'] @ swing @ rot(rest, hips_.TURN[n[:-1]] * angle_); M[self.index[n]] = np.column_stack([R, w['hip' + k] - R @ self.p['hip' + k]])
        return M, w

    def plant(self, task, k):
        """Ankle and turn of a standing foot. The lowest part of the sole is on the ground, and the ball stays in place."""
        F = yaw(task.turn) @ pitch(task.heel); S = self.S
        ball = F @ V(0, 0, self.ball[2] - self.p['ankle' + k][2])
        if task.tips: flat = yaw(task.turn); ball = flat @ V(0, 0, self.ball[2] - self.p['ankle' + k][2]) + (F - flat) @ self.tips[k]
        return V(task.x * S - ball[0], task.y - (self.foot[k] @ F.T)[:, 1].min(), task.z * S - ball[2]), F

    def lay_foot(self, task, k, sd, hip, pole):
        """Ankle and turn of a foot that lies on the ground."""
        ankle = V(task.x * self.S, task.y + self.ankle_y[k], task.z * self.S)
        if task.shin: return ankle, fast.leg(hip, ankle, pole, self.thigh, self.shin, self.p['knee' + k] - self.p['hip' + k], self.p['ankle' + k] - self.p['knee' + k])[4] @ pitch(task.up) @ roll(sd * task.roll)
        return ankle, yaw(task.turn) @ pitch(-task.up) @ roll(sd * task.roll)

    def hang(self, task, k, sd, hip, full):
        """Ankle, turn of the foot, and where the knee points, of a leg in the air."""
        turn = roll(task.roll - sd * task.out); way = lambda degrees: turn @ V(0, math.sin(math.radians(degrees)), math.cos(math.radians(degrees))); up = task.hip - task.sway * full; shin = up - 180 + task.knee
        return hip + way(up) * self.thigh + way(shin) * self.shin, turn @ pitch(task.toes - shin - 90), way(up + 90)

    def on_leg(self, task, k, sd):
        """Ankle and turn of a foot whose sole rests on the other calf, in the axes of that shin and from its ankle."""
        if (k, task) in self.soles: return self.soles[k, task]
        o = OTHER[k]; rest, tri = self.rig.rest, self.rig.tri; own = self.rig.weight.argmax(1); J = self.rig.joints; of = lambda part: tri[part[tri].all(1)]
        calf = np.isin(own, [J.index('shin' + o), J.index('thigh' + o)]); foot = own == J.index('foot' + k); z = (rest - self.p['ankle' + k])[:, 2]; middle = (z[foot].min() + z[foot].max()) / 2; halves = foot & (z < middle), foot & (z > middle)
        a = math.radians(task.ahead); up, toes = V(sd, 0, 0), V(0, -math.cos(a), math.sin(a)); flat = yaw(sd * task.face) @ np.column_stack([np.cross(up, toes), up, toes]); way = flat @ V(0, -1, 0)
        def put(lean):
            """The ankle and turn with the toes `lean` degrees nearer to the calf, and how far the heel and the ball are from it."""
            F = flat @ pitch(lean); heel = self.p['knee' + o] + V(0, -task.below, task.front) * self.S; ankle = heel - F @ V(0, 0, z[foot].min()); skin = (rest - self.p['ankle' + k]) @ F.T + ankle
            return ankle, F, [min(reach(skin[half], rest[of(calf)], way), reach(rest[calf], skin[of(half)], -way)) for half in halves]
        low, high = 0., task.lean
        for _ in range(12):
            lean = (low + high) / 2; ankle, F, (heel, ball) = put(lean); low, high = (lean, high) if ball > heel else (low, lean)
        self.soles[k, task] = ankle + way * (min(heel, ball) + task.press) - self.p['ankle' + o], F; return self.soles[k, task]

    def kneel(self, task, k, sd):
        """Knee, ankle, and turn of the foot of a leg that kneels."""
        F = yaw(sd * task.toe_in) @ pitch(task.foot); S = self.S
        knee = V(task.x * S, task.y - task.press + self.knee_y, task.z * S)
        ankle_y = task.y - task.drop - task.press - (self.foot[k] @ F.T)[:, 1].min(); fall = ankle_y - knee[1]
        back = math.sqrt(self.shin ** 2 - fall ** 2); d = yaw(sd * task.toe_in) @ V(0, 0, -back)
        return knee, knee + d + V(0, fall, 0), F

    def as_flat(self, task, k, sd):
        """The standing foot that has the same place as the foot of a kneeling leg with its toes tucked under."""
        _, ankle, F = self.kneel(task, k, sd); ball = ankle + F @ V(0, 0, self.ball[2] - self.p['ankle' + k][2])
        return Flat(ball[0] / self.S, ball[2] / self.S, sd * task.toe_in, task.foot, (0, 0, 1), task.y - task.drop)

    def free(self, task, k, sd, shoulder, A):
        """The hand at the end of an arm that is given by its angles."""
        m = lambda v: unit(A @ V(sd * v[0], v[1], v[2])); u, el = m(task.u), m(task.el)
        el = unit(el - u * (el @ u)); e = math.radians(max(task.eb, 3)); d = math.cos(e) * u - math.sin(e) * el; f = -math.sin(e) * u - math.cos(e) * el
        fore = self.p['wrist' + k] - self.p['elbow' + k]; F0 = fast.turn(fore, Z, d, f); Q = F0 @ rot(unit(fore), task.tw * sd)
        return shoulder + u * self.upper + d * self.fore + Q @ self.grip[k], Q, el


# --- Motion

@dataclass
class Moment:
    """`seconds` to get from the moment before into `key`. `when` gives a hand or foot its own part of that time, from 0 to 1,
    so that it steps before or after another one: {'footL': (0, .5)}."""
    seconds: float
    key: Key
    when: dict = field(default_factory=dict)

@dataclass
class Clip:
    """`enter` starts with the time spent in the first key. `hold` is the seconds of one breath in the last key of the
    entrance, or the moments of a loop that ends where it starts. The exit starts from the held pose."""
    enter: list
    hold: object
    exit: list
    breath: list  # (seconds from the start, 'inhale' or 'exhale')
    props: list = field(default_factory=list)  # (name, parts) from props.py
    camera: tuple = (35, 12)  # azimuth and elevation in degrees
    sides: dict = field(default_factory=dict)  # {(muscle, view): 'L' or 'R'} for muscles that work or stretch on one side only
    mark: str = 'LR'  # which sides a wrong form marks in red, when only one is wrong
    upper: bool = False  # a mark on the back leaves out the lower back
    span: tuple | None = None  # where a mark on the back starts and ends, in shares of the height at rest: the lower back is .58 to .68
    lift: float = .07  # how high a foot goes when it takes a step
    note: str | None = None  # what the page must say next to the clip, for example how to set up a prop
    arms_swing: bool | float = False  # in a wrong form, the player swings the arms from where they are in the correct form. A number is how many degrees they go out to the sides on the way, around a leg
    bare: int = 0  # a wrong form without this many of the first prop parts of the correct form, which get flatter until they are gone
    soft_hips: bool = False  # the player flattens the belly and the thighs where they meet, for a deep fold
    strap: tuple | None = None  # of a strap around both feet with an end in each hand, in metres: the length of the slack piece between a hand and a foot, the length of the end that hangs over a fist, how high the band is on the soles, and whether the hands pull it tight. See strap.py
    compact: bool = False  # stores fewer poses, for a pose with much movement: see compact() in build.py


class Motion:
    """One clip on one body, solved for every frame."""
    FPS = 30

    def __init__(self, figure, clip):
        self.b, self.clip = figure, clip
        hold = clip.hold if isinstance(clip.hold, list) else [Moment(clip.hold, clip.enter[-1].key)]
        count = lambda moments: round(sum(m.seconds for m in moments) * self.FPS)
        E, H, X_ = count(clip.enter), count(hold), count(clip.exit)
        # The hold starts where the entrance ends, and its last frame is its first one again.
        self.segments = dict(enter=[0, E - 1], hold=[E, E + H], exit=[E + H + 1, E + H + X_])
        self.steps = []; at = 0; last = clip.enter[0].key
        for m in clip.enter + hold + clip.exit:
            self.steps.append((at, at + m.seconds, last, m)); at += m.seconds; last = m.key
        self.seconds = at; self.keys = {}; self.breaths = self.lungs(E / self.FPS, (E + H) / self.FPS)
        self.frames = [self.solve(f / self.FPS) for f in list(range(E + H + 1)) + [E + H + 1 + f for f in range(X_)]]
        self.M = np.array([M for M, _ in self.frames]); self.M[E + H] = self.M[E]; self.W = [w for _, w in self.frames]

    def full(self, t):
        """How full the lungs are, from 0 to 1."""
        i = max(i for i, (at, _) in enumerate(self.breaths) if at <= t + 1e-9); at, start, end, stop = self.breaths[i][0], *self.breaths[i][1]
        return lerp(start, stop, .5 - .5 * math.cos(math.pi * min(1, (t - at) / (end - at))))

    def lungs(self, begin, last):
        """[(start, (level at the start, end, level at the end))] of each breath. The loop of the hold must end as full as it starts."""
        breath = self.clip.breath; ends = [at for at, _ in breath[1:]] + [self.seconds]; stops = [1. if phase == 'inhale' else 0. for _, phase in breath]
        for i, end in enumerate(ends[:-1]):
            # The loop goes from an inhale into an inhale, as in Cat-Cow: that breath is half done at the seam.
            if (abs(end - begin) < 1e-6 or abs(end - last) < 1e-6) and self.phase(last - 1e-3) == self.phase(begin): stops[i] = .5
        starts = [1 - round(stops[0])] + stops[:-1]; return [(at, (start, end, stop)) for (at, _), start, end, stop in zip(breath, starts, ends, stops)]

    def phase(self, t): return [phase for at, phase in self.clip.breath if at <= t + 1e-9][-1]

    def found(self, key):
        """The key with the hips and lean that it asks to find, once."""
        if id(key) not in self.keys: self.keys[id(key)] = key, found(self.b, key)
        return self.keys[id(key)][1]

    def solve(self, t):
        s0, s1, a, moment = next((q for q in self.steps if t <= q[1] + 1e-9), self.steps[-1]); x = (t - s0) / (s1 - s0)
        if x > 1 - 1e-6: a = moment.key
        return pose(self.b, self.found(a), self.found(moment.key), x, self.full(t), moment.when, self.clip.lift)


# --- One pose

def found(b, key):
    """Hips over the feet for a figure that stands, and the lean that puts the head on its prop."""
    if key.forehead is not None:
        key = key.but(lean=pose(b, key, key)[1]['lean'])
    if key.sit is not None or any(isinstance(task, Kneel) for task in key.feet.values()): return key.but(hips=tuple(pose(b, key, key)[1]['hips'] / b.S))
    if key.hips is not None: return key
    hips = b.p['hips'].copy()
    for _ in range(60):
        now = key.but(hips=tuple(hips / b.S)); _, w = solved(b, now, now); feet = {k: b.plant(key.feet[k], k) for k in 'LR' if not isinstance(key.feet[k], OnLeg)}
        target = sum(share * (feet[k][0] + feet[k][1] @ V(0, 0, .5 * (b.toe + b.heel) + key.ahead - b.p['ankle' + k][2])) for k, share in (('L', 1 - key.weight), ('R', key.weight)) if k in feet)
        error = (b.com(w) - target) * V(1, 0, 1); P = trunk(key)[0]; top = []
        reach = math.sqrt(b.thigh ** 2 + b.shin ** 2 - 2 * b.thigh * b.shin * math.cos(math.radians(key.knee)))
        for k in feet:
            d = hips + P @ (b.p['hip' + k] - b.p['hips']) - feet[k][0]; top.append(math.sqrt(max(.01, reach ** 2 - d[0] ** 2 - d[2] ** 2)) - d[1])
        hips = hips - .8 * error + V(0, min(top), 0)
        if np.abs(error).max() < 2e-4 and abs(min(top)) < 1e-4: break
    return key.but(hips=tuple(hips / b.S))

def angles(w):
    """The inside angles that Wanda's keyframes name: 180 is straight. `trunk` is how far the trunk rises from the floor to the head."""
    line = dict(knee=('hip', 'knee', 'ankle'), elbow=('shoulder', 'elbow', 'wrist'), hip=('shoulder', 'hip', 'knee'), arm=('elbow', 'shoulder', 'hip'))
    t = w['neck'] - w['hips']; out = {n + k: angle(*(w[j + k] for j in joints)) for n, joints in line.items() for k in 'LR'}
    return dict(out, trunk=math.degrees(math.atan2(t[1], math.hypot(t[0], t[2]))))

def fit(b, make, start, goals):
    """Finds the numbers for `make(*numbers)` that give a key with these goals: {name in angles() or function of the joints: value}."""
    def off(x): w = pose(b, k := found(b, make(*x)), k)[1]; now = angles(w); return np.array([(n(w) if callable(n) else now[n]) - v for n, v in goals.items()])
    start = np.array(start, float); best = np.inf, start; tries = np.random.default_rng(1)
    for attempt in range(8):      # a limb that is stretched out has no slope to follow, so start again nearby
        x = start + (tries.uniform(-1, 1, len(start)) * np.where(np.abs(start) > 5, 12, .10) if attempt else 0); e = off(x)
        for _ in range(25):
            if np.abs(e).max() < best[0]: best = np.abs(e).max(), x
            if best[0] < .05: return make(*best[1])
            steps = np.where(np.abs(x) > 5, .5, .005); J = np.array([(off(x + np.eye(len(x))[i] * steps[i]) - e) / steps[i] for i in range(len(x))]).T * steps
            x = x - np.linalg.solve(J.T @ J + .02 * np.eye(len(x)), J.T @ e) * steps * .8; e = off(x)
            if not np.isfinite(e).all(): break
    if best[0] > 1: print(f'fit is {best[0]:.1f} off its goals')
    return make(*best[1])

def trunk(p):
    P = yaw(p.turn) @ pitch(p.lean) @ roll(p.pside) @ yaw(p.swivel); C = P @ yaw(p.twist) @ roll(p.side) @ pitch(p.bend)
    return P, C, C @ yaw(p.look) @ roll(p.tilt) @ pitch(p.nod)

PRESS = .004      # how far the skin of the seat gives way
SOFT = .998      # how long a limb may get, as a share of its full length: about 173 degrees
TRAIL = 28      # how many degrees an ankle bends at most while its foot trails behind the shin in a step from the knee. A real one reaches 20 to 30
HIKE = 8      # how many degrees the pelvis tips in such a step, to lift the hip above the foot

def pose(f, a, b, t=1., full=0., when={}, lift=.07):
    """The pose `t` of the way from key a to key b. Knees that kneel, and a head that rests on a prop, find it.
    The body moves towards hands that rest somewhere, so that they stay there and the elbows stay soft."""
    if a.head_up or b.head_up:
        up = lerp(a.head_up, b.head_up, float(ease(t))); _, w = pose(f, a.but(head_up=0), b.but(head_up=0), t, full, when, lift); M, now = solved(f, a, b, t, full, when, lift, 0., w['pull'], w['rest'] + V(0, math.degrees(up / (.2 * f.S))))
        return M, now | dict(lean=w['lean'], on=now['on'] | {n: y for n, y in w['on'].items() if n != 'head' or up < 1e-4})
    lean = 0.; pull = V(0, 0, 0); rest = V(0, 0)
    for _ in range(40):
        M, w = solved(f, a, b, t, full, when, lift, lean, pull, rest); off = 0
        for shoulder, wrist in w['arms']:
            d = wrist - shoulder; far = np.linalg.norm(d) - SOFT * f.arm
            if far <= 0: continue
            off = max(off, far); move = unit(d) * far * .5
            # A thigh holds the hips of a figure that kneels, so its chest comes down instead.
            if any(isinstance(a.feet[k], Kneel) and isinstance(b.feet[k], Kneel) for k in 'LR'): lean += math.degrees(-move[1] / (.5 * f.S)); move[1] = 0
            pull = pull + move
        lows = [f.shins[k](M)[:, 1].min() - b.feet[k].y + lerp(a.feet[k].press, b.feet[k].press, float(ease(t))) for k in 'LR' if isinstance(a.feet[k], Kneel) and isinstance(b.feet[k], Kneel)]
        if lows: off = max(off, abs(np.mean(lows))); f.knee_y -= np.mean(lows)      # the same for both, because one pair of hips has to fit them
        for k in 'LR':
            if isinstance(a.feet[k], Lie) and isinstance(b.feet[k], Lie):
                low = (f.low_legs if b.feet[k].shin else f.feet_skin)[k](M)[:, 1].min() - lerp(a.feet[k].y, b.feet[k].y, float(ease(t))); off = max(off, abs(low)); f.ankle_y[k] -= low
        for k, (ground, down) in w['fores'].items():
            low = f.fore_skin[k](M)[:, 1].min() - ground + .001
            if down: off = max(off, abs(low)); f.elbow_y[k] -= low
        if a.sit is not None and b.sit is not None:
            skin = f.seat_skin(M); low = (skin if b.front is None else skin[(skin[:, 2] < b.front) & (abs(skin[:, 0]) < .18)])[:, 1].min() - b.sit + PRESS; off = max(off, abs(low)); pull = pull - V(0, low, 0); w['on']['seat'] = b.sit
        if a.forehead is not None and b.forehead is not None:
            low = f.head_skin(M)[:, 1].min() - b.forehead; off = max(off, abs(low)); lean += math.degrees(low / (.62 * f.S)); w['on']['head'] = b.forehead
        if a.back is not None and b.back is not None:
            mat, pillow = b.back; low = {n: skin(M)[:, 1].min() - mat for n, skin in f.back_skin.items()}; lifted = a.up is not None and b.up is not None
            if lifted: up = lerp(a.up[0], b.up[0], float(ease(t))); low['pelvis'] -= up; aside = w['neck'][2] - lerp(a.up[1], b.up[1], float(ease(t))) * f.S; off = max(off, abs(aside)); pull = pull - V(0, 0, aside)
            head = f.skull(M)[:, 1].min() - pillow; off = max(off, *(abs(v) for v in low.values()), abs(head))
            pull = pull - V(0, low['pelvis'], 0); rest = rest - .8 * np.degrees(V(low['back'] - low['pelvis'], head - low['back'])) / (.45 * f.S, .2 * f.S); w['on'] |= dict(back=mat, head=pillow) | ({} if lifted and up > 1e-4 else dict(pelvis=mat))
        if a.prone is not None and b.prone is not None:
            low = f.front_skin['pelvis'](M)[:, 1].min() - b.prone + PRESS; off = max(off, abs(low)); pull = pull - V(0, low, 0); w['on']['pelvis'] = b.prone
        if off < 4e-4: break
    w['rest'], w['pull'] = rest, pull; w['lean'] = b.lean + lean
    return M, w

def solved(f, a, b, t=1., full=0., when={}, lift=.07, lean=0., pull=0., rest=(0, 0)):
    S = f.S; x = float(ease(t)); air = lerp(V(*a.breath), V(*b.breath), x) * full
    def own(limb):
        from_, to = when.get(limb, (0, 1)); return float(ease((t - from_) / (to - from_)))
    p = b.but(**{n: lerp(getattr(a, n), getattr(b, n), x) for n in ANGLES}); p = p.but(lean=p.lean + lean, bend=p.bend + air[0] + rest[0], nod=p.nod + air[1] + rest[1]) if b.back is None else p.but(lean=p.lean + rest[0], bend=p.bend + air[0], nod=p.nod + rest[1])
    swings = {}      # a foot that steps from the knee, or back: metres to the outside
    for sd, k in SIDES:
        if a.feet[k] != b.feet[k] and min(getattr(q.feet[k], 'level', 1) for q in (a, b)) < 1:
            x_ = own('foot' + k); gone = x_ if isinstance(a.feet[k], Kneel) else 1 - x_; out = sd * HIKE * math.sin(math.pi * gone); p = p.but(pside=p.pside + out, side=p.side - out)
            swings[k] = sd * max(getattr(q.feet[k], 'around', 0) for q in (a, b)) * math.sin(math.pi * gone ** .65) ** 2
    P, C, H = trunk(p); hips = lerp(V(*a.hips), V(*b.hips), x) * S + pull; feet, on = {}, {}; knees, trailing = {}, {}
    for sd, k in sorted(SIDES, key=lambda side: any(isinstance(q.feet[side[1]], OnLeg) for q in (a, b))):      # the leg that stands first
        A, B = a.feet[k], b.feet[k]; x_ = own('foot' + k)
        if isinstance(A, OnLeg) or isinstance(B, OnLeg):
            o = OTHER[k]; stands, _, pole = feet[o]; shin = fast.leg(hips + P @ (f.p['hip' + o] - f.p['hips']), stands, pole, f.thigh, f.shin, f.p['knee' + o] - f.p['hip' + o], f.p['ankle' + o] - f.p['knee' + o])[4]
            def end(q):
                if isinstance(q, OnLeg): at, F = f.on_leg(q, k, sd); return stands + shin @ at, shin @ F, V(sd * q.knee[0], *q.knee[1:])
                return *f.plant(q, k), V(*q.knee) if q.knee else yaw(q.turn) @ Z
            (g0, F0, p0), (g1, F1, p1) = end(A), end(B); out = max(q.out for q in (A, B) if isinstance(q, OnLeg)) * S * math.sin(math.pi * x_) * (A != B)
            feet[k] = lerp(g0, g1, x_) + V(sd * out, 0, 0), slerp(F0, F1, x_), aim(unit(p0), unit(p1), x_); near = A if x_ == 0 else B if x_ == 1 else None
            if A == B: near = A
            if isinstance(near, OnLeg): on['foot' + k] = near
            elif near: on |= {'ball' + k: near.y} | ({'heel' + k: near.y} if abs(near.heel) < .5 else {})
            continue
        if isinstance(A, Kneel) and isinstance(B, Kneel):
            task = replace(B, **{n: lerp(getattr(A, n), getattr(B, n), x_) for n in ('x', 'z', 'foot', 'y', 'toe_in', 'drop', 'press')})
            knees[k], ankle, F = f.kneel(task, k, sd); feet[k] = ankle, F, None
            still = abs(A.x - B.x) + abs(A.z - B.z) < 1e-6
            if still: on['knee' + k] = task.y
            if still and min(A.foot, B.foot) > 120: on['shin' + k] = task.y      # tucked toes lift the ankle and the shin
            if still: on['foot' + k] = task.y - task.drop      # also while it turns: its lowest part stays on the ground
            continue
        if isinstance(A, Lie) and isinstance(B, Lie):
            task = replace(B, **{n: lerp(getattr(A, n), getattr(B, n), x_) for n in ('x', 'z', 'up', 'turn', 'y')}); out = own('knee' + k) if 'knee' + k in when else x_; task = replace(task, roll=lerp(A.roll, B.roll, out)); pole = aim(unit(V(*A.knee)), unit(V(*B.knee)), out); ankle, F = f.lay_foot(task, k, sd, hips + P @ (f.p['hip' + k] - f.p['hips']), pole); feet[k] = ankle, F, pole
            if A.slides or B.slides or abs(A.x - B.x) + abs(A.z - B.z) < 1e-6: on['foot' + k] = task.y
            continue
        if isinstance(A, Hang) or isinstance(B, Hang):
            if isinstance(A, Hang) and isinstance(B, Hang): A = B = replace(B, **{n: lerp(getattr(A, n), getattr(B, n), x_) for n in ('hip', 'knee', 'out', 'toes', 'sway', 'roll')})
            hip = hips + P @ (f.p['hip' + k] - f.p['hips']); ends = [f.hang(q, k, sd, hip, full) if isinstance(q, Hang) else (*f.plant(q, k), V(*q.knee) if q.knee else yaw(q.turn) @ Z) for q in (A, B)]; (g0, F0, p0), (g1, F1, p1) = ends
            feet[k] = lerp(g0, g1, x_), slerp(F0, F1, x_), aim(unit(p0), unit(p1), x_)
            near = A if x_ == 0 else B if x_ == 1 else None
            if isinstance(near, Flat): on |= {'ball' + k: near.y, 'heel' + k: near.y}
            continue
        A, B = (f.as_flat(q, k, sd) if isinstance(q, Kneel) else q for q in (A, B))
        step = math.hypot(A.x - B.x, A.z - B.z); moves = step > .005 or abs(A.turn - B.turn) > 1
        task = replace(B, **{n: lerp(getattr(A, n), getattr(B, n), x_) for n in ('x', 'z', 'turn', 'heel', 'y')})
        if A.level < 1 or B.level < 1: back = x_ if A.heel > B.heel else 1 - x_; task = replace(task, heel=lerp(*sorted((A.heel, B.heel), reverse=True), float(ease(min(1, back / min(A.level, B.level))))))
        if k in swings: task = replace(task, x=task.x + swings[k])
        ankle, F = f.plant(task, k); trails = min(A.level, B.level) < 1
        if moves and 0 < x_ < 1 and not (A.pivots or B.pivots):
            up = lift * S * math.sin(math.pi * x_) ** (.5 if trails else 1.2); ankle = ankle + V(0, up, 0); d = ankle - hips - P @ (f.p['hip' + k] - f.p['hips'])
            ankle = ankle - d * max(0, 1 - SOFT * (f.thigh + f.shin) / np.linalg.norm(d))      # no straight knee on the way
            if trails: trailing[k] = task, up, 4 + 12 * math.sin(math.pi * x_)      # degrees over which the foot starts to trail, so that it does so smoothly
        else:
            on['ball' + k] = task.y
            if abs(task.heel) < .5 or task.under: on['heel' + k] = task.y + task.under
        ahead = lambda q: V(*q.knee) if q.knee else yaw(q.turn) @ Z
        feet[k] = ankle, F, aim(unit(ahead(A)), unit(ahead(B)), x_)
    if a.rests == b.rests: on |= a.rests
    if a.thighs is not None and a.thighs == b.thighs: on |= dict(thighL=a.thighs, thighR=a.thighs)
    for sd, k in SIDES:
        if k not in knees: continue
        # The hips are as high as the thighs hold them.
        for _ in range(4):
            h = P @ (f.p['hip' + k] - f.p['hips']); d = hips + h - knees[k]; hips = hips + V(0, math.sqrt(max(1e-4, f.thigh ** 2 - d[0] ** 2 - d[2] ** 2)) - d[1], 0)
    for k, (task, up, soft) in trailing.items():
        hip = hips + P @ (f.p['hip' + k] - f.p['hips']); pole = unit(feet[k][2] - V(1.2 * swings[k], 0, 0)); heel = task.heel      # the knee goes less far to the outside than the foot
        for _ in range(40):
            ankle, F = f.plant(replace(task, heel=heel), k); ankle = ankle + V(0, up, 0); shin = yaw(task.turn).T @ (fast.two_bone(hip, ankle, f.thigh, f.shin, pole)[0] - ankle)
            bent = math.degrees(math.atan2(shin[2], shin[1])) - TRAIL; heel += .5 * (soft * np.logaddexp(task.heel / soft, bent / soft) - heel)
        feet[k] = ankle, F, pole
    for sd, k in SIDES:
        if not min(getattr(q.feet[k], 'tracks', 0) for q in (a, b)): continue
        hip = hips + P @ (f.p['hip' + k] - f.p['hips']); ankle, F, _ = feet[k]; toes = F @ Z; most = b.feet[k].tracks; low, high = -most, 4. * most
        bend = lambda turn: fast.two_bone(hip, ankle, f.thigh, f.shin, yaw(sd * turn) @ toes)[0]; inside = lambda turn: -sd * (np.cross(toes, bend(turn) - ankle)[1])
        for _ in range(24): turn = (low + high) / 2; low, high = (turn, high) if inside(turn) > 0 else (low, turn)
        # A leg that is almost straight has its knee beside that line, and points it where the toes do.
        knee = bend(0); bent = math.degrees(math.acos(min(1, unit(knee - hip) @ unit(ankle - knee)))); feet[k] = ankle, F, yaw(sd * most * math.tanh(low / most) * float(ease(min(1, max(0, bent - 6) / 50)))) @ toes
    for sd, k in SIDES:
        if k in knees:
            hip = hips + P @ (f.p['hip' + k] - f.p['hips']); ankle, F, _ = feet[k]; line = unit(ankle - hip); out = knees[k] - hip
            feet[k] = ankle, F, unit(out - line * (out @ line))
        inward = lerp(a.knees_in[k], b.knees_in[k], x)
        if inward:
            hip = hips + P @ (f.p['hip' + k] - f.p['hips']); ankle, F, pole = feet[k]; line = unit(ankle - hip); knee, _ = fast.two_bone(hip, ankle, f.thigh, f.shin, pole)
            middle = hip + line * ((knee - hip) @ line); r = knee - middle; side = unit(np.cross(line, r)); toes = F @ (X * -sd); side = side * (1 if side @ toes > 0 else -1)
            feet[k] = ankle, F, unit(rot(np.cross(r, side), math.degrees(inward / np.linalg.norm(r))) @ r)
    def thigh(k, task=None):
        """The axes of a thigh and its hip joint, now or with the foot of a key."""
        hip = hips + P @ (f.p['hip' + k] - f.p['hips']); ankle, _, pole = feet[k]
        if task: pole = unit(V(*task.knee)); ankle = f.lay_foot(task, k, 1, hip, pole)[0]
        up = unit(hip - fast.two_bone(hip, ankle, f.thigh, f.shin, pole)[0]); ahead = unit(pole - up * (pole @ up))
        return np.column_stack([np.cross(up, ahead), up, ahead]), hip
    def tops(A):
        """How far a point, seen from the hip joint, is turned around the thigh from its top, in degrees, and the way to it straight out from the bone."""
        axis = A[:, 1]; top = unit(Y - axis * axis[1]); side = np.cross(axis, top)
        def turned(v): out = unit(v - axis * (v @ axis)); return math.degrees(math.atan2(out @ side, out @ top)), out
        return turned
    waist = f.waist(hips, P, C); shifts, hands = {}, {}; arms = []; fores = {}
    for sd, k in SIDES:
        x_ = own('hand' + k); extra = lerp(V(*a.shoulders[k]), V(*b.shoulders[k]), x); spots = []
        def girdle(task):
            """A raised arm takes the shoulder along, as in TalktoFit."""
            if not isinstance(task, Free): return V(0, 0, 0)
            c = C.T @ (C if task.chest else yaw(p.turn)) @ unit(V(sd * task.u[0], *task.u[1:])); up = float(ease((math.degrees(math.acos(max(-1, min(1, -c[1])))) - 50) / 115))
            return V(-sd * .020 * up, .040 * up, .012 * max(0, c[2]) * (1 - up) - .024 * max(0, -c[2]))
        on_elbow = all(getattr(q.hands[k], 'fore', False) for q in (a, b)); shift = lerp(girdle(a.hands[k]), girdle(b.hands[k]), x_) + V(sd * extra[0], extra[1] + .005 * full * (not on_elbow), extra[2])
        if on_elbow:      # the chest breathes between the shoulders, or the elbows would slide with every breath
            still = trunk(p.but(bend=p.bend - air[0]))[1]; local = f.p['shoulder' + k] - f.p['waist']; shift = C.T @ (f.waist(hips, P, still) + still @ (local + shift) - waist) - local
        shifts[k] = shift
        shoulder = waist + C @ (f.p['shoulder' + k] - f.p['waist'] + shift)
        for q, turn in ((a.hands[k], a.turn), (b.hands[k], b.turn)):
            if isinstance(q, Free): spots.append(f.free(q, k, sd, shoulder, C if q.chest else yaw(p.turn))); continue
            if isinstance(q, OnBody):
                if q.part == 'thigh':
                    A, origin = thigh(k); joint = from_ = 'hips'
                else: A, origin, joint, from_ = (C, waist, 'waist', 'neck') if q.part == 'chest' else (P, hips, 'hips', 'hips')
                side = lambda v: V(sd * v[0], *v[1:]); up = -unit(side(q.palm)); ahead = side(q.fingers); ahead = unit(ahead - up * (ahead @ up))
                flat = around(k, V(-sd, 0, 0), f)(Z); place = f.p[from_] - f.p[joint] + side(q.at) * S + up * f.lay(k, flat, 0, 0)[1]
                if q.come: off_skin = A @ up * q.come * S
                spots.append((origin + A @ place, A @ np.column_stack([np.cross(up, ahead), up, ahead]) @ flat, unit(A @ side(q.el)))); continue
            T = yaw(turn if getattr(q, 'turn', None) is None else q.turn); flat = around(k, V(sd if getattr(q, 'up', False) else -sd, 0, 0), f)(Z); Q = T @ yaw(-sd * getattr(q, 'inward', 0)) @ flat; low = f.lay(k, flat, 0, 0)[1]
            if getattr(q, 'up', False): Q = T @ yaw(-sd * q.inward) @ pitch(q.up) @ flat; low = f.backhand(k, pitch(q.up) @ flat)
            el = unit(T @ V(sd * q.el[0], *q.el[1:]))
            if isinstance(q, Palm): spots.append((V(q.x * S, q.y + low, q.z * S), Q, el))
            else: spots.append((T @ V(sd * q.out * S, q.y * S, q.far - low), T @ pitch(-90) @ T.T @ Q, el))
        rolls = all(isinstance(q.hands[k], OnBody) and q.hands[k].round for q in (a, b)) and a.hands[k] != b.hands[k]
        if rolls:
            # The thigh turns below the hand, which stays as far from its top as in both keys.
            A, hip = thigh(k); angle = lerp(*(tops(B)(B @ A.T @ (g - hip))[0] for B, (g, _, _) in zip((thigh(k, a.feet[k])[0], thigh(k, b.feet[k])[0]), spots)), x_)
            for i, (g, Q, e) in enumerate(spots): R = rot(A[:, 1], angle - tops(A)(g - hip)[0]); spots[i] = hip + R @ (g - hip), R @ Q, R @ e
        (g0, Q0, e0), (g1, Q1, e1) = spots; far = [min(1, np.linalg.norm(g - q @ f.grip[k] - shoulder) / f.arm) for g, q, _ in spots]; rests = b.hands[k] if x_ == 1 or a.hands[k] == b.hands[k] else a.hands[k] if x_ == 0 else None
        if rests is not None and not isinstance(rests, (Free, OnBody)): on['hand' + k] = rests
        # A hand that moves on the floor is lifted a little.
        slides = type(a.hands[k]) is type(b.hands[k]) is Palm and a.hands[k] != b.hands[k]
        up, out = (h * S * math.sin(math.pi * x_) for h in ((.03, max(a.hands[k].around, b.hands[k].around)) if slides else (0, 0)))
        if slides and b.hands[k].up: up = .10 * S * math.sin(math.pi * x_) ** .6      # a hand on its back comes off the floor before it moves far
        way = x_; turned = None; palm = a.hands[k] if isinstance(a.hands[k], Palm) else b.hands[k]
        if slides and min(a.hands[k].clear, b.hands[k].clear): way = x_ - .75 * math.sin(2 * math.pi * x_) / (2 * math.pi); up, out = palm.clear * S * math.sin(math.pi * x_), palm.around * S * math.sin(math.pi * way)      # a step of a hand that walks
        if isinstance(a.hands[k], Palm) != isinstance(b.hands[k], Palm) and palm.clear:
            off = x_ if palm is a.hands[k] else 1 - x_; gone = float(ease(max(0, off - .2) / .8)); up = palm.clear * min(1, off / .35) * (1 - gone); way = gone if palm is a.hands[k] else 1 - gone
            if b.back is not None: out = palm.around * S * math.sin(math.pi * way)
        bow = isinstance(palm, Palm) and palm.around and not palm.clear and b.back is None and a.hands[k] != b.hands[k] and (not slides or a.hands[k].y != b.hands[k].y)
        if bow: out, up, turned = palm.around * S * math.sin(math.pi * x_), (.6 if slides else .4) * S * x_ * (1 - x_), None if slides else x_ ** 2 if palm is a.hands[k] else 1 - (1 - x_) ** 2      # so that the hand comes down from above and hardly turns there
        at = lerp(g0, g1, way) + V(sd * out, up, 0)
        if (b.back is not None or bow) and isinstance(palm, Palm) and (body := next((q for q in (a.hands[k], b.hands[k]) if isinstance(q, OnBody) and q.come), None)): near = way if body is b.hands[k] else 1 - way; at = at + off_skin * 3 * near ** 2 * (1 - near)
        if all(isinstance(q.hands[k], OnBody) and q.hands[k].part == 'thigh' and not q.hands[k].round for q in (a, b)): at = at + thigh(k)[0][:, 2] * max(a.hands[k].over, b.hands[k].over) * S * math.sin(math.pi * x_)
        if rolls: at = at + tops(thigh(k)[0])(at - thigh(k)[1])[1] * max(a.hands[k].over, b.hands[k].over) * S * math.sin(math.pi * x_) * (1 + math.copysign(1.5, a.hands[k].over - b.hands[k].over) * math.cos(math.pi * x_))
        # A hand comes to a wall, and leaves it, from the front. The palm gives way a little, so it rests there from the last 2 mm.
        if isinstance(a.hands[k], OnWall) != isinstance(b.hands[k], OnWall):
            away = .10 * S * math.sin(math.pi * x_) ** .5; at = at - yaw(b.turn) @ Z * away; near = b.hands[k] if x_ > .5 else a.hands[k]
            if away < .002 and isinstance(near, OnWall): on['hand' + k] = near
        # The palm gives way a little on a prop too. The floor does not need this, because nothing may be 1 mm in a prop that it does not rest on.
        near, goal = (b.hands[k], g1) if x_ > .5 else (a.hands[k], g0)
        if isinstance(near, Palm) and near.y > 0 and np.linalg.norm(at - goal) < .003: on['hand' + k] = near
        Q = slerp(Q0, Q1, way if turned is None else turned)
        if rests is None: d = at - Q @ f.grip[k] - shoulder; at = at - d * max(0, 1 - max(.985, lerp(*far, x_)) * f.arm / np.linalg.norm(d))      # no straight elbow on the way
        if 'hand' + k in on: arms.append((shoulder, at - Q @ f.grip[k]))
        el = aim(e0, e1, x_)
        if on_elbow:
            ground = lerp(a.hands[k].y, b.hands[k].y, way) + up; el, down = f.elbow_down(shoulder, at - Q @ f.grip[k], el, ground + f.elbow_y[k]); fores[k] = ground, down
            if 'hand' + k in on and down: on['fore' + k] = ground
        hands[k] = at, (lambda Q: lambda axis: Q)(Q), el
    M, w = f.solve(dict(hips=hips, waist=waist, pelvis=P, chest=C, head=H, feet=feet, hands=hands, shoulders=shifts))
    trunk_, neck = lerp(V(*a.long), V(*b.long), x) * S
    if trunk_ or neck:
        assert not arms, 'a trunk that gets longer would take the resting hands along'
        up = C @ V(0, trunk_, 0); legs = ('pelvis', 'thigh', 'shin', 'foot'); part = dict(zip(spine.NAMES, spine.SHARE))
        for i, name in enumerate(f.rig.joints):
            if not name.startswith(legs): M[i][:, 3] += up * part.get(name, 1) + (H @ V(0, neck, 0) if name == 'head' else 0)
        for name in ('waist', 'neck', *(j + k for j in ('shoulder', 'elbow', 'wrist', 'grip') for k in 'LR')): w[name] = w[name] + up
    w['on'] = on; w['arms'] = arms; w['fores'] = fores; w['com'] = f.com(w); w['chest'], w['pelvis'], w['turns'] = C, P, {k: feet[k][1] for k in 'LR'}; w['bent'] = math.degrees(math.acos(max(-1, min(1, (np.trace(C.T @ H) - 1) / 2))))
    return M, w
