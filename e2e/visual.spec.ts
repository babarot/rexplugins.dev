import type { Page } from "@playwright/test";
import { expect, stagePage, test } from "./fixtures.ts";

/**
 * Whole-page screenshots, to catch a style change breaking a part of the page
 * no other test looks at. The strand is drawn once (reduced motion), on fixed
 * data and a fixed clock, so every run draws the same pixels.
 */
const THEMES = ["dark", "light"] as const;
const SIZES = [
  { name: "desktop", width: 1280, height: 900 },
  { name: "phone", width: 390, height: 844 },
] as const;

async function ready(page: Page): Promise<void> {
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator("#grid .block")).toHaveCount(48);
}

for (const theme of THEMES) {
  for (const size of SIZES) {
    test.describe(`${theme}, ${size.name}`, () => {
      test.use({ colorScheme: theme, viewport: { width: size.width, height: size.height } });
      test.skip(process.platform !== "linux", "screenshots are taken in the Playwright container");

      test("list", async ({ page }) => {
        await stagePage(page);
        await page.goto("/");
        await ready(page);
        await expect(page).toHaveScreenshot(`list-${theme}-${size.name}.png`, { fullPage: true });
      });

      test("guide", async ({ page }) => {
        await stagePage(page);
        await page.goto("/#get-listed");
        await ready(page);
        await expect(page).toHaveScreenshot(`guide-${theme}-${size.name}.png`, { fullPage: true });
      });
    });
  }
}
