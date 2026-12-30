import { z } from "zod";

/** What people do on this site, as saved in the browser and in backups. docs/design/ux.md §15.2 */

export const GRADES = ["again", "hard", "good", "easy"] as const;
export type Grade = (typeof GRADES)[number];

const cardState = z.enum(["new", "learning", "review", "relearning"]);
const time = z.iso.datetime({ offset: true });
/** YYYY-MM-DD where the person was. */
const localDay = z.iso.date();
const count = z.int().min(0);
const id = z.string().min(1);

const cardSchema = z.object({
  poseId: id,
  state: cardState,
  /** Index into the learning or relearning steps. */
  stepIndex: count,
  ease: z.number().min(1.3),
  /** 0 while learning. While relearning, the interval that the card gets afterward. */
  intervalDays: count,
  dueAt: time,
  reps: count,
  lapses: count,
  suspended: z.boolean(),
  lastReviewedAt: time.optional(),
  introducedAt: time.optional(),
});
export type SrsCard = z.infer<typeof cardSchema>;

const reviewSchema = z.object({
  id: count.optional(),
  poseId: id,
  reviewedAt: time,
  grade: z.enum(GRADES),
  prevState: cardState,
  nextState: cardState,
  prevIntervalDays: count,
  nextIntervalDays: count,
  /** From when the card showed to its rating. */
  elapsedMs: z.number().min(0),
  sessionId: z.string(),
});
export type ReviewLogEntry = z.infer<typeof reviewSchema>;

const practiceSchema = z.object({
  id,
  date: localDay,
  kind: z.enum(["study", "pose", "flow"]),
  /** The rating that this entry belongs to. */
  reviewLogId: count.optional(),
  endedForSafety: z.boolean().optional(),
});
export type PracticeLogEntry = z.infer<typeof practiceSchema>;

const daySchema = z.object({
  date: localDay,
  reviews: count,
  newIntroduced: count,
  sessionsCompleted: count,
  practiced: z.boolean().optional(),
});
export type DailyStats = z.infer<typeof daySchema>;

const metaSchema = z.object({
  onboardedAt: time.optional(),
  disclaimerVersion: count.optional(),
  disclaimerAcceptedAt: time.optional(),
});
export type Meta = z.infer<typeof metaSchema>;

export const MAX_NEW_PER_DAY = 20;
export const MAX_PER_SESSION = 40;

/** A missing or unknown value becomes the default. */
export const settingsSchema = z.object({
  newPerDay: count.max(MAX_NEW_PER_DAY).catch(5),
  maxPerSession: z.int().min(1).max(MAX_PER_SESSION).catch(MAX_PER_SESSION),
  motion: z.enum(["system", "reduce", "animate"]).catch("system"),
  show3dOnCards: z.boolean().catch(true),
  body: z.enum(["male", "female"]).catch("male"),
  /** Whether the hint on the very first card was seen. */
  coachMarkSeen: z.boolean().catch(false),
});
export type Settings = z.infer<typeof settingsSchema>;

export interface ProgressData {
  cards: SrsCard[];
  reviewLog: ReviewLogEntry[];
  practiceLog: PracticeLogEntry[];
  dailyStats: DailyStats[];
  meta: Meta;
}
export const EMPTY: ProgressData = { cards: [], reviewLog: [], practiceLog: [], dailyStats: [], meta: {} };

export const exportSchema = z.object({
  app: z.literal("yoga-pose-trainer"),
  schemaVersion: z.literal(1),
  exportedAt: time,
  cards: z.array(cardSchema),
  reviewLog: z.array(reviewSchema),
  /** Older backups do not have it. */
  practiceLog: z.array(practiceSchema).default([]),
  dailyStats: z.array(daySchema),
  settings: settingsSchema,
  meta: metaSchema,
});
export type ProgressExport = z.infer<typeof exportSchema>;
