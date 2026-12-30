import { describe, expect, it } from "vitest";
import { setSuspended } from "../progress/progress";
import { EMPTY, type ProgressData, type SrsCard } from "../progress/schema";
import { newCard } from "../progress/scheduler";
import { buildQueue, rateCurrent, startSession, type Deck } from "./session";

const NOW = new Date(2026, 4, 10, 12);
const settings = { newPerDay: 5, maxPerSession: 40 };
const starter = ["s1", "s2", "s3", "s4", "s5", "s6"];
const content = { starter, poseIds: ["p1", "s6", "s5", "p2", "s4", "s3", "s2", "s1", "p3"] };
const card = (poseId: string, state: SrsCard["state"], dueInHours: number): SrsCard => ({
  ...newCard(poseId, NOW), state, dueAt: new Date(NOW.getTime() + dueInHours * 3_600_000).toISOString(),
});
const queue = (deck: Deck, data: Partial<ProgressData> = {}, change = {}) =>
  buildQueue(deck, { ...EMPTY, ...data }, content, { ...settings, ...change }, NOW);

describe("the queue", () => {
  it("has learning cards, then reviews, then new poses", () => {
    const cards = [
      card("p1", "review", -50), card("s1", "learning", -1), card("p2", "review", -80), card("s2", "relearning", -2),
      card("s3", "review", 5), card("s4", "learning", 1),
    ];
    expect(queue("due", { cards })).toEqual(["s2", "s1", "p2", "p1", "s5", "s6"]);
    expect(queue("starter", { cards })).toEqual(["s2", "s1", "s5", "s6"]);
    expect(queue("new", { cards })).toEqual(["s5", "s6", "p3"]);
    expect(queue("all", { cards })).toEqual(["s2", "s1", "p2", "p1", "s5", "s6", "p3"]);
  });
  it("introduces the starter set in learning order, then the others in Wanda's order", () => {
    expect(queue("due")).toEqual(["s1", "s2", "s3", "s4", "s5"]);
    expect(queue("due", { cards: starter.map((id) => card(id, "review", 24)) })).toEqual(["p1", "p2", "p3"]);
  });
  it("counts the new poses of today only", () => {
    const stats = (date: string) => [{ date, reviews: 9, newIntroduced: 3, sessionsCompleted: 0 }];
    expect(queue("new", { dailyStats: stats("2026-05-10") })).toEqual(["s1", "s2"]);
    expect(queue("new", { dailyStats: stats("2026-05-09") })).toHaveLength(5);
    expect(queue("new", {}, { newPerDay: 0 })).toEqual([]);
  });
  it("skips suspended poses and stops at the session limit", () => {
    const data = setSuspended({ ...EMPTY, cards: [card("p1", "review", -5)] }, "p1", true, NOW);
    expect(queue("due", setSuspended(data, "s1", true, NOW))).toEqual(["s2", "s3", "s4", "s5", "s6"]);
    expect(queue("all", { cards: [card("p1", "review", -5)] }, { maxPerSession: 3 })).toEqual(["p1", "s1", "s2"]);
  });
});

describe("a session", () => {
  it("brings a card back after Again, and ends when every card has another rating", () => {
    let session = rateCurrent(startSession(["a", "b"]), "again", NOW, 0);
    expect(session).toMatchObject({ queue: ["b", "a"], done: 0, end: null, flipped: false });
    session = rateCurrent(session, "good", NOW, 0);
    expect(session).toMatchObject({ queue: ["a"], done: 1, end: null, undo: { rating: { completesSession: false } } });
    session = rateCurrent(session, "hard", NOW, 0);
    expect(session).toMatchObject({ queue: [], done: 2, total: 2, end: "complete", reviewed: ["a", "b"] });
    expect(session.grades).toEqual({ again: 1, hard: 1, good: 1, easy: 0 });
    expect(session.undo).toMatchObject({ rating: { poseId: "a", completesSession: true } });
  });
  it("can go back one rating, not two", () => {
    const flipped = { ...startSession(["a", "b"]), flipped: true };
    const first = rateCurrent(flipped, "again", NOW, 0);
    expect(first.undo!.session).toEqual(flipped);
    const second = rateCurrent({ ...first, flipped: true }, "good", NOW, 0);
    expect(second.undo!.session).toEqual({ ...first, flipped: true, undo: null });
  });
});
