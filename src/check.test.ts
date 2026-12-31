import { spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";

// A copy without a package.json next to it reads its words, but runs no checks.
let folder: string;
beforeAll(() => {
  folder = mkdtempSync(join(tmpdir(), "check-"));
  copyFileSync("check", join(folder, "check"));
});
afterAll(() => rmSync(folder, { recursive: true }));
const check = (words: string[]) => spawnSync(join(folder, "check"), words, { encoding: "utf8" });

it.each([[[]], [["rest"]], [["clips"]], [["browser", "1/3"]]])("accepts %j", (words) => {
  const { status, stderr } = check(words);
  expect(stderr).toBe("");
  expect(status).toBe(0);
});

it.each([[["browser 1/3"]], [["browser"]], [["browser", "1/3", "rest"]], [["other"]]])("refuses %j", (words) => {
  const { status, stderr } = check(words);
  expect(stderr).toMatch(/^Usage: \.\/check /);
  expect(status).toBe(2);
});
