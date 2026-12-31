import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { expect, describe, it } from "vitest";
import mediaJson from "../../content/media.json";
import posesFile from "../../content/poses.md?raw";
import fixtureJson from "../../fixtures/media.json";
import { finished } from "../../fixtures/finished";
import { checkClips, type Findings } from "../content/clips";
import { withFixtures } from "../content/plugin";
import type { Pose } from "../content/schema";
import { buildContent, type MediaFile } from "../content/source";
import { Asset, readClip, type RigHeader } from "../vendor/talktofit/player/asset";
import { paintMuscles, paintSpot } from "../vendor/talktofit/player/paint";
import { Skin } from "../vendor/talktofit/player/skin";
import { availableClips, clipRecord, keyframeFrame, playable } from "./clips";

/** With every pose finished, so that a draft does not fail these tests. */
const markdown = finished(posesFile);
const media = withFixtures(mediaJson as MediaFile, fixtureJson as unknown as MediaFile);
type Files = Record<string, Uint8Array>;

const file = (bytes: Uint8Array) => ({ bytes, hash: createHash("sha256").update(bytes).digest("hex") });
/** Files that stay the same for all tests. */
const cache = new Map<string, ReturnType<typeof file> | undefined>();
function fileOnDisk(url: string) {
  const path = [`fixtures${url}`, `public${url}`].find(existsSync);
  if (!cache.has(url)) cache.set(url, path === undefined ? undefined : file(new Uint8Array(readFileSync(path))));
  return cache.get(url);
}
const read = (url: string) => fileOnDisk(url)?.bytes.slice();
/** Reads fixtures/ and public/, with some files changed. */
const files = (changed: Files = {}) => (url: string) => (changed[url] ? file(changed[url]) : fileOnDisk(url));
const bridge = (change: (media: MediaFile) => void = () => {}, options = {}) => {
  const changed = structuredClone(media);
  change(changed);
  return buildContent(markdown, changed, options).poses.find(({ id }) => id === "bridge-pose")!;
};

/** The same TTF1 file with another header, and more bytes at its end. */
function edit(url: string, change: (header: Record<string, unknown>) => void, extra = 0): Files {
  const bytes = read(url)!;
  const start = new DataView(bytes.buffer).getUint32(4, true);
  const header = JSON.parse(new TextDecoder().decode(bytes.subarray(8, start)));
  change(header);
  const text = new TextEncoder().encode(JSON.stringify(header));
  const next = Math.ceil((8 + text.length) / 16) * 16;
  const result = new Uint8Array(next + bytes.length - start + extra).fill(32, 0, next);
  result.set(bytes.subarray(0, 4));
  new DataView(result.buffer).setUint32(4, next, true);
  result.set(text, 8);
  result.set(bytes.subarray(start), next);
  return { [url]: result };
}

describe("what may play", () => {
  it("needs Wanda's approval, a file, and frames, for each body", () => {
    const { media } = bridge();
    expect(playable(media)).toBe(true);
    for (const animationStatus of ["none", "draft", "pending-review"] as const) {
      expect(playable({ ...media, animationStatus })).toBe(false);
    }
    expect(playable({ ...media, clips: undefined })).toBe(false);
    expect(playable({ ...media, animationUrl: undefined })).toBe(false);
    expect(playable(undefined)).toBe(false);
    // Only a review preview shows drafts.
    expect(playable({ ...media, animationStatus: "draft" }, true)).toBe(true);
  });

  it("approves every mistake, side, and modification on its own", () => {
    const pose = bridge(({ poses, mistakeVariants }) => {
      mistakeVariants["bridge-pose__head-turned-slightly"]!.female!.animationStatus = "pending-review";
      poses["bridge-pose"]!.female!.mirrored!.animationStatus = "draft";
      poses["bridge-pose"]!.female!.modifications![0]!.animationStatus = "draft";
    });
    const names = (body: "male" | "female") => {
      const { mirrored, modifications, mistakes } = availableClips(pose, body);
      return [mirrored, modifications.length, mistakes.map(({ label }) => label)];
    };
    expect(names("male")).toEqual([true, 1, ["Head turned slightly", "Knees slightly apart"]]);
    expect(names("female")).toEqual([false, 0, ["Knees slightly apart"]]);
    // The published content does not even name the files.
    const text = JSON.stringify([pose.media.female, pose.mistakeVariants[0]!.female]);
    for (const name of ["__left", "__modified", "__wrong__head"]) expect(text).not.toContain(name);
  });

  it("offers nothing without an approved default clip", () => {
    const pose = bridge(({ poses }) => (poses["bridge-pose"]!.female!.animationStatus = "pending-review"));
    expect(availableClips(pose, "female")).toEqual({ mirrored: false, modifications: [], mistakes: [] });
    expect(availableClips(pose, "male").mistakes).toHaveLength(2);
  });

  it("has no wrong form for Child's Pose, nor for a pose without an approved clip", () => {
    const { poses } = buildContent(markdown, mediaJson);
    expect(poses.find(({ id }) => id === "childs-pose")!.mistakeVariants).toEqual([]);
    for (const pose of poses) {
      const approved = Boolean(pose.media.animationUrl);
      expect(availableClips(pose, "male").mistakes.length > 0 && !approved, pose.id).toBe(false);
    }
  });

  it("finds the frame of every keyframe", () => {
    const pose = bridge();
    expect(pose.steps.map((_, i) => keyframeFrame(pose, clipRecord(pose, "male", "default")!, i))).toEqual([30, 89, 90, 330]);
  });
});

describe("what may be published", () => {
  const url = "/data/clips/bridge-pose-male.bin";
  const wrong = "/data/clips/bridge-pose__wrong__knees-slightly-apart-male.bin";
  const findings: Findings = new Map();
  const check = (changed: Files = {}, pose: Pose = bridge()) => () => checkClips([pose], files(changed), { fixtures: true, findings });

  it("accepts the test clips in development, and never in the site", () => {
    expect(check()).not.toThrow();
    expect(() => checkClips([bridge()], files())).toThrow(/is a test clip/);
  });

  it("rejects a file with a second form, or anything hidden in it", () => {
    expect(check(edit(url, (h) => (h.paths = { good: "good", knees: "good" })))).toThrow(/good as its only form/);
    expect(check(edit(url, (h) => (h.offsets = ["knees"])))).toThrow(/good as its only form/);
    expect(check(edit(wrong, (h) => (h.paths = { wrong: "wrong", other: "wrong" })))).toThrow(/wrong as its only form/);
    expect(check(edit(url, (h) => Object.assign(h.layout as object, { knees: [0, 4] })))).toThrow(/unexpected section knees/);
    expect(check(edit(url, () => {}, 16))).toThrow(/data that no section names/);
  });

  it.each<[string, (header: Record<string, unknown>) => void, RegExp]>([
    ["other segments", (h) => (h.segments = { enter: [0, 80], hold: [81, 210] }), /other segments/],
    ["a breath that stops", (h) => (h.breath = [[0, "exhale"]]), /continuous breathing/],
    ["other muscles", (h) => ((h.muscles as { name: string }[])[0]!.name = "Quads"), /other working muscles/],
    ["other props", (h) => (h.props = ["block"]), /other props/],
    ["another rig", (h) => (h.rigHash = "0"), /another rig/],
  ])("rejects a clip with %s", (_, change, message) => {
    expect(check(edit(url, change))).toThrow(message);
  });

  it("rejects a wrong form without its region", () => {
    const pose = bridge(({ mistakeVariants }) => (mistakeVariants["bridge-pose__knees-slightly-apart"]!.region = "hips"));
    expect(check({}, pose)).toThrow(/does not mark the hips/);
  });
});

describe.each(["male", "female"] as const)("the %s test clips", (body) => {
  const pose = bridge();
  const clip = (url: string) => readClip(read(url)!.buffer as ArrayBuffer);
  const good = clip(clipRecord(pose, body, "default")!.animationUrl!);
  const rig = new Asset<RigHeader>(
    JSON.parse(readFileSync(`public/data/rigs/${good.header.rig}.json`, "utf8")),
    read(`/data/rigs/${good.header.rig}.bin`)!.buffer as ArrayBuffer,
  );
  const farthest = (a: Float32Array, b: Float32Array) => a.reduce((most, value, i) => Math.max(most, Math.abs(value - b[i]!)), 0);

  it("run from the entrance into the hold, and around the hold, without a jump", () => {
    const skin = new Skin(good, rig);
    const { enter, hold } = good.header.segments!;
    const at = (frame: number) => {
      skin.pose(frame);
      return skin.points.slice();
    };
    expect(farthest(at(enter[1]), at(hold[0]))).toBeLessThan(0.001);
    expect(farthest(at(hold[1]), at(hold[0]))).toBeLessThan(0.0001);
    expect(farthest(at(hold[1] - 1), at(hold[1]))).toBeLessThan(0.001);
  });

  it.each(pose.mistakeVariants)("change mildly to: $label", (variant) => {
    const skin = new Skin(good, rig);
    skin.addForm(variant.id, clip(variant[body].animationUrl!));
    skin.pose(90);
    const right = skin.points.slice();
    skin.pose(90, { [variant.id]: 1 });
    expect(farthest(right, skin.points)).toBeGreaterThan(0.01);
    expect(farthest(right, skin.points)).toBeLessThan(0.08);
    // Only a small part of the body takes the color.
    const marked = paintSpot(skin, variant.region, 0.1)!.filter((weight) => weight > 0).length;
    expect(marked).toBeGreaterThan(0);
    expect(marked).toBeLessThan(skin.points.length / 3 / 4);
  });

  it("paint only the muscles that are asked for", () => {
    const skin = new Skin(good, rig);
    skin.pose(90);
    const sum = (shares: number[]) => paintMuscles(skin, shares).reduce((total, weight) => total + weight, 0);
    expect(sum([0, 0, 0, 0, 0])).toBe(0);
    expect(sum([0.8, 0, 0, 0, 0])).toBeGreaterThan(0);
    expect(sum([0.8, 0, 0, 0, 0])).toBeLessThan(sum([0.8, 0.8, 0.8, 0.8, 0]));
  });
});
