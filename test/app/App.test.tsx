import { fireEvent, render, screen, waitFor, within } from "@testing-library/preact";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  appErrorSignal,
  bulkInputSourceSignal,
  deviceSignal,
  modeSignal,
  outputFormatSignal,
  singleAudioResultSignal,
  statusSignal,
} from "@/features/tts/signals";
import { App } from "@/app/App";

const worker = vi.hoisted(() => ({
  failLoad: false,
}));

vi.mock("@/features/tts/workerClient", () => ({
  createTtsWorkerClient: vi.fn(() => ({
    load: vi.fn(() => (worker.failLoad ? Promise.reject(new Error("Bulk model failed to load.")) : Promise.resolve())),
    generate: vi.fn(() => Promise.resolve({ pcm: new Float32Array([0, 0.25, -0.25, 0]), sampleRate: 24000 })),
    cancel: vi.fn(),
    dispose: vi.fn(),
  })),
}));

describe("App", () => {
  beforeEach(() => {
    worker.failLoad = false;
    modeSignal.value = "bulk";
    bulkInputSourceSignal.value = "paste";
    outputFormatSignal.value = "wav";
    deviceSignal.value = "wasm";
    statusSignal.value = "idle";
    appErrorSignal.value = null;
    singleAudioResultSignal.value = null;
    Object.defineProperty(URL, "createObjectURL", { configurable: true, value: vi.fn(() => "blob:test-audio") });
    Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: vi.fn() });
  });

  it("clears a failed bulk export's error once single mode generates audio", async () => {
    render(<App />);

    fireEvent.input(screen.getByPlaceholderText("Paste CSV rows with id,text columns..."), {
      target: { value: "id,text\nintro,Hello" },
    });
    await waitFor(() => expect(screen.getByRole("button", { name: /Generate audio/ })).toHaveProperty("disabled", false));

    worker.failLoad = true;
    fireEvent.click(screen.getByRole("button", { name: /Generate audio/ }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Unable to export bulk audio"));
    worker.failLoad = false;

    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    fireEvent.click(screen.getByRole("button", { name: "Bulk" }));
    fireEvent.click(within(screen.getByRole("listbox", { name: "Mode selection" })).getByRole("button", { name: "Single" }));
    fireEvent.input(screen.getByPlaceholderText("Enter text to convert to speech..."), {
      target: { value: "Hello again" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Generate audio/ }));

    await waitFor(() => expect(screen.getByRole("region", { name: "Generated audio" })).toBeTruthy());
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
