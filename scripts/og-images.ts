#!/usr/bin/env node
/**
 * Draws the social preview images, 1200x630, from the built site itself:
 * its wordmark, strand, cards and mark, laid out three ways.
 *
 *   public/og/cards.png  the wordmark over real cards: the site's og:image
 *   public/og/hero.png   the hero alone
 *   public/og/mark.png   the dinosaur head beside the wordmark
 *
 * Run it with `npm run og`, which uses the Playwright container so the
 * images come out the same wherever they are drawn. It builds the site, so
 * the cards come from public/index.json as it is; avatars are left out, since
 * a promotional image should not carry people's faces.
 */
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";
import { build, preview } from "vite";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = resolve(ROOT, "public/og");
const PORT = 4180;

/** Shared by the layouts: the header's mark at any size, and the hero's words. */
const HELPERS = `
  window.og = {
    mark(size) {
      const svg = document.querySelector(".brand-mark");
      if (!svg) throw new Error("no .brand-mark on the page");
      // A copy with its own gradient id: the header, hidden, would take the original with it.
      return svg.outerHTML.replaceAll("brand-rex", "og-rex")
        .replace('width="30" height="30"', 'width="' + size + '" height="' + size + '"');
    },
    clear() {
      for (const el of document.body.children) if (!el.matches("canvas, script")) el.style.display = "none";
    },
    tag: '<code style="font:500 .85em var(--mono);color:var(--ink)">rex-plugin</code>',
    url: '<p style="margin:0;font:500 21px var(--mono);color:var(--muted)">rexplugins.dev</p>',
    // The wordmark on the hero's halo, which keeps the strand from showing through it.
    wordmark(style = "") {
      return '<div style="position:relative;display:inline-block">' +
        '<div style="position:absolute;inset:-35% -18%;background:radial-gradient(closest-side,var(--halo) 45%,var(--halo-soft) 70%,transparent)"></div>' +
        '<h1 class="wordmark" style="position:relative;' + style + '">rex<span>plugins</span></h1></div>';
    },
  };
`;

/** Each layout rebuilds the page's body in place, keeping its styles and strand. */
const LAYOUTS: Record<string, string> = {
  cards: `
    const cards = [...document.querySelectorAll("#grid .block")].slice(0, 6).map((c) => c.outerHTML).join("")
      .replace(/<img class="avatar"[^>]*>/g, '<span class="avatar placeholder"></span>');
    og.clear();
    document.body.insertAdjacentHTML("beforeend", \`
      <div style="position:relative;z-index:1;width:1200px;height:630px;overflow:hidden;padding:44px 52px 0;box-sizing:border-box">
        <div style="display:flex;align-items:flex-end;gap:40px">
          \${og.wordmark("font-size:96px")}
          <div style="margin-left:auto;text-align:right;padding-bottom:6px">
            <p style="margin:0 0 12px;font-size:25px;color:var(--muted)">Every GitHub repository tagged \${og.tag},<br>in one place.</p>
            \${og.url}
          </div>
        </div>
        <div class="grid" style="grid-template-columns:repeat(3,1fr);gap:16px;max-width:none;padding:0;margin:34px 0 0">\${cards}</div>
      </div>\`);
  `,
  hero: `
    og.clear();
    document.body.insertAdjacentHTML("beforeend", \`
      <div style="position:relative;z-index:1;width:1200px;height:630px;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center">
        \${og.wordmark()}
        <p class="lede" style="font-size:26px;max-width:none;margin:34px 0 26px">Every GitHub repository tagged <code>rex-plugin</code>, gathered in one place and kept up to date.</p>
        \${og.url}
      </div>\`);
  `,
  mark: `
    og.clear();
    document.body.insertAdjacentHTML("beforeend", \`
      <div style="position:relative;z-index:1;width:1200px;height:630px;display:flex;align-items:center;gap:70px;padding:0 96px;box-sizing:border-box">
        <div style="flex:none">\${og.mark(320)}</div>
        <div>
          \${og.wordmark("font-size:120px")}
          <p style="margin:30px 0 18px;font-size:26px;color:var(--muted)">Every GitHub repository tagged \${og.tag},<br>in one place.</p>
          \${og.url}
        </div>
      </div>\`);
  `,
};

async function main(): Promise<void> {
  await build({ root: ROOT, logLevel: "warn" });
  const server = await preview({ root: ROOT, preview: { port: PORT, strictPort: true }, logLevel: "warn" });
  const browser = await chromium.launch();
  try {
    mkdirSync(OUT, { recursive: true });
    for (const [name, layout] of Object.entries(LAYOUTS)) {
      // A fake clock from now, run the same distance each time: the strand
      // drifts and fades in as on the site, and "Updated 2 days ago" is true.
      const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, colorScheme: "dark" });
      await page.clock.install({ time: new Date() });
      await page.goto(`http://localhost:${PORT}/`);
      await page.waitForSelector("#grid .block");
      await page.evaluate(HELPERS);
      await page.evaluate(layout);
      // CSS animations run on the real clock: end them, so nothing is caught mid-fade.
      await page.addStyleTag({
        content: "*, *::before, *::after { animation: none !important; transition: none !important; }",
      });
      await page.evaluate(() => document.fonts.ready);
      await page.clock.runFor(3000);
      const path = resolve(OUT, `${name}.png`);
      await page.screenshot({ path });
      console.error(`wrote ${path}`);
      await page.close();
    }
  } finally {
    await browser.close();
    await new Promise<void>((done) => server.httpServer.close(() => done()));
  }
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
