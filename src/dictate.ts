import { encode, wave } from "./replay";
import { languages } from "./assets";
import { capture } from "./microphone";
import type { Preferences } from "./preferences";
import { acquire } from "./worker";

export type Status = {
  stage: "permission" | "recording" | "processing" | "review";
  text: string;
  language: string;
  seconds: number;
  levels: number[];
  audio?: Blob;
};

export function dictate(p: Preferences, update: (s: Status) => void, fail: (message: string) => void) {
  let state: Status = { stage: "permission", text: "", language: "", seconds: 0, levels: [] };
  const controller = new AbortController();
  const signal = controller.signal;
  let timer: ReturnType<typeof setTimeout>;
  let samples = 0;
  const replay: Int16Array<ArrayBuffer>[] = [];
  function set(patch: Partial<Status>) {
    state = { ...state, ...patch };
    if (!signal.aborted) update(state);
  }
  function close(minutes = 0) {
    clearTimeout(timer);
    controller.abort();
    worker.close(minutes);
    replay.length = 0;
  }
  function error(message: string) {
    if (signal.aborted) return;
    close();
    fail(message);
  }
  const worker = acquire((event) => {
    if (event.type === "language") set({ language: event.value });
    if (event.type === "preview") set({ text: event.value });
    if (event.type === "error") error(event.value);
    if (event.type === "result") {
      if (!event.value.trim())
        return error("No speech detected. Try again or choose a specific language.");
      set({ stage: "review", text: event.value, audio: wave(replay) });
      close(p.unload);
    }
  });
  let mic: ReturnType<typeof capture>;
  function stop() {
    if (state.stage !== "recording") return;
    set({ stage: "processing" });
    mic.stop();
  }
  try {
    update(state);
    mic = capture(
      signal,
      (pcm) => {
        if (signal.aborted) return;
        if (pcm.length + samples > 16000 * 600) {
          stop();
          return;
        }
        samples += pcm.length;
        let peak = 0;
        for (const n of pcm) peak = Math.max(peak, Math.abs(n));
        set({ seconds: Math.floor(samples / 16000), levels: [...state.levels.slice(-47), peak] });
        replay.push(encode(pcm));
        worker.send({ type: "audio", data: pcm });
      },
      () => {
        set({ stage: "processing" });
        clearTimeout(timer);
        timer = setTimeout(() => error("Processing timed out. Try a shorter recording."), 120000);
        worker.send({ type: "finish" });
      },
      error,
    );
    mic.ready
      .then(() => {
        if (signal.aborted) return;
        set({ stage: "recording" });
        timer = setTimeout(stop, 600000);
      })
      .catch((e) =>
        error(
          e.name === "NotAllowedError"
            ? "Allow this site to access your microphone, then retry."
            : "Could not start recording. Check the microphone and audio permissions.",
        ),
      );
    const codes = p.language === "auto" ? p.installed : [p.language];
    worker.send({
      type: "start",
      candidates: Object.fromEntries(codes.map((k) => [k, languages[k]])),
      mode: p.mode,
      glossary: p.glossary,
    });
  } catch (e) {
    close();
    throw e;
  }
  return { stop, cancel: () => close() };
}
