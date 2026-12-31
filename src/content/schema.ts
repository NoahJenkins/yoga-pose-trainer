import { z } from "zod";

/** The pose and safety content the site serves. docs/ARCHITECTURE.md maps Wanda's fields to these names. */

export const MUSCLE_GROUPS = [
  "Glutes", "Core", "Quads", "Hamstrings", "Front Delts", "Upper Back", "Triceps", "Traps", "Biceps", "Calves",
  "Forearms", "Lower Back", "Chest", "Lats", "Adductors", "Rear Delts", "Side Delts", "Hip Flexors", "Obliques",
  "Abductors", "Tibialis", "Neck",
] as const;

export const CATEGORIES = [
  "standing", "balance", "seated", "kneeling", "prone", "supine", "twist", "hip-opener", "backbend", "forward-fold",
  "rest",
] as const;

export const CAUTION_FLAGS = [
  "head-below-heart", "arms-overhead", "mild-inversion", "prone-pregnancy", "supine-pregnancy", "pregnancy-modify",
  "knee-load", "wrist-load", "shoulder-load", "hip-load", "backbend", "twist", "balance",
] as const;

/** The areas TalktoFit can highlight on a wrong form. */
export const REGIONS = [
  "back", "torso", "elbows", "knees", "hips", "shoulders", "neck", "feet", "wrists", "chest", "arms",
] as const;

export const PROPS = ["mat", "block", "strap", "bolster", "chair", "wall"] as const;

/** These stay in the library, but no generated flow may use them. */
export const NEVER_IN_FLOWS: readonly string[] = ["legs-up-the-wall", "garland-pose"];

/** Shown for a pose that has no picture yet. It shows no pose, so do not describe it with the pose's alt text. */
export const PLACEHOLDER_STILL = "/poses/placeholder.svg";

/** English and Sanskrit names of the poses Wanda excludes. Matched against lowercase text without accents. */
const EXCLUDED_POSES: Record<string, RegExp> = {
  // Wanda includes Head-to-Knee Pose (Jānu Śīrṣāsana) and Bridge Pose (Setu Bandha Sarvāṅgāsana).
  headstand: /head ?stand|(?<!\bjanu )\bsh?irsh?asana/,
  shoulderstand: /shoulder ?stand|(?<!\bsetu bandha )sarvangasana/,
  plow: /\bplow\b|\bplough\b|\bhalasana/,
  handstand: /hand ?stand|adho mukha vrks/,
  "forearm stand": /forearm (stand|balance)|pincha mayurasana/,
  "full wheel": /\bwheel\b|urdhva dhanurasana|\bchakrasana|upward bow/,
};

/** Breathing in or out, as an instruction. "Breathe in and out" has no place for a pause. */
const BREATH = String.raw`\b(?:breath(?:e|es|ing)? (?:in|out)\b(?! and (?:in|out)\b)|(?:inhal|exhal)(?:e|es|ed|ing|ation)\b)`;
/** The start of a breath, also as "take a deep breath" and "fill your lungs". Several breaths are no single one to hold. */
const INHALE = String.raw`(?:${BREATH}|\b(?:tak|draw|get|suck|gulp|sip|grab|hav)(?:e|es|ing|s|p?ing)? (?:in )?(?:(?:a|an|one|another|your|the|that|this) )(?:[\w,]+ ){0,3}breath\b(?: in\b)?|\b(?:fill|empty)(?:ing)? (?:(?:your|the) )?(?:lungs|chest|belly)(?: with (?:air|breath))?)(?: \w+ly)?(?: through (?:\w+ )?(?:nose|mouth|nostrils))?`;
/** What someone could be told not to do with "it", the breath. "Do not hold it" and "keep it steady" are good advice. */
const KEEP_IT = String.raw`(?<!\b(?:not|don['’]t|never|without|avoid|no) (?:\w+ )?)\b(?:hold|keep|retain|trap|lock|suspend|contain)(?:p?ing)? (?:it|that breath|the air|that air)\b(?! (?:\w+ )?(?:mov|flow|go|com|stead|smooth|slow|even|eas|soft|calm|relax|natural|light|gentl|continu|regular|quiet|deep|long|full|comfortabl))`;
/** The end of a breath, also as "let it out". */
const RELEASE = String.raw`(?:${BREATH}|\b(?:let(?:ting)? (?:it|(?:the|your|that) (?:breath|air)) (?:all )?(?:out|go)\b|let(?:ting)? (?:go of|out) (?:it|(?:the|your|that) (?:breath|air))\b|(?:releas|expel)(?:l?ing|e)? (?:it|(?:the|your|that) (?:breath|air))\b|(?:blow|push|sigh)(?:ing)? (?:it|(?:the|your) (?:breath|air)) out\b|empty(?:ing)? (?:(?:your|the) )?(?:lungs|chest|belly)\b))`;
/** Someone told not to do what comes next. */
const NOT = String.raw`(?<!\b(?:not|don['’]t|never|without|avoid|no) (?:\w+ )?)`;
/**
 * Counting as a step of its own: "count to five", "count a little". Not "breathe in as you count to five", "for a slow
 * count of five", or "count your breaths".
 */
const COUNT = String.raw`${NOT}(?<!\b(?:while|as|as you|while you) (?:\w+ly )?)(?<!\b(?:a|an|the|one|each|every|that|this|your|same) (?:(?!(?:and|then|but|or) )\w+ ){0,2})(?:\bcount(?:ing)?|(?<=(?:\b(?:and|then|but)|[.,;:!]) )counts)\b(?! of\b)(?! (?:(?!(?:and|then|but|before|until|after|while|with|without) )\w+ ){0,2}breaths?\b)`;
/** Some time between two parts of a breath. */
const TIME = String.raw`\b(?:seconds?|counts|count of|(?:a|one) count|beats?|heartbeats?|moments?|minutes?|while)\b`;
/** "Pause without straining" and "pause for three breaths" keep the breath moving. */
const WAIT = String.raw`${NOT}\b(?:(?:wait|paus|linger)(?:e|es|s|ing)?|hold(?:ing)?(?= (?:it|for|there|here|\d+)\b|[.,;:!]|$))\b(?! (?:\w+ )?for (?:\w+ ){1,3}breaths)`;
/** The same without a wait or an exact time: "stay a little", "stop briefly", "stop, then". */
const STAY = String.raw`${NOT}\b(?:(?:stay|rest|remain|stop|halt|freeze)(?:p?ing)?(?: (?:here|there|still|quiet))?(?: for)? (?:just )?(?:a (?:little|bit)(?: (?:bit|longer|while))?|a few|briefly|awhile|longer)|(?:stop|halt|freeze)(?: (?:here|there))?)(?=[.,;:!]| (?:and|then|but|before)\b|$)`;

/** Breathing that goes on. "Stop breathing normally" and "wait before breathing normally" are no such advice. */
const MOVING = String.raw`(?<!\b(?:not|don['’]t|never|without|avoid|no|stop|instead of|before|until|after) (?:\w+ )?)\b(?:(?:keep|continu|carry(?:ing)? on|go(?:ing)? on)(?:e|ing)? (?:on )?(?:\w+ly )?(?:to breathe|breathing)\b(?! out\b)|breath(?:e|ing) (?:\w+ly and )?(?:normal|natural|free|continuous|stead|even|eas|comfortab|gent|soft|slow|calm|quiet|smooth|regular)\w*ly\b|(?:keep|let)(?:ting|ing)? (?:the|your) breath(?:ing)? (?:\w+ly )?(?:mov|flow|go(?:ing)?\b))|\bwithout (?:hold|paus|stopp|interrupt)ing (?:the|your) breath(?:ing)?\b`;
/**
 * Where one step of an instruction ends. "Pause here and keep breathing" is one step, but "wait five seconds and continue
 * breathing" is two.
 */
const STEP = /([.,;:!?]|\bthen\b|(?<!\b(?:wait|pause|hold|stay|rest|remain|linger)(?: here| there| still)? )\b(?:and|but)\b|\b(?:and|but)\b(?! keep\b))/;
const breathStart = new RegExp(INHALE);
const moving = new RegExp(MOVING);
/** A count or a stay right after "keep breathing" in the same sentence goes with it. A wait or a hold does not. */
const alongside = new RegExp(String.raw`^\s*(?:${COUNT}|(?:stay|rest|remain)(?:ing)?\b|\w+ly(?: (?:for|as|while)\b|\s*$))`);

/** The text without the steps that keep the breath moving, because time in those is no pause: only their breath stays. */
function withoutMovingSteps(value: string) {
  let on = false;
  const steps = value.split(STEP).map((step, i) => {
    if (i % 2) {
      if (step !== "," && step !== "and") on = false;
      return step;
    }
    if (!step.trim()) return step;
    on = moving.test(step) || (on && alongside.test(step));
    return on ? ` ${breathStart.exec(step)?.[0] ?? ""} moving ` : step;
  });
  return steps.join("").replace(/\s+/g, " ").replace(/ (?=[.,;:!?])/g, "");
}

/**
 * Ways to tell someone to hold the breath. This catches the usual wordings, not every possible one: Wanda's review of
 * the text stays the real safeguard.
 */
const HELD_BREATH = new RegExp([
  String.raw`breath retention|kumbhaka|\bbreath ?hold`,
  // "pause your breathing" and "hold each breath", but not "stop if breathing hurts" or "hold for five breaths"
  String.raw`\b(?:hold|paus|stop|retain|suspend|restrain|lock|trap|ceas|halt)(?:p?ing|e|s)? (?:(?:the|your|a|an|each|every|this|that|any) )?(?:(?!(?:for|if|when|while|and|with|between|to|as|or|once|until|before|after) )\w+ )?(?:breath|breathing|inhale|exhale|inhalation|exhalation)\b`,
  String.raw`\b(?:keep|hold)(?:ing)? (?:(?:the|your) )?(?:breath|air) in\b(?! (?:the|your|mind)\b)`,
  String.raw`\b(?:do not|don['’]t|without) breath(?:e|ing)\b(?=[.,;:!]| (?:for|until|while|in|out)\b|$)|\b(?:full|empty) lungs\b|\blungs (?:full|empty)\b`,
  // "do not exhale for five seconds", "keep the air in your lungs"
  String.raw`\b(?:do not|don['’]t|without|avoid) (?:inhal|exhal)(?:e|ing)\b(?=[.,;:!]| (?:for|until|while|yet)\b|$)`,
  String.raw`\b(?:keep|hold)(?:ing)? (?:(?:the|your|that|all) )?(?:air|breath) (?:in|inside)(?: of)? (?:(?:the|your) )?(?:lungs|chest|body)\b`,
  // "take a breath and hold it", "breathe in deeply. Keep it there"
  String.raw`(?:${INHALE}|\bbreath\b)(?: \w+){0,2}[.,;:!]?(?: and| then| but)* ${KEEP_IT}`,
  // "exhale after five seconds"
  String.raw`${RELEASE} (?:only )?after (?:\w+ ){0,3}${TIME}`,
  String.raw`\b(?:delay|postpone)(?:ing)? (?:(?:the|your|each|every) )?(?:next )?(?:breath|inhal|exhal)`,
  String.raw`\b(?:hold|paus)(?:e|ing)? (?:\w+ ){0,4}(?:after|at the (?:top|end|bottom) of) (?:\w+ ){0,3}(?:inhal|exhal|breath)`,
  String.raw`\b(?:stay|wait|rest|remain|linger|stop)(?:p?ing)? (?:\w+ ){0,3}at the (?:top|end|bottom) of (?:\w+ ){0,3}(?:inhal|exhal|breath)`,
].join("|"), "g");

/** A wait between two parts of a breath. Checked without the steps that keep the breath moving. */
const PAUSED_BREATH = new RegExp([
  // "breathe in, then wait", but not "inhale and hold the strap"
  String.raw`${INHALE}(?:(?: \w+){0,3},?|[.;:!])(?: and| then| but)* (?:${WAIT}|${COUNT})`,
  // "breathe in for four, hold for four, breathe out", "inhale, stay still for five seconds, exhale"
  String.raw`${INHALE}.{0,60}(?:${WAIT}|${STAY}|\b(?:hold|stay|rest|keep)(?:ing)?\b.{0,20}${TIME}).{0,60}${RELEASE}`,
  // "take a breath, count to five, and let it out", "inhale. After five seconds, exhale", but not "inhale for four, exhale"
  String.raw`${INHALE}(?:.{0,60}${COUNT}|[^.,;:!]{0,40}(?:[.,;:!]|\bthen\b|\band (?=(?:stay|remain|rest|be|do|keep|stand|sit|lie|after)\b))(?:(?!${BREATH}).){0,40}${TIME}).{0,40}${RELEASE}`,
  // "wait five seconds before breathing out", "pause for a moment, then exhale"
  String.raw`\b(?:wait|paus|hold|stop|linger|delay|count)(?:e|s|p?ing)?\b(?! for (?:\w+ ){1,3}breaths).{0,40}\bbefore (?:(?:you|your|the|next) ){0,2}(?:breath|inhal|exhal|${RELEASE})`,
  String.raw`(?:\b(?:wait|paus)(?:e|s|ing)?\b.{0,20}\b(?:seconds?|counts?|beats?|moments?)\b.{0,15}|${COUNT}.{0,30})${RELEASE}`,
].join("|"), "g");

/** Practices Wanda excludes. "Do not jump" is good advice, so a negated mention is allowed. */
const EXCLUDED_PRACTICES: Record<string, RegExp> = {
  "breath retention (kumbhaka)": HELD_BREATH,
  "forceful breathing (kapalabhati, bhastrika)": /forceful(ly)? breath|breathe forcefully|kapalabhati|bhastrika/g,
  "jumping transitions": /\bjump/g,
  "hot yoga": /\bhot[ -]yoga|\bheated room/g,
  "deep twists during pregnancy": /\bdeep(er)? twist/g,
};
const NEGATED = /\b(do not|don['’]t|never|without|avoid|no) ((?!and |then |but )\w+ ){0,4}$/;

export const EXCLUDED_POSE_NAMES = Object.keys(EXCLUDED_POSES);
export const EXCLUDED_PRACTICE_NAMES = Object.keys(EXCLUDED_PRACTICES);

const plain = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[-_\s]+/g, " ");

/** The first excluded pose or practice that a text teaches, if any. */
export function findExcluded(text: string): string | undefined {
  const value = plain(text);
  for (const [name, pattern] of Object.entries(EXCLUDED_POSES)) if (pattern.test(value)) return name;
  const teaches = (value: string, pattern: RegExp) =>
    [...value.matchAll(pattern)].some((match) => !NEGATED.test(value.slice(0, match.index)));
  for (const [name, pattern] of Object.entries(EXCLUDED_PRACTICES)) if (teaches(value, pattern)) return name;
  return teaches(withoutMovingSteps(value), PAUSED_BREATH) ? "breath retention (kumbhaka)" : undefined;
}

const text = z.string().trim().min(1);
const poseId = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "must be a kebab-case id");
const index = z.int().min(0);
const still = z.string().regex(/^\/poses\/[a-z0-9_/-]+\.(webp|svg)$/, "must be a picture under /poses/");
const titled = z.strictObject({ title: text, text });
const sha256 = z.string().regex(/^[0-9a-f]{64}$/, "must be a SHA-256 in lowercase hex");

export const animationStatus = z.enum(["none", "draft", "pending-review", "approved"]);

/** Frames in the TTF1 file, counted from 0. The end frame is included. */
const frameRange = z
  .strictObject({ startFrame: index, endFrame: index })
  .refine((range) => range.startFrame <= range.endFrame, "startFrame must not be after endFrame");

const segments = z
  .strictObject({ enter: frameRange, hold: frameRange, exit: frameRange.optional() })
  .refine(
    ({ enter, hold, exit }) =>
      enter.endFrame <= hold.startFrame && (!exit || hold.endFrame <= exit.startFrame),
    "clips must run in the order enter, hold, exit",
  );

/** One TTF1 file for one body, with Wanda's approval of exactly that file. */
const approval = {
  animationStatus,
  animationUrl: z
    .string()
    .regex(/^\/data\/clips\/[a-z0-9_-]+-(male|female)\.bin$/, "must be /data/clips/<name>-<male|female>.bin")
    .optional(),
  reviewedBy: text.optional(),
  /** SHA-256 of the reviewed TTF1 file. The build compares it with the file that ships. */
  contentHash: sha256.optional(),
  /**
   * SHA-256 of everything else that Wanda saw: the text, muscles, frames, props, and picture of the record, and the
   * body, skin, and equipment files of its clip. The build compares it, and prints the right value.
   */
  reviewHash: sha256.optional(),
};

/** The placeholder shows no pose, so it is no picture of an approved clip. */
const isMissing = (value: unknown): boolean =>
  !value || value === PLACEHOLDER_STILL || (Array.isArray(value) && (!value.length || value.some(isMissing)));

/** An approved record must say what was approved and by whom, and have the pictures for reduced motion. */
function requireWhenApproved(fields: string[]) {
  return (record: { animationStatus: string }, context: z.RefinementCtx) => {
    if (record.animationStatus !== "approved") return;
    for (const field of fields) {
      if (isMissing((record as Record<string, unknown>)[field])) {
        context.addIssue({ code: "custom", path: [field], message: `an approved clip needs ${field}` });
      }
    }
  };
}
const approvedFile = ["animationUrl", "reviewedBy", "contentHash"];
const approvedClip = [...approvedFile, "clips"];
/** What reduced motion shows in place of the clip. A mirrored clip has none, because only the 3D view offers it. */
const approvedStill = ["stillUrl"];
const approvedStills = ["posterUrl", "thumbnailUrl", "keyframeStillUrls"];

const clip = { ...approval, clips: segments.optional(), props: z.array(z.enum(PROPS)).optional() };

export const bodyMediaSchema = z
  .strictObject({
    ...clip,
    /** Held pose in correct form, 1024² and 512². Shown whenever there is no approved clip. */
    posterUrl: still,
    thumbnailUrl: still,
    /** Who approved the pictures. Not needed for the placeholder, which shows no pose. */
    stillsReviewedBy: text.optional(),
    /** SHA-256 of those pictures and what they show. The build compares it, and prints the right value. */
    stillsReviewHash: sha256.optional(),
    /** One per keyframe, for reduced motion. An approved clip needs them. */
    keyframeStillUrls: z.array(still).optional(),
    /** The left side of a one-sided pose. */
    mirrored: z.strictObject(clip).superRefine(requireWhenApproved(approvedClip)).optional(),
    modifications: z
      .array(
        z
          .strictObject({ modificationIndex: index, ...clip, stillUrl: still.optional() })
          .superRefine(requireWhenApproved([...approvedClip, ...approvedStill])),
      )
      .optional(),
  })
  .superRefine(requireWhenApproved([...approvedClip, ...approvedStills]))
  .refine(
    (media) =>
      [media.posterUrl, media.thumbnailUrl, ...(media.keyframeStillUrls ?? [])].every(
        (url) => url === PLACEHOLDER_STILL,
      ) || media.stillsReviewedBy,
    { path: ["stillsReviewedBy"], message: "pictures of a pose need a reviewer" },
  );

/** A wrong form on one body, approved separately from the correct form. */
export const variantReviewSchema = z
  .strictObject({ ...approval, stillUrl: still.optional() })
  .superRefine(requireWhenApproved([...approvedFile, ...approvedStill]));

const muscles = z
  .array(z.strictObject({ name: z.enum(MUSCLE_GROUPS), share: z.number().gt(0).max(1) }))
  .refine((list) => new Set(list.map((muscle) => muscle.name)).size === list.length, "a muscle is listed twice");

export const poseSchema = z
  .strictObject({
    id: poseId,
    order: z.int().min(1),
    name: text,
    sanskritName: text,
    sanskritSimple: text.regex(/^[\x20-\x7e]+$/, "must be plain ASCII"),
    categories: z.array(z.enum(CATEGORIES)).min(1).max(2),
    difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    summary: text,
    benefits: z.array(text).min(2).max(3),
    /** Wanda's full keyframe texts. media.keyframes has the timing, in the same order. */
    steps: z.array(text).min(3).max(5),
    cues: z.array(text).min(3).max(5),
    commonMistakes: z.array(text).min(2).max(4),
    mistakeVariants: z
      .array(
        z.strictObject({
          id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*__[a-z0-9]+(-[a-z0-9]+)*$/),
          /** Index into commonMistakes. */
          mistakeIndex: index,
          label: text,
          animation: text,
          correction: text,
          region: z.enum(REGIONS),
          male: variantReviewSchema,
          female: variantReviewSchema,
        }),
      )
      .max(3),
    textOnlyMistakes: z.array(text),
    modifications: z.array(titled).min(1).max(2),
    cautions: z.array(text).min(1),
    cautionFlags: z.array(z.enum(CAUTION_FLAGS)),
    /** Links can be empty here: links to poses that are not published yet are left out. */
    easier: z.array(poseId).max(3),
    harder: z.array(poseId).max(3),
    relatedPoseIds: z.array(poseId),
    availableInFlows: z.boolean(),
    targetMuscles: z.strictObject({ working: muscles, stretched: muscles }),
    flashcardKeyInfo: z.strictObject({ front: text, back: z.array(text) }),
    altText: text,
    /** The top-level fields are the male body; `female` has its own files and approvals. */
    media: bodyMediaSchema.safeExtend({
      altText: text,
      /** "alternate" is only for Cat–Cow, whose hold is a loop between two shapes. */
      playback: z.enum(["hold", "alternate"]),
      keyframes: z.array(
        z.strictObject({
          label: text,
          durationSec: z.number().positive(),
          clip: z.enum(["enter", "hold", "exit"]),
          /** Seconds from the start of that clip. */
          time: z.number().min(0),
        }),
      ),
      female: bodyMediaSchema,
    }),
  })
  .superRefine((pose, context) => {
    const fail = (path: PropertyKey[], message: string) => context.addIssue({ code: "custom", path, message });

    const taught = [
      pose.id, pose.name, pose.sanskritName, pose.sanskritSimple, pose.summary, pose.altText,
      ...pose.benefits, ...pose.steps, ...pose.cues, ...pose.easier, ...pose.harder, ...pose.flashcardKeyInfo.back,
      ...pose.modifications.flatMap(({ title, text }) => [title, text]),
      ...pose.mistakeVariants.flatMap(({ label, animation, correction }) => [label, animation, correction]),
    ];
    for (const value of taught) {
      const excluded = findExcluded(value);
      if (excluded) fail([], `teaches excluded content (${excluded}): ${value}`);
    }
    const isTwist = pose.categories.includes("twist") || pose.cautionFlags.includes("twist");
    if (isTwist && !pose.cautionFlags.some((flag) => flag.includes("pregnancy"))) {
      fail(["cautionFlags"], "a twist needs a pregnancy flag");
    }
    if (pose.availableInFlows && NEVER_IN_FLOWS.includes(pose.id)) {
      fail(["availableInFlows"], "this pose must not be used in generated flows");
    }

    pose.mistakeVariants.forEach((variant, i) => {
      if (variant.mistakeIndex >= pose.commonMistakes.length) {
        fail(["mistakeVariants", i, "mistakeIndex"], "does not point to a common mistake");
      }
      if (!variant.id.startsWith(`${pose.id}__`)) fail(["mistakeVariants", i, "id"], "must start with the pose id");
    });
    if (new Set(pose.mistakeVariants.map(({ id }) => id)).size < pose.mistakeVariants.length) {
      fail(["mistakeVariants"], "two variants have the same id");
    }
    pose.textOnlyMistakes.forEach((mistake, i) => {
      if (!pose.commonMistakes.includes(mistake)) fail(["textOnlyMistakes", i], "is not a common mistake");
    });

    const { back } = pose.flashcardKeyInfo;
    const cueCount = back.filter((line) => line.startsWith("Cue: ")).length;
    const cautionCount = back.filter((line) => line.startsWith("Caution: ")).length;
    if (cueCount < 1 || cueCount > 2 || cautionCount !== 1 || back.length !== cueCount + cautionCount) {
      fail(["flashcardKeyInfo", "back"], "needs 1–2 cue lines and exactly one caution line");
    }

    const { media } = pose;
    if (media.altText !== pose.altText) fail(["media", "altText"], "must equal the pose's altText");
    if (media.keyframes.length !== pose.steps.length) fail(["media", "keyframes"], "needs one keyframe per step");
    media.keyframes.forEach((frame, i) => {
      const previous = media.keyframes.slice(0, i).filter(({ clip }) => clip === frame.clip).at(-1);
      if (previous && previous.time >= frame.time) {
        fail(["media", "keyframes", i, "time"], "must be after the previous keyframe of the clip");
      }
    });

    for (const { body, path, record } of clipRecords(pose)) {
      const url = record.animationUrl;
      if (url && !(url.startsWith(`/data/clips/${pose.id}-`) || url.startsWith(`/data/clips/${pose.id}__`))) {
        fail([...path, "animationUrl"], "is a clip of another pose");
      }
      if (url && !url.endsWith(`-${body}.bin`)) fail([...path, "animationUrl"], `is not a clip of the ${body} body`);
    }
    for (const [body, bodyMedia] of [["male", media], ["female", media.female]] as const) {
      const path = body === "male" ? ["media"] : ["media", "female"];
      const stills = bodyMedia.keyframeStillUrls;
      if (stills && stills.length !== pose.steps.length) {
        fail([...path, "keyframeStillUrls"], "needs one picture per keyframe");
      }
      bodyMedia.modifications?.forEach(({ modificationIndex }, i) => {
        if (modificationIndex >= pose.modifications.length) {
          fail([...path, "modifications", i, "modificationIndex"], "does not point to a modification");
        }
      });
    }
  });

export type Pose = z.infer<typeof poseSchema>;
export type BodyMedia = z.infer<typeof bodyMediaSchema>;
export type VariantReview = z.infer<typeof variantReviewSchema>;
/** A default, mirrored, or modified clip. */
export type ClipRecord = Pick<BodyMedia, "animationStatus" | "animationUrl" | "clips" | "contentHash" | "props">;

/** Every clip record of a pose: default, mirrored, modified, and wrong form, for both bodies. */
export function clipRecords(pose: Pick<Pose, "media" | "mistakeVariants">) {
  const records: { body: "male" | "female"; path: PropertyKey[]; record: VariantReview }[] = [];
  for (const body of ["male", "female"] as const) {
    const media = body === "male" ? pose.media : pose.media.female;
    const path = body === "male" ? ["media"] : ["media", "female"];
    records.push({ body, path, record: media });
    if (media.mirrored) records.push({ body, path: [...path, "mirrored"], record: media.mirrored });
    media.modifications?.forEach((record, i) => records.push({ body, path: [...path, "modifications", i], record }));
    pose.mistakeVariants.forEach((variant, i) =>
      records.push({ body, path: ["mistakeVariants", i, body], record: variant[body] }),
    );
  }
  return records;
}

/** What a review preview shows: finished poses only, links that all resolve, and also clips that are not approved. */
export const reviewPosesSchema = z
  .array(poseSchema)
  .min(1)
  .max(36)
  .superRefine((poses, context) => {
    const ids = new Set<string>();
    poses.forEach((pose, i) => {
      if (ids.has(pose.id)) context.addIssue({ code: "custom", path: [i, "id"], message: `duplicate id ${pose.id}` });
      ids.add(pose.id);
    });
    poses.forEach((pose, i) => {
      for (const field of ["easier", "harder", "relatedPoseIds"] as const) {
        for (const id of pose[field]) {
          if (!ids.has(id) || id === pose.id) {
            context.addIssue({ code: "custom", path: [i, field], message: `${pose.id} links to ${id}` });
          }
        }
      }
    });
  });

/** `/content/poses.json`: like a review preview, but with no trace of an unapproved clip. */
export const publishedPosesSchema = reviewPosesSchema.superRefine((poses, context) => {
  poses.forEach((pose, i) => {
    for (const { path, record } of clipRecords(pose)) {
      if (record.animationStatus !== "approved" && record.animationUrl) {
        context.addIssue({ code: "custom", path: [i, ...path], message: "an unapproved clip must not be published" });
      }
    }
  });
});

/** `/content/safety.json`: Wanda's site-wide text and flow rules. */
export const safetySchema = z
  .strictObject({
    disclaimerVersion: z.int().min(1),
    disclaimer: z.array(text).min(1),
    /** Where the disclaimer must appear. */
    disclaimerRules: z.array(text).min(1),
    shortNote: text,
    rules: z.array(titled).min(1),
    /** Badge text for every caution flag. */
    cautionFlags: z.record(z.enum(CAUTION_FLAGS), text),
    /** How to apply the flags, also to modified versions of a pose. */
    cautionFlagRules: z.array(text).min(1),
    excludedPoses: z.array(text).min(1),
    excludedPractices: z.array(text).min(1),
    starterDeck: z.array(poseId),
    starterDeckRules: z.array(text).min(1),
    flows: z.strictObject({
      allowedPoseIds: z.array(poseId),
      excludedPoseIds: z.array(poseId),
      /** Rules about the lists here: medical status, and what goes before what. */
      rules: z.array(text).min(1),
      sequencingRules: z.array(titled).min(1),
      /** Directional: from a pose id to the poses that may follow it. */
      allowedTransitions: z.record(poseId, z.array(poseId)),
    }),
  })
  .superRefine(({ starterDeck, flows }, context) => {
    const fail = (path: PropertyKey[], message: string) => context.addIssue({ code: "custom", path, message });
    const allowed = new Set(flows.allowedPoseIds);
    const unique = (path: PropertyKey[], ids: string[]) => {
      if (new Set(ids).size < ids.length) fail(path, "an id is listed twice");
    };
    unique(["starterDeck"], starterDeck);
    unique(["flows", "allowedPoseIds"], flows.allowedPoseIds);
    for (const id of [...NEVER_IN_FLOWS, ...flows.excludedPoseIds]) {
      if (allowed.has(id)) fail(["flows", "allowedPoseIds"], `${id} must not be used in generated flows`);
    }
    for (const id of allowed) {
      if (!flows.allowedTransitions[id]) fail(["flows", "allowedTransitions"], `no entry for ${id}`);
    }
    for (const [from, targets] of Object.entries(flows.allowedTransitions)) {
      unique(["flows", "allowedTransitions", from], targets);
      for (const id of [from, ...targets]) {
        if (!allowed.has(id)) fail(["flows", "allowedTransitions", from], `${id} is not in the flow allowlist`);
      }
    }
  });

export type SafetyContent = z.infer<typeof safetySchema>;
