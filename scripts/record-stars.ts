#!/usr/bin/env node
/**
 * Records today's star counts (UTC) for the listed plugins, for the data
 * branch. The first run of the day writes them all; later runs only add
 * plugins listed since. GitHub does not give out past counts, so a day that is
 * not recorded is lost.
 *
 * Usage: node scripts/record-stars.ts --dir <stars directory of the data branch>
 * Token: GITHUB_TOKEN, or `gh auth token` when it is unset.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { collectListed } from "./lib/collect.ts";
import { addMissing, formatRecord, parseRecord, utcDate } from "./lib/history.ts";

async function main(): Promise<void> {
  const { values } = parseArgs({ options: { dir: { type: "string" } } });
  if (!values.dir) throw new Error("--dir <directory> is required");
  const dir = resolve(values.dir);
  // Not created here: a missing directory means the wrong checkout, not a first run.
  if (!existsSync(dir)) throw new Error(`no star history at ${dir}`);
  const now = new Date();
  const path = join(dir, `${utcDate(now)}.json`);
  const before = existsSync(path) ? parseRecord(readFileSync(path, "utf8")) : {};
  const repos = await collectListed(now);
  if (!repos.length) throw new Error("GitHub returned no plugins; recording nothing");
  const after = addMissing(before, repos);
  writeFileSync(path, formatRecord(after));
  console.error(`${path}: ${Object.keys(before).length} plugins before, ${Object.keys(after).length} now`);
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
