import { Check } from "lucide-react";
import { relativeTime } from "./dates";
import { isDue, isNew, mastery, type Mastery } from "./progress";
import type { SrsCard } from "./schema";

export const MASTERY_LABELS: Record<Mastery, string> = {
  new: "New",
  learning: "Learning",
  learned: "Learned",
  mastered: "Mastered",
};

/** The state of a pose, as a shape and a word. Without a card, while progress loads, it only keeps its place. */
export function MasteryBadge({ card }: { card: SrsCard | undefined }) {
  if (!card) return <span className="mastery-badge">&nbsp;</span>;
  const level = mastery(card);
  return (
    <span className="mastery-badge">
      <i className={`mastery-dot mastery-${level}`} aria-hidden>
        {level === "mastered" && <Check size={10} strokeWidth={4} />}
      </i>
      {MASTERY_LABELS[level]}
    </span>
  );
}

/** "due today" or "in 6 days", for a pose that was reviewed. */
export function nextDue(card: SrsCard, now: Date, prefix = ""): string {
  if (isNew(card)) return "";
  if (card.suspended) return "reviews suspended";
  return isDue(card, now) ? "due today" : prefix + relativeTime(new Date(card.dueAt), now);
}
