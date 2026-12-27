import { describe, expect, it } from "vitest";
import { jsonLd, llmsTxt, pluginsMarkdown, prerenderGrid } from "./agent.ts";
import { PAGE_SIZE } from "./catalog.ts";
import { plugin } from "./test-data.ts";
import type { PluginIndex } from "./types.ts";

function index(plugins = [plugin()]): PluginIndex {
  return { topic: "rex-plugin", generatedAt: "2026-12-20T00:00:00.000Z", count: plugins.length, plugins };
}

const few = index([
  plugin({ name: "rex-low", stars: 1, recentStars: 1, topics: ["lua", "git"] }),
  plugin({ name: "rex-high", stars: 9, description: "Two\nlines", language: null, topics: [] }),
]);

describe("prerenderGrid", () => {
  it("draws the first page, fastest growing first", () => {
    const many = index(Array.from({ length: PAGE_SIZE + 5 }, (_, i) => plugin({ name: `rex-${i}`, recentStars: i })));
    const html = prerenderGrid(many, Date.parse(many.generatedAt));
    expect(html.match(/class="block"/g)).toHaveLength(PAGE_SIZE);
    const top = `<b>rex-${PAGE_SIZE + 4}</b>`;
    expect(html.indexOf(top)).toBeGreaterThan(-1);
    expect(html.indexOf(top)).toBeLessThan(html.indexOf(`<b>rex-${PAGE_SIZE + 3}</b>`));
    expect(html).not.toContain("<b>rex-0</b>");
  });
});

describe("pluginsMarkdown", () => {
  it("lists every plugin on one line, most stars first, with the topics worth showing", () => {
    const lines = pluginsMarkdown(few)
      .split("\n")
      .filter((l) => l.startsWith("- "));
    expect(lines).toEqual([
      "- [alice/rex-high](https://github.com/alice/rex-high): Two lines (9 stars; updated 2026-01-01)",
      "- [alice/rex-low](https://github.com/alice/rex-low): Does a thing in Rex (1 stars; Lua; updated 2026-01-01; topics: git)",
    ]);
  });

  it("says how many there are and when the list last changed", () => {
    expect(pluginsMarkdown(few)).toContain("2 plugins. The list last changed at 2026-12-20T00:00:00.000Z.");
  });
});

describe("llmsTxt", () => {
  it("opens with a title and a summary, and points to the data", () => {
    const text = llmsTxt(few);
    expect(text.startsWith("# Rex plugins\n\n> ")).toBe(true);
    expect(text).toContain("(https://rexplugins.dev/plugins.md)");
    expect(text).toContain("(https://rexplugins.dev/index.json)");
  });
});

describe("jsonLd", () => {
  it("describes the site and lists the plugins, fastest growing first", () => {
    const data = JSON.parse(jsonLd(few));
    const list = data["@graph"][1];
    expect(list.numberOfItems).toBe(2);
    expect(list.itemListElement.map((e: { item: { name: string } }) => e.item.name)).toEqual(["rex-low", "rex-high"]);
    expect(list.itemListElement[1].item).not.toHaveProperty("programmingLanguage");
  });

  it("cannot close the script tag it goes in", () => {
    const sly = index([plugin({ description: "</script><script>alert(1)</script>" })]);
    expect(jsonLd(sly)).not.toContain("</script>");
    expect(JSON.parse(jsonLd(sly))["@graph"][1].itemListElement[0].item.description).toContain("</script>");
  });
});
