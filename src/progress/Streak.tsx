import { Flame } from "lucide-react";

export const poseCount = (n: number) => `${n} ${n === 1 ? "pose" : "poses"}`;

export function Streak({ days }: { days: number }) {
  return (
    <p className="chip streak">
      <Flame size={16} strokeWidth={1.75} aria-hidden />
      {days > 0 ? `${days}-day streak` : "Start a streak today"}
    </p>
  );
}
