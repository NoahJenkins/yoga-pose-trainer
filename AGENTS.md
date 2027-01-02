# Instructions for agents

- `./check` runs every check (typecheck, lint, tests, clips, build, size budgets, a build with held-back poses, dependency audit). Add a new kind of check there, not in `.github/`. GitHub runs it as parallel jobs: `./check rest`, `./check clips 1/8` to `8/8`, and `./check browser 1/3` to `3/3`. The job `check` passes only when all of them passed.
- Build only what the request asks for. Keep it simple.
- Use the platform and the standard library first. A new package needs a written reason in the pull request.
- Never commit a secret. This site has no backend and needs none in v1.
- Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) before changing the stack, hosting, pose data, or 3D assets.
- Pose content comes from [content/poses.md](content/poses.md) (Wanda's main source; `content/beginner-poses.md` is superseded). Do not change its safety wording unless the request asks for it. The build turns it and `content/media.json` into `/content/poses.json` and `/content/safety.json`.
- Follow [docs/design/ux.md](docs/design/ux.md) for UX and visual design.
- Every 3D pose animation needs a safety sign-off before it ships. Wanda is an AI role, and since December 31, 2026 Claude signs off, by Noah's decision: against section 6 of `content/poses.md`. Since January 1, 2027 a fresh Claude subagent does it for every pose, without asking Noah each time. Codex reviews only performance and security, never the 3D models. The agent that builds or reviews a change never signs off and never invents an approval. An approval names the reviewer `Claude`, never Wanda. (Codex signed off Cat–Cow before this decision, and its record says so.) Keep clips without one in [review/](review/README.md), never in `public/`.
- Make clips as in [docs/ASSET-PIPELINE.md](docs/ASSET-PIPELINE.md). Never edit a `.bin` file or its hash in `content/media.json` by hand.

The plan is in the [README](README.md). Keep it up to date.
