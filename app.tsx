import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { definePluginApp, useComposer, useComposers } from "@get-bb/plugin-sdk/app";
import { languages } from "./src/assets";
import { expiry, difference, files, modes, size, type Preferences } from "./src/preferences";
import { read, save, subscribe } from "./src/store";
import { unload } from "./src/worker";
import { dictate, type Status } from "./src/dictate";
import { css } from "./src/style";

function Wave() {
  return (
    <svg viewBox="0 0 32 32" width="19" height="19" aria-hidden="true">
      <path
        d="M3 14v4m6-10v16m7-21v26m7-19v12m6-8v4"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}
// A layout change can remount an open popup. Only a fresh action may
// request microphone access. Consume that intent exactly once.
let pending: { key: string; at: number } | undefined;
let openDialog: ((key: string) => void) | undefined;
function Button() {
  const c = useComposer();
  return (
    <button
      type="button"
      title="TinyASR Live"
      aria-label="TinyASR Live"
      className="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
      onMouseDown={(event) => event.preventDefault()}
      onClick={(event) => {
        pending = { key: c.key, at: Date.now() };
        // Choose once per tap. The keyboard and rotation can change BB's
        // composer layout while this session is open.
        if (
          openDialog &&
          typeof HTMLDialogElement !== "undefined" &&
          typeof HTMLDialogElement.prototype.showModal === "function" &&
          window.matchMedia("(max-width: 767px), (any-pointer: coarse)").matches
        ) {
          event.currentTarget.focus({ preventScroll: true });
          openDialog(c.key);
          return;
        }
        if (!c.experimental_openPopup("listen")) pending = undefined;
      }}
    >
      <Wave />
    </button>
  );
}

function useOptions() {
  const [p, set] = useState<Preferences>();
  const [message, show] = useState("");
  const [progress, percent] = useState<number>();
  const writing = useRef<AbortController | null>(null);
  useEffect(() => {
    let active = true;
    const refresh = () =>
      read()
        .then((value) => {
          if (active) set(value);
        })
        .catch(() => show("Enable browser storage to install languages."));
    void refresh();
    const unsubscribe = subscribe(() => {
      unload();
      void refresh();
    });
    return () => {
      active = false;
      writing.current?.abort();
      unsubscribe();
    };
  }, []);
  async function change(patch: Partial<Preferences>) {
    if (!p || writing.current) return;
    const controller = new AbortController();
    writing.current = controller;
    show("");
    percent(0);
    try {
      const next = await save(p, patch, percent, controller.signal);
      if (patch.installed || patch.unload !== undefined || patch.language) unload();
      set(next);
    } catch (e) {
      if (!controller.signal.aborted)
        show(e instanceof Error ? e.message : "Could not store models on this device.");
    } finally {
      percent(undefined);
      writing.current = null;
    }
  }
  return { p, message, progress, change, abort: () => writing.current?.abort() };
}
type Options = ReturnType<typeof useOptions>;

function OptionsPanel({ options: o }: { options: Options }) {
  const [query, search] = useState("");
  const [glossary, edit] = useState<string>();
  const { p, progress, change } = o;
  if (!p) return null;
  const { installed } = p;
  const available = Object.keys(languages).filter(
    (k) =>
      !installed.includes(k) &&
      (languages[k].name + " " + k + " " + new Intl.DisplayNames([k], { type: "language" }).of(k))
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
  );
  const disabled = progress !== undefined;
  const install = (keys: string[]) => change({ installed: [...new Set([...installed, ...keys])] });
  return (
    <div className="col">
      <div className="box col">
        <label className="row control">
          Language
          <select
            disabled={disabled}
            value={p.language}
            onChange={(e) => change({ language: e.target.value })}
          >
            <option value="auto">Auto detect</option>
            {installed.map((k) => (
              <option key={k} value={k}>
                {languages[k].name}
              </option>
            ))}
          </select>
        </label>
        <label className="row control">
          Recognition
          <select
            disabled={disabled}
            value={p.mode}
            onChange={(e) => change({ mode: e.target.value as Preferences["mode"] })}
          >
            {Object.entries(modes).map(([v, label]) => (
              <option key={v} value={v}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="row control">
          Unload after use
          <select
            disabled={disabled}
            value={p.unload}
            onChange={(e) => change({ unload: Number(e.target.value) })}
          >
            {expiry.map((n) => (
              <option key={n} value={n}>
                {n ? "After " + n + (n === 1 ? " minute" : " minutes") : "Immediately"}
              </option>
            ))}
          </select>
        </label>
        <div className="muted">
          {p.mode === "refine"
            ? "See live text, then refine the recording when you stop."
            : p.mode === "live"
              ? "See the running transcript and use it when you stop."
              : "Process the full recording after you stop."}{" "}
          {p.unload
            ? "Keep the model in memory between recordings."
            : "Release model memory after each recording."}
        </div>
        <details>
          <summary>Custom vocabulary</summary>
          <div className="col" style={{ marginTop: 10 }}>
            <textarea
              rows={3}
              maxLength={2048}
              placeholder="Add names or technical terms, one per line"
              aria-label="Custom vocabulary"
              value={glossary ?? p.glossary}
              onChange={(e) => edit(e.target.value)}
            />
            <button
              type="button"
              className="btn"
              disabled={disabled || glossary === undefined || glossary === p.glossary}
              onClick={() => void change({ glossary })}
            >
              Save vocabulary
            </button>
          </div>
        </details>
      </div>
      {disabled && (
        <div role="status" className="row">
          <progress
            max={100}
            style={{ flex: 1, minWidth: 0, accentColor: "var(--accent)" }}
            value={progress}
          />
          {progress}%
          <button type="button" className="btn" onClick={o.abort}>
            Cancel
          </button>
        </div>
      )}
      {installed.length === 0 ? (
        <div className="box col" style={{ background: "var(--soft)" }}>
          <strong>Choose your first languages</strong>
          <div>
            English, Russian and Ukrainian share one model. Add all three or pick individual languages
            below.
          </div>
          <button
            type="button"
            className="primary"
            disabled={disabled}
            onClick={() => install(["en", "ru", "uk"])}
          >
            Download all three · {size(files(["en"]))}
          </button>
        </div>
      ) : (
        <div>
          <div className="row">
            <strong>Installed on this device · {installed.length}</strong>
            <span className="tag">{size(files(installed))}</span>
          </div>
          <div className="list">
            {installed.map((k) => {
              const next = installed.filter((code) => code !== k);
              const freed = difference(installed, next);
              return (
                <div key={k} className="row item">
                  <div>
                    {languages[k].name}{" "}
                    <span className="muted">
                      {freed.length ? "· Frees " + size(freed) : "· Shared model"}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={disabled}
                    className="remove"
                    aria-label={"Remove " + languages[k].name}
                    onClick={() => change({ installed: next })}
                  >
                    Remove
                  </button>
                </div>
              );
            })}
          </div>
          <div className="muted">
            Auto detects one language per recording among those installed. Shared files are removed with
            the last language.
          </div>
        </div>
      )}
      <input
        aria-label="Find a language"
        placeholder="Search 75 languages"
        type="search"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      <div className="list">
        {!available.length && <span className="muted">No more matching languages</span>}
        {available.map((k) => {
          const missing = difference([...installed, k], installed);
          return (
            <div className="row item" key={k}>
              <span>{languages[k].name}</span>
              <button
                type="button"
                className="btn"
                aria-label={"Add " + languages[k].name}
                disabled={disabled}
                onClick={() => install([k])}
              >
                {missing.length ? "↓ " + size(missing) : "Add"}
              </button>
            </div>
          );
        })}
      </div>
      <div className="muted">
        Downloads come from GitHub. Models and settings stay in this browser. Clearing site data removes
        them.
      </div>
    </div>
  );
}
function Settings() {
  const o = useOptions();
  return (
    <div className="ta">
      <style>{css}</style>
      {o.message && (
        <div className="error" role="alert">
          {o.message}
        </div>
      )}
      <OptionsPanel options={o} />
    </div>
  );
}
function Replay({ audio }: { audio: Blob }) {
  const player = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    const el = player.current!;
    const url = URL.createObjectURL(audio);
    el.src = url;
    return () => {
      el.pause();
      el.removeAttribute("src");
      URL.revokeObjectURL(url);
    };
  }, [audio]);
  return (
    <audio
      controls
      controlsList="nodownload"
      aria-label="Review recording"
      ref={player}
      style={{ width: "100%", height: 35 }}
    />
  );
}
// Preserve a finished review only during a responsive layout
// change. Closing the popup or switching drafts drops this transient copy.
let moving: { key: string; status: Status } | undefined;
function Transcript({
  status: s,
  edit,
  mobile,
}: {
  status: Status;
  edit: (v: string) => void;
  mobile: boolean;
}) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = end.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [s.text]);
  if (s.stage === "review")
    return (
      <textarea
        autoFocus={!mobile}
        dir="auto"
        aria-label="Review transcript"
        className="transcript"
        rows={5}
        value={s.text}
        onChange={(e) => edit(e.target.value)}
      />
    );
  return (
    <div className="col">
      <div className="meter" aria-hidden="true">
        {Array.from({ length: 48 }, (_, i) => (
          <i
            key={i}
            style={{ height: 3 + Math.min(31, (s.levels[i + s.levels.length - 48] ?? 0) * 86) }}
          />
        ))}
      </div>
      <div ref={end} className="transcript box" dir="auto" aria-live="polite">
        {s.text || (
          <span className="muted">
            {s.stage === "permission"
              ? "Waiting for microphone access…"
              : s.stage === "processing"
                ? "Transcribing…"
                : s.language
                  ? "Listening…"
                  : "Detecting language…"}
          </span>
        )}
      </div>
    </div>
  );
}
function Popup() {
  const composer = useComposer();
  return (
    <Panel
      composerKey={composer.key}
      composer={composer}
      close={() => composer.experimental_closePopup()}
      mobile={false}
    />
  );
}

// Keep the mobile session outside the editor form and its dismissible drawer.
// Only subscribe to drafts while the dialog is actually open.
function Overlay() {
  const [key, setKey] = useState<string>();
  useLayoutEffect(() => {
    openDialog = setKey;
    return () => {
      openDialog = undefined;
    };
  }, []);
  return key ? <MobileDialog key={key} composerKey={key} close={() => setKey(undefined)} /> : null;
}

type Session = { composerKey: string; close: () => void };
function MobileDialog({ composerKey, close }: Session) {
  const composer = useComposers().find((c) => c.key === composerKey);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (composer) return;
    // A layout change can briefly unregister the original editor.
    const timer = window.setTimeout(close, 800);
    return () => window.clearTimeout(timer);
  }, [composer, close]);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    const viewport = window.visualViewport;
    function resize() {
      if (!viewport) return;
      dialog.style.setProperty("--ta-height", viewport.height + "px");
      dialog.style.setProperty("--ta-top", viewport.offsetTop + "px");
      const field = document.activeElement;
      if (field?.matches("input, textarea") && dialog.contains(field)) {
        field.scrollIntoView({ block: "nearest" });
      }
    }
    resize();
    dialog.showModal();
    viewport?.addEventListener("resize", resize);
    viewport?.addEventListener("scroll", resize);
    return () => {
      viewport?.removeEventListener("resize", resize);
      viewport?.removeEventListener("scroll", resize);
      dialog.close();
    };
  }, []);
  return (
    <dialog className="ta-dialog" ref={ref} aria-label="TinyASR Live" onCancel={close}>
      <Panel composerKey={composerKey} composer={composer} close={close} mobile />
    </dialog>
  );
}

function Panel({
  composerKey,
  composer,
  close,
  mobile,
}: Session & { composer: ReturnType<typeof useComposer> | undefined; mobile: boolean }) {
  const o = useOptions();
  const p = o.p;
  const active = useRef<ReturnType<typeof dictate> | null>(null);
  const [s, set] = useState<Status>();
  const last = useRef(s);
  useLayoutEffect(() => {
    if (!mobile && !pending && moving?.key === composerKey) set(moving.status);
    moving = undefined;
  }, [composerKey, mobile]);
  last.current = s;
  useLayoutEffect(
    () => () => {
      if (!mobile && last.current?.stage === "review") {
        const snapshot = { key: composerKey, status: last.current };
        moving = snapshot;
        setTimeout(() => {
          if (moving === snapshot) moving = undefined;
        }, 800);
      }
    },
    [composerKey, mobile],
  );
  const [error, fail] = useState("");
  const [options, manage] = useState(false);
  const once = useRef(false);
  function start() {
    if (!p?.installed.length || active.current) return;
    fail("");
    try {
      active.current = dictate(p, set, (message) => {
        active.current = null;
        set(undefined);
        fail(message);
      });
    } catch (e) {
      set(undefined);
      fail(e instanceof Error ? e.message : "Could not start the recognizer.");
    }
  }
  function reset() {
    active.current?.cancel();
    active.current = null;
    set(undefined);
    fail("");
  }
  useEffect(
    () => () => {
      active.current?.cancel();
      active.current = null;
    },
    [composerKey],
  );
  useEffect(() => {
    if (!p || !composer || once.current) return;
    once.current = true;
    const clicked = pending?.key === composerKey && Date.now() - pending.at < 5000;
    pending = undefined;

    if (!p.installed.length) manage(true);
    else if (clicked) start();
  }, [p, composer, composerKey]);
  const review = s?.stage === "review";
  const setup = options || !p?.installed.length;
  return (
    <div
      className="ta"
      role="group"
      aria-label="TinyASR dictation"
      onMouseDown={(event) => event.stopPropagation()}
    >
      <style>{css}</style>
      <div className="col pop">
        <div className="row">
          <div className="mark heading">
            <Wave /> TinyASR Live
          </div>
          {s ? (
            <span className="tag">
              {review
                ? "Review"
                : s.stage === "processing"
                  ? "Processing"
                  : s.stage === "permission"
                    ? "Starting"
                    : "Recording"}
            </span>
          ) : (
            <button type="button" className="remove" onClick={close}>
              Close
            </button>
          )}
        </div>
        {(error || o.message) && (
          <div className="error" role="alert">
            {error || o.message}
          </div>
        )}
        {s ? (
          <>
            <div className="row">
              <span className="muted">
                {s.language ? languages[s.language].name : "Auto detect"} · {p && modes[p.mode]}
              </span>
              <span className="timer">
                {Math.floor(s.seconds / 60)}:{String(s.seconds % 60).padStart(2, "0")}
              </span>
            </div>
            {review && s.audio && <Replay audio={s.audio} />}
            <Transcript status={s} edit={(text) => set({ ...s, text })} mobile={mobile} />
            <div className="row">
              <button type="button" className="btn" onClick={reset}>
                {review ? "Discard" : "Cancel"}
              </button>
              {review ? (
                <button
                  type="button"
                  className="primary start"
                  disabled={!composer || !s.text.trim()}
                  onClick={() => {
                    if (!composer) return;
                    try {
                      composer.insert(s.text.trim(), { at: "cursor" });
                    } catch {
                      fail("The draft is unavailable. Try again or copy the transcript.");
                      return;
                    }
                    last.current = undefined;
                    set(undefined);
                    close();
                  }}
                >
                  Insert into draft
                </button>
              ) : (
                <button
                  type="button"
                  className="primary start"
                  disabled={s.stage !== "recording"}
                  onClick={() => active.current?.stop()}
                >
                  Stop
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            {p && p.installed.length > 0 && (
              <div className="row">
                <button
                  type="button"
                  className="btn"
                  disabled={o.progress !== undefined}
                  onClick={() => manage(!options)}
                >
                  {options ? "Back" : "Settings"}
                </button>
                <button
                  type="button"
                  className="primary"
                  disabled={o.progress !== undefined}
                  onClick={start}
                >
                  Record
                </button>
              </div>
            )}
            {setup ? (
              <OptionsPanel options={o} />
            ) : (
              p && (
                <label className="row control">
                  <span className="muted">{modes[p.mode]} · On device</span>
                  <select
                    aria-label="Language"
                    value={p.language}
                    disabled={o.progress !== undefined}
                    onChange={(e) => o.change({ language: e.target.value })}
                  >
                    <option value="auto">Auto detect</option>
                    {p.installed.map((k) => (
                      <option key={k} value={k}>
                        {languages[k].name}
                      </option>
                    ))}
                  </select>
                </label>
              )
            )}
          </>
        )}
      </div>
    </div>
  );
}
export default definePluginApp((app) => {
  app.slots.experimental_appOverlay({ id: "mobile-dictation", component: Overlay });
  app.composer.customize({
    id: "dictation",
    actions: [{ id: "record", component: Button }],
    experimental_popups: [{ id: "listen", label: "TinyASR Live", component: Popup }],
  });
  app.slots.settingsSection({
    id: "preferences",
    title: "TinyASR Live",
    description: "Local speech recognition in this browser",
    component: Settings,
  });
});
