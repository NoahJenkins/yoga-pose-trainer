import type { Pose } from "../content/schema";

/** docs/design/ux.md §11.1 */
export const DIFFICULTY_LABELS: Record<Pose["difficulty"], string> = {
  1: "1 · Foundational",
  2: "2 · Beginner",
  3: "3 · Optional progression — learn the easier pose first",
};

export const DIFFICULTY_NOTE =
  "All levels are optional. Use modifications or skip any pose. Difficulty does not indicate medical clearance.";

/** Short badge texts. Wanda's full wording for each flag comes from safety.json, in the Caution flags section. */
export const CAUTION_BADGES: Record<Pose["cautionFlags"][number], string> = {
  "head-below-heart": "Heart and blood pressure: head below heart",
  "arms-overhead": "Heart and blood pressure: arms overhead",
  "mild-inversion": "Heart and blood pressure: mild inversion",
  "prone-pregnancy": "Pregnancy: lying on the stomach",
  "supine-pregnancy": "Pregnancy: lying on the back",
  "pregnancy-modify": "Pregnancy: modify",
  "knee-load": "Knee load",
  "wrist-load": "Wrist load",
  "shoulder-load": "Shoulder load",
  "hip-load": "Hip load",
  backbend: "Backbend",
  twist: "Twist",
  balance: "Balance",
};

/** "hip-opener" → "Hip opener" */
export const categoryLabel = (category: Pose["categories"][number]) =>
  category.charAt(0).toUpperCase() + category.slice(1).replaceAll("-", " ");
