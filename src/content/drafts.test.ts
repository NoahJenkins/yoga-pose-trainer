import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import mediaJson from "../../content/media.json";
import posesFile from "../../content/poses.md?raw";
import { finished } from "../../fixtures/finished";
import { Asset, readClip, type ClipHeader, type RigHeader } from "../vendor/talktofit/player/asset";
import { availableClips, clipRecord, keyframeFrame } from "../viewer/clips";
import { Skin } from "../vendor/talktofit/player/skin";
import { checkClips } from "./clips";
import { ARM_IN_TRUNK, checkMotion, FOLDED, HAND_IN_BODY, lacksMeasure, LIMITS, MEASURES, MOVES, REQUIRED } from "./motion";
import { clipRecords, picturesOf, type Pose } from "./schema";
import { buildContent, checkAssets, type MediaFile } from "./source";

/** The real clips of content/media.json. `npm run check:clips` checks the movement of all of them. */

/** With every pose finished, so that holding one back does not fail these tests. */
const markdown = finished(posesFile);
const FIRST = ["mountain-pose", "childs-pose", "cat-cow", "tabletop", "downward-facing-dog", "warrior-i", "warrior-ii", "chair-pose", "half-forward-fold", "standing-forward-fold", "triangle-pose", "extended-side-angle", "wide-legged-forward-fold", "staff-pose", "easy-pose", "bound-angle", "knees-to-chest", "supine-twist", "savasana", "tree-pose", "low-lunge", "garland-pose", "puppy-pose", "thread-the-needle", "cobra-pose", "bridge-pose", "sphinx-pose", "seated-forward-fold"];
const drafts = buildContent(markdown, mediaJson, { review: true }).poses;
const published = buildContent(markdown, mediaJson).poses;
const bodies = ["male", "female"] as const;

const read = (url: string) => {
  const path = [`public${url}`, `review${url}`].find(existsSync);
  if (!path) return undefined;
  const bytes = new Uint8Array(readFileSync(path));
  return { bytes, hash: createHash("sha256").update(bytes).digest("hex") };
};

describe("the first poses", () => {
  it.each(FIRST)("%s has every clip for the safety review, on both bodies", (id) => {
    const pose = drafts.find((pose) => pose.id === id)!;
    for (const body of bodies) {
      const { mirrored, modifications, mistakes } = availableClips(pose, body, true);
      expect(modifications.length).toBeGreaterThan(0);
      expect(mistakes).toEqual(pose.mistakeVariants);
      expect(mirrored).toBe(["warrior-i", "warrior-ii", "triangle-pose", "extended-side-angle", "supine-twist", "tree-pose", "low-lunge", "thread-the-needle"].includes(id));
      const media = body === "male" ? pose.media : pose.media.female;
      expect(media.clips).toHaveProperty("exit");
      expect(media.keyframeStillUrls).toHaveLength(pose.steps.length);
    }
    expect(() => checkClips([pose], read)).not.toThrow();
    expect(REQUIRED).toHaveProperty(id);
  });

  it("count the sign-off of Codex only for the files of Cat–Cow that it reviewed", async () => {
    type Files = Map<string, Uint8Array<ArrayBuffer>>;
    const gate = (change: (pose: Pose, files: Files) => void) => {
      const pose = structuredClone(published.find(({ id }) => id === "cat-cow")!);
      const pictures = [pose.media, pose.media.female].flatMap(picturesOf);
      const urls = clipRecords(pose).flatMap(({ record }) => [record.animationUrl!, ...(record.stillUrl ? [record.stillUrl] : [])]);
      const files: Files = new Map();
      change(pose, files);
      const changed = (url: string) => {
        const bytes = files.get(url);
        return bytes ? { bytes, hash: createHash("sha256").update(bytes).digest("hex") } : read(url);
      };
      return checkAssets([pose], [...new Set([...urls, ...pictures])], changed);
    };
    await expect(gate(() => {})).resolves.toBeUndefined();
    const refused = /names the reviewer "Codex", but only Claude signs off/;
    await expect(gate(({ media }) => (media.reviewHash = "0".repeat(64)))).rejects.toThrow(refused);
    await expect(gate(({ media }) => (media.female.stillsReviewHash = "0".repeat(64)))).rejects.toThrow(refused);
    // Another file whose hash the record has, with everything else as it was reviewed. `reviewHash` does not cover the clip file.
    for (const body of bodies) {
      const other = (pose: Pose, files: Files, reviewer: string) => {
        const record = clipRecord(pose, body, 0)!;
        const bytes = read(record.animationUrl!)!.bytes.slice();
        bytes[bytes.length - 1]! ^= 1;
        files.set(record.animationUrl!, bytes);
        Object.assign(record, { contentHash: createHash("sha256").update(bytes).digest("hex"), reviewedBy: reviewer });
      };
      await expect(gate((pose, files) => other(pose, files, "Codex"))).rejects.toThrow(refused);
      await expect(gate((pose, files) => other(pose, files, "Claude"))).resolves.toBeUndefined();
    }
  });

  it("reach learners only with an approval", () => {
    for (const pose of published) {
      const source = drafts.find(({ id }) => id === pose.id)!;
      const records = clipRecords(pose);
      clipRecords(source).forEach(({ record }, i) => {
        expect(Boolean(records[i]!.record.animationUrl), pose.id).toBe(record.animationStatus === "approved");
      });
    }
    // No file of a draft is in public/, whose files all ship.
    const onSite = new Set(buildContent(posesFile, mediaJson).poses.map(({ id }) => id));
    const approved = drafts.filter(({ id }) => onSite.has(id)).flatMap(clipRecords).filter(({ record }) => record.animationStatus === "approved");
    const shipped = existsSync("public/data/clips") ? readdirSync("public/data/clips").map((name) => `/data/clips/${name}`) : [];
    expect(shipped.sort()).toEqual(approved.map(({ record }) => record.animationUrl!).sort());
  });

  it("need an own approval for each form and body", () => {
    const media = structuredClone(mediaJson) as unknown as MediaFile;
    // As before any approval.
    for (const records of [media.poses["mountain-pose"], ...Object.entries(media.mistakeVariants).map(([id, record]) => id.startsWith("mountain-pose__") && record)]) {
      for (const record of records ? [records.male!, records.female!] : []) {
        for (const clip of [record, ...("modifications" in record ? record.modifications! : [])]) {
          clip.animationStatus = "pending-review";
          delete clip.reviewedBy;
          if ("stillsReviewedBy" in clip) delete clip.stillsReviewedBy;
        }
      }
    }
    Object.assign(media.poses["mountain-pose"]!.male!, { animationStatus: "approved", reviewedBy: "Claude", stillsReviewedBy: "Claude" });
    const pose = buildContent(markdown, media).poses.find(({ id }) => id === "mountain-pose")!;
    expect(pose.media.animationUrl).toBeDefined();
    expect(availableClips(pose, "male")).toEqual({ mirrored: false, modifications: [], mistakes: [] });
    expect(pose.media.female.animationUrl).toBeUndefined();
    expect(JSON.stringify(pose)).not.toMatch(/__modified|__wrong__|female\/\w+\.webp/);
  });

  const clipOf = (name: string) => readClip(read(`/data/clips/${name}.bin`)!.bytes.buffer);

  it("have no working muscles in a rest pose", () => {
    for (const body of bodies) {
      const muscles = clipOf(`childs-pose-${body}`).header.muscles!;
      expect(muscles.map(({ name, views }) => [name, views])).toEqual(["Lower Back", "Lats", "Glutes"].map((name) => [name, ["stretched"]]));
    }
  });

  describe.each(bodies)("Child's Pose, %s", (body) => {
    it.each(["", "__modified"])("rests the head on two stacked blocks on one thin blanket%s", (form) => {
      const parts = clipOf(`childs-pose${form}-${body}`).header.parts!;
      const [BLANKET, BLOCK] = [0xa6a6a6, 0x8c8c8c];
      const blocks = parts.filter(([, , , color]) => color === BLOCK);
      const [low, high] = blocks.sort((a, b) => a[5]! - b[5]!) as [number[], number[]];
      expect(blocks).toHaveLength(2);
      // The low, wide side: 23 × 15 cm on the floor and 10 cm high. On it, the medium side: 15 cm high.
      expect([low[1], low[2], low[8]! - low[5]!]).toEqual([0.23, 0.15, expect.closeTo(0.1)]);
      expect([high[1], high[2], high[8]! - high[5]!]).toEqual([0.23, 0.1, expect.closeTo(0.15)]);
      expect([high[5], high[4], high[6]]).toEqual([low[8], low[4], low[6]]);
      const below = parts.filter((part) => part[3] === BLANKET && part[6] === low[6]);
      expect(below).toHaveLength(1);
      expect([below[0]![5], below[0]![8]]).toEqual([0, low[5]]);
      expect(low[5]).toBeLessThanOrEqual(0.04);

      const pose = drafts.find(({ id }) => id === "childs-pose")!;
      const media = body === "male" ? pose.media : pose.media.female;
      const { note } = form ? media.modifications![0]! : media;
      for (const words of ["block on its medium side", "second block", "low, wide side", "One thin folded blanket"]) expect(note).toContain(words);
      expect(markdown).not.toContain(note);
    });

    it("has a real blanket between the hips and the heels in the modification", () => {
      const parts = clipOf(`childs-pose__modified-${body}`).header.parts!;
      const between = parts.filter((part) => part[5]! > 0.05 && part[3] === 0xa6a6a6);
      expect(between).toHaveLength(1);
      expect(between[0]![8]! - between[0]![5]!).toBeGreaterThan(0.02);
    });
  });

  it.each(bodies)("mark only the lower ribs and the lower back for ribs pushed forward, %s", (body) => {
    const clip = clipOf(`mountain-pose__wrong__ribs-pushed-forward-${body}`);
    expect(Object.keys(clip.header.layout).sort()).toEqual(["depth", "ribsL", "ribsR", "wrong"]);
    const rig = new Asset<RigHeader>(
      JSON.parse(readFileSync(`public/data/rigs/${clip.header.rig}.json`, "utf8")),
      read(`/data/rigs/${clip.header.rig}.bin`)!.bytes.buffer,
    );
    const skin = new Skin(clipOf(`mountain-pose-${body}`), rig);
    skin.pose(0);
    const { points } = skin;
    const at = (v: number) => [points[3 * v]!, points[3 * v + 1]!, points[3 * v + 2]!] as const;
    const all = Array.from({ length: points.length / 3 }, (_, v) => at(v));
    const height = Math.max(...all.map(([, y]) => y));
    const marked = (["L", "R"] as const).flatMap((side) => [...clip.array(`ribs${side}`, Uint16Array)]).map(at);
    const middle = (Math.min(...marked.map(([, , z]) => z)) + Math.max(...marked.map(([, , z]) => z))) / 2;
    const [front, back] = [marked.filter(([, , z]) => z > middle), marked.filter(([, , z]) => z <= middle)];
    // As shares of the height: the navel is at about 0.60, and the chest starts at about 0.70.
    for (const [points, from, to] of [[front, 0.62, 0.7], [back, 0.56, 0.66]] as const) {
      expect(points.length).toBeGreaterThan(50);
      expect(Math.min(...points.map(([, y]) => y)) / height).toBeGreaterThan(from);
      expect(Math.max(...points.map(([, y]) => y)) / height).toBeLessThan(to);
    }
  });
});

describe("the check of the movement", { timeout: 60_000 }, () => {
  const pose = drafts.find(({ id }) => id === "mountain-pose")!;
  const file = read(pose.media.animationUrl!)!.bytes;
  const open = (change: (header: ClipHeader, matrices: Float32Array) => void = () => {}) => {
    const bytes = file.slice().buffer;
    const { header } = readClip(bytes);
    const start = new DataView(bytes).getUint32(4, true);
    const [offset, size] = header.layout.good!;
    change(header, new Float32Array(bytes, start + offset, size / 4));
    return new Asset(header, bytes, start);
  };
  const { rig: name } = open().header;
  const rigs: Record<string, Asset<RigHeader>> = {};
  /** Kept, because the check sorts all points of a rig once. */
  const rigOf = (name: string) => (rigs[name] ??= new Asset<RigHeader>(
    JSON.parse(readFileSync(`public/data/rigs/${name}.json`, "utf8")),
    read(`/data/rigs/${name}.bin`)!.bytes.buffer,
  ));
  const rig = rigOf(name);
  /**
   * The frames to measure in a test of one problem: the start and the hold, and what the test names. All frames of every clip take
   * seconds, and `npm run check:clips` measures them.
   */
  const some = (hold: number, frames: number[]) => (frame: number) => [0, hold, ...frames].includes(frame);
  const problems = (clip = open(), poseId = pose.id, frames: number[] = []) =>
    checkMotion({ poseId, clip, rig, clips: pose.media.clips! }, some(120, frames)).join("\n");
  /** Moves the body, in metres. `from` is the first of the stored poses to move. */
  const move = (axis: number, by: number, from = 0) =>
    open(({ layout }, matrices) => {
      const size = 12 * rig.header.joints.length;
      const first = from * size * Math.floor(layout.good![1] / 4 / size);
      for (let i = Math.floor(first / size) * size + 4 * axis + 3; i < matrices.length; i += 12) matrices[i]! += by;
    });

  /** Turns the feet about their ankles, so that only the ball or only the heel still touches the floor. */
  const tilt = (degrees: number) =>
    open((_, matrices) => {
      const [sin, cos] = [Math.sin((degrees * Math.PI) / 180), Math.cos((degrees * Math.PI) / 180)];
      const { joints } = rig.header;
      for (const foot of ["footL", "footR"]) {
        for (let i = 12 * joints.indexOf(foot); i < matrices.length; i += 12 * joints.length) {
          // The ankle is 8.5 cm above the floor and 6.6 cm behind the middle, and it stays about there.
          for (let column = 0; column < 4; column++) {
            const [y, z] = [matrices[i + 4 + column]!, matrices[i + 8 + column]!];
            const [up, front] = column === 3 ? [0.085, -0.066] : [0, 0];
            matrices[i + 4 + column] = up + cos * (y - up) - sin * (z - front);
            matrices[i + 8 + column] = front + sin * (y - up) + cos * (z - front);
          }
        }
      }
    });
  const changed = (part: number[], values: Record<number, number>) => part.map((value, i) => values[i] ?? value);
  /** Child's Pose, with a change to its header or arrays. */
  const childs = (change: (header: ClipHeader, clip: Asset<ClipHeader>, rig: Asset<RigHeader>) => void, body: "male" | "female" = "male", frames: number[] = []) => {
    const { media } = drafts.find(({ id }) => id === "childs-pose")!;
    const record = body === "male" ? media : media.female;
    const clip = readClip(read(record.animationUrl!)!.bytes.slice().buffer);
    const rig = rigOf(clip.header.rig);
    change(clip.header, clip, rig);
    return checkMotion({ poseId: "childs-pose", clip, rig, clips: record.clips! }, some(240, frames)).join("\n");
  };
  /** Turns a joint about a place on the body at rest, as in a nod: more degrees bring its upper side forward. */
  const turn = (matrices: Float32Array, joints: string[], joint: string, [x, y, z]: [number, number, number], degrees: number) => {
    const [sin, cos] = [Math.sin((degrees * Math.PI) / 180), Math.cos((degrees * Math.PI) / 180)];
    for (let i = 12 * joints.indexOf(joint); i < matrices.length; i += 12 * joints.length) {
      const centre = (row: number) => matrices[i + 4 * row]! * x + matrices[i + 4 * row + 1]! * y + matrices[i + 4 * row + 2]! * z + matrices[i + 4 * row + 3]!;
      const [up, front] = [centre(1), centre(2)];
      for (let c = 0; c < 4; c++) {
        const [v, w] = [matrices[i + 4 + c]! - (c === 3 ? up : 0), matrices[i + 8 + c]! - (c === 3 ? front : 0)];
        matrices[i + 4 + c] = cos * v - sin * w + (c === 3 ? up : 0);
        matrices[i + 8 + c] = sin * v + cos * w + (c === 3 ? front : 0);
      }
    }
  };
  /** Lifts the ankles of a figure that kneels, by a turn of the shins about the knees of the male body. */
  const liftShins = (degrees: number) => childs((_, clip, rig) => {
    for (const [side, x] of [["L", -0.126], ["R", 0.126]] as const) turn(clip.floats("good"), rig.header.joints, `shin${side}`, [x, 0.53, -0.045], degrees);
  });
  /** A wrong form, with some joints moved along an axis (0 to the side, 1 up, 2 forward), in metres. */
  const wrongForm = (index: number, moved = /^$/, axis = 0, by = 0, leanBack = 0) => {
    const { id, male } = pose.mistakeVariants[index]!;
    const wrong = readClip(read(male.animationUrl!)!.bytes.slice().buffer);
    const { joints } = rig.header;
    const matrices = wrong.floats("wrong");
    joints.forEach((joint, j) => {
      if (moved.test(joint)) for (let i = 12 * j + 4 * axis + 3; i < matrices.length; i += 12 * joints.length) matrices[i]! += by;
    });
    // About the waist of the male body.
    turn(matrices, joints, "chest", [0, 1.1, -0.02], -leanBack);
    return checkMotion({ poseId: pose.id, clip: open(), rig, clips: pose.media.clips!, wrong, wrongId: id }, some(120, [])).join("\n");
  };
  const withClips = (clips: object) =>
    checkMotion({ poseId: pose.id, clip: open(), rig, clips: { ...pose.media.clips!, ...clips } }, some(120, [])).join("\n");
  /** Where the hands slide past the blanket under the blocks. */
  const HANDS = Array.from({ length: 12 }, (_, i) => 180 + 2 * i);
  /** All joints but those of the legs. */
  const UPPER_BODY = /^(?!pelvis|thigh|shin|foot)/;
  /** Takes the support of some parts away, outside of the hold. */
  const unsupport = (parts: RegExp, [first, last] = [0, Infinity]) => (header: ClipHeader) => {
    const [start, end] = header.segments!.hold;
    for (const contact of header.contacts!) {
      if (!parts.test(contact[0])) continue;
      const frames = contact[3].flatMap(([from, to]) => Array.from({ length: to - from + 1 }, (_, i) => from + i));
      contact[3] = frames.filter((frame) => (frame >= start && frame <= end) || frame < first || frame > last).map((frame) => [frame, frame]);
    }
  };

  it("measures the skin in every frame, unless a test asks for less", () => {
    const pose_ = vi.spyOn(Skin.prototype, "pose");
    checkMotion({ poseId: pose.id, clip: open(), rig, clips: pose.media.clips! });
    expect(new Set(pose_.mock.calls.map(([frame]) => frame)).size).toBe(361);
    pose_.mockRestore();
  });

  it("accepts the clips as they are", () => {
    expect(problems()).toBe("");
    expect(childs(() => {})).toBe("");
    expect(wrongForm(0)).toBe("");
    expect(wrongForm(1)).toBe("");
  });

  describe("a leg that folds", () => {
    afterEach(() => vi.restoreAllMocks());
    // `npm run check:clips` shows that no clip has this problem with the player as it is.
    it.each(bodies)("needs the thigh and calf that flatten in the player, %s", (body) => {
      vi.spyOn(Skin.prototype as unknown as { press: () => void }, "press").mockImplementation(() => {});
      expect(childs(() => {}, body)).toMatch(/a thigh goes into its own calf at frame \d+ \([3-9]\d\.\d mm, limit 12\.0 mm\)/);
    });
  });

  /** A form of another pose: "" for the correct one, "modified", or the id of a wrong form. `change` gets the clip of that form. */
  const formOf = (poseId: string, form = "", change: (header: ClipHeader, clip: Asset<ClipHeader>, joints: string[]) => void = () => {}, frames: number[] = [], body: "male" | "female" = "male") => {
    const { media: male, mistakeVariants } = drafts.find(({ id }) => id === poseId)!;
    const media = body === "male" ? male : male.female;
    const load = (url: string) => readClip(read(url)!.bytes.slice().buffer);
    const variant = mistakeVariants.find(({ id }) => id === form);
    const record = form === "modified" ? media.modifications![0]! : media;
    const [clip, wrong] = [load(record.animationUrl!), variant && load(variant[body].animationUrl!)];
    const rig = rigOf(clip.header.rig);
    change((wrong ?? clip).header, wrong ?? clip, rig.header.joints);
    const { hold } = record.clips!;
    return checkMotion(
      { poseId, clip, rig, clips: record.clips!, wrong, wrongId: variant?.id, modified: form === "modified" },
      some(hold.startFrame, [hold.endFrame, ...frames]),
    ).join("\n");
  };
  const NEW = ["cat-cow", "tabletop", "downward-facing-dog", "warrior-i", "warrior-ii", "chair-pose", "half-forward-fold", "standing-forward-fold", "triangle-pose", "extended-side-angle", "wide-legged-forward-fold", "staff-pose", "easy-pose", "bound-angle", "knees-to-chest", "supine-twist", "savasana", "tree-pose", "low-lunge", "garland-pose", "puppy-pose", "thread-the-needle", "cobra-pose", "bridge-pose", "sphinx-pose", "seated-forward-fold"];
  const forms = NEW.flatMap((id) => ["", "modified", ...drafts.find((pose) => pose.id === id)!.mistakeVariants.map((variant) => variant.id)].map((form) => [id, form] as const));

  it.each(forms)("accepts %s %s as it is", (id, form) => expect(formOf(id, form)).toBe(""));

  it("compares every number of Wanda with what the solver measured", () => {
    for (const [id, form] of forms) {
      const wanted = MEASURES[form === "modified" ? `${id}__modified` : form || id] ?? [];
      for (const { what, from, to, text, more } of wanted) {
        const set = (value: (now: number) => number[] | undefined) =>
          formOf(id, form, (header) => {
            const measured = header.measured as unknown as Record<string, number[] | undefined>;
            measured[what] = value(measured[what]![0]!);
          });
        // More than the whole range away from a number inside it.
        const off = 1.5 * (to - from);
        expect(set((now) => [now - off, now - off]), `${form || id} ${what}`).toContain(text);
        expect(set((now) => [now + off, now + off]), `${form || id} ${what}`).toContain(text);
        expect(set(() => undefined), `${form || id} ${what}${more ? " more" : ""}`).toContain(`does not say its ${what}`);
      }
    }
  });

  it.each(bodies)("compares a wrong form with the correct form only when both breathe together, %s", (body) => {
    // The least and the most of the hold stay as they are, but one form breathes in while the other breathes out.
    const against = formOf("downward-facing-dog", "downward-facing-dog__weight-shifted-toward-hands", (header, clip) => {
      const depth = clip.floats("depth");
      const [start, end] = header.segments!.hold;
      const held = depth.slice(start, end + 1);
      const half = (end - start) / 2;
      held.forEach((_, i) => (depth[start + i] = held[(i + half) % (end - start)]!));
    }, [360], body);
    expect(against).toMatch(/does not breathe together with the correct form at frame \d+ \(\d+\.\d mm, limit 1\.5 mm\)/);
    expect(against).not.toContain("is not what Wanda wrote");

    // Also for less than half a second, between two frames of a coarse look: the chest is where it is at the other end of the breath.
    const short = formOf("downward-facing-dog", "downward-facing-dog__weight-shifted-toward-hands", (header, clip) => {
      const depth = clip.floats("depth");
      const [start, end] = header.segments!.hold;
      depth.fill(depth[start + (end - start) / 2]!, start + 1, start + 15);
    }, [], body);
    expect(short).toMatch(/does not breathe together with the correct form at frame 24\d/);
  });

  describe("a foot that steps", () => {
    const FEET = /^(heel|ball)/;
    it.each<[string, () => string, RegExp]>([
      ["leaves the floor together with the other foot", () => formOf("warrior-ii", "", unsupport(FEET, [30, 60])), /both feet are in the air at frame 3\d/],
      ["is said to be in the air while it stands", () => formOf("warrior-ii", "", unsupport(/^ballL/, [2, 20])), /ballL rests on nothing and does not move/],
      ["does not come back for the hold", () => formOf("warrior-ii", "", (header) => (header.contacts = header.contacts!.filter(([part]) => part !== "heelR"))), /heelR must support the body/],
      [
        "drags over the floor",
        () =>
          formOf("warrior-ii", "", (_, clip, joints) => {
            const matrices = clip.floats("good");
            for (const foot of ["footL", "footR"]) {
              const heights: number[] = [];
              for (let i = 12 * joints.indexOf(foot) + 7; i < matrices.length; i += 12 * joints.length) heights.push(i);
              const low = Math.min(...heights.map((i) => matrices[i]!));
              for (const i of heights) matrices[i] = low;
            }
          }),
        /(heel|ball)[LR] drags over the floor in a step/,
      ],
      ["does not round the whole back in Cat", () => formOf("cat-cow", "", (header) => Object.assign(header.measured!, { rounded: [-0.005, -0.005] })), /the whole back rounds upward in Cat/],
      ["takes the shoulders behind the wrists in Cat", () => formOf("cat-cow", "", (header) => Object.assign(header.measured!, { handsAhead: [-0.02, 0.11] })), /the shoulders stay over the wrists/],
      [
        "drags a hand over the floor on the way out",
        () =>
          formOf("tabletop", "", (header, clip, joints) => {
            const matrices = clip.floats("good");
            const heights: number[] = [];
            for (let i = 12 * joints.indexOf("gripL") + 7; i < matrices.length; i += 12 * joints.length) heights.push(i);
            const low = Math.min(...heights.map((i) => matrices[i]!));
            for (const i of heights) matrices[i] = low;
            expect(header.contacts!.filter(([part]) => part === "handL")).toHaveLength(1);
          }, Array.from({ length: 40 }, (_, i) => 440 + i)),
        /handL slides at frame 4\d\d/,
      ],
      ["lets go of the floor in the hold", () => formOf("downward-facing-dog", "", (header) => header.contacts!.forEach((contact) => /^ballL/.test(contact[0]) && (contact[3] = contact[3].map(([from]) => [from, from])))), /ballL must support the body/],
    ])("is wrong when it %s", (_, result, message) => expect(result()).toMatch(message));
  });

  describe("a chair that stands ready", () => {
    const away = (x: number, z: number) => (header: ClipHeader) => {
      header.parts = header.parts!.map((part) => part.map((value, i) => value + ([4, 7].includes(i) ? x : [6, 9].includes(i) ? z : 0)));
    };
    it.each<[string, () => string, RegExp]>([
      ["is too far back", () => formOf("chair-pose", "", away(0, -0.2)), /the hips are not above a prop that stands ready/],
      ["stands to the side", () => formOf("chair-pose", "", away(0.4, 0)), /the hips are not above a prop that stands ready/],
      ["is missing", () => formOf("chair-pose", "", (header) => (header.parts = [])), /the hips are not above a prop that stands ready \(0%\)/],
      ["does not excuse a wall that no hand touches", () => formOf("chair-pose", "modified", (header) => (header.contacts = header.contacts!.filter(([part]) => part !== "handR"))), /handR must support the body/],
      ["does not excuse a heel that lifts in another form", () => formOf("chair-pose", "chair-pose__ribs-flaring", (header) => header.contacts!.forEach((contact) => contact[0] === "heelL" && (contact[3] = [[0, 60], [460, 480]]))), /heelL must support the body/],
    ])("is wrong when it %s", (_, result, message) => expect(result()).toMatch(message));
  });

  it.each(bodies)("needs the belly and thighs that flatten in the player, %s", (body) => {
    expect(formOf("standing-forward-fold", "", () => {}, [], body)).toBe("");
    expect(formOf("standing-forward-fold", "", (header) => delete header.softHips, [], body)).toMatch(/the belly goes into a thigh at frame \d+ \([3-9]\d\.\d mm, limit 12\.0 mm\)/);
  });

  it("counts the back of a chair with its seat, and refuses a chair that nothing touches", () => {
    const pose = drafts.find(({ id }) => id === "half-forward-fold")!;
    const { parts, props } = readClip(read(clipRecord(pose, "male", "default")!.animationUrl!)!.bytes.buffer).header;
    expect(parts!.length).toBeGreaterThan(1);
    expect(formOf("half-forward-fold", "modified", (header) => Object.assign(header, { parts, props }))).toMatch(/the pose does not use a prop/);
  });

  it.each(bodies)("shows the breath that Wanda names at each keyframe of Cat–Cow, %s", (body) => {
    const pose = drafts.find(({ id }) => id === "cat-cow")!;
    const record = clipRecord(pose, body, "default")!;
    const { breath } = readClip(read(record.animationUrl!)!.bytes.buffer).header;
    const at = (frame: number) => breath!.filter(([from]) => from <= frame).at(-1)![1];
    expect(pose.steps.slice(1).map((step) => /\((inhale|exhale)\)/.exec(step)![1])).toEqual(["inhale", "exhale", "inhale"]);
    expect(pose.steps.map((_, i) => at(keyframeFrame(pose, record, i))).slice(1)).toEqual(["inhale", "exhale", "inhale"]);
  });

  it("wants the wall close behind the easier version of Extended Side Angle", () => {
    const wall = (by: number) => (header: ClipHeader) => header.parts!.forEach((part) => [6, 9].forEach((at) => ((part as number[])[at]! -= by)));
    expect(formOf("extended-side-angle", "modified", wall(0))).toBe("");
    expect(formOf("extended-side-angle", "modified", wall(0.05))).toMatch(/the pose does not use a prop \(wall\)/);
  });

  it("wants a rounded lower back to lose most of its hollow, and a good one to keep it", () => {
    const hollow = (by: number) => (header: ClipHeader) => Object.assign(header.measured!, { hollow: [by, by] });
    expect(formOf("staff-pose", "staff-pose__lower-back-rounded", hollow(0.046))).toMatch(/the lower back has lost most of its natural hollow/);
    expect(formOf("staff-pose", "", hollow(0.01))).toMatch(/the lower back keeps its natural hollow/);
  });

  it("wants a seated figure to rest on its blanket", () => {
    const blanket = (by: number) => (header: ClipHeader) => {
      (header.parts![0] as number[])[8]! += by;
      header.contacts!.filter(([part]) => part === "seat").forEach((contact) => (contact[2] = Number((Number(contact[2]) + by).toFixed(4))));
    };
    expect(formOf("staff-pose", "", blanket(0))).toBe("");
    expect(formOf("staff-pose", "", blanket(-0.02))).toMatch(/seat floats above its support/);
    expect(formOf("staff-pose", "", blanket(0.02))).toMatch(/seat sinks into its support/);
    expect(formOf("staff-pose", "", (header) => (header.contacts = header.contacts!.filter(([part]) => part !== "seat")))).toMatch(/seat must support the body/);
  });

  it("compares the place of the seat where it rests, not at the lower skin of crossed thighs", () => {
    // The last of the 12 numbers of a joint moves it forward.
    const slid = (by: number) => (_: ClipHeader, clip: Asset<ClipHeader>) => {
      const matrices = clip.floats("wrong");
      for (let at = 11; at < matrices.length; at += 12) matrices[at]! += by;
    };
    expect(formOf("easy-pose", "easy-pose__slightly-slumped", slid(0))).toBe("");
    expect(formOf("easy-pose", "easy-pose__slightly-slumped", slid(0.008))).toMatch(/seat is not where it is in the correct form/);
  });

  it.each(bodies)("lets crossed legs touch, but not go into each other, %s", (body) => {
    // The rear leg goes back, so that its foot goes into the front leg.
    const back = (by: number) => (_: ClipHeader, clip: Asset<ClipHeader>, joints: string[]) => {
      const matrices = clip.floats("good");
      for (const joint of ["shinL", "footL"]) for (let i = 12 * joints.indexOf(joint) + 11; i < matrices.length; i += 12 * joints.length) matrices[i]! -= by;
    };
    expect(formOf("easy-pose", "", back(0), [], body)).toBe("");
    expect(formOf("easy-pose", "", back(0.02), [], body)).toMatch(/one crossed leg goes into the other/);
  });

  it("wants each thigh well inside its block in Bound Angle, not on the edge", () => {
    // Both blocks go back, so that the thighs rest near their front edge.
    const behind = (by: number) => (header: ClipHeader) => header.parts!.slice(1).forEach((part) => [6, 9].forEach((at) => ((part as number[])[at]! -= by)));
    expect(formOf("bound-angle", "", behind(0))).toBe("");
    expect(formOf("bound-angle", "", behind(0.02))).toMatch(/thighL rests on the edge of its block/);
  });

  it("wants the feet to stay in the hold of Bound Angle, though they slide on the way in", () => {
    // The foot goes forward and back from one stored pose to the next, 10 cm each time.
    const slide = (_: ClipHeader, clip: Asset<ClipHeader>, joints: string[]) => {
      const matrices = clip.floats("good");
      for (let i = 12 * joints.indexOf("footL") + 11; i < matrices.length; i += 24 * joints.length) matrices[i]! += 0.1;
    };
    const frames = (from: number) => Array.from({ length: 40 }, (_, i) => from + i);
    expect(formOf("bound-angle", "", slide, frames(200))).toMatch(/footL slides/);
    expect(formOf("bound-angle", "", slide, frames(90))).not.toMatch(/footL slides/);
  });

  it.each(["pelvis", "back", "head"])("wants the %s of a figure on its back to rest in every frame", (part) => {
    const lifted = (header: ClipHeader) => header.contacts!.filter(([name]) => name === part).forEach((contact) => (contact[3] = [[0, 299], [301, 600]]));
    expect(formOf("knees-to-chest", "", lifted)).toMatch(new RegExp(`${part} must support the body, but does not at frame 300`));
  });

  it("finds a figure that slides on its back, though the skin at its shoulder blades moves with the arms", () => {
    // The chest goes towards the head and back from one stored pose to the next, 10 cm each time.
    const slide = (_: ClipHeader, clip: Asset<ClipHeader>, joints: string[]) => {
      const matrices = clip.floats("good");
      for (let i = 12 * joints.indexOf("chest") + 11; i < matrices.length; i += 24 * joints.length) matrices[i]! += 0.1;
    };
    expect(formOf("knees-to-chest", "", slide, Array.from({ length: 40 }, (_, i) => 90 + i))).toMatch(/back slides/);
  });

  it.each(bodies)("finds arms that go through the legs in the change to Hands on knees, %s", (body) => {
    const wrong = "knees-to-chest__hands-on-knees";
    expect(formOf("knees-to-chest", wrong, () => {}, [], body)).toBe("");
    expect(formOf("knees-to-chest", wrong, (header) => (header.armsSwing = true), [], body)).toMatch(/a hand or forearm goes into the body in the change to the wrong form/);
  });

  it("finds arms that snap in the last frame of the exit", () => {
    const snap = (by: number) => (_: ClipHeader, clip: Asset<ClipHeader>, joints: string[]) => {
      const matrices = clip.floats("good");
      matrices[matrices.length - 12 * (joints.length - joints.indexOf("fore1L")) + 7]! += by;
    };
    expect(formOf("supine-twist", "", snap(0))).toBe("");
    expect(formOf("supine-twist", "", snap(0.1))).toMatch(/the exit ends with a jump/);
  });

  it("finds a pelvis that slides in Supine Spinal Twist, though it may roll over the mat on the way in", () => {
    // The pelvis goes along the mat and back from one stored pose to the next, 10 cm each time.
    const slide = (by: number) => (_: ClipHeader, clip: Asset<ClipHeader>, joints: string[]) => {
      const matrices = clip.floats("good");
      for (let i = 12 * joints.indexOf("pelvis") + 11; i < matrices.length; i += 24 * joints.length) matrices[i]! += by;
    };
    const turning = Array.from({ length: 60 }, (_, i) => 180 + i);
    expect(formOf("supine-twist", "", slide(0), turning)).toBe("");
    expect(formOf("supine-twist", "", slide(0.1), turning)).toMatch(/pelvis slides/);
  });

  it("wants the shin on the bolster and both arms on the mat during the hold of Supine Spinal Twist", () => {
    for (const part of ["shinL", "handL", "handR"]) {
      const without = (header: ClipHeader) => (header.contacts = header.contacts!.filter(([name]) => name !== part));
      expect(formOf("supine-twist", "", without)).toMatch(new RegExp(`${part} must support the body`));
    }
  });

  it("wants a bolster that lies down to lie on its blankets, not in the air", () => {
    // The blankets get lower, so that the round bolster floats above them.
    const lower = (by: number) => (header: ClipHeader) => header.parts!.filter((part) => (part as number[])[0] === 1 && (part as number[])[8]! > 0.1).forEach((part) => ((part as number[])[8]! -= by));
    expect(formOf("supine-twist", "", lower(0))).toBe("");
    expect(formOf("supine-twist", "", lower(0.03))).toMatch(/a prop hangs in the air/);
  });

  it.each(bodies)("wants the sole of Tree Pose on the calf, not beside it or in it, %s", (body) => {
    // The raised foot goes away from the standing leg, or into it below 0.
    const aside = (by: number) => (_: ClipHeader, clip: Asset<ClipHeader>, joints: string[]) => {
      const matrices = clip.floats("good");
      for (let i = 12 * joints.indexOf("footL") + 3; i < matrices.length; i += 12 * joints.length) matrices[i]! -= by;
    };
    expect(formOf("tree-pose", "", aside(0), [], body)).toBe("");
    expect(formOf("tree-pose", "", aside(0.02), [], body)).toMatch(/footL floats above its support/);
    expect(formOf("tree-pose", "", aside(-0.01), [], body)).toMatch(/footL sinks into its support/);
  });

  it("wants the raised foot of Tree Pose below the knee, and the other foot on the floor in every frame", () => {
    expect(formOf("tree-pose", "", (header) => ((header.measured as unknown as Record<string, number[]>).footBelow = [0.01, 0.01]))).toMatch(/below the knee of the standing leg, never on it/);
    for (const part of ["heelR", "ballR", "footL"]) {
      const without = (header: ClipHeader) => (header.contacts = header.contacts!.filter(([name]) => name !== part));
      expect(formOf("tree-pose", "", without)).toMatch(new RegExp(`${part} must support the body`));
    }
  });

  it.each(bodies)("wants the knee of No knee padding on the bare floor, with the blanket gone, %s", (body) => {
    const wrong = "low-lunge__no-knee-padding";
    expect(formOf("low-lunge", wrong, () => {}, [], body)).toBe("");
    expect(formOf("low-lunge", wrong, (header) => delete header.bare, [], body)).toMatch(/goes into a prop/);
  });

  it("wants the front foot and the back leg of Low Lunge to rest in the hold, and one hand on the chair of the modification", () => {
    for (const [form, parts] of [["", ["kneeR", "shinR", "footR", "heelL", "ballL"]], ["modified", ["handR"]]] as const) {
      for (const part of parts) {
        const without = (header: ClipHeader) => (header.contacts = header.contacts!.filter(([name]) => name !== part));
        expect(formOf("low-lunge", form, without)).toMatch(new RegExp(`${part} must support the body`));
      }
    }
  });

  it("finds hands that sink into their blocks while the foot steps between them", () => {
    const lower = (by: number) => (_: ClipHeader, clip: Asset<ClipHeader>, joints: string[]) => {
      const matrices = clip.floats("good");
      for (let i = 12 * joints.indexOf("gripL") + 7; i < matrices.length; i += 12 * joints.length) matrices[i]! -= by;
    };
    expect(formOf("low-lunge", "", lower(0), [150])).toBe("");
    expect(formOf("low-lunge", "", lower(0.02), [150])).toMatch(/handL sinks into its support/);
  });

  it("finds a front leg that goes through the upper arm, as in the first version of Low Lunge", () => {
    // The thigh and the shin go outward.
    const out = (by: number) => (_: ClipHeader, clip: Asset<ClipHeader>, joints: string[]) => {
      const matrices = clip.floats("good");
      for (const name of ["thighL", "shinL"]) for (let i = 12 * joints.indexOf(name) + 3; i < matrices.length; i += 12 * joints.length) matrices[i]! -= by;
    };
    expect(formOf("low-lunge", "", out(0.1), [165])).toMatch(/an upper arm goes into a leg/);
  });

  it.each(bodies)("finds fingers in the front thigh of Low Lunge, as in the second version, %s", (body) => {
    // The hand on the hip goes down and forward along the thigh, and into it.
    const into = (by: number) => (_: ClipHeader, clip: Asset<ClipHeader>, joints: string[]) => {
      const matrices = clip.floats("good");
      for (let i = 12 * joints.indexOf("gripL"); i < matrices.length; i += 12 * joints.length) {
        matrices[i + 3]! += by / 2;
        matrices[i + 7]! -= by;
        matrices[i + 11]! += by / 2;
      }
    };
    expect(formOf("low-lunge", "", into(0), [400], body)).toBe("");
    expect(formOf("low-lunge", "", into(0.06), [400], body)).toMatch(/a hand goes into a leg/);
  });

  it("wants every part of the body to rest during the hold of Corpse Pose", () => {
    for (const part of ["pelvis", "back", "head", "footL", "footR", "handL", "handR"]) {
      const without = (header: ClipHeader) => (header.contacts = header.contacts!.filter(([name]) => name !== part));
      expect(formOf("savasana", "", without)).toMatch(new RegExp(`${part} must support the body`));
    }
  });

  it("wants the bolster of Corpse Pose under the knees, where it touches them", () => {
    const ahead = (by: number) => (header: ClipHeader) => [6, 9].forEach((at) => ((header.parts!.at(-1) as number[])[at]! += by));
    expect(formOf("savasana", "modified", ahead(0))).toBe("");
    expect(formOf("savasana", "modified", ahead(0.15))).toMatch(/the pose does not use a prop|goes into a prop/);
  });

  it("wants both sitting bones on the seat, not only one", () => {
    // The blanket goes to the side, so that only the left half of the seat is over it.
    const aside = (by: number) => (header: ClipHeader) => [4, 7].forEach((at) => ((header.parts![0] as number[])[at]! += by));
    expect(formOf("easy-pose", "", aside(0))).toBe("");
    expect(formOf("easy-pose", "", aside(0.2))).toMatch(/the right sitting bone is not over its support/);
    expect(formOf("staff-pose", "", aside(-0.2))).toMatch(/the left sitting bone is not over its support/);
  });

  it.each(bodies)("wants both sitting bones on the chair of Garland Pose too, and the weight over the feet until then, %s", (body) => {
    const aside = (by: number) => (header: ClipHeader) => header.parts!.forEach((part) => [4, 7].forEach((at) => ((part as number[])[at]! += by)));
    expect(formOf("garland-pose", "", aside(0), [165, 185, 425], body)).toBe("");
    expect(formOf("garland-pose", "", aside(0.2), [165], body)).toMatch(/the right sitting bone is not over its support while the trunk leans/);
    const back = (header: ClipHeader) => void Object.assign(header.measured!, { beforeHeels: [-0.01, 0.15] });
    expect(formOf("garland-pose", "", back, [], body)).toMatch(/the weight is over the feet/);
  });

  it.each(bodies)("finds forearms in the thighs of Garland Pose, as in its first version, %s", (body) => {
    const lower = (by: number) => (_: ClipHeader, clip: Asset<ClipHeader>, joints: string[]) => {
      const matrices = clip.floats("good");
      joints.forEach((name, joint) => {
        if (/^(fore\d?|grip.*|carp)[LR]$/.test(name)) for (let i = 12 * joint + 7; i < matrices.length; i += 12 * joints.length) matrices[i]! -= by;
      });
    };
    expect(formOf("garland-pose", "", lower(0), [162], body)).toBe("");
    expect(formOf("garland-pose", "", lower(0.1), [162], body)).toMatch(/a hand or forearm goes into the body at frame 162/);
  });

  it.each(["", "modified"])("wants the forearms to rest in the hold of Puppy Pose %s", (form) => {
    const raise = (by: number) => (_: ClipHeader, clip: Asset<ClipHeader>, joints: string[]) => {
      const matrices = clip.floats("good");
      joints.forEach((name, joint) => {
        if (/^fore\d?[LR]$/.test(name)) for (let i = 12 * joint + 7; i < matrices.length; i += 12 * joints.length) matrices[i]! += by;
      });
    };
    expect(formOf("puppy-pose", form, raise(0))).toBe("");
    expect(formOf("puppy-pose", form, raise(0.03))).toMatch(/foreL floats above its support/);
  });

  it("wants the shoulder of Thread the Needle to rest on its blanket in the hold, and not in the easier version", () => {
    const raise = (by: number) => (_: ClipHeader, clip: Asset<ClipHeader>, joints: string[]) => {
      const matrices = clip.floats("good");
      for (let i = 12 * joints.indexOf("upperL") + 7; i < matrices.length; i += 12 * joints.length) matrices[i]! += by;
    };
    expect(formOf("thread-the-needle", "", raise(0.03))).toMatch(/upperL floats above its support/);
    expect(formOf("thread-the-needle", "modified", raise(0.005))).not.toMatch(/upperL/);
  });

  it("wants Cobra to lie on the floor below its chest, and its forehead on the blanket before and after the hold", () => {
    for (const part of ["pelvis", "thighL", "thighR", "footL", "handR"]) {
      const without = (header: ClipHeader) => (header.contacts = header.contacts!.filter(([name]) => name !== part));
      expect(formOf("cobra-pose", "", without)).toMatch(new RegExp(`${part} must support the body`));
    }
    for (const part of ["back", "head"]) {
      const without = (header: ClipHeader) => (header.contacts = header.contacts!.filter(([name]) => name !== part));
      expect(formOf("cobra-pose", "", without)).toMatch(new RegExp(`${part} must support the body, but does not at frame 0`));
    }
    const ahead = (by: number) => (header: ClipHeader) => [6, 9].forEach((at) => ((header.parts![0] as number[])[at]! += by));
    expect(formOf("cobra-pose", "", ahead(0), [0])).toBe("");
    expect(formOf("cobra-pose", "", ahead(0.3), [0])).toMatch(/head floats above its support/);
    const raise = (_: ClipHeader, clip: Asset<ClipHeader>, joints: string[]) => {
      const matrices = clip.floats("good");
      joints.forEach((name, joint) => {
        if (/^(thigh|shin)/.test(name)) for (let i = 12 * joint + 7; i < matrices.length; i += 12 * joints.length) matrices[i]! += 0.03;
      });
    };
    expect(formOf("cobra-pose", "", raise)).toMatch(/thigh[LR] floats above its support/);
  });

  it("wants the strap of Seated Forward Fold in both hands, around both feet, in one piece, and out of the body", () => {
    /** Moves the ends of some pieces of the strap. Each piece has both of its ends, as x, y, and z. */
    const move = (pick: (piece: number, pieces: number) => boolean, [x, y, z]: [number, number, number], form = "good") => (header: ClipHeader, clip: Asset<ClipHeader>) => {
      const pieces = header.parts!.filter((part) => part.length === 4).length;
      const ends = clip.floats(`${form}Parts`);
      ends.forEach((_, i) => {
        if (pick(Math.floor(i / 6) % pieces, pieces)) ends[i]! += [x, y, z][i % 3]!;
      });
    };
    const all = () => true;
    /** The last ten pieces are the band around the soles. */
    const band = (piece: number, pieces: number) => piece >= pieces - 10;
    expect(formOf("seated-forward-fold", "", move(all, [0, 0.1, 0]))).toMatch(/hand[LR] does not hold the strap/);
    expect(formOf("seated-forward-fold", "", move(all, [0, 0, 0.03]))).toMatch(/the strap is not around foot[LR]/);
    expect(formOf("seated-forward-fold", "", move(all, [0, 0, -0.03]))).toMatch(/the strap goes into the body/);
    expect(formOf("seated-forward-fold", "", move(all, [0, -0.1, 0]))).toMatch(/the strap goes into the floor/);
    expect(formOf("seated-forward-fold", "", move(band, [0, 0, 0.004]))).toMatch(/the strap is not in one piece/);
    // Only in the second half of the way, so its length changes.
    const stretch = (_: ClipHeader, clip: Asset<ClipHeader>) => {
      const ends = clip.floats("goodParts");
      for (let i = ends.length / 2; i < ends.length; i++) if (i % 6 === 1) ends[i]! -= 0.01;
    };
    expect(formOf("seated-forward-fold", "", stretch, [0])).toMatch(/the strap gets longer or shorter/);
  });

  it("wants the forearms of Sphinx on the floor during the hold, and one hand while the other steps", () => {
    for (const part of ["foreL", "foreR", "handL", "pelvis", "thighR", "footL"]) {
      const without = (header: ClipHeader) => (header.contacts = header.contacts!.filter(([name]) => name !== part));
      expect(formOf("sphinx-pose", "", without)).toMatch(new RegExp(`${part} must support the body`));
    }
    const raise = (by: number) => (_: ClipHeader, clip: Asset<ClipHeader>, joints: string[]) => {
      const matrices = clip.floats("good");
      joints.forEach((name, joint) => {
        if (/^fore.*L$/.test(name)) for (let i = 12 * joint + 7; i < matrices.length; i += 12 * joints.length) matrices[i]! += by;
      });
    };
    expect(formOf("sphinx-pose", "", raise(0.03))).toMatch(/foreL floats above its support/);
    expect(formOf("sphinx-pose", "", unsupport(/^handR/, [90, 105]), [100])).toMatch(/both hands are in the air/);
  });

  it("wants the feet, the arms, the upper back, and the head of Bridge to stay, and its pelvis to come back to the floor", () => {
    for (const part of ["back", "head", "heelL", "ballR", "handL"]) {
      const without = (header: ClipHeader) => (header.contacts = header.contacts!.filter(([name]) => name !== part));
      expect(formOf("bridge-pose", "", without)).toMatch(new RegExp(`${part} must support the body`));
    }
    const lifted = (header: ClipHeader) => (header.contacts = header.contacts!.filter(([name]) => name !== "pelvis"));
    expect(formOf("bridge-pose", "", lifted)).toMatch(/pelvis must support the body, but does not at frame 0/);
    const raise = (joint: string, by: number) => (_: ClipHeader, clip: Asset<ClipHeader>, joints: string[]) => {
      const matrices = clip.floats("good");
      for (let i = 12 * joints.indexOf(joint) + 7; i < matrices.length; i += 12 * joints.length) matrices[i]! += by;
    };
    expect(formOf("bridge-pose", "", raise("head", 0.03))).toMatch(/head floats above its support/);
    expect(formOf("bridge-pose", "", raise("footL", 0.03))).toMatch(/(heel|ball)L floats above its support/);
  });

  it("wants the hands of Puppy Pose to walk one at a time, and clearly above the cushion", () => {
    expect(formOf("puppy-pose", "", unsupport(/^handR/, [70, 90]), [80])).toMatch(/both hands are in the air/);
    const lower = (_: ClipHeader, clip: Asset<ClipHeader>, joints: string[]) => {
      const matrices = clip.floats("good");
      const size = 12 * joints.length;
      joints.forEach((name, joint) => {
        if (/^(grip.*|carp)[LR]$/.test(name)) for (let frame = 62; frame < 180; frame++) matrices[frame * size + 12 * joint + 7] = matrices[60 * size + 12 * joint + 7]!;
      });
    };
    expect(formOf("puppy-pose", "modified", lower, [80])).toMatch(/hand[LR] drags over its prop in a step/);
  });

  it("finds a blanket that goes through the legs of the chair, as in the first version of Garland Pose", () => {
    const deeper = (by: number) => (header: ClipHeader) => {
      header.parts = header.parts!.map((part) => (part[3] === 0xa6a6a6 ? changed(part, { 2: part[2]! + by, 6: part[6]! - by / 2, 9: part[9]! - by / 2 }) : part));
    };
    expect(formOf("garland-pose", "modified", deeper(0), [], "female")).toBe("");
    expect(formOf("garland-pose", "modified", deeper(0.08), [], "female")).toMatch(/a prop that goes \d+\.\d mm into another \(limit 5\.0 mm\)/);
  });

  it("wants the front knee over the ankle on the way in too, and the hand above the kneecap, in Extended Side Angle", () => {
    const measure = (what: string, value: number) => (header: ClipHeader) => void Object.assign(header.measured!, { [what]: [value, value] });
    expect(formOf("extended-side-angle", "modified", measure("kneePast", 0.1))).toMatch(/never goes past the ankle/);
    expect(formOf("extended-side-angle", "modified", measure("handAbove", -0.03))).toMatch(/above the kneecap/);
  });

  it("wants the other hand on the chair on the other side of Triangle", () => {
    const pose = drafts.find(({ id }) => id === "triangle-pose")!;
    const open = (record: { animationUrl?: string }) => readClip(read(record.animationUrl!)!.bytes.slice().buffer);
    const left = clipRecord(pose, "male", "mirrored")!;
    const clip = open(left);
    const check = () => checkMotion({ poseId: pose.id, clip, rig: rigOf(clip.header.rig), clips: left.clips!, mirrorOf: open(pose.media) }, some(left.clips!.hold.startFrame, [])).join("\n");
    expect(check()).toBe("");
    clip.header.contacts = clip.header.contacts!.filter(([part]) => part !== "handR");
    expect(check()).toMatch(/handR must support the body/);
  });

  it("finds a back foot that steps twice, as in the first version of Warrior I", () => {
    const hop = (header: ClipHeader) => header.contacts!.forEach((contact) => {
      if (contact[0] === "ballR") contact[3] = contact[3].flatMap(([from, to]): [number, number][] => (from > 100 && from < 300 ? [[from, from + 1], [180, to]] : [[from, to]]));
    });
    expect(formOf("warrior-i", "", hop)).toMatch(/ballR lifts 2 times on the way in/);
  });

  it.each(bodies)("finds arms that do not swing in the change to Ribs flaring of Warrior I, %s", (body) => {
    expect(formOf("warrior-i", "warrior-i__ribs-flaring", (header) => delete header.armsSwing, [], body)).toMatch(/the change to the wrong form is too fast/);
  });

  it("finds an upper arm in the trunk, and not one that is only folded", () => {
    // The arm with the hand on the hip. The other one is raised to the wall, clear of the trunk.
    const inward = (_: ClipHeader, clip: Asset<ClipHeader>, joints: string[]) => {
      const matrices = clip.floats("good");
      for (let i = 12 * joints.indexOf("upperR") + 3; i < matrices.length; i += 12 * joints.length) matrices[i]! -= 0.12;
    };
    expect(formOf("warrior-i", "modified", inward, [70])).toMatch(/an upper arm goes into the trunk/);
    expect(formOf("warrior-i", "modified", () => {}, [70])).toBe("");
  });

  it("finds a forearm in the wall that its hand rests on", () => {
    const toWall = (by: number) => (_: ClipHeader, clip: Asset<ClipHeader>, joints: string[]) => {
      const matrices = clip.floats("good");
      for (let i = 12 * joints.indexOf("fore2L") + 3; i < matrices.length; i += 12 * joints.length) matrices[i]! -= by;
    };
    expect(formOf("warrior-i", "modified", toWall(0), [95])).toBe("");
    expect(formOf("warrior-i", "modified", toWall(0.06), [95])).toMatch(/forearm goes into a prop that it does not rest on/);
  });

  it("leaves out only the arms when it asks whether Ribs flaring in Warrior I is mild", () => {
    const away = (joint: string) => (_: ClipHeader, clip: Asset<ClipHeader>, joints: string[]) => {
      const matrices = clip.floats("wrong");
      for (let i = 12 * joints.indexOf(joint) + 3; i < matrices.length; i += 12 * joints.length) matrices[i]! += 0.3;
    };
    for (const joint of ["head", "footR"]) expect(formOf("warrior-i", "warrior-i__ribs-flaring", away(joint))).toMatch(/the wrong form is not mild/);
    expect(formOf("warrior-i", "warrior-i__ribs-flaring", away("gripR"))).not.toMatch(/is not mild/);
  });

  it("asks for a measurement when Wanda gives a number for a wrong form", () => {
    for (const { id, animation } of pose.mistakeVariants) {
      expect(lacksMeasure(id, animation)).toBe(false);
      expect(lacksMeasure("another-pose__mistake", animation)).toBe(true);
    }
    expect(lacksMeasure("another-pose__mistake", "Turn the head slightly.")).toBe(false);
  });

  // Written out, so that a measurement cannot leave together with its test.
  it.each([
    ["mountain-pose__ribs-pushed-forward", "2–3 cm"],
    ["mountain-pose__shoulders-raised", "3 cm"],
    ["cat-cow__mostly-the-neck-moves", "10°"],
    ["cat-cow__sagging-between-shoulders", "2–3 cm"],
    ["tabletop__hands-too-far-forward", "6–8 cm"],
    ["tabletop__back-slightly-sagging", "3–4 cm"],
    ["downward-facing-dog__legs-too-straight-back-rounded", "165°"],
    ["downward-facing-dog__legs-too-straight-back-rounded", "5–10°"],
    ["downward-facing-dog__weight-shifted-toward-hands", "4–5 cm"],
    ["warrior-i__front-knee-forward", "3–4 cm"],
    ["warrior-i__hips-turned-farther-forward", "10°"],
    ["warrior-i__ribs-flaring", "45°"],
    ["warrior-i__ribs-flaring", "2–3 cm"],
    ["warrior-ii__front-knee-slightly-inward", "2–3 cm"],
    ["warrior-ii__torso-leaning-forward", "10°"],
    ["warrior-ii__shoulders-shrugged", "3 cm"],
    ["chair-pose__knees-slightly-inward", "2–3 cm"],
    ["chair-pose__weight-toward-toes", "1–2 cm"],
    ["chair-pose__ribs-flaring", "2–3 cm"],
    ["half-forward-fold__upper-back-rounded", "10–15°"],
    ["triangle-pose__chest-leaning-down", "10–15°"],
    ["extended-side-angle__chest-turning-downward", "10–15°"],
    ["wide-legged-forward-fold__stance-a-little-too-wide", "15–20 cm"],
    ["staff-pose__lower-back-rounded", "10–15°"],
    ["staff-pose__shoulders-shrugged", "3 cm"],
    ["easy-pose__slightly-slumped", "10–15°"],
    ["bound-angle__feet-pulled-closer", "5–7 cm"],
    ["bound-angle__chest-collapsed", "10–15°"],
    ["knees-to-chest__head-lifted", "3–5 cm"],
    ["supine-twist__opposite-shoulder-lifting", "2–3 cm"],
    ["savasana__tense-shoulders", "2–3 cm"],
    ["tree-pose__hip-pushed-sideways", "3–4 cm"],
    ["garland-pose__knees-slightly-inward", "2–3 cm"],
    ["puppy-pose__lower-back-slightly-sagging", "2–3 cm"],
    ["thread-the-needle__head-support-removed", "3–5 cm"],
    ["cobra-pose__elbows-too-far-straightened", "3–5 cm"],
    ["cobra-pose__elbows-too-far-straightened", "20–30°"],
    ["sphinx-pose__shoulders-shrugged", "3 cm"],
    ["seated-forward-fold__pulling-on-the-strap", "10–15°"],
    ["seated-forward-fold__pulling-on-the-strap", "5°"],
    ["seated-forward-fold__back-rounded-forward", "10–15°"],
    ["bridge-pose__head-turned-slightly", "15°"],
    ["bridge-pose__knees-slightly-apart", "3–4 cm"],
    ["low-lunge__front-knee-too-far-forward", "3–4 cm"],
    ["low-lunge__lower-back-slightly-arched", "2–3 cm"],
    ["standing-forward-fold__legs-straightened", "165–170°"],
  ])("needs the measurement of %s that names %s, also next to others", (id, number) => {
    const { animation } = drafts.flatMap(({ mistakeVariants }) => mistakeVariants).find((variant) => variant.id === id)!;
    expect(animation).toContain(number);
    expect(lacksMeasure(id, animation)).toBe(false);
    const [moves, measures] = [MOVES[id], MEASURES[id]];
    const others = <T extends { text: string }>(list?: T[]) => (list ?? []).filter(({ text }) => !text.includes(number));
    try {
      [MOVES[id], MEASURES[id]] = [others(moves), [...others(measures), { what: "chest", from: 0, to: 90, text: "the torso is upright" }]];
      expect(lacksMeasure(id, animation)).toBe(true);
    } finally {
      for (const [table, before] of [[MOVES, moves], [MEASURES, measures]] as const) {
        if (before) Object.assign(table, { [id]: before });
        else delete table[id];
      }
    }
  });

  it("covers every wrong form with a number in the tests above", () => {
    const withNumber = drafts.filter(({ id }) => FIRST.includes(id)).flatMap(({ mistakeVariants }) => mistakeVariants).filter(({ animation }) => /\d\s*(cm|°)/.test(animation));
    expect(withNumber).toHaveLength(42);
  });

  it("allows at most 12 mm between any two parts of the body", () => {
    expect(Math.max(...Object.values(LIMITS.inside))).toBeLessThanOrEqual(0.012);
  });

  it("allows more for the hands only in forms that were approved before the check looked at every point of them", () => {
    expect(HAND_IN_BODY).toEqual({
      "knees-to-chest__hands-on-knees-male": 0.013,
      "standing-forward-fold-male": 0.014,
      "standing-forward-fold__legs-straightened-male": 0.014,
      "wide-legged-forward-fold__stance-a-little-too-wide-male": 0.013,
    });
  });

  it("allows more for an upper arm in the fold of the armpit only in forms that were approved before the check looked at every point", () => {
    expect(LIMITS.inside.shoulder).toBe(0.012);
    expect(ARM_IN_TRUNK).toEqual({
      "cat-cow-male": 0.033,
      "cat-cow__modified-male": 0.028,
      "cat-cow__sagging-between-shoulders-male": 0.031,
      "childs-pose-male": 0.029,
      "childs-pose__modified-male": 0.029,
      "downward-facing-dog-male": 0.031,
      "downward-facing-dog__legs-too-straight-back-rounded-male": 0.031,
      "downward-facing-dog__weight-shifted-toward-hands-male": 0.031,
      "half-forward-fold-male": 0.03,
      "half-forward-fold__upper-back-rounded-male": 0.02,
      "standing-forward-fold__modified-male": 0.026,
      "tabletop-male": 0.04,
      "tabletop__back-slightly-sagging-female": 0.015,
      "tabletop__back-slightly-sagging-male": 0.041,
      "tabletop__hands-too-far-forward-male": 0.038,
      "tabletop__modified-male": 0.04,
      "wide-legged-forward-fold-male": 0.034,
      "wide-legged-forward-fold__modified-male": 0.035,
      "wide-legged-forward-fold__stance-a-little-too-wide-male": 0.036,
    });
  });

  it("allows more in the crease of the groin, and a little more for two poses that were approved before and for Knees-to-Chest", () => {
    expect(LIMITS.groin).toBeLessThanOrEqual(0.046);
    expect(FOLDED).toEqual({ "childs-pose": { groin: 0.057 }, "downward-facing-dog": { lap: 0.016, groin: 0.057 }, "knees-to-chest": { groin: 0.05 } });
  });

  it.each<[string, () => string, RegExp]>([
    ["floats", () => problems(move(1, 0.02)), /(heel|ball)L floats above its support/],
    ["sinks", () => problems(move(1, -0.02)), /sinks into the floor/],
    ["jumps", () => problems(move(0, 0.1, 0.6), pose.id, Array.from({ length: 361 }, (_, i) => i)), /too fast|jumps/],
    ["starts to shift from one frame to the next", () => problems(move(0, 0.1, 0.6), pose.id, Array.from({ length: 361 }, (_, i) => i)), /the trunk or head jumps/],
    ["lacks a support", () => childs((header) => (header.contacts = header.contacts!.filter(([part]) => part !== "handL"))), /handL must support the body/],
    ["lacks the support of a foot on the way in and out", () => problems(open(unsupport(/L$/))), /heelL must support the body, but does not at frame 0/],
    ["lacks it for a moment", () => problems(open(unsupport(/^ballR/, [40, 50]))), /ballR must support the body, but does not at frame 40/],
    ["stands on the heels", () => problems(tilt(-8)), /ballL floats above its support/],
    ["stands on the balls of the feet", () => problems(tilt(8)), /heelL floats above its support/],
    ["lacks the support of a shin on the way in", () => childs(unsupport(/^shinL$/, [60, 60])), /shinL must support the body, but does not at frame 60/],
    ["kneels on the knees and feet with the shins in the air", () => liftShins(4), /shinL floats above its support/],
    ["does not grow taller on the way into Mountain Pose", () => problems(open((_, matrices) => matrices.copyWithin(0, 12 * rig.header.joints.length * 14, 12 * rig.header.joints.length * 15))), /the crown of the head rises/],
    ["keeps the ribs where they are", () => wrongForm(0, UPPER_BODY, 2, -0.012), /the lower ribs go 2–3 cm forward, but it is 1\d\.\d mm/],
    ["leaves the upper chest behind the ribs", () => wrongForm(0, /^$/, 0, 0, 2), /all of the chest goes 2–3 cm forward, down to its least, but it is 1\d\.\d mm/],
    ["hardly raises the shoulders", () => wrongForm(1, /^(upper|fore|grip)/, 1, -0.015), /the shoulders rise by about 3 cm/],
    ["has no exit", () => withClips({ exit: undefined }), /has no exit/],
    ["has frames after its exit", () => withClips({ exit: { startFrame: 301, endFrame: 350 } }), /has 361 frames, but its exit ends at frame 350/],
    ["does not reach a target", () => problems(open((header) => (header.measured!.reach = 0.005))), /does not reach its target \(5\.0 mm/],
    ["has no measurements", () => problems(open((header) => delete header.measured)), /does not say how far the limbs reach/],
    ["has a low chest in Child's Pose", () => childs((header) => (header.measured!.chest = [10, 11])), /chest rises 20–30°/],
    ["tucks the head in Child's Pose", () => childs((header) => (header.measured!.neck = [39, 40])), /neck is in line with the spine/],
    ["puts a foot elsewhere in the wrong form", () => wrongForm(1, /^footR$/, 0, 0.01), /R is not where it is in the correct form/],
    ["moves too far in the wrong form", () => wrongForm(1, /^head$/, 0, 0.3), /the wrong form is not mild/],
    ["is not the mirrored other side", () => checkMotion({ poseId: pose.id, clip: move(0, 0.05), rig, clips: pose.media.clips!, mirrorOf: open() }, some(120, [])).join("\n"), /does not mirror/],
    ["has no list of supports", () => problems(open(), "pose-without-clip"), /add pose-without-clip to REQUIRED/],
    ["rests on nothing", () => problems(open((header) => header.contacts!.forEach((contact) => (contact[2] = 0.4)))), /invisible prop/],
    ["has a prop in the body", () => problems(open((header) => (header.parts = [[1, 0.3, 0.3, 0, 0, 0, 0, 0, 0.5, 0]]))), /goes into a prop/],
    [
      "goes into a prop in only one frame",
      () =>
        childs((header, clip) => {
          // Rests on the block in every frame before the hold but one, where it kneels upright, with its head in another prop.
          const depth = clip.floats("depth");
          const upright = depth[0]!;
          depth.fill(depth[header.segments!.hold[0]]!, 0, header.segments!.hold[0]);
          depth[187] = upright;
          depth.fill(depth[header.segments!.hold[0]]!, header.segments!.hold[1]);
          header.parts!.push([1, 0.4, 0.4, 0, 0, 1, 0, 0, 1.3, 0]);
        }, "male", [186, 187, 188]),
      /the body goes into a prop at frame 187/,
    ],
    [
      "rests the head on a block on soft blankets",
      // The support of an earlier draft: a block on 14 cm of blankets.
      () => childs((header) => (header.parts = header.parts!.filter(([, , depth, color]) => depth !== 0.15 || color !== 0x8c8c8c).map((part) => (part[1] === 0.27 ? changed(part, { 8: 0.14 }) : part)))),
      /hard prop on 140\.0 mm of soft cloth, which can tip/,
    ],
    [
      "has a block that sticks out over the one below it",
      () => childs((header) => (header.parts = header.parts!.map((part) => (part[2] === 0.1 ? changed(part, { 4: 0.05, 7: 0.05 }) : part)))),
      /sticks out 50\.0 mm over what it stands on/,
    ],
    [
      "brushes the blanket under the blocks with a hand",
      () => childs((header) => (header.parts = header.parts!.map((part) => (part[1] === 0.27 ? changed(part, { 1: 0.39 }) : part))), "male", HANDS),
      /^hand[LR] goes into a prop that it does not rest on at frame \d+ \([1-5]\.\d mm, limit 1\.0 mm\)/,
    ],
    ["has a prop in the air", () => problems(open((header) => (header.parts = [[1, 0.1, 0.1, 0, 1, 1, 0, 1, 1.1, 0]]))), /hangs in the air/],
  ])("rejects a clip that %s", (_, result, message) => expect(result()).toMatch(message));
});
