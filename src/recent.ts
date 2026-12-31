/** The poses that someone opened last, newest first, for Home. It is not practice, so it is not part of the progress. */

const KEY = "ypt.recentPoses";
const MAX = 6;

export function recentPoses(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export function addRecentPose(poseId: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify([...new Set([poseId, ...recentPoses()])].slice(0, MAX)));
  } catch {
    // Home shows the starter poses instead.
  }
}

export function clearRecentPoses() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Then nothing was saved either.
  }
}
