# Architecture

Status: scaffold. Decisions below are the starting point for the factory; Emma's UX spec
(`design/ux.md`, pending) may refine layout and visual style without changing the stack.

## Goals and limits

- Teach 13 beginner poses with flash cards, spaced repetition, and a looping 3D animation per pose.
- As close to passive as possible: no server, no accounts, no database, no secrets.
- Free tiers only.
- Educational content only, not medical advice. Wanda's safety rules apply to every pose page and animation.

## Stack

| Part | Choice | Why |
| --- | --- | --- |
| App | React 19 + Vite + TypeScript, client-rendered | Interactive flash cards and a WebGL viewer; no server rendering needed |
| 3D | Three.js through `@react-three/fiber` and `@react-three/drei` | Declarative scene, lazy loading, orbit controls |
| Routing | Client-side routes (`react-router` or a tiny hash router; builder picks, with a written reason) | Library, pose detail, study, progress |
| Content | TypeScript/JSON modules in `src/content/`, validated by `zod` | Reviewed text lives in the repo; schema catches mistakes in CI |
| Progress | `localStorage` for settings and SRS state; `IndexedDB` only if data outgrows it | No accounts in v1; export/import as JSON |
| SRS | FSRS-lite or SM-2, implemented in the repo (no package unless justified) | Again / Hard / Good / Easy ratings |
| Tests | Vitest for logic, Playwright for pages and the viewer | Matches the factory's preferred website tests |
| Hosting | Vercel (Hobby) | See below |

Packages beyond React need a written reason in the pull request, per the factory's preferred stack.
The 3D libraries are the justified exception for this project.

The factory's preferred stack defaults to a Go server. This project departs from it on purpose: it is a
very interactive browser app with no server-side needs, and Noah asked for a static React site.

## Hosting

**Decision: Vercel Hobby, as a static build (`dist/`).**

- The factory deploys to Vercel. Its release guard knows Vercel's deployment status (`check: "Vercel"`),
  and new factory projects get a Vercel project automatically. Cloudflare Pages would need its own
  project link and a release check the factory has not used.
- v1 has no ads, payments, or accounts, so non-commercial use fits Hobby.
- Vercel Hobby forbids commercial use. If the site later runs ads, affiliate links, or paid features,
  move it to Cloudflare Pages/Workers static assets (free plan allows commercial use) or upgrade Vercel
  to Pro. A static build moves without code changes. Ask Noah before any monetization.

Release guard note: the page is rendered in the browser, so `index.html` keeps a static fallback
(`<h1>` and a paragraph) inside `#root` for the text check, or the factory config uses `app` with a
static `/health.json`. Add `production` to the factory config only after the first deploy is live.

Single-page routes need a rewrite of unknown paths to `/index.html` (`vercel.json`), unless hash routing is used.

## Pages (v1)

- `/` home: start studying, continue, progress summary
- `/poses` library of all poses
- `/poses/:slug` pose detail: names, steps, cues, modifications, cautions, 3D viewer
- `/study` flash-card session with Again / Hard / Good / Easy
- `/progress` learned poses, due cards, export/import
- `/flows` (stretch) short flows from learned poses
- Safety disclaimer reachable from every pose page

## Data model

### Pose content (`src/content/poses/*.ts` or one JSON file)

```ts
type Pose = {
  id: string;                 // stable slug, e.g. "tadasana"; never reused
  sanskrit: string;           // "Tadasana"
  english: string;            // "Mountain Pose"
  level: "beginner";
  focus: string[];
  steps: string[];
  cues: string[];
  modifications: string[];
  cautions: string[];         // contraindications, including heart/blood-pressure and pregnancy notes
  cautionBadges: ("head-below-heart" | "arms-overhead" | "pregnancy" | "heart-blood-pressure")[];
  animation: {
    clip: string;             // "/models/poses/<id>.glb" or clip name inside a shared file
    poster: string;           // still image for reduced motion and loading
    mustShow: string[];       // Wanda's "animation must-show" list
    safetyReview: "pending" | "approved";
    reviewedBy?: string;
  };
  source: string;             // where the text came from, e.g. "content/beginner-poses.md"
};
```

Site-wide text (disclaimer, safety rules, excluded poses) lives in `src/content/safety.ts`.
The zod schema validates all content in a Vitest test, so bad content fails `./check`.

Seed content: the 13 poses in [content/beginner-poses.md](../content/beginner-poses.md). Excluded from
beginner content: headstand, shoulderstand, plow, handstand, forearm stand, wheel/full backbends,
deep twists in pregnancy, breath retention, forceful breathing, hot yoga.

### SRS state (browser storage)

```ts
type CardState = {
  poseId: string;
  due: string;                // ISO date
  stability?: number;         // FSRS
  difficulty?: number;        // FSRS
  intervalDays: number;       // SM-2
  ease: number;               // SM-2, starts at 2.5
  reps: number;
  lapses: number;
  lastRating?: "again" | "hard" | "good" | "easy";
  lastReviewed?: string;
};

type ProgressFile = {
  version: 1;
  exportedAt: string;
  cards: CardState[];
  settings: { reducedMotion?: boolean; dailyNewLimit?: number };
};
```

Storage key: `yoga-pose-trainer:progress:v1`. Import validates with zod, rejects unknown versions
safely, and never silently drops data. Export downloads the JSON file.

"Learned" for flows: a card with `reps >= 2` and interval of at least 3 days (tune later).

## 3D asset pipeline

1. **Character:** one rigged humanoid from Mixamo (T-pose or A-pose), same skeleton for every clip.
2. **Motion sources:**
   - Mixamo animations where a matching yoga motion exists;
   - Rokoko Vision or DeepMotion to turn a reference video of the pose into motion;
   - Blender to hand-key or clean up poses, fix joints, and add the beginner modification.
3. **Blender cleanup:** retarget to the Mixamo skeleton, keep the beginner version, make the loop
   seamless (first and last frames match), slow entry and exit, trim to one cycle plus transitions.
4. **Export:** glTF binary (`.glb`) with meshopt compression (`gltf-transform optimize --compress meshopt`)
   or Draco for meshes; resample and prune unused animation data. Keep one shared character file and
   one animation-only GLB per pose when that is smaller than repeating the mesh.
5. **Names:** `public/models/character.glb`, `public/models/poses/<pose-id>.glb`,
   `public/models/poses/<pose-id>-modified.glb` for a modification variant,
   `public/posters/<pose-id>.webp`. Clip names inside files match the pose id.
6. **Review:** render a turntable preview (front, side, and three-quarter views) or share a preview
   link. Wanda checks it against the 7-point animation checklist in
   [content/beginner-poses.md](../content/beginner-poses.md). Only `safetyReview: "approved"` clips ship;
   others show the poster or placeholder.
7. **Runtime:** load the viewer and Three.js lazily (dynamic `import()`) only on pages with a viewer;
   load one pose clip at a time; show the poster while loading.

### Size budgets

| Asset | Budget (compressed, transferred) |
| --- | --- |
| Shared character GLB | <= 1.5 MB |
| One pose clip GLB | <= 300 KB |
| Poster image | <= 60 KB |
| Initial JS (no 3D) | <= 120 KB gzip |
| 3D chunk (three + r3f + drei subset) | <= 250 KB gzip, loaded lazily |

### Licensing notes

- Mixamo: free with an Adobe account; characters and animations can be used in projects, but raw
  assets must not be redistributed as standalone files. Serving GLBs from the site is normal use;
  do not publish the source files as a download pack. Record the source of each asset in
  `docs/ASSETS.md`.
- Rokoko Vision and DeepMotion free tiers: check each tool's current terms for commercial use and
  ownership of output before monetizing.
- Reference videos used for motion capture must be Noah's own recordings or clearly licensed.
- Record license and source for every model, clip, font, and image.

## Performance

- Lighthouse mobile performance >= 90 on library and pose pages with the poster shown.
- Viewer reaches first frame within 3 s on a mid-range phone over 4G.
- No layout shift when the viewer loads (reserve its aspect ratio).
- Pause rendering when the tab is hidden or the viewer is off screen.

## Accessibility and reduced motion

- Every control works with the keyboard; visible focus; ratings are buttons, not only swipes.
- The viewer has a text description of the pose and a poster image as an alternative.
- `prefers-reduced-motion`: show the poster (or a stepped set of stills) instead of the loop, with a
  control to play it. No auto-rotating camera.
- Color is not the only way to show a rating or caution; caution badges include text.
- Contrast meets WCAG AA.

## Testing

- Vitest: zod content validation, SRS scheduling (each rating, lapses, due dates), storage
  export/import round trip and bad-file handling, "learned" rule.
- Playwright: library and detail pages, a study session with ratings, reload keeps progress,
  export then import, reduced-motion shows the poster, viewer canvas renders (or falls back),
  desktop and phone sizes.
- `./check` runs typecheck, lint, Vitest, build, and `npm audit`. Add Playwright to `./check` or CI
  when the first pages exist.
