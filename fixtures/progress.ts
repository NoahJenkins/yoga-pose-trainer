// Half a year of made-up progress as a backup file, to look at Home and Progress with data. See fixtures/README.md.
import { writeFileSync } from "node:fs";
import { addDays, localDate, startOfDay } from "../src/progress/dates.ts";
import type { DailyStats, ProgressExport, ReviewLogEntry, SrsCard } from "../src/progress/schema";

/** Pose, state, interval in days, and in how many days it is due. */
const CARDS: [string, SrsCard["state"], number, number][] = [
  ["mountain-pose", "review", 30, 12],
  ["childs-pose", "review", 45, 0],
  ["cat-cow", "review", 21, 3],
  ["tabletop", "review", 14, 0],
  ["tree-pose", "review", 10, 6],
  ["easy-pose", "review", 7, 1],
  ["warrior-ii", "review", 4, 0],
  ["low-lunge", "learning", 0, 0],
  ["bridge-pose", "relearning", 6, 0],
  ["cobra-pose", "review", 9, -2],
];

/** Ratings on the day that is `ago` days back: none on some days, and up to 24. The streak is now 4 days. */
const ratingsOn = (ago: number) => (ago < 4 ? [6, 3, 12, 24][ago]! : ago === 4 || (ago * 7) % 11 > 6 ? 0 : (ago * 5) % 23);

export function sampleProgress(now: Date): ProgressExport {
  const cards = CARDS.map(([poseId, state, intervalDays, dueIn]): SrsCard => ({
    poseId, state, intervalDays, stepIndex: 0, ease: 2.5, reps: 5, lapses: 0, suspended: poseId === "cobra-pose",
    dueAt: startOfDay(now, dueIn).toISOString(), lastReviewedAt: startOfDay(now, -4).toISOString(),
  }));
  const reviewLog: ReviewLogEntry[] = [];
  const dailyStats: DailyStats[] = [];
  for (let ago = 180; ago >= 0; ago--) {
    const reviews = ratingsOn(ago);
    // Practice logged on a pose page counts too, without any rating.
    if (reviews === 0 && ago % 10 !== 0) continue;
    dailyStats.push({
      date: addDays(localDate(now), -ago), reviews, newIntroduced: 0, sessionsCompleted: reviews ? 1 : 0, practiced: true,
    });
    for (let i = 0; i < reviews; i++) {
      reviewLog.push({
        id: reviewLog.length + 1, poseId: CARDS[i % CARDS.length]![0], grade: "good", sessionId: `day-${ago}`,
        // Just after midnight, so that today's ratings are never in the future.
        reviewedAt: new Date(startOfDay(now, -ago).getTime() + i * 1000).toISOString(),
        prevState: "review", nextState: "review", prevIntervalDays: 1, nextIntervalDays: 2, elapsedMs: 4000,
      });
    }
  }
  return {
    app: "yoga-pose-trainer", schemaVersion: 1, exportedAt: now.toISOString(), cards, reviewLog, practiceLog: [], dailyStats,
    settings: { newPerDay: 5, maxPerSession: 40, motion: "system", show3dOnCards: true, body: "male", coachMarkSeen: true },
    meta: { onboardedAt: startOfDay(now, -180).toISOString() },
  };
}

if (import.meta.main) writeFileSync(process.argv[2] ?? "sample-progress.json", JSON.stringify(sampleProgress(new Date())));
