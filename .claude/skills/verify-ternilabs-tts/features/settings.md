# Settings

## Sub-features

- Mode: Single or Bulk (listbox "Mode selection").
- Bulk input: Import CSV or Paste rows (listbox "Bulk input selection").
- Speed: generation speed slider from 0.75 to 1.25 in steps of 0.05. It changes the generated audio and needs a new generation. Its subtitle reads "Playback rate", which is misleading.
- Format: WAV or MP3 Experimental (listbox "Format selection").
- Backend: WASM / CPU or WebGPU (listbox "Backend selection"). WebGPU is enabled only when the browser exposes it.
- Settings persist in `localStorage` under `ternilabs-tts-settings-v1`.

## How to get to it (user POV)

1. Click "Settings" in the toolbar under the text box.
2. Open a row's menu and pick an option, or drag the speed slider.

## Driving it with Playwright

Click `getByRole("button", { name: "Settings" })`. Each menu is a listbox named as above. Options are buttons with class `setting-option`. Read stored values with `page.evaluate(() => localStorage.getItem("ternilabs-tts-settings-v1"))`.

## Gotchas

- Not driven yet in this skill's first run.
- Guess, not checked: headless Chromium has no WebGPU adapter, so the WebGPU option stays disabled there.
