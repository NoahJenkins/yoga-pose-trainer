import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { rate, undoRating, type Rating } from "./progress/progress";
import { EMPTY } from "./progress/schema";

// Node has no IndexedDB, so this is a browser without it. e2e/study.spec.ts has the tests with IndexedDB.

let saved: Map<string, string>;
let full: boolean;
beforeEach(() => {
  saved = new Map();
  full = false;
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (full) throw new Error("full");
      saved.set(key, value);
    },
    removeItem: (key: string) => saved.delete(key),
  });
});
afterEach(() => vi.unstubAllGlobals());

/** A new visit. */
async function visit() {
  vi.resetModules();
  return import("./storage");
}
const rating: Rating = {
  poseId: "tree-pose", grade: "good", at: new Date(2026, 4, 10, 12).toISOString(), elapsedMs: 5, sessionId: "s",
  practiceId: "p", completesSession: true,
};

it("saves everything in localStorage without IndexedDB", async () => {
  const first = await visit();
  expect(await first.loadProgress()).toEqual(EMPTY);
  await first.writeMeta({ disclaimerVersion: 1 });
  expect(await first.updateProgress((data) => rate(data, rating))).toBe(true);
  expect(await first.logPosePractice()).toBe(true);

  const { loadProgress, updateProgress } = await visit();
  const data = await loadProgress();
  expect(data.meta).toEqual({ disclaimerVersion: 1 });
  expect(data.cards).toMatchObject([{ poseId: "tree-pose", state: "learning" }]);
  expect(data.reviewLog).toHaveLength(1);
  expect(data.practiceLog).toMatchObject([{ kind: "study", reviewLogId: 1 }, { kind: "pose" }]);
  expect(data.dailyStats.length).toBeGreaterThan(0);

  await updateProgress((data) => undoRating(data, rating, EMPTY));
  const after = await (await visit()).loadProgress();
  expect(after).toMatchObject({ cards: [], reviewLog: [], practiceLog: [{ kind: "pose" }] });
});

it("reads what earlier versions saved there", async () => {
  const practiceLog = [{ id: "a", date: "2026-05-01", kind: "pose" }];
  saved.set("ypt.fallback", JSON.stringify({ meta: { disclaimerVersion: 1 }, practiceLog }));
  expect(await (await visit()).loadProgress()).toEqual({ ...EMPTY, meta: { disclaimerVersion: 1 }, practiceLog });
});

it("keeps progress for this visit when nothing can be saved", async () => {
  full = true;
  const { loadProgress, updateProgress } = await visit();
  expect(await updateProgress((data) => rate(data, rating))).toBe(false);
  expect((await loadProgress()).cards).toHaveLength(1);
  expect(await (await visit()).loadProgress()).toEqual(EMPTY);
});

it("saves an answer later when it could not be saved at first", async () => {
  const { updateProgress } = await visit();
  await updateProgress((data) => rate(data, rating));
  full = true;
  expect(await updateProgress((data) => rate(data, { ...rating, poseId: "cat-cow", practiceId: "q" }))).toBe(false);
  full = false;
  expect(await updateProgress((data) => rate(data, { ...rating, poseId: "savasana", practiceId: "r" }))).toBe(true);
  const data = await (await visit()).loadProgress();
  expect(data.cards.map(({ poseId }) => poseId)).toEqual(["tree-pose", "cat-cow", "savasana"]);
});
