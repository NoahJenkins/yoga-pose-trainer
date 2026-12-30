import { startOfDay } from "./dates";
import { GRADES, type Grade, type SrsCard } from "./schema";

/** Decides when a card comes back. Another algorithm, such as FSRS, can replace SM-2 behind this. */
export interface Scheduler {
  /** The card after a rating. It does not change the card it gets. */
  schedule(card: SrsCard, grade: Grade, now: Date): SrsCard;
}

const LEARNING_STEPS = [1, 10]; // minutes
const RELEARNING_STEPS = [10];
const GRADUATING_DAYS = 1;
const EASY_DAYS = 4;
const STARTING_EASE = 2.5;
const MIN_EASE = 1.3;
const MAX_DAYS = 365;

export const newCard = (poseId: string, now: Date): SrsCard => ({
  poseId,
  state: "new",
  stepIndex: 0,
  ease: STARTING_EASE,
  intervalDays: 0,
  dueAt: now.toISOString(),
  reps: 0,
  lapses: 0,
  suspended: false,
});

/** docs/design/ux.md §15.3 */
export const sm2: Scheduler = {
  schedule(card, grade, now) {
    const rated: SrsCard = {
      ...card,
      reps: card.reps + 1,
      lastReviewedAt: now.toISOString(),
      introducedAt: card.introducedAt ?? now.toISOString(),
    };
    const inMinutes = (state: "learning" | "relearning", stepIndex: number): SrsCard => {
      const minutes = (state === "learning" ? LEARNING_STEPS : RELEARNING_STEPS)[stepIndex]!;
      return { ...rated, state, stepIndex, dueAt: new Date(now.getTime() + minutes * 60_000).toISOString() };
    };
    // Due at the start of a local day.
    const inDays = (days: number, ease = card.ease): SrsCard => ({
      ...rated,
      state: "review",
      stepIndex: 0,
      ease: Math.max(MIN_EASE, Number(ease.toFixed(2))),
      intervalDays: Math.min(MAX_DAYS, days),
      dueAt: startOfDay(now, Math.min(MAX_DAYS, days)).toISOString(),
    });

    const { state, intervalDays, ease } = card;
    if (state === "review") {
      const longer = (factor: number) => Math.max(intervalDays + 1, Math.round(intervalDays * factor));
      switch (grade) {
        case "again":
          return {
            ...inMinutes("relearning", 0),
            lapses: card.lapses + 1,
            ease: Math.max(MIN_EASE, Number((ease - 0.2).toFixed(2))),
            intervalDays: Math.max(1, Math.round(intervalDays * 0.5)),
          };
        case "hard":
          return inDays(longer(1.2), ease - 0.15);
        case "good":
          return inDays(longer(ease));
        case "easy":
          return inDays(longer(ease * 1.3), ease + 0.15);
      }
    }
    const learning = state === "relearning" ? "relearning" : "learning";
    const steps = learning === "learning" ? LEARNING_STEPS : RELEARNING_STEPS;
    const step = Math.min(card.stepIndex, steps.length - 1);
    if (grade === "again") return inMinutes(learning, 0);
    if (grade === "hard") return inMinutes(learning, step);
    if (grade === "good" && step + 1 < steps.length) return inMinutes(learning, step + 1);
    if (learning === "relearning") return inDays(intervalDays + (grade === "easy" ? 1 : 0));
    return inDays(grade === "easy" ? EASY_DAYS : GRADUATING_DAYS);
  },
};

/** When a card would come back: `short` for a button, `long` for screen readers. */
export interface Interval {
  short: string;
  long: string;
}

function interval(card: SrsCard, now: Date): Interval {
  const text = (value: number, short: string, long: string) => ({
    short: `${value} ${short}`,
    long: `${value} ${long}${value === 1 ? "" : "s"}`,
  });
  if (card.state !== "review") {
    return text(Math.round((new Date(card.dueAt).getTime() - now.getTime()) / 60_000), "min", "minute");
  }
  const days = card.intervalDays;
  if (days < 21) return text(days, "d", "day");
  if (days < 60) return text(Math.round(days / 7), "wk", "week");
  return text(Math.round(days / 30), "mo", "month");
}

/** What each rating would schedule, without saving anything. docs/design/ux.md §15.4 */
export function preview(scheduler: Scheduler, card: SrsCard, now: Date): Record<Grade, Interval> {
  const entries = GRADES.map((grade) => [grade, interval(scheduler.schedule(card, grade, now), now)]);
  return Object.fromEntries(entries) as Record<Grade, Interval>;
}
