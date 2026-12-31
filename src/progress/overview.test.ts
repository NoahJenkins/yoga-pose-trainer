import { afterEach, describe, expect, it } from "vitest";
import type { Pose } from "../content/schema";
import { localDate, mondayOf } from "./dates";
import { calendar, countPracticed, masteryRows, type Sort } from "./overview";
import { addPractice, countPoses, hasProgress, masteryPercent, rate, setSuspended, streaks, type Mastery } from "./progress";
import { EMPTY, type DailyStats, type ProgressData, type SrsCard } from "./schema";
import { newCard } from "./scheduler";

const now = new Date(2026, 4, 14, 12); // a Thursday
const inDays = (days: number) => new Date(2026, 4, 14 + days).toISOString();
const card = (poseId: string, change: Partial<SrsCard>): SrsCard => ({ ...newCard(poseId, now), ...change });
const day = (date: string, reviews: number): DailyStats => ({
  date, reviews, newIntroduced: 0, sessionsCompleted: 0, practiced: true,
});
const logged = (id: string, date: string) => ({ id, date, kind: "pose" as const });
const data: ProgressData = {
  ...EMPTY,
  cards: [
    card("b", { state: "review", intervalDays: 30, dueAt: inDays(12) }),
    card("a", { state: "review", intervalDays: 10, dueAt: inDays(-1) }),
    card("d", { state: "learning", dueAt: inDays(-2) }),
    card("c", { state: "review", intervalDays: 21, dueAt: inDays(-9), suspended: true }),
    // A new pose that was only suspended, and a pose that this site does not have.
    card("e", { suspended: true }),
    card("gone", { state: "review", intervalDays: 30, dueAt: inDays(-1) }),
  ],
};

it("the mastery bar follows the interval of a review", () => {
  expect(masteryPercent(card("a", {}))).toBe(0);
  expect(masteryPercent(card("a", { state: "learning" }))).toBe(10);
  expect(masteryPercent(card("a", { state: "relearning", intervalDays: 30 }))).toBe(10);
  expect([1, 7, 14, 21, 90].map((intervalDays) => masteryPercent(card("a", { state: "review", intervalDays })))).toEqual([
    5, 33, 67, 100, 100,
  ]);
});

it("counts due, new, learned, and mastered poses of this site", () => {
  expect(countPoses(data, ["a", "b", "c", "d", "e", "f"], now)).toEqual({
    due: 2, new: 2, learning: 1, learned: 1, mastered: 2,
  });
});

it("copes with a backup that has very many cards", () => {
  const cards = Array.from({ length: 120_000 }, (_, i) => card(`unknown-${i}`, {}));
  const ids = cards.map(({ poseId }) => poseId);
  const start = performance.now();
  expect(countPoses({ ...EMPTY, cards }, ids, now).new).toBe(120_000);
  // Looking through all cards for each pose took half a minute.
  expect(performance.now() - start).toBeLessThan(3000);
});

it("lists poses by what is due, by name, and by mastery, and filters by state", () => {
  const poses = ["f", "e", "d", "c", "b", "a"].map((id) => ({ id, name: id.toUpperCase() }) as Pose);
  const ids = (sort: Sort, state?: Mastery) => masteryRows(poses, data, { sort, state }, now).map(({ pose }) => pose.id).join("");
  // Due ones, the longest wait first; then the next one; then the suspended one; then new ones in Wanda's order.
  expect(ids("due")).toBe("dabcfe");
  expect(ids("name")).toBe("abcdef");
  expect(ids("mastery")).toBe("cbadfe");
  expect(ids("due", "mastered")).toBe("bc");
  expect(ids("due", "new")).toBe("fe");
});

describe("the calendar", () => {
  it("has whole weeks from Monday, up to the current one", () => {
    expect(["2026-05-11", "2026-05-14", "2026-05-17"].map(mondayOf)).toEqual(Array(3).fill("2026-05-11"));
    const weeks = calendar([], 26, now);
    expect(weeks).toHaveLength(26);
    expect(weeks.every((week) => week.length === 7)).toBe(true);
    expect(weeks[0]![0]!.date).toBe("2025-11-17");
    expect(weeks.at(-1)!.map(({ date, isFuture }) => [date.slice(8), isFuture])).toEqual([
      ["11", false], ["12", false], ["13", false], ["14", false], ["15", true], ["16", true], ["17", true],
    ]);
  });

  it("has five levels, and logged practice alone is the first one", () => {
    const reviews = [0, 1, 4, 5, 9, 10, 19, 20, 300];
    const stats = reviews.map((count, i) => day(`2026-05-0${i + 1}`, count));
    const days = calendar(stats, 3, now).flat();
    expect(days.filter(({ practiced }) => practiced).map(({ level }) => level)).toEqual([1, 1, 1, 2, 2, 3, 3, 4, 4]);
    expect(days.filter(({ practiced }) => !practiced).every(({ level }) => level === 0)).toBe(true);
    expect(countPracticed(calendar(stats, 3, now))).toBe(9);
    expect(countPracticed(calendar(stats, 1, now))).toBe(0);
  });
});

describe("logged practice", () => {
  it("alone makes a streak, once for each day", () => {
    const twice = addPractice(addPractice(EMPTY, logged("1", "2026-05-14")), logged("2", "2026-05-14"));
    expect(hasProgress(twice)).toBe(true);
    expect(streaks(twice.dailyStats, now)).toEqual({ current: 1, longest: 1 });
    expect(twice.cards).toEqual([]);
  });

  it("and flash cards on the same day are one day, and on the next day two", () => {
    const rating = {
      poseId: "a", grade: "good", at: now.toISOString(), elapsedMs: 1, sessionId: "s", practiceId: "p", completesSession: false,
    } as const;
    const same = rate(addPractice(EMPTY, logged("1", localDate(now))), rating);
    expect(streaks(same.dailyStats, now).current).toBe(1);
    expect(streaks(addPractice(same, logged("2", "2026-05-13")).dailyStats, now)).toEqual({ current: 2, longest: 2 });
  });
});

it("without practice there is nothing to show, also when a new pose was suspended", () => {
  expect(hasProgress(EMPTY)).toBe(false);
  expect(hasProgress(setSuspended(EMPTY, "a", true, now))).toBe(false);
});

describe("days are local", () => {
  const { TZ } = process.env;
  afterEach(() => {
    if (TZ === undefined) delete process.env.TZ;
    else process.env.TZ = TZ;
  });

  it.each([
    ["Pacific/Auckland", "2026-05-15"],
    ["America/Los_Angeles", "2026-05-14"],
  ])("in %s", (zone, date) => {
    process.env.TZ = zone;
    // 23:30 in Los Angeles, and the evening of the next day in Auckland.
    const moment = new Date("2026-05-15T06:30:00Z");
    expect(localDate(moment)).toBe(date);
    expect(streaks([day(date, 1)], moment).current).toBe(1);
    expect(calendar([day(date, 1)], 1, moment).flat().find(({ practiced }) => practiced)?.date).toBe(date);
  });

  it("practice from a time zone further ahead counts nowhere until its day starts here, and then everywhere", () => {
    process.env.TZ = "America/Los_Angeles";
    const stats = [day("2026-05-14", 2), day("2026-05-15", 3)];
    const show = (moment: Date) => ({
      ...streaks(stats, moment),
      days: calendar(stats, 26, moment).flat().filter(({ level }) => level > 0).map(({ date }) => date),
      count: countPracticed(calendar(stats, 26, moment)),
    });
    expect(show(new Date("2026-05-15T00:30:00Z"))).toEqual({ current: 1, longest: 1, days: ["2026-05-14"], count: 1 });
    expect(show(new Date("2026-05-15T07:30:00Z"))).toEqual({
      current: 2, longest: 2, days: ["2026-05-14", "2026-05-15"], count: 2,
    });
  });

  it("when the clocks change", () => {
    process.env.TZ = "America/New_York";
    const stats = ["2026-03-07", "2026-03-08", "2026-03-09"].map((date) => day(date, 1));
    expect(streaks(stats, new Date(2026, 2, 9, 0, 30)).current).toBe(3);
    expect(new Set(calendar(stats, 26, new Date(2026, 2, 9)).flat().map(({ date }) => date)).size).toBe(182);
  });
});
