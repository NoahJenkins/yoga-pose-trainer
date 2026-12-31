import { expect, it } from "vitest";
import mediaFile from "../../content/media.json";
import posesMd from "../../content/poses.md?raw";
import { finished } from "../../fixtures/finished";
import { buildContent } from "../content/source";
import { ALIASES, filterPoses, type Filters } from "./search";

// With every pose finished, so that a draft does not fail these tests.
const { poses } = buildContent(finished(posesMd), mediaFile);
const find = (filters: Partial<Filters>) => filterPoses(poses, { query: "", ...filters }).map(({ id }) => id);

it.each([
  ["Tree Pose", "tree-pose"],
  ["  TREE ", "tree-pose"],
  ["downward dog", "downward-facing-dog"],
  ["childs pose", "childs-pose"],
  ["child’s", "childs-pose"],
  ["Vṛkṣāsana", "tree-pose"],
  ["vrksasana", "tree-pose"],
  ["cat cow", "cat-cow"],
  ["Uttana Shishosana", "puppy-pose"],
  ["bidalasana", "cat-cow"],
  ["Cakravākāsana", "cat-cow"],
  ["supta kapotasana", "reclined-figure-four"],
])("finds %s", (query, id) => {
  expect(find({ query })).toEqual([id]);
});

it("combines the filters", () => {
  expect(find({})).toHaveLength(poses.length);
  expect(find({ difficulty: 3 })).toEqual(["garland-pose"]);
  expect(find({ category: "twist", query: "supine" })).toEqual(["supine-twist"]);
  expect(find({ query: "surfing" })).toEqual([]);
});

it("uses only aliases from Wanda's naming notes", () => {
  const notes = posesMd.split("Naming notes:")[1]!.split("**Status:**")[0]!;
  for (const name of Object.values(ALIASES).flat()) expect(notes).toContain(name);
  expect(poses.map(({ id }) => id)).toEqual(expect.arrayContaining(Object.keys(ALIASES)));
});
