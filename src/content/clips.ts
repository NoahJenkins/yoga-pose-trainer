import { z } from "zod";
import { Asset, readClip, type Header, type RigHeader } from "../vendor/talktofit/player/asset.ts";
import { Skin } from "../vendor/talktofit/player/skin.ts";
import { clipRecords, type ClipRecord, type Pose, type VariantReview } from "./schema.ts";

/**
 * Looks inside the TTF1 files of the published clips. One TTF1 file can hold many forms, but Wanda approves each form
 * on its own, so a file may only hold the one form that its record names: `good` or `wrong`.
 *
 * TalktoFit's own `Skin` loads every clip here, so a clip that its constructor refuses is refused here too. The player
 * trusts the numbers in a file, so this also checks what would make it draw nothing or nonsense.
 */

/** Reads a file by its public address, or gives undefined when there is none. */
export type Read = (url: string) => { bytes: Uint8Array; hash: string } | undefined;

/** What a picture is, or why it cannot be decoded. */
export type Picture = { format: string; width: number; height: number; pages: number } | string;

/**
 * What earlier checks found, by the hashes of all files that the finding depends on. Loading a body and decoding a
 * picture are slow, so whoever checks more than once keeps one of these. A changed file has another hash, and so a new check.
 * This only holds short texts and numbers: a file kept here would stay in memory after it changed.
 */
export interface Findings {
  /** The checks of bodies and equipment that found no problem. */
  passed: Set<string>;
  pictures: Map<string, Promise<Picture>>;
}
export const noFindings = (): Findings => ({ passed: new Set(), pictures: new Map() });

const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function requireThat(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const count = z.int().min(0);
const name = z.string().regex(/^[a-z0-9_-]+$/);
const point = z.tuple([z.number(), z.number(), z.number()]);
const layout = z.record(z.string(), z.tuple([count, count]));
/** What the player reads from the header of every clip. */
const wrongHeader = z.object({
  layout,
  rig: name,
  rigHash: z.string(),
  paths: z.record(z.string(), z.string()),
  timings: z.record(z.string(), z.string()).optional(),
  offsets: z.array(z.string()).optional(),
  fps: z.number().positive(),
  prop: name.optional(),
  propJoints: z.array(z.string()).optional(),
  stationary: name.optional(),
  /** Name, position, and turn as a quaternion. */
  pieces: z.array(z.tuple([name], z.number()).refine((piece) => piece.length === 8, "needs a name and 7 numbers")).optional(),
  rigid: z.array(name).optional(),
  /** Shape, width, depth, and color; a part that stands still also has both of its ends. */
  parts: z
    .array(z.array(z.number()).refine((part) => part.length === 4 || part.length === 10, "needs 4 or 10 numbers"))
    .optional(),
});
/** And from the header of a correct form, which sets up the scene. */
const goodHeader = wrongHeader.extend({
  counts: z.array(count).min(1),
  camera: z.object({ center: point, from: point, height: z.number().positive(), width: z.number().positive() }),
  breath: z.array(z.tuple([count, z.enum(["inhale", "exhale"])])).optional(),
  muscles: z.array(z.object({ name: z.string(), views: z.array(z.enum(["working", "stretched"])).min(1) })).optional(),
  props: z.array(z.string()).optional(),
  water: z.number().optional(),
  shadows: z.array(z.tuple([z.number(), z.number(), z.number().min(0), z.number().min(0).max(1)])).optional(),
});
const rigHeader = z.object({ layout, joints: z.array(z.string()).min(1) });
const equipmentHeader = z.object({ layout, counts: z.array(count).min(1), colors: z.array(z.int().min(0).max(0xffffff)) });

function checkHeader(what: string, schema: z.ZodType, header: unknown) {
  const { error } = schema.safeParse(header);
  if (error) throw new Error(`has a problem in ${what}:\n${z.prettifyError(error)}`);
}

const sum = (numbers: Iterable<number>) => Array.from(numbers).reduce((total, value) => total + value, 0);
const finite = (numbers: Float32Array) => numbers.every(Number.isFinite);

/** Whether 3×4 matrices, row by row, turn a joint without bending it out of shape. */
function areTurns(m: Float32Array): boolean {
  for (let i = 0; i < m.length; i += 12) {
    const [a, b, c, , d, e, f, , g, h, k] = m.subarray(i, i + 11) as unknown as number[] as [
      number, number, number, number, number, number, number, number, number, number, number,
    ];
    const size = a * (e * k - f * h) - b * (d * k - f * g) + c * (d * h - e * g);
    const lengths = [Math.hypot(a, b, c), Math.hypot(d, e, f), Math.hypot(g, h, k)];
    if (![size, ...lengths].every((value) => Math.abs(value - 1) < 0.01)) return false;
  }
  return true;
}

/** Whether positions with a turn, seven numbers each, have a turn that is not zero. */
function arePlaces(numbers: ArrayLike<number>): boolean {
  for (let i = 0; i < numbers.length; i += 7) {
    if (Math.hypot(numbers[i + 3]!, numbers[i + 4]!, numbers[i + 5]!, numbers[i + 6]!) < 0.01) return false;
  }
  return true;
}

function checkRig({ header, ...rig }: { header: RigHeader } & Record<"spans" | "bones" | "weld" | "uv" | "indices", Uint8Array | Uint16Array> & { bind: Float32Array }) {
  const { spans, bones, weld, uv, indices, bind } = rig;
  requireThat(
    sum(spans) === bones.length &&
      bones.every((bone: number) => bone < header.joints.length) &&
      bind.length === 4 * bones.length &&
      finite(bind) &&
      weld.every((vertex: number) => vertex < spans.length) &&
      uv.length === 2 * weld.length &&
      indices.length > 0 &&
      indices.length % 3 === 0 &&
      indices.every((vertex: number) => vertex < weld.length),
    "needs a rig whose arrays fit together",
  );
}

/**
 * Checks every clip that a record names. Returns the files that each clip shares with others: the rig, the skin, and
 * the equipment.
 */
export function checkClips(poses: Pose[], read: Read, { fixtures = false, findings = noFindings() } = {}): Map<VariantReview, string[]> {
  const problems: string[] = [];
  const shared = new Map<VariantReview, string[]>();
  /** Does a slow check, unless it has passed before. The key must name every file that the check depends on. */
  const unlessPassed = (key: string, check: () => void) => {
    if (findings.passed.has(key)) return;
    check();
    findings.passed.add(key);
  };

  /** The two files of a rig or a piece of equipment. Many clips use the same ones. */
  const pairs = new Map<string, Asset>();
  function pair(path: string, schema: z.ZodType, check: (asset: Asset) => void): Asset {
    const [json, bin] = [read(`${path}.json`), read(`${path}.bin`)];
    requireThat(json !== undefined && bin !== undefined, `needs ${path}.json and ${path}.bin`);
    let asset = pairs.get(path);
    if (!asset) {
      const header: unknown = JSON.parse(new TextDecoder().decode(json.bytes));
      const opened = (asset = new Asset(header as Header, new Uint8Array(bin.bytes).buffer));
      unlessPassed(`${path} ${json.hash} ${bin.hash}`, () => {
        checkHeader(`${path}.json`, schema, header);
        check(opened);
      });
      pairs.set(path, asset);
    }
    return asset;
  }
  const rigOf = (name: string) =>
    pair(`/data/rigs/${name}`, rigHeader, (asset) =>
      checkRig({
        header: asset.header as RigHeader,
        spans: asset.array("spans", Uint8Array),
        bones: asset.array("bones", Uint8Array),
        weld: asset.array("weld", Uint16Array),
        uv: asset.array("uv", Uint16Array),
        indices: asset.array("indices", Uint16Array),
        bind: asset.floats("bind"),
      }),
    ) as Asset<RigHeader>;
  const checkEquipment = (name: string) =>
    pair(`/data/equipment/${name}`, equipmentHeader, (asset) => {
      const positions = asset.floats("positions");
      const normals = asset.floats("normals");
      const indices = asset.array("indices", Uint16Array);
      const { counts, colors } = asset.header;
      requireThat(
        positions.length % 3 === 0 &&
          finite(positions) &&
          normals.length === positions.length &&
          finite(normals) &&
          indices.length > 0 &&
          indices.every((vertex) => vertex < positions.length / 3) &&
          counts.length === colors.length &&
          sum(counts) === indices.length,
        `needs the equipment ${name}, whose arrays do not fit together`,
      );
    });

  function open(url: string, body: string, form: "good" | "wrong") {
    const file = read(url);
    if (!file) throw new Error("is missing");
    const clip = readClip(new Uint8Array(file.bytes).buffer);
    const { header } = clip;
    checkHeader("its header", form === "good" ? goodHeader : wrongHeader, header);
    if (header.fixture && !fixtures) throw new Error("is a test clip");
    if (!equal(header.paths, { [form]: form }) || header.offsets?.length || Object.keys(header.timings ?? {}).length) {
      throw new Error(`must have ${form} as its only form`);
    }
    const allowed = ["depth", "faces", form, `${form}Bar`, `${form}Parts`, `${form}Rigid`];
    let payload = 0;
    for (const [name, [, size]] of Object.entries(header.layout)) {
      const region = form === "wrong" && /^[a-z]+[LR]$/.test(name);
      if (!allowed.includes(name) && !region) throw new Error(`has an unexpected section ${name}`);
      payload += Math.ceil(size / 4) * 4;
    }
    const start = new DataView(file.bytes.buffer, file.bytes.byteOffset).getUint32(4, true);
    if (file.bytes.length > start + payload) throw new Error("has data that no section names");

    if (!header.rig.endsWith(`-${body}`)) throw new Error(`is not on the ${body} body`);
    const rig = rigOf(header.rig);
    if (read(`/data/rigs/${header.rig}.bin`)!.hash !== header.rigHash) throw new Error("was made for another rig");
    const skin = `/data/skins/${body}.jpg`;
    if (!read(skin)) throw new Error(`needs ${skin}`);
    const { prop, stationary, pieces = [], rigid = [] } = header;
    const equipment = [...new Set([prop, stationary, ...pieces.map(([name]) => name), ...rigid])].filter((name) => name !== undefined);
    equipment.forEach(checkEquipment);
    requireThat(pieces.every(([, ...place]) => arePlaces(place)), "has a machine without a direction");
    // `Skin` checks this only for a correct form.
    const unknown = header.propJoints?.find((joint) => !rig.header.joints.includes(joint));
    if (unknown !== undefined) throw new Error(`Unknown joint "${unknown}"`);

    // Where each frame is on the path. For a wrong form, the player takes this as the timing of the form.
    const depth = clip.floats("depth");
    if (!depth.length || !depth.every((value) => value >= 0 && value <= 1)) throw new Error("has a frame outside its path");
    const samples = clip.floats(form);
    const size = 12 * rig.header.joints.length;
    const keys = samples.length / size;
    if (!Number.isInteger(keys) || keys < 2) throw new Error(`needs two or more whole poses in "${form}"`);
    if (!finite(samples) || !areTurns(samples)) throw new Error(`has a joint in "${form}" that is bent out of shape`);

    /** The places of moving equipment, with one entry per pose. The player reads them whenever the header asks for them. */
    const checkTrack = (track: "Bar" | "Parts" | "Rigid", size: number) => {
      const values = clip.floats(form + track);
      requireThat(values.length === size * keys && finite(values), `needs ${size} numbers per pose in "${form + track}"`);
      requireThat(track !== "Rigid" || arePlaces(values), `has a machine part without a direction in "${form + track}"`);
    };
    const moving = (header.parts ?? []).filter((part) => part.length === 4).length;
    // With an empty list, the player neither puts the prop in a hand nor reads its track, and leaves it on the floor.
    requireThat(!prop || header.propJoints?.length !== 0, "has a prop that no hand holds: name a joint in propJoints, or leave it out");
    if (prop && !header.propJoints) checkTrack("Bar", 3);
    if (moving) checkTrack("Parts", 6 * moving);
    if (header.rigid) checkTrack("Rigid", 7 * header.rigid.length);
    return {
      clip,
      rig,
      hash: file.hash,
      /** The description of the rig. The clip itself names the hash of the rig's other file. */
      rigHash: read(`/data/rigs/${header.rig}.json`)!.hash,
      moving,
      checkTrack,
      frames: depth.length,
      files: [
        `/data/rigs/${header.rig}.bin`,
        `/data/rigs/${header.rig}.json`,
        skin,
        ...equipment.flatMap((name) => [`/data/equipment/${name}.bin`, `/data/equipment/${name}.json`]),
      ],
    };
  }
  type Opened = ReturnType<typeof open>;

  /** The player must be able to put the body in the pose. */
  function checkPosing(skin: Skin, frame: number, form: string) {
    skin.pose(frame, { [form]: 1 });
    if (!finite(skin.points) || !finite(skin.normals)) throw new Error("does not give the body a shape");
  }

  /** A default, mirrored, or modified clip. */
  function checkForm(pose: Pose, body: string, record: ClipRecord): Opened {
    const opened = open(record.animationUrl!, body, "good");
    const { clip, rig, frames } = opened;
    const { header } = clip;
    const { enter, hold, exit } = record.clips!;
    const ranges = Object.entries({ enter, hold, ...(exit && { exit }) }).map(([name, range]) => [
      name,
      [range.startFrame, range.endFrame],
    ]);
    if (!equal(header.segments, Object.fromEntries(ranges))) throw new Error("has other segments than its record");
    if (enter.startFrame !== 0 || hold.startFrame > enter.endFrame + 1 || hold.startFrame === hold.endFrame) {
      throw new Error("needs an entrance from frame 0 that runs into its hold");
    }
    if ((exit && exit.startFrame <= hold.endFrame) || (exit ?? hold).endFrame >= frames) {
      throw new Error("has a segment outside its frames");
    }
    const breath = header.breath ?? [];
    if (
      breath[0]?.[0] !== 0 ||
      breath.some(([frame, phase], i) => i > 0 && (frame <= breath[i - 1]![0] || phase === breath[i - 1]![1])) ||
      !breath.some(([frame]) => frame > hold.startFrame && frame < hold.endFrame)
    ) {
      throw new Error("needs continuous breathing: inhale and exhale in turn, also in the hold");
    }
    const groups = header.muscles ?? [];
    if (header.counts.length !== groups.length + 1) throw new Error("must name the muscle of every group");
    for (const view of ["working", "stretched"] as const) {
      const shown = new Set(groups.filter(({ views }) => views.includes(view)).map(({ name }) => name));
      const wanted = new Set(pose.targetMuscles[view].map(({ name }) => name as string));
      if (!equal([...shown].sort(), [...wanted].sort())) throw new Error(`has other ${view} muscles than Wanda's list`);
    }
    // The triangles of the muscles. A rest pose without muscles has one group, the rest of the body, and no faces.
    const faces = clip.array("faces", Uint16Array);
    const [, ...muscles] = header.counts;
    const corners = rig.header.layout.indices![1] / 2;
    requireThat(
      header.counts.every((count) => count % 3 === 0) &&
        muscles.every((count) => count > 0) &&
        sum(muscles) === 3 * faces.length &&
        sum(header.counts) === corners &&
        faces.every((face) => face < corners / 3) &&
        new Set(faces).size === faces.length,
      "has muscle groups that do not fit the body",
    );
    if (!equal([...(header.props ?? [])].sort(), [...(record.props ?? [])].sort())) {
      throw new Error("has other props than its record");
    }
    unlessPassed(`poses ${opened.hash} with ${opened.rigHash}`, () => checkPosing(new Skin(clip, rig), header.segments!.hold[0], "good"));
    return opened;
  }

  function checkVariant(record: VariantReview, body: string, region: string, base: Opened | undefined): Opened {
    if (!base) throw new Error("needs an approved correct form of the same body");
    const opened = open(record.animationUrl!, body, "wrong");
    const { clip, rig, frames } = opened;
    const { header } = clip;
    if (header.rig !== base.clip.header.rig || frames !== base.frames) throw new Error("does not match the correct form");
    const { prop, propJoints, rigid } = base.clip.header;
    if ((prop && !propJoints) || rigid?.length) {
      throw new Error("belongs to a clip with moving equipment, which the player cannot move in a wrong form");
    }
    // The player takes the equipment from the correct form, so a wrong form cannot bring its own.
    for (const field of ["prop", "propJoints", "stationary", "pieces", "rigid", "parts"] as const) {
      const own = header[field];
      if (own?.length && !equal(own, base.clip.header[field])) {
        throw new Error(`has other equipment than the correct form in its field ${field}`);
      }
    }
    // The player shows the moving parts of the correct form, at the places that this file gives.
    if (base.moving) opened.checkTrack("Parts", 6 * base.moving);
    if (!(["L", "R"] as const).every((side) => header.layout[region + side])) throw new Error(`does not mark the ${region}`);
    const vertices = rig.header.layout.spans![1];
    for (const name of Object.keys(header.layout).filter((name) => /^[a-z]+[LR]$/.test(name))) {
      const marked = clip.array(name, Uint16Array);
      if (!marked.length || marked.some((vertex) => vertex >= vertices)) throw new Error(`marks no place on the body in "${name}"`);
    }
    unlessPassed(`poses ${opened.hash} on ${base.hash} with ${base.rigHash}`, () => {
      const skin = new Skin(base.clip, rig);
      skin.addForm("wrong", clip);
      checkPosing(skin, base.clip.header.segments!.hold[0], "wrong");
    });
    return { ...opened, files: [...new Set([...opened.files, ...base.files])] };
  }

  for (const pose of poses) {
    const bases = new Map<string, Opened>();
    for (const { body, path, record } of clipRecords(pose)) {
      if (!record.animationUrl) continue;
      try {
        if (path[0] === "mistakeVariants") {
          const { region } = pose.mistakeVariants[path[1] as number]!;
          shared.set(record, checkVariant(record, body, region, bases.get(body)).files);
        } else {
          const opened = checkForm(pose, body, record);
          shared.set(record, opened.files);
          if (record === pose.media || record === pose.media.female) bases.set(body, opened);
        }
      } catch (error) {
        problems.push(`${record.animationUrl} ${(error as Error).message}`);
      }
    }
  }
  if (problems.length) throw new Error(`The clips are not ready to publish:\n${problems.join("\n")}`);
  return shared;
}
