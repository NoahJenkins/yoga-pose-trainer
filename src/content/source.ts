import { createHash } from "node:crypto";
import { z } from "zod";
import { checkClips, noFindings, type Read } from "./clips.ts";
import { checkPictures } from "./pictures.ts";
import {
  EXCLUDED_POSE_NAMES, EXCLUDED_PRACTICE_NAMES, PLACEHOLDER_STILL, REGIONS, bodyMediaSchema, clipRecords, picturesOf,
  findExcluded, poseSchema, publishedPosesSchema, reviewPosesSchema, safetySchema, variantReviewSchema,
  type ClipRecord, type Pose, type SafetyContent, type VariantReview,
} from "./schema.ts";

/**
 * Turns Wanda's content/poses.md and our content/media.json into the published content. It runs at build time and in
 * tests, never in the browser. Anything it does not recognize is an error, so that no safety text is lost silently.
 */

/** Add 1 whenever the disclaimer in content/poses.md changes, so that everyone sees the new text. */
const DISCLAIMER_VERSION = 1;
/** Who signs off clips and pictures, by Noah's decision. */
const REVIEWER = "Claude";
/**
 * The approvals of Cat–Cow by Codex on January 1, 2027, before that decision: the address, `contentHash`, and `reviewHash` of each clip,
 * and the `stillsReviewHash` of each set of pictures. A changed file needs Claude. Never add to them.
 */
const SIGNED_BY_CODEX = new Set([
  "/data/clips/cat-cow-male.bin 6bc65c9483ad3b7ba70dfd22c113c0c93d64b3dc4d929cc3205b7090dec7eae4 871145a6bf57b6b1aef852bc60535b4bb60cde0d7c3f98f64931ad1e23ed6175",
  "/data/clips/cat-cow__modified-male.bin 689dce6d1053c0ea2c71970b0341cdd2dbe3efd0bf3fc6722ce0a845c8ccfb6d b96f8ab75ca1c127673a3b43d0f991db90a5dd61de285d81133ad064ac97cfb0",
  "/data/clips/cat-cow__wrong__mostly-the-neck-moves-male.bin fb4e1697e9e4bebf3dae6f6d1d74c0db67e5d289d2e392f527c2e9338aff18a6 4fbaa26c481abf2c8665cc9782274f5ea653af68dae02ed1bdc08d58d3a5e1fb",
  "/data/clips/cat-cow__wrong__sagging-between-shoulders-male.bin cdda04c24f30abf56375a3a0c361ff3defb259173e0591f7251f74b1eef5ca0f e96b01352c0dd6f0689711218bdfc9c69247a20a8d8d67e27694b16eb278038d",
  "/data/clips/cat-cow-female.bin dec07183c1ed990a3bd1d8c020fbcdd9485d4aa772282b5a22effc84c42eac02 de266e709d0d2a3a286dae68115b9411725be7ef8fd611f3572b703b932ab80a",
  "/data/clips/cat-cow__modified-female.bin b58ba4800b44ea798de13d2bab717819d25af2004b12a576d7a190b8fdb8a74b 4707a3fa64ddb3136e0481b1036793095e3b78b846e3fda2a578388363870a3a",
  "/data/clips/cat-cow__wrong__mostly-the-neck-moves-female.bin ff114a1cbc08f039b24f45dc1b7cd617b251feb6c105ea4fce1c916b84d6afc6 2193419ddfbd62cd0ce53bdd778bdaf64ee436636fcd7f568287fcce26a06dcf",
  "/data/clips/cat-cow__wrong__sagging-between-shoulders-female.bin 01d463b4bb55025df7d8d01cd53bbf7f83b1ff078167946b0ceead65b08f7763 d1f68165ada587b9ce1555c7fe6e665ba73a0da5c29080db2e564c722711ec56",
  "c452cee9020b73f9fe31316fbdf159393c16a4465456bd74118e5f98e9848af2",
  "b29720d328cbbd72c55961db29198f5ad7c8e278227970d5e20c9f7ed4066c52",
]);
/** Emma's spec §11.5. */
const SHORT_NOTE =
  "Educational use only, not medical advice. Never force a pose. Stop if you feel pain or dizziness.";

const POSE_FIELDS = [
  "id", "english_name", "sanskrit_name", "sanskrit_ascii", "category", "difficulty", "cues", "common_mistakes",
  "modifications", "contraindications", "easier", "harder", "keyframes", "caution_flags", "muscles_working",
  "muscles_stretched", "wrong_form_variants", "text_only_mistakes", "summary", "benefits", "flashcard_key_info",
  "alt_text",
];

/** content/media.json: what the animation pipeline and its reviews add to Wanda's text. */
/** A record cannot say that its own pictures are held back: only the build finds that out. */
const recordedMedia = bodyMediaSchema.refine((media) => !media.stillsHeldBack, {
  path: ["stillsHeldBack"], message: "only the build sets this",
});
const mediaFileSchema = z.strictObject({
  mistakeVariants: z.record(
    z.string(),
    z.strictObject({
      region: z.enum(REGIONS),
      male: variantReviewSchema.optional(),
      female: variantReviewSchema.optional(),
    }),
  ),
  poses: z.record(
    z.string(),
    z.strictObject({ male: recordedMedia.optional(), female: recordedMedia.optional() }),
  ),
});
export type MediaFile = z.input<typeof mediaFileSchema>;

function parse<Schema extends z.ZodType>(what: string, schema: Schema, value: unknown): z.infer<Schema> {
  const result = schema.safeParse(value);
  if (!result.success) throw new Error(`${what} is not valid:\n${z.prettifyError(result.error)}`);
  return result.data;
}

function fail(message: string): never {
  throw new Error(`content/poses.md: ${message}`);
}

/** The text between two headings; the end is the next heading of the same or a higher level. */
function section(markdown: string, heading: string): string {
  const lines = markdown.split("\n");
  const start = lines.findIndex((line) => line.startsWith(heading));
  if (start < 0) fail(`no heading "${heading}"`);
  const level = heading.indexOf(" ");
  const length = lines.slice(start + 1).findIndex((line) => new RegExp(`^#{1,${level}} `).test(line));
  return lines.slice(start + 1, length < 0 ? undefined : start + 1 + length).join("\n");
}

/** `a`, `b` → ["a", "b"] */
function idList(value: string): string[] {
  if (!/^`[^`]+`(, `[^`]+`)*$/.test(value)) fail(`expected a list of ids in backticks, found "${value}"`);
  return value.split(", ").map((id) => id.slice(1, -1));
}

const quotedIds = (value: string) => [...value.matchAll(/`([^`]+)`/g)].map((match) => match[1]!);

function tableRows(markdown: string): [string, string][] {
  return markdown
    .split("\n")
    .filter((line) => line.startsWith("|"))
    .slice(2)
    .map((line) => {
      const cells = line.split("|").map((cell) => cell.trim());
      if (cells.length !== 4) fail(`expected two table columns in "${line}"`);
      return [cells[1]!, cells[2]!];
    });
}

/** "- **Title:** text" and "1. **Title.** text" */
function titledList(markdown: string) {
  return markdown
    .split("\n")
    .filter((line) => /^(- |\d+\. )/.test(line))
    .map((line) => {
      const match = /^(?:- |\d+\. )\*\*(.+?)[:.]\*\* (.+)$/.exec(line);
      if (!match) fail(`expected a bold title in "${line}"`);
      return { title: match[1]!, text: match[2]! };
    });
}

/** Every line that is not part of a list, table, quote, or heading. Wanda states rules there too. */
const prose = (markdown: string) =>
  markdown.split("\n").filter((line) => line.trim() && !/^(- |\d+\. |\||>|#)/.test(line));

/** The part of a section above its first subheading. */
const intro = (markdown: string) => markdown.split(/^### /m)[0]!;

/** One bullet or numbered line under a field, with the lines indented below it. */
interface Item {
  text: string;
  details: string[];
}
interface Field {
  value: string;
  items: Item[];
}

function parseFields(name: string, block: string): Map<string, Field> {
  const fields = new Map<string, Field>();
  let field: Field | undefined;
  for (const line of block.split("\n")) {
    if (!line.trim()) continue;
    const start = /^- \*\*(\w+)\*\*:(.*)$/.exec(line);
    const item = /^ {2}(?:- |(\d+)\. )(.+)$/.exec(line);
    const detail = /^ {4}(\S.*)$/.exec(line);
    if (start) {
      if (fields.has(start[1]!)) fail(`${name} has two ${start[1]} fields`);
      field = { value: start[2]!.trim(), items: [] };
      fields.set(start[1]!, field);
    } else if (item && field) {
      if (item[1] && Number(item[1]) !== field.items.length + 1) fail(`${name}: wrong number in "${line}"`);
      field.items.push({ text: item[2]!, details: [] });
    } else if (detail && field?.items.length) {
      field.items.at(-1)!.details.push(detail[1]!);
    } else {
      fail(`${name}: cannot read the line "${line}"`);
    }
  }
  return fields;
}

const slug = (label: string) =>
  label.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Start and entry frames make the entrance; "Pose" is the hold. Cat–Cow's moving frames are its hold. */
const CLIP_OF_LABEL = {
  Start: "enter", Entry: "enter", Pose: "hold", Cow: "hold", Cat: "hold", Neutral: "hold", Exit: "exit",
} as const;

function keyframesOf(name: string, items: Item[]) {
  const elapsed = { enter: 0, hold: 0, exit: 0 };
  return items.map(({ text }) => {
    const match = /^(\d+(?:\.\d+)?) s — ((\w+)(?: \([^)]*\))?: .+)$/.exec(text);
    const label = match?.[3] as keyof typeof CLIP_OF_LABEL;
    const clip = CLIP_OF_LABEL[label];
    if (!match || !clip) fail(`${name}: cannot read the keyframe "${text}"`);
    const durationSec = Number(match[1]);
    const time = elapsed[clip];
    elapsed[clip] += durationSec;
    return { step: match[2]!, keyframe: { label, durationSec, clip, time } };
  });
}

function parsePose(name: string, fields: Map<string, Field>, order: number, media: z.infer<typeof mediaFileSchema>) {
  for (const key of fields.keys()) if (!POSE_FIELDS.includes(key)) fail(`${name} has an unknown field ${key}`);
  const get = (key: string) => fields.get(key) ?? fail(`${name} has no ${key}`);
  const inline = (key: string) => {
    const { value, items } = get(key);
    if (!value || items.length) fail(`${name}: ${key} must be one line of text`);
    return value;
  };
  const items = (key: string) => {
    const { value, items } = get(key);
    if (value || !items.length) fail(`${name}: ${key} must be a list`);
    return items;
  };
  const list = (key: string) =>
    items(key).map((item) => (item.details.length ? fail(`${name}: ${key} has nested lines`) : item.text));
  const isNone = (key: string) => /^none\b/.test(get(key).value) && Boolean(inline(key));
  const muscles = (key: string, none: string[]) => {
    const value = inline(key);
    return none.includes(value) ? [] : value.split(", ").map((muscle) => ({ name: muscle, share: 1 }));
  };

  const id = idList(inline("id"))[0]!;
  if (inline("english_name") !== name) fail(`the heading "${name}" is not the pose's english_name`);
  const commonMistakes = list("common_mistakes");

  const mistakeVariants = (isNone("wrong_form_variants") ? [] : items("wrong_form_variants")).map((item) => {
    const values = new Map(
      [item.text, ...item.details].map((line): [string, string] => {
        const at = line.indexOf(": ");
        return [line.slice(0, at), line.slice(at + 2)];
      }),
    );
    const keys = ["label", "source_mistake", "animation", "correction"];
    if (item.details.length !== 3 || !keys.every((key) => values.has(key))) {
      fail(`${name}: a wrong-form variant needs ${keys.join(", ")}`);
    }
    const label = values.get("label")!;
    const mistakeIndex = commonMistakes.indexOf(values.get("source_mistake")!);
    if (mistakeIndex < 0) fail(`${name}: the source_mistake of "${label}" is not one of its common_mistakes`);
    const variantId = `${id}__${slug(label)}`;
    const reviewed = media.mistakeVariants[variantId];
    if (!reviewed) throw new Error(`content/media.json has no highlight region for the mistake variant ${variantId}`);
    return {
      id: variantId,
      mistakeIndex,
      label,
      animation: values.get("animation"),
      correction: values.get("correction"),
      region: reviewed.region,
      male: reviewed.male ?? { animationStatus: "none" },
      female: reviewed.female ?? { animationStatus: "none" },
    };
  });

  const [front, back, ...rest] = items("flashcard_key_info");
  if (!front?.text.startsWith("front: ") || back?.text !== "back:" || rest.length) {
    fail(`${name}: flashcard_key_info needs front and back`);
  }

  const keyframes = keyframesOf(name, items("keyframes"));
  const easier = idList(inline("easier"));
  const harder = idList(inline("harder"));
  const altText = inline("alt_text");
  const noMedia = { animationStatus: "none", posterUrl: PLACEHOLDER_STILL, thumbnailUrl: PLACEHOLDER_STILL };

  return {
    id,
    order,
    name,
    sanskritName: inline("sanskrit_name"),
    sanskritSimple: inline("sanskrit_ascii"),
    categories: inline("category").split(", "),
    difficulty: Number(inline("difficulty")),
    summary: inline("summary"),
    benefits: list("benefits"),
    steps: keyframes.map(({ step }) => step),
    cues: list("cues"),
    commonMistakes,
    mistakeVariants,
    textOnlyMistakes: isNone("text_only_mistakes") ? [] : list("text_only_mistakes"),
    modifications: list("modifications").map((text, i) => ({ title: `Modification ${i + 1}`, text })),
    cautions: list("contraindications"),
    cautionFlags: isNone("caution_flags") ? [] : idList(inline("caution_flags")),
    easier,
    harder,
    relatedPoseIds: [...new Set([...easier, ...harder])],
    targetMuscles: {
      working: muscles("muscles_working", ["none (rest)"]),
      stretched: muscles("muscles_stretched", ["none (rest)", "none (no primary stretch)"]),
    },
    flashcardKeyInfo: {
      front: front.text.slice("front: ".length),
      back: back.details.map((line) => line.replace(/^- /, "")),
    },
    altText,
    media: {
      ...(media.poses[id]?.male ?? noMedia),
      altText,
      playback: keyframes.some(({ keyframe }) => keyframe.label === "Pose") ? "hold" : "alternate",
      keyframes: keyframes.map(({ keyframe }) => keyframe),
      female: media.poses[id]?.female ?? noMedia,
    },
  };
}

function parseSafety(markdown: string): SafetyContent {
  const flagSection = section(markdown, "### Caution flag vocabulary");
  const starterSection = section(markdown, "### Recommended starter set");
  const transitionSection = section(markdown, "### Allowed transitions");
  const rules = intro(section(markdown, "## 2. "));
  if (prose(rules).length) fail(`site-wide safety rules must be a list, found "${prose(rules)[0]}"`);
  const flows = intro(section(markdown, "## 4. "));
  const sequencing = intro(section(markdown, "## 5. "));
  const paragraph = (start: string) =>
    flows.split("\n").find((line) => line.startsWith(start)) ?? fail(`no line starts with "${start}"`);
  const allowlist = paragraph("`");
  const transitions: Record<string, string[]> = {};
  for (const [from, to] of tableRows(transitionSection)) {
    const id = idList(from)[0]!;
    if (transitions[id]) fail(`two rows of allowed transitions for ${id}`);
    transitions[id] = to === "— (end)" ? [] : idList(to);
  }
  return parse("The safety content", safetySchema, {
    disclaimerVersion: DISCLAIMER_VERSION,
    disclaimer: section(markdown, "## 1. ")
      .split("\n")
      .filter((line) => line.startsWith("> "))
      .map((line) => line.slice(2)),
    disclaimerRules: prose(section(markdown, "## 1. ")),
    shortNote: SHORT_NOTE,
    rules: titledList(rules),
    cautionFlags: Object.fromEntries(tableRows(flagSection)),
    cautionFlagRules: prose(flagSection),
    excludedPoses: EXCLUDED_POSE_NAMES,
    excludedPractices: EXCLUDED_PRACTICE_NAMES,
    starterDeck: starterSection
      .split("\n")
      .filter((line) => /^\d+\. /.test(line))
      .flatMap(quotedIds),
    starterDeckRules: prose(starterSection),
    flows: {
      allowedPoseIds: idList(allowlist.replace(/\.$/, "")),
      excludedPoseIds: quotedIds(paragraph("Exclude from auto-generated flows:")),
      rules: [...prose(flows).filter((line) => line !== allowlist), ...prose(sequencing), ...prose(transitionSection)],
      sequencingRules: titledList(sequencing),
      allowedTransitions: transitions,
    },
  });
}

/** Leaves out the file, frames, and pictures of a clip that is not approved. */
function publishClip<Clip extends VariantReview>(record: Clip): Clip {
  if (record.animationStatus === "approved") return record;
  const published: Record<string, unknown> = { ...record };
  for (const key of ["animationUrl", "clips", "contentHash", "reviewHash", "reviewedBy", "stillUrl", "props", "note"]) delete published[key];
  return published as Clip;
}

function publishBody<Body extends Pose["media"]["female"]>(media: Body): Body {
  return {
    ...publishClip(media),
    // Like clips, pictures wait for their approval.
    ...(!media.stillsReviewedBy && {
      posterUrl: PLACEHOLDER_STILL, thumbnailUrl: PLACEHOLDER_STILL, keyframeStillUrls: undefined,
    }),
    ...(media.mirrored && { mirrored: publishClip(media.mirrored) }),
    ...(media.modifications && { modifications: media.modifications.map(publishClip) }),
  };
}

/** Reads, checks, and publishes all content. Throws when anything is wrong. `review` keeps the unapproved clips. */
export function buildContent(
  markdown: string,
  mediaFile: unknown,
  { review = false } = {},
): { poses: Pose[]; safety: SafetyContent } {
  const media = parse("content/media.json", mediaFileSchema, mediaFile);
  const safety = parseSafety(markdown);

  const [intro, ...blocks] = section(markdown, "## 3. ").split(/^### /m);
  const count = Number(/Pose count: (\d+)/.exec(intro!)?.[1]);
  if (blocks.length !== count) fail(`found ${blocks.length} poses, but the pose count says ${count}`);

  const allIds: string[] = [];
  const finished: Pose[] = [];
  blocks.forEach((block, i) => {
    const end = block.indexOf("\n");
    const name = block.slice(0, end).trim();
    const fields = parseFields(name, block.slice(end));
    const id = idList(fields.get("id")?.value ?? fail(`${name} has no id`))[0]!;
    const excluded = findExcluded(id) ?? findExcluded(name);
    if (excluded) fail(`${name} is an excluded pose (${excluded})`);
    if (allIds.includes(id)) fail(`two poses have the id ${id}`);
    allIds.push(id);

    // An unfinished pose may lack fields. Its id is known, so other poses may already link to it.
    const status = fields.get("status")?.value;
    fields.delete("status");
    if (status === "draft") return;
    if (status !== undefined) fail(`${name}: status can only be draft; leave it out when the pose is finished`);

    const pose = parsePose(name, fields, i + 1, media);
    const availableInFlows = safety.flows.allowedPoseIds.includes(id);
    finished.push(parse(`${name} in content/poses.md`, poseSchema, { ...pose, availableInFlows }));
  });

  // Every id anywhere in the source must exist there, also those of poses that are not published.
  const known = (where: string, ids: string[]) => {
    for (const id of ids) if (!allIds.includes(id)) throw new Error(`${where}: there is no pose ${id}`);
  };
  for (const pose of finished) known(`content/poses.md, ${pose.name}`, pose.relatedPoseIds);
  const { allowedPoseIds, excludedPoseIds, allowedTransitions } = safety.flows;
  known("content/poses.md, starter set", safety.starterDeck);
  known("content/poses.md, flow list", [...allowedPoseIds, ...excludedPoseIds]);
  known("content/media.json", Object.keys(media.poses));
  for (const id of allIds) {
    if (!allowedPoseIds.includes(id) && !excludedPoseIds.includes(id)) fail(`§4 does not say if flows may use ${id}`);
  }
  for (const id of Object.keys(media.mistakeVariants)) {
    const pose = finished.find((pose) => id.startsWith(`${pose.id}__`));
    if (pose ? !pose.mistakeVariants.some((variant) => variant.id === id) : !allIds.includes(id.split("__")[0]!)) {
      throw new Error(`content/media.json: there is no mistake variant ${id}`);
    }
  }

  const published = new Set(finished.map(({ id }) => id));
  const onlyPublished = (ids: string[]) => ids.filter((id) => published.has(id));
  const clipOf = <Clip extends VariantReview>(record: Clip) => (review ? record : publishClip(record));
  return {
    poses: parse(
      "The published pose content",
      review ? reviewPosesSchema : publishedPosesSchema,
      finished.map((pose) => ({
        ...pose,
        easier: onlyPublished(pose.easier),
        harder: onlyPublished(pose.harder),
        relatedPoseIds: onlyPublished(pose.relatedPoseIds),
        mistakeVariants: pose.mistakeVariants.map((variant) => ({
          ...variant,
          male: clipOf(variant.male),
          female: clipOf(variant.female),
        })),
        media: review ? pose.media : { ...publishBody(pose.media), female: publishBody(pose.media.female) },
      })),
    ),
    safety: parse("The published safety content", safetySchema, {
      ...safety,
      starterDeck: onlyPublished(safety.starterDeck),
      flows: {
        ...safety.flows,
        allowedPoseIds: onlyPublished(allowedPoseIds),
        excludedPoseIds: onlyPublished(excludedPoseIds),
        allowedTransitions: Object.fromEntries(
          Object.entries(allowedTransitions)
            .filter(([from]) => published.has(from))
            .map(([from, to]) => [from, onlyPublished(to)]),
        ),
      },
    }),
  };
}

/**
 * The gate for the files that ship. Every approved clip is the reviewed file and TalktoFit's player can play it,
 * nothing else that was reviewed with it has changed, every picture can be shown, and no other clip or picture ships.
 * `urls` are the public addresses of the clips and pictures. A review preview may hold drafts that no record names yet,
 * or that changed since the last review, so it only needs clips that play. Pass the same `findings` to every check of a
 * series, so that it looks inside a file again only when the file has changed.
 */
export async function checkAssets(
  poses: Pose[],
  urls: Iterable<string>,
  open: Read,
  { fixtures = false, review = false, findings = noFindings() } = {},
): Promise<void> {
  // Many clips share the big rig, skin, and equipment files, so this opens each file once.
  const files = new Map<string, ReturnType<Read>>();
  const read: Read = (url) => {
    if (!files.has(url)) files.set(url, open(url));
    return files.get(url);
  };
  const shared = checkClips(poses, read, { fixtures, findings });
  if (review) return;

  const problems: string[] = [];
  const known = new Set<string>([PLACEHOLDER_STILL]);
  const checkReviewer = (what: string, reviewer: string | undefined, approval: string) => {
    if (fixtures || reviewer === undefined || reviewer === REVIEWER) return;
    if (reviewer === "Codex" && SIGNED_BY_CODEX.has(approval)) return;
    problems.push(`${what} names the reviewer "${reviewer}", but only ${REVIEWER} signs off`);
  };
  for (const pose of poses) {
    for (const { record } of clipRecords(pose)) {
      if (record.stillUrl) known.add(record.stillUrl);
      checkReviewer(`${pose.id}: ${record.animationUrl}`, record.reviewedBy, `${record.animationUrl} ${record.contentHash} ${record.reviewHash}`);
      if (!record.animationUrl) continue;
      known.add(record.animationUrl);
      if (read(record.animationUrl)?.hash !== record.contentHash) {
        problems.push(`${pose.id}: ${record.animationUrl} changed after its review`);
      }
    }
    for (const media of [pose.media, pose.media.female]) {
      checkReviewer(`${pose.id}: a set of pictures`, media.stillsReviewedBy, media.stillsReviewHash ?? "");
      for (const url of picturesOf(media)) known.add(url);
    }
    for (const { what, field, expected, actual } of reviewHashes(pose, shared, read)) {
      if (actual === expected) continue;
      problems.push(
        `${pose.id}: the approval of ${what} does not cover its current text, muscles, frames, props, pictures, and ` +
          `body and equipment files. After a new safety review, set its ${field} to ${expected}`,
      );
    }
  }
  for (const url of known) if (!read(url)) problems.push(`${url} is missing`);
  for (const url of urls) {
    if (!known.has(url)) problems.push(`${url} is not an approved clip or a picture that is in use`);
  }
  problems.push(...(await checkPictures(poses, read, findings)));
  if (problems.length) throw new Error(`The files in public/ do not match the content:\n${problems.join("\n")}`);
}

const fileHashes = (urls: string[], read: Read) => urls.map((url) => [url, read(url)?.hash]);
const hashOf = (covers: unknown[]) => createHash("sha256").update(JSON.stringify(covers)).digest("hex");
const correctFormOf = (pose: Pose) => [pose.altText, pose.steps, pose.media.keyframes, pose.targetMuscles];

/**
 * The hash that each approval of a pose needs: of everything that was reviewed besides the clip file itself. `shared` has
 * the body, skin, and equipment files of each clip, from `checkClips`.
 */
export function reviewHashes(pose: Pose, shared: Map<VariantReview, string[]>, read: Read) {
  const clips = clipRecords(pose).filter(({ record }) => record.animationStatus === "approved");
  const expectedOf = ({ body, path, record }: (typeof clips)[number]): string => {
    const covers: unknown[] = [fileHashes([...(shared.get(record) ?? []), ...(record.stillUrl ? [record.stillUrl] : [])], read)];
    if (path[0] === "mistakeVariants") {
      const { mistakeIndex, label, animation, correction, region } = pose.mistakeVariants[path[1] as number]!;
      // The player shows a wrong form as a change of the correct one, so its approval needs the same review of that form.
      const base = clips.find((clip) => clip.record === (body === "male" ? pose.media : pose.media.female));
      covers.push(pose.commonMistakes[mistakeIndex], label, animation, correction, region);
      covers.push(base && [base.record.contentHash, expectedOf(base)]);
    } else {
      const { clips, props, note, modificationIndex } = record as ClipRecord & { modificationIndex?: number };
      covers.push(correctFormOf(pose), clips, props);
      if (note) covers.push({ note });
      if (modificationIndex !== undefined) covers.push(pose.modifications[modificationIndex]!.text);
    }
    return hashOf(covers);
  };
  const hashes = clips.map((clip) => {
    const { record } = clip;
    return { what: record.animationUrl!, field: "reviewHash" as const, record, expected: expectedOf(clip), actual: record.reviewHash };
  });

  return [...hashes, ...pictureHashes(pose, read)];
}

/** The hash that the approval of the poster, thumbnail, and keyframe stills of each body needs. */
function pictureHashes(pose: Pose, read: Read) {
  return ([["male", pose.media], ["female", pose.media.female]] as const).flatMap(([body, record]) => {
    const urls = picturesOf(record);
    // The placeholder shows no pose, so it needs no review.
    if (urls.every((url) => url === PLACEHOLDER_STILL)) return [];
    // The pictures show frames of the clip, and the props are named below them.
    const clip = record.animationStatus === "approved" && [record.contentHash, record.clips, record.props];
    const expected = hashOf([correctFormOf(pose), fileHashes(urls, read), clip]);
    const what = `the ${body} pictures`;
    return [{ what, field: "stillsReviewHash" as const, record, expected, actual: record.stillsReviewHash }];
  });
}

/**
 * Puts the placeholder in place of pictures that are not the approved ones any more, or that have no hash yet, until their next
 * safety review. So a new picture never ships unseen, and does not stop the site or the approved clip. Changes `poses`, and
 * gives the files to leave out of the site and what to tell the developer. `checkAssets` still refuses such a picture.
 */
export function holdBackStills(poses: Pose[], open: Read): { heldBack: string[]; notes: string[] } {
  const heldBack = new Set<string>();
  const notes: string[] = [];
  for (const pose of poses) {
    for (const { what, record, expected, actual } of pictureHashes(pose, open)) {
      if (actual === expected) continue;
      notes.push(
        `${pose.id}: ${what} show the placeholder, because their approval does not cover the current pictures, text, and clip. ` +
          `After a new safety review, set their stillsReviewHash to ${expected}`,
      );
      for (const url of picturesOf(record)) heldBack.add(url);
      Object.assign(record, { posterUrl: PLACEHOLDER_STILL, thumbnailUrl: PLACEHOLDER_STILL, stillsHeldBack: true });
      for (const key of ["keyframeStillUrls", "stillsReviewedBy", "stillsReviewHash"] as const) delete record[key];
    }
  }
  // Another record may use the same file with an approval that still covers it.
  for (const pose of poses) {
    for (const url of [pose.media, pose.media.female].flatMap(picturesOf)) heldBack.delete(url);
    for (const { record } of clipRecords(pose)) if (record.stillUrl) heldBack.delete(record.stillUrl);
  }
  return { heldBack: [...heldBack], notes };
}
