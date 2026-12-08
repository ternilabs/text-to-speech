#!/usr/bin/env node
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const [baseUrl, evidenceDir, rateLabel = "1.5×", viewportWidth = "1100"] = process.argv.slice(2);
if (!baseUrl || !evidenceDir) {
  console.error("usage: drive-single-playback.cjs <base url> <evidence dir> [rate label] [viewport width]");
  process.exit(2);
}
fs.mkdirSync(evidenceDir, { recursive: true });

const readPlayer = (page) =>
  page.evaluate(() => {
    const audio = document.querySelector(".audio-card audio");
    return {
      src: audio?.getAttribute("src") ?? null,
      playbackRate: audio?.playbackRate ?? null,
      defaultPlaybackRate: audio?.defaultPlaybackRate ?? null,
      download: document.querySelector(".audio-card a[download]")?.getAttribute("href") ?? null,
      generateRequests: window.__workerMessages.filter((type) => type === "generate").length,
      pressed: [...document.querySelectorAll(".audio-card [aria-pressed='true']")].map((el) => el.textContent),
    };
  });

const measurePlayback = (page, wallMs) =>
  page.evaluate(async (ms) => {
    const audio = document.querySelector(".audio-card audio");
    audio.currentTime = 0;
    await audio.play();
    await new Promise((resolve) => setTimeout(resolve, 400));
    const startMedia = audio.currentTime;
    const startWall = performance.now();
    await new Promise((resolve) => setTimeout(resolve, ms));
    const mediaAdvance = audio.currentTime - startMedia;
    const wallAdvance = (performance.now() - startWall) / 1000;
    audio.pause();
    return { mediaAdvance, wallAdvance, ratio: mediaAdvance / wallAdvance };
  }, wallMs);

(async () => {
  const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  const page = await browser.newPage({ viewport: { width: Number(viewportWidth), height: 900 } });
  const log = [];
  page.on("console", (msg) => log.push(`[${msg.type()}] ${msg.text()}`));
  await page.addInitScript(() => {
    window.__workerMessages = [];
    const original = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (message, ...rest) {
      window.__workerMessages.push(message?.type);
      return original.call(this, message, ...rest);
    };
  });

  await page.goto(baseUrl);
  await page.locator("textarea.composer-textarea").fill("Playback speed check. This sentence should play faster without being generated again.");
  await page.getByRole("button", { name: "Generate audio" }).click();
  await page.getByText("Audio ready.").waitFor({ timeout: 300_000 });

  const before = await readPlayer(page);
  const playbackAt1 = await measurePlayback(page, 1500);
  await page.screenshot({ path: path.join(evidenceDir, "before.png") });

  await page.getByRole("group", { name: "Playback speed" }).getByRole("button", { name: rateLabel }).click();
  const after = await readPlayer(page);
  const playbackAtRate = await measurePlayback(page, 1500);
  await page.screenshot({ path: path.join(evidenceDir, "after.png") });

  const result = { rateLabel, before, playbackAt1, after, playbackAtRate };
  fs.writeFileSync(path.join(evidenceDir, "result.json"), JSON.stringify(result, null, 2));
  fs.writeFileSync(path.join(evidenceDir, "console.log"), log.join("\n"));
  console.log(JSON.stringify(result, null, 2));
  await browser.close();
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
