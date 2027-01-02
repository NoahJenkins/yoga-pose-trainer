# yoga-pose-trainer

A website that teaches beginner yoga. Each pose is a flash card with its Sanskrit and English names,
beginner modifications, when to avoid the pose, and an interactive 3D animation of a male or female
character. Missed cards come back sooner through spaced repetition. Progress stays in the browser, with
no accounts in v1.

## Status

The app shell, the pose and safety content, the pose library, the pose detail pages with their 3D viewer, study sessions, the
progress page, and settings with backups are built. Mountain Pose, Child's Pose, Cat–Cow, Tabletop, Chair Pose, Half Forward Fold, Standing Forward Fold, Downward-Facing Dog, Warrior I, Warrior II, Extended Triangle Pose, Extended Side Angle Pose, Wide-Legged Forward Fold, Staff Pose, Easy Pose, Bound Angle Pose, Knees-to-Chest Pose, Supine Spinal Twist, Corpse Pose, Tree Pose, Low Lunge, Supported Garland Pose, Puppy Pose, Thread the Needle, Cobra Pose, Bridge Pose, Sphinx Pose, and Seated Forward Fold have signed-off animations and pictures. Every other pose shows a placeholder picture until its own have a
safety sign-off; until then a flash card also shows Wanda's description of the pose as text. Drafts wait for the safety review in
[review/](review/README.md): run `npm run review` to see them. [docs/ASSET-PIPELINE.md](docs/ASSET-PIPELINE.md) says how to make the others.
The software factory builds the features from requests in
[NoahJenkins/software-factory](https://github.com/NoahJenkins/software-factory).

## How it is built

A static React + Vite + TypeScript site with the vendored TalktoFit player and Three.js for the 3D viewer, hosted on Vercel.
Pose content is typed data in this repository: the build reads `content/poses.md` and `content/media.json`, checks them
with a zod schema, and serves `/content/poses.json` and `/content/safety.json`. See
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

Progress lives in the browser. `src/progress/` has the scheduler (SM-2, behind the `Scheduler` interface) and every change to the
progress as plain functions, and `src/storage.ts` saves the result in IndexedDB, or else in localStorage, or else in memory.

Wanda's content for 36 beginner poses, site-wide safety rules, flow rules, and the animation review checklist are in
[content/poses.md](content/poses.md). This replaces the earlier
[content/beginner-poses.md](content/beginner-poses.md), which is kept for reference.
Emma's UX and visual design spec is in [docs/design/ux.md](docs/design/ux.md).

## Checks

Run `./check`. It includes Playwright browser tests at desktop and phone sizes. To run only those:
`npm run build && npx playwright install --only-shell chromium && npm run test:e2e`.

GitHub runs the same checks for each change as [parallel jobs](.github/workflows/check.yml): `./check browser 1/3` is the first
of three parts of the browser tests, `./check clips 1/8` measures the first of eight parts of the clips and tests held-back poses,
and `./check rest` has everything else. The job `check` passes only when all jobs passed, every browser test ran, and every clip
was measured. It shows the numbers of each part on the pull request.

To see the site while you work, run `npm run dev`. `/poses/mountain-pose` has an approved animation. To see every feature of the 3D viewer, run
`npm run fixture` and open `/poses/bridge-pose` or `/study?pose=bridge-pose`, which then have [test clips](fixtures/README.md).
`/poses/savasana` shows a rest pose, whose animation colors no muscle.

To see Home and Progress with data, run `npm run sample-progress` and import the file in Settings. See
[fixtures/README.md](fixtures/README.md).

## Animation review

Claude signs off every clip against Wanda's checklist, as a fresh subagent that did not build them. Codex reviews only performance and security. Clips without that approval stay in [review/](review/README.md), and the site leaves them out. `npm run review`
shows the site with them, and `npm run review:render` draws the pictures for the review.
`npm run review:pages` takes pictures of the pose page and the Study card in every state: every draft, loading, errors, and no clip.
