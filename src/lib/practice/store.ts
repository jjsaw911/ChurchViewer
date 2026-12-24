/**
 * Recordings kept on the phone, so practice doesn't need a signal.
 *
 * IndexedDB rather than the Cache API, and keyed by song id rather than by URL.
 * The bucket URL is signed and expires within the hour; a pack downloaded on
 * Thursday would stop matching its own cache entry long before Sunday. The id
 * is the thing that doesn't change.
 *
 * Browser-only. Every function answers harmlessly on a server render or in a
 * browser with storage switched off, because a practice list that throws is
 * worse than one that simply says nothing is downloaded.
 */

const DB_NAME = "churchviewer-practice";
const DB_VERSION = 1;
const STORE = "songs";

export type StoredSong = {
  id: string;
  blob: Blob;
  title: string;
  /** When it was put here, so a stale pack can be spotted. */
  storedAt: number;
  contentType: string;
};

function available(): boolean {
  return typeof indexedDB !== "undefined";
}

function open(): Promise<IDBDatabase | null> {
  if (!available()) return Promise.resolve(null);

  return new Promise((resolve) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) {
        request.result.createObjectStore(STORE, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    // Private browsing, a full disk, a browser with storage disabled — all end
    // up here, and all mean the same thing to a caller: nothing is stored.
    request.onerror = () => resolve(null);
  });
}

function run<T>(
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T | null> {
  return open().then(
    (db) =>
      new Promise<T | null>((resolve) => {
        if (!db) return resolve(null);
        try {
          const request = work(db.transaction(STORE, mode).objectStore(STORE));
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      }),
  );
}

/**
 * Keep a recording. The time is stamped here rather than by the caller: it is
 * the store's own bookkeeping, and reading the clock is not something a
 * component is allowed to do on the way past.
 */
export async function putSong(song: Omit<StoredSong, "storedAt">): Promise<boolean> {
  const result = await run(
    "readwrite",
    (store) => store.put({ ...song, storedAt: Date.now() }) as IDBRequest<IDBValidKey>,
  );
  return result !== null;
}

export async function getSong(id: string): Promise<StoredSong | null> {
  return (await run<StoredSong>("readonly", (store) => store.get(id))) ?? null;
}

export async function deleteSong(id: string): Promise<void> {
  await run("readwrite", (store) => store.delete(id) as IDBRequest<undefined>);
}

/** Which songs are already here — one read, rather than one per row. */
export async function storedIds(): Promise<string[]> {
  const keys = await run<IDBValidKey[]>("readonly", (store) => store.getAllKeys());
  return (keys ?? []).map(String);
}

/** Roughly how much room the packs are taking, for the line that says so. */
export async function usedBytes(): Promise<number | null> {
  if (typeof navigator === "undefined" || !navigator.storage?.estimate) return null;
  try {
    const { usage } = await navigator.storage.estimate();
    return usage ?? null;
  } catch {
    return null;
  }
}
