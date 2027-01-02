# The data

```
data/catalog.json      every exercise: name, muscles, mistakes
data/clips/            one motion clip per exercise and body: <id>-male.bin, <id>-female.bin
data/rigs/             the bodies: skin, joints and weights, shared by many clips
data/skins/            one picture per body
data/equipment/        weights, benches and machines, shared by many clips
```

All numbers are little-endian. Lengths are in metres, y points up, and the floor is at y = 0. `L` in a name is the side of negative x, which is the right hand of the body: it looks towards positive z.

## catalog.json

```json
{
  "id": "barbell-bench-press",
  "name": "Barbell Bench Press",
  "muscles": [{ "name": "Chest", "share": 1 }],
  "mistakes": [{ "id": "flare", "region": "elbows", "label": "Elbows flare out" }],
  "frames": 108,
  "fps": 30,
  "set": "f_bench"
}
```

- `muscles` are in the order of the muscle groups in the clip. The hardest working one has a `share` of 1.
- `mistakes`: `id` is the form to play, `region` the part of the body to mark.
- `set`: the file in `motions/sets` with the movement.

## Clips

| Bytes | Content |
| --- | --- |
| 0–3 | `TTF1` |
| 4–7 | uint32: where the payload starts, a multiple of 16 |
| 8– | JSON header, filled up with spaces |
| payload | the arrays |

`layout` in the header names each array: `"depth": [offset, bytes]`, counted from the start of the payload.

| Header | Meaning |
| --- | --- |
| `rig`, `rigHash` | the body, and the SHA-256 of its `.bin` |
| `fps`, `steps` | frame rate, and the frames where a phase of the movement starts |
| `paths` | form → array of poses. `good` is the right form |
| `timings` | form → array that replaces `depth` |
| `offsets` | forms that add a fixed offset to the pose. `<form>Ramp` holds steps in between |
| `counts`, `colors` | indices and colour per group. The first group is the rest of the body, then one per muscle |
| `prop`, `propJoints` | equipment that moves, and the hands that hold it. Without `propJoints` it follows `<path>Bar` |
| `stationary` | equipment that stands still |
| `pieces` | machines that stand still: `[name, x, y, z, qx, qy, qz, qw]`, a position and a turn |
| `rigid` | names of machine parts that move as they are. Their places are in `<path>Rigid` |
| `water` | height of a water surface |
| `parts` | simple shapes: `[shape, width, depth, colour]`, moving, or with six more numbers for both ends, fixed. Shapes: 0 cylinder, 1 box, 2 ball |
| `camera`, `guides` | the view of the whole exercise, and one per mistake. `radius` is the size of the mark |
| `bounds`, `shadows` | the space the exercise needs, and soft spots on the floor: `[x, z, radius, opacity]` |
| `overheadSwitch` | a form that takes the bar to the other side of the head |

| Array | Type | Content |
| --- | --- | --- |
| `depth` | float32 per frame | where the frame is on the path, from 0 to 1 |
| `<path>` | 12 float32 per joint and pose | a 3×4 matrix, row by row |
| `<path>Bar` | 3 float32 per pose | the bar |
| `<path>Parts` | 6 float32 per moving part and pose | both ends |
| `<path>Rigid` | 7 float32 per rigid part and pose | position and turn |
| `faces` | uint16 | triangles of the muscle groups, group by group |
| `<region>L`, `<region>R` | uint16 | vertices in the middle of a region |

A `tempo` mistake that has a path but no timing is the good form at double speed.

## Rigs

`<rig>.json` has the same `layout`, and the names of the `joints`.

| Array | Type | Content |
| --- | --- | --- |
| `weld` | uint16 per drawn vertex | the vertex of the seamless skin below it |
| `uv` | 2 uint16 per drawn vertex | place in the picture, from 0 to 65535, from the top left |
| `indices` | uint16 | triangles |
| `spans` | uint8 per skin vertex | how many joints move it |
| `bones` | uint8 | those joints |
| `bind` | 4 float32 | the vertex in the axes of the joint, times its weight, and the weight |

To draw a frame:

1. Look up `depth`, and blend the two poses around that place on the path. Turn arms and hands around their joint. A plain blend of two matrices makes a limb thinner.
2. Move each vertex with its joints. Vertices of the arms use dual quaternions, the others add up `matrix × bind`.
3. Work out the normals from the moved triangles.

[`skin.ts`](../web/src/player/skin.ts) does this in about 300 lines, [`ExerciseMesh.swift`](../swift/Sources/ExercisePlayer/ExerciseMesh.swift) in Swift, and [`Shaders.kt`](../android/player/src/main/kotlin/app/talktofit/exerciseplayer/Shaders.kt) on the graphics card.

## Additions for yoga

This part is not from upstream. `src/content/clips.ts` checks it at build time.

| Header | Meaning |
| --- | --- |
| `segments` | `{ "enter": [first, last], "hold": [first, last], "exit": [first, last] }`, in frames, both included. `exit` is optional. The last frame of the hold equals its first |
| `breath` | `[[frame, "inhale"], [frame, "exhale"], …]`: where each breath starts, from frame 0 |
| `muscles` | one `{ "name": "Core", "views": ["working", "stretched"] }` for each group after the first |
| `props` | the visible props: `mat`, `block`, `strap`, `bolster`, `blanket`, `chair`, `wall` |
| `contacts` | `[[part, "y", height, [[first, last], …]], …]`: what rests on the floor (height 0) or on top of a prop, and in which frames. For a wall, `"wall"` and its distance. For a foot whose sole rests on the other leg, `"leg"` and 0. Parts: `heelL` and `ballL` of a foot that stands, `footL` of a figure that kneels, `kneeL` (the kneecap), `shinL` (the middle of the shin), `handL`, the same with `R`, and `head` |
| `measured` | what the solver measured on its joints: `reach`, the farthest that a hand or foot stays from its target in any frame, in metres; and the least and most during the hold of `chest`, the degrees that the line from the hips to the neck rises above the floor, and `neck`, the degrees that the head is turned from the chest |
| `parts` | the moving ones are the pieces of a strap, and their ends are in `goodParts` and `wrongParts`, made by `tools/talktofit/yoga/strap.py` |
| `softHips` | `true` if the belly and the thighs flatten where they meet in a deep fold. The correct form says it for its wrong forms too |
| `armsSwing` | `true` in a wrong form with the arms somewhere else than in the correct form. They swing there from the shoulder when the page changes the form |
| `bare` | in a wrong form, how many of the first `parts` of the correct form it does not have, such as 1 for a knee on no blanket. They get flatter until they are gone when the page changes the form |
| `fixture` | `true` for a test clip, which the build refuses |

Each file has one form, because each form is approved on its own:

- a correct, mirrored, or modified clip has the one path `good`;
- a wrong form has the one path `wrong`, on the same rig and with as many frames as the correct form, and the
  arrays `<region>L` and `<region>R` for the place to mark. The player moves only the `parts` of the correct form with it, so
  a correct form with a `prop` that follows `goodBar`, or with `rigid` parts, can have no wrong forms.
