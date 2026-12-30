// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from "vitest";
import { fireEvent, waitFor } from "@testing-library/react";
import { loadPluginApp, renderSlot } from "@get-bb/plugin-sdk/testing/app";
import type { Status } from "../src/dictate";

vi.mock("../src/store", () => ({
  read: async () => ({
    installed: mock.installed,
    language: "auto",
    mode: "refine",
    unload: 0,
    glossary: "",
  }),
  save: async (p: object, patch: object) => {
    mock.save(patch);
    return { ...p, ...patch };
  },
  subscribe: () => () => {},
}));
const mock = vi.hoisted(() => ({
  cancel: vi.fn(),
  start: vi.fn(),
  save: vi.fn(),
  installed: ["en", "ru"],
}));
beforeEach(() => {
  vi.clearAllMocks();
  mock.installed = ["en", "ru"];
});
vi.mock("../src/dictate", () => ({
  dictate(_prefs: unknown, update: (v: Status) => void) {
    mock.start();
    const s = { text: "Test", seconds: 5, language: "en", levels: [] };
    update({ ...s, stage: "recording" });
    return { cancel: mock.cancel, stop: () => update({ ...s, stage: "review" }) };
  },
}));

it("keeps the action separate and inserts edited text without submitting", async () => {
  const app = await loadPluginApp(() => import("../app.js"));
  const registration = app.composerCustomizations[0];
  expect(registration.actions).toHaveLength(1);
  expect(registration.plusMenu).toBeUndefined();
  const popup = registration.experimental_popups![0];
  const slot = renderSlot(popup, {}, { composer: { text: "Existing " } });
  try {
    const record = await slot.findByText("Record");
    expect(mock.start).not.toHaveBeenCalled();
    fireEvent.click(record);
    fireEvent.click(await slot.findByText("Stop"));
    const editor = await slot.findByLabelText("Review transcript");
    fireEvent.change(editor, { target: { value: "Corrected text" } });
    expect(slot.inspection.composer.text).toBe("Existing ");
    fireEvent.click(slot.getByText("Insert into draft"));
    await waitFor(() => expect(slot.inspection.composer.text).toBe("Existing Corrected text"));
    expect(slot.inspection.composer.submits).toEqual([]);
    expect(slot.inspection.rpcCalls).toEqual([]);
  } finally {
    slot.lifecycle.unmount();
  }
  expect(mock.cancel).toHaveBeenCalled();
});

it("keeps mouse presses on the vocabulary summary out of BB's editor focus handler", async () => {
  const app = await loadPluginApp(() => import("../app.js"));
  const slot = renderSlot(app.composerCustomizations[0].experimental_popups![0], {});
  const refocus = vi.fn();
  try {
    fireEvent.click(await slot.findByText("Settings"));
    const summary = slot.getByText("Custom vocabulary");
    document.addEventListener("mousedown", refocus);
    fireEvent.mouseDown(summary);
    fireEvent.click(summary);
    expect(refocus).not.toHaveBeenCalled();
    expect(summary.closest("details")?.open).toBe(true);
  } finally {
    document.removeEventListener("mousedown", refocus);
    slot.lifecycle.unmount();
  }
});

async function mobile() {
  const app = await loadPluginApp(() => import("../app.js"));
  const viewport = Object.assign(new EventTarget(), { height: 844, offsetTop: 0 });
  vi.stubGlobal("visualViewport", viewport);
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  // jsdom doesn't implement native modal dialogs or scrolling.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  const overlay = renderSlot(app.appOverlays[0], {}, { composer: { text: "Draft " } });
  const action = renderSlot(app.composerCustomizations[0].actions![0], {});
  return {
    overlay,
    viewport,
    open: () => fireEvent.click(action.getByRole("button", { name: "TinyASR Live" })),
    dispose: () => {
      action.lifecycle.unmount();
      overlay.lifecycle.unmount();
      Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
      Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
      vi.unstubAllGlobals();
    },
  };
}

it("keeps first-use settings and vocabulary open through keyboard and viewport changes", async () => {
  mock.installed = [];
  const { overlay, viewport, open, dispose } = await mobile();
  try {
    open();
    const dialog = await overlay.findByRole("dialog");
    fireEvent.click(await overlay.findByText("Custom vocabulary"));
    const field = overlay.getByLabelText("Custom vocabulary");
    field.scrollIntoView = vi.fn();
    field.focus();
    fireEvent.change(field, { target: { value: "TinyASR" } });
    viewport.height = 215;
    viewport.offsetTop = 30;
    viewport.dispatchEvent(new Event("resize"));
    expect(dialog.style.getPropertyValue("--ta-height")).toBe("215px");
    expect(dialog.style.getPropertyValue("--ta-top")).toBe("30px");
    expect(field.scrollIntoView).toHaveBeenCalled();
    expect(document.activeElement).toBe(field);
    fireEvent.click(overlay.getByText("Save vocabulary"));
    await waitFor(() => expect(mock.save).toHaveBeenCalledWith({ glossary: "TinyASR" }));
    expect(overlay.getByRole("dialog")).toBe(dialog);
    fireEvent.click(overlay.getByText("Close"));
    expect(overlay.queryByRole("dialog")).toBeNull();
    expect(mock.start).not.toHaveBeenCalled();
  } finally {
    dispose();
  }
});

it("records once per tap and releases the microphone on mobile dismissal", async () => {
  const { overlay, viewport, open, dispose } = await mobile();
  try {
    open();
    await overlay.findByText("Stop");
    viewport.dispatchEvent(new Event("resize"));
    expect(mock.start).toHaveBeenCalledTimes(1);
    fireEvent(overlay.getByRole("dialog"), new Event("cancel"));
    expect(mock.cancel).toHaveBeenCalledTimes(1);
    expect(overlay.queryByRole("dialog")).toBeNull();
    open();
    fireEvent.click(await overlay.findByText("Stop"));
    expect(mock.start).toHaveBeenCalledTimes(2);
    expect(document.activeElement).not.toBe(overlay.getByLabelText("Review transcript"));
    fireEvent.click(overlay.getByText("Insert into draft"));
    expect(overlay.inspection.composer.text).toBe("Draft Test");
    expect(overlay.inspection.composer.submits).toEqual([]);
    expect(overlay.queryByRole("dialog")).toBeNull();
  } finally {
    dispose();
  }
});
