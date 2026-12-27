import { test as base, expect, type Page } from "@playwright/test";
import type { Plugin, PluginIndex } from "../src/lib/types.ts";

/** The clock every test runs at, so "3 days ago" reads the same each time. */
export const NOW = new Date("2026-12-20T12:00:00Z");

const TOPICS = ["git", "lua", "clipboard", "fzf", "ai", "worktree", "theme", "ssh"];
const LANGUAGES = [
  { name: "Lua", color: "#000080" },
  { name: "Go", color: "#00ADD8" },
  { name: "Rust", color: "#dea584" },
  { name: "Shell", color: "#89e051" },
];

/** 52 plugins: one page of 48 and 4 behind "Show more". */
export function fixtureIndex(count = 52): PluginIndex {
  const day = 86_400_000;
  const plugins: Plugin[] = Array.from({ length: count }, (_, i) => {
    const owner = ["alice", "bob", "carol", "dave"][i % 4] ?? "alice";
    const name = `rex-plugin-${String(i + 1).padStart(2, "0")}`;
    return {
      id: `${owner}/${name}`,
      name,
      owner,
      avatar: null,
      description: `Plugin number ${i + 1}, which does something useful in Rex`,
      url: `https://github.com/${owner}/${name}`,
      homepage: null,
      stars: (count - i) * 3,
      recentStars: i % 9 === 4 ? 3 : 0,
      forks: 0,
      language: LANGUAGES[i % LANGUAGES.length] ?? null,
      license: "MIT",
      topics: [TOPICS[i % TOPICS.length] ?? "git", TOPICS[(i * 3 + 1) % TOPICS.length] ?? "lua"],
      // Offsets chosen so momentum, stars, last update and creation each put a different plugin first.
      createdAt: new Date(NOW.getTime() - ((i * 7 + 30) % count) * day).toISOString(),
      pushedAt: new Date(NOW.getTime() - ((i * 5 + 17) % count) * day).toISOString(),
    };
  });
  return {
    topic: "rex-plugin",
    generatedAt: new Date(NOW.getTime() - 2 * 3_600_000).toISOString(),
    count,
    plugins,
  };
}

/** Points the page at fixture data, a fixed clock, and no outside network. */
export async function stagePage(page: Page, index: PluginIndex | null = fixtureIndex()): Promise<void> {
  await page.clock.setFixedTime(NOW);
  await page.route("**/index.json", (route) =>
    index ? route.fulfill({ json: index }) : route.fulfill({ status: 404, body: "" }),
  );
  // Nothing leaves the machine unless a test stubs it on purpose.
  await page.route(/^https:\/\/(api\.github\.com|avatars\.githubusercontent\.com)\//, (route) => route.abort());
}

export const test = base.extend<{ staged: Page }>({
  staged: async ({ page }, use) => {
    await stagePage(page);
    await use(page);
  },
});

export { expect };
