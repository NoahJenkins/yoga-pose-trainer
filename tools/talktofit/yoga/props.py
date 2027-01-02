"""Simple props from TalktoFit's part shapes, in metres. Each function gives the parts of one prop that stands still.

A part is [shape, width, depth, colour, x, y, z, x, y, z]: a box or cylinder between two points. Emma's spec §13.1 asks for matte
neutral grays between #8C8C8C and #A6A6A6, and a lighter gray for the wall. Props do not scale with the body: a block is a block."""
CYLINDER, BOX = 0, 1
BLOCK, STRAP, CLOTH, WOOD, WALL = 0x8C8C8C, 0x8C8C8C, 0xA6A6A6, 0x999999, 0xE6E6E6
WALL_THICK = .03

def box(x, z, width, depth, low, high, colour): return [BOX, width, depth, colour, x, low, z, x, high, z]

def block(x, z, height=.15, across=.23, y=0, turned=False):
    """A yoga block of 23 x 15 x 10 cm. `height` .10, .15, or .23 is its low, medium, or high side. It stands at the height `y`. `turned` puts its long side along z."""
    size = across, .10 if height == .15 else .15; return [box(x, z, *(size[::-1] if turned else size), y, y + height, BLOCK)]

def head_stack(z, low):
    """A firm support for the head: a block on its medium side, on a block on its low, wide side, on one folded blanket that is
    `low` thick. Gives the blanket and the blocks. The top is .25 above the blanket."""
    return blanket(0, z, .27, .20, 0, low), block(0, z, .10, y=low) + block(0, z, .15, y=low + .10)

def strap(points, width=.038):
    """A flat band through some points, for example from a hand around a foot to the other hand."""
    return [[BOX, width, .004, STRAP, *a, *b] for a, b in zip(points, points[1:])]

def bolster(x, z, length=.60, thick=.20, along='z', y=0):
    """A round bolster or cushion, on the floor or at the height `y`."""
    d = length / 2; a, b = ((x, z - d), (x, z + d)) if along == 'z' else ((x - d, z), (x + d, z))
    return [[CYLINDER, thick, thick, CLOTH, a[0], y + thick / 2, a[1], b[0], y + thick / 2, b[1]]]

def blanket(x, z, width, depth, low, high):
    """A folded blanket, flat between two heights."""
    return [box(x, z, width, depth, low, high, CLOTH)]

def chair(x, z, back=-1, seat=.45, open=False):
    """A stable chair without wheels. `back` is the side of its backrest: -1 for -z, 1 for +z. An `open` backrest is a frame, which hides less of a hand on the seat."""
    legs = [box(x + a, z + b, .04, .04, 0, seat - .04, WOOD) for a in (-.18, .18) for b in (-.18, .18)]
    rest = [box(x, z + back * .19, .42, .04, seat, seat + .42, WOOD)]
    if open: rest = [box(x, z + back * .19, .42, .04, seat + .34, seat + .42, WOOD), *(box(x + a, z + back * .19, .04, .04, seat, seat + .34, WOOD) for a in (-.19, .19))]
    return [box(x, z, .42, .42, seat - .04, seat, WOOD), *rest, *legs]

def wall(at, facing='z', width=1.6, height=2.0):
    """A wall whose surface is at x or z = `at`. The room is on the side of the origin."""
    mid = at + (WALL_THICK / 2 if at > 0 else -WALL_THICK / 2)
    return [box(0, mid, width, WALL_THICK, 0, height, WALL) if facing == 'z' else box(mid, 0, WALL_THICK, width, 0, height, WALL)]
