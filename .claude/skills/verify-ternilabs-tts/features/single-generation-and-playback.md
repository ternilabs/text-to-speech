# Single generation and playback

## Sub-features

- Text input with a 1000-character limit and a counter ("85 / 1000").
- "Generate audio" loads the model on first use, then generates one clip.
- The audio card shows "Audio ready.", the filename, a meta line (`Kokoro · WAV · <voice> · <device> · <generation speed>x`), play and pause, a click-to-seek progress bar, and a timer.
- Playback speed buttons `0.75×` to `2×` change how fast the clip plays. They do not regenerate it and do not change the downloaded file.
- "Download generated audio" downloads the clip from its blob URL.

## How to get to it (user POV)

1. Open the app. Single mode is the default.
2. Type text in the box and click "Generate audio".
3. Wait for "Audio ready." under the composer.
4. Click play, pick a speed, or click Download.

## Driving it with Playwright

`drive-single-playback.cjs` covers this whole journey. It checks the speed through the `<audio>` element's `playbackRate` and through measured media time per wall-clock second. It also counts `generate` worker messages, which stay at 1 after a speed change.

## Gotchas

- The first generation downloads the model from Hugging Face. Allow up to 5 minutes. Later runs use the browser cache only inside the same browser profile, and each Playwright launch is a fresh profile.
- Measure playback speed after audio has started. `play()` resolves before the audio clock runs steadily. Sampling at once gave 0.79 media seconds per wall second at 1×. Sampling 400 ms later gave 1.00.
- The speed buttons fade their background over 0.12 s. Read styles at least 300 ms after a click.
- The meta line's `1.00x` is the generation speed from Settings, not the playback speed.
- At a 375 px viewport the page is 387 px wide because `.content-area` and `.composer-card` overflow. This was present before the playback speed buttons were added.
