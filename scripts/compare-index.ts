#!/usr/bin/env node
/**
 * Compares a freshly built index.json with the one the site serves, so the
 * Pages workflow deploys only when the listing changed. When it has not, the
 * built file takes the served one's time, which keeps "last changed" true
 * even through deploys made for code changes.
 *
 * Usage: node scripts/compare-index.ts --live <url> [--index public/index.json]
 * Prints changed=true or changed=false, and appends it to $GITHUB_OUTPUT when set.
 */
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import type { PluginIndex } from "../src/lib/types.ts";
import { carryOver } from "./lib/plugins.ts";

async function served(url: string): Promise<unknown> {
  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) {
      console.error(`${url} answered ${res.status}; treating the listing as changed`);
      return null;
    }
    return await res.json();
  } catch (e) {
    console.error(`could not read ${url} (${e instanceof Error ? e.message : e}); treating the listing as changed`);
    return null;
  }
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: { live: { type: "string" }, index: { type: "string", default: "public/index.json" } },
  });
  if (!values.live) throw new Error("--live <url> is required");
  const built = JSON.parse(readFileSync(values.index, "utf8")) as PluginIndex;
  const { changed, index } = carryOver(built, await served(values.live));
  if (!changed) writeFileSync(values.index, `${JSON.stringify(index, null, 2)}\n`);
  const line = `changed=${changed}`;
  process.stdout.write(`${line}\n`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${line}\n`);
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
