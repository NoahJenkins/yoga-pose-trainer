/**
 * Draws every clip for the safety review:
 *   npm run review:render                 the drafts in review/: sheets in review/sheets/, the pictures that the records
 *                                         name in review/poses/, and the list in review/SIGNOFF.md
 *   npm run review:render -- <pose id>    only this pose
 *   npm run review:render -- --fixture    the test clips in fixtures/, with their sheets in review/renders/
 * Add --stills or --sheets to draw only the pictures or only the sheets.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { dirname, join } from "node:path";
import { chromium } from "@playwright/test";
import { createServer } from "vite";

const root = join(import.meta.dirname, "..");
const options = process.argv.slice(2);
const only = options.filter((option) => !option.startsWith("--"));
const fixture = options.includes("--fixture");
const [stills, sheets] = [!options.includes("--sheets"), !options.includes("--stills")];
const home = fixture ? "fixtures" : "review";
const sheetFolder = fixture ? "review/renders" : "review/sheets";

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
// Also the drafts of a pose that content/poses.md holds back from the site.
const { finished } = await server.ssrLoadModule("/fixtures/finished.ts");
const { poses } = buildContent(finished(readFileSync(join(root, "content/poses.md"), "utf8")), media, { review: true });

/** [path, name of the function in src/review/sheet.ts, its values] */
const jobs = [];
const list = [];
for (const pose of poses) {
  for (const body of ["male", "female"]) {
    const bodyMedia = body === "male" ? pose.media : pose.media.female;
    if (!bodyMedia.animationUrl) continue;
    // A rest pose has no working muscles, so its sheets show the stretched ones.
    const { working, stretched } = pose.targetMuscles;
    const still = { url: bodyMedia.animationUrl, body, muscles: { working } };
    const base = { ...still, muscles: working.length ? { working } : { stretched } };
    const clips = [
      { record: bodyMedia, text: "Correct form" },
      { record: bodyMedia.mirrored, text: "Correct form, left side" },
      ...(bodyMedia.modifications ?? []).map((record) => ({ record, text: `Modification: ${pose.modifications[record.modificationIndex].text}` })),
      ...pose.mistakeVariants.map((variant) => ({
        record: variant[body],
        wrong: { id: variant.id, url: variant[body].animationUrl, region: variant.region },
        text: `Don't do this — wrong form: ${variant.label}`,
        more: [`Asked: ${variant.animation}`, `Correction: ${variant.correction}`],
      })),
    ];
    if (stills && (only.length === 0 || only.includes(pose.id))) {
      const add = (url, draw, ...values) => url?.endsWith(".webp") && jobs.push([join(home, url), draw, values]);
      const held = keyframeFrame(pose, bodyMedia, heldKeyframe(pose));
      add(bodyMedia.posterUrl, "still", still, held, 1024);
      add(bodyMedia.thumbnailUrl, "thumbnail", still, held, 512);
      bodyMedia.keyframeStillUrls?.forEach((url, i) => add(url, "still", still, keyframeFrame(pose, bodyMedia, i), 1024));
      for (const { record, wrong } of clips) {
        if (!record?.animationUrl) continue;
        const shot = wrong ? { ...still, wrong } : { ...still, url: record.animationUrl };
        add(record.stillUrl, "still", shot, wrong ? held : record.clips.hold.startFrame, 1024);
      }
    }
    for (const { record, wrong, text, more = [] } of clips) {
      if (!record?.animationUrl) continue;
      const name = record.animationUrl.slice("/data/clips/".length, -".bin".length);
      list.push({ pose, body, record, name, text });
      if (!sheets || (only.length > 0 && !only.includes(pose.id))) continue;
      // The first keyframe is the start. A wrong form has the frames of the correct form.
      const keyframes = pose.media.keyframes.map(({ label }, i) => [label, keyframeFrame(pose, wrong ? bodyMedia : record, i)]).slice(1);
      const shot = { ...base, keyframes, ...(wrong ? { wrong } : { url: record.animationUrl }) };
      const title = [`${pose.name}, ${body} · ${name}`, text, ...more];
      jobs.push([join(sheetFolder, `${name}.webp`), "sheet", [shot, title]]);
      jobs.push([join(sheetFolder, `${name}-loop.webp`), "loop", [shot, title]]);
    }
  }
}

const total = jobs.length;
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
await Promise.all(
  Array.from({ length: Math.min(6, availableParallelism(), total) }, async () => {
    const page = await browser.newPage();
    page.on("pageerror", (error) => console.error(error));
    await page.goto(`${server.resolvedUrls.local[0]}review.html`);
    await page.waitForFunction(() => "review" in window);
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const [path, draw, values] = job;
      const dataUrl = await page.evaluate(([draw, values]) => window.review[draw](...values), [draw, values]);
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64"));
    }
  }),
);
await browser.close();
await server.close();

if (!fixture) writeFileSync(join(root, "review/SIGNOFF.md"), signOff());
console.log(total ? `${total} pictures drawn` : "No clip to draw: content/media.json names no clip file");

/** The list of every clip that needs its own sign-off. scripts/check-clips.mjs compares its hashes with the files. */
function signOff() {
  const lines = [
    "# Sign-off list",
    "",
    "`npm run review:render` writes this file. Every line needs its own yes or no from Claude, in the safety review that",
    "Noah asks for, with the checklist in section 6 of [content/poses.md](../content/poses.md). [README.md](README.md) says how to",
    "look at the clips, what to decide, and how to record an approval. The sheet shows every keyframe, and the way in and out, from",
    "the front, the side, and three-quarters, and a wrong form also from the back.",
    "The loop shows frames in the order they play: from the entrance into the hold, and two times over the seam of the hold.",
  ];
  let last;
  for (const { pose, body, record, name, text } of list) {
    if (pose !== last) lines.push("", `## ${pose.name}`, "", "| Clip | Body | Pictures | Status | File (SHA-256) |", "| --- | --- | --- | --- | --- |");
    last = pose;
    lines.push(`| ${text} | ${body} | [sheet](sheets/${name}.webp), [loop](sheets/${name}-loop.webp) | ${record.animationStatus} | \`${record.contentHash.slice(0, 12)}\` |`);
  }
  return `${lines.join("\n")}\n`;
}
