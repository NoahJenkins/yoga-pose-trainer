import { readClip } from "../vendor/talktofit/player/asset.ts";
import { clipRecords, type ClipRecord, type Pose, type VariantReview } from "./schema.ts";

/**
 * Looks inside the TTF1 files of the published clips. One TTF1 file can hold many forms, but Wanda approves each form
 * on its own, so a file may only hold the one form that its record names: `good` or `wrong`.
 */

/** Reads a file by its public address, or gives undefined when there is none. */
type Read = (url: string) => { bytes: Uint8Array; hash: string } | undefined;

const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function checkClips(poses: Pose[], read: Read, { fixtures = false } = {}): void {
  const problems: string[] = [];

  function open(url: string, form: "good" | "wrong") {
    const file = read(url);
    if (!file) throw new Error("is missing");
    const { header } = readClip(new Uint8Array(file.bytes).buffer);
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
    if (read(`/data/rigs/${header.rig}.bin`)?.hash !== header.rigHash) throw new Error("was made for another rig");
    for (const name of [header.prop, header.stationary, ...(header.pieces ?? []).map(([name]) => name), ...(header.rigid ?? [])]) {
      if (name && !read(`/data/equipment/${name}.bin`)) throw new Error(`needs the equipment ${name}`);
    }
    return { header, frames: header.layout.depth![1] / 4 };
  }

  /** A default, mirrored, or modified clip. Returns what a wrong form must match. */
  function checkForm(pose: Pose, body: string, record: ClipRecord) {
    const { header, frames } = open(record.animationUrl!, "good");
    if (!header.rig.endsWith(`-${body}`)) throw new Error(`is not on the ${body} body`);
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
    if (!equal([...(header.props ?? [])].sort(), [...(record.props ?? [])].sort())) {
      throw new Error("has other props than its record");
    }
    return { rig: header.rig, frames };
  }

  function checkVariant(record: VariantReview, region: string, base: { rig: string; frames: number } | undefined) {
    if (!base) throw new Error("needs an approved correct form of the same body");
    const { header, frames } = open(record.animationUrl!, "wrong");
    if (header.rig !== base.rig || frames !== base.frames) throw new Error("does not match the correct form");
    if (!(["L", "R"] as const).every((side) => header.layout[region + side])) throw new Error(`does not mark the ${region}`);
  }

  for (const pose of poses) {
    const bases = new Map<string, { rig: string; frames: number }>();
    for (const { body, path, record } of clipRecords(pose)) {
      if (!record.animationUrl) continue;
      try {
        if (path[0] === "mistakeVariants") {
          checkVariant(record, pose.mistakeVariants[path[1] as number]!.region, bases.get(body));
        } else {
          const base = checkForm(pose, body, record);
          if (record === pose.media || record === pose.media.female) bases.set(body, base);
        }
      } catch (error) {
        problems.push(`${record.animationUrl} ${(error as Error).message}`);
      }
    }
  }
  if (problems.length) throw new Error(`The clips are not ready to publish:\n${problems.join("\n")}`);
}
