import { describe, expect, it } from "vitest";
import { plugin } from "../../src/lib/test-data.ts";
import {
  buildIndex,
  carryOver,
  listed,
  parseBlocklist,
  type RepoNode,
  splitRange,
  toPlugin,
  toPlugins,
} from "./plugins.ts";

function node(overrides: Partial<RepoNode> = {}): RepoNode {
  return {
    id: "R_1",
    nameWithOwner: "alice/rex-thing",
    name: "rex-thing",
    owner: { login: "alice", avatarUrl: "https://avatars.githubusercontent.com/u/1?v=4" },
    description: "Does a thing",
    url: "https://github.com/alice/rex-thing",
    homepageUrl: "",
    stargazerCount: 1,
    forkCount: 0,
    createdAt: "2026-01-01T00:00:00Z",
    pushedAt: "2026-02-01T00:00:00Z",
    isArchived: false,
    isFork: false,
    licenseInfo: { spdxId: "MIT" },
    primaryLanguage: { name: "Lua", color: "#000080" },
    repositoryTopics: { nodes: [{ topic: { name: "rex-plugin" } }, { topic: { name: "git" } }] },
    ...overrides,
  };
}

describe("parseBlocklist", () => {
  it("reads one lowercased entry per line, without comments or blanks", () => {
    const text = "# spam\nSpammer\n\nalice/Old-Thing  # renamed\n   \n";
    expect([...parseBlocklist(text)]).toEqual(["spammer", "alice/old-thing"]);
  });
});

describe("toPlugin", () => {
  it("maps a search result to an index entry, dropping the rex-plugin topic", () => {
    expect(toPlugin(node(), 0.5)).toEqual({
      id: "alice/rex-thing",
      name: "rex-thing",
      owner: "alice",
      avatar: "https://avatars.githubusercontent.com/u/1?v=4",
      description: "Does a thing",
      url: "https://github.com/alice/rex-thing",
      homepage: null,
      stars: 1,
      recentStars: 0.5,
      forks: 0,
      language: { name: "Lua", color: "#000080" },
      license: "MIT",
      topics: ["git"],
      createdAt: "2026-01-01T00:00:00Z",
      pushedAt: "2026-02-01T00:00:00Z",
    });
  });

  it("leaves out licenses GitHub could not name", () => {
    expect(toPlugin(node({ licenseInfo: { spdxId: "NOASSERTION" } }), null).license).toBeNull();
    expect(toPlugin(node({ licenseInfo: null }), null).license).toBeNull();
  });

  it("treats a missing description as empty", () => {
    expect(toPlugin(node({ description: null }), null).description).toBe("");
  });
});

describe("listed and toPlugins", () => {
  it("keeps each repository once, sorted by stars and then name", () => {
    const nodes = [
      node({ nameWithOwner: "b/one", stargazerCount: 1 }),
      node({ nameWithOwner: "a/two", stargazerCount: 1 }),
      node({ nameWithOwner: "c/three", stargazerCount: 9 }),
      node({ nameWithOwner: "C/Three", stargazerCount: 9 }),
    ];
    expect(toPlugins(listed(nodes, new Set()), () => null).map((p) => p.id)).toEqual(["c/three", "a/two", "b/one"]);
  });

  it("leaves out forks, archived repositories and blocked ones", () => {
    const nodes = [
      node({ nameWithOwner: "a/fork", isFork: true }),
      node({ nameWithOwner: "a/old", isArchived: true }),
      node({ nameWithOwner: "spam/x", owner: { login: "Spam", avatarUrl: "" } }),
      node({ nameWithOwner: "a/Blocked" }),
      node({ nameWithOwner: "a/kept" }),
    ];
    const blocked = new Set(["spam", "a/blocked"]);
    expect(listed(nodes, blocked).map((r) => r.nameWithOwner)).toEqual(["a/kept"]);
  });
});

describe("buildIndex", () => {
  it("records the topic, the time and the count", () => {
    const index = buildIndex([toPlugin(node(), null)], new Date("2026-12-20T00:00:00Z"));
    expect(index).toMatchObject({ topic: "rex-plugin", generatedAt: "2026-12-20T00:00:00.000Z", count: 1 });
  });
});

describe("splitRange", () => {
  it("halves a range into two that touch but do not overlap", () => {
    const from = new Date("2026-01-01T00:00:00Z");
    const to = new Date("2026-01-03T00:00:00Z");
    const [[a1, a2], [b1, b2]] = splitRange(from, to);
    expect(a1).toEqual(from);
    expect(a2.toISOString()).toBe("2026-01-02T00:00:00.000Z");
    expect(b1.toISOString()).toBe("2026-01-02T00:00:01.000Z");
    expect(b2).toEqual(to);
  });
});

describe("carryOver", () => {
  const listing = [plugin({ name: "rex-a", stars: 3 }), plugin({ name: "rex-b" })];
  const built = buildIndex(listing, new Date("2026-12-20T12:00:00Z"));
  const live = buildIndex(listing, new Date("2026-12-20T06:00:00Z"));

  it("keeps the served time when only the build time differs", () => {
    const { changed, index } = carryOver(built, live);
    expect(changed).toBe(false);
    expect(index.generatedAt).toBe("2026-12-20T06:00:00.000Z");
    expect(index.plugins).toEqual(built.plugins);
  });

  it("counts a change in any plugin, stars included", () => {
    const starred = buildIndex([plugin({ name: "rex-a", stars: 4 }), plugin({ name: "rex-b" })], new Date());
    expect(carryOver(starred, live)).toEqual({ changed: true, index: starred });
  });

  it("counts a plugin added or gone", () => {
    const fewer = buildIndex(listing.slice(0, 1), new Date());
    expect(carryOver(fewer, live).changed).toBe(true);
  });

  it("counts it as changed when the site served nothing usable", () => {
    expect(carryOver(built, null)).toEqual({ changed: true, index: built });
    expect(carryOver(built, { hello: "world" }).changed).toBe(true);
  });
});
