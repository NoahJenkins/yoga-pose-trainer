# yoga-pose-trainer

A website that teaches beginner yoga. Each pose is a flash card with its Sanskrit and English names,
beginner modifications, when to avoid the pose, and an interactive, looping 3D animation of one rigged
character. Missed cards come back sooner through spaced repetition. Progress stays in the browser, with
no accounts in v1.

## Status

Scaffold only. The software factory builds the features from requests in
[NoahJenkins/software-factory](https://github.com/NoahJenkins/software-factory).

## How it is built

A static React + Vite + TypeScript site with react-three-fiber for the 3D viewer, hosted on Vercel.
Pose content is typed data in this repository, checked by a zod schema. See
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

The reviewed beginner pose content, site-wide safety rules, and the animation review checklist are in
[content/beginner-poses.md](content/beginner-poses.md).

## Checks

Run `./check`.
