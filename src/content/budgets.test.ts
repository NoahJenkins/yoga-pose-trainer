import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { randomBytes } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { BUDGET, checkBuild } from "./budgets";

/** `npm run check:budgets` measures the real build. These builds are made up, with bytes that do not compress. */
describe("the size budgets of a build", () => {
  let dist: string;
  const put = (path: string, content: string | Buffer) => {
    mkdirSync(dirname(join(dist, path)), { recursive: true });
    writeFileSync(join(dist, path), content);
  };
  const noise = (bytes: number) => `//${randomBytes(bytes).toString("base64")}`;
  const rig = (triangles: number) => JSON.stringify({ layout: { indices: [0, 6 * triangles] } });
  beforeEach(() => {
    dist = mkdtempSync(join(tmpdir(), "budgets-"));
    put("index.html", '<script type="module" src="/assets/index.js"></script>');
    put("assets/index.js", 'import{a}from"./shared.js";import("./stage.js")');
    put("assets/shared.js", "export const a=1");
    put("assets/stage.js", "class WebGLRenderer{}");
    put("data/skins/male.jpg", "skin");
    put("data/rigs/body-palm-male.bin", "body");
    put("data/rigs/body-palm-male.json", rig(43_000));
  });
  afterEach(() => rmSync(dist, { recursive: true }));

  it("accepts a small build", () => expect(checkBuild(dist).problems).toEqual([]));

  it.each<[string, () => void, RegExp]>([
    ["scripts of the first load", () => put("assets/index.js", noise(BUDGET.initial) + '\nimport("./stage.js")'), /^Initial JavaScript/],
    ["a script that the first one imports", () => put("assets/shared.js", noise(BUDGET.initial)), /^Initial JavaScript/],
    ["a 3D chunk", () => put("assets/stage.js", `class WebGLRenderer{}${noise(BUDGET.lazy)}`), /^3D chunk/],
    ["3D code in the first load", () => put("assets/index.js", 'import"./stage.js"'), /must load later/],
    ["a skin", () => put("data/skins/male.jpg", Buffer.alloc(BUDGET.skins.male! + 1)), /^Skin male/],
    ["a body with its skin", () => put("data/rigs/body-palm-male.bin", Buffer.alloc(BUDGET.body)), /with its skin/],
    ["triangles", () => put("data/rigs/body-palm-male.json", rig(46_000)), /triangles/],
    ["a picture", () => put("poses/tree-pose/male/poster.webp", Buffer.alloc(BUDGET.still + 1)), /poster\.webp/],
    [
      "clips together",
      () => ["", "__wrong__a", "__wrong__b"].forEach((form) => put(`data/clips/tree-pose${form}-male.bin`, randomBytes(BUDGET.clips / 2.5))),
      /^Clips of tree-pose, male/,
    ],
  ])("refuses too much of %s", (_, change, message) => {
    change();
    expect(checkBuild(dist).problems.join("\n")).toMatch(message);
  });
});
