import { describe, expect, it } from "vitest";
import { relativeTime } from "./dates";
import {
  addPractice, mastery, mergeProgress, nextReview, rate, replaceProgress, reset, setSuspended, streaks, toExport, undoRating,
  type Rating,
} from "./progress";
import { EMPTY, exportSchema, settingsSchema, type DailyStats, type ProgressData } from "./schema";
import { newCard } from "./scheduler";

const at = (day: number, hour = 12) => new Date(2026, 4, day, hour);
let count = 0;
const rating = (poseId: string, grade: Rating["grade"], when: Date, completesSession = false): Rating => ({
  poseId, grade, at: when.toISOString(), elapsedMs: 900, sessionId: "s", practiceId: `study-${++count}`, completesSession,
});
const ratings = (...all: Rating[]) => all.reduce(rate, EMPTY);
const day = (date: string, values: Partial<DailyStats> = {}): DailyStats => ({
  date, reviews: 0, newIntroduced: 0, sessionsCompleted: 0, ...values,
});
/** The stores have no order. */
const sorted = (data: ProgressData) => ({
  ...data,
  cards: [...data.cards].sort((a, b) => a.poseId.localeCompare(b.poseId)),
  dailyStats: [...data.dailyStats].sort((a, b) => a.date.localeCompare(b.date)),
});

describe("a rating", () => {
  it("updates the card, the review log, the day, and the practice log", () => {
    const first = rating("tree-pose", "good", at(10));
    const data = ratings(first, rating("tree-pose", "good", at(10, 13), true));
    expect(data.cards).toMatchObject([{ poseId: "tree-pose", state: "review", intervalDays: 1, reps: 2 }]);
    expect(data.reviewLog).toMatchObject([
      { id: 1, grade: "good", prevState: "new", nextState: "learning", sessionId: "s", elapsedMs: 900 },
      { id: 2, prevState: "learning", nextState: "review", nextIntervalDays: 1 },
    ]);
    expect(data.dailyStats).toEqual([
      { date: "2026-05-10", reviews: 2, newIntroduced: 1, sessionsCompleted: 1, practiced: true },
    ]);
    expect(data.practiceLog[0]).toEqual({ id: first.practiceId, date: "2026-05-10", kind: "study", reviewLogId: 1 });
  });
});

describe("undo", () => {
  const pose = { id: "pose-1", date: "2026-05-10", kind: "pose" } as const;

  it.each([
    ["the very first rating", EMPTY],
    ["a rating after others", ratings(rating("tree-pose", "good", at(9)), rating("easy-pose", "easy", at(10, 8)))],
    ["a rating after logged practice", addPractice(EMPTY, pose)],
  ])("restores everything before %s", (_, before) => {
    for (const grade of ["again", "easy"] as const) {
      const last = rating("tree-pose", grade, at(10), true);
      expect(sorted(undoRating(rate(before, last), last, before))).toEqual(sorted(before));
    }
  });

  it("changes nothing the second time", () => {
    const last = rating("tree-pose", "good", at(10));
    const undone = undoRating(rate(EMPTY, last), last, EMPTY);
    expect(undoRating(undone, last, EMPTY)).toBe(undone);
  });

  it("keeps practice that was logged, and a card that was suspended, after the rating", () => {
    const last = rating("tree-pose", "good", at(10));
    const later = setSuspended(addPractice(rate(EMPTY, last), pose), "tree-pose", true, at(10));
    const undone = undoRating(later, last, EMPTY);
    expect(undone.practiceLog).toEqual([pose]);
    expect(undone.dailyStats).toEqual([day("2026-05-10", { practiced: true })]);
    expect(undone.reviewLog).toEqual([]);
    expect(undone.cards).toMatchObject([{ state: "new", reps: 0, suspended: true }]);
  });
});

it("suspending keeps the schedule, and resuming brings it back", () => {
  const data = ratings(rating("tree-pose", "easy", at(1)));
  const suspended = setSuspended(data, "tree-pose", true, at(2));
  expect(suspended.cards).toEqual([{ ...data.cards[0], suspended: true }]);
  expect(nextReview(suspended.cards, at(2))).toBeNull();
  expect(setSuspended(suspended, "tree-pose", false, at(2))).toEqual(data);
});

describe("backups", () => {
  const meta = { onboardedAt: at(1).toISOString(), disclaimerVersion: 1, disclaimerAcceptedAt: at(1).toISOString() };
  const shared = rating("tree-pose", "easy", at(1));
  const local: ProgressData = { ...ratings(shared, rating("tree-pose", "good", at(5)), rating("cat-cow", "good", at(5))), meta };
  const other = addPractice(
    ratings(rating("savasana", "good", at(1, 9)), shared, rating("cat-cow", "easy", at(8)), rating("tree-pose", "again", at(3))),
    { id: "pose-9", date: "2026-05-09", kind: "pose" },
  );

  it("survive a round trip through JSON", () => {
    const settings = settingsSchema.parse({});
    const file = exportSchema.parse(JSON.parse(JSON.stringify(toExport(local, settings, at(9)))));
    expect(file).toMatchObject({ app: "yoga-pose-trainer", schemaVersion: 1, settings, meta });
    expect(sorted(replaceProgress({ ...EMPTY, meta }, file))).toEqual(sorted(local));
  });

  it("merge: the later review wins, and both logs join without doubles", () => {
    const merged = mergeProgress(local, other);
    const card = (data: ProgressData, id: string) => data.cards.find(({ poseId }) => poseId === id);
    expect(merged.cards).toHaveLength(3);
    expect(card(merged, "tree-pose")).toEqual(card(local, "tree-pose"));
    expect(card(merged, "cat-cow")).toEqual(card(other, "cat-cow"));
    expect(card(merged, "savasana")).toEqual(card(other, "savasana"));

    // The shared rating is there once, and every rating has its own number.
    expect(merged.reviewLog).toHaveLength(6);
    expect(new Set(merged.reviewLog.map(({ id }) => id)).size).toBe(6);
    expect(merged.practiceLog).toHaveLength(7);
    for (const { id, reviewLogId } of merged.practiceLog) {
      if (id === "pose-9") continue;
      const source = [local, other].find((data) => data.practiceLog.some((entry) => entry.id === id))!;
      const oldId = source.practiceLog.find((entry) => entry.id === id)!.reviewLogId;
      const { reviewedAt } = source.reviewLog.find((entry) => entry.id === oldId)!;
      expect(merged.reviewLog.find((entry) => entry.id === reviewLogId)!.reviewedAt).toBe(reviewedAt);
    }

    expect(sorted(merged).dailyStats).toMatchObject([
      { date: "2026-05-01", reviews: 2, newIntroduced: 2, practiced: true },
      { date: "2026-05-03", reviews: 1, practiced: true },
      { date: "2026-05-05", reviews: 2, practiced: true },
      { date: "2026-05-08", reviews: 1, practiced: true },
      { date: "2026-05-09", reviews: 0, practiced: true },
    ]);
  });

  it("merge: twice is the same as once", () => {
    const once = mergeProgress(local, other);
    expect(sorted(mergeProgress(once, other))).toEqual(sorted(once));
  });

  it("merge: keeps practiced days that only the daily stats know", () => {
    const merged = mergeProgress(local, { ...EMPTY, dailyStats: [day("2026-04-01", { practiced: true, sessionsCompleted: 2 })] });
    expect(merged.dailyStats).toContainEqual(day("2026-04-01", { practiced: true, sessionsCompleted: 2 }));
  });

  it("never bring another device's acknowledgement along", () => {
    const from = { ...other, meta };
    expect(mergeProgress(EMPTY, from).meta).toEqual({ onboardedAt: meta.onboardedAt });
    expect(replaceProgress(EMPTY, from).meta).toEqual({ onboardedAt: meta.onboardedAt });
    expect(replaceProgress(local, { ...other, meta: { disclaimerVersion: 0 } }).meta).toEqual({
      disclaimerVersion: 1, disclaimerAcceptedAt: meta.disclaimerAcceptedAt,
    });
  });

  it("replace: only the backup stays", () => {
    const replaced = replaceProgress(local, other);
    expect(sorted(replaced)).toMatchObject({ ...sorted(other), meta: { disclaimerVersion: 1 } });
  });

  it("without a practice log count the days with reviews", () => {
    const old: Partial<ReturnType<typeof toExport>> = toExport(ratings(shared), settingsSchema.parse({}), at(9));
    delete old.practiceLog;
    delete old.dailyStats![0]!.practiced;
    const { practiceLog, dailyStats } = replaceProgress(EMPTY, exportSchema.parse(old));
    expect(practiceLog).toEqual([]);
    expect(streaks(dailyStats, at(1)).current).toBe(1);
  });

  it.each([
    ["another app", { app: "other" }],
    ["another version", { schemaVersion: 2 }],
    ["a broken card", { cards: [{ poseId: "tree-pose" }] }],
    ["a broken date", { dailyStats: [day("yesterday")] }],
    ["no review log", { reviewLog: undefined }],
  ])("are refused with %s", (_, change) => {
    const file = { ...toExport(local, settingsSchema.parse({}), at(9)), ...change };
    expect(exportSchema.safeParse(file).success).toBe(false);
  });

  it("reset keeps only the acknowledgement", () => {
    expect(reset(local)).toEqual({ ...EMPTY, meta: { disclaimerVersion: 1, disclaimerAcceptedAt: meta.disclaimerAcceptedAt } });
    expect(reset(EMPTY)).toEqual(EMPTY);
  });
});

it("streaks count each practiced day once, and today only when there was practice", () => {
  const days = ["2026-04-28", "2026-04-29", "2026-04-30", "2026-05-01", "2026-05-08", "2026-05-09"];
  const stats = days.map((date) => day(date, { practiced: true }));
  expect(streaks(stats, at(9))).toEqual({ current: 2, longest: 4 });
  expect(streaks(stats, at(10))).toEqual({ current: 2, longest: 4 });
  expect(streaks(stats, at(11))).toEqual({ current: 0, longest: 4 });
  expect(streaks([], at(9))).toEqual({ current: 0, longest: 0 });
  expect(streaks([day("2026-05-09")], at(9)).current).toBe(0);
});

it("mastery follows the interval", () => {
  const card = newCard("tree-pose", at(1));
  expect(mastery(card)).toBe("new");
  expect(mastery({ ...card, state: "learning" })).toBe("learning");
  expect(mastery({ ...card, state: "relearning", intervalDays: 30 })).toBe("learning");
  const levels = [6, 7, 20, 21].map((intervalDays) => mastery({ ...card, state: "review", intervalDays }));
  expect(levels).toEqual(["learning", "learned", "learned", "mastered"]);
});

it("names the next review", () => {
  const { cards } = ratings(rating("tree-pose", "good", at(1)), rating("cat-cow", "easy", at(1)));
  expect(nextReview(cards, at(1))).toEqual({ at: new Date(2026, 4, 1, 12, 10), count: 1 });
  const text = (to: Date) => relativeTime(to, at(1));
  expect([at(1, 11), new Date(2026, 4, 1, 12, 10), at(1, 20), at(2, 0), at(7, 0)].map(text)).toEqual([
    "now", "in 10 minutes", "later today", "tomorrow", "in 6 days",
  ]);
});
