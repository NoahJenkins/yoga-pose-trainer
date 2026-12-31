/**
 * Draws every clip for the safety review:
 *   npm run review:render                 the drafts in review/: sheets in review/sheets/, the pictures that the records
 *                                         name in review/poses/, the list in review/SIGNOFF.md,
 *                                         and in review/pictures.json from what each picture was drawn
 *   npm run review:render -- <pose id>    only this pose
 *   npm run review:render -- --fixture    the test clips in fixtures/, with their sheets in review/renders/
 * Add --stills or --sheets to draw only the pictures or only the sheets.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { dirname, join } from "node:path";
import { chromium } from "@playwright/test";
import { createServer } from "vite";
import { codeOf, reader, sha256 } from "./files.mjs";

const root = join(import.meta.dirname, "..");
const options = process.argv.slice(2);
const only = options.filter((option) => !option.startsWith("--"));
const fixture = options.includes("--fixture");
const [stills, sheets] = [!options.includes("--sheets"), !options.includes("--stills")];

const server = await createServer({
  root,
  mode: fixture ? "fixture" : "review",
  server: { host: "127.0.0.1", port: 20000 + Math.floor(Math.random() * 20000), hmr: false },
});
await server.listen();
const { buildContent } = await server.ssrLoadModule("/src/content/source.ts");
const { withFixtures } = await server.ssrLoadModule("/src/content/plugin.ts");
const { drawnFrom, redrawn, reviewPictures, signOffList } = await server.ssrLoadModule("/src/review/pictures.ts");

const json = (path) => JSON.parse(readFileSync(join(root, path), "utf8"));
let media = json("content/media.json");
if (fixture) media = withFixtures(media, json("fixtures/media.json"));
// Also the drafts of a pose that content/poses.md holds back from the site.
const { finished } = await server.ssrLoadModule("/fixtures/finished.ts");
const read = reader(root);
const code = codeOf(root, (await server.ssrLoadModule("/src/review/pictures.ts")).DRAWN_BY);
const { poses } = buildContent(finished(readFileSync(join(root, "content/poses.md"), "utf8")), media, { review: true });

const { forms, pictures } = reviewPictures(poses);
const isSheet = ({ key }) => key.startsWith("sheets/");
const jobs = pictures.filter((picture) => (isSheet(picture) ? sheets : stills) && (only.length === 0 || only.includes(picture.poseId)));
/** An approved picture is in public/. When it changes there, the site shows the placeholder until the next review. */
const folder = (key) => (existsSync(join(root, "public", key)) ? "public" : "review");
const place = (key) => join(root, fixture ? key.replace(/^sheets/, "review/renders").replace(/^poses/, "fixtures/poses") : `${folder(key)}/${key}`);
const drawn = {};

const total = jobs.length;
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
await Promise.all(
  Array.from({ length: Math.min(6, availableParallelism(), total) }, async () => {
    const page = await browser.newPage();
    page.on("pageerror", (error) => console.error(error));
    await page.goto(`${server.resolvedUrls.local[0]}review.html`);
    await page.waitForFunction(() => "review" in window);
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const { key, draw, values } = job;
      const dataUrl = await page.evaluate(([draw, values]) => window.review[draw](...values), [draw, values]);
      const file = Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64");
      mkdirSync(dirname(place(key)), { recursive: true });
      writeFileSync(place(key), file);
      if (!fixture) drawn[key] = { ...drawnFrom(job, read, code), file: sha256(file) };
    }
  }),
);
await browser.close();
await server.close();

if (!fixture) {
  // Only what was drawn now gets a new entry, so the list never shows a new clip beside an old picture.
  const path = join(root, "review/pictures.json");
  const entries = redrawn(pictures, existsSync(path) ? json("review/pictures.json") : {}, drawn);
  writeFileSync(path, `${JSON.stringify(entries, null, 2)}\n`);
  writeFileSync(join(root, "review/SIGNOFF.md"), signOffList(forms, entries));
}
console.log(total ? `${total} pictures drawn` : "No clip to draw: content/media.json names no clip file");
