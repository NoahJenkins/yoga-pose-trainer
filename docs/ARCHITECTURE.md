# Architecture

Status: scaffold. Emma's UX spec (v1.1) is in [docs/design/ux.md](design/ux.md). Where the two documents differ,
Emma's spec wins for UX, visual design, and product behavior; Wanda's content wins for pose instructions and safety.
The final decisions recorded here take precedence over earlier suggestions in Emma's spec, notably the
character source, storage, and playback details.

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
| 3D | Three.js through `@react-three/fiber` and `@react-three/drei` | Declarative scene, lazy loading, orbit controls |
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
- `/settings` study settings, motion preference, export/import, reset, disclaimer, credits
- `/flows` and `/flows/:flowId` (deferred to v1.1) short flows from learned poses; not built in v1
- Unknown routes and pose ids show a not-found page
- Wanda's safety disclaimer is shown once before the first practice and is dismissed with "I understand"; it remains accessible from every pose page, card, and animation

Navigation: bottom tab bar below 768px (Home, Poses, Study, Progress), hidden during study and flows; top header from 768px.

## Data model

### Pose content (`/content/poses.json`)

Use the schema in section 14 of [docs/design/ux.md](design/ux.md): `/content/poses.json` is an array of
`Pose`, and `/content/flows.json` holds flows. Map Wanda's fields to it:

| Wanda (`content/poses.md`) | App field |
| --- | --- |
| `id` | `id`, stable kebab-case; source order gives `order` |
| `english_name`, `sanskrit_name`, `sanskrit_ascii` | `name`, `sanskritName`, `sanskritSimple` |
| `category` | `categories`, keeping Wanda's allowed values (add `hip-opener`; do not enable `inversion` for v1) |
| `difficulty` | Preserve `difficulty` (1–3); show 1 as Foundational, 2 as Beginner, and 3 as Gentle progression, per Emma's §14.1 |
| `keyframes` | `steps` as text derived from the keyframe descriptions, and `media.keyframes` with start times |
| `cues`, `common_mistakes` | `cues`, and preserve `commonMistakes` |
| `modifications` | `modifications`: `{ title, text }` |
| `contraindications`, `caution_flags` | `cautions`, and preserve `cautionFlags` for badges |
| `easier`, `harder` | Preserve both, and combine them into `relatedPoseIds` |

Follow the rest of Emma's mapping in §14.1: summary falls back to the first cue, flash-card key info to the first two cues, and benefits are omitted unless Wanda adds them.

Add `media.animationStatus` (`none`, `draft`, `pending-review`, or `approved`, per §5.8), `media.reviewedBy`, and optional modification and mirrored
clips. Allow media to be absent or placeholder until assets exist. Do not invent health claims for fields Wanda
did not write; hide empty optional sections.

Site-wide text (Wanda's disclaimer, safety rules, excluded poses, flow allowlist, sequencing rules, and allowed
transitions) lives in `/content/safety.json` or equivalent validated files.
The zod schema validates all content in a Vitest test and before `vite build`, so bad content fails `./check`.

Seed content: every pose Wanda has finished, up to 36, in [content/poses.md](../content/poses.md), the main source. If some poses are not included, hide links to them.
The earlier [content/beginner-poses.md](../content/beginner-poses.md) is superseded and kept for reference.
Excluded from beginner content, including as optional or harder variations: headstand, shoulderstand, plow,
handstand, forearm stand, full wheel, breath retention, forceful breathing, jumping transitions, hot yoga.
`legs-up-the-wall` and `garland-pose` stay in the library as individual learning cards with their cautions,
but are excluded from auto-generated flows.

### SRS state (browser storage)

Follow section 15 of [docs/design/ux.md](design/ux.md).

- IndexedDB database `yoga-pose-trainer`, version 1, accessed through `idb` (not Dexie), with stores `cards`, `reviewLog`, `dailyStats`, and `meta`. Store `disclaimerAcceptedAt` in `meta`. If the fallback has saved data, migrate it back to IndexedDB when IndexedDB becomes available.
- Settings in localStorage under `ypt.settings`. If IndexedDB is unavailable, fall back to localStorage;
  if both fail, run in memory and show a notice.
- SM-2 variant with learning steps of 1 and 10 minutes and relearning of 10 minutes, using Again / Hard / Good / Easy.
  The scheduler sits behind a small interface. Each rating button shows the next interval that rating would schedule.
- Keyboard in study: Space flips the card; 1–4 rate it as Again, Hard, Good, and Easy.
- Undo restores only the last rating, including its review log and daily stats; it cannot undo earlier ratings.
- Mastery: new (never reviewed), learning (learning or relearning, or review interval under 7 days),
  learned (7 to under 21 days), mastered (21 days or more).
- Queue: due learning cards, then due reviews, then new poses up to the daily limit (default 5). Cap at 40 cards per session.
- Export downloads `yoga-progress-YYYY-MM-DD.json` as `ProgressExport`. Import validates with zod, shows a
  preview, and offers Replace or Merge as in §15.7. A bad file never overwrites existing data.

Flows (v1.1) use only learned or mastered poses and do not change SRS scheduling.

## 3D asset pipeline

Follow section 13 of [docs/design/ux.md](design/ux.md) for the scene, lighting, camera, and character look,
except for the character and animation sources, which are decided here.

1. **Character:** one rigged humanoid, the Quaternius CC0 humanoid mannequin (Universal Base Characters),
   recolored to Emma's greige (`#D8CBBF`, matte), with at most 25k triangles. Do not use Mixamo or any other
   asset that requires a sign-in. Keep one stable skeleton for every clip, at most 65 bones and 4 bone influences per vertex.
2. **Order:** ship a labeled placeholder mannequin with the viewer first. Real clips replace it per pose after review.
3. **Animation sources:** real clips are created in Blender by a headless `bpy` script, with keyframes authored
   from Wanda's keyframes, breathing labels, and hold times. Use Rokoko Vision or DeepMotion only if a pose truly
   needs motion capture.
4. **Blender output:** show the beginner version by default. Use smooth ease-in and ease-out and slow entry and exit.
   Transitions between entrance, breathing hold, and exit must be seamless. Export glTF 2.0 binary (`.glb`) at 30 fps
   and compress with `gltfpack` using Meshopt. Keep one shared character file and one animation-only GLB per pose.
5. **Names:** `public/models/character.glb`, `public/models/poses/<poseId>.glb`. Clips inside:
   `pose__<poseId>__enter`, `pose__<poseId>__hold`, `pose__<poseId>__exit`, with `__modified` or left/right
   variants where needed; `transition__<fromPoseId>__<toPoseId>`; `idle__standing`.
   Default clips show the right side of one-sided poses; mirror only on a symmetric rig.
   Stills are WebP renders of the same scene under `public/poses/<poseId>/`: 512² thumbnail, 1024² poster,
   and one still per keyframe.
6. **Props:** include simple mats, blocks, cushions, bolsters, walls, or chairs where Wanda's content needs them to show a safe modification.
7. **Review:** share a preview link or render front, side, and three-quarter views of the entry, held pose,
   modification, and exit, plus a recording or several consecutive frames to check transitions.
   Wanda checks every default, mirrored, and modified clip against section 6 of
   [content/poses.md](../content/poses.md). Only clips with `animationStatus: "approved"` are loaded or shown to learners;
   every other pose shows the still-image state in §5.8 of Emma's spec; the placeholder mannequin is for early builds and pipeline testing. Do not publish unapproved clips as learner-facing assets.
   Changes to an approved animation need another review.
8. **Runtime:** load the viewer and Three.js lazily (dynamic `import()`) only on pages with a viewer;
   load one pose clip at a time; show the poster while loading. Self-host the Meshopt decoder.
9. **Playback:** on pose detail, play the entrance once, then hold the pose with a subtle, continuous breathing loop,
   per Emma. The user can pause, replay, step, scrub, change speed (0.25×, 0.5×, 1×), and reset the view.
   Flash cards show the held pose with the breathing hold loop on both sides, without replaying the entrance. Orbit has no panning; the camera stays above the floor
   (polar angle 30°–100°); zoom is 0.6×–1.8×; auto-rotate is off by default. If WebGL fails, show the still image
   and keep the rest of the page working.

   Playback: decided: entrance once, then breathing hold.

### Size budgets

| Asset | Budget |
| --- | --- |
| Shared character GLB | <= 1.5 MB compressed; <= 25k triangles (target 12–20k); whole scene <= 30k |
| One pose clip GLB | <= 300 KB |
| Textures | <= 1024², prefer none |
| Draw calls | <= 10 per frame |
| Poster image | <= 100 KB |
| Initial JS (no 3D) | <= 200 KB gzip |
| 3D chunk (three + r3f + drei subset) | <= 250 KB gzip, loaded lazily |

### Licensing notes

- Quaternius Universal Base Characters: CC0, no sign-in needed. Verify the license when downloading.
- Rokoko Vision and DeepMotion: use only if a pose truly needs motion capture. Check current free-tier terms
  for commercial use and ownership of output. Reference videos must be Noah's own recordings or clearly licensed.
- Record license and source for every model, clip, font, and image in `docs/ASSETS.md`, and show credits in Settings.

## Performance

- Lighthouse mobile performance >= 90 on library and pose pages with the poster shown; Lighthouse accessibility >= 95 on Home, Library, Detail, and Study.
- Viewer reaches first frame within 3 s on a mid-range phone over 4G.
- No layout shift when the viewer loads (reserve its aspect ratio).
- Pause rendering when the tab is hidden or the viewer is off screen; use `frameloop="demand"` when paused.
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
- `./check` runs typecheck, lint, Vitest, build, and `npm audit`. Add Playwright to `./check` or CI
  when the first pages exist.
