/**
 * Checks every clip that content/media.json names, drafts in review/ and approved clips in public/, on both bodies:
 *   npm run check:clips [-- <pose id> ...]
 * It checks the files (src/content/clips.ts), how they move (src/content/motion.ts), their hashes, and the size budgets.
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { availableParallelism } from "node:os";
import { join } from "node:path";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { createServer } from "vite";

const root = join(import.meta.dirname, "..");

const server = await createServer({ root, configFile: false, server: { middlewareMode: true, ws: false, watch: null }, appType: "custom", logLevel: "error", optimizeDeps: { noDiscovery: true } });
const load = (path) => server.ssrLoadModule(path);
const { buildContent } = await load("/src/content/source.ts");
const { clipRecords } = await load("/src/content/schema.ts");
const { checkClips } = await load("/src/content/clips.ts");
const { BUDGET, gzipped, kb } = await load("/src/content/budgets.ts");
const { checkMotion, lacksMeasure } = await load("/src/content/motion.ts");
const { Asset, readClip } = await load("/src/vendor/talktofit/player/asset.ts");

const media = JSON.parse(readFileSync(join(root, "content/media.json"), "utf8"));
// Also the drafts of a pose that content/poses.md holds back from the site.
const { finished } = await load("/fixtures/finished.ts");
const { poses } = buildContent(finished(readFileSync(join(root, "content/poses.md"), "utf8")), media, { review: true });
const path = (url) => ["public", "review"].map((folder) => join(root, folder, url)).find(existsSync);
const read = (url) => {
  const file = path(url);
  if (!file) return undefined;
  const bytes = readFileSync(file);
  return { bytes, hash: createHash("sha256").update(bytes).digest("hex") };
};
const buffer = (url) => new Uint8Array(readFileSync(path(url))).buffer;

if (isMainThread) await main();
else parentPort.on("message", (job) => parentPort.postMessage(move(job)));

/** The movement of one clip. */
function move({ poseId, body, url }) {
  const pose = poses.find(({ id }) => id === poseId);
  const base = body === "male" ? pose.media : pose.media.female;
  const { record, path: at } = clipRecords(pose).find(({ record }) => record.animationUrl === url);
  const isWrong = !record.clips;
  const clip = readClip(buffer(isWrong ? base.animationUrl : url));
  const rigName = clip.header.rig;
  const rig = (move.rigs ??= {})[rigName] ??= new Asset(JSON.parse(readFileSync(path(`/data/rigs/${rigName}.json`), "utf8")), buffer(`/data/rigs/${rigName}.bin`));
  const problems = checkMotion({
    poseId, clip, rig,
    clips: isWrong ? base.clips : record.clips,
    wrong: isWrong ? readClip(buffer(url)) : undefined,
    wrongId: isWrong ? pose.mistakeVariants[at[1]].id : undefined,
    mirrorOf: record === base.mirrored ? readClip(buffer(base.animationUrl)) : undefined,
  });
  return problems.map((problem) => `${url} ${problem}`);
}

async function main() {
  const only = process.argv.slice(2);
  const problems = [];
  const jobs = [];
  const named = new Set();
  const signOff = readFileSync(join(root, "review/SIGNOFF.md"), "utf8");
  try {
    checkClips(poses, read);
  } catch (error) {
    problems.push(error.message);
  }
  for (const pose of poses) {
    for (const body of ["male", "female"]) {
      const records = clipRecords(pose).filter((entry) => entry.body === body && entry.record.animationUrl);
      let size = 0;
      for (const { path: at, record } of records) {
        const { animationUrl: url, animationStatus: status } = record;
        named.add(url);
        const file = read(url);
        if (!file) {
          problems.push(`${url} is missing`);
          continue;
        }
        if (file.hash !== record.contentHash) problems.push(`${url} is not the file of its record: build it again, or review it again`);
        const sheet = `review/sheets/${url.slice("/data/clips/".length, -".bin".length)}.webp`;
        if (!signOff.includes(file.hash.slice(0, 12)) || !existsSync(join(root, sheet))) {
          problems.push(`/poses/${pose.id}: the review has no picture of ${url} as it is now: npm run review:render -- ${pose.id}`);
        }
        const variant = at[0] === "mistakeVariants" && pose.mistakeVariants[at[1]];
        if (variant && lacksMeasure(variant.id, variant.animation)) problems.push(`${url} moves by a number that nothing measures: add ${variant.id} to MOVES in src/content/motion.ts`);
        const folder = existsSync(join(root, "public", url)) ? "public" : "review";
        if ((folder === "public") !== (status === "approved")) problems.push(`${url} is ${status} but in ${folder}/`);
        if (at.length === (body === "male" ? 1 : 2) || at[0] === "mistakeVariants") size += gzipped(path(url));
        if (only.length === 0 || only.includes(pose.id)) jobs.push({ poseId: pose.id, body, url, size: file.bytes.length });
      }
      if (size > BUDGET.clips) problems.push(`${pose.id}, ${body}: ${kb(size)} is over the limit of ${kb(BUDGET.clips)}`);
      if (size) console.log(`${pose.id}, ${body}: ${records.length} clips; correct form and mistakes ${kb(size)} gzip${size > BUDGET.clipsTarget ? `, over the target of ${kb(BUDGET.clipsTarget)}` : ""}`);

      const record = body === "male" ? pose.media : pose.media.female;
      const stills = [record.posterUrl, record.thumbnailUrl, ...(record.keyframeStillUrls ?? []),
        ...(record.modifications ?? []).map(({ stillUrl }) => stillUrl), ...pose.mistakeVariants.map((variant) => variant[body].stillUrl)];
      for (const url of stills.filter(Boolean)) {
        const file = path(url);
        if (!file) problems.push(`${url} is missing: npm run review:render -- --stills`);
        else if (statSync(file).size > BUDGET.still) problems.push(`${url} is ${kb(statSync(file).size)}, over ${kb(BUDGET.still)}`);
      }
    }
  }
  const drafts = join(root, "review/data/clips");
  for (const name of existsSync(drafts) ? readdirSync(drafts) : []) {
    if (!named.has(`/data/clips/${name}`)) problems.push(`review/data/clips/${name} has no record in content/media.json`);
  }

  // The largest first, so that no worker has a long one left at the end.
  if (problems.every((problem) => problem.startsWith("/poses/"))) problems.push(...(await inWorkers(jobs.toSorted((a, b) => b.size - a.size))));
  await server.close();
  if (problems.length) {
    console.error(`\n${problems.join("\n")}`);
    process.exit(1);
  }
  console.log(`${jobs.length} clips passed`);
}

function inWorkers(jobs) {
  const found = [];
  const count = Math.min(8, availableParallelism(), jobs.length);
  return Promise.all(
    Array.from({ length: count }, () =>
      new Promise((resolve, reject) => {
        const worker = new Worker(new URL(import.meta.url), { workerData });
        const next = () => {
          const job = jobs.shift();
          if (job) worker.postMessage(job);
          else worker.terminate().then(resolve);
        };
        worker.on("message", (problems) => {
          found.push(...problems);
          next();
        });
        worker.on("error", reject);
        next();
      }),
    ),
  ).then(() => found.sort());
}
