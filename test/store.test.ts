import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { assets } from "../src/assets";
import { files, normalize } from "../src/preferences";
import { fetchStored, read, save } from "../src/store";

const signal = new AbortController().signal;
const progress = () => {};
const data = new Uint8Array([1, 2, 3]);
const sha256 = "039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81";
const original = structuredClone(assets);
beforeEach(async () => {
  await new Promise<void>((resolve, reject) => {
    const r = indexedDB.deleteDatabase("bb.tinyasr-live");
    r.onsuccess = () => resolve();
    r.onerror = () => reject(r.error);
  });
  for (const k of files(["en", "de"])) assets[k] = { ...assets[k], size: 3, sha256 };
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(data)),
  );
});
afterEach(() => {
  Object.assign(assets, original);
  vi.unstubAllGlobals();
});
describe("device language settings", () => {
  it("adds, selects and removes languages without duplicate downloads", async () => {
    const en = await save(normalize(), { installed: ["en"] }, progress, signal);
    const dual = await save(en, { installed: ["en", "ru"], language: "ru" }, progress, signal);
    expect(fetch).toHaveBeenCalledTimes(4);
    expect(await read()).toEqual(dual);
    expect(await save(dual, { installed: ["en"] }, progress, signal)).toEqual(en);
    expect(await fetchStored("en-ru-uk")).toBeDefined();
    await save(en, { installed: [] }, progress, signal);
    expect(await fetchStored("en-ru-uk")).toBeUndefined();
    expect(await read()).toEqual(normalize());
  });
  it("rejects a stale change from another tab", async () => {
    const p = normalize();
    await save(p, { mode: "live" }, progress, signal);
    await expect(save(p, { mode: "final" }, progress, signal)).rejects.toThrow("changed");
    expect((await read()).mode).toBe("live");
  });
  it("discards an interrupted install", async () => {
    const ctrl = new AbortController();
    await expect(
      save(normalize(), { installed: ["en"] }, () => ctrl.abort(), ctrl.signal),
    ).rejects.toThrow();
    expect(await read()).toEqual(normalize());
  });
  it("rejects corrupted model bytes before updating settings", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(new Response(new Uint8Array([0, 0, 0])));
    await expect(save(normalize(), { installed: ["de"] }, progress, signal)).rejects.toThrow(
      "integrity",
    );
    expect(await read()).toEqual(normalize());
  });
});
