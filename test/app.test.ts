// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import { fireEvent, waitFor } from "@testing-library/react";
import { loadPluginApp, renderSlot } from "@get-bb/plugin-sdk/testing/app";
import type { Status } from "../src/dictate";

vi.mock("../src/store", () => ({
  read: async () => ({
    installed: ["en", "ru"],
    language: "auto",
    mode: "refine",
    unload: 0,
    glossary: "",
  }),
  subscribe: () => () => {},
}));
const mock = vi.hoisted(() => ({ cancel: vi.fn(), start: vi.fn() }));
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
