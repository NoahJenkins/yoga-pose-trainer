# yoga-pose-trainer

A website that teaches beginner yoga. Each pose is a flash card with its Sanskrit and English names,
beginner modifications, when to avoid the pose, and an interactive 3D animation of a male or female
character. Missed cards come back sooner through spaced repetition. Progress stays in the browser, with
no accounts in v1.

## Status

The home page is a placeholder. The pose and safety content is ready for the screens that will show it. The software factory builds the features from requests in
[NoahJenkins/software-factory](https://github.com/NoahJenkins/software-factory).

## How it is built

A static React + Vite + TypeScript site with the vendored TalktoFit player and Three.js for the 3D viewer, hosted on Vercel.
Pose content is typed data in this repository: the build reads `content/poses.md` and `content/media.json`, checks them
with a zod schema, and serves `/content/poses.json` and `/content/safety.json`. See
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

Wanda's content for 36 beginner poses, site-wide safety rules, flow rules, and the animation review checklist are in
[content/poses.md](content/poses.md). This replaces the earlier
[content/beginner-poses.md](content/beginner-poses.md), which is kept for reference.
Emma's UX and visual design spec is in [docs/design/ux.md](docs/design/ux.md).

## Checks

Run `./check`.
