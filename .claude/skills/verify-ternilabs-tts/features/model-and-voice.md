# Model and voice

## Sub-features

- "Select model" opens the listbox "Model selector". Kokoro is the model.
- "Select voice" opens the listbox "Voice selector", with voices in groups (each a `role="group"` named by its label). The default voice is `af_heart`.

## How to get to it (user POV)

1. Click the model or voice button in the toolbar under the text box.
2. Pick an entry. The button shows the choice.

## Driving it with Playwright

Click `getByRole("button", { name: "Select voice" })`, then an option inside `getByRole("listbox", { name: "Voice selector" })`. Generate a clip and read the voice from the audio card's meta line.

## Gotchas

- Not driven yet in this skill's first run.
