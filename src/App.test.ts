import { expect, it } from "vitest";
import posesMd from "../content/poses.md?raw";
import uxMd from "../docs/design/ux.md?raw";
import vercel from "../vercel.json";
import { DISCLAIMER } from "./disclaimer";
import talktofit from "./vendor/talktofit/LICENSE?raw";

it("shows Wanda's disclaimer word for word", () => {
  const section = posesMd.split("## 1. Safety disclaimer")[1]!.split("Show this disclaimer")[0]!;
  const paragraphs = section.split("\n").filter((line) => line.startsWith("> "));
  // When this fails, copy the new text into disclaimer.ts and add 1 to DISCLAIMER_VERSION.
  expect(DISCLAIMER).toEqual(paragraphs.map((line) => line.slice(2)));
});

it("shows the full TalktoFit notice from the design spec", () => {
  expect(talktofit).toContain("Copyright (c) 2026 Mustafa Cihat Aykaş");
  expect(uxMd).toContain(talktofit.trim());
});

it("makes Vercel serve the app for direct links, but not for missing assets", () => {
  const [rewrite] = vercel.rewrites;
  const source = new RegExp(`^${rewrite!.source}$`);
  expect(rewrite!.destination).toBe("/index.html");
  expect("/poses/tree-pose").toMatch(source);
  expect("/study").toMatch(source);
  expect("/assets/old.js").not.toMatch(source);
  expect("/data/clips/no-such-clip-male.bin").not.toMatch(source);
  expect("/content/flows.json").not.toMatch(source);
});
