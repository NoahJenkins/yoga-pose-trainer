import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { build } from "vite";
import mediaJson from "../../content/media.json";
import { finished } from "../../fixtures/finished";
import { contentPlugin } from "./plugin";
import * as source from "./source";

type Handler = (request: { url: string }, response: object, next: (error?: Error) => void) => Promise<void>;

let root = "";
afterEach(() => rmSync(root, { recursive: true, force: true }));

/** The clips and stills that wait for their approval, anywhere in content/media.json. A pose can have some of them next to approved ones. */
const waiting = new Set<unknown>();
JSON.stringify(mediaJson, (_, value) => {
  if (value?.animationStatus === "pending-review") for (const url of [value.animationUrl, value.stillUrl]) waiting.add(url);
  return value;
});

/** The development server for a copy of the project where some poses are held back. It answers with the JSON of a file. */
function serve(mode: "fixture" | "review" | "development", heldBack: string[], change: () => void = () => {}) {
  root = mkdtempSync(join(tmpdir(), "yoga-content-"));
  for (const folder of ["content", "fixtures", "public", "review"]) cpSync(folder, join(root, folder), { recursive: true });
  const text = finished(readFileSync("content/poses.md", "utf8"));
  // `finished` publishes every pose, so the approved files of a pose that content/poses.md holds back go from review/ to public/.
  for (const id of Object.keys(mediaJson.poses)) {
    const [from, to] = [join(root, "review"), join(root, "public")];
    if (heldBack.includes(id) || existsSync(join(to, "poses", id)) || !existsSync(join(from, "poses", id))) continue;
    if (!JSON.stringify(mediaJson.poses[id as keyof typeof mediaJson.poses]).includes('"animationStatus":"approved"')) continue;
    cpSync(join(from, "poses", id), join(to, "poses", id), { recursive: true, filter: (file) => !waiting.has(file.slice(from.length)) });
    for (const name of readdirSync(join(from, "data/clips")).filter((name) => (name.startsWith(`${id}-`) || name.startsWith(`${id}__`)) && !waiting.has(`/data/clips/${name}`)))
      cpSync(join(from, "data/clips", name), join(to, "data/clips", name));
  }
  // Nothing of a held-back pose may ship, so its approved files are not in public/, as in scripts/check-draft.sh.
  for (const id of heldBack) {
    rmSync(join(root, "public/poses", id), { recursive: true, force: true });
    const clips = readdirSync(join(root, "public/data/clips")).filter((name) => name.startsWith(`${id}-`) || name.startsWith(`${id}__`));
    for (const name of clips) rmSync(join(root, "public/data/clips", name));
  }
  const lines = text.split("\n").flatMap((line) => (heldBack.some((id) => line === `- **id**: \`${id}\``) ? [line, "- **status**: draft"] : [line]));
  expect(lines.length - text.split("\n").length).toBe(heldBack.length);
  writeFileSync(join(root, "content/poses.md"), lines.join("\n"));
  change();
  const plugin = contentPlugin() as unknown as Record<"configResolved" | "configureServer", (value: object) => void>;
  let handler: Handler | undefined;
  plugin.configResolved({ root, publicDir: join(root, "public"), mode, command: "serve" });
  plugin.configureServer({ middlewares: { use: (use: Handler) => (handler = use) } });
  return <T>(url: string) =>
    new Promise<T>((resolve, reject) => {
      const response = { setHeader: () => {}, end: (body: string) => resolve(JSON.parse(body)) };
      void handler!({ url }, response, (error) => reject(error ?? new Error("not found")));
    });
}
type Poses = { id: string; name: string; media: { animationUrl?: string } }[];
const preview = async (...args: Parameters<typeof serve>) => serve(...args)<Poses>("/content/poses.json");
/** The female poster of a pose as the project is now: the placeholder while a new picture waits for its approval. */
const femalePoster = async (mode: "fixture" | "development", pose: string) => {
  const { media } = (await preview(mode, [])).find(({ id }) => id === pose)! as unknown as { media: { female: { posterUrl: string } } };
  rmSync(root, { recursive: true, force: true });
  return media.female.posterUrl;
};

describe("the previews", { timeout: 120_000 }, () => {
  it.each([[[]], [["savasana"]], [["bridge-pose"]], [["savasana", "bridge-pose"]], [["tree-pose"]]])(
    "of the test clips open while %j are held back",
    async (heldBack) => {
      const poses = await preview("fixture", heldBack);
      expect(poses).toHaveLength(36 - heldBack.length);
      const withClip = poses.filter(({ media }) => media.animationUrl).map(({ id }) => id);
      const test = ["bridge-pose", "savasana"];
      expect(withClip.filter((id) => test.includes(id) || !(id in mediaJson.poses))).toEqual(test.filter((id) => !heldBack.includes(id)));
    },
  );

  it.each(["review", "development"] as const)("of the site and of drafts open too, in the mode %s", async (mode) => {
    expect(await preview(mode, ["savasana", "bridge-pose"])).toHaveLength(34);
  });

  it("still refuse test files that no pose uses", async () => {
    const stray = (name: string) => () => cpSync("fixtures/data/clips/savasana-male.bin", join(root, "fixtures/data/clips", name));
    await expect(preview("fixture", ["savasana"], stray("pose-without-clip-male.bin"))).rejects.toThrow(/pose-without-clip-male.bin is not an approved/);
    await expect(preview("fixture", ["savasana"], stray("bridge-pose__other-male.bin"))).rejects.toThrow(/__other-male.bin is not an approved/);
  });

  it("never let the files of a held-back pose into the site", async () => {
    const add = () => cpSync("fixtures/poses/savasana", join(root, "public/poses/savasana"), { recursive: true });
    await expect(preview("development", ["savasana"], add)).rejects.toThrow(/poses\/savasana\/male\/poster.webp is not an approved/);
  });

  it("show the placeholder for a picture that changed after its approval, and the build leaves its file out", async () => {
    type Body = { posterUrl: string; keyframeStillUrls?: string[]; animationUrl?: string };
    const poster = "/poses/mountain-pose/male/poster.webp";
    const change = () => cpSync(join(root, "public/poses/mountain-pose/male/keyframe-1.webp"), join(root, `public${poster}`));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const female = await femalePoster("development", "mountain-pose");
    const mountain = (poses: Poses) => poses.find(({ id }) => id === "mountain-pose")!.media as unknown as Body & { female: Body };
    const check = (media: ReturnType<typeof mountain>) => {
      expect(media).toMatchObject({ posterUrl: "/poses/placeholder.svg", animationUrl: "/data/clips/mountain-pose-male.bin" });
      expect(media.keyframeStillUrls).toBeUndefined();
      expect(media.female.posterUrl).toBe(female);
    };
    check(mountain(await preview("development", [], change)));
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/mountain-pose: the male pictures show the placeholder/));

    // The same project, built: with a script in place of the app, because only the content matters here.
    writeFileSync(join(root, "index.html"), "<p>Test</p>");
    await build({ root, configFile: false, logLevel: "silent", plugins: [contentPlugin()] });
    const dist = (path: string) => join(root, "dist", path);
    check(mountain(JSON.parse(readFileSync(dist("content/poses.json"), "utf8")) as Poses));
    expect(existsSync(dist(poster))).toBe(false);
    expect(existsSync(dist("poses/mountain-pose/male/keyframe-1.webp"))).toBe(false);
    expect(existsSync(dist("poses/mountain-pose/male/modification-1.webp"))).toBe(true);
    expect(existsSync(dist("poses/mountain-pose/female/poster.webp"))).toBe(female !== "/poses/placeholder.svg");
    warn.mockRestore();
  });

  it("show the placeholder for a real picture without an approval of its current files, next to the test clips", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const forget = (file: string, id: string) => () => {
      const path = join(root, file);
      const media = JSON.parse(readFileSync(path, "utf8")) as { poses: Record<string, { male: { stillsReviewHash?: string } }> };
      delete media.poses[id]!.male.stillsReviewHash;
      writeFileSync(path, JSON.stringify(media));
    };
    const female = await femalePoster("fixture", "mountain-pose");
    const poses = await preview("fixture", [], forget("content/media.json", "mountain-pose"));
    const urls = (id: string) => poses.find((pose) => pose.id === id)!.media as unknown as { posterUrl: string; female: { posterUrl: string } };
    expect(urls("mountain-pose").posterUrl).toBe("/poses/placeholder.svg");
    expect(urls("mountain-pose").female.posterUrl).toBe(female);
    expect(urls("savasana").posterUrl).toBe("/poses/savasana/male/poster.webp");
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/mountain-pose: the male pictures show the placeholder/));
    warn.mockRestore();
    rmSync(root, { recursive: true, force: true });
    await expect(preview("fixture", [], forget("fixtures/media.json", "savasana"))).rejects.toThrow(/savasana.*stillsReviewHash/s);
  });

  it("check the content once for both files, and again after every change of a text or an asset", async () => {
    const ask = serve("fixture", []);
    const check = vi.spyOn(source, "checkAssets");
    const both = () => Promise.all([ask<Poses>("/content/poses.json"), ask<{ disclaimer: string[] }>("/content/safety.json")]);
    const [poses, safety] = await both();
    expect([poses.length, safety.disclaimer.length > 0]).toEqual([36, true]);
    await both();
    expect(check).toHaveBeenCalledTimes(1);

    /** What both files answer after a change, which needs exactly one new check. */
    const after = async (change: () => void) => {
      check.mockClear();
      change();
      const answers = await Promise.allSettled([ask<Poses>("/content/poses.json"), ask("/content/safety.json")]);
      expect(check).toHaveBeenCalledTimes(1);
      return answers.map((answer) => (answer.status === "fulfilled" ? "" : (answer.reason as Error).message));
    };
    const at = (path: string) => join(root, path);
    /** Damages a file without changing its size, sees that both answers fail, and puts it back. */
    const damaged = async (path: string, message: RegExp) => {
      const bytes = readFileSync(at(path));
      for (const error of await after(() => writeFileSync(at(path), Buffer.alloc(bytes.length)))) expect(error).toMatch(message);
      expect(await after(() => writeFileSync(at(path), bytes))).toEqual(["", ""]);
    };
    await damaged("fixtures/poses/bridge-pose/male/poster.webp", /poster.webp cannot be decoded/);
    await damaged("fixtures/data/clips/bridge-pose-male.bin", /bridge-pose-male.bin Not a TTF1 clip/);
    await damaged("public/data/rigs/body-palm-male.bin", /rig/);
    await damaged("public/data/skins/male.jpg", /male.jpg cannot be decoded/);
    await damaged("public/poses/placeholder.svg", /placeholder.svg cannot be decoded/);

    const stray = "public/poses/stray.webp";
    for (const error of await after(() => cpSync(at("fixtures/poses/bridge-pose/male/poster.webp"), at(stray)))) expect(error).toMatch(/stray.webp is not/);
    expect(await after(() => rmSync(at(stray)))).toEqual(["", ""]);
    const spaced = (text: string) => text.replaceAll("{", "{ ");
    for (const [path, edit] of [
      // Only in its own section: other poses mention it in text that their approvals cover.
      ["content/poses.md", (text: string) => text.replace(/^### Mountain Pose$.*?(?=^### )/ms, (section) => section.replaceAll("Mountain Pose", "Hill Pose"))],
      ["content/media.json", spaced],
      ["fixtures/media.json", spaced],
    ] as const) {
      expect(await after(() => writeFileSync(at(path), edit(readFileSync(at(path), "utf8"))))).toEqual(["", ""]);
    }
    expect((await ask<Poses>("/content/poses.json"))[0]!.name).toBe("Hill Pose");
    check.mockRestore();
  });
});
