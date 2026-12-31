# Instructions for agents

- `./check` runs every check (typecheck, lint, tests, build, a build with held-back poses, dependency audit). Add a new kind of check there, not in `.github/`.
- Build only what the request asks for. Keep it simple.
- Use the platform and the standard library first. A new package needs a written reason in the pull request.
- Never commit a secret. This site has no backend and needs none in v1.
- Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) before changing the stack, hosting, pose data, or 3D assets.
- Pose content comes from [content/poses.md](content/poses.md) (Wanda's main source; `content/beginner-poses.md` is superseded). Do not change safety wording without Wanda's review. The build turns it and `content/media.json` into `/content/poses.json` and `/content/safety.json`.
- Follow [docs/design/ux.md](docs/design/ux.md) for UX and visual design.
- Every 3D pose animation needs Wanda's safety sign-off before it ships. Keep clips without it in [review/](review/README.md), never in `public/`.

The plan is in the [README](README.md). Keep it up to date.
