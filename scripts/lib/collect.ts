/** The repositories to list, as GitHub has them now. */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { collect } from "./github.ts";
import { listed, parseBlocklist, type RepoNode } from "./plugins.ts";

const ROOT = resolve(import.meta.dirname, "../..");
/** No plugin predates Rex; searching from here covers them all. */
const EPOCH = new Date("2020-01-01T00:00:00Z");

/** GITHUB_TOKEN, or `gh auth token` when it is unset. */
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

export async function collectListed(now: Date): Promise<RepoNode[]> {
  return listed(await collect(token(), EPOCH, now), blocklist());
}
