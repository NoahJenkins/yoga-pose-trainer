import { describe, expect, it } from "vitest";
import { localDate } from "./dates";
import { GRADES, type Grade, type SrsCard } from "./schema";
import { newCard, preview, sm2 } from "./scheduler";

const NOW = new Date(2026, 4, 10, 15, 30);
const card = (values: Partial<SrsCard>): SrsCard => ({ ...newCard("tree-pose", NOW), ...values });
const minutes = (result: SrsCard) => (Date.parse(result.dueAt) - NOW.getTime()) / 60_000;

describe("learning steps", () => {
  // from state and step, rating, to state and step, minutes
  it.each([
    ["new", 0, "again", 0, 1],
    ["new", 0, "hard", 0, 1],
    ["new", 0, "good", 1, 10],
    ["learning", 0, "again", 0, 1],
    ["learning", 0, "hard", 0, 1],
    ["learning", 0, "good", 1, 10],
    ["learning", 1, "again", 0, 1],
    ["learning", 1, "hard", 1, 10],
  ] as const)("%s step %i, %s: step %i in %i min", (state, stepIndex, grade, nextStep, due) => {
    const result = sm2.schedule(card({ state, stepIndex }), grade, NOW);
    expect(result).toMatchObject({ state: "learning", stepIndex: nextStep, intervalDays: 0, ease: 2.5, reps: 1, lapses: 0 });
    expect(minutes(result)).toBe(due);
  });

  it.each([
    ["learning", 1, "good", 1],
    ["learning", 1, "easy", 4],
    ["learning", 0, "easy", 4],
    ["new", 0, "easy", 4],
  ] as const)("%s step %i, %s: review in %i days", (state, stepIndex, grade, days) => {
    const result = sm2.schedule(card({ state, stepIndex }), grade, NOW);
    expect(result).toMatchObject({ state: "review", stepIndex: 0, intervalDays: days, ease: 2.5 });
    expect(new Date(result.dueAt)).toEqual(new Date(2026, 4, 10 + days));
  });
});

describe("reviews", () => {
  it.each([
    [10, 2.5, "hard", 12, 2.35],
    [10, 2.5, "good", 25, 2.5],
    [10, 2.5, "easy", 33, 2.65], // 10 × 2.5 × 1.3 = 32.5
    [1, 2.5, "hard", 2, 2.35], // at least one day more
    [1, 1.3, "good", 2, 1.3],
    [2, 1.35, "hard", 3, 1.3], // the lowest ease
    [300, 2.5, "good", 365, 2.5],
    [365, 2.5, "easy", 365, 2.65],
  ] as const)("%i days at ease %f, %s: %i days at ease %f", (intervalDays, ease, grade, days, nextEase) => {
    const result = sm2.schedule(card({ state: "review", intervalDays, ease, lapses: 1 }), grade, NOW);
    expect(result).toMatchObject({ state: "review", intervalDays: days, ease: nextEase, lapses: 1 });
    expect(localDate(new Date(result.dueAt))).toBe(localDate(new Date(2026, 4, 10 + days)));
  });

  it.each([
    [10, 2.5, 5, 2.3],
    [5, 1.4, 3, 1.3],
    [1, 2.5, 1, 2.3],
  ])("a lapse from %i days at ease %f relearns, then continues with %i days at ease %f", (days, ease, after, nextEase) => {
    const lapsed = sm2.schedule(card({ state: "review", intervalDays: days, ease }), "again", NOW);
    expect(lapsed).toMatchObject({ state: "relearning", stepIndex: 0, lapses: 1, ease: nextEase, intervalDays: after });
    expect(minutes(lapsed)).toBe(10);

    for (const grade of ["again", "hard"] as const) {
      const repeated = sm2.schedule(lapsed, grade, NOW);
      expect(repeated).toMatchObject({ state: "relearning", stepIndex: 0, lapses: 1, ease: nextEase, intervalDays: after });
      expect(minutes(repeated)).toBe(10);
    }
    expect(sm2.schedule(lapsed, "good", NOW)).toMatchObject({ state: "review", intervalDays: after, ease: nextEase });
    expect(sm2.schedule(lapsed, "easy", NOW)).toMatchObject({ state: "review", intervalDays: after + 1, ease: nextEase });
  });
});

it("remembers when a card was introduced and last reviewed, and leaves its input alone", () => {
  const before = card({ state: "review", intervalDays: 3, reps: 4, introducedAt: "2026-01-01T00:00:00.000Z" });
  const copy = structuredClone(before);
  expect(sm2.schedule(before, "good", NOW)).toMatchObject({
    reps: 5, introducedAt: "2026-01-01T00:00:00.000Z", lastReviewedAt: NOW.toISOString(),
  });
  expect(before).toEqual(copy);
  expect(sm2.schedule(card({}), "good", NOW).introducedAt).toBe(NOW.toISOString());
});

describe("interval previews", () => {
  const short = (from: Partial<SrsCard>) => {
    const intervals = preview(sm2, card(from), NOW);
    return GRADES.map((grade: Grade) => intervals[grade].short);
  };
  it("match what each rating schedules", () => {
    expect(short({})).toEqual(["1 min", "1 min", "10 min", "4 d"]);
    expect(short({ state: "learning", stepIndex: 1 })).toEqual(["1 min", "10 min", "1 d", "4 d"]);
    expect(short({ state: "relearning", intervalDays: 5 })).toEqual(["10 min", "10 min", "5 d", "6 d"]);
    expect(short({ state: "review", intervalDays: 10 })).toEqual(["10 min", "12 d", "4 wk", "5 wk"]);
    expect(short({ state: "review", intervalDays: 50 })).toEqual(["10 min", "2 mo", "4 mo", "5 mo"]);
  });
  it("change from days to weeks at 21 and to months at 60", () => {
    expect(short({ state: "relearning", intervalDays: 20 }).slice(2)).toEqual(["20 d", "3 wk"]);
    expect(short({ state: "relearning", intervalDays: 59 }).slice(2)).toEqual(["8 wk", "2 mo"]);
  });
  it("have words for screen readers", () => {
    const { again, good, easy } = preview(sm2, card({ state: "learning", stepIndex: 1 }), NOW);
    expect([again.long, good.long, easy.long]).toEqual(["1 minute", "1 day", "4 days"]);
  });
});
