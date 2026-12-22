import { HIDDEN_TOPIC_LABELS } from "./hidden-topic-labels.ts";
import type { Language, Plugin } from "./types.ts";

/**
 * Whether a topic matches one of the patterns, where "*" stands for any
 * characters. Topics hold only letters, digits and hyphens, so nothing else in
 * a pattern needs escaping.
 */
export function matchesTopic(topic: string, patterns: readonly string[]): boolean {
  return patterns.some((pattern) => new RegExp(`^${pattern.replaceAll("*", ".*")}$`).test(topic));
}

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
 * The topics worth showing for a plugin: without those in
 * HIDDEN_TOPIC_LABELS, and without its language, which the card already shows
 * beside them. The plugin itself is listed either way.
 */
export function shownTopics(p: Pick<Plugin, "topics" | "language">): string[] {
  const language = languageTopics(p.language);
  return p.topics.filter((t) => !matchesTopic(t, HIDDEN_TOPIC_LABELS) && !language.includes(t));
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
