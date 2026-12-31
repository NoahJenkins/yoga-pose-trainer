import type { Asset, ClipHeader, RigHeader } from "../vendor/talktofit/player/asset.ts";
import { Skin } from "../vendor/talktofit/player/skin.ts";
import type { ClipRecord } from "./schema.ts";

/**
 * Checks how a clip moves: contact, floor, props, sliding, reach, self-intersection, and seams, from Wanda's "Animation
 * floor-contact notes". scripts/check-clips.mjs runs it on every clip of content/media.json. It finds what a computer can
 * measure. It does not replace the safety review.
 */

type Side = "L" | "R";
/** `foot` is any part of a foot, such as its top when the figure kneels. A foot that stands has a `heel` and a `ball`. */
type Limb = "foot" | "heel" | "ball" | "knee" | "hand";
type Part = `${Limb}${Side}` | "head";
const pair = (...names: Limb[]) => names.flatMap((name): Part[] => [`${name}L`, `${name}R`]);

interface Support {
  /** What rests on the floor or a prop in the first and the last frame. */
  ends: Part[];
  /** What rests there for the whole hold. A part that is also in `ends` must rest in every frame. */
  hold: Part[];
}

/** What must rest on the floor or a prop. A pose without an entry cannot have a clip. */
export const REQUIRED: Record<string, Support> = {
  "mountain-pose": { ends: pair("heel", "ball"), hold: pair("heel", "ball") },
  "childs-pose": { ends: pair("knee", "foot"), hold: [...pair("knee", "foot", "hand"), "head"] },
};

/** Wanda's numbers for the hold that the solver measures, by the id of a pose. */
export const MEASURES: Record<string, { what: "chest" | "neck"; from: number; to: number; text: string }[]> = {
  "childs-pose": [
    { what: "chest", from: 20, to: 30, text: "the chest rises 20–30° above the floor" },
    { what: "neck", from: 0, to: 15, text: "the neck is in line with the spine, so the head turns at most 15° from the chest" },
  ],
};

/** Lengths in metres. */
export const LIMITS = {
  /** How far a supporting part may be from its surface, or in it. The skin is stiff, so a little is right. */
  float: 0.006,
  sink: 0.006,
  /** How deep any part may be in the floor, or in a prop. Blankets give way. */
  floor: 0.006,
  prop: 0.012,
  /** How much folded blanket may be under a block: more is soft, and the block can tip. */
  cloth: 0.04,
  /** How far a prop may stick out over what it stands on, such as the seat of a chair over its legs. */
  over: 0.02,
  /** How far a hand or foot may stay from its target, because the limb is too short. */
  reach: 0.001,
  /** How far a hand or foot that rests on the same surface in both forms may be from its place in the correct form. */
  planted: 0.004,
  /** Movement of the touching skin along the surface in STEP frames. */
  slide: 0.004,
  /** The skin of a kneecap rolls a little when the shin tilts. */
  slideKnee: 0.008,
  /** Fastest skin, in metres per second. */
  speed: 2,
  /** Entrance to hold, and hold to exit. */
  seam: 0.004,
  /** The hold must end where it starts. */
  loop: 0.0005,
  /** The left side against the mirrored right side. The bodies are not quite the same on both sides. */
  mirror: 0.03,
  /** How much a wrong form moves the skin: enough to see, and still mild. A trunk that leans 10° moves the head 18 cm. */
  mild: [0.008, 0.19],
  /** How deep the body may go into itself, from TalktoFit's motions/inside.py. */
  inside: { legs: 0.01, lap: 0.03, arms: 0.02, cross: 0.02 },
} as const;

/** Every frame is checked. Sliding is measured over this many frames, because a slow slide is small from one frame to the next. */
const STEP = 6;

/** The vertices of each part, by the joint that moves them most. */
function partsOf(rig: Asset<RigHeader>) {
  const { joints } = rig.header;
  const spans = rig.array("spans", Uint8Array);
  const bones = rig.array("bones", Uint8Array);
  const bind = rig.floats("bind");
  const owner: string[] = [];
  const firm: boolean[] = [];
  const front: number[] = [];
  for (let v = 0, c = 0; v < spans.length; v++) {
    let best = c;
    let z = 0;
    for (let end = c + spans[v]!; c < end; c++) {
      z += bind[4 * c + 2]!;
      if (bind[4 * c + 3]! > bind[4 * best + 3]!) best = c;
    }
    front.push(z);
    owner.push(joints[bones[best]!]!);
    firm.push(bind[4 * best + 3]! > 0.85);
  }
  const take = (pattern: RegExp, { step = 1, onlyFirm = false } = {}) =>
    owner.flatMap((name, v) => (pattern.test(name) && (!onlyFirm || firm[v]) ? [v] : [])).filter((_, i) => i % step === 0);
  const contact = { head: take(/^head$/) } as Record<Part, number[]>;
  for (const side of ["L", "R"] as const) {
    const foot = take(new RegExp(`^foot${side}$`));
    // How far each point is from the back of the heel to the tips of the toes, on the body at rest.
    const [heel, toes] = [Math.min(...foot.map((v) => front[v]!)), Math.max(...foot.map((v) => front[v]!))];
    const share = (v: number) => (front[v]! - heel) / (toes - heel);
    contact[`foot${side}`] = foot;
    contact[`heel${side}`] = foot.filter((v) => share(v) < 0.28);
    contact[`ball${side}`] = foot.filter((v) => share(v) > 0.48);
    contact[`knee${side}`] = take(new RegExp(`^(shin|thigh)${side}$`));
    contact[`hand${side}`] = take(new RegExp(`^(grip|carp).*${side}$`));
  }
  const some = (pattern: RegExp, step: number) => take(pattern, { step, onlyFirm: true });
  return {
    contact,
    joints: joints.map((name) => [name, take(new RegExp(`^${name}$`))] as const).filter(([, list]) => list.length > 0),
    legL: some(/^(thigh|shin|foot)L$/, 3),
    legR: some(/^(thigh|shin|foot)R$/, 3),
    legs: some(/^(thigh|shin|foot)[LR]$/, 6),
    trunk: some(/^(chest|spine|head)$/, 3),
    foreL: some(/^(fore\d?|grip.*|carp)L$/, 9),
    foreR: some(/^(fore\d?|grip.*|carp)R$/, 9),
    solid: some(/^(chest|spine|head|pelvis|(thigh|shin|foot)[LR])$/, 4),
  };
}
type Parts = ReturnType<typeof partsOf>;
const partsCache = new WeakMap<Asset<RigHeader>, Parts>();
function cachedParts(rig: Asset<RigHeader>) {
  const parts = partsCache.get(rig) ?? partsOf(rig);
  partsCache.set(rig, parts);
  return parts;
}

/** How deep the points go under a skin: the fifth deepest, so that one stray vertex does not count. */
function deep({ points, normals }: Skin, inner: number[], skin: number[]): number {
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  // A copy of only these points, because the loop below runs millions of times.
  const near = new Float64Array(3 * skin.length);
  for (let i = 0; i < near.length; i++) {
    const axis = i % 3;
    const value = points[3 * skin[(i - axis) / 3]! + axis]!;
    near[i] = value;
    if (value < low[axis]!) low[axis] = value;
    if (value > high[axis]!) high[axis] = value;
  }
  const depths: number[] = [];
  for (const v of inner) {
    const [x, y, z] = [points[3 * v]!, points[3 * v + 1]!, points[3 * v + 2]!];
    if (x < low[0]! || x > high[0]! || y < low[1]! || y > high[1]! || z < low[2]! || z > high[2]!) continue;
    let nearest = 0;
    let least = Infinity;
    for (let i = 0; i < near.length; i += 3) {
      const dx = near[i]! - x;
      const dy = near[i + 1]! - y;
      const dz = near[i + 2]! - z;
      const d = dx * dx + dy * dy + dz * dz;
      if (d < least) {
        least = d;
        nearest = i;
      }
    }
    nearest = skin[nearest / 3]!;
    const along =
      (points[3 * nearest]! - x) * normals[3 * nearest]! +
      (points[3 * nearest + 1]! - y) * normals[3 * nearest + 1]! +
      (points[3 * nearest + 2]! - z) * normals[3 * nearest + 2]!;
    const distance = Math.sqrt(least);
    if (along > 0.6 * distance && distance < 0.16) depths.push(along);
  }
  return depths.sort((a, b) => b - a)[4] ?? 0;
}

type Box = { center: number[]; axes: number[][]; half: number[]; round: boolean; soft: boolean };

/** A prop part, as the player draws it: [shape, width, depth, colour, from, to]. */
function boxOf(part: number[]): Box {
  const [shape, width, depth, color, ...ends] = part as [number, number, number, number, ...number[]];
  const d = [ends[3]! - ends[0]!, ends[4]! - ends[1]!, ends[5]! - ends[2]!];
  const length = Math.hypot(...d);
  const up = d.map((value) => value / length);
  // The shortest turn from straight up to `up`, applied to the x and z axes.
  const k = 1 / (1 + up[1]!);
  const x = up[1]! > -0.9999 ? [1 - k * up[0]! ** 2, -up[0]!, -k * up[0]! * up[2]!] : [1, 0, 0];
  const z = up[1]! > -0.9999 ? [-k * up[0]! * up[2]!, -up[2]!, 1 - k * up[2]! ** 2] : [0, 0, -1];
  const center = [0, 1, 2].map((axis) => (ends[axis]! + ends[axis + 3]!) / 2);
  return { center, axes: [x, up, z], half: [width / 2, length / 2, depth / 2], round: shape === 0, soft: color === CLOTH };
}

/** The height of the upper or lower end of a prop part that stands upright. */
const end = ({ center, half }: Box, sign: 1 | -1) => center[1]! + sign * half[1]!;

/** Whether one prop part stands on another: at its height, and over a part of it. */
const standsOn = (upper: Box, lower: Box) =>
  upper !== lower &&
  Math.abs(end(lower, 1) - end(upper, -1)) < 0.002 &&
  [0, 2].every((axis) => Math.abs(upper.center[axis]! - lower.center[axis]!) < upper.half[axis]! + lower.half[axis]!);

/** What makes a stack of props tip over: a part that sticks out over what is below it, or a hard prop on much soft cloth. */
function unsteady(boxes: Box[]): string[] {
  const problems: string[] = [];
  const below = (box: Box) => boxes.filter((lower) => standsOn(box, lower));
  /** How much cloth is under a part. */
  const cloth = (box: Box): number => Math.max(0, ...below(box).map((lower) => (lower.soft ? 2 * lower.half[1]! : 0) + cloth(lower)));
  for (const box of boxes) {
    const support = below(box);
    for (const axis of support.length ? [0, 2] : []) {
      for (const sign of [1, -1]) {
        const reach = ({ center, half }: Box) => sign * center[axis]! + half[axis]!;
        const over = reach(box) - Math.max(...support.map(reach));
        if (over > LIMITS.over) problems.push(`has a prop that sticks out ${mm(over)} over what it stands on (limit ${mm(LIMITS.over)})`);
      }
    }
    if (!box.soft && cloth(box) > LIMITS.cloth + 1e-6) {
      problems.push(`has a hard prop on ${mm(cloth(box))} of soft cloth, which can tip (limit ${mm(LIMITS.cloth)})`);
    }
  }
  return problems;
}

/** The colour of blankets and cushions, from tools/talktofit/yoga/props.py. */
const CLOTH = 0xa6a6a6;

/** How far from a prop a point is certainly not near it. It is more than every limit. */
const FAR = 0.04;

/** The least distance from the skin to a prop part, at most FAR. */
function closest(box: Box, points: Float32Array): number {
  const reach = [0, 1, 2].map((axis) => FAR + box.axes.reduce((sum, along, i) => sum + Math.abs(along[axis]!) * box.half[i]!, 0));
  const [cx, cy, cz] = box.center as [number, number, number];
  const [rx, ry, rz] = reach as [number, number, number];
  let nearest = FAR;
  for (let v = 0; v < points.length; v += 3) {
    const x = points[v]!;
    const y = points[v + 1]!;
    const z = points[v + 2]!;
    if (Math.abs(x - cx) > rx || Math.abs(y - cy) > ry || Math.abs(z - cz) > rz) continue;
    nearest = Math.min(nearest, distance(box, x, y, z));
  }
  return nearest;
}

/** Distance from a point to the surface of a prop part. It is negative inside. */
function distance({ center, axes, half, round }: Box, x: number, y: number, z: number): number {
  // This runs for every point of the skin in every frame, so it makes no arrays.
  const dx = x - center[0]!;
  const dy = y - center[1]!;
  const dz = z - center[2]!;
  const along = (axis: number[]) => Math.abs(dx * axis[0]! + dy * axis[1]! + dz * axis[2]!);
  const across = along(axes[0]!);
  const up = along(axes[1]!);
  const front = along(axes[2]!);
  const a = round ? Math.sqrt(across * across + front * front) - half[0]! : across - half[0]!;
  const b = up - half[1]!;
  const c = round ? -Infinity : front - half[2]!;
  const most = Math.max(a, b, c);
  if (most <= 0) return most;
  return Math.sqrt(Math.max(0, a) ** 2 + Math.max(0, b) ** 2 + Math.max(0, c) ** 2);
}

export interface MotionInput {
  poseId: string;
  clip: Asset<ClipHeader>;
  rig: Asset<RigHeader>;
  /** The frame ranges of the correct form. */
  clips: NonNullable<ClipRecord["clips"]>;
  /** Checks this wrong form of the clip instead of the correct form. */
  wrong?: Asset<ClipHeader>;
  /** The clip that this one mirrors. */
  mirrorOf?: Asset<ClipHeader>;
}

/** Everything that is wrong with the movement of one form on one body, as readable lines. */
export function checkMotion({ poseId, clip, rig, clips, wrong, mirrorOf }: MotionInput): string[] {
  const required = REQUIRED[poseId];
  if (!required) return [`has no required contact points: add ${poseId} to REQUIRED in src/content/motion.ts`];
  const { contacts, measured } = (wrong ?? clip).header;
  if (!contacts) return ["does not say what touches the floor (contacts)"];
  if (!measured) return ["does not say how far the limbs reach (measured): build it again"];

  const parts = cachedParts(rig);
  const skin = new Skin(clip, rig);
  if (wrong) skin.addForm("wrong", wrong);
  const weights: Record<string, number> = wrong ? { wrong: 1 } : { good: 1 };
  const { points } = skin;
  const boxes = (clip.header.parts ?? []).map(boxOf);
  const { enter, hold, exit } = clips;
  const last = (exit ?? hold).endFrame;
  /** The worst value of each kind of problem, with its frame. */
  const worst = new Map<string, { value: number; frame: number; limit: number }>();
  const note = (what: string, value: number, limit: number, frame: number) => {
    if (value > (worst.get(what)?.value ?? limit)) worst.set(what, { value, frame, limit });
  };
  const problems: string[] = [];

  if (!(measured.reach <= LIMITS.reach)) problems.push(`a hand or foot does not reach its target (${mm(measured.reach)}, limit ${mm(LIMITS.reach)})`);
  for (const { what, from, to, text } of MEASURES[poseId] ?? []) {
    const [least, most] = measured[what];
    if (!(least >= from && most <= to)) problems.push(`is not what Wanda wrote: ${text} (${least} to ${most})`);
  }

  const rests = (part: Part, frame: number) =>
    contacts.some(([name, , , ranges]) => name === part && ranges.some(([from, to]) => from <= frame && frame <= to));
  for (const part of new Set([...required.ends, ...required.hold])) {
    const [ends, held] = [required.ends.includes(part), required.hold.includes(part)];
    const always = ends && held;
    for (let frame = 0; frame <= last; frame++) {
      const needed = always || (ends && (frame === 0 || frame === last)) || (held && frame >= hold.startFrame && frame <= hold.endFrame);
      if (!needed || rests(part, frame)) continue;
      problems.push(`${part} must support the body, but does not at frame ${frame}`);
      break;
    }
  }
  const unknown = contacts.find(([name]) => !parts.contact[name as Part]);
  if (unknown) problems.push(`has an unknown contact ${unknown[0]}`);
  // The rest measures the skin, which takes seconds and needs the right contacts.
  if (problems.length) return problems;

  const used = boxes.map(() => Infinity);
  /** The last frames, the newest first. */
  const past: { points: Float32Array; touching: Map<string, Set<number>> }[] = [];

  for (let frame = 0; frame <= last; frame++) {
    skin.pose(frame, weights);
    const touching = new Map<string, Set<number>>();

    const active = contacts.filter(([, , , ranges]) => ranges.some(([from, to]) => from <= frame && frame <= to));
    if (active.length === 0) note("no part supports the body", 1, 0, frame);
    for (const [name, kind, height] of active) {
      const floor = kind === "y" && height === 0;
      const surfaces = boxes.filter(
        ({ center, axes, half }) => kind === "wall" || Math.abs(center[1]! + half[1]! * axes[1]![1]! - height) < 0.002,
      );
      if (!floor && surfaces.length === 0) {
        note(`${name} rests on an invisible prop`, 1, 0, frame);
        continue;
      }
      let gap = Infinity;
      const near = new Set<number>();
      for (const v of parts.contact[name as Part]) {
        const [x, y, z] = [points[3 * v]!, points[3 * v + 1]!, points[3 * v + 2]!];
        const d = floor ? y : Math.min(...surfaces.map((box) => distance(box, x, y, z)));
        gap = Math.min(gap, d);
        if (d < 0.004) near.add(v);
      }
      touching.set(name, near);
      note(`${name} floats above its support`, gap, LIMITS.float, frame);
      note(`${name} sinks into its support`, -gap, LIMITS.sink, frame);
    }

    let low = Infinity;
    for (let i = 1; i < points.length; i += 3) low = Math.min(low, points[i]!);
    note("the body sinks into the floor", -low, LIMITS.floor, frame);
    const inHold = frame >= hold.startFrame && frame <= hold.endFrame;
    boxes.forEach((box, i) => {
      const nearest = closest(box, points);
      note("the body goes into a prop", -nearest, LIMITS.prop, frame);
      if (inHold) used[i] = Math.min(used[i]!, nearest);
      // The lowest corner of a prop. One that is off the floor must lie on the body.
      const bottom = box.center[1]! - box.axes.reduce((sum, axis, j) => sum + Math.abs(axis[1]!) * box.half[j]!, 0);
      const onOther = boxes.some((other) => standsOn(box, other));
      if (bottom > 0.002 && !onOther) note("a prop hangs in the air", nearest, LIMITS.float, frame);
    });

    const { legL, legR, legs, trunk, foreL, foreR, solid } = parts;
    note("one leg goes into the other", Math.min(deep(skin, legL, legR), deep(skin, legR, legL)), LIMITS.inside.legs, frame);
    note("a leg goes into the trunk", deep(skin, legs, trunk), LIMITS.inside.lap, frame);
    note("a hand or forearm goes into the body", Math.max(deep(skin, foreL, solid), deep(skin, foreR, solid)), LIMITS.inside.arms, frame);
    note("one forearm goes into the other", deep(skin, foreL, foreR), LIMITS.inside.cross, frame);

    if (past[0]) note("the body moves too fast, in metres per second", farthest(past[0].points, points) * clip.header.fps, LIMITS.speed, frame);
    const before = past[STEP - 1];
    if (before) {
      for (const [name, near] of touching) {
        const both = [...near].filter((v) => before.touching.get(name)?.has(v));
        // A foot of a figure that kneels rolls over its toes when it tucks or untucks them.
        if (both.length === 0 || (/^foot/.test(name) && turned(parts, name.at(-1) as Side, before.points, points) > 1)) continue;
        // The part may roll, so look at the middle of what touches both times.
        const moved = [0, 1, 2].map((axis) => both.reduce((sum, v) => sum + points[3 * v + axis]! - before.points[3 * v + axis]!, 0) / both.length);
        note(`${name} slides`, Math.hypot(...moved), name.startsWith("knee") ? LIMITS.slideKnee : LIMITS.slide, frame);
      }
    }
    past.unshift({ points: points.slice(), touching });
    past.length = Math.min(past.length, STEP);
  }

  problems.push(...unsteady(boxes));
  const names = clip.header.props ?? [];
  // A prop also counts when one that the body uses stands on it.
  const reached = (i: number): number =>
    Math.min(used[i]!, ...boxes.flatMap((upper, j) => (standsOn(upper, boxes[i]!) ? [reached(j)] : [])));
  used.map((_, i) => reached(i)).forEach((nearest) => note(`the pose does not use a prop (${names.join(", ")})`, nearest, 0.03, hold.startFrame));

  const at = (frame: number, form: Record<string, number> = weights) => {
    skin.pose(frame, form);
    return points.slice();
  };
  const start = at(hold.startFrame);
  note("the entrance jumps into the hold", farthest(at(enter.endFrame), start), LIMITS.seam, enter.endFrame);
  note("the hold does not end where it starts", farthest(at(hold.endFrame), start), LIMITS.loop, hold.endFrame);
  if (exit) note("the hold jumps into the exit", farthest(at(exit.startFrame), start), LIMITS.seam, exit.startFrame);

  if (wrong) {
    let most = 0;
    // The page blends from one form to the other, so a hand or foot that rests in both must have one place.
    const planted = contacts.filter(([name, kind, height]) =>
      required.hold.includes(name as Part) && clip.header.contacts!.some((other) => other[0] === name && other[1] === kind && other[2] === height),
    );
    for (let frame = hold.startFrame; frame <= hold.endFrame; frame += 15) {
      const [correct, now] = [at(frame, { good: 1 }), at(frame)];
      most = Math.max(most, farthest(correct, now));
      for (const [name] of planted) {
        // The skin above it may move with the wrong form, so look at the part that touches in the correct form.
        const list = parts.contact[name as Part];
        const low = Math.min(...list.map((v) => correct[3 * v + 1]!));
        const touching = list.filter((v) => correct[3 * v + 1]! < low + 0.004);
        note(`${name} is not where it is in the correct form`, apart(middle(correct, touching), middle(now, touching)), LIMITS.planted, frame);
      }
    }
    if (most < LIMITS.mild[0]) problems.push(`the wrong form looks like the correct form (${mm(most)})`);
    if (most > LIMITS.mild[1]) problems.push(`the wrong form is not mild (${mm(most)})`);
  }

  if (mirrorOf) {
    const right = new Skin(mirrorOf, rig);
    if (right.frames !== skin.frames) problems.push("does not have the frames of the other side");
    else {
      for (let frame = 0; frame <= last; frame += 4 * STEP) {
        skin.pose(frame);
        right.pose(frame);
        for (const [name, list] of parts.joints) {
          const other = name.replace(/[LR]$/, (side) => (side === "L" ? "R" : "L"));
          const [a, b] = [middle(points, list), middle(right.points, parts.joints.find(([joint]) => joint === other)![1])];
          note("the left side does not mirror the right side", Math.hypot(a[0]! + b[0]!, a[1]! - b[1]!, a[2]! - b[2]!), LIMITS.mirror, frame);
        }
      }
    }
  }

  for (const [what, { value, frame, limit }] of worst) {
    const amount = what.includes("per second") ? value.toFixed(1) : limit > 0 ? `${mm(value)}, limit ${mm(limit)}` : "";
    problems.push(`${what} at frame ${frame}${amount && ` (${amount})`}`);
  }
  return problems;
}

const mm = (metres: number) => `${(1000 * metres).toFixed(1)} mm`;

/** The farthest that any point moved. */
function farthest(a: Float32Array, b: Float32Array): number {
  let most = 0;
  for (let i = 0; i < a.length; i += 3) {
    most = Math.max(most, (a[i]! - b[i]!) ** 2 + (a[i + 1]! - b[i + 1]!) ** 2 + (a[i + 2]! - b[i + 2]!) ** 2);
  }
  return Math.sqrt(most);
}

/** Degrees that a foot turned between two frames. */
function turned({ contact }: Parts, side: Side, a: Float32Array, b: Float32Array): number {
  const [u, v] = [a, b].map((points) => {
    const [heel, ball] = [middle(points, contact[`heel${side}`]), middle(points, contact[`ball${side}`])];
    const line = ball.map((value, axis) => value - heel[axis]!);
    return line.map((value) => value / Math.hypot(...line));
  });
  return (180 / Math.PI) * Math.acos(Math.min(1, u!.reduce((sum, value, axis) => sum + value * v![axis]!, 0)));
}

const apart = (a: number[], b: number[]) => Math.hypot(...a.map((value, axis) => value - b[axis]!));

const middle = (points: Float32Array, list: number[]) =>
  [0, 1, 2].map((axis) => list.reduce((sum, v) => sum + points[3 * v + axis]!, 0) / list.length);
