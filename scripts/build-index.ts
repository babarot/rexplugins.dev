#!/usr/bin/env node
/**
 * Collects every public repository tagged with the GitHub topic "rex-plugin"
 * and writes the index.json that the site reads.
 *
 * Usage: node scripts/build-index.ts [--out public/index.json]
 * Token: GITHUB_TOKEN, or `gh auth token` when it is unset.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { parseArgs } from "node:util";
import { collect } from "./lib/github.ts";
import { buildIndex, parseBlocklist, selectPlugins } from "./lib/plugins.ts";

const ROOT = resolve(import.meta.dirname, "..");
/** No plugin predates Rex; searching from here covers them all. */
const EPOCH = new Date("2020-01-01T00:00:00Z");

function token(): string {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN;
  try {
    return execFileSync("gh", ["auth", "token"], { encoding: "utf8" }).trim();
  } catch {
    throw new Error("set GITHUB_TOKEN or log in with `gh auth login`");
  }
}

function blocklist(): Set<string> {
  const path = resolve(ROOT, "blocklist.txt");
  return existsSync(path) ? parseBlocklist(readFileSync(path, "utf8")) : new Set();
}

async function main(): Promise<void> {
  const { values } = parseArgs({ options: { out: { type: "string", default: "public/index.json" } } });
  const out = resolve(values.out);
  const now = new Date();
  const plugins = selectPlugins(await collect(token(), EPOCH, now), blocklist());
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, `${JSON.stringify(buildIndex(plugins, now), null, 2)}\n`);
  console.error(`wrote ${plugins.length} plugins to ${out}`);
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
