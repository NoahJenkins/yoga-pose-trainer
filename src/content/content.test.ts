import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import sharp from "sharp";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import mediaJson from "../../content/media.json";
import posesFile from "../../content/poses.md?raw";
import fixtureJson from "../../fixtures/media.json";
import { finished } from "../../fixtures/finished";
import { readClip } from "../vendor/talktofit/player/asset";
import { Skin } from "../vendor/talktofit/player/skin";
import { checkClips, noFindings } from "./clips";
import { withFixtures } from "./plugin";
import { CAUTION_FLAGS, MUSCLE_GROUPS, PLACEHOLDER_STILL, clipRecords, findExcluded, poseSchema, publishedPosesSchema, type Pose } from "./schema";
import { buildContent, checkAssets, holdBackStills, reviewHashes, type MediaFile } from "./source";

/** Wanda's text with every pose finished, so that a draft in the real file does not fail the tests of all 36. */
const markdown = finished(posesFile);
/**
 * The regions of content/media.json without its clips and pictures, so that these tests need no change when a pose gets some.
 * The build checks the real ones, and drafts.test.ts who gets to see them.
 */
const media: MediaFile = {
  mistakeVariants: Object.fromEntries(Object.entries(mediaJson.mistakeVariants).map(([id, { region }]) => [id, { region }])) as MediaFile["mistakeVariants"],
  poses: {},
};
const { poses, safety } = buildContent(markdown, media);

const pose = (id: string, from = poses) => from.find((pose) => pose.id === id)!;

/** Wanda's file with one change, limited to one pose when `id` is given. */
function edited(find: string, replacement: string, id?: string): string {
  const from = id ? markdown.indexOf(`- **id**: \`${id}\``) : 0;
  const at = markdown.indexOf(find, from);
  if (from < 0 || at < 0) throw new Error(`The test text is not in poses.md: ${find}`);
  return markdown.slice(0, at) + replacement + markdown.slice(at + find.length);
}
const build = (text: string, file: unknown = media) => () => buildContent(text, file);

/** Marks a pose as unfinished. */
const draft = (id: string) => edited(`- **id**: \`${id}\``, `- **id**: \`${id}\`\n- **status**: draft`);

describe("seed poses", () => {
  it("has all 36 finished poses, in Wanda's order, with unique ids", () => {
    const ids = [...markdown.matchAll(/^- \*\*id\*\*: `(.+)`$/gm)].map((match) => match[1]);
    expect(ids).toHaveLength(36);
    expect(poses.map(({ id }) => id)).toEqual(ids);
    expect(new Set(ids).size).toBe(36);
    expect(poses.map(({ order }) => order)).toEqual(ids.map((_, i) => i + 1));
  });

  it("never names a pose in its alt text, which the front of a flash card uses", () => {
    const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
    for (const { altText, name, sanskritName, sanskritSimple } of poses) {
      for (const word of [name, sanskritName, sanskritSimple]) expect(plain(altText)).not.toContain(plain(word));
    }
  });

  it("preserves every line of every pose word for word", () => {
    const blocks = markdown.slice(markdown.indexOf("### Mountain Pose"), markdown.indexOf("## 4. ")).split(/^### /m).slice(1);
    blocks.forEach((block, i) => {
      const stored = poses[i]!;
      const lines: string[] = [];
      const add = (key: string, value: string) => lines.push(`- **${key}**:${value && ` ${value}`}`);
      const list = (key: string, items: string[]) => {
        add(key, "");
        lines.push(...items.map((item) => `  - ${item}`));
      };
      const ids = (items: string[]) => items.map((id) => `\`${id}\``).join(", ") || "none";
      const muscles = (items: { name: string }[], none: string) => items.map(({ name }) => name).join(", ") || none;

      add("id", `\`${stored.id}\``);
      add("english_name", stored.name);
      add("sanskrit_name", stored.sanskritName);
      add("sanskrit_ascii", stored.sanskritSimple);
      add("category", stored.categories.join(", "));
      add("difficulty", String(stored.difficulty));
      list("cues", stored.cues);
      list("common_mistakes", stored.commonMistakes);
      list("modifications", stored.modifications.map(({ text }) => text));
      list("contraindications", stored.cautions);
      add("easier", ids(stored.easier));
      add("harder", ids(stored.harder));
      add("keyframes", "");
      stored.steps.forEach((step, n) => lines.push(`  ${n + 1}. ${stored.media.keyframes[n]!.durationSec} s — ${step}`));
      add("caution_flags", ids(stored.cautionFlags));
      add("muscles_working", muscles(stored.targetMuscles.working, "none (rest)"));
      add("muscles_stretched", muscles(stored.targetMuscles.stretched, "none"));
      if (stored.mistakeVariants.length) add("wrong_form_variants", "");
      else add("wrong_form_variants", "none (no mistake is suitable for animation; keep all as text)");
      for (const variant of stored.mistakeVariants) {
        lines.push(`  - label: ${variant.label}`);
        lines.push(`    source_mistake: ${stored.commonMistakes[variant.mistakeIndex]}`);
        lines.push(`    animation: ${variant.animation}`, `    correction: ${variant.correction}`);
      }
      if (stored.textOnlyMistakes.length) list("text_only_mistakes", stored.textOnlyMistakes);
      else add("text_only_mistakes", "none");
      add("summary", stored.summary);
      list("benefits", stored.benefits);
      add("flashcard_key_info", "");
      lines.push(`  - front: ${stored.flashcardKeyInfo.front}`, "  - back:");
      lines.push(...stored.flashcardKeyInfo.back.map((line) => `    - ${line}`));
      add("alt_text", stored.altText);

      const source = block.split("\n").slice(1).filter((line) => line.trim());
      const comparable = source.map((line) => line.replace(/^(- \*\*muscles_stretched\*\*: none).*/, "$1"));
      expect(lines).toEqual(comparable);
    });
  });

  it("resolves every related pose", () => {
    const ids = poses.map(({ id }) => id);
    for (const { easier, harder, relatedPoseIds } of poses) {
      expect(easier.length && harder.length).toBeGreaterThan(0);
      expect(new Set(relatedPoseIds)).toEqual(new Set([...easier, ...harder]));
      expect(ids).toEqual(expect.arrayContaining(relatedPoseIds));
    }
  });

  it("times keyframes from the start of their clip", () => {
    const summary = (id: string) => pose(id).media.keyframes.map(({ label, clip, time }) => [label, clip, time]);
    expect(summary("childs-pose")).toEqual([
      ["Start", "enter", 0], ["Entry", "enter", 2], ["Entry", "enter", 5], ["Pose", "hold", 0], ["Exit", "exit", 0],
    ]);
    expect(summary("cat-cow")).toEqual([
      ["Start", "enter", 0], ["Cow", "hold", 0], ["Cat", "hold", 4], ["Neutral", "hold", 8],
    ]);
    expect(poses.filter(({ media }) => media.playback === "alternate").map(({ id }) => id)).toEqual(["cat-cow"]);
  });
});

describe("muscles", () => {
  it("keeps working and stretched muscles apart, with share 1", () => {
    expect(pose("cat-cow").targetMuscles).toEqual({
      working: ["Core", "Lower Back", "Front Delts", "Upper Back"].map((name) => ({ name, share: 1 })),
      stretched: ["Lower Back", "Core", "Hip Flexors"].map((name) => ({ name, share: 1 })),
    });
    expect(MUSCLE_GROUPS).toHaveLength(22);
  });

  it("stores rest and no primary stretch as empty lists", () => {
    expect(pose("childs-pose").targetMuscles.working).toEqual([]);
    expect(pose("savasana").targetMuscles).toEqual({ working: [], stretched: [] });
    expect(pose("mountain-pose").targetMuscles.stretched).toEqual([]);
    expect(pose("mountain-pose").targetMuscles.working).toHaveLength(3);
  });

  it("rejects unknown muscles, unknown none values, and invalid shares", () => {
    expect(build(edited("Core, Quads, Calves", "Core, Kneecaps"))).toThrow(/Mountain Pose.*[\s\S]*targetMuscles/);
    expect(build(edited("none (rest)", "none (yet)", "childs-pose"))).toThrow(/targetMuscles/);
    for (const share of [0, -1, 1.1, Number.NaN]) {
      const invalid = structuredClone(pose("mountain-pose"));
      invalid.targetMuscles.working[0]!.share = share;
      expect(poseSchema.safeParse(invalid).success).toBe(false);
    }
  });
});

describe("mistake variants", () => {
  it("has Wanda's 56 variants with unique ids, a region, and a review of each body", () => {
    const variants = poses.flatMap(({ mistakeVariants }) => mistakeVariants);
    expect(variants).toHaveLength(56);
    expect(new Set(variants.map(({ id }) => id)).size).toBe(56);
    expect(pose("cat-cow").mistakeVariants[1]).toEqual({
      id: "cat-cow__sagging-between-shoulders",
      mistakeIndex: 2,
      label: "Sagging between shoulders",
      animation:
        "Show in neutral tabletop or Cow: lower the chest about 2–3 cm between the shoulder blades while keeping elbows soft and hands and knees planted.",
      correction: "Press gently through your palms to support your chest with soft elbows.",
      region: "shoulders",
      male: { animationStatus: "none" },
      female: { animationStatus: "none" },
    });
  });

  it("allows a pose without variants", () => {
    expect(pose("childs-pose").mistakeVariants).toEqual([]);
    expect(pose("childs-pose").textOnlyMistakes).toEqual(pose("childs-pose").commonMistakes);
  });

  it("rejects invalid variants", () => {
    const check = (change: (invalid: (typeof poses)[number]) => void) => {
      const invalid = structuredClone(pose("mountain-pose"));
      change(invalid);
      return JSON.stringify(poseSchema.safeParse(invalid).error?.issues);
    };
    expect(check(() => {})).toBeUndefined();
    expect(
      check(({ mistakeVariants }) => {
        for (const n of [3, 4]) mistakeVariants.push({ ...mistakeVariants[0]!, id: `mountain-pose__extra-${n}` });
      }),
    ).toContain("too_big");
    expect(check(({ mistakeVariants }) => (mistakeVariants[0]!.mistakeIndex = 3))).toContain("does not point");
    expect(check(({ mistakeVariants }) => (mistakeVariants[0]!.mistakeIndex = -1))).toContain("too_small");
    expect(check(({ mistakeVariants }) => (mistakeVariants[1]!.id = mistakeVariants[0]!.id))).toContain("same id");
    expect(check((invalid) => (invalid.textOnlyMistakes = ["Something else."]))).toContain("not a common mistake");
  });

  it("rejects a source_mistake that is not a common mistake, and a variant without a region", () => {
    const wrong = edited("source_mistake: Shrugging the shoulders.", "source_mistake: Slouching.");
    expect(build(wrong)).toThrow(/source_mistake of "Shoulders raised"/);
    expect(build(edited("label: Shoulders raised", "label: Shoulders up"))).toThrow(/mountain-pose__shoulders-up/);
    const unknown = { ...media, mistakeVariants: { ...media.mistakeVariants, "tree-pose__typo": { region: "back" } } };
    expect(build(markdown, unknown)).toThrow(/no mistake variant tree-pose__typo/);
  });
});

describe("media", () => {
  const hash = "a".repeat(64);
  const clips = {
    enter: { startFrame: 0, endFrame: 90 },
    hold: { startFrame: 90, endFrame: 270 },
    exit: { startFrame: 270, endFrame: 330 },
  };
  const stills = { posterUrl: PLACEHOLDER_STILL, thumbnailUrl: PLACEHOLDER_STILL };
  const record = (name: string, animationStatus = "approved") => ({
    animationStatus,
    animationUrl: `/data/clips/${name}.bin`,
    reviewedBy: "Claude",
    contentHash: hash,
    clips,
  });
  const picture = (name: string) => `/poses/tree-pose/male/${name}.webp`;
  /** What an approved clip needs besides its own record: a poster, a thumbnail, and a still for each keyframe. */
  const shots = {
    posterUrl: picture("poster"),
    thumbnailUrl: picture("thumbnail"),
    stillsReviewedBy: "Claude",
    keyframeStillUrls: pose("tree-pose").steps.map((_, i) => picture(`keyframe-${i + 1}`)),
  };
  const modified = (name: string) => ({ modificationIndex: 0, ...record(name), stillUrl: picture("modification-1") });
  /** A wrong form has no frame ranges of its own. */
  const variantRecord = (name: string, change: object = {}) => {
    const { animationStatus, animationUrl, reviewedBy, contentHash } = record(name);
    return { animationStatus, animationUrl, reviewedBy, contentHash, stillUrl: picture("hip"), ...change };
  };
  const withTree = (body: object, variant: object = {}) => ({
    mistakeVariants: {
      ...media.mistakeVariants,
      "tree-pose__hip-pushed-sideways": { region: "hips", ...variant },
    },
    poses: { "tree-pose": body },
  });
  const tree = (...args: Parameters<typeof withTree>) => pose("tree-pose", buildContent(markdown, withTree(...args)).poses);

  it("starts every pose with no clip and a still picture for both bodies", () => {
    for (const { altText, media } of buildContent(markdown, { ...mediaJson, poses: {} }).poses) {
      expect(media).toMatchObject({ animationStatus: "none", altText, ...stills });
      expect(media.female).toEqual({ animationStatus: "none", ...stills });
    }
  });

  it("keeps the pictures of a draft out of the site, and refuses others without a reviewer", () => {
    const draft = { ...record("tree-pose-male", "pending-review"), ...shots, note: "Fold a blanket.", props: ["blanket"], stillsReviewedBy: undefined };
    expect(tree({ male: draft }).media).toMatchObject({ animationStatus: "pending-review", ...stills });
    expect(JSON.stringify(tree({ male: draft }))).not.toMatch(/\.webp|\.bin|blanket/);
    expect(build(markdown, withTree({ male: { ...draft, animationStatus: "none" } }))).toThrow(/pictures of a pose need a reviewer/);
    const leaked = structuredClone(poses);
    leaked[0]!.media.posterUrl = shots.posterUrl;
    expect(JSON.stringify(publishedPosesSchema.safeParse(leaked).error?.issues)).toContain("need a reviewer");
  });

  it("teaches nothing excluded in the note beside a clip", () => {
    const note = "Hold your breath while you set up the block.";
    expect(build(markdown, withTree({ male: { ...record("tree-pose-male"), ...shots, note } }))).toThrow(/breath retention/);
  });

  it("records each body, and default, mirrored, modified, and wrong-form clips, separately", () => {
    const built = tree(
      {
        male: {
          ...record("tree-pose-male"),
          ...shots,
          mirrored: record("tree-pose__left-male", "pending-review"),
          modifications: [modified("tree-pose__modified-male")],
        },
        female: { ...record("tree-pose-female", "draft"), ...stills },
      },
      { male: variantRecord("tree-pose__hip-male"), female: { animationStatus: "pending-review" } },
    );
    expect(built.media).toMatchObject(record("tree-pose-male"));
    expect(built.media.modifications).toEqual([modified("tree-pose__modified-male")]);
    expect(built.mistakeVariants[0]!.male).toMatchObject({ animationStatus: "approved", reviewedBy: "Claude" });
    // Clips that are not approved leave only their status.
    expect(built.media.mirrored).toEqual({ animationStatus: "pending-review" });
    expect(built.media.female).toEqual({ animationStatus: "draft", ...stills });
    expect(built.mistakeVariants[0]!.female).toEqual({ animationStatus: "pending-review" });
  });

  it("rejects an approval without its file, frames, hash, or reviewer", () => {
    for (const field of ["animationUrl", "clips", "contentHash", "reviewedBy"]) {
      const incomplete = { ...record("tree-pose-male"), [field]: undefined };
      const message = new RegExp(`an approved clip needs ${field}`);
      expect(() => tree({ male: { ...incomplete, ...shots } })).toThrow(message);
      expect(() => tree({ male: { ...record("tree-pose-male"), ...shots, mirrored: incomplete } })).toThrow(message);
      const modifications = [{ ...modified("tree-pose__modified-male"), [field]: undefined }];
      expect(() => tree({ male: { ...record("tree-pose-male"), ...shots, modifications } })).toThrow(message);
      if (field === "clips") continue;
      expect(() => tree({}, { male: variantRecord("tree-pose__hip-male", { [field]: undefined }) })).toThrow(message);
    }
  });

  it("rejects an approval without the pictures for reduced motion, on both bodies", () => {
    const keyframes = shots.keyframeStillUrls;
    const missing: [object, RegExp][] = [
      [{ keyframeStillUrls: undefined }, /an approved clip needs keyframeStillUrls/],
      [{ keyframeStillUrls: [] }, /an approved clip needs keyframeStillUrls/],
      [{ keyframeStillUrls: [...keyframes.slice(1), PLACEHOLDER_STILL] }, /an approved clip needs keyframeStillUrls/],
      [{ keyframeStillUrls: keyframes.slice(1) }, /needs one picture per keyframe/],
      [{ posterUrl: PLACEHOLDER_STILL }, /an approved clip needs posterUrl/],
      [{ thumbnailUrl: PLACEHOLDER_STILL }, /an approved clip needs thumbnailUrl/],
    ];
    for (const body of ["male", "female"] as const) {
      const approved = { ...record(`tree-pose-${body}`), ...shots };
      expect(() => tree({ [body]: approved })).not.toThrow();
      // The placeholder is enough until the clip is approved.
      expect(() => tree({ [body]: { ...approved, ...stills, keyframeStillUrls: undefined, animationStatus: "draft" } })).not.toThrow();
      for (const [change, message] of missing) {
        expect(() => tree({ [body]: { ...approved, ...change } })).toThrow(message);
      }
      for (const stillUrl of [undefined, PLACEHOLDER_STILL]) {
        const message = /an approved clip needs stillUrl/;
        const modifications = [{ ...modified(`tree-pose__modified-${body}`), stillUrl }];
        expect(() => tree({ [body]: { ...approved, modifications } })).toThrow(message);
        expect(() => tree({ [body]: approved }, { [body]: variantRecord(`tree-pose__hip-${body}`, { stillUrl }) })).toThrow(message);
      }
    }
  });

  it("rejects an unapproved clip in published content", () => {
    const leaked = structuredClone(poses);
    leaked[0]!.media.animationStatus = "draft";
    leaked[0]!.media.animationUrl = "/data/clips/mountain-pose-male.bin";
    expect(JSON.stringify(publishedPosesSchema.safeParse(leaked).error?.issues)).toContain("must not be published");
  });

  it("rejects unknown statuses, wrong files, disordered frames, and bad modification references", () => {
    const male = (change: object) => () => tree({ male: { ...record("tree-pose-male"), ...shots, ...change } });
    expect(male({})).not.toThrow();
    expect(male({ animationStatus: "ready" })).toThrow(/animationStatus/);
    expect(male({ animationUrl: "/data/clips/tree-pose-female.bin" })).toThrow(/not a clip of the male body/);
    expect(male({ animationUrl: "/data/clips/cat-cow-male.bin" })).toThrow(/clip of another pose/);
    expect(male({ clips: { enter: clips.hold, hold: clips.enter } })).toThrow(/order enter, hold, exit/);
    expect(male({ clips: { enter: { startFrame: 5, endFrame: 1 }, hold: clips.hold } })).toThrow(/startFrame/);
    expect(male({ modifications: [{ modificationIndex: 2, animationStatus: "none" }] })).toThrow(/to a modification/);
    expect(male({ stillsReviewedBy: undefined })).toThrow(/pictures of a pose need a reviewer/);
    expect(build(markdown, { ...media, poses: { "tree-poze": {} } })).toThrow(/no pose tree-poze/);
  });
});

// Each check decodes 20 pictures and loads 10 clips, which takes long on a slow machine.
describe("the gate for clips and pictures", { timeout: 120_000 }, () => {
  type Files = Record<string, Uint8Array | undefined>;
  type Header = Record<string, unknown>;
  type Sections = Record<string, Uint8Array>;
  const good = "/data/clips/bridge-pose-male.bin";
  const wrong = "/data/clips/bridge-pose__wrong__knees-slightly-apart-male.bin";
  const poster = "/poses/bridge-pose/male/poster.webp";
  const thumbnail = "/poses/bridge-pose/male/thumbnail.webp";
  const KEYS = 10;
  /** Shared by all tests, which change only one or two files each. */
  const findings = noFindings();

  const file = (bytes: Uint8Array) => ({ bytes, hash: createHash("sha256").update(bytes).digest("hex") });
  /** Files that stay the same for all tests. */
  const cache = new Map<string, ReturnType<typeof file> | undefined>();
  const fileOnDisk = (url: string) => {
    const path = [`fixtures${url}`, `public${url}`].find(existsSync);
    if (!cache.has(url)) cache.set(url, path === undefined ? undefined : file(new Uint8Array(readFileSync(path))));
    return cache.get(url);
  };
  const onDisk = (url: string) => fileOnDisk(url)?.bytes.slice();
  /** Reads fixtures/ and public/, with some files changed, added, or (undefined) removed. */
  const reader = (changed: Files) => (url: string) => {
    if (!(url in changed)) return fileOnDisk(url);
    return changed[url] && file(changed[url]);
  };
  const fixtures = withFixtures(media, fixtureJson as unknown as MediaFile);
  const unchanged = pose("bridge-pose", buildContent(markdown, fixtures).poses);
  const bridge = (change?: (media: MediaFile) => void, text = markdown) => {
    if (!change && text === markdown) return structuredClone(unchanged);
    const changed = structuredClone(fixtures);
    change?.(changed);
    return pose("bridge-pose", buildContent(text, changed).poses);
  };
  const allUrls = ["bridge-pose", "savasana"].flatMap((id) => ["male", "female"].map((body) => `fixtures/poses/${id}/${body}`))
    .concat("fixtures/data/clips")
    .flatMap((folder) => readdirSync(folder).map((name) => `${folder}/${name}`.replace(/^fixtures/, "")))
    .concat(PLACEHOLDER_STILL);
  const urls = allUrls.filter((url) => !url.includes("savasana"));
  const gate = (changed: Files = {}, checked: Pose = bridge(), extra: string[] = []) =>
    checkAssets([checked], [...urls, ...extra], reader(changed), { fixtures: true, findings });
  /** The pose after a new review of the files and text as they are. */
  function reviewed(changed: Files, checked = bridge()): Pose {
    const read = reader(changed);
    for (const { record } of clipRecords(checked)) {
      if (record.animationUrl) record.contentHash = read(record.animationUrl)!.hash;
    }
    const shared = checkClips([checked], read, { fixtures: true, findings });
    for (const { record, field, expected } of reviewHashes(checked, shared, read)) Object.assign(record, { [field]: expected });
    return checked;
  }

  const bytesOf = (numbers: Float32Array | Uint16Array) => new Uint8Array(numbers.buffer.slice(0) as ArrayBuffer, 0, numbers.byteLength);
  const floats = (length: number, value: (i: number) => number = () => 0) => bytesOf(Float32Array.from({ length }, (_, i) => value(i)));
  const pack = (sections: Sections) => {
    const layout: Record<string, [number, number]> = {};
    let size = 0;
    for (const [name, { length }] of Object.entries(sections)) {
      layout[name] = [size, length];
      size += Math.ceil(length / 4) * 4;
    }
    const payload = new Uint8Array(size);
    for (const [name, bytes] of Object.entries(sections)) payload.set(bytes, layout[name]![0]);
    return { layout, payload };
  };
  /** A real test clip with another header or other arrays. */
  function clip(url: string, change: (header: Header, sections: Sections) => void): Uint8Array {
    const asset = readClip(onDisk(url)!.buffer as ArrayBuffer);
    const header = asset.header as unknown as Header;
    const sections = Object.fromEntries(Object.keys(asset.header.layout).map((name) => [name, asset.array(name, Uint8Array).slice()]));
    change(header, sections);
    const { layout, payload } = pack(sections);
    const text = new TextEncoder().encode(JSON.stringify({ ...header, layout }));
    const start = Math.ceil((8 + text.length) / 16) * 16;
    const file = new Uint8Array(start + payload.length).fill(32, 0, start);
    file.set(new TextEncoder().encode("TTF1"));
    new DataView(file.buffer).setUint32(4, start, true);
    file.set(text, 8);
    file.set(payload, start);
    return file;
  }
  /** One triangle, as a chair of this height. */
  const chair = (height: number, color = 0x999999): Files => {
    const { layout, payload } = pack({
      positions: floats(9, (i) => [0, height, 0, 1, height, 0, 0, height, 1][i]!),
      normals: floats(9, (i) => (i % 3 === 1 ? 1 : 0)),
      indices: bytesOf(Uint16Array.from([0, 1, 2])),
    });
    const header = new TextEncoder().encode(JSON.stringify({ layout, counts: [3], colors: [color] }));
    return { "/data/equipment/chair.bin": payload, "/data/equipment/chair.json": header };
  };
  /** A place without a turn, for every pose. */
  const places = floats(7 * KEYS, (i) => (i % 7 === 6 ? 1 : 0));
  const depthWith = (value: number) => (_: Header, sections: Sections) =>
    void (sections.depth = floats(331, (i) => (i === 100 ? value : 0)));
  const picture = async (size: number, format: "webp" | "jpeg" | "png" = "webp") =>
    new Uint8Array(await sharp({ create: { width: size, height: size, channels: 3, background: "#fff" } }).toFormat(format).toBuffer());

  it("accepts the test clips with their pictures, and nothing else in the folders", async () => {
    await expect(gate()).resolves.toBeUndefined();
    await expect(gate({}, bridge(), ["/data/clips/draft-male.bin"])).rejects.toThrow(/draft-male.bin is not an approved/);
    await expect(gate({}, bridge(), ["/poses/tree-pose/male/still.webp"])).rejects.toThrow(/still.webp is not an approved/);
    const spaced = new TextDecoder().decode(onDisk(PLACEHOLDER_STILL)).replace("xmlns=", "xmlns = ");
    await expect(gate({ [PLACEHOLDER_STILL]: new TextEncoder().encode(spaced) })).resolves.toBeUndefined();
    await expect(gate({ [good]: undefined })).rejects.toThrow(/bridge-pose-male.bin is missing/);
    await expect(gate({ [poster]: undefined })).rejects.toThrow(/poster.webp is missing/);
    await expect(gate({ [PLACEHOLDER_STILL]: undefined })).rejects.toThrow(/placeholder.svg is missing/);
    await expect(gate({ [good]: clip(good, (header) => (header.fps = 60)) })).rejects.toThrow(/changed after its review/);
  });

  it("accepts the test clips of all poses together", async () => {
    const { poses } = buildContent(markdown, fixtures);
    await expect(checkAssets(poses, allUrls, reader({}), { fixtures: true, findings })).resolves.toBeUndefined();
  });

  describe("a series of checks", () => {
    // Also after a failure: a spy keeps every body that it saw in memory.
    afterEach(() => vi.restoreAllMocks());

    /** The files that a check opens and looks into, with the number of times. */
    const watched = (changed: Files = {}) => {
      const opened: string[] = [];
      const decoded: string[] = [];
      const read = (url: string) => {
        const found = reader(changed)(url);
        opened.push(url);
        return found && { hash: found.hash, get bytes() { return decoded.push(url), found.bytes; } };
      };
      return { opened, decoded, read };
    };
    const isPicture = (url: string) => /\.(webp|jpg|svg)$/.test(url);

    it("opens every file once, also one that many clips share", async () => {
      const { opened, read } = watched();
      await checkAssets([bridge()], urls, read, { fixtures: true });
      expect(opened).toEqual(expect.arrayContaining(["/data/rigs/body-palm-male.bin", "/data/skins/male.jpg", poster]));
      expect(opened).toEqual([...new Set(opened)]);
    });

    it("decodes a picture and poses a body again only when their files change", async () => {
      const options = { fixtures: true, findings: noFindings() };
      const pose = vi.spyOn(Skin.prototype, "pose");
      /** The pictures decoded and the number of bodies posed by one more check. */
      const work = async (checked: Pose, changed: Files = {}) => {
        pose.mockClear();
        const { decoded, read } = watched(changed);
        await checkAssets([checked], urls, read, options);
        return [decoded.filter(isPicture), pose.mock.calls.length];
      };
      const [pictures, bodies] = await work(bridge());
      // Some keyframes of the test clips have the same picture.
      const shown = [...urls.filter(isPicture), "/data/skins/male.jpg", "/data/skins/female.jpg"].map((url) => fileOnDisk(url)!.hash);
      expect(pictures).toHaveLength(new Set(shown).size);
      expect(bodies).toBe(8);
      expect(await work(bridge())).toEqual([[], 0]);

      const text = bridge();
      text.altText = text.media.altText = "Someone lies down.";
      expect(await work(reviewed({}, text))).toEqual([[], 0]);

      const still = { [poster]: await picture(1024) };
      expect(await work(reviewed(still), still)).toEqual([[poster], 0]);

      // The correct form, and the two wrong forms that the player shows on it.
      const faster = { [good]: clip(good, (header) => (header.fps = 60)) };
      expect(await work(reviewed(faster), faster)).toEqual([[], 3]);
    });

    /** A header with other fields, as the bytes of its JSON file. */
    const described = (json: Uint8Array, change: (header: { layout: Record<string, [number, number]> } & Header) => void = () => {}) => {
      const header = JSON.parse(new TextDecoder().decode(json));
      change(header);
      return new TextEncoder().encode(JSON.stringify(header, null, 3));
    };

    it("poses the bodies again when only the description of their rig changes", async () => {
      const options = { fixtures: true, findings: noFindings() };
      const pose = vi.spyOn(Skin.prototype, "pose");
      const rig = "/data/rigs/body-palm-male.json";
      const edited = { [rig]: described(onDisk(rig)!) };
      await checkAssets([bridge()], urls, reader({}), options);
      const checked = reviewed(edited);
      pose.mockClear();
      await checkAssets([checked], urls, reader(edited), options);
      // The clips of this body: the correct form, also as the left side, the modified one, and two wrong forms.
      expect(pose).toHaveBeenCalledTimes(4);
      await checkAssets([checked], urls, reader(edited), options);
      expect(pose).toHaveBeenCalledTimes(4);
    });

    const rig = "/data/rigs/body-palm-male";
    const seated: Files = { ...chair(0.5), [good]: clip(good, (header) => (header.stationary = "chair")) };
    it.each<[string, Files, RegExp]>([
      ["the description of a rig", { [`${rig}.json`]: described(onDisk(`${rig}.json`)!, ({ layout }) => (layout.bind![1] /= 2)) }, /needs a rig whose arrays fit together/],
      ["the fields of a rig", { [`${rig}.json`]: described(onDisk(`${rig}.json`)!, (header) => (header.joints = [])) }, /problem in .*body-palm-male.json/],
      ["the data of a rig", { [`${rig}.bin`]: new Uint8Array(8) }, /Damaged section/],
      ["the description of equipment", { "/data/equipment/chair.json": described(seated["/data/equipment/chair.json"]!, (header) => (header.counts = [6])) }, /needs the equipment chair, whose arrays do not fit/],
      ["the data of equipment", { "/data/equipment/chair.bin": new Uint8Array(8) }, /Damaged section/],
      ["a clip", { [wrong]: clip(wrong, depthWith(-0.5)) }, /outside its path/],
      ["a picture", { [poster]: new Uint8Array(8) }, /poster.webp cannot be decoded/],
    ])("finds damage to %s after a check that passed, and as often as it checks", async (_, damage, message) => {
      const checked = reviewed(seated);
      const check = (changed: Files = {}) => gate({ ...seated, ...changed }, checked);
      await check();
      for (let i = 0; i < 2; i++) await expect(check(damage)).rejects.toThrow(message);
      await expect(check()).resolves.toBeUndefined();
    });

    it("keeps no file in memory after it has changed", async () => {
      setFlagsFromString("--expose-gc");
      const collect = runInNewContext("gc") as () => void;
      const MIB = 2 ** 20;
      const used = () => (collect(), process.memoryUsage().arrayBuffers / MIB);
      /** The same chair in a file of 4 MiB, which is another one for every number. */
      const heavy = (n: number): Files => {
        const small = seated["/data/equipment/chair.bin"]!;
        const large = new Uint8Array(4 * MIB);
        large.set(small);
        large[large.length - 1] = n;
        return { ...seated, "/data/equipment/chair.bin": large };
      };
      const options = { fixtures: true, findings: noFindings() };
      const check = (n: number) => {
        const changed = heavy(n);
        return checkAssets([reviewed(changed)], urls, reader(changed), options);
      };
      await check(0);
      const before = used();
      for (let n = 1; n <= 5; n++) await check(n);
      // Memory is free a moment after its collection, which can take longer on a busy machine.
      await vi.waitFor(() => expect(used() - before).toBeLessThan(4), { timeout: 10_000, interval: 20 });
    });
  });

  it("accepts what is published now", async () => {
    await expect(checkAssets(poses, ["/poses/placeholder.svg"], reader({}))).resolves.toBeUndefined();
  });

  describe("what the TalktoFit player needs", () => {
    const rejected: [string, string, (header: Header, sections: Sections) => void, RegExp][] = [
      ["rigid parts without their track", good, (h) => (h.rigid = ["chair"]), /Missing section "goodRigid"/],
      ["no rigid parts, but also no track", good, (h) => (h.rigid = []), /Missing section "goodRigid"/],
      ["a rigid track that is too short", good, (h, s) => ((h.rigid = ["chair"]), (s.goodRigid = floats(7, () => 1))), /7 numbers per pose/],
      ["a rigid part without a direction", good, (h, s) => ((h.rigid = ["chair"]), (s.goodRigid = floats(7 * KEYS))), /without a direction/],
      ["a wrong form without its rigid track", wrong, (h) => (h.rigid = []), /Missing section "wrongRigid"/],
      ["a held prop without its track", good, (h) => (h.prop = "chair"), /Missing section "goodBar"/],
      ["a held prop with an empty list of hands", good, (h) => Object.assign(h, { prop: "chair", propJoints: [] }), /a prop that no hand holds/],
      ["a held prop with an empty list of hands and a track", good, (h, s) => (Object.assign(h, { prop: "chair", propJoints: [] }), (s.goodBar = floats(3 * KEYS))), /a prop that no hand holds/],
      ["a held prop with a track that is too short", good, (h, s) => ((h.prop = "chair"), (s.goodBar = floats(3))), /3 numbers per pose/],
      ["moving parts without their track", good, (h) => (h.parts = [[1, 1, 1, 0]]), /Missing section "goodParts"/],
      ["a hand that the rig does not have", good, (h) => Object.assign(h, { prop: "chair", propJoints: ["gripL", "tail"] }), /Unknown joint "tail"/],
      ["a hand that the rig does not have, and no prop", good, (h) => (h.propJoints = ["spine"]), /Unknown joint "spine"/],
      ["a wrong form with a hand that the rig does not have", wrong, (h) => (h.propJoints = ["tail"]), /Unknown joint "tail"/],
      ["a wrong form with a prop of its own", wrong, (h) => Object.assign(h, { prop: "chair", propJoints: ["gripL"] }), /other equipment than the correct form in its field prop/],
      ["a wrong form with a hand of its own", wrong, (h) => (h.propJoints = ["gripL"]), /other equipment .* field propJoints/],
      ["a wrong form with a machine of its own", wrong, (h) => (h.stationary = "chair"), /other equipment .* field stationary/],
      ["no timing", good, (_, s) => delete s.depth, /Missing section "depth"/],
      ["a negative timing", good, depthWith(-0.5), /frame outside its path/],
      ["a wrong form with a negative timing", wrong, depthWith(-0.5), /frame outside its path/],
      ["a wrong form with a timing after the end", wrong, depthWith(1.01), /frame outside its path/],
      ["a wrong form with a timing that is no number", wrong, depthWith(NaN), /frame outside its path/],
      ["a second timing", wrong, (h, s) => ((h.timings = { wrong: "slow" }), (s.slow = floats(331, () => -0.5))), /wrong as its only form/],
      ["one pose", good, (_, s) => (s.good = s.good!.slice(0, s.good!.length / KEYS)), /two or more whole poses/],
      ["joints that are bent out of shape", good, (_, s) => (s.good = floats(s.good!.length / 4)), /bent out of shape/],
      ["no camera", good, (h) => delete h.camera, /camera/],
      ["a mark outside the body", wrong, (_, s) => (s.kneesL = bytesOf(Uint16Array.of(65535))), /marks no place/],
      ["an empty mark", wrong, (_, s) => (s.kneesL = new Uint8Array()), /marks no place/],
    ];
    it.each(rejected)("rejects a clip with %s", async (_, url, change, message) => {
      const files = { ...chair(0.5), [url]: clip(url, change) };
      await expect(gate(files)).rejects.toThrow(message);
    });

    it("accepts complete equipment", async () => {
      const changes: ((header: Header, sections: Sections) => void)[] = [
        (h, s) => ((h.rigid = []), (s.goodRigid = new Uint8Array())),
        (h) => Object.assign(h, { prop: "chair", propJoints: ["gripL", "gripR"] }),
        (h) => Object.assign(h, { stationary: "chair", pieces: [["chair", 1, 0, 0, 0, 0, 0, 1]] }),
      ];
      for (const change of changes) {
        const files = { ...chair(0.5), [good]: clip(good, change) };
        await expect(gate(files, reviewed(files))).resolves.toBeUndefined();
      }
      const url = "/data/clips/bridge-pose__modified-male.bin";
      const onTrack = { ...chair(0.5), [url]: clip(url, (h, s) => ((h.prop = "chair"), (s.goodBar = floats(3 * KEYS, () => 0.5)))) };
      expect(() => checkClips([bridge()], reader(onTrack), { fixtures: true, findings })).not.toThrow();
      const files = { ...chair(0.5), [url]: clip(url, (h, s) => ((h.rigid = ["chair"]), (s.goodRigid = places))) };
      expect(() => checkClips([bridge()], reader(files), { fixtures: true, findings })).not.toThrow();
    });

    it("rejects a wrong form of a clip whose equipment the player would lose", async () => {
      const files = { ...chair(0.5), [good]: clip(good, (h, s) => ((h.rigid = ["chair"]), (s.goodRigid = places))) };
      await expect(gate(files)).rejects.toThrow(/cannot move in a wrong form/);
    });

    it("rejects missing or damaged body and equipment files", async () => {
      await expect(gate({ "/data/rigs/body-palm-male.json": undefined })).rejects.toThrow(/needs .*body-palm-male.json/);
      await expect(gate({ "/data/skins/male.jpg": undefined })).rejects.toThrow(/needs .*male.jpg/);
      const holding = clip(good, (h) => (h.stationary = "chair"));
      await expect(gate({ [good]: holding })).rejects.toThrow(/needs .*chair.json/);
      const damaged = { ...chair(0.5), "/data/equipment/chair.bin": new Uint8Array(8) };
      await expect(gate({ [good]: holding, ...damaged })).rejects.toThrow(/Damaged section/);
    });
  });

  describe("what an approval covers", () => {
    let otherSkin: Uint8Array, otherPicture: Uint8Array, otherThumbnail: Uint8Array;
    beforeAll(async () => {
      [otherSkin, otherPicture, otherThumbnail] = await Promise.all([picture(64, "jpeg"), picture(1024), picture(512)]);
    });
    const withChair = { ...chair(0.5), [good]: clip(good, (h) => (h.stationary = "chair")) };

    const approvalsOf = (body: string) =>
      ["bridge-pose", "bridge-pose__left", "bridge-pose__modified", "bridge-pose__wrong__head-turned-slightly", "bridge-pose__wrong__knees-slightly-apart"]
        .map((name) => `/data/clips/${name}-${body}.bin`)
        .concat(`the ${body} pictures`);
    const all = [...approvalsOf("male"), ...approvalsOf("female")];
    const named = (part: string) => all.filter((name) => name.includes(part));

    /**
     * The approvals that a change ends. It starts from a new review that the gate accepts, and not from the stored hashes
     * of the test clips, so that only the change itself can end an approval.
     */
    async function endedBy(before: Files, change: (checked: Pose) => Files | void): Promise<string[]> {
      const checked = reviewed(before);
      await expect(gate(before, checked)).resolves.toBeUndefined();
      const after = { ...before, ...change(checked) };
      const message = await gate(after, checked).then(() => "", (error: Error) => error.message);
      const ended = [...message.matchAll(/^bridge-pose: the approval of (.+?) does not cover .*$/gm)];
      // Nothing else may be wrong, or the test would not show what the approval covers.
      expect(message.split("\n").slice(1)).toEqual(ended.map(([line]) => line));
      await expect(gate(after, reviewed(after, checked))).resolves.toBeUndefined();
      return ended.map(([, name]) => name!);
    }
    const ofMale = (part: string) => `/poses/bridge-pose/male/${part}.webp`;
    /** The clip after a change, and its record with the hash of the new file. */
    const replaced = (record: { contentHash?: string }, change: Parameters<typeof clip>[1]): Files => {
      const bytes = clip(good, change);
      record.contentHash = file(bytes).hash;
      return { [good]: bytes };
    };
    /** The wrong form with its knees and its hips marked. */
    const twoMarks = Object.fromEntries(
      ["male", "female"].map((body) => {
        const url = wrong.replace("-male", `-${body}`);
        return [url, clip(url, (_, s) => Object.assign(s, { hipsL: s.kneesL, hipsR: s.kneesR }))];
      }),
    );
    const maleClips = approvalsOf("male").slice(0, -1);
    /** The correct form, what is shown as a change of it, and its pictures. */
    const maleForm = [maleClips[0]!, ...maleClips.slice(3)];

    it.each<[string, string[], (checked: Pose) => Files | void, Files?]>([
      ["the alt text", all, (checked) => void (checked.altText = checked.media.altText = "Someone lies down.")],
      ["the text of a keyframe", all, ({ steps }) => void (steps[2] += " Rest.")],
      ["the time of a keyframe", all, ({ media }) => void (media.keyframes[1]!.durationSec = 5)],
      ["the share of a muscle", all, ({ targetMuscles }) => void (targetMuscles.working[0]!.share = 0.5)],
      ["the note beside the clip", maleForm, ({ media }) => void (media.note = "Fold a blanket.")],
      ["the text of a modification", named("__modified"), ({ modifications }) => void (modifications[1]!.text += " Rest.")],
      ["the text of a mistake", named("knees-slightly"), ({ commonMistakes }) => void (commonMistakes[1] += " Rest.")],
      ["the label of a wrong form", named("knees-slightly"), ({ mistakeVariants }) => void (mistakeVariants[1]!.label = "Knees apart")],
      ["the movement of a wrong form", named("knees-slightly"), ({ mistakeVariants }) => void (mistakeVariants[1]!.animation = "Move one knee.")],
      ["the correction of a wrong form", named("knees-slightly"), ({ mistakeVariants }) => void (mistakeVariants[1]!.correction = "Move your knees.")],
      ["the marked region of a wrong form", named("knees-slightly"), ({ mistakeVariants }) => void (mistakeVariants[1]!.region = "hips"), twoMarks],
      ["the skin", maleClips, () => ({ "/data/skins/male.jpg": otherSkin })],
      ["the description of the rig", maleClips, () => ({ "/data/rigs/body-palm-male.json": new Uint8Array([...onDisk("/data/rigs/body-palm-male.json")!, 32]) })],
      ["the shape of the equipment", maleForm, () => chair(2), withChair],
      ["the color of the equipment", maleForm, () => chair(0.5, 0x8c8c8c), withChair],
      ["the poster", ["the male pictures"], () => ({ [poster]: otherPicture })],
      ["the thumbnail", ["the male pictures"], () => ({ [thumbnail]: otherThumbnail })],
      ["a keyframe still", ["the male pictures"], () => ({ [ofMale("keyframe-3")]: otherPicture })],
      ["the still of a modification", [maleClips[2]!], () => ({ [ofMale("modification-2")]: otherPicture })],
      ["the still of a wrong form", [maleClips[4]!], () => ({ [ofMale("knees-slightly-apart")]: otherPicture })],
      // A changed clip also needs its new contentHash. These show what else ends with it.
      ["the clip itself", [...maleForm.slice(1), "the male pictures"], ({ media }) => replaced(media, (h) => (h.fps = 60))],
      ["the frames of the hold", [...maleForm, "the male pictures"], ({ media }) => {
        media.clips!.hold.endFrame = 200;
        return replaced(media, (h) => ((h.segments as Record<string, number[]>).hold = [90, 200]));
      }],
      ["the named props", [...maleForm, "the male pictures"], ({ media }) => {
        media.props = ["block"];
        return replaced(media, (h) => (h.props = ["block"]));
      }],
    ])("ends when %s changes, until the next review", async (_, expected, change, before = {}) => {
      expect((await endedBy(before, change)).sort()).toEqual([...expected].sort());
    });

    it.each([
      ["the correction of a mistake", "Keep your knees in line with your hips and above your ankles.", "Move your knees.", named("knees-slightly")],
      ["a keyframe", "2. 4 s — Entry (inhale): press", "2. 5 s — Entry (inhale): press", all],
      ["the alt text", "A figure lies", "Someone lies", all],
    ])("ends when Wanda's file has another text of %s", async (_, from, to, expected) => {
      const at = markdown.indexOf("- **id**: `bridge-pose`");
      const end = markdown.indexOf("### ", at);
      const block = markdown.slice(at, end);
      expect(block).toContain(from);
      const text = markdown.slice(0, at) + block.replaceAll(from, to) + markdown.slice(end);
      const ended = await endedBy({}, (checked) => {
        // The new text with the approvals as they are.
        const { media, mistakeVariants, ...rest } = structuredClone(checked);
        const next = bridge(undefined, text);
        expect(next).not.toEqual({ media, mistakeVariants, ...rest });
        const records = clipRecords(next);
        clipRecords(checked).forEach(({ record }, i) => {
          records[i]!.record.contentHash = record.contentHash;
          records[i]!.record.reviewHash = record.reviewHash;
        });
        next.media.stillsReviewHash = media.stillsReviewHash;
        next.media.female.stillsReviewHash = media.female.stillsReviewHash;
        Object.assign(checked, next);
      });
      expect(ended.sort()).toEqual([...expected].sort());
    });

    /** The pose after a new review of everything but the wrong forms, and what the gate still asks for. */
    const withoutWrongForms = async (changed: Files, checked: Pose) => {
      const old = checked.mistakeVariants.map(({ male }) => ({ ...male }));
      const renewed = reviewed(changed, checked);
      renewed.mistakeVariants.forEach(({ male }, i) => Object.assign(male, old[i]));
      return gate(changed, renewed).then(() => "", (error: Error) => error.message);
    };

    it.each<[string, (checked: Pose) => void]>([
      ["the share of a muscle", ({ targetMuscles }) => (targetMuscles.working[0]!.share = 0.5)],
      ["a keyframe", ({ steps }) => (steps[2] += " Rest.")],
      ["the alt text", (checked) => (checked.altText = checked.media.altText = "Someone lies down.")],
    ])("of a wrong form ends when %s of the correct form changes", async (_, change) => {
      const checked = reviewed({});
      expect(await gate({}, checked)).toBeUndefined();
      change(checked);
      const message = await withoutWrongForms({}, checked);
      for (const { id } of checked.mistakeVariants) {
        expect(message).toContain(`the approval of /data/clips/${id.replace("__", "__wrong__")}-male.bin does not cover`);
      }
      expect(message).not.toMatch(/bridge-pose-male\.bin|the male pictures/);
    });

    it.each<[string, (checked: Pose, name: string) => void]>([
      ["a clip", ({ media }, name) => (media.reviewedBy = name)],
      ["a wrong form", ({ mistakeVariants }, name) => (mistakeVariants[0]!.female.reviewedBy = name)],
      ["the pictures", ({ media }, name) => (media.female.stillsReviewedBy = name)],
    ])("of %s counts only from Claude", async (_, sign) => {
      const signed = (name: string) => {
        const checked = pose("mountain-pose", structuredClone(poses));
        sign(checked, name);
        return checkAssets([checked], [PLACEHOLDER_STILL], reader({}));
      };
      await expect(signed("Claude")).resolves.toBeUndefined();
      await expect(signed("Codex")).rejects.toThrow(/names the reviewer "Codex", but only Claude signs off/);
      await expect(signed("Wanda")).rejects.toThrow(/names the reviewer "Wanda", but only Claude signs off/);
    });

    it("never starts without a hash", async () => {
      const none = bridge(({ poses }) => {
        delete poses["bridge-pose"]!.male!.reviewHash;
        delete poses["bridge-pose"]!.male!.stillsReviewHash;
      });
      await expect(gate({}, none)).rejects.toThrow(/set its reviewHash to [0-9a-f]{64}\n.*set its stillsReviewHash to [0-9a-f]{64}/);
    });
  });

  describe("pictures that changed after their approval", () => {
    const placeholders = { posterUrl: PLACEHOLDER_STILL, thumbnailUrl: PLACEHOLDER_STILL, stillsHeldBack: true };
    const male = [poster, thumbnail, ...unchanged.media.keyframeStillUrls!];
    const other = async () => ({ [poster]: await picture(1024) });

    it("stay when nothing changed", () => {
      const checked = bridge();
      expect(holdBackStills([checked], reader({}))).toEqual({ heldBack: [], notes: [] });
      expect(checked).toEqual(unchanged);
    });

    it("give way to the placeholder, and leave the approved clip and the other body as they are", async () => {
      const checked = bridge();
      const { heldBack, notes } = holdBackStills([checked], reader(await other()));
      expect(heldBack.sort()).toEqual([...male].sort());
      expect(notes).toEqual([expect.stringMatching(/^bridge-pose: the male pictures show the placeholder.*stillsReviewHash to [0-9a-f]{64}$/)]);
      expect(checked.media).toMatchObject({ ...placeholders, animationStatus: "approved", animationUrl: good });
      expect(checked.media.keyframeStillUrls).toBeUndefined();
      expect(checked.media.stillsReviewedBy).toBeUndefined();
      expect(checked.media.female).toEqual(unchanged.media.female);
      // The browser accepts what the build publishes, and the gate accepts it without the files.
      expect(() => publishedPosesSchema.parse(poses.map((pose) => (pose.id === "bridge-pose" ? checked : pose)))).not.toThrow();
      await expect(checkAssets([checked], urls.filter((url) => !heldBack.includes(url)), reader(await other()), { fixtures: true, findings })).resolves.toBeUndefined();
      // A file that stays behind is still an error.
      await expect(gate(await other(), checked)).rejects.toThrow(/male\/poster.webp is not an approved clip or a picture that is in use/);
    });

    it("come back with the approval of exactly the new pictures", async () => {
      const checked = reviewed(await other());
      expect(holdBackStills([checked], reader(await other())).heldBack).toEqual([]);
      expect(checked.media.posterUrl).toBe(poster);
      expect(holdBackStills([checked], reader({ [poster]: await picture(1024, "png") })).heldBack).toContain(poster);
    });

    it.each<[string, (checked: Pose) => void]>([
      ["have an approval without a hash, as after a migration", ({ media }) => delete media.stillsReviewHash],
      ["have the hash of another body", ({ media }) => (media.stillsReviewHash = media.female.stillsReviewHash)],
      ["show another pose text", (checked) => (checked.altText = "Another description.")],
    ])("give way when they %s, and the clip stays", (_, change) => {
      const checked = bridge();
      change(checked);
      expect(holdBackStills([checked], reader({})).heldBack).toEqual(expect.arrayContaining(male));
      expect(checked.media).toMatchObject({ ...placeholders, animationStatus: "approved" });
    });

    it("keep a file that another approval still covers", async () => {
      const checked = bridge();
      checked.mistakeVariants[0]!.male.stillUrl = poster;
      const { heldBack } = holdBackStills([checked], reader(await other()));
      expect(heldBack).toContain(thumbnail);
      expect(heldBack).not.toContain(poster);
    });

    it("cannot be declared in content/media.json", () => {
      const declare = (change: object) => build(markdown, { ...media, poses: { "tree-pose": { male: { animationStatus: "none", ...placeholders, ...change } } } });
      expect(declare({ stillsHeldBack: undefined })).not.toThrow();
      expect(declare({})).toThrow(/only the build sets this/);
      const leaked = structuredClone(poses);
      Object.assign(leaked[0]!.media, { stillsHeldBack: true, posterUrl: poster, stillsReviewedBy: "Claude" });
      expect(JSON.stringify(publishedPosesSchema.safeParse(leaked).error?.issues)).toContain("held back must not be published");
    });
  });

  describe("a rest pose", () => {
    const url = "/data/clips/savasana-male.bin";
    const savasana = pose("savasana", buildContent(markdown, fixtures).poses);
    const rest = (change: (header: Header, sections: Sections) => void): Files => ({ [url]: clip(url, change) });
    const check = async (files: Files) =>
      checkAssets([reviewed(files, structuredClone(savasana))], allUrls.filter((url) => !url.includes("bridge")), reader(files), { fixtures: true, findings });

    it("may have one group without a color and no faces", async () => {
      const { header } = readClip(onDisk(url)!.buffer as ArrayBuffer);
      expect([header.counts.length, header.muscles, header.layout.faces![1]]).toEqual([1, [], 0]);
      await expect(check({})).resolves.toBeUndefined();
    });

    it("still needs groups that fit the body", async () => {
      await expect(check(rest((_, s) => delete s.faces))).rejects.toThrow(/Missing section "faces"/);
      await expect(check(rest((_, s) => (s.faces = bytesOf(Uint16Array.of(1)))))).rejects.toThrow(/do not fit the body/);
      await expect(check(rest((h) => (h.counts = [3])))).rejects.toThrow(/do not fit the body/);
    });

    it("does not allow empty faces for a pose with working muscles", async () => {
      const files = { [good]: clip(good, (_, sections) => (sections.faces = new Uint8Array())) };
      await expect(gate(files)).rejects.toThrow(/do not fit the body/);
    });
  });

  describe("pictures", () => {
    /** Changes what the male pictures are, and reviews them. */
    const withPictures = (files: Files, change: (male: NonNullable<MediaFile["poses"][string]["male"]>) => void = () => {}) => {
      const checked = bridge(({ poses }) => change(poses["bridge-pose"]!.male!));
      const used = [checked.media.posterUrl, checked.media.thumbnailUrl, ...checked.media.keyframeStillUrls!];
      const inUse = urls.filter((url) => !/male\/(poster|thumbnail|keyframe-\d)/.test(url) || url.includes("/female/"));
      return checkAssets([reviewed(files, checked)], [...inUse, ...used], reader(files), { fixtures: true, findings });
    };

    it("checks one address for every place that uses it", async () => {
      const small = { [poster]: await picture(512) };
      const large = { [poster]: await picture(1024) };
      await expect(withPictures(large)).resolves.toBeUndefined();
      await expect(withPictures(small)).rejects.toThrow(/512 × 512 pixels, but a poster must be 1024 × 1024/);
      await expect(withPictures(small, (male) => (male.thumbnailUrl = poster))).rejects.toThrow(/a poster must be 1024/);
      await expect(withPictures(large, (male) => (male.thumbnailUrl = poster))).rejects.toThrow(/a thumbnail must be 512/);
      const everywhere = (male: { thumbnailUrl: string; keyframeStillUrls?: string[] }) => {
        male.thumbnailUrl = poster;
        male.keyframeStillUrls = male.keyframeStillUrls!.map(() => poster);
      };
      await expect(withPictures(small, everywhere)).rejects.toThrow(/a poster must be 1024/);
      const asKeyframe = (male: { keyframeStillUrls?: string[] }) => (male.keyframeStillUrls![0] = poster);
      await expect(withPictures(small, asKeyframe)).rejects.toThrow(/a poster must be 1024/);
      await expect(withPictures(large, asKeyframe)).resolves.toBeUndefined();
    });

    const places = ["poster", "thumbnail", "keyframe-2", "head-turned-slightly"].map((name) => `/poses/bridge-pose/male/${name}.webp`);
    const text = new TextEncoder().encode("not a picture");
    it.each<[string, (real: Uint8Array) => Uint8Array]>([
      ["text", () => text],
      ["one byte", () => Uint8Array.of(0)],
      ["half of the file", (real) => real.slice(0, real.length / 2)],
      ["nothing", () => new Uint8Array()],
    ])("rejects %s in place of a picture", async (_, broken) => {
      const result = withPictures(Object.fromEntries([...places, "/data/skins/male.jpg"].map((url) => [url, broken(onDisk(url)!)])));
      for (const url of [...places, "/data/skins/male.jpg"]) await expect(result).rejects.toThrow(`${url} cannot be decoded`);
    });

    const drawing = new TextDecoder().decode(onDisk(PLACEHOLDER_STILL));
    it.each<[string, string | Uint8Array, RegExp]>([
      ["text", "not a picture", /placeholder\.svg cannot be decoded/],
      ["nothing", "", /placeholder\.svg cannot be decoded/],
      ["half of the file", drawing.slice(0, drawing.length / 2), /placeholder\.svg cannot be decoded/],
      ["a drawing without its namespace", drawing.replace(/ xmlns="[^"]+"/, ""), /placeholder\.svg cannot be decoded: the root is no svg element/],
      ["a drawing with a lookalike of its namespace", drawing.replace(" xmlns=", " data-xmlns="), /placeholder\.svg cannot be decoded: the root is no svg element/],
      ["a photo", onDisk(poster)!, /placeholder\.svg is webp, but a placeholder must be svg/],
    ])("rejects %s in place of the placeholder, also when no pose has another picture", async (_, content, message) => {
      const files = { [PLACEHOLDER_STILL]: typeof content === "string" ? new TextEncoder().encode(content) : content };
      await expect(checkAssets(poses, [PLACEHOLDER_STILL], reader(files))).rejects.toThrow(message);
      await expect(gate(files)).rejects.toThrow(message);
    });

    it("rejects another format", async () => {
      const png = await picture(1024, "png");
      const result = withPictures(Object.fromEntries(places.map((url) => [url, png])));
      for (const url of places) await expect(result).rejects.toThrow(`${url} is png, but a `);
    });

    it("rejects a picture at an address that names another format", async () => {
      const at = (name: string) => `/poses/bridge-pose/male/${name}.svg`;
      const real = (name: string) => onDisk(`/poses/bridge-pose/male/${name}.webp`);
      const files = { [at("poster")]: real("poster"), [at("thumbnail")]: real("thumbnail"), [at("keyframe-3")]: real("keyframe-3") };
      const result = withPictures(files, (male) => {
        male.posterUrl = at("poster");
        male.thumbnailUrl = at("thumbnail");
        male.keyframeStillUrls![2] = at("keyframe-3");
      });
      for (const url of Object.keys(files)) await expect(result).rejects.toThrow(`${url} is webp, so its address must end in .webp`);

      const still = at("knees-slightly-apart");
      const checked = bridge(({ mistakeVariants }) => (mistakeVariants!["bridge-pose__knees-slightly-apart"]!.male!.stillUrl = still));
      const used = { [still]: real("knees-slightly-apart") };
      await expect(gate(used, reviewed(used, checked), [still])).rejects.toThrow(`${still} is webp, so its address must end in .webp`);
    });

    it("rejects an animated picture", async () => {
      const frames = await sharp(Buffer.alloc(512 * 1024 * 3, Buffer.from([255, 0, 0, 0, 255, 0, 9])), {
        raw: { width: 512, height: 1024, channels: 3, pageHeight: 512 },
      }).webp({ loop: 0 }).toBuffer();
      await expect(withPictures({ [thumbnail]: new Uint8Array(frames) })).rejects.toThrow(/thumbnail.webp is animated/);
    });
  });
});

describe("invalid poses", () => {
  it.each([
    ["a missing field", edited("- **summary**: An upright", "- **note**: An upright"), /unknown field note/],
    ["an unknown category", edited("- **category**: standing", "- **category**: inversion"), /categories/],
    ["an unknown difficulty", edited("- **difficulty**: 1", "- **difficulty**: 4"), /difficulty/],
    ["an unknown caution flag", edited("`knee-load`, `pregnancy-modify`", "`knees`", "childs-pose"), /cautionFlags/],
    ["a repeated id", edited("- **id**: `tabletop`", "- **id**: `cat-cow`"), /two poses have the id cat-cow/],
    ["an unreadable line", edited("  - Locking the knees.", "* Locking the knees."), /cannot read the line/],
    ["a lost pose", edited("Pose count: 36", "Pose count: 37"), /found 36 poses/],
    ["an unknown status", draft("cat-cow").replace("status**: draft", "status**: maybe"), /can only be draft/],
    ["a card without a caution", edited("Caution: Use a wall", "Cue: Use a wall"), /exactly one caution/],
    ["a twist without a pregnancy flag", edited("`twist`, `supine-pregnancy`", "`twist`", "supine-twist"), /pregnancy flag/],
  ])("rejects %s", (_, text, message) => {
    expect(build(text)).toThrow(message);
  });

  it("rejects a link to a pose that is not in Wanda's file", () => {
    expect(build(edited("- **harder**: `warrior-ii`", "- **harder**: `warrior-iii`"))).toThrow(/no pose warrior-iii/);
  });
});

describe("unfinished poses", () => {
  it("leaves out a draft pose and the links to it", () => {
    const built = buildContent(draft("tree-pose"), media);
    expect(built.poses).toHaveLength(35);
    expect(pose("tree-pose", built.poses)).toBeUndefined();
    expect(pose("mountain-pose", built.poses).harder).toEqual(["warrior-ii", "chair-pose"]);
    expect(JSON.stringify(built)).not.toContain("`tree-pose`");
    expect(built.safety.starterDeck).not.toContain("tree-pose");
    expect(built.safety.flows.allowedPoseIds).not.toContain("tree-pose");
    expect(built.safety.flows.allowedTransitions["mountain-pose"]).not.toContain("tree-pose");
  });

  it("accepts a draft that has only an id", () => {
    const start = markdown.indexOf("- **id**: `tree-pose`");
    const end = markdown.indexOf("### Tabletop Pose");
    const stub = `${markdown.slice(0, start)}- **id**: \`tree-pose\`\n- **status**: draft\n\n${markdown.slice(end)}`;
    expect(buildContent(stub, media).poses).toHaveLength(35);
  });
});

describe("excluded content", () => {
  it.each(["headstand", "shoulderstand", "plow-pose", "handstand", "forearm-stand", "full-wheel", "wheel-pose"])(
    "rejects %s as a pose, an easier or harder link, and a modification",
    (id) => {
      expect(build(edited("- **id**: `cat-cow`", `- **id**: \`${id}\``))).toThrow(/is an excluded pose/);
      for (const field of ["easier", "harder"]) {
        expect(build(edited(`- **${field}**: \``, `- **${field}**: \`${id}\`, \``, "childs-pose"))).toThrow(/teaches excluded content/);
      }
      const modified = edited("  - Rest one hand on a stable chair", `  - Try ${id.replaceAll("-", " ")} or rest on a chair`);
      expect(build(modified)).toThrow(/teaches excluded content/);
    },
  );

  it("knows the Sanskrit names, but not lookalikes", () => {
    for (const name of [
      "Śīrṣāsana", "Sālamba Sarvāṅgāsana", "Halāsana", "Adho Mukha Vṛkṣāsana", "Pincha Mayurasana", "Ūrdhva Dhanurāsana",
    ]) {
      expect(findExcluded(name), name).toBeDefined();
    }
    for (const name of [
      "Vṛkṣāsana", "Adho Mukha Śvānāsana", "Cakravākāsana", "Jānu Śīrṣāsana", "Setu Bandha Sarvāṅgāsana",
    ]) {
      expect(findExcluded(name), name).toBeUndefined();
    }
  });

  it.each(["Practice kumbhaka.", "Hold your breath.", "Kapalabhati", "Bhastrika", "Jump back.", "Try hot yoga.", "A deep twist."])(
    "rejects the practice in %j",
    (cue) => {
      expect(build(edited("Keep your chin level and look straight ahead.", cue))).toThrow(/teaches excluded content/);
    },
  );

  it.each([
    "Breathe in, then wait five seconds before breathing out.",
    "Pause your breathing for five seconds.",
    "Take a breath and hold it for five seconds.",
    "Take a breath, count to five, and let it out.",
    "Breathe in for four, hold for four, breathe out for four.",
    "Inhale, count a little, then exhale.",
    "Inhale, wait five seconds before you start breathing normally.",
    "Do not breathe for five seconds.",
  ])("rejects a cue that holds the breath: %s", (cue) => {
    expect(build(edited("Keep your chin level and look straight ahead.", cue))).toThrow(/teaches excluded content.*breath retention/);
  });

  it.each([
    "Inhale, keep breathing normally for five seconds, then exhale.",
    "Inhale, pause here and continue breathing for five seconds, then exhale.",
    "Breathe in for four counts, then breathe out for four counts.",
    "Hold for five breaths.",
    "Do not hold your breath.",
  ])("allows a cue that keeps the breath going: %s", (cue) => {
    expect(build(edited("Keep your chin level and look straight ahead.", cue))).not.toThrow();
  });

  it.each([
    "Do not wait; hold your breath before breathing out.",
    "Do not inhale, count to five, hold your breath, then exhale.",
    "Do not inhale, count to five, then exhale; inhale, count to five, then exhale.",
  ])("rejects a held breath inside a longer negated phrase: %s", (cue) => {
    expect(findExcluded(cue)).toBe("breath retention (kumbhaka)");
  });

  it("allows advice against an excluded practice", () => {
    expect(findExcluded("Step back; do not jump.")).toBeUndefined();
    expect(findExcluded("Do not lift high or hold your breath.")).toBeUndefined();
    expect(findExcluded("Don't stop; jump.")).toBeDefined();
  });

  it("keeps Legs Up the Wall and Garland Pose in the library, but out of flows", () => {
    const unavailable = poses.filter(({ availableInFlows }) => !availableInFlows).map(({ id }) => id);
    expect(unavailable).toEqual(["legs-up-the-wall", "garland-pose"]);
    expect(safety.flows.excludedPoseIds).toEqual(unavailable);
    const allowed = edited("`reclined-figure-four`.", "`reclined-figure-four`, `garland-pose`.");
    expect(build(allowed)).toThrow(/garland-pose must not be used in generated flows/);
    expect(poseSchema.safeParse({ ...pose("garland-pose"), availableInFlows: true }).success).toBe(false);
  });
});

describe("safety content", () => {
  it("has Wanda's disclaimer, rules, and badge texts word for word", () => {
    expect(safety.disclaimer).toHaveLength(3);
    for (const paragraph of safety.disclaimer) expect(markdown).toContain(`> ${paragraph}\n`);
    expect(safety.rules).toHaveLength(11);
    for (const { title, text } of safety.rules) expect(markdown).toContain(`- **${title}:** ${text}\n`);
    expect(Object.keys(safety.cautionFlags)).toEqual([...CAUTION_FLAGS]);
    for (const [flag, badge] of Object.entries(safety.cautionFlags)) expect(markdown).toContain(`| ${flag} | ${badge} |`);
  });

  it("keeps the directives that Wanda wrote as paragraphs", () => {
    const { disclaimerRules, cautionFlagRules, starterDeckRules, flows } = safety;
    expect(disclaimerRules.join()).toContain("before the first practice");
    expect(cautionFlagRules.join()).toContain("even when a user selects a higher modification");
    expect(starterDeckRules.join()).toContain("a generated flow must still follow");
    expect(flows.rules.join()).toContain("If a user's medical status is unknown, do not infer medical clearance.");
    expect(flows.rules.join()).toContain("The safety rules below override the allowed-transitions table.");
    expect(flows.rules.join()).toContain("must also enforce overall phase order");
    for (const rule of [...disclaimerRules, ...cautionFlagRules, ...starterDeckRules, ...flows.rules]) {
      expect(markdown).toContain(`\n${rule}\n`);
    }
    expect(build(edited("### Caution flag vocabulary", "Never skip this.\n\n### Caution flag vocabulary"))).toThrow(/must be a list/);
  });

  it("lists every pose that Wanda's rule excludes", () => {
    const rule = safety.rules.find(({ title }) => title === "Excluded poses")!.text;
    expect(safety.excludedPoses).toHaveLength(6);
    for (const name of safety.excludedPoses) expect(rule).toContain(name);
  });

  it("has the starter deck and flow rules", () => {
    expect(safety.starterDeck).toEqual([
      "mountain-pose", "tabletop", "cat-cow", "tree-pose", "warrior-ii", "easy-pose", "bound-angle", "knees-to-chest",
      "supine-twist", "savasana",
    ]);
    expect(safety.flows.allowedPoseIds).toHaveLength(34);
    expect(safety.flows.sequencingRules).toHaveLength(10);
    for (const { title, text } of safety.flows.sequencingRules) expect(markdown).toContain(`**${title}.** ${text}\n`);
  });

  it("keeps transitions directional and allows Wanda's example sequence", () => {
    const { allowedTransitions } = safety.flows;
    expect(Object.keys(allowedTransitions)).toHaveLength(34);
    expect(allowedTransitions["cobra-pose"]).toEqual(["childs-pose"]);
    expect(allowedTransitions["childs-pose"]).not.toContain("cobra-pose");
    expect(allowedTransitions.savasana).toEqual([]);
    const example = markdown.split("### Example sequence")[1]!.split("## 6.")[0]!;
    const ids = [...example.matchAll(/`(.+?)`/g)].map((match) => match[1]!);
    expect(ids.length).toBeGreaterThan(20);
    ids.slice(1).forEach((id, i) => expect(allowedTransitions[ids[i]!]).toContain(id));
  });

  it.each([
    ["an unknown caution flag", edited("| knee-load |", "| knees |"), /cautionFlags/],
    ["an unknown starter pose", edited("1. `mountain-pose`", "1. `mountain`"), /no pose mountain/],
    ["a transition outside the allowlist", edited("| `childs-pose` | `tabletop` |", "| `childs-pose` | `garland-pose` |"), /not in the flow allowlist/],
    ["a missing transition row", edited("| `childs-pose` | `tabletop` |\n", ""), /no entry for childs-pose/],
    ["a pose without a flow decision", edited("Exclude from auto-generated flows: `legs-up-the-wall`", "Exclude from auto-generated flows: legs"), /if flows may use legs-up-the-wall/],
  ])("rejects %s", (_, text, message) => {
    expect(build(text)).toThrow(message);
  });
});

describe("loader", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });
  const load = async (...responses: Response[]) => {
    const fetch = vi.fn();
    for (const response of responses) fetch.mockResolvedValueOnce(response);
    vi.stubGlobal("fetch", fetch);
    return { fetch, ...(await import("./load")) };
  };

  it("loads and checks each file once", async () => {
    const { fetch, loadPoses, loadSafety } = await load(Response.json(poses), Response.json(safety));
    expect(await loadPoses()).toEqual(poses);
    expect(await loadPoses()).toEqual(poses);
    expect(await loadSafety()).toEqual(safety);
    expect(fetch.mock.calls).toEqual([["/content/poses.json"], ["/content/safety.json"]]);
  });

  it("reports a failed or invalid file, and tries again on the next call", async () => {
    const { loadPoses } = await load(new Response("", { status: 404 }), Response.json([{ id: "x" }]), Response.json(poses));
    await expect(loadPoses()).rejects.toThrow("404");
    await expect(loadPoses()).rejects.toThrow();
    expect(await loadPoses()).toHaveLength(36);
  });
});
