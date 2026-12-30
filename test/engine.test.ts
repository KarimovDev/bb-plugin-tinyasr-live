import { expect, it, describe } from "vitest";
import { engine, type Output } from "../src/engine";
import { assets, languages } from "../src/assets";
import { readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { createHash } from "node:crypto";

it("rejects an empty selection before reading assets", async () => {
  const run = engine(
    () => {},
    async () => {
      throw new Error("unexpected load");
    },
  );
  await expect(run({ type: "start", mode: "live", candidates: {}, glossary: "" })).rejects.toThrow(
    "Add a language",
  );
});

// Optional offline integration with the real upstream binary. Use a folder
// containing verified asset files and mono Float32 samples of Russian speech.
const dir = process.env.TINYASR_TEST_DIR;
describe.runIf(dir)("real WebAssembly", () => {
  it("recognizes Russian, refines, switches to fixed mode and ignores silence", async () => {
    const events: Output[] = [];
    const run = engine(
      (e) => events.push(e),
      async (id) => {
        const asset = assets[id];
        const file = await readFile(join(dir!, basename(asset.path)));
        expect(createHash("sha256").update(file).digest("hex")).toBe(asset.sha256);
        return Uint8Array.from(file).buffer;
      },
    );
    const audio = new Float32Array(Uint8Array.from(await readFile(join(dir!, "sample.raw"))).buffer);
    for (const mode of ["refine", "live", "final"] as const) {
      events.length = 0;
      const candidates: Record<string, (typeof languages)[string]> =
        mode === "live"
          ? { ru: languages.ru }
          : { en: languages.en, ru: languages.ru, uk: languages.uk };
      await run({ type: "start", mode, candidates, glossary: "" });
      for (let i = 0; i < audio.length; i += 4096)
        await run({ type: "audio", data: audio.slice(i, i + 4096) });
      expect(events.some((e) => e.type === "preview" && e.value)).toBe(mode !== "final");
      await run({ type: "finish" });
      expect(events).toContainEqual({ type: "language", value: "ru" });
      expect(events.at(-1)).toEqual({ type: "result", value: expect.stringMatching(/[а-я]{3}/i) });
    }
    await run({
      type: "start",
      mode: "refine",
      candidates: { en: languages.en, ru: languages.ru },
      glossary: "",
    });
    await run({ type: "audio", data: new Float32Array(40000) });
    await run({ type: "finish" });
    expect(events.at(-1)).toEqual({ type: "result", value: "" });
  }, 120000);
});
