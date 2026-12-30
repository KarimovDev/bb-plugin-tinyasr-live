import { assets, revision } from "./assets";
import { difference, normalize, type Preferences } from "./preferences";

const dbName = "bb.tinyasr-live";
const store = "models";
const channel = "tinyasr-live:changed";

async function db() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(dbName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(store);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

async function get<T>(key: string) {
  const database = await db();
  try {
    return await new Promise<T>((resolve, reject) => {
      const req = database.transaction(store).objectStore(store).get(key);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  } finally {
    database.close();
  }
}

export async function read() {
  const value = await get<Preferences & { revision: string }>("settings");
  return normalize(value?.revision === revision ? value : undefined);
}
export function fetchStored(id: string) {
  return get<ArrayBuffer>(assets[id].sha256);
}

export function subscribe(callback: () => void) {
  const bus = new BroadcastChannel(channel);
  bus.onmessage = callback;
  return () => bus.close();
}

// Change the list, shared files and selected language in the same transaction.
// Check for a concurrent change in another tab before deleting any files.
export async function save(
  before: Preferences,
  patch: Partial<Preferences>,
  progress: (n: number) => void,
  signal: AbortSignal,
) {
  const next = normalize({ ...before, ...patch });
  const downloads = difference(next.installed, before.installed);
  const buffers = new Map<string, ArrayBuffer>();
  const total = downloads.reduce((s, id) => s + assets[id].size, 0);
  let done = 0;
  for (const id of downloads) {
    const { path, size, sha256 } = assets[id];
    const url = "https://raw.githubusercontent.com/dkaraush/tinyasr/" + revision + "/" + path;
    const response = await fetch(url, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(180000)]),
      credentials: "omit",
      referrerPolicy: "no-referrer",
      redirect: "error",
      cache: "no-store",
    });
    if (!response.ok || !response.body)
      throw new Error("Model download failed (" + response.status + "). Retry when online.");
    const data = new Uint8Array(size);
    const reader = response.body.getReader();
    let offset = 0;
    for (;;) {
      const { done: eof, value } = await reader.read();
      if (eof) break;
      if (value.length + offset > size) {
        await reader.cancel();
        throw new Error("Unexpected model size.");
      }
      data.set(value, offset);
      offset += value.length;
      progress(Math.floor((100 * (done + offset)) / total));
    }
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", data));
    if (offset !== size || Array.from(hash, (x) => x.toString(16).padStart(2, "0")).join("") !== sha256)
      throw new Error("Model integrity check failed. Please retry.");
    done += offset;
    buffers.set(sha256, data.buffer);
  }
  const database = await db();
  try {
    signal.throwIfAborted();
    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction(store, "readwrite");
      const obj = tx.objectStore(store);
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error ?? new Error("Settings changed. Reopen TinyASR and retry."));
      const prev = obj.get("settings");
      prev.onsuccess = () => {
        const prior = prev.result;
        const changed = prior && prior.revision !== revision;
        if (
          signal.aborted ||
          JSON.stringify(normalize(changed ? undefined : prior)) !== JSON.stringify(before)
        ) {
          tx.abort();
          return;
        }
        if (changed) obj.clear();
        for (const id of difference(before.installed, next.installed)) obj.delete(assets[id].sha256);
        for (const [hash, data] of buffers) obj.put(data, hash);
        obj.put({ ...next, revision }, "settings");
      };
    });
    const bus = new BroadcastChannel(channel);
    bus.postMessage("changed");
    bus.close();
    return next;
  } finally {
    database.close();
  }
}
