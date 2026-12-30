import { TriangleAlert } from "lucide-react";
import type { Pose } from "../content/schema";
import { CAUTION_BADGES } from "./labels";

export function CautionBadges({ pose }: { pose: Pose }) {
  if (pose.cautionFlags.length === 0) return null;
  return (
    <ul className="caution-badges" aria-label="Cautions">
      {pose.cautionFlags.map((flag) => (
        <li key={flag}>
          <TriangleAlert size={16} strokeWidth={1.75} aria-hidden />
          {CAUTION_BADGES[flag]}
        </li>
      ))}
    </ul>
  );
}
