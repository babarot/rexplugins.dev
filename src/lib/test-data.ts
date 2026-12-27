import type { Plugin } from "./types.ts";

/** A plugin with sensible defaults, for tests to override what they look at. */
export function plugin(overrides: Partial<Plugin> = {}): Plugin {
  const owner = overrides.owner ?? "alice";
  const name = overrides.name ?? "rex-thing";
  return {
    id: `${owner}/${name}`,
    name,
    owner,
    avatar: "https://avatars.githubusercontent.com/u/1?v=4",
    description: "Does a thing in Rex",
    url: `https://github.com/${owner}/${name}`,
    homepage: null,
    stars: 0,
    recentStars: null,
    forks: 0,
    language: { name: "Lua", color: "#000080" },
    license: "MIT",
    topics: [],
    createdAt: "2026-01-01T00:00:00Z",
    pushedAt: "2026-01-01T00:00:00Z",
    ...overrides,
  };
}
