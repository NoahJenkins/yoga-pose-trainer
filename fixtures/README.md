# Test data

## Progress

`npm run sample-progress` writes half a year of made-up progress to `sample-progress.json` (git ignores it). To look at Home
and Progress with it, run `npm run dev`, then in Settings choose **Import progress** and **Replace my progress**.

## Test clips

Two poses for development and tests, on both bodies. Bridge Pose has a correct form, a mirrored one, one with every prop, and
two wrong forms. Savasana is a rest pose, whose clip colors no muscle. **These clips are not yoga and Wanda has not reviewed them.** They are the glute bridge of TalktoFit (see
[src/vendor/talktofit](../src/vendor/talktofit/README.md)), so the site must never ship them: they are outside `public/`,
their headers say `fixture`, and the build refuses them.

- `npm run fixture` starts the site with them, at `/poses/bridge-pose` and `/poses/savasana`. It needs no secrets.
- `e2e/viewer.spec.ts` gives them to the browser on top of the production build.
- `node fixtures/build.mjs <TalktoFit checkout>` makes them again, and `npm run review:render -- --fixture --stills`
  their pictures. Then `node fixtures/hashes.mjs` writes the review hashes. Run only that one after a change of Wanda's text for
  these poses or of the rigs and skins. It never touches `content/media.json`.
