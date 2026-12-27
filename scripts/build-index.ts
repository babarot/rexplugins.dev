#!/usr/bin/env node
/**
 * Collects every public repository tagged with the GitHub topic "rex-plugin"
 * and writes the index.json that the site reads.
 *
 * Usage: node scripts/build-index.ts [--out public/index.json] [--history <dir>]
 * --history: the stars directory of the data branch. Without it, recentStars is null.
 * Token: GITHUB_TOKEN, or `gh auth token` when it is unset.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { collectListed } from "./lib/collect.ts";
import { isStale, parseRecord, recentStars, type StarHistory, utcDate, windowDates } from "./lib/history.ts";
import { buildIndex, toPlugins } from "./lib/plugins.ts";

function readHistory(dir: string, today: string): StarHistory {
  if (!existsSync(dir)) throw new Error(`no star history at ${dir}`);
  const days = windowDates(today).filter((day) => existsSync(join(dir, `${day}.json`)));
  return new Map(days.map((day) => [day, parseRecord(readFileSync(join(dir, `${day}.json`), "utf8"))]));
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: { out: { type: "string", default: "public/index.json" }, history: { type: "string" } },
  });
  const out = resolve(values.out);
  const now = new Date();
  const today = utcDate(now);
  const history = values.history ? readHistory(resolve(values.history), today) : null;
  if (history && isStale(history, today)) {
    // The form GitHub Actions shows on the run's page.
    console.error("::warning::No star record for two days; check the Record stars workflow");
  }
  const plugins = toPlugins(await collectListed(now), (r) => (history ? recentStars(r, history, today) : null));
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, `${JSON.stringify(buildIndex(plugins, now), null, 2)}\n`);
  console.error(`wrote ${plugins.length} plugins to ${out}`);
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
