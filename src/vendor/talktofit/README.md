# TalktoFit 3D Exercises

Copied from [cihataykas/talktofit-3d-exercises](https://github.com/cihataykas/talktofit-3d-exercises) at commit
`8fc05f3660be8f147a9da154aa6e653af374ee83`. MIT License, Copyright (c) 2026 Mustafa Cihat Aykaş: see [LICENSE](LICENSE).
The license does not cover the TalktoFit name and logo, so do not use them as branding.

| Here | Upstream |
| --- | --- |
| `player/` | `web/src/player/`, with the patches below |
| `public/data/rigs/body-{palm,palm-bend}-{male,female}.*` | `data/rigs/`, unchanged |
| `public/data/rigs/body-palm-bend-spine-{male,female}.*` | not upstream: `palm-bend` with three more joints in the spine, made by [spine.py](../../../tools/talktofit/yoga/spine.py) |
| `public/data/rigs/body-palm-bend-spine-hips-{male,female}.*` | not upstream: the body above with two more joints in each thigh, made by [hips.py](../../../tools/talktofit/yoga/hips.py) |
| `public/data/rigs/body-palm-hold-spine-hips-{male,female}.*` | not upstream: `palm` with hands that are closed around a strap, and with the joints of the two bodies above, made by [grasp.py](../../../tools/talktofit/yoga/grasp.py), which bends the fingers with functions from upstream's `motions/rest.py` |
| `public/data/skins/{male,female}.jpg` | `data/skins/`, unchanged |
| `LICENSE` | unchanged |
| `PROVENANCE.md`, `FORMAT.md` | `PROVENANCE.md` and `docs/FORMAT.md`; our additions are at the end of `FORMAT.md` |

`palm` is for open hands and `palm-bend` for hands on the floor. No other rig, clip, or equipment is copied.

## Patches

Search the code for `yoga:`. To update, copy the new files, make these changes again, and write down the new commit.

- **Clock:** the entrance plays once, then the hold repeats. The exit plays only after a jump to it, and then stops.
  `load()` can start in the hold, and `replay()` starts the entrance.
- **Muscles:** `highlight()` replaces `select()` and the shares of `load()`. Working muscles are solid and stretched
  muscles are hatched. The clip header names the muscle of each group and its views.
- **Wrong forms:** `addForm()` reads a form from its own file. `compare()` takes 2.5 seconds instead of 0.6, starts from
  the hold, can also be immediate, and marks only the region of the mistake. `wrong` stays set until the last of the
  form is gone, so that the warning can stay as long.
- **Camera:** no auto-rotation, zoom 0.6–1.8×, polar angle 30–100°, damping 0.08, and `orbit()`, `zoom()`, and `face()` for
  the keyboard and the review sheets. A new size keeps the learner's angle. A reset stops what is left of a drag.
  The view comes to rest at the zoom limit.
- **Look:** a neutral gray body, and matte gray props.
- **Soft legs:** behind a knee that bends far, the thigh and calf flatten where they meet (`press()` in `skin.ts`). The upstream skin
  lets them go into each other by up to 7 cm. It starts below an angle of 120°, so a leg that is almost straight stays as it was.
- **Soft hips:** in a deep fold the belly and the thighs flatten where they meet (`fold()` in `skin.ts`). Without it they go into each other by up to
  8 cm. Only clips with `softHips` in their header use it, so clips that were approved without it stay as they were.
- **Thighs of several joints:** the skin that follows `hip0` or `hip1` counts as skin of the thigh in `press()` and `fold()` (`ofThigh()` in `skin.ts`).
- **Arms that swing:** halfway to a wrong form with the arms somewhere else, the elbow and the wrist stay on the arm (`swing()` in `skin.ts`). Without it every joint takes the
  straight way, and the arms get up to 17 cm shorter. Only wrong forms with `armsSwing` in their header use it, and only during the change.
  With a number of degrees in `armsSwing`, the arms also go out to the sides and a little up on the way (`spread()`), so that the hands go around a leg.
- **Life cycle:** `setActive()` stops drawing while nobody can see the canvas. `dispose()` also releases the WebGL
  context. `onChange` tells the controls about a new frame. `picture()` gives the canvas as an image.
- **Props that leave:** `bare` says how many of the first `parts` a wrong form leaves out. They get flatter until they are gone while the form changes (`standing()` in `skin.ts`).
- **Types:** `!` for this project's stricter TypeScript settings; `paint.ts` and `skin.ts` are left out of the type check
  and the lint instead, to stay close to upstream.
