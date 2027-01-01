import type { ClipRecord, Pose, VariantReview } from "../content/schema";

export type Body = "male" | "female";
export type MistakeVariant = Pose["mistakeVariants"][number];
/** The default clip, its mirrored version, or the index of a modification in `Pose.modifications`. */
export type ClipChoice = "default" | "mirrored" | number;

/**
 * The gate for everything that plays: this file is approved, and its entrance and hold exist. `preview` also lets
 * drafts through, and is only set in a review preview.
 */
export function playable(record: ClipRecord | undefined, preview = false): record is ClipRecord {
  return Boolean(record?.animationUrl && record.clips && (preview || record.animationStatus === "approved"));
}

const variantPlayable = (record: VariantReview, preview: boolean) =>
  Boolean(record.animationUrl && (preview || record.animationStatus === "approved"));

export const bodyMedia = (pose: Pose, body: Body) => (body === "male" ? pose.media : pose.media.female);

/** The clips a learner may choose on one body. Without an approved default clip there are none. */
export function availableClips(pose: Pose, body: Body, preview = false) {
  const media = bodyMedia(pose, body);
  if (!playable(media, preview)) return { mirrored: false, modifications: [], mistakes: [] };
  return {
    mirrored: playable(media.mirrored, preview),
    modifications: (media.modifications ?? []).filter((record) => playable(record, preview)),
    mistakes: pose.mistakeVariants.filter((variant) => variantPlayable(variant[body], preview)),
  };
}

export function clipRecord(pose: Pose, body: Body, choice: ClipChoice): ClipRecord | undefined {
  const media = bodyMedia(pose, body);
  if (choice === "default") return media;
  if (choice === "mirrored") return media.mirrored;
  return media.modifications?.find(({ modificationIndex }) => modificationIndex === choice);
}

/** The frame that shows a keyframe: the end of its movement, or the held pose. In a loop of movements it is the last frame before the next breath starts. */
export function keyframeFrame(pose: Pose, record: ClipRecord, index: number): number {
  const { clip, time, durationSec } = pose.media.keyframes[index]!;
  const range = record.clips![clip] ?? record.clips!.hold;
  if (clip === "hold" && pose.media.playback === "hold") return range.startFrame;
  // Wanda's times are approximate, so they set the share of the segment, whatever its length.
  const seconds = pose.media.keyframes.filter((other) => other.clip === clip).reduce((sum, other) => sum + other.durationSec, 0);
  const end = range.startFrame + Math.round(((time + durationSec) / seconds) * (range.endFrame - range.startFrame));
  return clip === "hold" ? end - 1 : end;
}

/** The first keyframe that shows the pose itself. */
export const heldKeyframe = (pose: Pose) => Math.max(0, pose.media.keyframes.findIndex(({ clip }) => clip === "hold"));

/** The clip id in a file address: /data/clips/<id>-<body>.bin */
export const clipId = (url: string) => url.slice(url.lastIndexOf("/") + 1).replace(/-(male|female)\.bin$/, "");
