/**
 * Checks every clip that content/media.json names, drafts in review/ and approved clips in public/, on both bodies:
 *   npm run check:clips [-- <pose id> ...]
 * Movements that passed before with the same files are not measured again. `--fresh` measures all.
 * `--part=1/4` measures only the first of four parts of the clips, for jobs side by side. The files are checked in every part.
 * It checks the files (src/content/clips.ts), how they move (src/content/motion.ts), their hashes, and the size budgets.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { dirname, join } from "node:path";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { createServer } from "vite";
import { codeOf, reader, sha256 } from "./files.mjs";

const root = join(import.meta.dirname, "..");
/** The keys of the clips whose movement passed. A clip is measured again when any file that its check reads has changed. */
const CACHE = join(root, "node_modules/.cache/yoga-clips.json");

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
const source = readFileSync(join(root, "content/poses.md"), "utf8");
const { poses } = buildContent(finished(source), media, { review: true });
const onSite = new Set(buildContent(source, media, { review: true }).poses.map(({ id }) => id));
const read = reader(root);
const path = (url) => read(url)?.path;
const buffer = (url) => new Uint8Array(read(url).bytes).buffer;

if (isMainThread) await main();
else parentPort.on("message", (job) => parentPort.postMessage(move(job)));

/** What `checkMotion` gets for one clip, as addresses instead of files. */
function motionOf({ poseId, body, url }) {
  const pose = poses.find(({ id }) => id === poseId);
  const base = body === "male" ? pose.media : pose.media.female;
  const { record, path: at } = clipRecords(pose).find(({ record }) => record.animationUrl === url);
  const isWrong = !record.clips;
  return {
    poseId,
    clip: isWrong ? base.animationUrl : url,
    clips: isWrong ? base.clips : record.clips,
    wrong: isWrong ? url : undefined,
    wrongId: isWrong ? pose.mistakeVariants[at[1]].id : undefined,
    modified: base.modifications?.includes(record),
    mirrorOf: record === base.mirrored ? base.animationUrl : undefined,
  };
}

/** Changes with everything that the movement check of a clip depends on. */
function motionKey(job, code) {
  const input = motionOf(job);
  const { rig } = readClip(buffer(input.clip)).header;
  const files = [input.clip, input.wrong, input.mirrorOf, `/data/rigs/${rig}.json`, `/data/rigs/${rig}.bin`];
  return sha256(JSON.stringify([input, files.map((url) => url && read(url)?.hash), code]));
}

/** The movement of one clip. */
function move(job) {
  const input = motionOf(job);
  const clip = readClip(buffer(input.clip));
  const rigName = clip.header.rig;
  const rig = (move.rigs ??= {})[rigName] ??= new Asset(JSON.parse(readFileSync(path(`/data/rigs/${rigName}.json`), "utf8")), buffer(`/data/rigs/${rigName}.bin`));
  const open = (url) => url && readClip(buffer(url));
  return checkMotion({ ...input, clip, rig, wrong: open(input.wrong), mirrorOf: open(input.mirrorOf) }).map((problem) => `${job.url} ${problem}`);
}

async function main() {
  const only = process.argv.slice(2).filter((option) => !option.startsWith("--"));
  const fresh = process.argv.includes("--fresh");
  const [part, parts] = (process.argv.find((option) => option.startsWith("--part="))?.slice("--part=".length) ?? "1/1").split("/").map(Number);
  if (!(part >= 1 && part <= parts)) throw new Error("--part must be like 1/4");
  const problems = [];
  const jobs = [];
  const named = new Set();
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
        const variant = at[0] === "mistakeVariants" && pose.mistakeVariants[at[1]];
        if (variant && lacksMeasure(variant.id, variant.animation)) problems.push(`${url} moves by a number that nothing measures: add ${variant.id} to MOVES in src/content/motion.ts`);
        const folder = existsSync(join(root, "public", url)) ? "public" : "review";
        // Nothing of a held-back pose ships, so its approved clips wait in review/ too.
        if ((folder === "public") !== (status === "approved" && onSite.has(pose.id))) problems.push(`${url} is ${onSite.has(pose.id) ? status : "of a held-back pose"} but in ${folder}/`);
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

  const { checkReview, DRAWN_BY } = await load("/src/review/pictures.ts");
  const text = (file) => (existsSync(join(root, file)) ? readFileSync(join(root, file), "utf8") : undefined);
  if (problems.length === 0) {
    const stale = checkReview(
      poses, JSON.parse(text("review/pictures.json") ?? "{}"), text("review/SIGNOFF.md") ?? "", read,
      (key) => (key.startsWith("sheets/") ? existsSync(join(root, "review", key)) && readFileSync(join(root, "review", key)) : read(`/${key}`)?.bytes) || undefined,
      codeOf(root, DRAWN_BY),
    );
    problems.push(...stale);
  }

  // The largest first, so that no worker has a long one left at the end, and dealt out like cards, so that the parts take about as long.
  const all = jobs.length;
  const mine = jobs.toSorted((a, b) => b.size - a.size || (a.url < b.url ? -1 : 1)).filter((_, i) => i % parts === part - 1);
  let measured = 0;
  if (problems.every((problem) => problem.startsWith("review/"))) {
    const code = codeOf(root, ["src/content/motion.ts", "node_modules/three/package.json"]);
    for (const job of mine) job.key = motionKey(job, code);
    const known = new Set(!fresh && existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, "utf8")) : []);
    const open = mine.filter(({ key }) => !known.has(key));
    measured = open.length;
    const found = await inWorkers([...open]);
    problems.push(...found);
    if (found.length === 0) {
      mkdirSync(dirname(CACHE), { recursive: true });
      writeFileSync(CACHE, JSON.stringify([...new Set([...mine.map(({ key }) => key), ...known])].slice(0, 500)));
    }
  }
  await server.close();
  if (problems.length) {
    console.error(`\n${problems.join("\n")}`);
    // Not process.exit(), which cuts off a long list that goes through a pipe.
    process.exitCode = 1;
    return;
  }
  console.log(`${mine.length}${parts > 1 ? ` of ${all}` : ""} clips passed: ${measured} measured now, ${mine.length - measured} with the same files as in an earlier check`);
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
