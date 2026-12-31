import { localDate } from "../progress/dates";
import { isDue, isNew, type Rating } from "../progress/progress";
import { GRADES, type Grade, type ProgressData, type Settings } from "../progress/schema";

/** `due` is the normal session. The others are values of `?deck=`. */
export type Deck = "due" | "starter" | "new" | "all";

export interface DeckContent {
  /** Every published pose, in Wanda's order. */
  poseIds: string[];
  /** Wanda's starter set, in learning order. */
  starter: string[];
}

/** How many new poses may still be introduced today. */
export const newLeftToday = (data: ProgressData, settings: Pick<Settings, "newPerDay">, now: Date) =>
  Math.max(0, settings.newPerDay - (data.dailyStats.find(({ date }) => date === localDate(now))?.newIntroduced ?? 0));

/** New poses that are not suspended: first the starter set, then the others. */
export function newPoses(data: ProgressData, { poseIds, starter }: DeckContent): string[] {
  const cards = new Map(data.cards.map((card) => [card.poseId, card]));
  return [...new Set([...starter, ...poseIds])].filter((id) => isNew(cards.get(id)) && !cards.get(id)?.suspended);
}

/** The poses of a session: learning cards that are due, then reviews that are due, then new poses. */
export function buildQueue(
  deck: Deck,
  data: ProgressData,
  content: DeckContent,
  settings: Pick<Settings, "newPerDay" | "maxPerSession">,
  now: Date,
): string[] {
  const { poseIds, starter } = content;
  const inDeck = deck === "starter" ? starter : deck === "new" ? [] : poseIds;
  const due = data.cards
    .filter((card) => inDeck.includes(card.poseId) && isDue(card, now))
    .sort((a, b) => Date.parse(a.dueAt) - Date.parse(b.dueAt));

  const unseen = newPoses(data, content);
  const unseenStarter = unseen.filter((id) => starter.includes(id));
  // The normal session introduces other poses only after the whole starter set.
  const starterOnly = deck === "starter" || (deck === "due" && unseenStarter.length > 0);
  return [
    ...due.filter(({ state }) => state !== "review").map(({ poseId }) => poseId),
    ...due.filter(({ state }) => state === "review").map(({ poseId }) => poseId),
    ...(starterOnly ? unseenStarter : unseen).slice(0, newLeftToday(data, settings, now)),
  ].slice(0, settings.maxPerSession);
}

export interface Session {
  id: string;
  /** The cards that are left. The first one shows now. */
  queue: string[];
  total: number;
  /** Cards that got a rating other than Again. */
  done: number;
  grades: Record<Grade, number>;
  /** The poses that were rated. */
  reviewed: string[];
  flipped: boolean;
  /** Goes up with every rating, so that a card that comes back is a new card on the screen. */
  turn: number;
  end: null | "complete" | "early" | "safety";
  /** The last rating and the session just before it. */
  undo: { rating: Rating; session: Session } | null;
}

export const startSession = (queue: string[]): Session => ({
  id: crypto.randomUUID(),
  queue,
  total: queue.length,
  done: 0,
  grades: Object.fromEntries(GRADES.map((grade) => [grade, 0])) as Record<Grade, number>,
  reviewed: [],
  flipped: false,
  turn: 0,
  end: null,
  undo: null,
});

/** Moves to the next card. After Again, the card comes back at the end of the session. */
export function rateCurrent(session: Session, grade: Grade, now: Date, elapsedMs: number): Session & { undo: object } {
  const [poseId, ...rest] = session.queue as [string, ...string[]];
  const queue = grade === "again" ? [...rest, poseId] : rest;
  const rating: Rating = {
    poseId,
    grade,
    at: now.toISOString(),
    elapsedMs,
    sessionId: session.id,
    practiceId: crypto.randomUUID(),
    completesSession: queue.length === 0,
  };
  return {
    ...session,
    queue,
    done: session.done + (grade === "again" ? 0 : 1),
    grades: { ...session.grades, [grade]: session.grades[grade] + 1 },
    reviewed: [...new Set([...session.reviewed, poseId])],
    flipped: false,
    turn: session.turn + 1,
    end: queue.length === 0 ? "complete" : null,
    // Without its own undo, so that only the last rating can be undone.
    undo: { rating, session: { ...session, undo: null } },
  };
}

/** A session that someone left for the full pose page, to continue when they come back to the same page. */
let kept: { page: string; session: Session; before: ProgressData } | null = null;

export function keepSession(page: string, session: Session, before: ProgressData) {
  kept = { page, session, before };
}
/** Forgets the session, because the progress that it is about was replaced. */
export function forgetSession() {
  kept = null;
}
export const keptSession = (page: string) => (kept?.page === page ? kept : null);
