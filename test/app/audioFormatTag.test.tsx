import { fireEvent, render, screen, waitFor } from "@testing-library/preact";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "@/app/App";
import { modeSignal, outputFormatSignal, singleAudioResultSignal, statusSignal, textSignal } from "@/features/tts/signals";

const workerClientMock = vi.hoisted(() => ({ load: vi.fn(), generate: vi.fn(), cancel: vi.fn(), dispose: vi.fn() }));

vi.mock("@/features/tts/workerClient", () => ({
  createTtsWorkerClient: vi.fn(() => workerClientMock),
}));

const KOKORO_SAMPLE_RATE = 24000;
const MPEG1_LAYER3_KBPS = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const MPEG2_LAYER3_KBPS = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];

const blobs = new Map<string, Blob>();

const readWavHeader = (bytes: Uint8Array) => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { sampleRate: view.getUint32(24, true), bitsPerSample: view.getUint16(34, true) };
};

const readMp3Kbps = (bytes: Uint8Array) => {
  const sync = bytes.findIndex((byte, index) => byte === 0xff && (bytes[index + 1] & 0xe0) === 0xe0);
  const isMpeg1 = ((bytes[sync + 1] >> 3) & 3) === 3;
  return (isMpeg1 ? MPEG1_LAYER3_KBPS : MPEG2_LAYER3_KBPS)[bytes[sync + 2] >> 4];
};

const generate = async (format: "wav" | "mp3") => {
  outputFormatSignal.value = format;
  render(<App />);
  await waitFor(() => expect(screen.getByRole("button", { name: /Generate audio/i })).toHaveProperty("disabled", false));
  fireEvent.click(screen.getByRole("button", { name: /Generate audio/i }));
  await waitFor(() => expect(statusSignal.value).toBe("ready"));

  const href = screen.getByRole("link", { name: "Download generated audio" }).getAttribute("href") ?? "";
  const file = blobs.get(href);
  if (!file) throw new Error(`no blob behind ${href}`);
  return {
    bytes: new Uint8Array(await file.arrayBuffer()),
    tag: screen.getByRole("region", { name: "Generated audio" }).querySelector(".format-tag")?.textContent,
  };
};

describe("audio card format tag", () => {
  beforeEach(() => {
    blobs.clear();
    modeSignal.value = "single";
    textSignal.value = "Hello from Kokoro.";
    statusSignal.value = "idle";
    singleAudioResultSignal.value = null;

    let count = 0;
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: (blob: Blob) => {
        count += 1;
        const url = `blob:audio-${count}`;
        blobs.set(url, blob);
        return url;
      },
    });
    Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: vi.fn() });
    vi.stubGlobal(
      "AudioContext",
      class {
        decodeAudioData() {
          return Promise.resolve({});
        }

        close() {
          return Promise.resolve();
        }
      },
    );

    const pcm = new Float32Array(KOKORO_SAMPLE_RATE);
    for (let index = 0; index < pcm.length; index += 1) {
      pcm[index] = 0.3 * Math.sin((2 * Math.PI * 440 * index) / KOKORO_SAMPLE_RATE);
    }
    workerClientMock.load.mockResolvedValue(undefined);
    workerClientMock.generate.mockResolvedValue({ pcm, sampleRate: KOKORO_SAMPLE_RATE });
  });

  it("states the sample rate and bit depth written in the downloaded WAV", async () => {
    const { bytes, tag } = await generate("wav");
    const header = readWavHeader(bytes);

    expect(header).toEqual({ sampleRate: 24000, bitsPerSample: 16 });
    expect(tag).toBe("WAV · 24 kHz · 16-bit");
  });

  it("states the bitrate written in the downloaded MP3", async () => {
    const { bytes, tag } = await generate("mp3");

    expect(readMp3Kbps(bytes)).toBe(160);
    expect(tag).toBe("MP3 · 160 kbps");
  });
});
