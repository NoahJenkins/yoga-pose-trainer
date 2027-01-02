import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import mediaJson from "../../content/media.json";
import posesFile from "../../content/poses.md?raw";
import { finished } from "../../fixtures/finished";
import type { Pose } from "../content/schema";
import { buildContent } from "../content/source";
import { checkReview, drawnFrom, redrawn, reviewPictures, signOffList, type Drawn } from "./pictures";

const FEMALE = "/data/clips/childs-pose-female.bin";
const MODIFIED = "/data/clips/childs-pose__modified-female.bin";
const hash = (data: Uint8Array | string) => createHash("sha256").update(data).digest("hex");
const fresh = () => buildContent(finished(posesFile), mediaJson, { review: true }).poses;

const cache = new Map<string, { bytes: Uint8Array; hash: string }>();
const onDisk = (url: string) => {
  if (!cache.has(url)) {
    const bytes = new Uint8Array(readFileSync([`public${url}`, `review${url}`].find(existsSync)!));
    cache.set(url, { bytes, hash: hash(bytes) });
  }
  return cache.get(url)!;
};
/** The files, with the address of one answered by another. */
const reader = (swap: Record<string, string> = {}) => (url: string) => onDisk(swap[url] ?? url);

/** Draws some pictures, as scripts/render-review.mjs does. The picture is a text, because only its hash counts here. */
function draw(poses: Pose[], before: { drawn: Drawn; files: Map<string, Uint8Array> }, only?: string, read = reader(), code = "code") {
  const { forms, pictures } = reviewPictures(poses);
  const files = new Map(before.files);
  const now: Drawn = {};
  for (const picture of pictures.filter(({ poseId }) => !only || poseId === only)) {
    const entry = drawnFrom(picture, read, code);
    const file = new TextEncoder().encode(`${picture.key} ${entry.from}`);
    files.set(picture.key, file);
    now[picture.key] = { ...entry, file: hash(file) };
  }
  const drawn = redrawn(pictures, before.drawn, now);
  return { drawn, files, list: signOffList(forms, drawn) };
}
const nothing = { drawn: {}, files: new Map<string, Uint8Array>() };
const first = draw(fresh(), nothing);
const check = (poses: Pose[], { drawn, files, list }: typeof first, read = reader(), code = "code") =>
  checkReview(poses, drawn, list, read, (key) => files.get(key), code);
const line = (list: string, name: string) => list.split("\n").find((line) => line.includes(`sheets/${name}.webp`))!;

describe("the pictures of the safety review", () => {
  it("fit the clips right after they are drawn, two sheets for every form", () => {
    expect(check(fresh(), first)).toEqual([]);
    const { forms, pictures } = reviewPictures(fresh());
    // Mountain Pose 8, Child's Pose 4, Cat-Cow 8, Downward-Facing Dog 8, and Warrior II 12, which has a left side.
    expect(forms).toHaveLength(208);
    expect(pictures.filter(({ key }) => key.startsWith("sheets/"))).toHaveLength(416);
    expect(new Set(pictures.map(({ key }) => key)).size).toBe(pictures.length);
  });

  it("keep the clip that they show in the list when only another pose is drawn again", () => {
    // The default clip becomes that of the modification.
    const poses = fresh();
    const { female } = poses.find(({ id }) => id === "childs-pose")!.media;
    const [old, next] = [onDisk(FEMALE).hash, onDisk(MODIFIED).hash];
    female.contentHash = next;
    const read = reader({ [FEMALE]: MODIFIED });
    const partial = draw(poses, first, "mountain-pose", read);
    expect(line(partial.list, "childs-pose-female")).toContain(old.slice(0, 12));
    expect(line(partial.list, "childs-pose-female")).not.toContain(next.slice(0, 12));
    const problems = check(poses, partial, read);
    for (const key of ["sheets/childs-pose-female.webp", "sheets/childs-pose-female-loop.webp", "poses/childs-pose/female/poster.webp"]) {
      expect(problems).toContain(`review/${key} was drawn from other files or text than those of today: npm run review:render -- childs-pose`);
    }
    expect(problems.join()).not.toMatch(/mountain|-male/);

    const whole = draw(poses, partial, "childs-pose", read);
    expect(line(whole.list, "childs-pose-female")).toContain(next.slice(0, 12));
    expect(check(poses, whole, read)).toEqual([]);
  });

  it.each<[string, (poses: Pose[]) => void, RegExp]>([
    ["the frames of the hold", (poses) => (poses[0]!.media.clips!.hold.startFrame += 3), /sheets\/mountain-pose-male\.webp was drawn/],
    ["the marked region", (poses) => (poses[0]!.mistakeVariants[0]!.region = "torso"), /ribs-pushed-forward-male\.webp was drawn/],
    ["the correction", (poses) => (poses[0]!.mistakeVariants[0]!.correction += " Breathe."), /ribs-pushed-forward-male\.webp was drawn/],
    ["the text of the modification", (poses) => (poses[0]!.modifications[0]!.text += " Breathe."), /mountain-pose__modified-male\.webp was drawn/],
    ["the muscles", (poses) => poses[0]!.targetMuscles.working.pop(), /poses\/mountain-pose\/male\/poster\.webp was drawn/],
    ["the status in the list", (poses) => (poses[0]!.media.animationStatus = "draft"), /SIGNOFF\.md does not fit/],
  ])("are out of date when %s changes", (_, change, message) => {
    const poses = fresh();
    change(poses);
    expect(check(poses, first).join("\n")).toMatch(message);
  });

  it("are out of date when the body, its skin, the correct form, or the player changes", () => {
    const other = "/data/skins/male.jpg";
    for (const url of ["/data/rigs/body-palm-male.json", "/data/rigs/body-palm-male.bin"]) {
      const read = (asked: string) => (asked === url ? { bytes: onDisk(asked).bytes, hash: "changed" } : onDisk(asked));
      expect(check(fresh(), first, read).join("\n")).toMatch(/sheets\/mountain-pose-male\.webp was drawn/);
    }
    expect(check(fresh(), first, reader({ "/data/skins/female.jpg": other })).join("\n")).toMatch(/sheets\/childs-pose-female\.webp was drawn/);
    const wrong = check(fresh(), first, reader({ "/data/clips/mountain-pose-male.bin": "/data/clips/mountain-pose__modified-male.bin" })).join("\n");
    expect(wrong).toMatch(/shoulders-raised-male\.webp was drawn/);
    expect(check(fresh(), first, reader(), "other code")).toHaveLength(reviewPictures(fresh()).pictures.length);
  });

  it("are needed for a modification whose correct form is gone", () => {
    const poses = fresh();
    delete poses.find(({ id }) => id === "childs-pose")!.media.female.animationUrl;
    const { drawn } = first;
    const list = signOffList(reviewPictures(poses).forms, drawn);
    expect(check(poses, { ...first, list })).toEqual([expect.stringContaining(`${MODIFIED} has no pictures for the review`)]);
  });

  it.each<[string, (pose: Pose, url: string) => void]>([
    ["thumbnail", ({ media }, url) => (media.female.thumbnailUrl = url)],
    ["still of a modification", ({ media }, url) => (media.female.modifications![0]!.stillUrl = url)],
    ["still of a wrong form", ({ mistakeVariants }, url) => (mistakeVariants[0]!.female.stillUrl = url)],
  ])("are not a placeholder: %s", (_, change) => {
    const poses = fresh();
    const url = "/poses/mountain-pose/female/placeholder.svg";
    change(poses.find(({ id }) => id === "mountain-pose")!, url);
    expect(check(poses, first)).toEqual([`${url} is not a picture of the clip of mountain-pose: npm run review:render -- mountain-pose`]);
  });

  it("are missing, or changed by hand", () => {
    const key = "sheets/mountain-pose-male-loop.webp";
    const files = new Map(first.files);
    files.set(key, new Uint8Array([1]));
    expect(check(fresh(), { ...first, files })).toEqual([`review/${key} is not the picture that was drawn: npm run review:render -- mountain-pose`]);
    files.delete(key);
    expect(check(fresh(), { ...first, files })).toEqual([`review/${key} is missing: npm run review:render -- mountain-pose`]);
    expect(check(fresh(), { ...first, list: first.list.replace(/`[0-9a-f]{12}`/, "`000000000000`") })).toEqual([expect.stringMatching(/SIGNOFF\.md does not fit/)]);
  });
});
