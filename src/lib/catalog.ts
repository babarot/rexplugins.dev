import type { Language, Plugin } from "./types.ts";

/** Topics too broad to tell plugins apart: left off cards and the filters. */
export const GENERIC_TOPICS: ReadonlySet<string> = new Set([
  "rex",
  "rex-terminal",
  "rex-plugin",
  "terminal",
  "plugin",
  "terminal-multiplexer",
  // Rex is scripted in Lua, so most plugins carry it.
  "lua",
  // True of nearly every plugin, or about how it is built and released
  // rather than what it does.
  "macos",
  "developer-tools",
  "productivity",
  "auto-release",
  "ratatui",
]);

/**
 * Any topic with one of these in it is left out too: the maker of Rex
 * (superlogical, superlogical-rex), and Herdr, another multiplexer some
 * plugins also support (herdr-plugin, herdr-mod), which says nothing of what
 * a plugin does in Rex.
 */
const GENERIC_PARTS: readonly string[] = ["superlogical", "herdr"];

/** Topics that name a language other than by its GitHub name in lower case. */
const LANGUAGE_ALIASES: Readonly<Record<string, readonly string[]>> = {
  go: ["golang"],
  javascript: ["js"],
  typescript: ["ts"],
  python: ["python3"],
  "c++": ["cpp"],
  "c#": ["csharp"],
};

function languageTopics(language: Language | null): string[] {
  if (!language) return [];
  const name = language.name.toLowerCase();
  return [name, name.replaceAll(" ", "-"), ...(LANGUAGE_ALIASES[name] ?? [])];
}

/**
 * The topics worth showing for a plugin: without the generic ones, and
 * without its language, which the card already shows beside them.
 */
export function shownTopics(p: Pick<Plugin, "topics" | "language">): string[] {
  const language = languageTopics(p.language);
  return p.topics.filter(
    (t) => !GENERIC_TOPICS.has(t) && !GENERIC_PARTS.some((part) => t.includes(part)) && !language.includes(t),
  );
}

/** Cards drawn at a time. 48 fills rows of both 2 and 3 cards. */
export const PAGE_SIZE = 48;

export type SortKey = "stars" | "pushed" | "created";

/** A plugin with what search and sort compare worked out once, up front. */
export interface Entry extends Plugin {
  haystack: string;
  pushedTs: number;
  createdTs: number;
}

export interface Query {
  text: string;
  topic: string | null;
  sort: SortKey;
}

export function prepare(plugins: readonly Plugin[]): Entry[] {
  return plugins.map((p) => ({
    ...p,
    haystack: `${p.id} ${p.description} ${p.topics.join(" ")}`.toLowerCase(),
    pushedTs: Date.parse(p.pushedAt),
    createdTs: Date.parse(p.createdAt),
  }));
}

const SORT_VALUE: Record<SortKey, (e: Entry) => number> = {
  stars: (e) => e.stars,
  pushed: (e) => e.pushedTs,
  created: (e) => e.createdTs,
};

/**
 * The entries that match every word of the query and the topic, largest first
 * by the sort key. Ties keep the index's own order.
 */
export function select(entries: readonly Entry[], { text, topic, sort }: Query): Entry[] {
  const words = text.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const value = SORT_VALUE[sort];
  return entries
    .filter((e) => (topic === null || e.topics.includes(topic)) && words.every((w) => e.haystack.includes(w)))
    .sort((a, b) => value(b) - value(a));
}

/** The most common specific topics across all plugins, for the filters. */
export function topTopics(plugins: readonly Plugin[], limit = 12): string[] {
  const freq = new Map<string, number>();
  for (const p of plugins) {
    for (const t of shownTopics(p)) freq.set(t, (freq.get(t) ?? 0) + 1);
  }
  return [...freq]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([t]) => t);
}
