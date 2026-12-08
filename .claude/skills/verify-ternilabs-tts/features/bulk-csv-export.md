# Bulk CSV export

## Sub-features

- Bulk mode, chosen in Settings under "Mode".
- Input from an imported CSV file or from pasted rows (placeholder "Paste CSV rows with id,text columns..."). Columns are `id,text`, with at most 50 rows.
- Export writes one clip per row into a zip with `results.json`. It uses the File System Access API when the browser has it, or an in-memory zip download when it does not.
- MP3 failures fall back to WAV and are recorded as `mp3_failed_fallback_wav` in `results.json`.

## How to get to it (user POV)

1. Click "Settings", open "Mode", choose "Bulk".
2. Paste rows or import a CSV.
3. Click "Generate audio". The button reads "Exporting zip" while it runs.

## Driving it with Playwright

Not driven yet. If headless Chromium exposes `showSaveFilePicker`, it opens a native dialog that Playwright cannot answer. Remove `window.showSaveFilePicker` in `page.addInitScript` to force the in-memory zip path, then catch the file with `page.waitForEvent("download")`.

## Gotchas

- Untested journey: the advice above is inferred from the README and has not been run.
