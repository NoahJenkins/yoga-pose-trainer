import type { Pose } from "../content/schema";

/** Other names from the naming notes in content/poses.md §3. A test checks that Wanda's text still has them. */
export const ALIASES: Record<string, string[]> = {
  "puppy-pose": ["Uttana Shishosana"],
  "cat-cow": ["Biḍālāsana", "Cakravākāsana"],
  "reclined-figure-four": ["Supta Kapotāsana"],
};

/** Lowercase, without diacritics or apostrophes, and with spaces for other punctuation. */
const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\p{M}'’]/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/** Every word of the query must be in one of the pose's names, so "downward dog" finds Downward-Facing Dog. */
function matchesQuery(pose: Pose, query: string) {
  const names = plain([pose.name, pose.sanskritName, pose.sanskritSimple, ...(ALIASES[pose.id] ?? [])].join(" "));
  return plain(query)
    .split(" ")
    .every((word) => names.includes(word));
}

export interface Filters {
  query: string;
  difficulty?: Pose["difficulty"];
  category?: Pose["categories"][number];
}

export function filterPoses(poses: Pose[], { query, difficulty, category }: Filters) {
  return poses.filter(
    (pose) =>
      (!difficulty || pose.difficulty === difficulty) &&
      (!category || pose.categories.includes(category)) &&
      matchesQuery(pose, query),
  );
}
