---
name: verify-ternilabs-tts
description: Launch and drive the TerniLabs Text-to-Speech web app (Vite, Preact, Kokoro.js in the browser) with headless Chromium to verify a change where a user meets it.
disable-model-invocation: true
---

# Verify TerniLabs Text-to-Speech

The app is a browser-only web UI. It has no backend and no database. Speech generation runs in a Web Worker that downloads the Kokoro model (`onnx-community/Kokoro-82M-v1.0-ONNX`, `q8` on WASM) from Hugging Face on first use, so the first generation needs network access.

The feature map is in `features/README.md` beside this file.

## Launch

Run from the repository root. Port 5199 keeps this instance apart from the user's own `npm run dev` on 5173.

```bash
npm ci
npx vite --port 5199 --strictPort --host 127.0.0.1
```

Run the Vite command in the background. It is ready when `http://127.0.0.1:5199/` returns the page with `<title>TerniLabs Text-to-Speech</title>`. The model loads on the first click of "Generate audio", not at start.

## Doctor

```bash
curl -s --max-time 10 http://127.0.0.1:5199/ | grep -o "<title>[^<]*</title>"
ss -ltnp | grep ':5199 '
```

The first prints `<title>TerniLabs Text-to-Speech</title>`. The second shows the PID of the Vite process this run started. Another PID means the port is not ours: stop and pick another port.

## Drive

The project has no browser tests and no Playwright dependency. Use Playwright 1.63.0 from npx, with the headless Chromium build it needs:

```bash
npm exec --yes --package=playwright@1.63.0 -- playwright install chromium-headless-shell
PW_BIN=$(npm exec --yes --package=playwright@1.63.0 -- which playwright)
PW_MODULES=$(dirname "$(dirname "$PW_BIN")")
```

Selectors that hold:

- Text input: `textarea.composer-textarea` (placeholder "Enter text to convert to speech...").
- Generate: `getByRole("button", { name: "Generate audio" })`. While busy, the button reads "Loading model" or "Generating", or is replaced by "Cancel".
- Result: `getByText("Audio ready.")`, then the `.audio-card` section with its hidden `<audio>`, the play button "Play generated audio", the link "Download generated audio", and the group "Playback speed" with buttons `0.75×`, `1×`, `1.25×`, `1.5×`, `2×`.
- Toolbar: buttons "Settings", "Select model", "Select voice".

Worker traffic is visible by wrapping `Worker.prototype.postMessage` in `page.addInitScript`. Each message has a `type`: `load`, `generate` or `cancel`.

Single generation and playback speed:

```bash
EV=.mpdev/evidence/verify-ternilabs-tts/$(date +%Y%m%d-%H%M%S)
NODE_PATH="$PW_MODULES" node .claude/skills/verify-ternilabs-tts/drive-single-playback.cjs http://127.0.0.1:5199/ "$EV" "1.5×"
NODE_PATH="$PW_MODULES" node .claude/skills/verify-ternilabs-tts/drive-single-playback.cjs http://127.0.0.1:5199/ "$EV-mobile" "2×" 375
```

## Evidence

Each drive writes to the folder it is given, under `.mpdev/evidence/verify-ternilabs-tts/`. Cleanup leaves it in place. The tracked `.gitignore` does not list `.mpdev/`, so keep it out of git with `git check-ignore -q .mpdev/ || echo .mpdev/ >> "$(git rev-parse --git-common-dir)/info/exclude"` before the first drive.

- `result.json`: the player state before and after the speed click (`src`, `playbackRate`, `defaultPlaybackRate`, download `href`, count of `generate` messages, pressed buttons). It also holds the measured media seconds per wall second at 1× and at the chosen speed.
- `before.png`, `after.png`: full-page screenshots.
- `console.log`: the page's console output.

## Cleanup

Stop the Vite process this run started, by its PID from the doctor step (`kill <pid>`). Never kill by process name. Keep `.mpdev/evidence/`.

## Helpers

- `drive-single-playback.cjs <base url> <evidence dir> [rate label] [viewport width]`: types text, generates one clip and waits up to 5 minutes for "Audio ready.". It then clicks the speed button and writes the evidence above. It exits 0 when the drive finished. The caller reads `result.json` to judge the result.
