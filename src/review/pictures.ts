import { createHash } from "node:crypto";
import type { Read } from "../content/clips";
import { clipRecords, type ClipRecord, type Pose, type VariantReview } from "../content/schema";
import { readClip } from "../vendor/talktofit/player/asset";
import { bodyMedia, heldKeyframe, keyframeFrame, type Body } from "../viewer/clips";
import type { ReviewPage, Shot } from "./sheet";

/**
 * Every picture of the safety review, and from what it was drawn. scripts/render-review.mjs draws them and writes
 * review/pictures.json and review/SIGNOFF.md, and scripts/check-clips.mjs refuses a picture that shows something else than the
 * clip, props, and text of today. This has no part of the browser.
 */
export interface Picture {
  /** The place below review/, such as sheets/<clip>.webp or poses/<pose>/<body>/poster.webp. */
  key: string;
  poseId: string;
  body: Body;
  /** The function in src/review/sheet.ts, and what it gets. */
  draw: keyof ReviewPage;
  values: unknown[];
  shot: Shot;
  /** The clip that it shows. */
  record: VariantReview;
}
/** A form that needs its own sign-off. */
export interface Form {
  pose: Pose;
  body: Body;
  record: VariantReview;
  name: string;
  text: string;
}
/** review/pictures.json: SHA-256 of the clip that a picture shows, of all that it was drawn from, and of the picture itself. */
export type Drawn = Record<string, { clip: string; from: string; file: string }>;

/** What draws the pictures, besides the files below src/vendor/talktofit/player/. */
export const DRAWN_BY = ["src/review/sheet.ts", "src/viewer/stage.ts", "src/tokens.css"];

/** More moments for the sheets of a pose, as shares of a segment: the foot of Low Lunge in the middle of its steps, where a reviewer found a folded ankle. */
const MOMENTS: Record<string, [label: string, clip: "enter" | "exit", share: number][]> = {
  "low-lunge": [["Middle of the step", "enter", 0.46], ["Middle of the step back", "exit", 0.64]],
};

const sha256 = (data: string | Uint8Array) => createHash("sha256").update(data).digest("hex");

export function reviewPictures(poses: Pose[]): { forms: Form[]; pictures: Picture[] } {
  const forms: Form[] = [];
  const pictures: Picture[] = [];
  for (const pose of poses) {
    for (const body of ["male", "female"] as const) {
      const media = bodyMedia(pose, body);
      if (!media.animationUrl) continue;
      const { working, stretched } = pose.targetMuscles;
      const still: Shot = { url: media.animationUrl, body, muscles: { working } };
      // A rest pose has no working muscles, so its sheets show the stretched ones.
      const base: Shot = { ...still, muscles: working.length ? { working } : { stretched } };
      const clips: { record?: VariantReview; wrong?: Shot["wrong"]; text: string; more?: string[] }[] = [
        { record: media, text: "Correct form" },
        { record: media.mirrored, text: "Correct form, left side" },
        ...(media.modifications ?? []).map((record) => ({ record, text: `Modification: ${pose.modifications[record.modificationIndex]!.text}` })),
        ...pose.mistakeVariants.map((variant) => ({
          record: variant[body],
          wrong: { id: variant.id, url: variant[body].animationUrl!, region: variant.region },
          text: `Don't do this — wrong form: ${variant.label}`,
          more: [`Asked: ${variant.animation}`, `Correction: ${variant.correction}`],
        })),
      ];
      const add = (url: string | undefined, draw: Picture["draw"], shot: Shot, record: VariantReview, ...values: unknown[]) => {
        if (url?.endsWith(".webp")) pictures.push({ key: url.replace(/^\//, ""), poseId: pose.id, body, draw, values: [shot, ...values], shot, record });
      };
      const held = keyframeFrame(pose, media, heldKeyframe(pose));
      add(media.posterUrl, "still", still, media, held, 1024);
      add(media.thumbnailUrl, "thumbnail", still, media, held, 512);
      media.keyframeStillUrls?.forEach((url, i) => add(url, "still", still, media, keyframeFrame(pose, media, i), 1024));
      for (const { record, wrong, text, more = [] } of clips) {
        if (!record?.animationUrl) continue;
        const name = record.animationUrl.slice("/data/clips/".length, -".bin".length);
        forms.push({ pose, body, record, name, text });
        // A wrong form has the frames of the correct form.
        const clip: ClipRecord = wrong ? media : record;
        const of = (shot: Shot): Shot => ({ ...shot, ...(wrong ? { wrong } : { url: record.animationUrl! }) });
        add(record.stillUrl, "still", of(still), record, wrong ? held : clip.clips!.hold.startFrame, 1024);
        // The first keyframe is the start.
        const keyframes = pose.media.keyframes.map(({ label }, i): [string, number] => [label, keyframeFrame(pose, clip, i)]).slice(1);
        for (const [label, segment, share] of MOMENTS[pose.id] ?? []) {
          const range = clip.clips![segment];
          if (range) keyframes.push([label, range.startFrame + Math.round(share * (range.endFrame - range.startFrame))]);
        }
        const title = [`${pose.name}, ${body} · ${name}`, text, ...more];
        add(`sheets/${name}.webp`, "sheet", of({ ...base, keyframes }), record, title);
        add(`sheets/${name}-loop.webp`, "loop", of({ ...base, keyframes }), record, title);
      }
    }
  }
  return { forms, pictures };
}

/** The entry of a picture for review/pictures.json. `code` is the hash of what draws it. */
export function drawnFrom({ draw, values, shot, body, record }: Picture, read: Read, code: string): { clip: string; from: string } {
  const open = (url: string) => {
    const file = read(url);
    if (!file) throw new Error(`${url} is missing`);
    return file;
  };
  const { rig } = readClip(new Uint8Array(open(shot.url).bytes).buffer).header;
  const files = [shot.url, ...(shot.wrong ? [shot.wrong.url] : []), `/data/rigs/${rig}.json`, `/data/rigs/${rig}.bin`, `/data/skins/${body}.jpg`];
  return { clip: open(record.animationUrl!).hash, from: sha256(JSON.stringify([draw, values, files.map((url) => [url, open(url).hash]), code])) };
}

/** What is wrong with the pictures and the list. `open` reads a file below review/, or one that has moved to public/ with its clip. */
export function checkReview(poses: Pose[], drawn: Drawn, list: string, read: Read, open: (key: string) => Uint8Array | undefined, code: string): string[] {
  const { forms, pictures } = reviewPictures(poses);
  const problems: string[] = [];
  // Without its default clip, a body has no forms above, but its other clips still need a review.
  const listed = new Set(forms.map(({ record }) => record));
  for (const { record } of poses.flatMap(clipRecords)) {
    if (record.animationUrl && !listed.has(record)) problems.push(`${record.animationUrl} has no pictures for the review, because its pose has no default clip on this body`);
  }
  for (const pose of poses) {
    const stills = [
      ...[pose.media, pose.media.female]
        .filter(({ animationUrl }) => animationUrl)
        .flatMap((media) => [media.posterUrl, media.thumbnailUrl, ...(media.keyframeStillUrls ?? [])]),
      // Those of the modifications and the wrong forms.
      ...clipRecords(pose).map(({ record }) => (record.animationUrl ? record.stillUrl : undefined)),
    ];
    for (const url of stills) if (url && !url.endsWith(".webp")) problems.push(`${url} is not a picture of the clip of ${pose.id}: npm run review:render -- ${pose.id}`);
  }
  for (const picture of pictures) {
    const { key, poseId } = picture;
    const [now, then, file] = [drawnFrom(picture, read, code), drawn[key], open(key)];
    const redraw = `npm run review:render -- ${poseId}`;
    if (!then || !file) problems.push(`review/${key} is missing: ${redraw}`);
    else if (then.from !== now.from || then.clip !== now.clip) problems.push(`review/${key} was drawn from other files or text than those of today: ${redraw}`);
    else if (then.file !== sha256(file)) problems.push(`review/${key} is not the picture that was drawn: ${redraw}`);
  }
  if (list !== signOffList(forms, drawn)) problems.push("review/SIGNOFF.md does not fit the clips and their pictures: npm run review:render");
  return problems;
}

/** The list of every clip that needs its own sign-off. The hash is that of the clip that the sheet shows, also when the clip has changed since. */
export function signOffList(forms: Form[], drawn: Drawn): string {
  const lines = [
    "# Sign-off list",
    "",
    "`npm run review:render` writes this file. Every line needs its own yes or no from Claude, in the safety review,",
    "with the checklist in section 6 of [content/poses.md](../content/poses.md). [README.md](README.md) says how to",
    "look at the clips, what to decide, and how to record an approval. The sheet shows every keyframe, and the way in and out, from",
    "the front, the side, and three-quarters, and a wrong form also from the back.",
    "The loop shows frames in the order they play: from the entrance into the hold, and two times over the seam of the hold.",
  ];
  let last: Pose | undefined;
  for (const { pose, body, record, name, text } of forms) {
    if (pose !== last) lines.push("", `## ${pose.name}`, "", "| Clip | Body | Pictures | Status | File of the pictures (SHA-256) |", "| --- | --- | --- | --- | --- |");
    last = pose;
    const shown = [`sheets/${name}.webp`, `sheets/${name}-loop.webp`].map((key) => drawn[key]?.clip);
    const hash = shown[0] && shown[0] === shown[1] ? `\`${shown[0].slice(0, 12)}\`` : "not drawn yet";
    lines.push(`| ${text} | ${body} | [sheet](sheets/${name}.webp), [loop](sheets/${name}-loop.webp) | ${record.animationStatus} | ${hash} |`);
  }
  return `${lines.join("\n")}\n`;
}

/** The entries after some pictures were drawn. Those of the others stay as they were, and those of pictures that are no longer used go. */
export function redrawn(pictures: Picture[], before: Drawn, now: Drawn): Drawn {
  const keys = new Set(pictures.map(({ key }) => key));
  return Object.fromEntries(Object.entries({ ...before, ...now }).filter(([key]) => keys.has(key)).sort(([a], [b]) => (a < b ? -1 : 1)));
}
