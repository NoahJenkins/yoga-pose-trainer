# 3D asset pipeline

How a pose gets from Wanda's text to a 3D animation. Everything is calculated from written angles and targets: no video and
no motion capture. [ARCHITECTURE.md](ARCHITECTURE.md#3d-asset-pipeline) has the decisions behind it, and
[FORMAT.md](../src/vendor/talktofit/FORMAT.md) the file format.

```
content/poses.md ──────────┐  keyframes, hold times, muscles, wrong forms
tools/talktofit/yoga/      │  key poses that we write for them
        │ build.py ◄───────┘
        ▼
review/data/clips/*.bin + content/media.json ──► npm run check:clips ──► npm run review:render ──► safety review ──► public/
```

## Setup

Python 3.10 or newer, only to make clips. The site and `./check` do not need it.

```
python3 -m venv .venv
.venv/bin/pip install -r tools/talktofit/requirements.txt
.venv/bin/python tools/talktofit/yoga/build.py            # every pose, some seconds
.venv/bin/python tools/talktofit/yoga/build.py childs-pose    # one pose
```

`pip install numba` is optional and makes it faster.

| File | What it has |
| --- | --- |
| `tools/talktofit/motions/` | TalktoFit's solver, with one patch (see its [README](../tools/talktofit/README.md)): rig, two-bone IK, joint angles, center of mass, muscle areas |
| `tools/talktofit/yoga/engine.py` | Key poses, contacts, and the movement between them |
| `tools/talktofit/yoga/spine.py` | Makes the bodies whose spine curves. Run it only to change them |
| `tools/talktofit/yoga/hips.py` | Makes the bodies whose thighs turn outward gradually. Run it only to change them, and after `spine.py` |
| `tools/talktofit/yoga/grasp.py` | Makes the bodies whose hands are closed around a strap. Run it only to change them, and after changes of `spine.py` or `hips.py` |
| `tools/talktofit/yoga/strap.py` | A strap around both feet with an end in each hand, which moves with the hands |
| `tools/talktofit/yoga/props.py` | Block, strap, bolster, blanket, chair, wall, and a firm head support of two stacked blocks |
| `tools/talktofit/yoga/poses.py` | **The poses.** The only file to change for a new pose |
| `tools/talktofit/yoga/build.py` | Reads Wanda's lists, writes the TTF1 files and their records. It replaces upstream's `build.py`, which needs the gym equipment |

## Add a pose

1. **Read Wanda's pose** in `content/poses.md`: keyframes, times, angles, modifications, wrong forms, and the row for its
   base position in "Animation floor-contact notes".
2. **Write the key poses** in `poses.py`, one `Key` for each keyframe. A `Key` says what each foot and hand does and how the
   trunk is turned:
   - feet: `Flat` stands with its ball at a point, `heel` lifts the heel; `Kneel` puts the knee and shin down;
   - hands: `Free` gives the angles of the arm, `Palm` lies on the floor or a prop, `OnWall` on a wall (`turn` says where, when it is beside the figure, and `inward` turns the fingers forward), and `OnBody` stays at a place of the chest, the pelvis, or the thigh, such as palms together, on the hips, or on the thighs while the body folds;
   - hips: a place, or `None` to stand: then the center of mass goes over the feet, with `weight` as the share of the right
     foot in the file and `knee` as the angle of the straighter knee;
   - trunk: `lean`, `bend`, `twist`, `side`, and `look`, `tilt`, `nod` for the head. `forehead` rests the head on a prop.

   Angles in Wanda's text are inside angles, and 180° is straight. `fit()` finds the numbers that reach them on each body, for
   example `fit(f, make, start, {'kneeL': 122, 'kneeR': 173})`. It says so when it cannot.
   For a fold with a flat back, `flat(f)` bends the back just enough to keep only its natural hollow. For a heel that lifts in a step, `tips=True` in `Flat` keeps the tips of the toes in place. For a wrong form with the arms somewhere else, `arms_swing=True` in the `Clip` swings them there. A number is how many degrees they go out to the sides on the way, and half as far up to the head, around a leg. For a deep fold, `soft_hips=True` in the `Clip` lets the belly and the thighs flatten where they meet, instead of going into each other. Hands that rest on thighs must touch the skin there: `on_thighs()` finds how.
   Lengths are for a body of 1.82 m and scale with the body. Props do not scale.
3. **Make the clips**: a `Clip` has the moments of the entrance, the hold, the exit, and when each breath starts. The
   times are Wanda's. If a prop needs a safe setup that her text does not describe, `note` says it next to the clip on the page. `when` gives a hand or foot its own part of a movement, so that it steps before or after another.
   A number as `hold` is a still pose that breathes. A list of moments is a loop, as in Cat–Cow.
4. **Return every form** of the pose by the last part of its id (see [Names](#names)). Change the correct key for a wrong form
   with `key.but(...)`, by exactly the amount in Wanda's `animation` line, never more. `text_only_mistakes` have no clip.
5. **Say what must touch the floor** in `REQUIRED` in `src/content/motion.ts`: at both ends and during the hold. A part in both must touch in
   every frame. If the feet step on the way in and out, `steps` lists what of a foot rests while it stands. Then only one foot may be in the air at a time,
   only while it moves, and at least 1.5 cm up in the middle of its step. `modified` is for a modification that rests on something else, such as a wall, and `ready` for a prop that nothing touches, such as the chair behind Chair Pose.
   If Wanda gives a number, the check must measure it: add an angle or a distance of the hold that the solver knows to `MEASURES` there and to `NUMBERS` in
   `build.py`, with `more` to compare a wrong form with the correct one, and a distance that the skin moves to `MOVES`. Its `text` names Wanda's number, because the
   check looks for each number of a wrong form there. With `more`, both forms must also breathe together. Measure the part of the body that she names, all of it, and not one near it. For a wrong form, `check:clips` fails without it. If the clip cannot show
   something that Wanda wants as text, such as tucked toes, use her words as the `note`.
6. **Build, check, and look**: `build.py <pose>`, `npm run check:clips -- <pose>`, `npm run review`. Compare the angles
   that `build.py` prints with Wanda's text. `REACH` means that a hand or foot does not get to its target, and the check then refuses the clip.
7. **Draw the pictures** with `npm run review:render -- <pose>`, commit them with the clips, and ask Noah for a safety review.
   [review/README.md](../review/README.md) has the review and how to publish.

`L` in the solver is the side of negative x, which is the figure's **right** hand and foot. This is upstream's convention.

## How a clip is made

- **Segments:** the entrance, one loop of the hold, and the exit have their own frames at 30 per second, in the header
  (`segments`) and in `content/media.json`. The entrance ends where the hold starts, and the last frame of the hold is its
  first. Every movement eases in and out, so it is also at rest at the seams.
- **Breathing** follows Wanda's inhale and exhale labels and never stops: 1.6° of the upper back, 5 mm of the shoulders, and a
  small counter-movement of the head. The skin cannot widen the ribs.
- **Muscles:** `muscles_working` and `muscles_stretched` stay two views. A muscle in both lists has one area with both views.
  `Clip.sides` limits a muscle to one side, and a mirrored clip uses the other side. `none` gives no area.
- **Wrong forms** have the frames and rig of the correct form, and the points to mark. The correct form is `good` and
  a wrong form is `wrong`, each alone in its file, because each is approved alone. `SPOTS` in `build.py` says what a region
  marks: only the area of the mistake. `ribs` is the lower ribs in front and the lower back.
- **Contacts:** the header says which part touches what, and when. The check measures it on the skin. A foot that stands has a
  `heel` and a `ball`, and a raised heel leaves only the `ball`. `foot` is the foot of a figure that kneels, `knee` only its kneecap, and
  `shin` the middle 60% of the shin. All three must rest on something. `feet_for_shins()` turns the feet so that the shins do.
- **Hands that land or leave:** `Palm.clear` lifts the hand before it moves along the floor or turns, so that the fingers do not drag.
- **Hands that leave a prop:** with `Palm.around` and without `clear`, a hand goes from a block to the hip or to a higher prop in a bow to the outside, past a front leg. `as_high()` finds the highest trunk from which the arms still reach their blocks.
- **Stepping from a knee:** `Flat.level` says after which part of the step the foot is level. A value below 1 lifts it over the blanket early, lets it land flat, and lets it trail behind the shin until then, so that the ankle bends little (`TRAIL`). `Flat.around` swings the foot to the outside on the way, past the blanket. This and the hip that lifts (`HIKE`) keep the knee from folding too far.
- **Ankles:** the build stops when an ankle bends the foot more than 40° toward the shin in any frame. Downward-Facing Dog and Warrior II got their sign-off before this limit, so `ROLLS` has their own.
- **Knees:** the build stops when a knee bends more than 140° while its leg is in the air, where only the muscles hold it.
- **Blocks under the hands:** the build stops when the push of a hand can tip its block. The push is between straight down and the line from the shoulder through the palm, and it must meet the floor at least 1 cm inside the base.
- **Without a prop:** `Clip(bare=1)` is a wrong form without the first prop part of the correct form, such as a knee on no blanket. On the page it gets flatter until it is gone. So list the props that leave first.
- **Wrists:** the build stops when the wrist of a hand that rests on something bends back by more than 85°. This measure can read up to about 4° less than one from the wrist to the tip of the middle finger, so stay well below the limit. It also stops when more than 30° of that go to the side of the little finger, or more than 20° to the thumb: let the fingers point where the forearm points, above all when the body moves past a hand that stays. A hand on a wall must be as high as the shoulder or higher.
- **Squats:** `Flat.tracks` keeps each knee over the line of its toes on the way down, turned out from the toes by at most this many degrees. Without it, the knees of a wide stance run 5–7 cm to the inside halfway. For a figure that sits down on a chair, lean the trunk until `before_heels()` is a few centimetres, let both keys have `sit`, and move the hips back by only 2 cm while the trunk comes upright, so that it hardly slides over the seat. Lift the hands and turn the elbows out while the trunk leans, or the forearms go into the thighs. `heels_on()` lays the heels on a folded blanket: `Flat.under` is its height. Keep the blanket clear of the chair.
- **Forearms on the floor or a cushion:** list them in `Key.rests` as `foreL` and `foreR`, with their height, and bring the shoulders down until their skin touches, as `puppy()` does. They are then contacts like the hands. Walk the hands one after the other, and let the chest sink with them: an arm that gets straight pulls the hips forward, and its forearm snaps.
- **Forearms:** the build also stops when a hand is turned around its forearm past the palm up (0°, with 10° to spare) or past the palm down (180°). Change where the elbow points (`el`) and the fingers (`inward`) until both limits hold. An arm that lies with the palm up needs its elbow to the mat, so `el` is about `(0, -1, 0)`. Keep such an elbow below about 163°: straighter, the skin of the forearm snaps.
- **Around a prop:** `Palm.around` takes a hand that slides over the ground past a prop between the hands. For a figure on its back it takes the hand past the hip to a thigh, and `OnBody.come` lets it come straight down onto the skin there.
- **On the back:** start from `supine()`. `Key.back` has the heights of what the back and the head lie on. The solver finds the tilt of the trunk and the neck, so that the pelvis, the shoulder blades, and the back of the skull rest.
  `Key.up` lifts the pelvis from there, as in Bridge: by how many metres, and where the neck stays. Give the way down its own moment with a rounder back, so that the back comes to the mat from the top.
  `Hang` is a leg in the air, and `behind_thigh()` lays a hand behind its thigh. The skin at the shoulder blades moves along with the arms, so turn them on both bodies and look at the neck again.
  Keep the elbows of arms on the mat toward the floor (`el=(0, -1, 0)`): an elbow that points outward turns the upper arm far inward and pushes the chest up.
  `Palm.up` lays the back of the hand on the floor, with the palm up, and says by how many degrees the fingers point down.
- **Face down:** start from `face_down()`. `Key.prone` is the height of what the front of the pelvis and the thighs lie on, and the solver finds the height of the hips. The bend of the back follows from the chest, and the nod from the forehead and its blanket.
  `Palm.fore` lays the forearm on the floor too, as in Sphinx: the solver turns the arm until the elbow touches, so the shoulders must be low enough. They stay still while the chest breathes.
  Look at the face from the side: on a blanket that is too high, the nose rests too. `around` in `REQUIRED` is for such a blanket, which carries the body only before and after the hold.
- **On one leg:** `weight=1` puts the weight over the left foot (`R`). `OnLeg` lays the sole of the other foot on the inner calf, and finds how far the foot goes from the skin of both. It leans the toes to the calf only as far as an ankle can point them.
  `Flat.pivots` turns a foot on the floor without a step, and with `tips` its toes stay in place while the heel comes up. A contact of the kind `"leg"` says that a foot rests on the other leg.
- **Arm below the body:** first turn and lower the chest, and only then bring the arm across, or it goes through the ribs. `ACROSS` and `GLIDE` hold the arm in the axes of the chest, so that it moves along with it. Bring the shoulder forward in `Key.shoulders`. A shoulder that rests goes in `Key.rests` as `upperL` or `upperR`, and `deltoid()` gives its skin. The arm that stays down needs a soft elbow in every stage, or it pulls the whole body to it in one frame: `fit()` finds how far the chest must sink. See `thread_the_needle()`.
- **Twist on the back:** `Key.swivel` turns the pelvis around the long axis of the body, and `twist` turns the chest back. `Hang.roll` leans a leg to the side from the hip. `fallen()` gives the turn of a relaxed foot that falls outward, for `Lie`. `under_shin()` puts a bolster on blankets under the lower shin, and `Key.rests` says that the shin rests there.
- **Growing taller:** the figure has no spine that straightens, so `Key.long` makes the trunk and neck some millimetres longer.
- **Soft elbows:** when a hand that rests somewhere is almost out of reach, the body moves towards it.
- **Stored poses:** only as many as needed to stay within 1 mm of the calculated movement. The player blends the others.
  `Clip(compact=True)` needs about a third fewer poses for the same 1 mm, for a pose with much movement such as Warrior II.

## Rebuild

A clip that comes out the same as its approved file keeps that file and its approval. "The same" allows the last digit of a stored number
(0.03 mm), because another processor or Python version rounds differently. Every other difference needs a new review.
To change an approved pose, take its old files out of `public/`: the new ones are drafts, and the site shows the placeholder until they have a sign-off.

## Names

`<pose id><form>-<male|female>.bin`, where the form is

| Form | Meaning |
| --- | --- |
| nothing | The default: the conservative beginner version, right side first |
| `__left` | The other side of a one-sided pose, made with `mirrored` |
| `__modified` | The beginner modification that `@pose(..., modification=0)` names, by its place in Wanda's list |
| `__wrong__<label>` | A wrong form. The label is hers, in lowercase with `-` |

Pictures are in `/poses/<pose id>/<body>/`: `poster`, `thumbnail`, `keyframe-1`…, `modification-1`, `wrong-<label>`, all `.webp`.

## Rigs and props

`palm` has open hands for everything off the floor. `palm-bend` bends at the wrist, for hands on the floor or a wall
(`@pose(..., rig='palm-bend')`). All forms of a pose use the same rig. The build stores the SHA-256 of the rig.

`palm-bend-spine` is `palm-bend` with three more joints between the pelvis and the chest, so that `bend`, `twist`, and `side` spread over the
whole back. `palm` and `palm-bend` turn the trunk only at the waist. Use the curving body for every new pose that rounds, arches, or twists the back.
It is a file of its own, so the approved clips on the other bodies stay as they are. `spine.py` makes it from `palm-bend`, and the skin at rest is the same.

`palm-bend-spine-hips` is `palm-bend-spine` with two more joints in each thigh. When a thigh turns outward, the skin of the buttock stays with the
pelvis, and the skin turns more and more toward the knee. Without them the buttock turns along and floats above the seat. Use it for crossed legs and
every other pose with the knees out to the sides. `hips.py` makes it from `palm-bend-spine`, and the skin at rest is the same.

`palm-hold-spine-hips` has hands that are closed loosely around a strap, and the spine and the thighs of `palm-bend-spine-hips`. Its wrist stays straight, so
no hand can rest on the floor. `grasp.py` makes it from `palm`.

A strap is the only prop that moves. `Clip.strap` gives its length, and `strap.py` makes a chain of flat boxes from one fist around both soles to the other one,
for every stored pose. A slack piece hangs in a curve and keeps its length, so it shows how hard the hands pull. Name `('strap', [])` in `Clip.props` too.

The other props are plain boxes and cylinders in matte gray that stand still. Name them in `Clip.props`, because the page lists them.
A chair is one prop: its back counts as used when its seat is. The check refuses a body that rests on something invisible, a prop that hangs in the air, one that the pose does not use, and a stack
that can tip: a prop that sticks out over what it stands on, or a block on more than 4 cm of blankets. A head support that must be higher
than one block is `props.head_stack()`: a block on its medium side, on a block on its low, wide side, on one thin folded blanket.

## Checks

`npm run check:clips`, part of `./check`, takes some seconds, also for a pose that `content/poses.md` holds back. For every clip, form, and body it checks

- the TTF1 header, the rig's hash, segments, muscles, mistakes, and props against Wanda's text and the record;
- the status, the place, and the hash of the file: an approved file is in `public/`, a draft in `review/`, and
  [SIGNOFF.md](../review/SIGNOFF.md) lists the same files;
- that every hand and foot reaches its target (1 mm), in every frame, as the solver measured it;
- that what must support the body does so in every frame, also on the way in and out, so a gap of one frame also fails;
- Wanda's numbers in `MEASURES` and `MOVES`, such as how far the crown rises or the ribs go forward;
- that every clip has an exit, and that no frame comes after it;
- in every frame: contacts that float or sink (6 mm), skin in the floor or a prop (6 mm), sliding,
  speed, and parts of the body in each other (12 mm, also the thigh and calf of one leg); and at the seams, jumps. An arm, hand,
  trunk, or head must stay out of every prop that it does not rest on. A point is in
  another part only if the skin of the body goes around it twice, because the nearest skin alone misleads beside a joint;
- for a strap, in every frame and while the page changes to a wrong form: it goes through both hands and around both soles, stays in one piece and as long as it is, and stays out of the
  body (4 mm) and the floor;
- that a wrong form is visible but mild, and that the hands and feet that rest during the hold have the same place as in the
  correct form, because the page blends from one to the other, except where that place is the mistake (`MISPLACED`); and that a left side mirrors the right side;
- the size budgets of the clips and of every picture;
- that every sheet, loop, and still is the one that was drawn from today's clip, body, props, text, and player.
  `review/pictures.json` says from what each was drawn, and [SIGNOFF.md](../review/SIGNOFF.md) shows the clip of the pictures. So after a
  change of a clip, of its text, or of the player, draw the pictures again.

A movement that passed with the same files is not measured again: `node_modules/.cache/yoga-clips.json` keeps the hash of all that the
check reads. `./check` measures every clip once (`--fresh`), and its test with held-back poses uses that result.

`npm run check:budgets`, also part of `./check`, measures what the production build ships: the scripts, the 3D chunk, each body with
its skin, and the approved clips and pictures.

The limits are in `LIMITS` in `src/content/motion.ts`. A pass is not an approval: a computer cannot see whether a pose is safe.

## Size budgets

The budgets are in [ARCHITECTURE.md](ARCHITECTURE.md#size-budgets). `npm run check:clips` fails above 750 KB for one pose and body with all its mistakes,
and above 100 KB for a picture. It says when a pose is over the target of 300 KB. A learner first loads only the correct
form; a mistake, side, or modification loads when it is chosen. If a pose is too large, shorten it before you raise `thin()`'s tolerance.
