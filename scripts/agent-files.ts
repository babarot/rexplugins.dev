/**
 * A Vite plugin that writes what readers without JavaScript need, from
 * public/index.json: the first page of cards inside #grid, JSON-LD and links
 * to the alternates in the head, and plugins.md and llms.txt beside the page.
 * Without the index (a fresh clone, the CI checks) the page is left as is.
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Plugin as VitePlugin } from "vite";
import { jsonLd, llmsTxt, pluginsMarkdown, prerenderGrid } from "../src/lib/agent.ts";
import type { PluginIndex } from "../src/lib/types.ts";

const GRID = '<div class="grid" id="grid"></div>';

export function agentFiles(indexPath = resolve(import.meta.dirname, "../public/index.json")): VitePlugin {
  let index: PluginIndex | null = null;
  return {
    name: "agent-files",
    apply: "build",
    buildStart() {
      index = existsSync(indexPath) ? (JSON.parse(readFileSync(indexPath, "utf8")) as PluginIndex) : null;
      if (!index) this.warn(`${indexPath} not found: building without the prerendered list, plugins.md or llms.txt`);
    },
    transformIndexHtml(html) {
      if (!index) return html;
      if (!html.includes(GRID)) throw new Error(`agent-files: index.html no longer has ${GRID}`);
      const head = [
        '<link rel="alternate" type="text/markdown" href="/plugins.md" title="All plugins, as Markdown">',
        '<link rel="alternate" type="application/json" href="/index.json" title="All plugins, as JSON">',
        `<script type="application/ld+json">${jsonLd(index)}</script>`,
      ].join("\n");
      return html
        .replace("</head>", `${head}\n</head>`)
        .replace(GRID, `<div class="grid" id="grid">${prerenderGrid(index, Date.parse(index.generatedAt))}</div>`);
    },
    generateBundle() {
      if (!index) return;
      this.emitFile({ type: "asset", fileName: "plugins.md", source: pluginsMarkdown(index) });
      this.emitFile({ type: "asset", fileName: "llms.txt", source: llmsTxt(index) });
    },
  };
}
