/**
 * Writes the review hashes of the test clips and pictures into media.json, after build.mjs and the pictures:
 *   node fixtures/hashes.mjs
 * Only for this folder. In content/media.json, a hash changes when Wanda has reviewed the change.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createServer } from "vite";

const root = join(import.meta.dirname, "..");
const server = await createServer({ root, configFile: false, server: { middlewareMode: true }, appType: "custom" });
const { buildContent, reviewHashes } = await server.ssrLoadModule("/src/content/source.ts");
const { checkClips } = await server.ssrLoadModule("/src/content/clips.ts");
const { withFixtures } = await server.ssrLoadModule("/src/content/plugin.ts");

const json = (path) => JSON.parse(readFileSync(join(root, path), "utf8"));
const read = (url) => {
  const path = ["fixtures", "public"].map((folder) => join(root, folder, url)).find(existsSync);
  if (!path) return undefined;
  const bytes = readFileSync(path);
  return { bytes, hash: createHash("sha256").update(bytes).digest("hex") };
};

const fixtures = json("fixtures/media.json");
const media = withFixtures(json("content/media.json"), fixtures);
const { poses } = buildContent(readFileSync(join(root, "content/poses.md"), "utf8"), media);
const shared = checkClips(poses, read, { fixtures: true });
/** Every record in media.json with this value. */
const records = (from, key, value) =>
  from && typeof from === "object" ? [...(from[key] === value ? [from] : []), ...Object.values(from).flatMap((part) => records(part, key, value))] : [];
for (const pose of poses) {
  for (const { record, field, expected } of reviewHashes(pose, shared, read)) {
    const key = field === "reviewHash" ? "animationUrl" : "posterUrl";
    for (const source of records(fixtures, key, record[key])) source[field] = expected;
  }
}
writeFileSync(join(root, "fixtures/media.json"), `${JSON.stringify(fixtures, null, 2)}\n`);
await server.close();
