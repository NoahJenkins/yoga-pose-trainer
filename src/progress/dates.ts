/** The local date, YYYY-MM-DD. */
export function localDate(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** The start of the local day that is `days` after this one. */
export const startOfDay = (date: Date, days = 0) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

/** The local date `days` after another local date. */
export function addDays(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number) as [number, number, number];
  return localDate(new Date(year, month - 1, day + days));
}

/** The Monday of the week of a local date. */
export function mondayOf(date: string): string {
  const [year, month, day] = date.split("-").map(Number) as [number, number, number];
  return addDays(date, -((new Date(year, month - 1, day).getDay() + 6) % 7));
}

const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"}`;

/** "now", "in 10 minutes", "tomorrow", "in 6 days" */
export function relativeTime(to: Date, now: Date): string {
  const minutes = Math.ceil((to.getTime() - now.getTime()) / 60_000);
  if (minutes <= 0) return "now";
  if (minutes < 60) return `in ${plural(minutes, "minute")}`;
  // Rounded, because a day is 23 or 25 hours long when the clocks change.
  const days = Math.round((startOfDay(to).getTime() - startOfDay(now).getTime()) / 86_400_000);
  if (days === 0) return "later today";
  return days === 1 ? "tomorrow" : `in ${days} days`;
}
