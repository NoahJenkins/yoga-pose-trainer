import { openDB, type IDBPDatabase } from "idb";

export interface Meta {
  disclaimerVersion?: number;
  disclaimerAcceptedAt?: string;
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

function readFallback(): Meta {
  try {
    return JSON.parse(localStorage.getItem(FALLBACK_KEY) ?? "{}").meta ?? {};
  } catch {
    return {};
  }
}

async function writeToDatabase(values: Meta) {
  const tx = (await openDatabase()).transaction("meta", "readwrite");
  await Promise.all([...Object.entries(values).map(([key, value]) => tx.store.put({ key, value })), tx.done]);
}

export async function readMeta(): Promise<Meta> {
  const fallback = readFallback();
  try {
    if (Object.keys(fallback).length > 0) {
      // IndexedDB did not work on an earlier visit. Move what was saved then.
      await writeToDatabase(fallback);
      localStorage.removeItem(FALLBACK_KEY);
    }
    const rows: { key: string; value: unknown }[] = await (await openDatabase()).getAll("meta");
    return { ...Object.fromEntries(rows.map((row) => [row.key, row.value])), ...memory };
  } catch {
    return { ...fallback, ...memory };
  }
}

/** Saves to IndexedDB, or else to localStorage, or else only until the page closes. */
export async function writeMeta(values: Meta) {
  memory = { ...memory, ...values };
  try {
    await writeToDatabase(values);
  } catch {
    try {
      localStorage.setItem(FALLBACK_KEY, JSON.stringify({ meta: { ...readFallback(), ...values } }));
    } catch {
      // Neither storage works. The copy in memory lasts for this visit.
    }
  }
}
