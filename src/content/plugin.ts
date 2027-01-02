import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import type { Plugin } from "vite";
import { noFindings } from "./clips.ts";
import type { Pose } from "./schema.ts";
import { buildContent, checkAssets, holdBackStills, type MediaFile } from "./source.ts";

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
 * Only two modes know about clips without an approval, and neither is the site that learners get:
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
  const texts = () => ["content/media.json", "content/poses.md", ...(mode === "fixture" ? ["fixtures/media.json"] : [])];
  const assets = () => new Map([...listFiles(publicDir, ["data", "poses"]), ...extra()]);
  const findings = noFindings();
  /** The changed pictures in public/ that the last build left out. */
  let heldBack: string[] = [];
  let outDir = "";
  const build = async (): Promise<Record<string, string>> => {
    const read = (name: string) => readFileSync(join(root, name), "utf8");
    let media: MediaFile = JSON.parse(read("content/media.json"));
    const fixtures: Parameters<typeof withFixtures>[1] | undefined = mode === "fixture" ? JSON.parse(read("fixtures/media.json")) : undefined;
    if (fixtures) media = withFixtures(media, fixtures);
    const { poses, safety } = buildContent(read("content/poses.md"), media, { review: mode === "review" });

    const files = assets();
    // The files of a held-back test pose are not in use, and only that pose may miss from the preview.
    if (mode === "fixture") for (const url of files.keys()) if (isHeldBack(url, media, poses)) files.delete(url);
    // The test clips replace every file of their pose, so its real files are not in use.
    if (fixtures) for (const [url, path] of files) if (path.startsWith(publicDir) && (poseOf(url) ?? "") in fixtures.poses) files.delete(url);
    const open = (url: string) => {
      const path = files.get(url);
      if (!path) return undefined;
      const bytes = readFileSync(path);
      return { bytes, hash: createHash("sha256").update(bytes).digest("hex") };
    };
    // The review needs to see a changed picture, and the pictures of the test clips must be the approved ones.
    const real = mode === "review" ? [] : poses.filter(({ id }) => !fixtures?.poses[id]);
    const held = holdBackStills(real, open);
    heldBack = held.heldBack;
    for (const url of heldBack) files.delete(url);
    for (const note of held.notes) console.warn(note);
    const reviewed = [...files.keys()].filter((url) => /^\/(poses|data\/clips)\//.test(url));
    await checkAssets(poses, reviewed, open, { fixtures: mode === "fixture", review: mode === "review", findings });
    return { "content/poses.json": JSON.stringify(poses), "content/safety.json": JSON.stringify(safety) };
  };
  /** Changes whenever a file that `build` reads is changed, added, or removed. */
  const version = () =>
    [...texts().map((name) => join(root, name)), ...assets().values()]
      .map((path) => {
        const { ino, size, mtimeNs, ctimeNs } = statSync(path, { bigint: true });
        return [path, ino, size, mtimeNs, ctimeNs].join(" ");
      })
      .join("\n");
  let latest: { version: string; content: ReturnType<typeof build> } | undefined;
  /** The checked content for the development server, which every page asks for twice: made again only after a change. */
  const current = () => {
    const now = version();
    if (latest?.version !== now) latest = { version: now, content: build() };
    return latest.content;
  };
  return {
    name: "yoga-content",
    configResolved(config) {
      ({ root, publicDir, mode } = config);
      outDir = resolve(root, config.build?.outDir ?? "dist");
      if (mode === "fixture" && config.command === "build") throw new Error("The test clips are never built");
    },
    async generateBundle() {
      for (const [fileName, source] of Object.entries(await build())) this.emitFile({ type: "asset", fileName, source });
      for (const [url, path] of extra()) {
        this.emitFile({ type: "asset", fileName: url.slice(1), source: readFileSync(path) });
      }
    },
    // Vite copies all of public/ into the build.
    writeBundle() {
      for (const url of heldBack) rmSync(join(outDir, url), { force: true });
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
          const json = (await current())[path.slice(1)];
          response.setHeader("Content-Type", "application/json");
          response.end(json);
        } catch (error) {
          next(error);
        }
      });
    },
  };
}

/** The pose that a picture or a clip belongs to. */
const poseOf = (url: string) => /^\/(?:poses\/([^/]+)\/|data\/clips\/(.+?)(?:__.+)?-(?:male|female)\.bin$)/.exec(url)?.slice(1).find(Boolean);

/** Whether a clip or picture belongs to a pose that has media but is not published. */
function isHeldBack(url: string, media: MediaFile, poses: Pose[]): boolean {
  const id = poseOf(url);
  return id !== undefined && id in media.poses && !poses.some((pose) => pose.id === id);
}

/** The content's media, with the clips of the test poses. */
export function withFixtures(media: MediaFile, fixtures: Pick<MediaFile, "poses"> & { mistakeVariants: object }): MediaFile {
  // Of a wrong form of a test pose only the marked part of the body stays, because its real clips are not in use.
  const mistakeVariants = Object.fromEntries(
    Object.entries(media.mistakeVariants).map(([id, variant]) => [id, id.split("__")[0]! in fixtures.poses ? { region: variant.region } : variant]),
  );
  for (const [id, bodies] of Object.entries(fixtures.mistakeVariants)) {
    mistakeVariants[id] = { ...mistakeVariants[id]!, ...bodies };
  }
  return { mistakeVariants, poses: { ...media.poses, ...fixtures.poses } };
}
