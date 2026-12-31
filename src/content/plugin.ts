import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { extname, join } from "node:path";
import type { Plugin } from "vite";
import type { Pose } from "./schema.ts";
import { buildContent, checkAssets, type MediaFile } from "./source.ts";

const TYPES: Record<string, string> = { ".webp": "image/webp", ".json": "application/json" };

/** The files of some folders, by public address. */
function listFiles(base: string, folders: string[]): Map<string, string> {
  const files = new Map<string, string>();
  for (const folder of folders) {
    if (!existsSync(join(base, folder))) continue;
    for (const entry of readdirSync(join(base, folder), { recursive: true, withFileTypes: true })) {
      const path = join(entry.parentPath, entry.name);
      if (entry.isFile()) files.set(path.slice(base.length).replaceAll("\\", "/"), path);
    }
  }
  return files;
}

/**
 * Builds /content/poses.json and /content/safety.json from content/. Invalid content fails the build.
 *
 * Only two modes know about clips that Wanda has not approved, and neither is the site that learners get:
 * - `review` also publishes drafts, whose files are in review/ instead of public/;
 * - `fixture`, for development, uses the test clips in fixtures/.
 */
export function contentPlugin(): Plugin {
  let root = "";
  let publicDir = "";
  let mode = "";
  /** The folder with files that must not ship. */
  const extra = () =>
    mode === "review" || mode === "fixture"
      ? listFiles(join(root, mode === "review" ? "review" : "fixtures"), ["data", "poses"])
      : new Map<string, string>();
  const build = async (): Promise<Record<string, string>> => {
    const read = (name: string) => readFileSync(join(root, name), "utf8");
    let media: MediaFile = JSON.parse(read("content/media.json"));
    if (mode === "fixture") media = withFixtures(media, JSON.parse(read("fixtures/media.json")));
    const { poses, safety } = buildContent(read("content/poses.md"), media, { review: mode === "review" });

    const files = new Map([...listFiles(publicDir, ["data", "poses"]), ...extra()]);
    // The files of a held-back test pose are not in use, and only that pose may miss from the preview.
    if (mode === "fixture") for (const url of files.keys()) if (isHeldBack(url, media, poses)) files.delete(url);
    const open = (url: string) => {
      const path = files.get(url);
      if (!path) return undefined;
      const bytes = readFileSync(path);
      return { bytes, hash: createHash("sha256").update(bytes).digest("hex") };
    };
    const reviewed = [...files.keys()].filter((url) => /^\/(poses|data\/clips)\//.test(url));
    await checkAssets(poses, reviewed, open, { fixtures: mode === "fixture", review: mode === "review" });
    return { "content/poses.json": JSON.stringify(poses), "content/safety.json": JSON.stringify(safety) };
  };
  return {
    name: "yoga-content",
    configResolved(config) {
      ({ root, publicDir, mode } = config);
      if (mode === "fixture" && config.command === "build") throw new Error("The test clips are never built");
    },
    async generateBundle() {
      for (const [fileName, source] of Object.entries(await build())) this.emitFile({ type: "asset", fileName, source });
      for (const [url, path] of extra()) {
        this.emitFile({ type: "asset", fileName: url.slice(1), source: readFileSync(path) });
      }
    },
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const path = request.url?.split("?")[0] ?? "";
        const file = extra().get(path);
        if (file) {
          response.setHeader("Content-Type", TYPES[extname(file)] ?? "application/octet-stream");
          response.end(readFileSync(file));
          return;
        }
        if (path !== "/content/poses.json" && path !== "/content/safety.json") return next();
        try {
          const json = (await build())[path.slice(1)];
          response.setHeader("Content-Type", "application/json");
          response.end(json);
        } catch (error) {
          next(error);
        }
      });
    },
  };
}

/** Whether a clip or picture belongs to a pose that has media but is not published. */
function isHeldBack(url: string, media: MediaFile, poses: Pose[]): boolean {
  const id = /^\/(?:poses\/([^/]+)\/|data\/clips\/(.+?)(?:__.+)?-(?:male|female)\.bin$)/.exec(url)?.slice(1).find(Boolean);
  return id !== undefined && id in media.poses && !poses.some((pose) => pose.id === id);
}

/** The content's media, with the clips of the test poses. */
export function withFixtures(media: MediaFile, fixtures: Pick<MediaFile, "poses"> & { mistakeVariants: object }): MediaFile {
  const mistakeVariants = { ...media.mistakeVariants };
  for (const [id, bodies] of Object.entries(fixtures.mistakeVariants)) {
    mistakeVariants[id] = { ...mistakeVariants[id]!, ...bodies };
  }
  return { mistakeVariants, poses: { ...media.poses, ...fixtures.poses } };
}
