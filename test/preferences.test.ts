import { describe, expect, it } from "vitest";
import { languages, assets } from "../src/assets";
import { files, normalize, difference } from "../src/preferences";
import { resampler } from "../src/microphone";

describe("language catalog", () => {
  it("pinpoints every resource", () => {
    expect(Object.keys(languages)).toHaveLength(75);
    expect([...files(Object.keys(languages))].sort()).toEqual(Object.keys(assets).sort());
    for (const asset of Object.values(assets)) {
      expect(asset.size).toBeGreaterThan(0);
      expect(asset.sha256).toMatch(/^[a-f0-9]{64}$/);
    }
  });
  it("cleans invalid stored values", () => {
    expect(
      normalize({
        installed: ["de", "ru", "ru", "constructor", "en-US"],
        language: "xx",
        mode: "bad" as never,
        unload: 999,
      }),
    ).toEqual({
      installed: ["de", "ru"],
      language: "auto",
      mode: "refine",
      unload: 0,
      glossary: "",
    });
  });
  it("keeps the shared pack until the last user language is gone", () => {
    expect(difference(["en", "ru"], ["en"])).toEqual([]);
    expect(difference(["de", "ru"], ["ru"])).toEqual(["fr-de"]);
    expect(difference(["ru"], [])).toEqual(["tinyasr", "silero_vad", "tinylid", "en-ru-uk"]);
  });
  it("retains explicit choices", () => {
    const p = {
      installed: ["en", "ru"],
      language: "ru",
      mode: "live" as const,
      unload: 5,
      glossary: "GraphQL",
    };
    expect(normalize(p)).toEqual(p);
    expect(normalize({ ...p, installed: ["en"] }).language).toBe("auto");
  });
});

describe("microphone", () => {
  it.each([16000, 44100, 48000, 96000])(
    "resamples %i Hz without cumulative drift or volume changes",
    (rate) => {
      const pcm = new Float32Array(rate * 2).fill(0.25);
      const resample = resampler(rate);
      const result = [];
      for (let i = 0; i < pcm.length; i += 2048) result.push(...resample(pcm.slice(i, i + 2048)));
      expect(Math.abs(result.length - 32000)).toBeLessThanOrEqual(1);
      expect(result.every((v) => v === 0.25)).toBe(true);
    },
  );
});

import { encode, wave } from "../src/replay";

it("keeps review playback in mono PCM with accurate length", async () => {
  const data = wave([encode(new Float32Array([0, 1])), encode(new Float32Array([-2, 0.5]))]);
  const buffer = await data.arrayBuffer();
  const view = new DataView(buffer);
  expect(view.getUint32(24, true)).toBe(16000);
  expect(view.getUint32(40, true)).toBe(8);
  expect([...new Int16Array(buffer, 44)]).toEqual([0, 32767, -32767, 16384]);
});
