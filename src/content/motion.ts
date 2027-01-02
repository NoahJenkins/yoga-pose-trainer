import type { Asset, ClipHeader, RigHeader } from "../vendor/talktofit/player/asset.ts";
import { legCentres, Skin } from "../vendor/talktofit/player/skin.ts";
import type { ClipRecord } from "./schema.ts";

/**
 * Checks how a clip moves: contact, floor, props, sliding, reach, self-intersection, and seams, from Wanda's "Animation
 * floor-contact notes". scripts/check-clips.mjs runs it on every clip of content/media.json. It finds what a computer can
 * measure. It does not replace the safety review.
 */

type Side = "L" | "R";
/** `foot` is any part of a foot, such as its top when the figure kneels. A foot that stands has a `heel` and a `ball`.
 * `knee` is only the skin around the kneecap, `shin` the middle 60% between the knee and the ankle, and `thigh` rests on a block. `fore` is a forearm, and `upper` the skin around a shoulder joint, for a figure that rests on the side of its shoulder. */
type Limb = "foot" | "heel" | "ball" | "knee" | "shin" | "thigh" | "hand" | "fore" | "upper";
/** A figure on its back rests on its `pelvis` and its `back`, which is the skin around the shoulder blades. A figure that sits rests on its `seat`. */
type Part = `${Limb}${Side}` | "head" | "seat" | "pelvis" | "back";
const pair = (...names: Limb[]) => names.flatMap((name): Part[] => [`${name}L`, `${name}R`]);

interface Support {
  /** What rests on the floor or a prop in the first and the last frame. */
  ends: Part[];
  /** What rests there for the whole hold. A part that is also in `ends` must rest in every frame, if its foot takes no step. */
  hold: Part[];
  /**
   * For feet that take a step on the way in and out: what of a foot rests while it stands, any one part of each group. Only one foot
   * may be in the air at a time, and only while it moves. Hands that walk over the floor follow the same rules, but each may lift twice.
   */
  steps?: Limb[][];
  /** What slides over the floor on the way in and out, because Wanda asks for it, such as the feet in Bound Angle. */
  slides?: Limb[];
  /** The pelvis turns in place on the mat on the way in and out, so the skin below it slips to the side, or that skin moves along with the thighs. Then only its middle shows whether the figure slides. */
  rolls?: true;
  /** One thigh folds up to the trunk while the other kneels, so the skin of the buttock has only the front of a thigh near it, 11 cm away. The hands leave the floor on the way in, also when one holds a prop later. */
  lunges?: true;
  /** The figure sits down with its trunk leaned forward, and gets up so. Then the undersides of the thighs rest a moment before the sitting bones, and the thighs of the squat turn outward. */
  sits?: true;
  /** The pelvis lifts from the mat while the feet stand, so the skin between the buttocks has only the thighs near it, 16 cm away. */
  lifts?: true;
  /** The props only stand ready below the hips, such as the chair behind Chair Pose, and the body does not touch them. */
  ready?: true;
  /** The props carry the body only before and after the hold, such as the blanket under the forehead in Cobra. */
  around?: true;
  /** How close a prop must come during the hold that the body does not touch, such as the wall behind Extended Side Angle. */
  near?: number;
}

/** What must rest on the floor or a prop. A pose without an entry cannot have a clip. */
export const REQUIRED: Record<string, Support & {
  /** For a beginner modification that rests on something else. */
  modified?: Support;
}> = {
  "mountain-pose": { ends: pair("heel", "ball"), hold: pair("heel", "ball") },
  "childs-pose": { ends: pair("knee", "shin", "foot"), hold: [...pair("knee", "shin", "foot", "hand"), "head"] },
  "cat-cow": { ends: pair("knee", "shin", "foot", "hand"), hold: pair("knee", "shin", "foot", "hand") },
  tabletop: { ends: pair("knee", "shin", "foot"), hold: pair("knee", "shin", "foot", "hand") },
  "thread-the-needle": { ends: pair("knee", "shin", "foot", "hand"), hold: [...pair("knee", "shin", "foot", "hand"), "upperL", "head"], steps: [["hand"]], modified: { ends: pair("knee", "shin", "foot", "hand"), hold: pair("knee", "shin", "foot", "hand"), steps: [["hand"]] } },
  "puppy-pose": { ends: pair("knee", "shin", "foot", "hand"), hold: [...pair("knee", "shin", "foot", "hand", "fore"), "head"], steps: [["hand"]] },
  // The pelvis lifts between the feet and the upper back.
  "bridge-pose": { ends: ["pelvis", "back", "head", ...pair("heel", "ball", "hand")], hold: ["back", "head", ...pair("heel", "ball", "hand")], lifts: true },
  // Lies face down. Its `back` is the front of its chest here, which comes up, as the forehead does.
  "cobra-pose": { ends: ["pelvis", "back", "head", ...pair("thigh", "foot", "hand")], hold: ["pelvis", ...pair("thigh", "foot", "hand")], around: true },
  // Lies face down too, and comes up on its forearms, which step in under the shoulders one after the other. While the chest moves, the elbow of a forearm that stands is drawn in or goes out, because its upper arm is as long as before.
  "sphinx-pose": { ends: ["pelvis", "back", "head", ...pair("thigh", "foot", "hand")], hold: ["pelvis", ...pair("thigh", "foot", "hand", "fore")], steps: [["hand"]], slides: ["fore"], around: true },
  "downward-facing-dog": {
    ends: pair("knee", "shin", "foot", "hand"),
    hold: pair("ball", "hand"),
    steps: [["foot", "ball"]],
    modified: { ends: pair("heel", "ball"), hold: pair("heel", "ball", "hand") },
  },
  "warrior-i": {
    ends: pair("heel", "ball"),
    hold: pair("heel", "ball"),
    steps: [["heel"], ["ball"]],
    modified: { ends: [...pair("heel", "ball"), "handL"], hold: [...pair("heel", "ball"), "handL"], steps: [["heel"], ["ball"]] },
  },
  "warrior-ii": { ends: pair("heel", "ball"), hold: pair("heel", "ball"), steps: [["heel"], ["ball"]] },
  // The right foot steps forward from its top to its sole.
  "low-lunge": {
    ends: pair("knee", "shin", "foot", "hand"),
    hold: ["kneeR", "shinR", "footR", "heelL", "ballL"],
    lunges: true,
    // The hand beside the kneeling leg holds the chair, where the foot that steps does not pass.
    modified: { ends: pair("knee", "shin", "foot", "hand"), hold: ["kneeR", "shinR", "footR", "heelL", "ballL", "handR"], lunges: true },
  },
  "chair-pose": {
    ends: pair("heel", "ball"),
    hold: pair("heel", "ball"),
    ready: true,
    modified: { ends: [...pair("heel", "ball"), "handR"], hold: [...pair("heel", "ball"), "handR"] },
  },
  "half-forward-fold": {
    ends: pair("heel", "ball"),
    hold: pair("heel", "ball", "hand"),
    modified: { ends: pair("heel", "ball"), hold: pair("heel", "ball") },
  },
  "standing-forward-fold": { ends: pair("heel", "ball"), hold: pair("heel", "ball", "hand") },
  "triangle-pose": { ends: pair("heel", "ball"), hold: [...pair("heel", "ball"), "handL"] },
  "bound-angle": { ends: ["seat", ...pair("foot")], hold: ["seat", ...pair("foot", "thigh")], slides: ["foot"] },
  "knees-to-chest": {
    ends: ["pelvis", "back", "head", ...pair("heel", "ball", "hand")],
    hold: ["pelvis", "back", "head"],
    modified: { ends: ["pelvis", "back", "head", ...pair("heel", "ball", "hand")], hold: ["pelvis", "back", "head", "heelR", "ballR", "handR"] },
  },
  // The arms open on the way in, so the hands do not rest the whole time.
  "supine-twist": {
    ends: ["pelvis", "back", "head", ...pair("heel", "ball")],
    hold: ["pelvis", "back", "head", "shinL", ...pair("hand")],
    rolls: true,
    modified: { ends: ["pelvis", "back", "head", ...pair("heel", "ball")], hold: ["pelvis", "back", "head", "shinL", "heelR", "ballR", ...pair("hand")], rolls: true },
  },
  // The right sole rests on the left calf, and in the kickstand the right toes stay on the floor.
  "tree-pose": {
    ends: pair("heel", "ball"),
    hold: ["heelR", "ballR", "footL"],
    modified: { ends: [...pair("heel", "ball"), "handL"], hold: ["heelR", "ballR", "ballL", "handL"] },
  },
  savasana: {
    ends: ["pelvis", "back", "head", ...pair("foot", "hand")],
    hold: ["pelvis", "back", "head", ...pair("foot", "hand")],
    slides: ["foot"],
    rolls: true,
  },
  "easy-pose": {
    ends: ["seat", ...pair("foot")],
    hold: ["seat", ...pair("foot")],
    modified: { ends: ["seat", ...pair("heel", "ball")], hold: ["seat", ...pair("heel", "ball")] },
  },
  // Sits down on a chair and stands up again.
  "garland-pose": { ends: pair("heel", "ball"), hold: ["seat", ...pair("heel", "ball")], sits: true },
  "seated-forward-fold": { ends: ["seat", ...pair("foot")], hold: ["seat", ...pair("foot")] },
  "staff-pose": { ends: ["seat", ...pair("foot")], hold: ["seat", ...pair("foot", "hand")] },
  "wide-legged-forward-fold": { ends: pair("heel", "ball"), hold: pair("heel", "ball", "hand") },
  "extended-side-angle": {
    ends: pair("heel", "ball"),
    hold: pair("heel", "ball"),
    modified: { ends: pair("heel", "ball"), hold: pair("heel", "ball"), near: 0.07 },
  },
};

interface Measure {
  /** A number of `measured` in tools/talktofit/yoga/build.py: angles in degrees, and lengths in metres. */
  what: string;
  from: number;
  to: number;
  text: string;
  /**
   * Compares a wrong form with the correct form: how much more its number is. The solver gives only the least and the most of the hold,
   * so LIMITS.together makes sure that both forms breathe together, and that these belong to the same frames.
   */
  more?: true;
}

/** Wanda's numbers for the hold that the solver measures, by the id of a pose, of a modification with other numbers, or of a wrong form. */
export const MEASURES: Record<string, Measure[]> = {
  "tree-pose": [
    { what: "straightKnee", from: 171, to: 177, text: "the standing knee is soft, at about 175°" },
    { what: "kneeOut", from: 45, to: 80, text: "the raised knee points 45–80° outward from forward" },
    { what: "footBelow", from: 0.045, to: 0.12, text: "the raised foot is below the knee of the standing leg, never on it" },
    { what: "soleToLeg", from: 0, to: 20, text: "the sole of the raised foot rests against the calf" },
    { what: "pelvisLevel", from: -1, to: 1, text: "the pelvis is level" },
    { what: "chest", from: 84, to: 92, text: "the torso is upright" },
    { what: "overFoot", from: 0, to: 0.015, text: "the weight is over the standing foot" },
  ],
  "tree-pose__modified": [
    { what: "straightKnee", from: 171, to: 177, text: "the standing knee is soft, at about 175°" },
    { what: "kneeOut", from: 45, to: 80, text: "the raised knee points 45–80° outward from forward" },
    { what: "pelvisLevel", from: -1, to: 1, text: "the pelvis is level" },
    { what: "chest", from: 84, to: 92, text: "the torso is upright" },
    { what: "overFoot", from: 0, to: 0.025, text: "most of the weight is over the standing foot" },
    { what: "wrist", from: 0, to: 85, text: "the wrist bends back by at most 85°, as on hands and knees" },
  ],
  "tree-pose__hip-pushed-sideways": [
    { what: "hipsAside", more: true, from: -0.04, to: -0.03, text: "the pelvis goes 3–4 cm to the side of the raised leg" },
    { what: "straightKnee", from: 171, to: 177, text: "the standing knee stays soft" },
    { what: "overFoot", from: 0.015, to: 0.035, text: "the weight is beside the middle of the standing foot, but still over the foot" },
    { what: "footBelow", from: 0.045, to: 0.12, text: "the raised foot stays below the knee" },
  ],
  "childs-pose": [
    { what: "chest", from: 20, to: 30, text: "the chest rises 20–30° above the floor" },
    { what: "neck", from: 0, to: 15, text: "the neck is in line with the spine, so the head turns at most 15° from the chest" },
  ],
  "cat-cow": [
    { what: "elbow", from: 140, to: 177, text: "the elbows are soft" },
    { what: "belly", from: 0.03, to: 0.05, text: "the belly lowers by 3–5 cm in Cow" },
    { what: "headLift", from: 0, to: 15, text: "the neck bends back by at most 15°" },
    { what: "rounded", from: 0.015, to: 0.08, text: "the whole back rounds upward in Cat" },
    { what: "handsAhead", from: -0.04, to: 0.04, text: "the shoulders stay over the wrists" },
  ],
  "cat-cow__mostly-the-neck-moves": [
    { what: "headLift", from: 8, to: 12, text: "the head lifts by about 10°" },
    { what: "belly", from: -0.01, to: 0.01, text: "the pelvis and back stay near neutral in Cow" },
    { what: "handsAhead", from: -0.04, to: 0.04, text: "the shoulders stay over the wrists" },
  ],
  "cat-cow__sagging-between-shoulders": [
    { what: "handsAhead", from: -0.04, to: 0.04, text: "the shoulders stay over the wrists" },
  ],
  tabletop: [
    { what: "elbow", from: 160, to: 177, text: "the elbows are soft" },
    { what: "knee", from: 85, to: 95, text: "the knees are bent to about 90°" },
    { what: "handsAhead", from: -0.02, to: 0.02, text: "the wrists are under the shoulders" },
    { what: "rounded", from: -0.035, to: 0.01, text: "the back is flat, with no more than its natural hollow" },
    { what: "chest", from: 0, to: 12, text: "the torso is parallel to the floor" },
    { what: "neck", from: 0, to: 15, text: "the neck is in line with the spine" },
  ],
  "thread-the-needle": [
    { what: "hipsAhead", from: -0.04, to: 0.02, text: "the hips stay above the knees, within a few centimetres" },
    { what: "spineTurn", from: 30, to: 45, text: "the upper back turns gently, by at most 45° from the pelvis" },
    { what: "chestAside", from: 40, to: 60, text: "the chest turns to the side, by at most 60° from level" },
    { what: "shoulderUnder", from: 0.2, to: 0.26, text: "the lower shoulder is down on its blanket" },
    { what: "armBelow", from: 0.05, to: 0.35, text: "the threaded arm lies below the other one" },
    { what: "neck", from: 0, to: 20, text: "the neck is not forced" },
  ],
  "thread-the-needle__modified": [
    { what: "hipsAhead", from: -0.04, to: 0.02, text: "the hips stay above the knees, within a few centimetres" },
    { what: "spineTurn", from: 15, to: 35, text: "the upper back turns less than in the full form" },
    { what: "shoulderUnder", from: 0.27, to: 0.4, text: "the lower shoulder stays up" },
    { what: "neck", from: 0, to: 20, text: "the neck is not forced" },
  ],
  "thread-the-needle__head-support-removed": [
    { what: "hipsAhead", from: -0.04, to: 0.02, text: "the hips stay above the knees, within a few centimetres" },
    { what: "spineTurn", from: 30, to: 45, text: "the upper back turns gently, by at most 45° from the pelvis" },
    { what: "neck", from: 0, to: 30, text: "the neck is strained only a little" },
  ],
  "bridge-pose": [
    { what: "pelvisUp", from: 0.1, to: 0.15, text: "the pelvis lifts about 10–15 cm from the mat" },
    { what: "kneeAhead", from: -0.06, to: 0.03, text: "the knees are above the ankles, within a few centimetres" },
    { what: "kneesIn", from: -0.01, to: 0.01, text: "the knees are in line with the hips and feet" },
    { what: "headTurned", from: 0, to: 2, text: "the head stays centered" },
    { what: "face", from: 0, to: 15, text: "the gaze is toward the ceiling" },
    { what: "neck", from: 0, to: 20, text: "there is no pressure on the neck" },
  ],
  "bridge-pose__modified": [
    { what: "pelvisUp", from: 0.05, to: 0.1, text: "the hips lift only 5–10 cm" },
    { what: "kneeAhead", from: -0.08, to: 0.03, text: "the knees are above the ankles, within a few centimetres" },
    { what: "kneesIn", from: -0.01, to: 0.01, text: "the knees are in line with the hips and feet" },
    { what: "headTurned", from: 0, to: 2, text: "the head stays centered" },
    { what: "face", from: 0, to: 15, text: "the gaze is toward the ceiling" },
    { what: "neck", from: 0, to: 20, text: "there is no pressure on the neck" },
  ],
  "bridge-pose__head-turned-slightly": [
    { what: "headTurned", from: 13, to: 17, text: "the head turns about 15° to one side" },
    { what: "pelvisUp", more: true, from: -0.005, to: 0.005, text: "the hips stay at the same height" },
    { what: "kneesIn", from: -0.01, to: 0.01, text: "the knees are in line with the hips and feet" },
  ],
  "bridge-pose__knees-slightly-apart": [
    { what: "kneesIn", more: true, from: -0.04, to: -0.03, text: "both knees go about 3–4 cm outward" },
    { what: "pelvisUp", more: true, from: -0.005, to: 0.005, text: "the hips stay at the same height" },
    { what: "headTurned", from: 0, to: 2, text: "the head stays centered" },
  ],
  "cobra-pose": [
    { what: "trunkUp", from: 15, to: 20, text: "the torso rises about 15–20° from the floor" },
    { what: "elbow", from: 85, to: 120, text: "the elbows are bent, at 90–120° or a little less" },
    { what: "knee", from: 172, to: 180, text: "the legs are extended" },
    { what: "neck", from: 0, to: 10, text: "the neck continues the line of the spine" },
    { what: "wrist", from: 0, to: 85, text: "the wrist bends back by at most 85°, as on hands and knees" },
  ],
  "cobra-pose__modified": [
    { what: "trunkUp", from: 3, to: 8, text: "the torso rises only a little" },
    { what: "elbow", from: 75, to: 120, text: "the elbows are bent" },
    { what: "knee", from: 172, to: 180, text: "the legs are extended" },
    { what: "neck", from: 0, to: 10, text: "the neck continues the line of the spine" },
    { what: "wrist", from: 0, to: 85, text: "the wrist bends back by at most 85°, as on hands and knees" },
  ],
  "sphinx-pose": [
    { what: "trunkUp", from: 20, to: 25, text: "the torso rises about 20–25°" },
    { what: "elbow", from: 90, to: 110, text: "the elbows are at about 90–110°" },
    { what: "elbowsAhead", from: 0.05, to: 0.1, text: "the elbows are about 5–10 cm in front of the shoulders" },
    { what: "knee", from: 172, to: 180, text: "the legs are extended" },
    { what: "neck", from: 0, to: 10, text: "the neck continues the line of the spine" },
  ],
  "sphinx-pose__modified": [
    { what: "trunkUp", from: 10, to: 18, text: "the chest is lower than in the full form" },
    { what: "elbowsAhead", from: 0.1, to: 0.16, text: "the elbows are farther forward than in the full form" },
    { what: "elbow", from: 100, to: 130, text: "the elbows are bent" },
    { what: "knee", from: 172, to: 180, text: "the legs are extended" },
    { what: "neck", from: 0, to: 10, text: "the neck continues the line of the spine" },
  ],
  "sphinx-pose__shoulders-shrugged": [
    { what: "shoulderToEars", more: true, from: 0.025, to: 0.035, text: "both shoulders rise about 3 cm toward the ears" },
    { what: "trunkUp", more: true, from: -1.5, to: 1, text: "the chest stays at its normal height" },
    { what: "neck", from: 0, to: 10, text: "the neck continues the line of the spine" },
  ],
  "cobra-pose__elbows-too-far-straightened": [
    { what: "elbow", more: true, from: 19.5, to: 30, text: "the elbows are about 20–30° straighter" },
    { what: "elbow", from: 90, to: 130, text: "the elbows are still clearly bent" },
    { what: "neck", from: 0, to: 10, text: "the neck continues the line of the spine" },
  ],
  "puppy-pose": [
    { what: "hipsAhead", from: -0.02, to: 0.02, text: "the hips are over the knees" },
    { what: "handsWalk", from: 0.2, to: 0.3, text: "the hands walk 20–30 cm forward" },
    { what: "chest", from: -35, to: -20, text: "the torso slopes down by about 25–35°, or a little less, so that the neck stays neutral" },
    { what: "neck", from: 0, to: 20, text: "the neck stays nearly in line with the spine" },
  ],
  "puppy-pose__modified": [
    { what: "hipsAhead", from: -0.02, to: 0.02, text: "the hips are over the knees" },
    { what: "handsWalk", from: 0.15, to: 0.22, text: "the hands walk only a little forward" },
    { what: "chest", from: -20, to: -10, text: "the torso slopes down less than in the full form" },
    { what: "neck", from: 0, to: 15, text: "the neck is in line with the spine" },
  ],
  "puppy-pose__lower-back-slightly-sagging": [
    { what: "bellyHeight", more: true, from: -0.03, to: -0.02, text: "the belly lowers by about 2–3 cm" },
    { what: "hipsAhead", from: -0.02, to: 0.02, text: "the hips stay over the knees" },
    { what: "neck", from: 0, to: 20, text: "the neck stays nearly in line with the spine" },
  ],
  "tabletop__hands-too-far-forward": [
    { what: "handsAhead", from: 0.06, to: 0.08, text: "the hands are 6–8 cm forward of the shoulders" },
    { what: "knee", from: 85, to: 95, text: "the knees stay under the hips" },
  ],
  "tabletop__back-slightly-sagging": [
    { what: "bellyHeight", more: true, from: -0.04, to: -0.03, text: "the belly lowers by about 3–4 cm" },
    { what: "handsAhead", from: -0.02, to: 0.02, text: "the wrists stay under the shoulders" },
    { what: "neck", from: 0, to: 15, text: "the neck stays neutral" },
  ],
  "downward-facing-dog": [
    { what: "knee", from: 135, to: 145, text: "the knees are bent to about 140°" },
    { what: "hip", from: 80, to: 90, text: "the hip angle is 80–90°" },
    { what: "elbow", from: 150, to: 173, text: "the elbows are soft" },
    { what: "headToArms", from: 0, to: 10, text: "the head is in line with the upper arms" },
    { what: "neck", from: 0, to: 20, text: "the neck is in line with the spine" },
  ],
  "downward-facing-dog__modified": [
    { what: "chest", from: 5, to: 60, text: "the head stays above the heart" },
    { what: "elbow", from: 150, to: 173, text: "the elbows are soft" },
    { what: "knee", from: 140, to: 173, text: "the knees are soft" },
  ],
  "downward-facing-dog__legs-too-straight-back-rounded": [
    { what: "knee", from: 160, to: 168, text: "the knees straighten to about 165° and stay soft" },
    { what: "round", more: true, from: 5, to: 10, text: "the upper and middle back are 5–10° rounder" },
    { what: "elbow", from: 150, to: 173, text: "the elbows are soft" },
  ],
  "downward-facing-dog__weight-shifted-toward-hands": [
    { what: "ahead", more: true, from: 0.04, to: 0.05, text: "the shoulders shift 4–5 cm forward" },
    { what: "knee", more: true, from: -5, to: 5, text: "the knees stay as they are" },
    { what: "hip", more: true, from: -5, to: 5, text: "the hips stay as they are" },
    { what: "elbow", from: 150, to: 173, text: "the elbows are soft" },
  ],
  "chair-pose": [
    { what: "knee", from: 120, to: 130, text: "the knees are bent to about 120–130°" },
    { what: "chest", from: 60, to: 65, text: "the torso leans 25–30° from vertical" },
    { what: "kneesToToes", from: -0.06, to: 0, text: "the knees are behind or approximately above the toes" },
    { what: "kneesIn", from: -0.01, to: 0.01, text: "the knees point to the middle toes" },
    { what: "heelsUp", from: 0, to: 0.004, text: "the entire feet are on the ground" },
  ],
  "chair-pose__modified": [
    { what: "knee", from: 145, to: 160, text: "the bend is very shallow" },
    { what: "chest", from: 70, to: 80, text: "the torso leans less" },
    { what: "wrist", from: 0, to: 85, text: "the wrist of the hand on the wall bends back by at most 85°, as on hands and knees" },
    { what: "kneesToToes", from: -0.1, to: 0, text: "the knees are behind the toes" },
    { what: "kneesIn", from: -0.01, to: 0.01, text: "the knees point to the middle toes" },
  ],
  "chair-pose__knees-slightly-inward": [
    { what: "kneesIn", more: true, from: 0.02, to: 0.03, text: "both knees are 2–3 cm inward" },
    { what: "depth", more: true, from: -0.005, to: 0.005, text: "the height stays" },
    { what: "heelsUp", from: 0, to: 0.004, text: "both feet stay flat" },
  ],
  "chair-pose__weight-toward-toes": [
    { what: "heelsUp", from: 0.01, to: 0.02, text: "both heels are 1–2 cm up" },
    { what: "kneesToToes", more: true, from: 0.02, to: 0.06, text: "the knees go slightly forward" },
    { what: "chest", more: true, from: -2, to: 2, text: "the torso goes along" },
  ],
  "chair-pose__ribs-flaring": [
    { what: "knee", more: true, from: -2, to: 2, text: "the squat is as deep as before" },
    { what: "depth", more: true, from: -0.005, to: 0.005, text: "the hips are as high as before" },
  ],
  "half-forward-fold": [
    { what: "chest", from: 15, to: 25, text: "the torso is about 20° above horizontal" },
    { what: "knee", from: 145, to: 160, text: "the knees are bent to about 155°, or a little more to reach the support" },
    { what: "rounded", from: -0.035, to: 0.01, text: "the back is long and flat, with no more than its natural hollow" },
    { what: "elbow", from: 150, to: 177, text: "the elbows are soft" },
    { what: "neck", from: 0, to: 15, text: "the head continues the spine" },
    { what: "kneesIn", from: -0.01, to: 0.01, text: "the knees point to the middle toes" },
    { what: "wrist", from: 0, to: 85, text: "the wrists bend back by at most 85°, as on hands and knees" },
  ],
  "half-forward-fold__modified": [
    { what: "chest", from: 40, to: 50, text: "the torso stops about 45° above the floor" },
    { what: "knee", from: 140, to: 160, text: "the knees are bent" },
    { what: "rounded", from: -0.035, to: 0.01, text: "the back is long and flat, with no more than its natural hollow" },
    { what: "neck", from: 0, to: 15, text: "the head continues the spine" },
    { what: "kneesIn", from: -0.01, to: 0.01, text: "the knees point to the middle toes" },
  ],
  "half-forward-fold__upper-back-rounded": [
    { what: "round", more: true, from: 10, to: 15, text: "the upper back is 10–15° rounder" },
    { what: "knee", more: true, from: -3, to: 3, text: "the knees stay as they are" },
    { what: "elbow", from: 150, to: 177, text: "the elbows are soft" },
  ],
  "standing-forward-fold": [
    { what: "chest", from: -30, to: -20, text: "the torso is 20–30° below horizontal" },
    { what: "knee", from: 140, to: 150, text: "the knees are bent to about 140–150°" },
    { what: "rounded", from: -0.035, to: 0.01, text: "the back is long, with no more than its natural hollow" },
    { what: "elbow", from: 140, to: 177, text: "the elbows are soft" },
    { what: "neck", from: 0, to: 15, text: "the neck is in line with the spine" },
    { what: "kneesIn", from: -0.01, to: 0.01, text: "the knees point to the middle toes" },
    { what: "wrist", from: 0, to: 85, text: "the wrists bend back by at most 85°, as on hands and knees" },
  ],
  "standing-forward-fold__modified": [
    { what: "chest", from: 0, to: 50, text: "the torso stops near 45° or parallel to the floor" },
    { what: "knee", from: 140, to: 155, text: "the knees are bent" },
    { what: "rounded", from: -0.035, to: 0.01, text: "the back is long, with no more than its natural hollow" },
    { what: "elbow", from: 150, to: 177, text: "the elbows are soft" },
    { what: "neck", from: 0, to: 15, text: "the neck is in line with the spine" },
    { what: "wrist", from: 0, to: 85, text: "the wrists bend back by at most 85°, as on hands and knees" },
  ],
  "standing-forward-fold__legs-straightened": [
    { what: "knee", from: 165, to: 170, text: "the knees are straightened to about 165–170° and not locked" },
    { what: "round", more: true, from: 5, to: 10, text: "the upper back is slightly rounder" },
    { what: "chest", more: true, from: -10, to: 10, text: "the torso stays about as it is" },
  ],
  "warrior-i": [
    { what: "stance", from: 0.8, to: 1, text: "the back foot is 80–100 cm behind" },
    { what: "bentKnee", from: 116, to: 126, text: "the front knee is bent to about 120°" },
    { what: "straightKnee", from: 165, to: 175, text: "the back leg extends to about 170°" },
    { what: "kneeAhead", from: -0.02, to: 0.02, text: "the front knee is over the ankle" },
    { what: "kneeIn", from: -0.01, to: 0.01, text: "the front knee points to the middle toes" },
    { what: "chest", from: 85, to: 92, text: "the torso is upright" },
    { what: "hipsTurned", from: 10, to: 30, text: "the hips face forward only as far as comfortable" },
  ],
  "warrior-i__modified": [
    { what: "stance", from: 0.5, to: 0.8, text: "the stance is shorter" },
    { what: "bentKnee", from: 130, to: 155, text: "the bend is shallower" },
    { what: "straightKnee", from: 165, to: 175, text: "the back leg is softly straight" },
    { what: "kneeAhead", from: -0.04, to: 0.02, text: "the front knee is not past the ankle" },
    { what: "kneeIn", from: -0.01, to: 0.01, text: "the front knee points to the middle toes" },
    { what: "chest", from: 85, to: 92, text: "the torso is upright" },
    { what: "wrist", from: 0, to: 85, text: "the wrist bends back by at most 85°, as on hands and knees" },
    { what: "shoulderTurn", from: -60, to: 80, text: "the shoulder of the hand on the wall is not turned out far" },
  ],
  "low-lunge": [
    // Wanda writes 100–110° with the knee over the ankle. With the other knee on the mat, the hips are about as high as the front knee, which makes that about 90°.
    { what: "bentKnee", from: 83, to: 110, text: "the front knee is bent to about a right angle" },
    { what: "kneeAhead", from: -0.02, to: 0.01, text: "the front knee is over the ankle" },
    { what: "kneeIn", from: -0.015, to: 0.015, text: "the front knee points to the middle toes" },
    { what: "chest", from: 85, to: 92, text: "the torso is upright" },
    { what: "backHip", from: 155, to: 172, text: "the back hip extends gently" },
  ],
  "low-lunge__modified": [
    { what: "bentKnee", from: 83, to: 110, text: "the front knee is bent to about a right angle" },
    { what: "kneeAhead", from: -0.02, to: 0.01, text: "the front knee is over the ankle" },
    { what: "kneeIn", from: -0.015, to: 0.015, text: "the front knee points to the middle toes" },
    { what: "chest", from: 85, to: 92, text: "the torso is upright" },
    { what: "longElbow", from: 130, to: 168, text: "the elbow of the hand on the chair is soft" },
  ],
  "low-lunge__front-knee-too-far-forward": [
    { what: "kneeAhead", more: true, from: 0.03, to: 0.04, text: "the front knee goes 3–4 cm forward" },
  ],
  "warrior-i__front-knee-forward": [
    { what: "kneeAhead", more: true, from: 0.03, to: 0.04, text: "the front knee is 3–4 cm forward" },
    { what: "kneeIn", from: -0.01, to: 0.01, text: "the front knee still points to the middle toes" },
    { what: "heelsUp", from: -0.005, to: 0.005, text: "the heels stay down" },
    { what: "chest", from: 85, to: 92, text: "the torso is upright" },
  ],
  "warrior-i__hips-turned-farther-forward": [
    { what: "hipsTurned", more: true, from: -12, to: -8, text: "the pelvis turns about 10° more to the front" },
    { what: "kneeIn", from: -0.01, to: 0.01, text: "the front knee still points to the middle toes" },
    { what: "chest", from: 85, to: 92, text: "the torso is upright" },
  ],
  "warrior-i__ribs-flaring": [
    { what: "armsUp", from: 40, to: 50, text: "the arms are raised about 45° forward and upward" },
    { what: "round", more: true, from: -3, to: 3, text: "the lower back does not arch more" },
    { what: "bentKnee", more: true, from: -3, to: 3, text: "the bend of the front knee stays" },
  ],
  "warrior-ii": [
    { what: "stance", from: 0.9, to: 1.1, text: "the stance is 90–110 cm wide" },
    { what: "bentKnee", from: 116, to: 124, text: "the front knee is bent to about 120°" },
    { what: "straightKnee", from: 165, to: 176, text: "the back knee is softly straight" },
    { what: "kneeAhead", from: -0.02, to: 0.02, text: "the front knee is over the ankle" },
    { what: "kneeIn", from: -0.01, to: 0.01, text: "the front knee points to the middle toes" },
    { what: "chest", from: 85, to: 90, text: "the torso is upright" },
    { what: "elbow", from: 160, to: 176, text: "the elbows are soft" },
  ],
  "warrior-ii__modified": [
    { what: "bentKnee", from: 130, to: 155, text: "the bend is shallower" },
    { what: "straightKnee", from: 165, to: 176, text: "the back knee is softly straight" },
    { what: "stance", from: 0.6, to: 0.9, text: "the stance is shorter" },
    { what: "kneeAhead", from: -0.04, to: 0.02, text: "the front knee is not past the ankle" },
    { what: "kneeIn", from: -0.01, to: 0.01, text: "the front knee points to the middle toes" },
    { what: "chest", from: 85, to: 90, text: "the torso is upright" },
  ],
  "warrior-ii__front-knee-slightly-inward": [
    { what: "kneeIn", more: true, from: 0.02, to: 0.03, text: "the front knee is 2–3 cm inward" },
    { what: "bentKnee", more: true, from: -3, to: 3, text: "the bend of the front knee stays" },
    { what: "chest", from: 85, to: 90, text: "the torso is upright" },
  ],
  "warrior-ii__torso-leaning-forward": [
    { what: "overFront", more: true, from: 8, to: 12, text: "the torso tilts about 10° toward the front thigh" },
    { what: "kneeIn", from: -0.01, to: 0.01, text: "the front knee stays in line" },
  ],
  "warrior-ii__shoulders-shrugged": [
    { what: "chest", from: 85, to: 90, text: "the torso is upright" },
    { what: "elbow", from: 160, to: 176, text: "the elbows are soft" },
  ],
  "triangle-pose": [
    { what: "chest", from: 35, to: 45, text: "the torso is 35–45° above horizontal" },
    { what: "bentKnee", from: 168, to: 175, text: "the front knee is almost straight, but soft" },
    { what: "straightKnee", from: 168, to: 175, text: "the back knee is almost straight, but soft" },
    { what: "kneeIn", from: -0.01, to: 0.01, text: "the front knee points to the middle toes" },
    { what: "stance", from: 0.9, to: 1.1, text: "the stance is as wide as in Warrior II" },
    { what: "chestUp", from: 3, to: 15, text: "the chest opens partly upward" },
    { what: "round", from: 0, to: 6, text: "the back is long" },
  ],
  "triangle-pose__modified": [
    { what: "chest", from: 48, to: 60, text: "the torso stays higher" },
    { what: "bentKnee", from: 155, to: 170, text: "the front knee is softer" },
    { what: "straightKnee", from: 165, to: 175, text: "the back knee is almost straight, but soft" },
    { what: "kneeIn", from: -0.01, to: 0.01, text: "the front knee points to the middle toes" },
    { what: "stance", from: 0.9, to: 1.1, text: "the stance is as wide as in Warrior II" },
    { what: "chestUp", from: 3, to: 15, text: "the chest opens partly upward" },
  ],
  "triangle-pose__chest-leaning-down": [
    { what: "chestUp", more: true, from: -15, to: -10, text: "the chest turns 10–15° toward the floor" },
    { what: "round", more: true, from: 4, to: 9, text: "the back is a little rounder" },
    { what: "chest", more: true, from: -3, to: 3, text: "the tilt of the torso stays" },
    { what: "bentKnee", more: true, from: -2, to: 2, text: "the legs stay" },
  ],
  "bound-angle": [
    { what: "chest", from: 83, to: 92, text: "the torso is upright" },
    { what: "pelvisTilt", from: -3, to: 3, text: "the pelvis is upright" },
    { what: "hollow", from: 0.03, to: 0.075, text: "the lower back keeps its natural hollow" },
    { what: "hipsAbove", from: 0.03, to: 0.2, text: "the hips are higher than the knees" },
    { what: "feetAhead", from: 0.3, to: 0.4, text: "the feet are about 30–40 cm from the pelvis" },
    { what: "handsOff", from: -0.006, to: 0.005, text: "the hands rest on the thighs in the whole clip" },
    { what: "solesIn", from: 60, to: 90, text: "the soles face each other, and the feet lie on their outer edges" },
    { what: "solesApart", from: -0.002, to: 0.006, text: "the soles touch at the heel and at the ball" },
  ],
  "bound-angle__modified": [
    { what: "chest", from: 83, to: 92, text: "the torso is upright" },
    { what: "pelvisTilt", from: -3, to: 3, text: "the pelvis is upright" },
    { what: "hipsAbove", from: 0.03, to: 0.2, text: "the hips are higher than the knees" },
    { what: "feetAhead", from: 0.37, to: 0.55, text: "the feet are farther from the pelvis" },
    { what: "handsOff", from: -0.006, to: 0.005, text: "the hands rest on the thighs in the whole clip" },
    { what: "solesIn", from: 60, to: 90, text: "the soles face each other, and the feet lie on their outer edges" },
    { what: "solesApart", from: -0.002, to: 0.006, text: "the soles touch at the heel and at the ball" },
  ],
  "bound-angle__feet-pulled-closer": [
    { what: "feetAhead", more: true, from: -0.07, to: -0.05, text: "the feet are about 5–7 cm closer to the pelvis" },
    { what: "chestTilt", more: true, from: -1, to: 1, text: "the torso stays" },
    { what: "handsOff", from: -0.006, to: 0.005, text: "the hands rest on the thighs in the whole clip" },
    { what: "solesIn", from: 60, to: 90, text: "the soles face each other, and the feet lie on their outer edges" },
    { what: "solesApart", from: -0.002, to: 0.006, text: "the soles touch at the heel and at the ball" },
  ],
  "bound-angle__chest-collapsed": [
    { what: "chestTilt", more: true, from: 10, to: 15, text: "the upper back is rounded about 10–15° forward" },
    { what: "feetAhead", more: true, from: -0.01, to: 0.01, text: "the feet stay" },
    { what: "handsOff", from: -0.006, to: 0.005, text: "the hands rest on the thighs in the whole clip" },
    { what: "solesIn", from: 60, to: 90, text: "the soles face each other, and the feet lie on their outer edges" },
    { what: "solesApart", from: -0.002, to: 0.006, text: "the soles touch at the heel and at the ball" },
  ],
  "knees-to-chest": [
    { what: "chest", from: -8, to: 8, text: "the back lies on the mat" },
    { what: "bentHip", from: 69, to: 80, text: "both hips are bent by about 100–110°" },
    { what: "bentKnee", from: 90, to: 110, text: "the knees are at about 90–110°" },
    { what: "straightKnee", from: 90, to: 110, text: "the knees are at about 90–110°" },
    { what: "bellyGap", from: 0.025, to: 0.25, text: "there is a comfortable gap between the thighs and the belly" },
    { what: "handAround", from: 0, to: 60, text: "the hands hold behind the thighs" },
    { what: "handOff", from: -0.006, to: 0.003, text: "the hands rest on the skin of the thighs" },
    { what: "elbow", from: 110, to: 168, text: "the arms are soft" },
    { what: "face", from: 0, to: 15, text: "the gaze is toward the ceiling" },
    { what: "neck", from: 0, to: 15, text: "the neck is in line with the spine" },
    { what: "bothMove", from: 0, to: 0.05, text: "one leg moves after the other" },
  ],
  "knees-to-chest__modified": [
    { what: "chest", from: -8, to: 8, text: "the back lies on the mat" },
    { what: "bentHip", from: 69, to: 80, text: "the hip is bent by about 100–110°" },
    { what: "straightKnee", from: 90, to: 110, text: "the knee is at about 90–110°" },
    { what: "bellyGap", from: 0.025, to: 0.25, text: "there is a comfortable gap between the thigh and the belly" },
    { what: "handAround", from: 0, to: 60, text: "the hand holds behind the thigh" },
    { what: "handOff", from: -0.006, to: 0.003, text: "the hand rests on the skin of the thigh" },
    { what: "elbow", from: 110, to: 168, text: "the arms are soft" },
    { what: "face", from: 0, to: 15, text: "the gaze is toward the ceiling" },
    { what: "neck", from: 0, to: 15, text: "the neck is in line with the spine" },
  ],
  "knees-to-chest__hands-on-knees": [
    { what: "handToKnee", from: 0, to: 0.09, text: "the hands are on the knees" },
    { what: "handOff", from: -0.006, to: 0.003, text: "the hands rest on the skin of the knees" },
    { what: "bentHip", more: true, from: -2, to: 2, text: "the legs do not come closer" },
    { what: "chest", more: true, from: -2, to: 2, text: "the back stays on the mat" },
    { what: "face", from: 0, to: 15, text: "the head stays on its support" },
    { what: "bothMove", from: 0, to: 0.05, text: "one leg moves after the other" },
  ],
  "supine-twist": [
    { what: "kneesTurned", from: 35, to: 45, text: "the knees are about 35–45° to the side" },
    { what: "pelvisTurned", from: 10, to: 35, text: "the pelvis turns along with the knees, and the twist is gentle" },
    { what: "chestTurned", from: 0, to: 2, text: "both shoulders stay on the mat" },
    { what: "hip", from: 75, to: 110, text: "the hips are bent to about 90°" },
    { what: "knee", from: 85, to: 95, text: "the knees are bent to about 90°" },
    { what: "elbow", from: 150, to: 177, text: "the arms are soft" },
    { what: "armsOut", from: 80, to: 100, text: "the arms are in a T shape" },
    { what: "face", from: 0, to: 15, text: "the gaze is toward the ceiling" },
    { what: "neck", from: 0, to: 15, text: "the neck is in line with the spine" },
  ],
  "supine-twist__modified": [
    { what: "kneesTurned", from: 35, to: 45, text: "the knee is about 35–45° to the side" },
    { what: "pelvisTurned", from: 5, to: 25, text: "the pelvis turns along with the knees, and the twist is gentle" },
    { what: "chestTurned", from: 0, to: 2, text: "both shoulders stay on the mat" },
    { what: "hip", from: 75, to: 150, text: "one hip is bent to about 90°, and the other leg stands" },
    { what: "knee", from: 75, to: 95, text: "the knees are bent to about 90°" },
    { what: "elbow", from: 150, to: 177, text: "the arms are soft" },
    { what: "armsOut", from: 80, to: 100, text: "the arms are in a T shape" },
    { what: "face", from: 0, to: 15, text: "the gaze is toward the ceiling" },
    { what: "neck", from: 0, to: 15, text: "the neck is in line with the spine" },
  ],
  "supine-twist__opposite-shoulder-lifting": [
    { what: "kneesTurned", more: true, from: -1, to: 1, text: "the knees stay supported" },
    { what: "pelvisTurned", more: true, from: -1, to: 1, text: "the pelvis stays" },
    { what: "chestTurned", from: 1.5, to: 8, text: "the chest turns after the knees" },
    { what: "face", from: 0, to: 15, text: "the gaze is toward the ceiling" },
  ],
  savasana: [
    { what: "knee", from: 165, to: 178, text: "the legs are extended, and the knees are slightly soft" },
    { what: "elbow", from: 140, to: 170, text: "the arms are soft" },
    { what: "armsOut", from: 20, to: 30, text: "the arms are about 20–30° from the torso" },
    { what: "feetOut", from: 10, to: 35, text: "the feet fall slightly outward" },
    { what: "stance", from: 0.17, to: 0.33, text: "the legs rest hip-width apart" },
    { what: "chest", from: -8, to: 8, text: "the back lies on the mat" },
    { what: "face", from: 0, to: 15, text: "the gaze is toward the ceiling" },
    { what: "neck", from: 0, to: 15, text: "the neck is in line with the spine" },
  ],
  savasana__modified: [
    { what: "knee", from: 135, to: 155, text: "the knees rest over the bolster" },
    { what: "elbow", from: 140, to: 170, text: "the arms are soft" },
    { what: "armsOut", from: 20, to: 30, text: "the arms are about 20–30° from the torso" },
    { what: "feetOut", from: 10, to: 35, text: "the feet fall slightly outward" },
    { what: "stance", from: 0.17, to: 0.33, text: "the legs rest hip-width apart" },
    { what: "chest", from: -8, to: 8, text: "the back lies on the mat" },
    { what: "face", from: 0, to: 15, text: "the gaze is toward the ceiling" },
    { what: "neck", from: 0, to: 15, text: "the neck is in line with the spine" },
  ],
  "savasana__tense-shoulders": [
    { what: "knee", more: true, from: -1, to: 1, text: "the legs stay" },
    { what: "chest", more: true, from: -1, to: 1, text: "the back stays on the mat" },
    { what: "face", from: 0, to: 15, text: "the gaze is toward the ceiling" },
  ],
  "knees-to-chest__head-lifted": [
    { what: "bentHip", more: true, from: -1, to: 1, text: "the legs stay" },
    { what: "chest", more: true, from: -1, to: 1, text: "the back stays on the mat" },
    { what: "handAround", from: 0, to: 60, text: "the hands hold behind the thighs" },
    { what: "bothMove", from: 0, to: 0.05, text: "one leg moves after the other" },
  ],
  "easy-pose": [
    { what: "chest", from: 83, to: 92, text: "the torso is vertical" },
    { what: "pelvisTilt", from: -3, to: 3, text: "the pelvis is upright" },
    { what: "hollow", from: 0.03, to: 0.075, text: "the lower back keeps its natural hollow" },
    { what: "hipsAbove", from: 0.03, to: 0.2, text: "the hips are higher than the knees" },
    { what: "neck", from: 0, to: 8, text: "the head is over the shoulders and hips" },
    { what: "handsOff", from: -0.006, to: 0.005, text: "the hands rest on the thighs in the whole clip" },
  ],
  "easy-pose__modified": [
    { what: "chest", from: 83, to: 92, text: "the torso is vertical" },
    { what: "pelvisTilt", from: -3, to: 3, text: "the pelvis is upright" },
    { what: "hipsAbove", from: 0.02, to: 0.2, text: "the hips are higher than the knees" },
    { what: "handsOff", from: -0.006, to: 0.005, text: "the hands rest on the thighs in the whole clip" },
  ],
  "easy-pose__slightly-slumped": [
    { what: "pelvisTilt", more: true, from: -15, to: -5, text: "the pelvis tilts backward" },
    { what: "chestTilt", more: true, from: 10, to: 15, text: "the upper back is rounded about 10–15° forward" },
    { what: "handsOff", from: -0.006, to: 0.005, text: "the hands rest on the thighs in the whole clip" },
  ],
  "garland-pose": [
    { what: "knee", from: 88, to: 100, text: "the knees are bent to about 90–100°" },
    { what: "hipsAbove", from: 0, to: 0.09, text: "the hips are at or slightly above the height of the knees" },
    { what: "chest", from: 60, to: 70, text: "the torso leans 20–30° forward" },
    { what: "kneesIn", from: -0.01, to: 0.01, text: "the knees point to the middle toes" },
    { what: "feetTurned", from: 20, to: 30, text: "the toes are turned out 20–30°" },
    { what: "heelsUp", from: 0, to: 0.004, text: "both feet stay flat" },
    { what: "beforeHeels", from: 0.03, to: 0.17, text: "the weight is over the feet, well in front of the backs of the heels, whenever the figure does not sit" },
  ],
  "garland-pose__modified": [
    { what: "knee", from: 88, to: 100, text: "the knees are bent to about 90–100°" },
    { what: "hipsAbove", from: 0, to: 0.09, text: "the hips are at or slightly above the height of the knees" },
    { what: "chest", from: 60, to: 70, text: "the torso leans 20–30° forward" },
    { what: "kneesIn", from: -0.01, to: 0.01, text: "the knees point to the middle toes" },
    { what: "heelsUp", from: 0.014, to: 0.026, text: "the heels rest on the folded blanket" },
    { what: "beforeHeels", from: 0.03, to: 0.17, text: "the weight is over the feet, well in front of the backs of the heels, whenever the figure does not sit" },
  ],
  "garland-pose__knees-slightly-inward": [
    { what: "kneesIn", more: true, from: 0.02, to: 0.03, text: "both knees are 2–3 cm inward" },
    { what: "chest", more: true, from: -1, to: 1, text: "the torso stays" },
    { what: "heelsUp", from: 0, to: 0.004, text: "both feet stay flat" },
  ],
  "seated-forward-fold": [
    { what: "chest", from: 50, to: 60, text: "the torso is 50–60° above horizontal" },
    { what: "round", from: -10, to: 15, text: "the back is long" },
    { what: "knee", from: 150, to: 158, text: "the knees are bent to about 155°" },
    { what: "slack", from: 0.06, to: 0.2, text: "the strap is loose" },
    { what: "neck", from: 0, to: 12, text: "the neck follows the spine" },
    { what: "elbow", from: 65, to: 120, text: "the elbows are bent, so that the hands do not pull" },
  ],
  "seated-forward-fold__modified": [
    { what: "chest", from: 50, to: 65, text: "the torso is 50–60° above horizontal, or a little more upright" },
    { what: "round", from: -10, to: 15, text: "the back is long" },
    { what: "knee", from: 125, to: 145, text: "both knees are bent more" },
    { what: "slack", from: 0.06, to: 0.2, text: "the strap is loose" },
    { what: "neck", from: 0, to: 12, text: "the neck follows the spine" },
  ],
  "seated-forward-fold__pulling-on-the-strap": [
    { what: "slack", from: 0, to: 0.02, text: "the strap has lost its slack" },
    { what: "elbow", more: true, from: -15, to: -10, text: "the elbows are 10–15° farther back" },
    { what: "chest", more: true, from: -5, to: 0, text: "the fold is at most 5° deeper" },
    { what: "knee", more: true, from: -2, to: 2, text: "the legs stay" },
  ],
  "seated-forward-fold__back-rounded-forward": [
    { what: "round", more: true, from: 10, to: 15, text: "the back is 10–15° rounder" },
    { what: "pelvisTilt", more: true, from: -5, to: 2, text: "the hips stay" },
    { what: "slack", from: 0.06, to: 0.2, text: "the strap is loose" },
    { what: "knee", more: true, from: -2, to: 2, text: "the legs stay" },
  ],
  "staff-pose": [
    { what: "chest", from: 83, to: 92, text: "the torso is vertical" },
    { what: "pelvisTilt", from: -3, to: 3, text: "the pelvis is upright" },
    { what: "hollow", from: 0.03, to: 0.075, text: "the lower back keeps its natural hollow" },
    { what: "knee", from: 163, to: 171, text: "the knees are soft, at 165–170°" },
    { what: "elbow", from: 125, to: 172, text: "the elbows are soft" },
    { what: "neck", from: 0, to: 8, text: "the neck is in line with the spine" },
    { what: "wrist", from: 0, to: 85, text: "the wrists bend back by at most 85°, as on hands and knees" },
  ],
  "staff-pose__modified": [
    { what: "chest", from: 83, to: 92, text: "the torso is vertical" },
    { what: "pelvisTilt", from: -3, to: 3, text: "the pelvis is upright" },
    { what: "knee", from: 135, to: 155, text: "the knees are bent over the rolled blanket" },
    { what: "elbow", from: 120, to: 172, text: "the elbows are soft" },
    { what: "wrist", from: 0, to: 85, text: "the wrists bend back by at most 85°, as on hands and knees" },
  ],
  "staff-pose__lower-back-rounded": [
    { what: "pelvisTilt", more: true, from: -15, to: -10, text: "the pelvis tilts 10–15° backward" },
    { what: "round", more: true, from: 25, to: 45, text: "the back is rounder" },
    { what: "hollow", from: -0.02, to: 0.025, text: "the lower back has lost most of its natural hollow" },
    { what: "knee", more: true, from: -3, to: 3, text: "the knees stay as they are" },
  ],
  "staff-pose__shoulders-shrugged": [
    { what: "shoulderUp", more: true, from: 0.025, to: 0.035, text: "the shoulders rise by about 3 cm" },
    { what: "chest", more: true, from: -1, to: 1, text: "the torso stays upright" },
    { what: "pelvisTilt", more: true, from: -1, to: 1, text: "the pelvis stays" },
  ],
  "wide-legged-forward-fold": [
    { what: "chest", from: 10, to: 20, text: "the torso is 10–20° above horizontal" },
    { what: "stance", from: 0.55, to: 0.65, text: "the feet are about 1.5 times as far apart as the shoulders" },
    { what: "knee", from: 155, to: 168, text: "the knees are soft, at about 165°" },
    { what: "kneeLine", from: -0.01, to: 0.01, text: "the knees point where the toes do" },
    { what: "rounded", from: -0.035, to: 0.01, text: "the back is long and flat, with no more than its natural hollow" },
    { what: "elbow", from: 145, to: 177, text: "the elbows are soft" },
    { what: "neck", from: 0, to: 15, text: "the neck is in line with the spine" },
    { what: "wrist", from: 0, to: 85, text: "the wrists bend back by at most 85°, as on hands and knees" },
  ],
  "wide-legged-forward-fold__modified": [
    { what: "chest", from: 25, to: 40, text: "the torso stays higher" },
    { what: "knee", from: 150, to: 168, text: "the knees are soft" },
    { what: "kneeLine", from: -0.01, to: 0.01, text: "the knees point where the toes do" },
    { what: "rounded", from: -0.035, to: 0.01, text: "the back is long and flat, with no more than its natural hollow" },
    { what: "elbow", from: 145, to: 177, text: "the elbows are soft" },
    { what: "neck", from: 0, to: 15, text: "the neck is in line with the spine" },
    { what: "wrist", from: 0, to: 85, text: "the wrists bend back by at most 85°, as on hands and knees" },
  ],
  "wide-legged-forward-fold__stance-a-little-too-wide": [
    { what: "stance", more: true, from: 0.15, to: 0.2, text: "the stance is 15–20 cm wider" },
    { what: "knee", more: true, from: -3, to: 3, text: "the knees stay as they are" },
    { what: "chest", more: true, from: -5, to: 5, text: "the torso stays about as it is" },
    { what: "kneeLine", from: -0.01, to: 0.01, text: "the knees point where the toes do" },
  ],
  "extended-side-angle": [
    { what: "chest", from: 35, to: 40, text: "the torso is 35–40° above horizontal" },
    { what: "bentKnee", from: 116, to: 124, text: "the front knee is bent to about 120°" },
    { what: "straightKnee", from: 165, to: 175, text: "the back knee is softly straight" },
    { what: "kneeAhead", from: -0.02, to: 0.02, text: "the front knee is over the ankle" },
    { what: "kneePast", from: -0.02, to: 0.02, text: "the front knee never goes past the ankle, on the way in and out too" },
    { what: "kneeIn", from: -0.01, to: 0.01, text: "the front knee points to the middle toes" },
    { what: "stance", from: 0.75, to: 0.95, text: "the stance is as wide as both knees allow" },
    { what: "chestUp", from: 3, to: 15, text: "the chest opens to the side" },
    { what: "round", from: 0, to: 6, text: "the spine is long" },
  ],
  "extended-side-angle__modified": [
    { what: "chest", from: 50, to: 60, text: "the torso stays higher" },
    { what: "bentKnee", from: 130, to: 150, text: "the bend is shallower" },
    { what: "straightKnee", from: 165, to: 175, text: "the back knee is softly straight" },
    { what: "kneeAhead", from: -0.09, to: 0.02, text: "the front knee is not past the ankle" },
    { what: "kneePast", from: -0.02, to: 0.02, text: "the front knee never goes past the ankle, on the way in and out too" },
    { what: "handAbove", from: 0.03, to: 0.12, text: "the hand is above the kneecap" },
    { what: "kneeIn", from: -0.01, to: 0.01, text: "the front knee points to the middle toes" },
    { what: "chestUp", from: 3, to: 15, text: "the chest opens to the side" },
  ],
  "extended-side-angle__chest-turning-downward": [
    { what: "chestUp", more: true, from: -15, to: -10, text: "the chest turns 10–15° toward the floor" },
    { what: "chest", more: true, from: -3, to: 3, text: "the tilt of the torso stays" },
    { what: "bentKnee", more: true, from: -2, to: 2, text: "the legs stay" },
    { what: "kneeIn", from: -0.01, to: 0.01, text: "the front knee stays in line" },
    { what: "kneePast", from: -0.02, to: 0.02, text: "the front knee never goes past the ankle, on the way in and out too" },
  ],
};

/**
 * What a wrong form puts in another place than the correct form, because that is the mistake. MEASURES says where. The foot is rigid, so a heel
 * that lifts rolls it over the tips of the toes, and the ball comes up by about 6 mm.
 */
const MISPLACED: Record<string, (Limb | "head" | "back")[]> = { "bridge-pose__head-turned-slightly": ["head"], "low-lunge__no-knee-padding": ["foot"], "puppy-pose__lower-back-slightly-sagging": ["head"], "tree-pose__hip-pushed-sideways": ["foot"], "savasana__tense-shoulders": ["back", "hand"], "supine-twist__opposite-shoulder-lifting": ["back"], "knees-to-chest__hands-on-knees": ["back"], "knees-to-chest__head-lifted": ["head"], "bound-angle__feet-pulled-closer": ["foot", "thigh"], "tabletop__hands-too-far-forward": ["hand"], "chair-pose__weight-toward-toes": ["heel", "ball"], "wide-legged-forward-fold__stance-a-little-too-wide": ["heel", "ball"] };

/** What does not rest in the hold of a wrong form, because that is the mistake. MEASURES says how high it is. */
const LIFTED: Record<string, (Limb | "head")[]> = { "knees-to-chest__head-lifted": ["head"], "chair-pose__weight-toward-toes": ["heel"] };

/** Wrong forms in which the arms are somewhere else too, because Wanda's text shows them in an optional version of the pose, or because that is the mistake. MEASURES says where. */
const OTHER_ARMS = new Set(["warrior-i__ribs-flaring", "knees-to-chest__hands-on-knees"]);

type Points = Float32Array;
/** The skin of the head, the skin of the shoulders, the top of the left and of the right upper arm of the figure, the front of the chest from its lower edge to the collarbones in level bands, and the front of what a wrong form marks. */
type Places = { head: number[]; shoulders: number[]; shoulder: { L: number[]; R: number[] }; chest: number[][]; marked: number[] };
const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? NaN;
const shift = (a: Points, b: Points, list: number[], axis: number) => median(list.map((v) => b[3 * v + axis]! - a[3 * v + axis]!));
const crown = (points: Points) => points.reduce((top, value, i) => (i % 3 === 1 ? Math.max(top, value) : top), -Infinity);

/**
 * Wanda's movements in metres, measured on the skin, by the id of a pose or of a wrong form. A pose is compared with its first
 * frame, and a wrong form with the correct form in the same frame.
 */
export const MOVES: Record<string, { from: number; to: number; text: string; /** Seconds of the hold, for a wrong form that is not there all the time. */ at?: number[]; by: (before: Points, now: Points, places: Places) => number }[]> = {
  "mountain-pose": [
    { from: 0.02, to: 0.04, text: "the crown of the head rises by a few centimeters", by: (before, now) => crown(now) - crown(before) },
  ],
  "mountain-pose__ribs-pushed-forward": [
    { from: 0.02, to: 0.03, text: "the lower ribs go 2–3 cm forward", by: (before, now, { marked }) => shift(before, now, marked, 2) },
    { from: 0.02, to: 0.03, text: "all of the chest goes 2–3 cm forward, down to its least", by: (before, now, { chest }) => Math.min(...chest.map((band) => shift(before, now, band, 2))) },
    { from: 0.02, to: 0.03, text: "all of the chest goes 2–3 cm forward, up to its most", by: (before, now, { chest }) => Math.max(...chest.map((band) => shift(before, now, band, 2))) },
  ],
  "mountain-pose__shoulders-raised": [
    { from: 0.025, to: 0.035, text: "the shoulders rise by about 3 cm", by: (before, now, { shoulders }) => shift(before, now, shoulders, 1) },
  ],
  "cat-cow__sagging-between-shoulders": [
    // On hands and knees and in Cow, but not in Cat.
    { from: 0.02, to: 0.03, at: [0, 4], text: "the chest sinks 2–3 cm between the shoulder blades", by: (before, now, { chest }) => -shift(before, now, chest.flat(), 1) },
  ],
  "chair-pose__ribs-flaring": [
    { from: 0.02, to: 0.03, text: "the ribs go 2–3 cm forward", by: (before, now, { marked }) => shift(before, now, marked, 2) },
  ],
  "warrior-i__ribs-flaring": [
    { from: 0.02, to: 0.03, text: "the ribs go 2–3 cm forward", by: (before, now, { marked }) => shift(before, now, marked, 2) },
  ],
  "knees-to-chest__head-lifted": [
    { from: 0.03, to: 0.05, text: "the head rises by about 3–5 cm", by: (before, now, { head }) => shift(before, now, head, 1) },
  ],
  "savasana__tense-shoulders": [
    { from: 0.02, to: 0.03, text: "the shoulders rise by about 2–3 cm toward the ears", by: (before, now, { shoulders }) => -shift(before, now, shoulders, 2) },
  ],
  "cobra-pose": [
    { from: 0.1, to: 0.15, text: "the top of the chest rises by about 10–15 cm", by: (before, now, { chest }) => shift(before, now, chest.at(-1)!, 1) },
  ],
  "cobra-pose__modified": [
    { from: 0.04, to: 0.06, text: "the top of the chest rises by about 5 cm", by: (before, now, { chest }) => shift(before, now, chest.at(-1)!, 1) },
  ],
  "cobra-pose__elbows-too-far-straightened": [
    { from: 0.03, to: 0.05, text: "the chest is about 3–5 cm higher", by: (before, now, { chest }) => shift(before, now, chest.flat(), 1) },
  ],
  "sphinx-pose__shoulders-shrugged": [
    { from: -0.01, to: 0.005, text: "the chest stays at its normal height", by: (before, now, { chest }) => shift(before, now, chest.flat(), 1) },
  ],
  "thread-the-needle__head-support-removed": [
    { from: 0.03, to: 0.05, text: "the head sinks by about 3–5 cm", by: (before, now, { head }) => -shift(before, now, head, 1) },
    { from: 0.03, to: 0.05, text: "the lower shoulder sinks by about 3–5 cm", by: (before, now, { shoulder }) => -shift(before, now, shoulder.L, 1) },
  ],
  "supine-twist__opposite-shoulder-lifting": [
    { from: 0.02, to: 0.03, text: "the left shoulder lifts by about 2–3 cm", by: (before, now, { shoulder }) => shift(before, now, shoulder.L, 1) },
    { from: -0.005, to: 0.005, text: "the right shoulder stays on the mat", by: (before, now, { shoulder }) => shift(before, now, shoulder.R, 1) },
  ],
  "low-lunge__lower-back-slightly-arched": [
    { from: 0.02, to: 0.03, text: "the lower ribs go 2–3 cm forward", by: (before, now, { chest }) => shift(before, now, chest[0]!, 2) },
  ],
  "warrior-ii__shoulders-shrugged": [
    { from: 0.025, to: 0.035, text: "the shoulders rise by about 3 cm", by: (before, now, { shoulders }) => shift(before, now, shoulders, 1) },
  ],
};

/** Numbers with a unit in a text, such as "2–3 cm", and whether each is where the movement starts ("from about 140°"). */
const numbersIn = (text: string) =>
  [...text.matchAll(/(from (?:about )?)?(\d+(?:\.\d+)?(?:[–-]\d+(?:\.\d+)?)?)\s*(cm|°|degrees)/g)].map(([, start, number, unit]) => ({
    start: Boolean(start),
    number: `${number!.replace("-", "–")} ${unit === "cm" ? "cm" : "°"}`,
  }));

/**
 * Whether Wanda gives a number for what a wrong form moves that nothing measures. Each of her numbers needs an entry of that wrong form
 * in MOVES or MEASURES whose `text` names the same number. A number where the movement starts is one of the correct form.
 */
export const lacksMeasure = (id: string, animation: string) =>
  numbersIn(animation).some(({ start, number }) => {
    const owner = start ? id.split("__")[0]! : id;
    return ![...(MOVES[owner] ?? []), ...(MEASURES[owner] ?? [])].some(({ text }) => numbersIn(text).some((measured) => measured.number === number));
  });

/** Lengths in metres. */
export const LIMITS = {
  /** How far a supporting part may be from its surface, or in it. The skin is stiff, so a little is right. */
  float: 0.006,
  sink: 0.006,
  /** How far a sitting bone may be from a chair while the trunk still leans forward on the way in or out, and the thighs rest already. */
  leaned: 0.009,
  /** How deep any part may be in the floor, or in a prop that it can rest on. */
  floor: 0.006,
  prop: 0.006,
  /**
   * How deep an arm, a hand, the trunk, or the head may be in a prop that it does not rest on: not at all, but the last frame of a rest and the
   * next one differ by some tenths of a millimetre. */
  clear: 0.001,
  /**
   * How deep the middle line of a strap may be in the skin, which gives way in a fist, how far it may be from the middle of a hand that holds it, and how much
   * its length may change, because the player moves its pieces in straight lines from one stored pose to the next. */
  strap: { body: 0.004, hand: 0.03, length: 0.006 },
  /** How much folded blanket may be under a block: more is soft, and the block can tip. */
  cloth: 0.04,
  /** How far a prop may stick out over what it stands on, such as the seat of a chair over its legs. */
  over: 0.02,
  /** How far one prop may go into another. */
  into: 0.005,
  /** How far a hand or foot may stay from its target, because the limb is too short. */
  reach: 0.001,
  /** How far a hand or foot that rests on the same surface in both forms may be from its place in the correct form. */
  planted: 0.004,
  /** Movement of the touching skin along the surface in STEP frames. */
  slide: 0.004,
  /** The skin of a kneecap rolls a little when the shin tilts. */
  slideKnee: 0.008,
  /** A foot that takes a step must be this far from where it stood after `ease` frames, because a step starts and ends slowly. */
  still: 0.002,
  ease: 6,
  /** How much the way from the correct form to a wrong form may change during the hold, when the check compares their numbers. */
  together: 0.0015,
  /** How high the lowest skin of a foot must be in the middle of its step, so that it does not drag. */
  lift: 0.015,
  /** Fastest skin, in metres per second. */
  speed: 2,
  /** How much the step of the trunk or the head may change from one frame to the next. A limb that is too short for its place pulls the body to it in one frame. */
  jump: 0.006,
  /** Entrance to hold, and hold to exit. */
  seam: 0.004,
  /** How far the skin moves in the last frame of the exit, where the figure comes to rest. */
  stop: 0.005,
  /** The hold must end where it starts. */
  loop: 0.0005,
  /** The left side against the mirrored right side. The bodies are not quite the same on both sides. */
  mirror: 0.03,
  /** How much a wrong form moves the skin: enough to see, and still mild. A trunk that leans 10° moves the head 18 cm. */
  mild: [0.008, 0.19],
  /** How deep the body may go into itself, from TalktoFit's motions/inside.py. */
  inside: { legs: 0.01, lap: 0.012, arms: 0.012, fingers: 0.006, cross: 0.012, knee: 0.012, seat: 0.012, shoulder: 0.012 },
  /** The skin of the groin folds into itself where the thigh meets the pelvis. Claude accepted this much in Downward-Facing Dog. */
  groin: 0.046,
} as const;

/** Poses that Claude approved before the check measured the belly and the groin, with what they have. Lower these when the pose changes. */
export const FOLDED: Record<string, { lap?: number; groin?: number }> = {
  // The thighs come to the trunk by 110°.
  "knees-to-chest": { groin: 0.05 },
  "childs-pose": { groin: 0.057 },
  "downward-facing-dog": { lap: 0.016, groin: 0.057 },
};

/** Forms, each with its body, that Claude approved before the check looked at every point of a hand and a forearm, with what they have. Take them out when the pose changes. */
export const HAND_IN_BODY: Record<string, number> = {
  "knees-to-chest__hands-on-knees-male": 0.013,
  "standing-forward-fold-male": 0.014,
  "standing-forward-fold__legs-straightened-male": 0.014,
  "wide-legged-forward-fold__stance-a-little-too-wide-male": 0.013,
};
/** The same for an upper arm and the trunk: clips that were approved when the check looked at every third point only. It is 6 to 14 of the 454 points of a muscular arm, in the fold of the armpit, where no view shows them. New clips get no place here. */
export const ARM_IN_TRUNK: Record<string, number> = {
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
};

/** Legs that lie crossed, or a foot on the other leg, press on each other, so for these poses each leg is measured in the other one, and by how much one may go in, in metres. */
const CROSSED: Record<string, number> = { "easy-pose": 0.003, "bound-angle": 0.003, "tree-pose": 0.005 };

/** How far from every edge of its block the middle of a thigh must rest, in metres. On an edge it could slip off, and the edge would press on it. */
const ON_BLOCK = 0.03;

/** How far the skin under a sitting bone is from the middle of the body, in metres. A seated figure sits at x = 0. */
const SITTING_BONE = [0.03, 0.1] as const;

/** Every frame is checked. Sliding is measured over this many frames, because a slow slide is small from one frame to the next. */
const STEP = 6;

/** The vertices of each part, by the joint that moves them most. */
function partsOf(rig: Asset<RigHeader>, name: string) {
  const { joints } = rig.header;
  const spans = rig.array("spans", Uint8Array);
  const bones = rig.array("bones", Uint8Array);
  const bind = rig.floats("bind");
  const owner: string[] = [];
  const firm: boolean[] = [];
  /** The body at rest. Hands are stored in their own axes, so this is not right for them. */
  const rest: [number, number, number][] = [];
  for (let v = 0, c = 0; v < spans.length; v++) {
    let best = c;
    const at: [number, number, number] = [0, 0, 0];
    for (let end = c + spans[v]!; c < end; c++) {
      for (const axis of [0, 1, 2] as const) at[axis] += bind[4 * c + axis]!;
      if (bind[4 * c + 3]! > bind[4 * best + 3]!) best = c;
    }
    rest.push(at);
    // The joints hip0 and hip1 of a thigh that turns outward gradually are parts of the thigh.
    owner.push(joints[bones[best]!]!.replace(/^hip\d/, "thigh"));
    firm.push(bind[4 * best + 3]! > 0.85);
  }
  const take = (pattern: RegExp, { step = 1, onlyFirm = false } = {}) =>
    owner.flatMap((name, v) => (pattern.test(name) && (!onlyFirm || firm[v]) ? [v] : [])).filter((_, i) => i % step === 0);
  const { knee, ankle } = legCentres(name);
  // A figure sits on the skin under the sitting bones, which moves with the pelvis and the thighs.
  const contact = { head: take(/^head$/), seat: take(/^(pelvis|thigh[LR])$/), pelvis: take(/^pelvis$/), back: take(/^chest$/) } as Record<Part, number[]>;
  const tall = Math.max(...rest.map(([, y]) => y));
  for (const side of ["L", "R"] as const) {
    const foot = take(new RegExp(`^foot${side}$`));
    // How far each point is from the back of the heel to the tips of the toes, on the body at rest.
    const [heel, toes] = [Math.min(...foot.map((v) => rest[v]![2])), Math.max(...foot.map((v) => rest[v]![2]))];
    const share = (v: number) => (rest[v]![2] - heel) / (toes - heel);
    contact[`foot${side}`] = foot;
    contact[`heel${side}`] = foot.filter((v) => share(v) < 0.28);
    contact[`ball${side}`] = foot.filter((v) => share(v) > 0.48);
    /** How far a point is from the knee, as a share of the shin, or below 0 on the side of the thigh. */
    const along = (v: number) => {
      const line = [0, 1, 2].map((axis) => mirror(ankle, axis) - mirror(knee, axis));
      return line.reduce((sum, value, axis) => sum + value * (rest[v]![axis]! - mirror(knee, axis)), 0) / line.reduce((sum, value) => sum + value ** 2, 0);
    };
    const mirror = (centre: number[], axis: number) => (axis === 0 && side === "L" ? -1 : 1) * centre[axis]!;
    contact[`knee${side}`] = take(new RegExp(`^(shin|thigh)${side}$`)).filter((v) => Math.abs(along(v)) < 0.2);
    contact[`shin${side}`] = take(new RegExp(`^shin${side}$`)).filter((v) => along(v) > 0.2 && along(v) < 0.8);
    contact[`thigh${side}`] = take(new RegExp(`^thigh${side}$`));
    contact[`fore${side}`] = take(new RegExp(`^fore\\d?${side}$`));
    contact[`hand${side}`] = take(new RegExp(`^(grip|carp).*${side}$`));
    const upper = take(new RegExp(`^upper${side}$`));
    const top = Math.max(...upper.map((v) => rest[v]![1]));
    contact[`upper${side}`] = upper.filter((v) => rest[v]![1] > top - 0.07 * tall);
  }
  const some = (pattern: RegExp, step: number) => take(pattern, { step, onlyFirm: true });
  /** The skin around the top of an upper arm. */
  const shoulder = (side: 1 | -1) => {
    const arm = some(/^upper[LR]$/, 1).filter((v) => side * rest[v]![0] > 0);
    const top = Math.max(...arm.map((v) => rest[v]![1]));
    return arm.filter((v) => rest[v]![1] > top - 0.03 * tall);
  };
  return {
    contact,
    joints: joints.map((name) => [name, take(new RegExp(`^${name}$`))] as const).filter(([, list]) => list.length > 0),
    /** The upper arms go along with the shoulders, and their skin hangs on nothing else. */
    shoulders: some(/^upper[LR]$/, 1),
    front: (v: number) => rest[v]![2],
    shoulder: { L: shoulder(1), R: shoulder(-1) },
    chest: [0.68, 0.71, 0.74, 0.77].map((from) =>
      take(/^(chest|spine\d?)$/, { onlyFirm: true }).filter((v) => {
        const [x, y, z] = rest[v]!;
        return y > from * tall && y < (from + 0.03) * tall && z > 0 && Math.abs(x) < 0.1 * tall;
      }),
    ),
    /** What must not touch a prop, unless it is said to rest on it. */
    free: { handL: take(/^(grip.*|carp)L$/), handR: take(/^(grip.*|carp)R$/), forearm: take(/^fore\d?[LR]$/), arms: take(/^upper[LR]$/), trunk: take(/^(chest|spine\d?)$/), head: contact.head },
    legL: some(/^(thigh|shin|foot)L$/, 3),
    legR: some(/^(thigh|shin|foot)R$/, 3),
    legs: some(/^(thigh|shin|foot)[LR]$/, 6),
    trunk: some(/^(chest|spine\d?|head)$/, 3),
    /** Every point of a hand and a forearm, because its skin turns with more than one joint and so is hardly ever firm. */
    foreL: take(/^(fore\d?|grip.*|carp)L$/),
    foreR: take(/^(fore\d?|grip.*|carp)R$/),
    /** Every point, also where a part bends, because the belly and the groin move with more than one joint. */
    belly: take(/^(chest|spine\d?)$/),
    groin: take(/^pelvis$/),
    torso: take(/^(chest|spine\d?|pelvis)$/),
    thighs: take(/^thigh[LR]$/),
    thighL: some(/^thighL$/, 1),
    thighR: some(/^thighR$/, 1),
    calfL: some(/^(shin|foot)L$/, 1),
    calfR: some(/^(shin|foot)R$/, 1),
    seat: some(/^pelvis$/, 1),
    ribs: some(/^chest$/, 1),
    /** Every firm point of an upper arm, and of what it can go into. With every third, the check let 14 mm pass as less than 12 in a leg, and 21 mm in the trunk. */
    armL: some(/^upperL$/, 1),
    armR: some(/^upperR$/, 1),
    limbL: some(/^(thigh|shin|foot)L$/, 1),
    limbR: some(/^(thigh|shin|foot)R$/, 1),
    body: some(/^(chest|spine\d?|head)$/, 1),
    gripL: some(/^(grip.*|carp)L$/, 3),
    gripR: some(/^(grip.*|carp)R$/, 3),
    /** Every point that no arm moves. With fewer, the nearest one can be far along the skin, and a forearm beside a hip seems to be in it. */
    solid: take(/^(chest|spine\d?|head|pelvis|(thigh|shin|foot)[LR])$/),
    hips: some(/^(pelvis|thigh[LR])$/, 2),
    /** Every firm point that no arm moves. */
    armless: some(/^(chest|spine\d?|head|pelvis|(thigh|shin|foot)[LR])$/, 1),
  };
}
type Parts = ReturnType<typeof partsOf>;
const partsCache = new WeakMap<Asset<RigHeader>, Parts>();
function cachedParts(rig: Asset<RigHeader>, name: string) {
  const parts = partsCache.get(rig) ?? partsOf(rig, name);
  partsCache.set(rig, parts);
  return parts;
}

/**
 * How many times the skin of the whole body goes around a point: 0 outside, 1 inside, and 2 in a place that two parts of the
 * body fill at once. This is the generalized winding number, from the solid angles of all triangles (Van Oosterom and Strackee).
 */
function layers({ points, triangles }: Skin, x: number, y: number, z: number): number {
  let sum = 0;
  for (let i = 0; i < triangles.length; i += 3) {
    const [a, b, c] = [3 * triangles[i]!, 3 * triangles[i + 1]!, 3 * triangles[i + 2]!];
    const ax = points[a]! - x, ay = points[a + 1]! - y, az = points[a + 2]! - z;
    const bx = points[b]! - x, by = points[b + 1]! - y, bz = points[b + 2]! - z;
    const cx = points[c]! - x, cy = points[c + 1]! - y, cz = points[c + 2]! - z;
    const la = Math.sqrt(ax * ax + ay * ay + az * az);
    const lb = Math.sqrt(bx * bx + by * by + bz * bz);
    const lc = Math.sqrt(cx * cx + cy * cy + cz * cz);
    const volume = ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
    const rest =
      la * lb * lc + (ax * bx + ay * by + az * bz) * lc + (bx * cx + by * cy + bz * cz) * la + (cx * ax + cy * ay + cz * az) * lb;
    sum += Math.atan2(volume, rest);
  }
  return sum / (2 * Math.PI);
}

/** How far the surface of the other part may be from a point that is inside it, in metres. */
const REACH = 0.16;
/**
 * The same for an upper arm and the trunk. An arm that goes into the trunk has points near its surface first. A point farther away is in the crease of
 * an elbow that folds, where the forearm covers it.
 */
const REACH_ARM = 0.08;
/** The same for the groin between thighs that turn outward. The middle of the body has no thigh near it there, and its nearest point is the far side of a fold, 7.5-9 cm away. */
const REACH_GROIN = 0.07;
/** The same for a limb in another limb: about the radius of a thigh. */
const REACH_LIMB = 0.09;

/**
 * How deep the points go under a skin: the fifth deepest, so that one stray vertex does not count. The nearest vertex of a
 * skin says "inside" also for points beside a joint, where the skin of a part ends open. So a point deeper than `limit`
 * counts only if two parts of the body really fill its place. With `only`, a point counts if its nearest vertex is one of these.
 * `straight` is how much the nearest vertex must lie straight outward from the point. Below 0 its direction does not matter, for limbs that cross, and the depth is the distance to it.
 */
function deep(body: Skin, inner: number[], skin: number[], limit: number, only?: number[], reach = REACH, straight = 0.6): number {
  const { points, normals } = body;
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  // A copy of only these points, because the loop below runs millions of times.
  const near = new Float64Array(3 * skin.length);
  const kept = new Uint16Array(skin.length);
  for (let i = 0; i < near.length; i++) {
    const axis = i % 3;
    const value = points[3 * skin[(i - axis) / 3]! + axis]!;
    near[i] = value;
    if (value < low[axis]!) low[axis] = value;
    if (value > high[axis]!) high[axis] = value;
  }
  const depths: [depth: number, vertex: number][] = [];
  const allowed = only && new Set(only);
  const within = inner.filter((v) => [0, 1, 2].every((axis) => points[3 * v + axis]! >= low[axis]! && points[3 * v + axis]! <= high[axis]!));
  // A point whose nearest vertex is farther than this does not count, so the vertices that are farther from all points can be left out.
  const from = [0, 1, 2].map((axis) => within.reduce((least, v) => Math.min(least, points[3 * v + axis]!), Infinity) - reach);
  const to = [0, 1, 2].map((axis) => within.reduce((most, v) => Math.max(most, points[3 * v + axis]!), -Infinity) + reach);
  let count = 0;
  for (let i = 0; i < near.length; i += 3) {
    if (near[i]! < from[0]! || near[i]! > to[0]! || near[i + 1]! < from[1]! || near[i + 1]! > to[1]! || near[i + 2]! < from[2]! || near[i + 2]! > to[2]!) continue;
    near[3 * count] = near[i]!;
    near[3 * count + 1] = near[i + 1]!;
    near[3 * count + 2] = near[i + 2]!;
    kept[count++] = skin[i / 3]!;
  }
  if (count === 0) return 0;
  for (const v of within) {
    const [x, y, z] = [points[3 * v]!, points[3 * v + 1]!, points[3 * v + 2]!];
    let nearest = 0;
    let least = Infinity;
    for (let i = 0; i < 3 * count; i += 3) {
      const dx = near[i]! - x;
      const dy = near[i + 1]! - y;
      const dz = near[i + 2]! - z;
      const d = dx * dx + dy * dy + dz * dz;
      if (d < least) {
        least = d;
        nearest = i;
      }
    }
    nearest = kept[nearest / 3]!;
    if (allowed && !allowed.has(nearest)) continue;
    const along =
      (points[3 * nearest]! - x) * normals[3 * nearest]! +
      (points[3 * nearest + 1]! - y) * normals[3 * nearest + 1]! +
      (points[3 * nearest + 2]! - z) * normals[3 * nearest + 2]!;
    const distance = Math.sqrt(least);
    if (along > straight * distance && distance < reach) depths.push([straight < 0 ? distance : along, v]);
  }
  depths.sort((a, b) => b[0] - a[0]);
  let found = 0;
  for (const [i, [depth, v]] of depths.entries()) {
    if (i + 5 - found > depths.length) return 0;
    if (depth > limit) {
      // One millimetre below its own skin, which has one layer.
      const [x, y, z] = [0, 1, 2].map((axis) => points[3 * v + axis]! - 0.001 * normals[3 * v + axis]!) as [number, number, number];
      if (layers(body, x, y, z) < 1.5) continue;
    }
    if (++found === 5) return depth;
  }
  return 0;
}

type Box = { center: number[]; axes: number[][]; half: number[]; round: boolean; soft: boolean; wood: boolean };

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
  return { center, axes: [x, up, z], half: [width / 2, length / 2, depth / 2], round: shape === 0, soft: color === CLOTH, wood: color === WOOD };
}

/** How far a prop part reaches from its middle along x, y, or z. */
const extent = ({ axes, half, round }: Box, axis: number) =>
  round ? Math.hypot(...[0, 2].map((i) => axes[i]![axis]! * half[i]!)) + Math.abs(axes[1]![axis]!) * half[1]! : axes.reduce((sum, along, i) => sum + Math.abs(along[axis]!) * half[i]!, 0);

/** The height of the top or the bottom of a prop part. */
const end = (box: Box, sign: 1 | -1) => box.center[1]! + sign * extent(box, 1);

/** Whether one prop part stands on another: at its height, and over a part of it. */
const standsOn = (upper: Box, lower: Box) =>
  upper !== lower &&
  Math.abs(end(lower, 1) - end(upper, -1)) < 0.002 &&
  [0, 2].every((axis) => Math.abs(upper.center[axis]! - lower.center[axis]!) < extent(upper, axis) + extent(lower, axis));

/** How far one prop part goes into another: the least way to push them apart (separating axes). Two parts that only touch give 0. */
function overlap(a: Box, b: Box): number {
  const between = [0, 1, 2].map((axis) => b.center[axis]! - a.center[axis]!);
  const dot = (p: number[], q: number[]) => p[0]! * q[0]! + p[1]! * q[1]! + p[2]! * q[2]!;
  const cross = ([a, b, c]: number[], [d, e, f]: number[]) => [b! * f! - c! * e!, c! * d! - a! * f!, a! * e! - b! * d!];
  const reach = ({ axes, half, round }: Box, along: number[]) => {
    const [x, up, z] = axes.map((axis, i) => Math.abs(dot(axis, along)) * half[i]!) as [number, number, number];
    return up + (round ? Math.hypot(x, z) : x + z);
  };
  const ways = [...a.axes, ...b.axes, ...a.axes.flatMap((p) => b.axes.map((q) => cross(p, q)))].filter((way) => Math.hypot(...way) > 1e-3);
  return Math.max(0, Math.min(...ways.map((way) => (reach(a, way) + reach(b, way) - Math.abs(dot(between, way))) / Math.hypot(...way))));
}

/** What makes a stack of props tip over: a part that sticks out over what is below it, or a hard prop on much soft cloth. */
function unsteady(boxes: Box[]): string[] {
  const problems: string[] = [];
  const below = (box: Box) => boxes.filter((lower) => standsOn(box, lower));
  /** How much cloth is under a part. */
  const cloth = (box: Box): number => Math.max(0, ...below(box).map((lower) => (lower.soft ? 2 * extent(lower, 1) : 0) + cloth(lower)));
  for (const box of boxes) {
    const support = below(box);
    for (const axis of support.length ? [0, 2] : []) {
      for (const sign of [1, -1]) {
        const reach = (part: Box) => sign * part.center[axis]! + extent(part, axis);
        const over = reach(box) - Math.max(...support.map(reach));
        if (over > LIMITS.over) problems.push(`has a prop that sticks out ${mm(over)} over what it stands on (limit ${mm(LIMITS.over)})`);
      }
    }
    if (!box.soft && cloth(box) > LIMITS.cloth + 1e-6) {
      problems.push(`has a hard prop on ${mm(cloth(box))} of soft cloth, which can tip (limit ${mm(LIMITS.cloth)})`);
    }
  }
  boxes.forEach((a, i) => {
    for (const b of boxes.slice(i + 1)) {
      const into = overlap(a, b);
      if (into > LIMITS.into) problems.push(`has a prop that goes ${mm(into)} into another (limit ${mm(LIMITS.into)})`);
    }
  });
  return problems;
}

/** The colour of blankets and cushions, from tools/talktofit/yoga/props.py. */
const CLOTH = 0xa6a6a6;
/** The colour of a chair, from the same file. */
const WOOD = 0x999999;

/** How far from a prop a point is certainly not near it. It is more than every limit. */
const FAR = 0.1;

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

/** How deep the middle line of a prop part is under the skin. */
function buried(body: Skin, { center, axes, half }: Box): number {
  const { points, normals } = body;
  let most = 0;
  for (const share of [-1, -0.5, 0, 0.5]) {
    const [x, y, z] = [0, 1, 2].map((axis) => center[axis]! + share * half[1]! * axes[1]![axis]!) as [number, number, number];
    let nearest = 0;
    let least = Infinity;
    for (let i = 0; i < points.length; i += 3) {
      const d = (points[i]! - x) ** 2 + (points[i + 1]! - y) ** 2 + (points[i + 2]! - z) ** 2;
      if (d < least) [least, nearest] = [d, i];
    }
    const depth = (points[nearest]! - x) * normals[nearest]! + (points[nearest + 1]! - y) * normals[nearest + 1]! + (points[nearest + 2]! - z) * normals[nearest + 2]!;
    if (depth > most && layers(body, x, y, z) > 0.5) most = depth;
  }
  return most;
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
  /** The id of the wrong form in content/media.json. */
  wrongId?: string;
  /** Whether the clip is a beginner modification, which may rest on something else. */
  modified?: boolean;
  /** The clip that this one mirrors. */
  mirrorOf?: Asset<ClipHeader>;
}

/**
 * Everything that is wrong with the movement of one form on one body, as readable lines. `look` is only for tests of one
 * problem, which would take minutes with every frame. It says in which frames to measure the skin, and must include one of the hold.
 */
export function checkMotion({ poseId, clip, rig, clips, wrong, wrongId, modified, mirrorOf }: MotionInput, look: (frame: number) => boolean = () => true): string[] {
  const entry = REQUIRED[poseId];
  const own = (modified && entry?.modified) || entry;
  if (!own) return [`has no required contact points: add ${poseId} to REQUIRED in src/content/motion.ts`];
  /** On the other side, the other hand rests. */
  const other = (part: Part) => part.replace(/[LR]$/, (side) => (side === "L" ? "R" : "L")) as Part;
  const required = mirrorOf ? { ...own, ends: own.ends.map(other), hold: own.hold.map(other) } : own;
  const { enter, hold, exit } = clips;
  // Without this, the frames after the hold would ship unchecked.
  if (!exit) return ["has no exit, which every pose of Wanda has"];
  const last = exit.endFrame;
  const { contacts, measured } = (wrong ?? clip).header;
  if (!contacts) return ["does not say what touches the floor (contacts)"];
  if (!measured) return ["does not say how far the limbs reach (measured): build it again"];

  const parts = cachedParts(rig, clip.header.rig);
  const pelvis = new Set(parts.seat);
  const skin = new Skin(clip, rig);
  if (wrong) skin.addForm("wrong", wrong);
  const weights: Record<string, number> = wrong ? { wrong: 1 } : { good: 1 };
  const { points } = skin;
  // A wrong form without some of the props rests on the floor.
  const boxes = (clip.header.parts ?? []).slice(wrong?.header.bare).filter((part) => part.length === 10).map(boxOf);
  /** The pieces of a strap that moves with the hands. */
  const strap = (clip.header.parts ?? []).filter((part) => part.length === 4);
  /** The worst value of each kind of problem, with its frame. */
  const worst = new Map<string, { value: number; frame: number; limit: number }>();
  const note = (what: string, value: number, limit: number, frame: number) => {
    if (value > (worst.get(what)?.value ?? limit)) worst.set(what, { value, frame, limit });
  };
  const problems: string[] = [];

  if (skin.frames !== last + 1) problems.push(`has ${skin.frames} frames, but its exit ends at frame ${last}`);
  if (!(measured.reach <= LIMITS.reach)) problems.push(`a hand or foot does not reach its target (${mm(measured.reach)}, limit ${mm(LIMITS.reach)})`);
  const numbers = (header: ClipHeader) => (header.measured ?? {}) as Record<string, [number, number] | undefined>;
  const wanted = wrong ? MEASURES[wrongId ?? ""] : ((modified && MEASURES[`${poseId}__modified`]) || MEASURES[poseId]);
  for (const { what, from, to, text, more } of wanted ?? []) {
    const [now, correct] = [numbers((wrong ?? clip).header)[what], more ? numbers(clip.header)[what] : [0, 0]];
    if (!now || !correct) {
      problems.push(`does not say its ${what} (measured): add it to NUMBERS in tools/talktofit/yoga/build.py`);
      continue;
    }
    const [least, most] = [now[0] - correct[0]!, now[1] - correct[1]!].sort((a, b) => a - b) as [number, number];
    const digits = to < 1 ? 4 : 1;
    if (!(least >= from - 1e-9 && most <= to + 1e-9)) problems.push(`is not what Wanda wrote: ${text} (${least.toFixed(digits)} to ${most.toFixed(digits)})`);
  }

  const rests = (part: Part, frame: number) =>
    contacts.some(([name, , , ranges]) => name === part && ranges.some(([from, to]) => from <= frame && frame <= to));
  const steps = (["L", "R"] as const).map((side) => (required.steps ?? []).map((limbs) => limbs.map((limb): Part => `${limb}${side}`)));
  const stepping = new Set(steps.flat(2));
  for (const part of new Set([...required.ends, ...required.hold])) {
    const lifted = (LIFTED[wrongId ?? ""] ?? []).some((limb) => part.startsWith(limb));
    const [ends, held] = [required.ends.includes(part), required.hold.includes(part) && !lifted];
    const always = ends && held && !stepping.has(part) && !(required.lunges && part.startsWith("hand"));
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

  // A foot that takes a step is the only one in the air, and it is there only for the step. This looks at every frame.
  const lifts = steps.map((side) => side.map((group) => Array.from({ length: last + 1 }, (_, frame) => !group.some((part) => rests(part, frame)))));
  for (let frame = 0; frame <= last && stepping.size > 0; frame++) {
    if (lifts.every((side) => side.some((up) => up[frame]))) note(`both ${stepping.has("handL") ? "hands" : "feet"} are in the air`, 1, 0, frame);
  }
  // A foot goes up only once on the way in and once on the way out. A second time is a hop, which a few pictures of a movement do not show.
  steps.forEach((side, i) =>
    side.forEach((group, j) => {
      const up = lifts[i]![j]!;
      for (const [way, from, to] of [["in", enter.startFrame, hold.startFrame], ["out", hold.endFrame, last]] as const) {
        const times = up.slice(from + 1, to + 1).filter((lifted, k) => lifted && !up[from + k]).length;
        if (times > (group[0]!.startsWith("hand") ? 2 : 1)) problems.push(`${group.at(-1)} lifts ${times} times on the way ${way}`);
      }
    }),
  );
  steps.forEach((side, i) =>
    side.forEach((group, j) => {
      const up = lifts[i]![j]!;
      const name = group.at(-1)!;
      const list = parts.contact[name];
      const place = (frame: number) => {
        skin.pose(frame, weights);
        return middle(points, list);
      };
      for (let from = 0; from <= last; from++) {
        if (!up[from]) continue;
        let to = from;
        while (up[to + 1]) to++;
        // Where it stood before the step, and where it stands after it.
        const [first, end] = [place(Math.max(0, from - 1)), place(Math.min(last, to + 1))];
        const near = (frame: number, spot: number[]) => apart(place(frame), spot) < LIMITS.still;
        if (near(Math.min(to, from + LIMITS.ease), first)) note(`${name} rests on nothing and does not move`, 1, 0, from);
        if (near(Math.max(from, to - LIMITS.ease), end)) note(`${name} rests on nothing and does not move`, 1, 0, to);
        const middleFrame = Math.round((from + to) / 2);
        skin.pose(middleFrame, weights);
        const low = Math.min(...list.map((v) => points[3 * v + 1]!));
        const height = contacts.find(([part, kind, , ranges]) => part === name && kind === "y" && ranges.some(([a, b]) => a < from && from <= b + 1))?.[2] ?? 0;
        if (low - height < LIMITS.lift) note(`${name} drags over ${height > 0 ? "its prop" : "the floor"} in a step`, 1, 0, middleFrame);
        from = to;
      }
    }),
  );

  /** How far a point is from the skin of a leg, or Infinity if that is far away. Below 0 it is in it. */
  const toLeg = (leg: number[]) => (from: Float32Array, v: number) => {
    let [nearest, least] = [-1, 0.03 ** 2];
    for (const u of leg) {
      const d = (from[3 * u]! - from[3 * v]!) ** 2 + (from[3 * u + 1]! - from[3 * v + 1]!) ** 2 + (from[3 * u + 2]! - from[3 * v + 2]!) ** 2;
      if (d < least) [nearest, least] = [u, d];
    }
    return nearest < 0 ? Infinity : [0, 1, 2].reduce((sum, axis) => sum + (from[3 * v + axis]! - from[3 * nearest + axis]!) * skin.normals[3 * nearest + axis]!, 0);
  };
  /** How far a point of the skin is over the floor or over the prop that a contact names. */
  const gapTo = (kind: string, height: number, name = "") => {
    if (kind === "leg") return toLeg(name.endsWith("L") ? parts.calfR : parts.calfL);
    if (kind === "y" && height === 0) return (from: Float32Array, v: number) => from[3 * v + 1]!;
    const surfaces = boxes.filter((box) => kind === "wall" || Math.abs(end(box, 1) - height) < 0.002);
    return surfaces.length > 0 && ((from: Float32Array, v: number) => Math.min(...surfaces.map((box) => distance(box, from[3 * v]!, from[3 * v + 1]!, from[3 * v + 2]!))));
  };
  /** The name of this form and body in the lists of exceptions. */
  const approved = `${wrongId ?? (modified ? `${poseId}__modified` : poseId)}-${/female$/.test(clip.header.rig) ? "female" : "male"}`;
  const used = boxes.map(() => Infinity);
  /** How long the strap is in the first frame that is measured. */
  let long: number | undefined;
  /** Checks the strap in the pose that the skin has now. `free` is for a form that is not complete yet, while the page changes it. */
  const checkStrap = (frame: number, free = "") => {
    if (strap.length === 0) return;
    const pieces = strap.map((part, i) => boxOf([...part, ...skin.ends.subarray(6 * i, 6 * i + 6)]));
    note(`the strap goes into the body${free}`, Math.max(...pieces.map((piece) => buried(skin, piece))), LIMITS.strap.body, frame);
    note(`the strap goes into the floor${free}`, -Math.min(...pieces.map((piece) => end(piece, -1))), LIMITS.clear, frame);
    for (const side of ["L", "R"] as const) {
      const palm = middle(points, parts.contact[`hand${side}`]);
      note(`hand${side} does not hold the strap${free}`, Math.min(...pieces.map((piece) => distance(piece, palm[0]!, palm[1]!, palm[2]!))), LIMITS.strap.hand, frame);
      const sole = parts.contact[`foot${side}`];
      note(`the strap is not around foot${side}${free}`, Math.min(...pieces.map((piece) => sole.reduce((least, v) => Math.min(least, distance(piece, points[3 * v]!, points[3 * v + 1]!, points[3 * v + 2]!)), Infinity))), LIMITS.float, frame);
    }
    if (free) return;
    const length = pieces.reduce((sum, { half }) => sum + 2 * half[1]!, 0);
    long ??= length;
    note("the strap gets longer or shorter", Math.abs(length - long), LIMITS.strap.length, frame);
    // Every end meets another one, but for the two ends of the strap.
    const ends = pieces.flatMap((_, i) => [0, 3].map((at) => [...skin.ends.subarray(6 * i + at, 6 * i + at + 3)]));
    const loose = ends.filter((one, i) => !ends.some((other, j) => i !== j && apart(one, other) < 0.002)).length;
    if (loose !== 2) note("the strap is not in one piece", 1, 0, frame);
  };
  /** The last frames, the newest first. */
  const past: { points: Float32Array; touching: Map<string, Set<number>> }[] = [];

  for (let frame = 0; frame <= last; frame++) {
    if (!look(frame)) {
      past.length = 0;
      continue;
    }
    skin.pose(frame, weights);
    const touching = new Map<string, Set<number>>();
    const inHold = frame >= hold.startFrame && frame <= hold.endFrame;

    const active = contacts.filter(([, , , ranges]) => ranges.some(([from, to]) => from <= frame && frame <= to));
    if (active.length === 0) note("no part supports the body", 1, 0, frame);
    for (const [name, kind, height] of active) {
      const over = gapTo(kind, height, name);
      if (!over) {
        note(`${name} rests on an invisible prop`, 1, 0, frame);
        continue;
      }
      let gap = Infinity;
      const near = new Set<number>();
      for (const v of parts.contact[name as Part]) {
        const d = over(points, v);
        gap = Math.min(gap, d);
        if (d < 0.004) near.add(v);
      }
      touching.set(name, near);
      // Both sitting bones carry the weight. One side, or the outer thighs, could hide that the other side is in the air.
      if (name === "seat") {
        for (const side of [-1, 1]) {
          const under = parts.contact.seat.filter((v) => side * points[3 * v]! > SITTING_BONE[0] && side * points[3 * v]! < SITTING_BONE[1]);
          const leans = required.sits && !inHold;
          note(`the ${side < 0 ? "right" : "left"} sitting bone is not over its support${leans ? " while the trunk leans" : ""}`, Math.min(...under.map((v) => over(points, v))), leans ? LIMITS.leaned : LIMITS.float, frame);
        }
      }
      if (name.startsWith("thigh") && height > 0) {
        const spot = middle(points, parts.contact[name as Part].filter((v) => over(points, v) < gap + 0.004));
        const inside = Math.max(...boxes.filter((box) => Math.abs(end(box, 1) - height) < 0.002).map((box) => Math.min(...[0, 2].map((axis) => box.half[axis]! - Math.abs(spot[axis]! - box.center[axis]!)))));
        if (!(inside >= ON_BLOCK)) note(`${name} rests on the edge of its block`, 1, 0, frame);
      }
      note(`${name} floats above its support`, gap, LIMITS.float, frame);
      note(`${name} sinks into its support`, -gap, LIMITS.sink, frame);
    }

    // A hand that is near the floor must not drag over it, also when the clip does not say that it rests there.
    for (const name of ["handL", "handR"] as const) {
      if (!touching.has(name)) touching.set(name, new Set(parts.contact[name].filter((v) => Math.abs(points[3 * v + 1]!) < 0.004)));
    }

    let low = Infinity;
    for (let i = 1; i < points.length; i += 3) low = Math.min(low, points[i]!);
    note("the body sinks into the floor", -low, LIMITS.floor, frame);
    boxes.forEach((box, i) => {
      const nearest = closest(box, points);
      note("the body goes into a prop", -nearest, LIMITS.prop, frame);
      for (const [part, list] of nearest < 0 ? Object.entries(parts.free) : []) {
        const rests = active.some(([name, kind, height]) => (name === part || (part === "forearm" && name.startsWith("fore")) || (part === "arms" && name.startsWith("upper"))) && (kind === "wall" || Math.abs(end(box, 1) - height) < 0.002));
        if (rests) continue;
        const depth = -list.reduce((least, v) => Math.min(least, distance(box, points[3 * v]!, points[3 * v + 1]!, points[3 * v + 2]!)), Infinity);
        note(`${part} goes into a prop that it does not rest on`, depth, LIMITS.clear, frame);
      }
      // The blocks of a lunge carry the hands only on the way in and out.
      if (inHold || required.lunges || required.around) used[i] = Math.min(used[i]!, nearest);
      // The lowest corner of a prop. One that is off the floor must lie on the body.
      const bottom = box.center[1]! - box.axes.reduce((sum, axis, j) => sum + Math.abs(axis[1]!) * box.half[j]!, 0);
      const onOther = boxes.some((other) => standsOn(box, other));
      if (bottom > 0.002 && !onOther) note("a prop hangs in the air", nearest, LIMITS.float, frame);
    });

    checkStrap(frame);

    const { legL, legR, legs, trunk, foreL, foreR, solid, thighL, thighR, calfL, calfR, seat, armL, armR, body } = parts;
    const { inside } = LIMITS;
    const both = (a: number[], b: number[], limit: number, reach?: number) => Math.max(deep(skin, a, b, limit, undefined, reach), deep(skin, b, a, limit, undefined, reach));
    note("a thigh goes into its own calf", Math.max(both(thighL, calfL, inside.knee), both(thighR, calfR, inside.knee)), inside.knee, frame);
    note("the seat goes into a calf or heel", Math.max(both(seat, calfL, inside.seat), both(seat, calfR, inside.seat)), inside.seat, frame);
    const chest = ARM_IN_TRUNK[approved] ?? inside.shoulder;
    note("an upper arm goes into the trunk", Math.max(both(armL, body, chest, REACH_ARM), both(armR, body, chest, REACH_ARM)), chest, frame);
    note("one leg goes into the other", Math.min(deep(skin, legL, legR, inside.legs), deep(skin, legR, legL, inside.legs)), inside.legs, frame);
    if (CROSSED[poseId]) note("one crossed leg goes into the other", both(legL, legR, CROSSED[poseId]), CROSSED[poseId], frame);
    note("a leg goes into the trunk", deep(skin, legs, trunk, inside.lap), inside.lap, frame);
    const { lap = inside.lap, groin = LIMITS.groin } = FOLDED[poseId] ?? {};
    note("the belly goes into a thigh", Math.max(deep(skin, parts.belly, parts.thighs, lap), deep(skin, parts.thighs, parts.torso, lap, parts.belly)), lap, frame);
    note("the groin goes into a thigh", deep(skin, parts.groin, parts.thighs, groin, undefined, required.slides || required.lunges || required.sits || required.lifts ? REACH_GROIN : REACH), groin, frame);
    const hands = HAND_IN_BODY[approved] ?? inside.arms;
    note("a hand or forearm goes into the body", Math.max(deep(skin, foreL, solid, hands), deep(skin, foreR, solid, hands)), hands, frame);
    const arm = (upper: number[], leg: number[]) => Math.max(deep(skin, upper, leg, inside.arms, undefined, REACH_LIMB, -1), deep(skin, leg, upper, inside.arms, undefined, REACH_LIMB, -1));
    note("an upper arm goes into a leg", Math.max(arm(parts.armL, parts.limbL), arm(parts.armR, parts.limbR), arm(parts.armL, parts.limbR), arm(parts.armR, parts.limbL)), inside.arms, frame);
    // A hand on the hip of a lunge is close to the front thigh. In other poses the hands rest on the legs.
    // With the pelvis, because the hand passes the place where the skin of the thigh ends.
    const hand = (grip: number[], thigh: number[]) => deep(skin, grip, parts.hips, inside.fingers, thigh, REACH_LIMB, -1);
    if (required.lunges) note("a hand goes into a leg", Math.max(hand(parts.gripL, thighL), hand(parts.gripR, thighR)), inside.fingers, frame);
    note("one forearm goes into the other", deep(skin, foreL, foreR, inside.cross), inside.cross, frame);

    if (past[0]) note("the body moves too fast, in metres per second", farthest(past[0].points, points) * clip.header.fps, LIMITS.speed, frame);
    if (past[1]) {
      const [one, two] = [past[0]!.points, past[1].points];
      const jumps = body.map((v) => Math.hypot(...[0, 1, 2].map((axis) => points[3 * v + axis]! - 2 * one[3 * v + axis]! + two[3 * v + axis]!)));
      // The fifth largest, so that a stray vertex in a fold does not count.
      note("the trunk or head jumps", jumps.sort((a, b) => b - a)[4]!, LIMITS.jump, frame);
    }
    const before = past[STEP - 1];
    if (before) {
      for (const [name, near] of touching) {
        let both = [...near].filter((v) => before.touching.get(name)?.has(v));
        // The skin of a thigh that turns outward rolls over the seat, so there only the pelvis shows whether the figure slides.
        if (name === "seat" && required.slides && !inHold) both = both.filter((v) => pelvis.has(v));
        // A foot of a figure that kneels rolls over its toes when it tucks or untucks them.
        if (!inHold && required.slides?.some((limb) => name.startsWith(limb))) continue;
        // The skin over the shoulder blades moves along with the arms, so there only the firm skin of the chest shows whether the figure slides.
        if (name === "back") both = parts.ribs;
        if (name === "pelvis" && required.rolls && !inHold) both = parts.seat;
        if (both.length === 0 || (/^foot/.test(name) && turned(parts, name.at(-1) as Side, before.points, points) > 1)) continue;
        // The part may roll, so look at the middle of what touches both times.
        const moved = [0, 1, 2].map((axis) => both.reduce((sum, v) => sum + points[3 * v + axis]! - before.points[3 * v + axis]!, 0) / both.length);
        // A hand that comes down or goes up moves up and down too, and that is no slide.
        if (!rests(name as Part, frame) || !rests(name as Part, frame - STEP) || name === "back" || (name === "pelvis" && required.rolls)) moved[1] = 0;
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
  /** A chair is one prop, so all its parts count when one does. */
  const whole = (i: number, found = new Set([i])): Set<number> => {
    boxes.forEach((part, j) => {
      if (!found.has(j) && part.wood && boxes[i]!.wood && (standsOn(part, boxes[i]!) || standsOn(boxes[i]!, part))) whole(j, found.add(j));
    });
    return found;
  };
  // A head that lifts in a wrong form, by at most 5 cm, leaves its blanket.
  const near = LIFTED[wrongId ?? ""]?.includes("head") ? 0.05 : (required.near ?? 0.03);
  if (!required.ready) used.map((_, i) => Math.min(...[...whole(i)].map(reached))).forEach((nearest) => note(`the pose does not use a prop (${names.join(", ")})`, nearest, near, hold.startFrame));

  const at = (frame: number, form: Record<string, number> = weights) => {
    skin.pose(frame, form);
    return points.slice();
  };
  if (required.ready) {
    // How much of the seat of the body is above a surface that it could sit down on.
    at(hold.startFrame);
    const above = (box: Box) => parts.seat.filter((v) => [0, 2].every((axis) => Math.abs(points[3 * v + axis]! - box.center[axis]!) < box.half[axis]!) && points[3 * v + 1]! > end(box, 1)).length / parts.seat.length;
    const most = Math.max(0, ...boxes.map(above));
    if (!(most > 0.3)) problems.push(`the hips are not above a prop that stands ready (${(100 * most).toFixed(0)}%)`);
  }
  const start = at(hold.startFrame);
  note("the entrance jumps into the hold", farthest(at(enter.endFrame), start), LIMITS.seam, enter.endFrame);
  note("the hold does not end where it starts", farthest(at(hold.endFrame), start), LIMITS.loop, hold.endFrame);
  note("the hold jumps into the exit", farthest(at(exit.startFrame), start), LIMITS.seam, exit.startFrame);
  note("the exit ends with a jump", farthest(at(exit.endFrame - 1), at(exit.endFrame)), LIMITS.stop, exit.endFrame);

  const moves = (wrong ? MOVES[wrongId ?? ""] : ((modified && MOVES[`${poseId}__modified`]) || MOVES[poseId])) ?? [];
  const spots = [...skin.spots.values()].flatMap((list) => [...list]);
  const depths = spots.map(parts.front);
  const places = { head: parts.contact.head, shoulders: parts.shoulders, shoulder: parts.shoulder, chest: parts.chest, marked: spots.filter((v) => parts.front(v) > (Math.min(...depths) + Math.max(...depths)) / 2) };
  // A wrong form is there for the whole hold. The pose is measured where its entrance ends, before the breath moves it.
  for (let frame = hold.startFrame; frame <= (wrong ? hold.endFrame : hold.startFrame); frame += 15) {
    const [before, now] = [at(wrong ? frame : 0, { good: 1 }), at(frame)];
    for (const { from, to, text, by, at: seconds } of moves) {
      if (seconds && !seconds.includes((frame - hold.startFrame) / clip.header.fps)) continue;
      const value = by(before, now, places);
      if (value >= from && value <= to) continue;
      note(`is not what Wanda wrote: ${text}, but it is ${mm(value)}`, 1, 0, frame);
    }
  }

  if (wrong) {
    let most = 0;
    // Skin near the shoulders goes along with an arm, so only the firm skin of the trunk, head, and legs counts there.
    const compare = OTHER_ARMS.has(wrongId ?? "") ? parts.armless : undefined;
    const compared = MEASURES[wrongId ?? ""]?.some(({ more }) => more);
    /** The way of each part from the correct form to the wrong form where the hold starts. */
    let first: number[][] | undefined;
    // The page blends from one form to the other, so a hand or foot that rests in both must have one place.
    const misplaced = MISPLACED[wrongId ?? ""] ?? [];
    const planted = contacts.filter(([name, kind, height]) =>
      !misplaced.some((limb) => name.startsWith(limb)) && required.hold.includes(name as Part) && clip.header.contacts!.some((other) => other[0] === name && other[1] === kind && other[2] === height),
    );
    // Every frame when numbers are compared, so that nothing hides between two of them.
    for (let frame = hold.startFrame; frame <= hold.endFrame; frame += compared ? 1 : 15) {
      const [correct, now] = [at(frame, { good: 1 }), at(frame)];
      most = Math.max(most, farthest(correct, now, compare));
      if (compared) {
        // Every number that is compared belongs to the trunk or the legs. An elbow may bend more in the wrong form.
        const ways = parts.joints.filter(([name]) => /^(pelvis|spine|chest|thigh|shin)/.test(name)).map(([, list]) => {
          const [from, to] = [middle(correct, list), middle(now, list)];
          return to.map((value, axis) => value - from[axis]!);
        });
        first ??= ways;
        const change = Math.max(...ways.map((way, i) => apart(way, first![i]!)));
        note("the wrong form does not breathe together with the correct form", change, LIMITS.together, frame);
      }
      for (const [name, kind, height] of planted) {
        const over = gapTo(kind, height);
        if (!over) continue;
        // The skin above it may move with the wrong form, so look at the part that touches in the correct form.
        // Thighs that rest elsewhere turn their skin on the seat too, and only the pelvis must stay.
        const list = name === "back" ? parts.ribs : name === "seat" && MISPLACED[wrongId ?? ""]?.includes("thigh") ? parts.seat : parts.contact[name as Part];
        const gaps = list.map((v) => over(correct, v));
        const low = Math.min(...gaps);
        const touching = list.filter((_, i) => gaps[i]! < low + 0.004);
        note(`${name} is not where it is in the correct form`, apart(middle(correct, touching), middle(now, touching)), LIMITS.planted, frame);
      }
    }
    // The page takes 2.5 seconds from one form to the other. On the way no arm goes into the body, and nothing jumps.
    const { foreL, foreR, solid } = parts;
    const count = 25;
    let previous = at(hold.startFrame, { good: 1 });
    for (let step = 1; step <= count; step++) {
      const t = step / count;
      const weight = t * t * (3 - 2 * t);
      const now = at(hold.startFrame, step === count ? { wrong: 1 } : { good: 1 - weight, wrong: weight });
      note("the change to the wrong form is too fast, in metres per second", (farthest(previous, now) * count) / 2.5, LIMITS.speed, hold.startFrame);
      note("a hand or forearm goes into the body in the change to the wrong form", Math.max(deep(skin, foreL, solid, LIMITS.inside.arms), deep(skin, foreR, solid, LIMITS.inside.arms)), LIMITS.inside.arms, hold.startFrame);
      if (step < count) checkStrap(hold.startFrame, " in the change to the wrong form");
      previous = now;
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

/** The farthest that any point moved, or any of `only`. */
function farthest(a: Float32Array, b: Float32Array, only?: number[]): number {
  let most = 0;
  const look = (i: number) => (most = Math.max(most, (a[i]! - b[i]!) ** 2 + (a[i + 1]! - b[i + 1]!) ** 2 + (a[i + 2]! - b[i + 2]!) ** 2));
  if (only) for (const v of only) look(3 * v);
  else for (let i = 0; i < a.length; i += 3) look(i);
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
