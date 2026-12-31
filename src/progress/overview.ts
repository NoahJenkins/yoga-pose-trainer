import type { Pose } from "../content/schema";
import { addDays, localDate, mondayOf } from "./dates";
import { cardsFor, isDue, isNew, mastery, masteryPercent, wasPracticed, type Mastery } from "./progress";
import type { DailyStats, ProgressData, SrsCard } from "./schema";

/** What the progress page shows, worked out from someone's progress. */

export interface Day {
  /** Local date, YYYY-MM-DD. */
  date: string;
  practiced: boolean;
  reviews: number;
  /** 0 without practice, then 1 to 4 by the number of ratings. Logged practice alone is 1, however often. */
  level: 0 | 1 | 2 | 3 | 4;
  isFuture: boolean;
}

const levelOf = (reviews: number) => (reviews < 5 ? 1 : reviews < 10 ? 2 : reviews < 20 ? 3 : 4);

/** The last weeks, oldest first, each from Monday to Sunday. The last one is the current week. */
export function calendar(dailyStats: DailyStats[], weeks: number, now: Date): Day[][] {
  const stats = new Map(dailyStats.map((day) => [day.date, day]));
  const today = localDate(now);
  const first = addDays(mondayOf(today), -7 * (weeks - 1));
  return Array.from({ length: weeks }, (_, week) =>
    Array.from({ length: 7 }, (_, weekday) => {
      const date = addDays(first, week * 7 + weekday);
      const isFuture = date > today;
      // The same rule as for streaks: practice from a time zone further ahead shows when its day starts here.
      const day = isFuture ? undefined : stats.get(date);
      const practiced = day !== undefined && wasPracticed(day);
      const reviews = day?.reviews ?? 0;
      return { date, practiced, reviews, level: practiced ? levelOf(reviews) : 0, isFuture };
    }),
  );
}

export const countPracticed = (weeks: Day[][]) => weeks.flat().filter((day) => day.practiced).length;

export const SORTS = ["due", "name", "mastery"] as const;
export type Sort = (typeof SORTS)[number];

export interface MasteryRow {
  pose: Pose;
  card: SrsCard;
}

/** One row for each pose. Poses that are equal stay in Wanda's order. */
export function masteryRows(
  poses: Pose[],
  data: ProgressData,
  { sort, state }: { sort: Sort; state?: Mastery },
  now: Date,
): MasteryRow[] {
  // Due poses, then the next ones, then suspended poses, then new ones.
  const group = (card: SrsCard) => (isNew(card) ? 3 : card.suspended ? 2 : isDue(card, now) ? 0 : 1);
  const compare: Record<Sort, (a: MasteryRow, b: MasteryRow) => number> = {
    due: ({ card: a }, { card: b }) =>
      group(a) - group(b) || (isNew(a) ? 0 : Date.parse(a.dueAt) - Date.parse(b.dueAt)),
    name: (a, b) => a.pose.name.localeCompare(b.pose.name),
    mastery: (a, b) => masteryPercent(b.card) - masteryPercent(a.card),
  };
  const cards = cardsFor(data, poses.map(({ id }) => id), now);
  return poses
    .map((pose, i) => ({ pose, card: cards[i]! }))
    .filter(({ card }) => !state || mastery(card) === state)
    .sort(compare[sort]);
}
