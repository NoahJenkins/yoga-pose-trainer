import { addDays, localDate, startOfDay } from "./dates";
import {
  EMPTY, type DailyStats, type Grade, type PracticeLogEntry, type ProgressData, type ProgressExport,
  type ReviewLogEntry, type Settings, type SrsCard,
} from "./schema";
import { newCard, sm2 } from "./scheduler";

/** Changes to someone's progress. They return new data and keep every entry that they do not change. */

const findCard = (data: ProgressData, poseId: string) => data.cards.find((card) => card.poseId === poseId);
export const cardFor = (data: ProgressData, poseId: string, now: Date) => findCard(data, poseId) ?? newCard(poseId, now);
/** The same for many poses. A backup can hold any number of cards, so it looks at each of them only once. */
export function cardsFor(data: ProgressData, poseIds: string[], now: Date): SrsCard[] {
  const cards = new Map(data.cards.map((card) => [card.poseId, card]));
  return poseIds.map((id) => cards.get(id) ?? newCard(id, now));
}
export const isNew = (card: SrsCard | undefined) => !card || card.state === "new";
export const isSuspended = (data: ProgressData, poseId: string) => findCard(data, poseId)?.suspended ?? false;

const NO_STATS = { reviews: 0, newIntroduced: 0, sessionsCompleted: 0 };
const dayOf = (data: ProgressData, date: string) => data.dailyStats.find((day) => day.date === date);

function withCard(data: ProgressData, poseId: string, card: SrsCard | undefined): ProgressData {
  const others = data.cards.filter((other) => other.poseId !== poseId);
  return { ...data, cards: card ? [...others, card] : others };
}
function withDay(data: ProgressData, date: string, day: DailyStats | undefined): ProgressData {
  const others = data.dailyStats.filter((other) => other.date !== date);
  return { ...data, dailyStats: day ? [...others, day] : others };
}
const nextId = (log: ReviewLogEntry[]) => log.reduce((max, { id = 0 }) => Math.max(max, id), 0) + 1;

export interface Rating {
  poseId: string;
  grade: Grade;
  /** ISO time. With the pose, it identifies the entry in the review log. */
  at: string;
  elapsedMs: number;
  sessionId: string;
  practiceId: string;
  /** Whether it is the last rating of the session. */
  completesSession: boolean;
}

/** Schedules the card and records the rating, the day, and the practice. */
export function rate(data: ProgressData, rating: Rating): ProgressData {
  const now = new Date(rating.at);
  const card = cardFor(data, rating.poseId, now);
  const next = sm2.schedule(card, rating.grade, now);
  const date = localDate(now);
  const id = nextId(data.reviewLog);
  const day = dayOf(data, date);
  const entry: ReviewLogEntry = {
    id,
    poseId: rating.poseId,
    reviewedAt: rating.at,
    grade: rating.grade,
    prevState: card.state,
    nextState: next.state,
    prevIntervalDays: card.intervalDays,
    nextIntervalDays: next.intervalDays,
    elapsedMs: rating.elapsedMs,
    sessionId: rating.sessionId,
  };
  const { reviews, newIntroduced, sessionsCompleted } = day ?? NO_STATS;
  return {
    ...withDay(withCard(data, card.poseId, next), date, {
      date,
      reviews: reviews + 1,
      newIntroduced: newIntroduced + (isNew(card) ? 1 : 0),
      sessionsCompleted: sessionsCompleted + (rating.completesSession ? 1 : 0),
      practiced: true,
    }),
    reviewLog: [...data.reviewLog, entry],
    practiceLog: [...data.practiceLog, { id: rating.practiceId, date, kind: "study", reviewLogId: id }],
  };
}

/** Takes back a rating. `before` is the progress just before it. Anything else that happened since then stays. */
export function undoRating(data: ProgressData, rating: Rating, before: ProgressData): ProgressData {
  const isRating = (entry: ReviewLogEntry) => entry.poseId === rating.poseId && entry.reviewedAt === rating.at;
  // A reset or an import in another tab can have removed it.
  if (!data.reviewLog.some(isRating)) return data;

  const now = new Date(rating.at);
  const date = localDate(now);
  const card = findCard(before, rating.poseId);
  // The pose page can suspend the card in between.
  const suspended = isSuspended(data, rating.poseId);
  const restored =
    card?.suspended === suspended ? card : card || suspended ? { ...cardFor(before, rating.poseId, now), suspended } : undefined;
  const practiceLog = data.practiceLog.filter(({ id }) => id !== rating.practiceId);

  const day = dayOf(data, date) ?? { date, ...NO_STATS };
  const dayBefore = dayOf(before, date);
  const stats: DailyStats = {
    ...day,
    reviews: Math.max(0, day.reviews - 1),
    newIntroduced: Math.max(0, day.newIntroduced - (isNew(card) ? 1 : 0)),
    sessionsCompleted: Math.max(0, day.sessionsCompleted - (rating.completesSession ? 1 : 0)),
    practiced: practiceLog.some((entry) => entry.date === date) || dayBefore?.practiced,
  };
  if (stats.practiced === undefined) delete stats.practiced;
  const isEmpty = !dayBefore && !stats.reviews && !stats.newIntroduced && !stats.sessionsCompleted && !stats.practiced;
  return {
    ...withDay(withCard(data, rating.poseId, restored), date, isEmpty ? undefined : stats),
    reviewLog: data.reviewLog.filter((entry) => !isRating(entry)),
    practiceLog,
  };
}

/** Records practice other than a rating. Each day counts once, whatever happens on it. */
export function addPractice(data: ProgressData, entry: PracticeLogEntry): ProgressData {
  return {
    ...withDay(data, entry.date, { date: entry.date, ...NO_STATS, ...dayOf(data, entry.date), practiced: true }),
    practiceLog: [...data.practiceLog, entry],
  };
}

export const setSuspended = (data: ProgressData, poseId: string, suspended: boolean, now: Date): ProgressData =>
  withCard(data, poseId, { ...cardFor(data, poseId, now), suspended });

/** Everything except the acknowledged disclaimer, which belongs to this device. */
export const reset = ({ meta }: ProgressData): ProgressData => {
  const { disclaimerVersion, disclaimerAcceptedAt } = meta;
  return { ...EMPTY, meta: { ...(disclaimerVersion !== undefined && { disclaimerVersion, disclaimerAcceptedAt }) } };
};

export const wasPracticed = (day: DailyStats) => Boolean(day.practiced) || day.reviews > 0;

/** Counts the days again from the logs. The logs cannot tell every practiced day or completed session, so `known` can. */
function countDays({ reviewLog, practiceLog }: Pick<ProgressData, "reviewLog" | "practiceLog">, known: DailyStats[]) {
  const days = new Map<string, DailyStats>();
  const change = (date: string, update: (day: DailyStats) => Partial<DailyStats>) => {
    const day = days.get(date) ?? { date, ...NO_STATS };
    days.set(date, { ...day, ...update(day), practiced: true });
  };
  for (const day of known) {
    if (wasPracticed(day)) change(day.date, () => ({}));
    if (day.sessionsCompleted > (days.get(day.date)?.sessionsCompleted ?? 0)) {
      change(day.date, () => ({ sessionsCompleted: day.sessionsCompleted }));
    }
  }
  // The practice entry knows the date where the person was. The time zone can be another one now.
  const dates = new Map(practiceLog.map((entry) => [entry.reviewLogId, entry.date]));
  for (const { date } of practiceLog) change(date, () => ({}));
  for (const { id, reviewedAt, prevState } of reviewLog) {
    change((id && dates.get(id)) || localDate(new Date(reviewedAt)), (day) => ({
      reviews: day.reviews + 1,
      newIntroduced: day.newIntroduced + (prevState === "new" ? 1 : 0),
    }));
  }
  return [...days.values()];
}

type Logs = Omit<ProgressData, "meta">;

/** docs/design/ux.md §15.7 */
export function mergeProgress(local: ProgressData, incoming: Logs & { meta?: ProgressData["meta"] }): ProgressData {
  const cards = new Map(local.cards.map((card) => [card.poseId, card]));
  for (const card of incoming.cards) {
    const mine = cards.get(card.poseId);
    const time = (card: SrsCard) => (card.lastReviewedAt ? Date.parse(card.lastReviewedAt) : 0);
    if (!mine || time(card) > time(mine)) cards.set(card.poseId, card);
  }

  // The same rating has another number on another device, so give each one a number here and keep the links to it.
  const key = (entry: ReviewLogEntry) => `${entry.poseId} ${Date.parse(entry.reviewedAt)}`;
  const reviewLog = [...local.reviewLog];
  const known = new Map(reviewLog.map((entry) => [key(entry), entry.id]));
  const newIds = new Map<number | undefined, number | undefined>();
  let id = nextId(reviewLog);
  for (const entry of incoming.reviewLog) {
    if (!known.has(key(entry))) {
      known.set(key(entry), id);
      reviewLog.push({ ...entry, id: id++ });
    }
    newIds.set(entry.id, known.get(key(entry)));
  }
  const practice = new Map(local.practiceLog.map((entry) => [entry.id, entry]));
  for (const { reviewLogId, ...entry } of incoming.practiceLog) {
    const linked = reviewLogId === undefined ? undefined : newIds.get(reviewLogId);
    if (!practice.has(entry.id)) practice.set(entry.id, { ...entry, ...(linked !== undefined && { reviewLogId: linked }) });
  }
  const practiceLog = [...practice.values()];

  // An acknowledgement from another device does not count here.
  const onboardedAt = local.meta.onboardedAt ?? incoming.meta?.onboardedAt;
  return {
    cards: [...cards.values()],
    reviewLog,
    practiceLog,
    dailyStats: countDays({ reviewLog, practiceLog }, [...local.dailyStats, ...incoming.dailyStats]),
    meta: { ...local.meta, ...(onboardedAt && { onboardedAt }) },
  };
}

/** Everything from the backup, except the acknowledged disclaimer of this device. */
export function replaceProgress(local: ProgressData, incoming: Logs & { meta?: ProgressData["meta"] }): ProgressData {
  const data = mergeProgress(reset(local), incoming);
  const saved = new Map(incoming.dailyStats.map((day) => [day.date, day]));
  return { ...data, dailyStats: data.dailyStats.map((day) => ({ ...day, ...saved.get(day.date), practiced: true })) };
}

export const toExport = (data: ProgressData, settings: Settings, now: Date): ProgressExport => ({
  app: "yoga-pose-trainer",
  schemaVersion: 1,
  exportedAt: now.toISOString(),
  ...data,
  settings,
});

export type Mastery = "new" | "learning" | "learned" | "mastered";

/** docs/design/ux.md §15.5 */
export function mastery(card: SrsCard): Mastery {
  if (card.state === "new") return "new";
  if (card.state !== "review" || card.intervalDays < 7) return "learning";
  return card.intervalDays < 21 ? "learned" : "mastered";
}

/** The mastery bar, 0 to 100. docs/design/ux.md §15.5 */
export function masteryPercent(card: SrsCard): number {
  if (card.state === "new") return 0;
  return card.state === "review" ? Math.min(100, Math.round((card.intervalDays / 21) * 100)) : 10;
}

/** How many of these poses are in each state. Due is a separate count, because a due pose also has a state. */
export function countPoses(data: ProgressData, poseIds: string[], now: Date): Record<Mastery | "due", number> {
  const counts = { new: 0, learning: 0, learned: 0, mastered: 0, due: 0 };
  for (const card of cardsFor(data, poseIds, now)) {
    counts[mastery(card)]++;
    if (isDue(card, now)) counts.due++;
  }
  return counts;
}

/** Whether there is anything to show: practice on some day, or a pose that was reviewed. */
export const hasProgress = (data: ProgressData) => data.dailyStats.some(wasPracticed) || data.cards.some((card) => !isNew(card));

export const isDue = (card: SrsCard, now: Date) => !card.suspended && !isNew(card) && Date.parse(card.dueAt) <= now.getTime();

/** The next day with reviews: when the first one is due, and how many poses are due by the end of that day. */
export function nextReview(cards: SrsCard[], now: Date): { at: Date; count: number } | null {
  const times = cards.filter((card) => !card.suspended && !isNew(card)).map((card) => Date.parse(card.dueAt));
  if (times.length === 0) return null;
  const at = new Date(Math.max(now.getTime(), Math.min(...times)));
  const end = startOfDay(at, 1).getTime();
  return { at, count: times.filter((time) => time < end).length };
}

/** docs/design/ux.md §15.6. A day that has not started here, from a time zone further ahead, counts once it does. */
export function streaks(dailyStats: DailyStats[], now: Date): { current: number; longest: number } {
  const today = localDate(now);
  const practiced = new Set(dailyStats.filter((day) => wasPracticed(day) && day.date <= today).map(({ date }) => date));
  const runUntil = (date: string) => {
    let length = 0;
    while (practiced.has(addDays(date, -length))) length++;
    return length;
  };
  // Only the last day of a run, so that each run is counted once.
  const ends = [...practiced].filter((date) => !practiced.has(addDays(date, 1)));
  return {
    current: runUntil(practiced.has(today) ? today : addDays(today, -1)),
    longest: Math.max(0, ...ends.map(runUntil)),
  };
}
