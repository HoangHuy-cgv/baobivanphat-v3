import { chromium } from "@playwright/test";
import path from "node:path";
import { pathToFileURL } from "node:url";

const dir = path.resolve(import.meta.dirname);
const pageUrl = pathToFileURL(path.join(dir, "index.html")).href;
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1920, height: 1080 },
  deviceScaleFactor: 1,
});

for (const variant of ["a", "b", "c"]) {
  for (const state of ["list", "view", "create"]) {
    const file = path.join(dir, `${variant}-${state}.png`);
    await page.goto(`${pageUrl}?v=${variant}&s=${state}&shot=1`);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: file });
    console.log(file);
  }
}

await browser.close();
