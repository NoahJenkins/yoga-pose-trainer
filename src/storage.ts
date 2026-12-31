import { openDB } from "idb";
import { useEffect, useSyncExternalStore } from "react";
import { localDate } from "./progress/dates";
import { addPractice, mergeProgress } from "./progress/progress";
import { EMPTY, type Meta, type ProgressData } from "./progress/schema";

/**
 * Keeps someone's progress in IndexedDB, or else in localStorage, or else in memory. docs/design/ux.md §15.1
 *
 * A change is a function from all progress to all progress. Each store applies it to what it holds now, in one
 * transaction, so several tabs can work at the same time. A change that could not be saved waits in memory, and the next
 * one saves it too.
 */
type Change = (data: ProgressData) => ProgressData;

interface Store {
  /** Applies a change and saves the result, all of it or nothing. Without a change, it only reads. */
  update(change?: Change): Promise<ProgressData>;
}

const FALLBACK_KEY = "ypt.fallback";
const KEYS = { cards: "poseId", reviewLog: "id", practiceLog: "id", dailyStats: "date" } as const;
const LISTS = Object.keys(KEYS) as (keyof typeof KEYS)[];

async function indexedDatabase(): Promise<Store> {
  const db = await openDB("yoga-pose-trainer", 1, {
    upgrade(db) {
      db.createObjectStore("cards", { keyPath: "poseId" });
      const reviewLog = db.createObjectStore("reviewLog", { keyPath: "id", autoIncrement: true });
      reviewLog.createIndex("reviewedAt", "reviewedAt");
      reviewLog.createIndex("poseId", "poseId");
      db.createObjectStore("dailyStats", { keyPath: "date" });
      db.createObjectStore("practiceLog", { keyPath: "id" });
      db.createObjectStore("meta", { keyPath: "key" });
    },
    // The browser closed the database, so open it again for the next change.
    terminated() {
      opened = undefined;
    },
  });

  async function update(change?: Change) {
    const tx = db.transaction([...LISTS, "meta"], change ? "readwrite" : "readonly");
    const work = async () => {
      const [meta, ...lists] = await Promise.all(["meta", ...LISTS].map((name) => tx.objectStore(name).getAll()));
      const before = {
        ...Object.fromEntries(LISTS.map((name, i) => [name, lists[i]])),
        meta: Object.fromEntries(meta!.map(({ key, value }) => [key, value])),
      } as unknown as ProgressData;
      if (!change) return before;
      const after = change(before);

      const writes: Promise<unknown>[] = [];
      const save = (name: string, key: string, old: object[], now: object[]) => {
        const store = tx.objectStore(name);
        const keyOf = (entry: object) => (entry as Record<string, IDBValidKey>)[key]!;
        const gone = new Map(old.map((entry) => [keyOf(entry), entry]));
        for (const entry of now) {
          if (gone.get(keyOf(entry)) !== entry) writes.push(store.put!(entry));
          gone.delete(keyOf(entry));
        }
        for (const id of gone.keys()) writes.push(store.delete!(id));
      };
      for (const name of LISTS) save(name, KEYS[name], before[name], after[name]);
      const rows = Object.entries(after.meta).filter(([, value]) => value !== undefined);
      save("meta", "key", meta!, rows.map(([key, value]) => ({ key, value })));
      await Promise.all(writes);
      return after;
    };
    const [data] = await Promise.all([
      work().catch((error: unknown) => {
        // Nothing of a change that failed halfway may stay. It can already have ended by itself.
        try {
          tx.abort();
        } catch {
          // Nothing left to abort.
        }
        throw error;
      }),
      tx.done,
    ]);
    return data;
  }

  /** What the check below read, so that the first read of a screen does not read everything again. */
  let first: ProgressData | undefined;
  try {
    first = await update().catch((error: unknown) => {
      readFailed = true;
      throw error;
    });
    const fallback = readFallback();
    if (fallback) {
      // IndexedDB did not work on an earlier visit. Merging twice changes nothing, so a crash in between is harmless.
      first = await update((data) => {
        const merged = mergeProgress(data, fallback);
        return { ...merged, meta: { ...merged.meta, ...fallback.meta } };
      });
      localStorage.removeItem(FALLBACK_KEY);
    }
  } catch (error) {
    db.close();
    throw error;
  }
  return {
    update(change) {
      const known = first;
      first = undefined;
      return known && !change ? Promise.resolve(known) : update(change);
    },
  };
}

function readFallback(): ProgressData | undefined {
  try {
    const saved: Partial<ProgressData> | null = JSON.parse(localStorage.getItem(FALLBACK_KEY) ?? "null");
    return saved ? { ...EMPTY, ...saved } : undefined;
  } catch {
    return undefined;
  }
}

const fallbackStore: Store = {
  async update(change) {
    const before = readFallback() ?? EMPTY;
    if (!change) return before;
    const after = change(before);
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(after));
    return after;
  },
};

function localStorageWorks() {
  try {
    localStorage.setItem("ypt.test", "");
    localStorage.removeItem("ypt.test");
    return true;
  } catch {
    return false;
  }
}

async function open(): Promise<Store> {
  readFailed = false;
  try {
    return await indexedDatabase();
  } catch {
    onlyMemory = !localStorageWorks();
    return fallbackStore;
  }
}

let opened: Promise<Store> | undefined;
/** Whether nothing outlasts this visit. */
let onlyMemory = false;
/** Whether there is a database that could not be read, so there can be more progress than what shows. */
let readFailed = false;
/** What the store held last. */
let stored = EMPTY;
/** Changes that are not saved yet. */
let waiting: Change[] = [];
/** `stored` with the waiting changes, for the screens. */
let shown: ProgressData | undefined;
const listeners = new Set<() => void>();

async function apply(change?: Change): Promise<boolean> {
  const changes = change ? [...waiting, change] : waiting;
  const all: Change = (data) => changes.reduce((result, change) => change(result), data);
  let saved = true;
  try {
    stored = await (await (opened ??= open())).update(changes.length ? all : undefined);
    waiting = [];
    shown = stored;
  } catch {
    saved = false;
    shown = all(stored);
    waiting = changes;
  }
  listeners.forEach((listener) => listener());
  return saved;
}

let last: Promise<unknown> = Promise.resolve();

/** Changes the progress, after all earlier changes. Returns whether it was saved. The change always shows. */
export function updateProgress(change?: Change): Promise<boolean> {
  const result = last.then(() => apply(change));
  last = result.catch(() => {});
  return result;
}

/** Reads the progress again, because another tab can have changed it. */
export async function loadProgress(): Promise<ProgressData> {
  await updateProgress();
  return shown!;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** All progress, or nothing while the first read runs. It is read again when someone comes back to this tab. */
export function useProgress(): ProgressData | undefined {
  useEffect(() => {
    const read = () => {
      if (document.visibilityState === "visible") void updateProgress();
    };
    read();
    document.addEventListener("visibilitychange", read);
    return () => document.removeEventListener("visibilitychange", read);
  }, []);
  return useSyncExternalStore(subscribe, () => shown);
}

/** Whether progress lasts only for this visit, as in some private windows. */
export const useOnlyMemory = () => useSyncExternalStore(subscribe, () => onlyMemory);

export const hasReadFailed = () => readFailed;
export const useReadFailed = () => useSyncExternalStore(subscribe, hasReadFailed);

/** Opens the database again, after it could not be read. */
export function retryRead() {
  opened = undefined;
  return updateProgress();
}

export const readMeta = async (): Promise<Meta> => (await loadProgress()).meta;
export const writeMeta = (values: Meta) => updateProgress((data) => ({ ...data, meta: { ...data.meta, ...values } }));

/** Records that someone practiced a pose today. It does not touch the review cards. Returns whether it was saved. */
export function logPosePractice() {
  const entry = { id: crypto.randomUUID(), date: localDate(new Date()), kind: "pose" } as const;
  return updateProgress((data) => addPractice(data, entry));
}
