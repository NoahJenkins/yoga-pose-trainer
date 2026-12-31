/**
 * Draws review sheets of every clip for Wanda, in review/renders/:
 *   npm run review:render                 the drafts in review/
 *   npm run review:render -- --fixture    the test clips in fixtures/
 * Add --stills to draw the pictures that the records name (poster, keyframes, wrong forms, modifications) instead.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { chromium } from "@playwright/test";
import { createServer } from "vite";

const root = join(import.meta.dirname, "..");
const fixture = process.argv.includes("--fixture");
const server = await createServer({
  root,
  mode: fixture ? "fixture" : "review",
  server: { host: "127.0.0.1", port: 20000 + Math.floor(Math.random() * 20000), hmr: false },
});
await server.listen();
const { buildContent } = await server.ssrLoadModule("/src/content/source.ts");
const { withFixtures } = await server.ssrLoadModule("/src/content/plugin.ts");
const { keyframeFrame, heldKeyframe } = await server.ssrLoadModule("/src/viewer/clips.ts");

const json = (path) => JSON.parse(readFileSync(join(root, path), "utf8"));
let media = json("content/media.json");
if (fixture) media = withFixtures(media, json("fixtures/media.json"));
const { poses } = buildContent(readFileSync(join(root, "content/poses.md"), "utf8"), media, { review: true });

const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const page = await browser.newPage();
page.on("pageerror", (error) => console.error(error));
await page.goto(`${server.resolvedUrls.local[0]}review.html`);
await page.waitForFunction(() => "review" in window);
const call = (name, ...values) => page.evaluate(([name, values]) => window.review[name](...values), [name, values]);

let count = 0;
function save(path, dataUrl) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64"));
  count++;
}

for (const pose of poses) {
  for (const body of ["male", "female"]) {
    const bodyMedia = body === "male" ? pose.media : pose.media.female;
    if (!bodyMedia.animationUrl) continue;
    const muscles = { working: pose.targetMuscles.working };
    const base = { url: bodyMedia.animationUrl, body, muscles };
    const wrongs = pose.mistakeVariants
      .filter((variant) => variant[body].animationUrl)
      .map((variant) => ({
        record: variant[body],
        shot: { ...base, wrong: { id: variant.id, url: variant[body].animationUrl, region: variant.region } },
        text: [`Don't do this — wrong form: ${variant.label}`, variant.correction],
      }));
    if (process.argv.includes("--stills")) {
      const still = async (url, shot, frame, size = 1024) => {
        if (url?.endsWith(".webp")) save(join(root, fixture ? "fixtures" : "review", url), await call("still", shot, frame, size));
      };
      const held = keyframeFrame(pose, bodyMedia, heldKeyframe(pose));
      await still(bodyMedia.posterUrl, base, held);
      await still(bodyMedia.thumbnailUrl, base, held, 512);
      for (const [i, url] of (bodyMedia.keyframeStillUrls ?? []).entries()) await still(url, base, keyframeFrame(pose, bodyMedia, i));
      for (const { record, shot } of wrongs) await still(record.stillUrl, shot, held);
      for (const record of bodyMedia.modifications ?? []) {
        if (record.animationUrl) await still(record.stillUrl, { ...base, url: record.animationUrl }, record.clips.hold.startFrame);
      }
      continue;
    }
    const clips = [
      { record: bodyMedia, shot: base, text: ["Correct form"] },
      { record: bodyMedia.mirrored, text: ["Correct form, left side"] },
      ...(bodyMedia.modifications ?? []).map((record) => ({
        record,
        text: [`Modification: ${pose.modifications[record.modificationIndex].text}`],
      })),
      ...wrongs,
    ];
    for (const { record, shot, text } of clips) {
      if (!record?.animationUrl) continue;
      const name = record.animationUrl.slice("/data/clips/".length, -".bin".length);
      const title = [`${pose.name}, ${body} · ${record.animationStatus} · ${name}`, ...text];
      const what = shot ?? { ...base, url: record.animationUrl };
      save(join(root, "review/renders", `${name}.png`), await call("sheet", what, title));
      save(join(root, "review/renders", `${name}-loop.png`), await call("loop", what, title));
    }
  }
}
await browser.close();
await server.close();
console.log(count ? `${count} pictures drawn` : "No clip to draw: content/media.json names no clip file");
