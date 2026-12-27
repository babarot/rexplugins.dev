/** What turns GitHub's search results into the plugin list. No I/O here. */
import type { Plugin, PluginIndex } from "../../src/lib/types.ts";

export const TOPIC = "rex-plugin";

/** A repository as the GraphQL search query in github.ts asks for it. */
export interface RepoNode {
  /** GraphQL node ID: stays the same through a rename or a transfer. */
  id: string;
  nameWithOwner: string;
  name: string;
  owner: { login: string; avatarUrl: string };
  description: string | null;
  url: string;
  homepageUrl: string | null;
  stargazerCount: number;
  forkCount: number;
  createdAt: string;
  pushedAt: string;
  isArchived: boolean;
  isFork: boolean;
  licenseInfo: { spdxId: string | null } | null;
  primaryLanguage: { name: string; color: string | null } | null;
  repositoryTopics: { nodes: Array<{ topic: { name: string } }> };
}

/**
 * The entries of blocklist.txt, lowercased: "owner" or "owner/repo", one per
 * line, with "#" starting a comment.
 */
export function parseBlocklist(text: string): Set<string> {
  return new Set(
    text
      .split("\n")
      .map((line) => line.replace(/#.*/, "").trim().toLowerCase())
      .filter(Boolean),
  );
}

export function toPlugin(r: RepoNode, recentStars: number | null): Plugin {
  const license = r.licenseInfo?.spdxId;
  return {
    id: r.nameWithOwner,
    name: r.name,
    owner: r.owner.login,
    avatar: r.owner.avatarUrl,
    description: r.description ?? "",
    url: r.url,
    homepage: r.homepageUrl || null,
    stars: r.stargazerCount,
    recentStars,
    forks: r.forkCount,
    language: r.primaryLanguage ? { name: r.primaryLanguage.name, color: r.primaryLanguage.color } : null,
    license: license && license !== "NOASSERTION" ? license : null,
    topics: r.repositoryTopics.nodes.map((n) => n.topic.name).filter((t) => t !== TOPIC),
    createdAt: r.createdAt,
    pushedAt: r.pushedAt,
  };
}

/** The repositories to list: each once, without forks, archived ones or blocked ones. */
export function listed(nodes: readonly RepoNode[], blocked: ReadonlySet<string>): RepoNode[] {
  const seen = new Set<string>();
  return nodes.filter((r) => {
    const id = r.nameWithOwner.toLowerCase();
    if (seen.has(id)) return false;
    seen.add(id);
    return !r.isArchived && !r.isFork && !blocked.has(id) && !blocked.has(r.owner.login.toLowerCase());
  });
}

/** The index entries for the repositories, most stars first and then by name. */
export function toPlugins(repos: readonly RepoNode[], recentStars: (r: RepoNode) => number | null): Plugin[] {
  return repos.map((r) => toPlugin(r, recentStars(r))).sort((a, b) => b.stars - a.stars || a.id.localeCompare(b.id));
}

export function buildIndex(plugins: Plugin[], now: Date): PluginIndex {
  return { topic: TOPIC, generatedAt: now.toISOString(), count: plugins.length, plugins };
}

/**
 * Compares a freshly built index with the one the site serves. When only the
 * build time differs, the listing has not changed: the built index takes the
 * served one's time, so `generatedAt` stays the time the listing last changed.
 * `live` is whatever the site returned, or null when it returned nothing.
 */
export function carryOver(built: PluginIndex, live: unknown): { changed: boolean; index: PluginIndex } {
  if (!isIndex(live)) return { changed: true, index: built };
  const same = JSON.stringify({ ...built, generatedAt: "" }) === JSON.stringify({ ...live, generatedAt: "" });
  return same
    ? { changed: false, index: { ...built, generatedAt: live.generatedAt } }
    : { changed: true, index: built };
}

function isIndex(v: unknown): v is PluginIndex {
  if (typeof v !== "object" || v === null) return false;
  const o = v as Record<string, unknown>;
  return typeof o.generatedAt === "string" && Array.isArray(o.plugins);
}

/**
 * Halves a creation-date range, for when one search would pass GitHub's cap.
 * The halves don't overlap: search ranges include both ends.
 */
export function splitRange(from: Date, to: Date): [[Date, Date], [Date, Date]] {
  const mid = new Date(from.getTime() + (to.getTime() - from.getTime()) / 2);
  return [
    [from, mid],
    [new Date(mid.getTime() + 1000), to],
  ];
}
