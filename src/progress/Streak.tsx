import { Flame } from "lucide-react";

export const poseCount = (n: number) => `${n} ${n === 1 ? "pose" : "poses"}`;

interface Stat {
  label: string;
  /** Nothing while it loads. */
  value: number | undefined;
}

export function Stats({ stats }: { stats: Stat[] }) {
  return (
    <dl className="stats">
      {stats.map(({ label, value }) => (
        <div key={label} className="card">
          <dt>{label}</dt>
          <dd>{value ?? "–"}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Streak({ days }: { days: number }) {
  return (
    <p className="chip streak">
      <Flame size={16} strokeWidth={1.75} aria-hidden />
      {days > 0 ? `${days}-day streak` : "Start a streak today"}
    </p>
  );
}
