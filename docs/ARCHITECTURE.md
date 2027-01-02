# Architecture

Status: app shell, Home, pose library, pose detail, 3D viewer, study sessions, progress page, and settings built; Mountain Pose, Child's Pose, Cat–Cow, Tabletop, Chair Pose, Half Forward Fold, Standing Forward Fold, Downward-Facing Dog, Warrior I, Warrior II, Extended Triangle Pose, Extended Side Angle Pose, Wide-Legged Forward Fold, Staff Pose, Easy Pose, Bound Angle Pose, Knees-to-Chest Pose, Supine Spinal Twist, Corpse Pose, Tree Pose, Low Lunge, Supported Garland Pose, Puppy Pose, Thread the Needle, Cobra Pose, Bridge Pose, Sphinx Pose, and Seated Forward Fold have clips and pictures with a safety sign-off, and drafts of other poses wait in [review/](../review/README.md). Emma's UX spec (v1.2) is in [docs/design/ux.md](design/ux.md). Where the two documents differ,
Emma's spec wins for UX, visual design, and product behavior; Wanda's content wins for pose instructions and safety. Wanda is an AI role: Claude signs off clips and pictures, as described in item 7 of [3D asset pipeline](#3d-asset-pipeline).
The final decisions recorded here take precedence over earlier suggestions in Emma's spec, notably the
TalktoFit viewer and characters, storage, and playback details.

## Goals and limits

- The working name is "Yoga Pose Trainer". Use Emma's style board ([docs/design/style-board.png](design/style-board.png)), with no separate brand colors.
- Teach the beginner poses Wanda has finished, up to 36, with flash cards, spaced repetition, and an interactive 3D animation per pose.
- As close to passive as possible: no server, no accounts, no database, no secrets.
- Free tiers only. No PWA, service worker, or offline mode in v1.
- Optional dark theme: add it only if cheap, with CSS variables and `@media (prefers-color-scheme: dark)`, following the system setting with the dark-theme tokens in §12.1. Skip it if it adds more than trivial work.
- Every pose Wanda has finished, up to 36, ships as a card at launch. Guided flows are deferred to v1.1; hide flow routes, navigation, and teaser cards in v1.
- Wanda's disclaimer is shown once, with an "I understand" button, before the first practice. Acknowledgement is stored as `disclaimerAcceptedAt` in `meta`. The disclaimer remains reachable from every pose page, flash card, and animation screen.
- Educational content only, not medical advice. Wanda's safety rules apply to every pose page and animation.

## Stack

| Part | Choice | Why |
| --- | --- | --- |
| App | React 19 + Vite + TypeScript, client-rendered | Interactive flash cards and a WebGL viewer; no server rendering needed |
| 3D | Vendored TalktoFit `ExercisePlayer` and Three.js, wrapped in React | Reuses the MIT player, male and female bodies, muscle highlighting, and mistake comparison |
| Routing | React Router client-side routes for `/`, `/poses`, `/poses/:poseId`, etc. | Emma's sitemap; add a Vercel rewrite to `/index.html` |
| Content | Static JSON (served at `/content/poses.json`, later `/content/flows.json`), validated by `zod` at build time | Reviewed text lives in the repo; schema catches mistakes in CI |
| Progress | `IndexedDB` through `idb` (not Dexie) for SRS cards and review log, falling back to `localStorage`; settings in `localStorage` | No accounts in v1; export/import as JSON |
| SRS | SM-2 variant behind a small scheduler interface, so FSRS can replace it later | Again / Hard / Good / Easy ratings |
| Style | Plain CSS with design tokens from Emma's spec; self-hosted Fraunces and Nunito Sans; Lucide icons | Light theme, optional system-following dark theme; no analytics |
| Tests | Vitest for logic, Playwright for pages and the viewer | Matches the factory's preferred website tests |
| Hosting | Vercel (Hobby) | See below |

Packages beyond React need a written reason in the pull request, per the factory's preferred stack.
The 3D libraries are the justified exception for this project.

The factory's preferred stack defaults to a Go server. This project departs from it on purpose: it is a
very interactive browser app with no server-side needs, and Noah asked for a static React site.

## Hosting

**Decision: Vercel Hobby, as a static build (`dist/`). Noah confirmed this.**

- The factory deploys to Vercel. Its release guard knows Vercel's deployment status (`check: "Vercel"`),
  and new factory projects get a Vercel project automatically. Cloudflare Pages would need its own
  project link and a release check the factory has not used.
- v1 has no ads, payments, or accounts, so non-commercial use fits Hobby.
- Vercel Hobby forbids commercial use. If the site later runs ads, affiliate links, or paid features,
  move it to Cloudflare Pages/Workers static assets (free plan allows commercial use) or upgrade Vercel
  to Pro. A static build moves without code changes. Ask Noah before any monetization.

Release guard: Vercel deploys directly from `main`, and the factory watches `check: "Vercel"`. No separate
release workflow is needed. The page is rendered in the browser, so the factory config uses `app` with the
static `public/health.json`, served at `/health.json` as `{"status":"ok"}`. Keep that file and an `h1` on the home page.

Single-page routes need a rewrite of unknown paths to `/index.html` (`vercel.json`). Do not rewrite missing static assets such as models and content to HTML.

## Pages (v1)

- `/` home: first-run welcome card; returning users see due cards, stats, and recent or featured poses
- `/poses` library with search and filters stored in query parameters
- `/poses/:poseId` pose detail: names, steps, cues, modifications, cautions, 3D viewer
- `/study` flash-card session with Again / Hard / Good / Easy; `?pose=:poseId` studies one pose, `?deck=new` learns new ones
- `/progress` streak, counts, review heatmap, per-pose mastery
- `/safety` full safety disclaimer from Wanda; every full-disclaimer link points here
- `/licenses` open-source licenses and credits, linked from Settings
- `/settings` study settings, motion preference, export/import, reset, disclaimer, credits
- `/flows` and `/flows/:flowId` (deferred to v1.1) short flows from learned poses; not built in v1
- Unknown routes and pose ids show a not-found page
- Wanda's safety disclaimer is shown once before the first practice and is dismissed with "I understand"; it remains accessible from every pose page, card, and animation

Navigation: bottom tab bar below 768px (Home, Poses, Study, Progress), hidden during study and flows; top header from 768px.

## Data model

### Pose content (`/content/poses.json`)

The Vite plugin in `src/content/plugin.ts` builds `/content/poses.json` and `/content/safety.json` from two source files.
The JSON is not committed, so Wanda's text has one home:

- `content/poses.md`: Wanda's text. `src/content/source.ts` reads it strictly: a line it does not recognize fails the build.
- `content/media.json`: the highlight region of each mistake variant, and the clips, pictures, and approvals of each
  body, by pose id (`poses`) and variant id (`mistakeVariants`). A variant id is `<poseId>__<label in kebab-case>`, so
  a reworded label needs a new entry and a new review.

`src/content/schema.ts` has the zod schema and types, and screens read the content with `loadPoses()` and
`loadSafety()` from `src/content/load.ts`. To hold back an unfinished pose, add `- **status**: draft` below its `id` in
`content/poses.md`: the pose and all links to it are left out, and `./check` still passes. Keep the rest of its text complete, because
many tests open a pose by name and read held-back poses too: import `test` from `e2e/test.ts` (lint asks for it), and give a
test of what learners get `test.use({ published: true })`, with the poses and their number from `/content/poses.json`.
If the pose has files in `public/`, move them to `review/`: nothing of a held-back pose may ship, so the build refuses them there.
The preview with test clips (`npm run fixture`) skips the test files of a held-back pose by itself.
`scripts/check-draft.sh`, a part of `./check`, holds back some poses in a copy of the project to prove this.

`/content/poses.json` is an array of `Pose`, following section 14 of [docs/design/ux.md](design/ux.md), except that it uses the
app field names below instead of Wanda's. `/content/flows.json` will hold flows. Wanda's fields map to it like this:

| Wanda (`content/poses.md`) | App field |
| --- | --- |
| `id` | `id`, stable kebab-case; source order gives `order` |
| `english_name`, `sanskrit_name`, `sanskrit_ascii` | `name`, `sanskritName`, `sanskritSimple` |
| `category` | `categories`, keeping Wanda's allowed values (add `hip-opener`; do not enable `inversion` for v1) |
| `difficulty` | Preserve `difficulty` (1–3); show 1 as Foundational, 2 as Beginner, and 3 as Gentle progression, per Emma's §14.1 |
| `keyframes` | `steps` with the full keyframe texts, and `media.keyframes` with the label, duration, clip, and start time in that clip |
| `cues`, `common_mistakes` | `cues`, and preserve `commonMistakes` |
| `modifications` | `modifications`: `{ title, text }`. Wanda gives no titles, so they are "Modification 1" and "Modification 2" |
| `contraindications`, `caution_flags` | `cautions` with the contraindications, and `cautionFlags` for badges |
| `easier`, `harder` | Preserve both, and combine them into `relatedPoseIds` |
| `muscles_working`, `muscles_stretched` | `targetMuscles.working` and `targetMuscles.stretched`, separate lists |
| `wrong_form_variants` | `mistakeVariants`, keeping `label`, `source_mistake`, `animation`, and `correction` |
| `text_only_mistakes` | `textOnlyMistakes` |
| `summary`, `benefits`, `flashcard_key_info`, `alt_text` | `summary`, `benefits`, `flashcardKeyInfo`, and `altText`, using Wanda's text |

Follow the rest of Emma's mapping in §14.1. Every finished pose must have all of Wanda's fields. `availableInFlows` says whether generated flows may use the pose. The study screen still hides the pose name on the front of the flash card, so Wanda's front names are not displayed there.

Add `targetMuscles` and `mistakeVariants` as described under [3D asset pipeline](#3d-asset-pipeline).
Each media clip records its body (`male` or `female`), TTF1 file, and entrance, hold, and optional exit frame ranges.

Each default, mirrored, modified, and wrong-form clip has its own `animationStatus` (`none`, `draft`, `pending-review`, or
`approved`, per §5.8), `reviewedBy`, `contentHash` (SHA-256 of the reviewed TTF1 file), and `reviewHash` for each body. The top level of `media` is
the male body and `media.female` the female body; a mistake variant has `male` and `female`. The published JSON keeps
only the status of a clip that is not approved. The build fails if an approved clip is incomplete, missing, or changed
since its review, or if `public/data/clips/` or `public/poses/` holds any other file. All of this is `checkAssets` in
`src/content/source.ts`, which also checks:

- **Clips** (`src/content/clips.ts`): TalktoFit's own `Skin` must load the file and put the body in the held pose. The file may
  hold only the one form that its record names, with the same segments, muscles, and props, with a track for all moving
  equipment, and with only joints of its rig in `propJoints`. A `prop` needs a joint there or, without `propJoints`, the track `<path>Bar`. A wrong form cannot name other equipment than its correct form.
  Every frame must be on the path (0 to 1). A pose without muscles has one group and an empty `faces` array.
  The player cannot move a machine or a bar in a wrong form, so a clip with those can have no wrong forms.
- **What an approval covers:** `reviewHash` covers all that was reviewed besides the clip file: the text, muscles, frames, props, note, and
  still of the record, and the rig, skin, and equipment files of the clip. A wrong form also covers its correct form: that clip
  file and all that its `reviewHash` covers. The poster, thumbnail, and keyframe stills have one `stillsReviewHash` for each body, which
  also covers the approved clip that they show. When any of it changes, the build
  fails and prints the new hash. Set it only after a new safety review of the change. The build accepts the reviewer `Claude`, and `Codex` for its sign-off of Cat–Cow on January 1, 2027.
- **Changed poster, thumbnail, or keyframe stills** (`holdBackStills`): these do not stop the site. The build publishes the placeholder in
  place of all of them for that body, with `stillsHeldBack`, leaves their files out, and prints the hash that the next approval needs. The
  approved clip keeps its own approval and still plays. This is also how an approval from before `stillsReviewHash` behaves. The still of a
  modification or wrong form belongs to the approval of its clip, so a change there fails the build.
- **Pictures** (`src/content/pictures.ts`): every still must be a WebP file whose address ends in `.webp` and that decodes completely (with `sharp`, only at build time), a poster
  1024² and a thumbnail 512². A picture with two uses must fit both. The skin of an approved clip must decode too, and the
  placeholder must be an SVG file that a browser can draw: `saxes`, only used at build time, reads it as strictly as a browser does.
- **Pictures of approved clips** (`src/content/schema.ts`): reduced motion shows stills in place of a clip. So an approved default clip needs a
  poster, a thumbnail, and one still for each keyframe, and an approved modification or wrong form needs its `stillUrl`. The placeholder does
  not count there. It is only for a body without an approved clip, and for pictures that changed since.

Loading bodies and decoding pictures is slow. So a check opens each file once, and checks that share a `findings` map look
inside a file again only after it changed: every finding is kept under the hashes of all files that it depends on, and the files themselves are not kept. The
development server checks the content once for `poses.json` and `safety.json`, and again only after a text or asset changed.

A clip record has `props`, the props to name under the canvas, and can have a `note` that the pose page shows next to the clip, such as how to
set up a prop safely. It is ours, not Wanda's, and part of what is approved. Until a pose has pictures and an approved clip, its poster and
thumbnail are `/poses/placeholder.svg`, which shows no pose: do not label it with the pose's alt text. Do not invent health claims for fields Wanda
did not write; hide empty optional sections.

Site-wide text (Wanda's disclaimer, safety rules, excluded poses, flow allowlist, sequencing rules, and allowed
transitions) and the badge text of each caution flag live in `/content/safety.json`. Its `disclaimerRules`,
`cautionFlagRules`, `starterDeckRules`, and `flows.rules` hold the directives that Wanda wrote as paragraphs, such as the
precedence of the sequencing rules over the transitions. A flow generator must follow them too.
The zod schema validates all content in a Vitest test and during `vite build`, so bad content fails `./check`.

Seed content: every pose Wanda has finished, up to 36, in [content/poses.md](../content/poses.md), the main source. If some poses are not included, hide links to them.
The earlier [content/beginner-poses.md](../content/beginner-poses.md) is superseded and kept for reference.
Excluded from beginner content, including as optional or harder variations: headstand, shoulderstand, plow,
handstand, forearm stand, full wheel, breath retention, forceful breathing, jumping transitions, hot yoga.
The build rejects known phrases for these (`findExcluded` in `src/content/schema.ts`), and no list of phrases is complete. So the
safety reviewer reads all changed pose text for breath holding.
`legs-up-the-wall` and `garland-pose` stay in the library as individual learning cards with their cautions,
but are excluded from auto-generated flows.

### SRS state (browser storage)

Follow section 15 of [docs/design/ux.md](design/ux.md).

- IndexedDB database `yoga-pose-trainer`, version 1, accessed through `idb` (not Dexie), with stores `cards`, `reviewLog`, `dailyStats`, `practiceLog`, and `meta`. Preserve existing data when upgrading earlier databases; `practiceLog` records logged practice on pose detail and counts each local day once toward the streak, without changing SRS scheduling. Store `disclaimerAcceptedAt` in `meta`. If the fallback has saved data, migrate it back to IndexedDB when IndexedDB becomes available.
- Settings in localStorage under `ypt.settings`. If IndexedDB is unavailable, fall back to localStorage;
  if both fail, run in memory and show a notice.
- SM-2 variant with learning steps of 1 and 10 minutes and relearning of 10 minutes, using Again / Hard / Good / Easy.
  The scheduler sits behind a small interface. Each rating button shows the next interval that rating would schedule.
- Keyboard in study: Space flips the card; 1–4 rate it as Again, Hard, Good, and Easy.
- Undo restores only the last rating, including its review log and daily stats; it cannot undo earlier ratings.
- Mastery: new (never reviewed), learning (learning or relearning, or review interval under 7 days),
  learned (7 to under 21 days), mastered (21 days or more).
- Review heatmap: five levels, as the request and Emma's §16 say (her §5.5 has two). Without practice 0, then 1 for up to 4
  ratings on a day, 2 for 5–9, 3 for 10–19, and 4 for 20 or more. Logged practice alone is level 1, however often. The streak
  counts each day once, whatever its level. A practiced day that has not started here yet, from a backup made in a time zone
  further ahead, shows and counts everywhere once its date arrives.
- The last 6 opened poses, for Home, are in localStorage under `ypt.recentPoses`. They are not practice, so backups leave them
  out. A reset clears them.
- Queue: due learning cards, then due reviews, then new poses up to the daily limit (default 5). Cap at 40 cards per session.
- Export downloads `yoga-progress-YYYY-MM-DD.json` as `ProgressExport`. Import validates with zod, shows a
  preview, and offers Replace or Merge as in §15.7. A bad file never overwrites existing data.

Flows (v1.1) use only learned or mastered poses and do not change SRS scheduling.

## 3D asset pipeline

[ASSET-PIPELINE.md](ASSET-PIPELINE.md) says how to make and check a clip.

**Decision: use [TalktoFit 3D Exercises](https://github.com/cihataykas/talktofit-3d-exercises), pinned to commit
[8fc05f3660be8f147a9da154aa6e653af374ee83](https://github.com/cihataykas/talktofit-3d-exercises/tree/8fc05f3660be8f147a9da154aa6e653af374ee83).**
This replaces the earlier Quaternius character, Blender pipeline, and React Three Fiber viewer.
The viewer uses TalktoFit's clean white studio look and controls. Emma's palette and page chrome remain around it.
This decision takes precedence over conflicting viewer details in section 13 of [docs/design/ux.md](design/ux.md).

1. **Player and bodies:** TalktoFit is a private npm package, not a published library. Copy its TypeScript
   `web/src/player` into `src/vendor/talktofit/player` at the pinned commit and wrap `ExercisePlayer` in a React
   component. It needs only `three` (and its OrbitControls). Create the player on mount and call `dispose()` on
   unmount, including React Strict Mode remounts. Record local patches beside the vendored code.
   Reuse both the male and female bodies and their skin textures, keeping their smooth light-gray anatomical look.
   Ship only the hand/rig variants the yoga clips use: `palm` for ordinary open hands and `palm-bend` for hands
   planted on the floor. `palm-bend-spine` is ours: `palm-bend` with a spine that curves.
   `palm-bend-spine-hips` is ours too: its thighs also turn outward gradually.
   `palm-hold-spine-hips` is ours too: its hands are closed around a strap. Do not copy the whole ~300 MB upstream repository.
2. **Motion format:** one binary TTF1 clip per pose and body at
   `public/data/clips/<poseId>-male.bin` and `public/data/clips/<poseId>-female.bin`, with rigs and skins under
   `public/data/rigs/` and `public/data/skins/`. The file starts with `TTF1`, a uint32 offset, a JSON header, and
   arrays of joint matrices. Each file holds one form: a correct form has only the path `good`. A wrong form is its own file,
   `<poseId>__wrong__<label>-<body>.bin`, with only the path `wrong`, on the same rig and with as many frames.
   [FORMAT.md](../src/vendor/talktofit/FORMAT.md) describes the format and our additions to its header: segments,
   breath, the muscle and views of each group, and props. There is no `catalog.json`; `content/media.json` names the
   clips. Mirrored and modified versions use separate ids such as `<poseId>__left` and `<poseId>__modified`.
3. **Generation:** vendor the needed parts of upstream `motions/` (Python 3.10+, numpy; optional numba) under
   `tools/talktofit/`. A yoga script generates both bodies' clips from structured joint angles and hand and foot
   targets mapped to Wanda's text keyframes, breathing labels, and hold times. Wanda's keyframes are written as
   prose, so each one needs an authored TalktoFit key pose; do not pretend the text alone defines joint angles.
   Change upstream `build.py`, which duplicates the first pose at the end of every clip, so the entrance is solved
   once and flows seamlessly into a separate breathing loop. Store entrance, hold, and optional exit frame ranges in
   the clip header (for example `segments`) and in `media`. Convert Wanda's approximate interior joint angles (180° is fully straight) into TalktoFit's joint parameters.
   Play the exit only as a separate, slow exit when leaving the pose.
   Use one breath cycle for the hold and match the
   breathing labels to it. Upstream `build.py` imports every exercise set, some of which read gym equipment at
   import time, so the yoga builder must load only the yoga definitions. No video or motion capture.
4. **Muscles:** store `targetMuscles` as two separate lists, `working` and `stretched`, taken from Wanda's
   `muscles_working` and `muscles_stretched` for all 36 poses. Each entry is `{ name, share }`, where `name` is one
   of the 22 TalktoFit groups and `share` is greater than 0 and at most 1.
   The 22 groups are: Glutes, Core, Quads, Hamstrings, Front Delts, Upper Back, Triceps, Traps, Biceps, Calves,
   Forearms, Lower Back, Chest, Lats, Adductors, Rear Delts, Side Delts, Hip Flexors, Obliques, Abductors, Tibialis, Neck.
   Wanda gives no shares, so use 1 for each listed muscle. Convert `none (rest)` and `none (no primary stretch)`
   to empty lists; rest poses show no working-muscle glow. Mirror highlights with mirrored poses.
   - Default view: working muscles glow red under the label **Working muscles**.
   - Stretched muscles appear in a separate **Stretched muscles** view, or when the learner focuses a stretched-muscle tag.
   - If working and stretched muscles ever show together, use a different pattern for stretched muscles and show a text legend.
   - Wrong-form view highlights only the relevant area and always shows **Don't do this — wrong form** with the
     correction, so its red is never mistaken for a target muscle.
   Do not present highlights as measurements or health claims.
   The clip header names the muscle of each triangle group and the views that show it, and the player's
   `highlight({ working, stretched })` colors them: working solid, stretched hatched.
   A muscle may be in both lists, for example when one side works and the other stretches: give one group both views,
   or make a group for each side. Upstream `build.py` assigns each triangle to only one group, so extend the builder.
5. **Mistakes:** keep Wanda's original `commonMistakes`. Generate wrong forms from her `wrong_form_variants`:
   56 mild variants across 35 poses. Each has a `label`, `source_mistake`, `animation`, and `correction`.
   Store them as `mistakeVariants`, up to three per pose, with a stable `id`, `mistakeIndex` (index into
   `commonMistakes` matching `source_mistake`), `label`, `animation`, `correction`, a highlight `region`, and its
   own review status. Supported regions are back, torso, ribs (ours: the lower ribs and the lower back), elbows, knees, hips, shoulders, neck, feet, wrists,
   chest, and arms. Choose the region that matches Wanda's description.
   Keep `text_only_mistakes` as text only. Allow an empty variant list: Child's Pose has no animated wrong form,
   so hide its Wrong form control.
   Do not use upstream `mistakes.of()`, which generates generic gym mistakes from exercise names.
   Default to correct form and apply one mistake at a time. Transition slowly from the correct held pose, usually
   over 2–3 seconds, with continuous breathing; upstream switches in 0.6 seconds, so change that timing.
   Show only the mild change Wanda describes; never exaggerate a dangerous range.
6. **Props and stills:** include the props listed under "Props for 3D views" in
   [content/poses.md](../content/poses.md). Blocks and straps are the minimum; add mats, cushions, bolsters,
   walls, or chairs where needed. Never show a body resting on an invisible prop. Style props as in Emma's spec §13.1 (matte neutral gray, #8C8C8C to #A6A6A6) and list visible props under the canvas. Use TalktoFit's simple parts or generated equipment; gym machines are
   not needed. Render stills with the same TalktoFit viewer (upstream `see.py` needs Chrome on a Mac, so use the
   project's Playwright browser) as WebP under `public/poses/<poseId>/`: 512² thumbnail, 1024² poster, and one
   still per keyframe. Public stills, thumbnails, and flash cards use approved correct form only.
7. **Review:** share a review preview or render front, side, and three-quarter views of the entry, held pose,
   modification, and exit, plus a recording or several consecutive frames to check transitions.
   **Who signs off:** Wanda is an AI role, and since December 31, 2026 Claude does her safety sign-off, by Noah's decision, in a separate
   session that Noah asks for. The agent that builds a clip and the factory's reviewers never sign off. Since
   January 1, 2027 a fresh Claude subagent does it for every pose, without a session that Noah opens. Codex reviews only performance and security. An approval names the reviewer `Claude`.
   The reviewer checks every default, mirrored, and modified clip, and every mistake variant, for both male and female
   bodies against section 6 of [content/poses.md](../content/poses.md). Record approval per clip file and per
   mistake variant with the reviewed hashes. Only approved clips load for learners; every other pose shows
   the still-image state in §5.8 of Emma's spec. Because a TTF1 file bundles all forms, publish only files that
   contain approved forms: every form has its own file. Drafts stay in [review/](../review/README.md), outside `public/`
   and the production build. `npm run review` and `npm run review:build` show the site with them, and
   `npm run review:render` draws the review sheets and the sign-off list. The test clips in [fixtures/](../fixtures/README.md) never ship. Changes to an approved
   animation, its muscles, or its mistake warning need another review.
8. **Runtime:** `src/viewer/PoseViewer.tsx` is the viewer for every page. Its prop `start="hold"` starts in the breathing
   hold, for flash cards. `src/viewer/stage.ts` is the only file that imports the player and Three.js, and is itself
   loaded with `import()`, only for a pose with an approved clip;
   load one pose clip and only the selected body's rig and skin; show the poster while loading. Self-host all data.
9. **Appearance and controls:** white background, TalktoFit's hemisphere light and three directional lights, and its
   soft contact shadow. The camera keeps TalktoFit's narrow lens (6°) instead of the 30° of Emma's spec. The viewer stays white in the optional dark theme. Muscles follow Wanda's highlight rules
   in item 4; hovering or focusing a muscle tag highlights that muscle, and clicking or tapping pins it.
   **Male / Female** toggle switches bodies and starts the entrance of the pose again.
   Drag to orbit, no panning, camera stays above the floor (polar angle 30°–100°), zoom 0.6×–1.8×.
   Disable TalktoFit's default auto-rotation unless the user turns it on.
   Playback bar: play/pause, scrubber, frame counter (current / total), and speed selector (1×, 0.5×).
   Keep replay, keyframe stepping, and reset view. **Correct form / Wrong form** toggle with a pill for each
   approved mistake, using `compare({ id, region })`; `compare(null)` returns to the normal view.
10. **Playback:** on pose detail, play the entrance once, then hold the pose with a subtle, continuous breathing loop.
    TalktoFit's player loops the entire clip, so the vendored copy goes from the end of the hold back to its start. Flash cards show the held pose with the breathing hold loop on both sides, without replaying the
    entrance. The front of a flash card must not reveal the pose name through a warning or labels.
    If WebGL fails, show the still image and keep the rest of the page working.

    Playback: decided: entrance once, then breathing hold.

### Known limits of TalktoFit for yoga

- Floor support exists in the solver: `root='rest'` rests the lowest skin of chosen body parts on the floor,
  `root='pin'` fixes a point, and `root='fix'` places the hips. Upstream examples include supine lying, prone
  press-ups, side lying, seated 90/90 hips, cat-camel on hands and knees, pike push-ups (similar to an inverted V),
  and single-leg balance. There is no ready-made set of yoga poses.
- The body can sink into the floor or itself by a few centimetres. Contact is not a physics simulation, and contact
  shadows are fixed spots computed across sampled frames. Follow "Animation floor-contact notes" in
  [content/poses.md](../content/poses.md), which lists the required contact points for each category and how to
  approximate feet without a toe joint. Check every clip on both bodies through entry, hold, and exit, for correct,
  wrong, modified, and mirrored forms, using the upstream floor, sliding, and reach checks plus the visual safety review
  against the updated section 6 checklist. Supporting parts must touch the floor or prop without floating or sinking
  into the floor, props, or the body. Fix failures before publishing; a documented warning alone is not approval.
- Each clip uses one root mode, one leg mode and arm mode per side, and one rig. The `mix` arm mode blends between
  free and planted hands. Moving from standing to sitting or lying needs custom authoring or several solved segments;
  start each entrance in the position Wanda specifies for that pose.
- Center-of-mass balancing corrects the body over the feet. It does not solve combined hand-and-foot support.
- Feet have no toe joint, and hands have limited finger control, so toe tucking and spread fingers are approximate.
  Rotate the whole foot at the ankle, keep its lowest part on the surface, and add Wanda's text cue for tucking toes.
  Deep crossed-leg, bound-angle, and other hip-opening poses need extra checks for self-intersection.
- The rigs are designed mainly for gym exercises; much of the upstream code concerns weights and machines, which
  the yoga build can leave out.
- Slow calculated movements suit yoga, but transitions can look mechanical.

### Size budgets

Upstream demo: the whole demo page is about 594 KB of JavaScript (148 KB gzip) plus 4.6 KB of CSS.
Upstream clips range from 42 KB to 530 KB, median 154 KB. Each body rig is about 1.2–1.3 MB and compresses poorly;
skin textures are 662 KB (female) and 741 KB (male). A male palm-bend rig has about 43,500 triangles and 21 joints.

| Asset | Budget |
| --- | --- |
| One body rig plus its skin texture | <= 2.2 MB transferred; reuse upstream meshes (at most about 45k triangles per body) |
| One pose clip per body, including up to 3 approved mistakes | Target <= 300 KB transferred; hard limit 750 KB transferred. Measure gzip or Brotli transfer and record it |
| Textures | Original TalktoFit skin or an optimized version no larger than the original |
| Draw calls | Keep close to upstream; record and report if props make a scene exceed 20 |
| Poster image | <= 100 KB |
| Initial JS (no 3D) | <= 200 KB gzip |
| 3D chunk (three + TalktoFit player) | <= 250 KB gzip, loaded lazily |

Measured: initial JS 149 KB gzip, 3D chunk 149 KB gzip, rig plus skin 1.97 MB (male) and 1.95 MB (female) before
compression. The first clips, gzip, correct form with all its mistakes, male / female: Mountain Pose 40 / 41 KB, Child's Pose
79 / 78 KB, Cat–Cow 65 / 68 KB, Downward-Facing Dog 265 / 228 KB, Warrior II 262 / 262 KB. A learner loads the correct form first, and a mistake only when they choose it. `npm run check:clips` measures
the clips again, and `npm run check:budgets` everything that the build ships. Both fail above a budget.

Longer yoga entrances plus mistakes can make clips larger than upstream exercise loops. Prefer merging duplicate
hold samples and compressing through static hosting. Check the first-frame target on a mid-range phone.

### Licensing notes

- TalktoFit 3D Exercises: MIT License, Copyright (c) 2026 Mustafa Cihat Aykaş. The license covers the players,
  exercises, and body models, including commercial use. Keep the full copyright and permission notice in the
  vendored source and in `docs/ASSETS.md`, and show the full notice on a `/licenses` page linked from Settings.
  The TalktoFit name and logo are not licensed; do not use them as the site's branding.
- Upstream `PROVENANCE.md` says the bodies were generated by the author with Tripo on a paid plan, and the
  movements were written as code. Keep a copy of that provenance note with the vendored code.
- Upstream gym machines come from gym3d (MIT, devteamdrew). Do not ship them unless needed; if shipped, include
  their license too. Include the Three.js MIT license on the licenses page.
- Record license and source for every model, clip, font, and image in `docs/ASSETS.md`, and link to licenses from
  the credits in Settings.

## Performance

- Lighthouse mobile performance >= 90 on library and pose pages with the poster shown; Lighthouse accessibility >= 95 on Home, Library, Detail, and Study.
- Viewer reaches first frame within 3 s on a mid-range phone over 4G.
- No layout shift when the viewer loads (reserve its aspect ratio).
- Pause rendering when the tab is hidden or the viewer is off screen; the TalktoFit player already renders on demand when paused.
- Target 60 fps on a mid-range phone, at least 30 fps. Clamp device pixel ratio to 1–2.

## Accessibility and reduced motion

Target WCAG 2.2 AA, following sections 8–12 of [docs/design/ux.md](design/ux.md).

- Every control works with the keyboard; visible focus; ratings are buttons, not only swipes. Touch targets are at least 44 × 44 px.
- Layouts work from 320px width and at 200% zoom. Mark Sanskrit names with `lang="sa-Latn"`.
- The viewer has a text description of the pose and a poster image as an alternative.
- `prefers-reduced-motion` and the in-app setting (Follow system / Always reduce motion / Always animate):
  reduced motion replaces animation with still images, one per step, that the user can step through.
  No auto-play, auto-rotation, or skeleton shimmer. Flash-card flips become 150 ms crossfades.
- Color is not the only way to show a rating or caution; caution badges include text.
- Contrast: 4.5:1 for body text, 3:1 for large text and UI boundaries.

## Testing

- Playwright and other new checks are added to `./check` or an npm script it calls, not by changing `.github/`.

- Vitest: zod content validation, SRS scheduling (each rating, lapses, due dates), storage
  export/import round trip and bad-file handling, "learned" rule.
- Playwright: library and detail pages, a study session with ratings, reload keeps progress,
  export then import, reduced-motion shows the poster, viewer canvas renders (or falls back),
  desktop and phone sizes.
- A browser test that needs the 3D view at rest waits until the page asks for no more frames (`still()` in
  `e2e/viewer.spec.ts`). Do not compare pictures until two are equal: that depends on how fast the machine draws.
- A test that a change ends an approval starts from a review that the gate accepts, made by the test itself, and names every
  approval that must end (`endedBy()` in `src/content/content.test.ts`). With the stored hashes of the test clips, such a test
  passes even when the hash no longer covers that change.
- A test of one problem in `checkMotion` measures only the frames that it needs (its second argument). `npm run check:clips` measures every frame.
- Tests that run the gate share one `findings` map, so that they do not decode the same pictures again. All unit tests together
  take a few seconds, and `./check` runs them twice: look at the time of `npm test` before and after you add tests of the gate.
- `./check` runs typecheck, lint, Vitest, the check of every clip (`npm run check:clips`), build, the size budgets of the build (`npm run check:budgets`), Playwright (`e2e/`, against the build), a build with held-back poses, and `npm audit`. On GitHub, the browser tests run in three jobs, and the clips in eight, next to the rest. The first of those eight also runs the tests and the build with held-back poses.
