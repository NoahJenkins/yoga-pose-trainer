# Instructions for agents

- `./check` runs every check (typecheck, lint, tests, build, dependency audit). Add a new kind of check there, not in `.github/`.
- Build only what the request asks for. Keep it simple.
- Use the platform and the standard library first. A new package needs a written reason in the pull request.
- Never commit a secret. This site has no backend and needs none in v1.
- Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) before changing the stack, hosting, pose data, or 3D assets.
- Pose content comes from [content/beginner-poses.md](content/beginner-poses.md) (Wanda's safety-reviewed text). Do not change safety wording without Wanda's review.
- Every 3D pose animation needs Wanda's safety sign-off before it ships.

The plan is in the [README](README.md). Keep it up to date.
