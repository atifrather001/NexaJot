// Storage for the web version: one IndexedDB database in this browser.

export const STORES = {
  notebooks: 'id', tags: 'id', notes: 'id', bodies: 'id', noteTags: 'note_id', saved: 'id', tasks: 'id',
  versions: 'id', comments: 'id', attachments: 'id', blobs: 'id', templates: 'id', meta: 'key',
} as const;
export type StoreName = keyof typeof STORES;
const ALL = Object.keys(STORES) as StoreName[];

let opening: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('nexajot', 1);
    req.onupgradeneeded = () => {
      for (const name of ALL) {
        const store = req.result.createObjectStore(name, { keyPath: STORES[name] });
        if (name === 'versions' || name === 'comments' || name === 'attachments') store.createIndex('note', 'note_id');
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      // Another tab is upgrading the database, or the browser closed it: reopen on next use.
      db.onversionchange = () => { db.close(); opening = null; };
      db.onclose = () => { opening = null; };
      resolve(db);
    };
    req.onerror = () => reject(req.error);
  }).catch((e) => {
    opening = null;
    throw new Error(`This browser does not let NexaJot store notes (${e?.message ?? e}). A private window can cause this.`);
  });
  return opening;
}

const wait = <T>(req: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

/* eslint-disable @typescript-eslint/no-explicit-any -- rows are typed by the caller */
export interface Tx {
  get<T = any>(store: StoreName, key: string): Promise<T | undefined>;
  all<T = any>(store: StoreName): Promise<T[]>;
  /** Rows of versions, comments or attachments that belong to a note. */
  ofNote<T = any>(store: 'versions' | 'comments' | 'attachments', noteId: string): Promise<T[]>;
  put(store: StoreName, row: object): void;
  del(store: StoreName, key: string): void;
  clear(store: StoreName): void;
}

/**
 * Run `fn` in one transaction over the whole database: everything it writes is
 * saved together, or nothing is. `fn` may only await calls on `t`, because a
 * transaction ends as soon as it has nothing to do.
 */
export async function transact<T>(mode: 'readonly' | 'readwrite', fn: (t: Tx) => Promise<T>): Promise<T> {
  const db = await open();
  const tx = db.transaction(ALL, mode);
  const finished = new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new Error('Saving was interrupted'));
  });
  finished.catch(() => {});
  try {
    const result = await fn({
      get: (s, key) => wait(tx.objectStore(s).get(key)),
      all: (s) => wait(tx.objectStore(s).getAll()),
      ofNote: (s, id) => wait(tx.objectStore(s).index('note').getAll(id)),
      put: (s, row) => void tx.objectStore(s).put(row),
      del: (s, key) => void tx.objectStore(s).delete(key),
      clear: (s) => void tx.objectStore(s).clear(),
    });
    await finished;
    return result;
  } catch (e) {
    try { tx.abort(); } catch { /* already finished */ }
    if ((tx.error ?? (e as Error))?.name === 'QuotaExceededError') {
      throw new Error('This browser has no room left for NexaJot. Nothing was saved. Free up disk space or delete large attachments.');
    }
    throw e;
  }
}
