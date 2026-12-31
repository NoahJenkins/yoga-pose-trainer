import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { finished } from "../../fixtures/finished";
import { contentPlugin } from "./plugin";

type Handler = (request: { url: string }, response: object, next: (error?: Error) => void) => Promise<void>;

let root = "";
afterEach(() => rmSync(root, { recursive: true, force: true }));

/** What the development server answers for the poses, in a copy of the project where some poses are held back. */
async function preview(mode: "fixture" | "review" | "development", heldBack: string[], change: () => void = () => {}) {
  root = mkdtempSync(join(tmpdir(), "yoga-content-"));
  for (const folder of ["content", "fixtures", "public", "review"]) cpSync(folder, join(root, folder), { recursive: true });
  const text = finished(readFileSync("content/poses.md", "utf8"));
  const lines = text.split("\n").flatMap((line) => (heldBack.some((id) => line === `- **id**: \`${id}\``) ? [line, "- **status**: draft"] : [line]));
  expect(lines.length - text.split("\n").length).toBe(heldBack.length);
  writeFileSync(join(root, "content/poses.md"), lines.join("\n"));
  change();
  const plugin = contentPlugin() as unknown as Record<"configResolved" | "configureServer", (value: object) => void>;
  let handler: Handler | undefined;
  plugin.configResolved({ root, publicDir: join(root, "public"), mode, command: "serve" });
  plugin.configureServer({ middlewares: { use: (use: Handler) => (handler = use) } });
  return new Promise<{ id: string; media: { animationUrl?: string } }[]>((resolve, reject) => {
    const response = { setHeader: () => {}, end: (body: string) => resolve(JSON.parse(body)) };
    void handler!({ url: "/content/poses.json" }, response, (error) => reject(error ?? new Error("not found")));
  });
}

describe("the previews", { timeout: 120_000 }, () => {
  it.each([[[]], [["savasana"]], [["bridge-pose"]], [["savasana", "bridge-pose"]], [["tree-pose"]]])(
    "of the test clips open while %j are held back",
    async (heldBack) => {
      const poses = await preview("fixture", heldBack);
      expect(poses).toHaveLength(36 - heldBack.length);
      const withClip = poses.filter(({ media }) => media.animationUrl).map(({ id }) => id);
      expect(withClip).toEqual(["bridge-pose", "savasana"].filter((id) => !heldBack.includes(id)));
    },
  );

  it.each(["review", "development"] as const)("of the site and of drafts open too, in the mode %s", async (mode) => {
    expect(await preview(mode, ["savasana", "bridge-pose"])).toHaveLength(34);
  });

  it("still refuse test files that no pose uses", async () => {
    const stray = (name: string) => () => cpSync("fixtures/data/clips/savasana-male.bin", join(root, "fixtures/data/clips", name));
    await expect(preview("fixture", ["savasana"], stray("tree-pose-male.bin"))).rejects.toThrow(/tree-pose-male.bin is not an approved/);
    await expect(preview("fixture", ["savasana"], stray("bridge-pose__other-male.bin"))).rejects.toThrow(/__other-male.bin is not an approved/);
  });

  it("never let the files of a held-back pose into the site", async () => {
    const add = () => cpSync("fixtures/poses/savasana", join(root, "public/poses/savasana"), { recursive: true });
    await expect(preview("development", ["savasana"], add)).rejects.toThrow(/poses\/savasana\/male\/poster.webp is not an approved/);
  });
});
