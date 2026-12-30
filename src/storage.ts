import { openDB, type IDBPDatabase } from "idb";

export interface Meta {
  disclaimerVersion?: number;
  disclaimerAcceptedAt?: string;
}

/** docs/design/ux.md §15.2 */
export interface PracticeLogEntry {
  id: string;
  /** Local date, YYYY-MM-DD. */
  date: string;
  kind: "study" | "pose" | "flow";
  reviewLogId?: number;
  endedForSafety?: boolean;
}

export interface DailyStats {
  date: string;
  reviews: number;
  newIntroduced: number;
  sessionsCompleted: number;
  practiced?: boolean;
}

/** What is saved in localStorage while IndexedDB does not work. */
interface Fallback {
  meta?: Meta;
  practiceLog?: PracticeLogEntry[];
}

const FALLBACK_KEY = "ypt.fallback";

let memory: Meta = {};
let database: Promise<IDBPDatabase> | undefined;

function openDatabase() {
  // All stores of docs/design/ux.md §15.1, so that the study feature needs no migration.
  database ??= openDB("yoga-pose-trainer", 1, {
    upgrade(db) {
      db.createObjectStore("cards", { keyPath: "poseId" });
      const reviewLog = db.createObjectStore("reviewLog", { keyPath: "id", autoIncrement: true });
      reviewLog.createIndex("reviewedAt", "reviewedAt");
      reviewLog.createIndex("poseId", "poseId");
      db.createObjectStore("dailyStats", { keyPath: "date" });
      db.createObjectStore("practiceLog", { keyPath: "id" });
      db.createObjectStore("meta", { keyPath: "key" });
    },
  });
  return database;
}

function readFallback(): Fallback {
  try {
    return JSON.parse(localStorage.getItem(FALLBACK_KEY) ?? "{}") ?? {};
  } catch {
    return {};
  }
}

/** Saves all of it or nothing. Saving the same entries again changes nothing. */
async function writeToDatabase({ meta = {}, practiceLog = [] }: Fallback) {
  const tx = (await openDatabase()).transaction(["meta", "practiceLog", "dailyStats"], "readwrite");
  const write = async () => {
    for (const [key, value] of Object.entries(meta)) await tx.objectStore("meta").put({ key, value });
    for (const entry of practiceLog) {
      await tx.objectStore("practiceLog").put(entry);
      const day: DailyStats | undefined = await tx.objectStore("dailyStats").get(entry.date);
      const none = { date: entry.date, reviews: 0, newIntroduced: 0, sessionsCompleted: 0 };
      await tx.objectStore("dailyStats").put({ ...none, ...day, practiced: true });
    }
  };
  await Promise.all([write(), tx.done]);
}

/** If IndexedDB did not work on an earlier visit, moves what was saved then. */
async function moveFallback() {
  const fallback = readFallback();
  if (Object.keys(fallback).length === 0) return;
  await writeToDatabase(fallback);
  localStorage.removeItem(FALLBACK_KEY);
}

export async function readMeta(): Promise<Meta> {
  const fallback = readFallback();
  try {
    await moveFallback();
    const rows: { key: string; value: unknown }[] = await (await openDatabase()).getAll("meta");
    return { ...Object.fromEntries(rows.map((row) => [row.key, row.value])), ...memory };
  } catch {
    return { ...fallback.meta, ...memory };
  }
}

/** Saves to IndexedDB, or else to localStorage. Returns whether one of them worked. */
async function save(values: Fallback) {
  try {
    await writeToDatabase(values);
    return true;
  } catch {
    try {
      const saved = readFallback();
      const all: Fallback = {
        ...saved,
        meta: { ...saved.meta, ...values.meta },
        practiceLog: [...(saved.practiceLog ?? []), ...(values.practiceLog ?? [])],
      };
      localStorage.setItem(FALLBACK_KEY, JSON.stringify(all));
      return true;
    } catch {
      return false;
    }
  }
}

/** Also keeps a copy in memory, which lasts for this visit when neither storage works. */
export async function writeMeta(values: Meta) {
  memory = { ...memory, ...values };
  await save({ meta: values });
}

/** Records that someone practiced a pose today. It does not touch the review cards. Returns whether it was saved. */
export function logPosePractice() {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  return save({ practiceLog: [{ id: crypto.randomUUID(), date, kind: "pose" }] });
}
