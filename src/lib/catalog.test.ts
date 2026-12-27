import { describe, expect, it } from "vitest";
import { matchesTopic, prepare, select, shownTopics, topTopics } from "./catalog.ts";
import { plugin } from "./test-data.ts";

const plugins = [
  plugin({
    name: "rex-git",
    stars: 5,
    topics: ["git", "lua"],
    pushedAt: "2026-03-01T00:00:00Z",
    createdAt: "2025-01-01T00:00:00Z",
  }),
  plugin({
    owner: "bob",
    name: "worktree",
    description: "Git worktrees as tabs",
    stars: 20,
    topics: ["git"],
    pushedAt: "2026-01-01T00:00:00Z",
    createdAt: "2026-02-01T00:00:00Z",
  }),
  plugin({
    name: "clipboard",
    description: "Copy from panes",
    stars: 1,
    topics: ["clipboard", "lua"],
    pushedAt: "2026-06-01T00:00:00Z",
    createdAt: "2024-01-01T00:00:00Z",
  }),
];
const entries = prepare(plugins);
const ids = (list: { id: string }[]) => list.map((e) => e.id);

describe("select", () => {
  it("returns everything, most stars first, for an empty query", () => {
    expect(ids(select(entries, { text: "", topic: null, sort: "stars" }))).toEqual([
      "bob/worktree",
      "alice/rex-git",
      "alice/clipboard",
    ]);
  });

  it("sorts by the last push and by creation", () => {
    expect(ids(select(entries, { text: "", topic: null, sort: "pushed" }))[0]).toBe("alice/clipboard");
    expect(ids(select(entries, { text: "", topic: null, sort: "created" }))[0]).toBe("bob/worktree");
  });

  it("puts the fastest growing for their size first, then the last worked on", () => {
    const grown = prepare([
      plugin({ name: "huge", stars: 31_139, recentStars: 9.43 }),
      plugin({ name: "small", stars: 16, recentStars: 1 }),
      plugin({ name: "lost", stars: 50, recentStars: 0, pushedAt: "2026-02-01T00:00:00Z" }),
      plugin({ name: "unknown", stars: 0, recentStars: null, pushedAt: "2026-03-01T00:00:00Z" }),
      plugin({ name: "b-twin" }),
      plugin({ name: "a-twin" }),
      plugin({ name: "newer", createdAt: "2026-01-02T00:00:00Z" }),
    ]);
    const names = select(grown, { text: "", topic: null, sort: "momentum" }).map((e) => e.name);
    expect(names).toEqual(["small", "huge", "unknown", "lost", "newer", "a-twin", "b-twin"]);
  });

  it("matches every word, in any case, across name, description and topics", () => {
    expect(ids(select(entries, { text: "GIT tabs", topic: null, sort: "stars" }))).toEqual(["bob/worktree"]);
    expect(ids(select(entries, { text: "  lua  ", topic: null, sort: "stars" }))).toEqual([
      "alice/rex-git",
      "alice/clipboard",
    ]);
  });

  it("keeps only the chosen topic", () => {
    expect(ids(select(entries, { text: "", topic: "clipboard", sort: "stars" }))).toEqual(["alice/clipboard"]);
  });

  it("returns nothing when nothing matches", () => {
    expect(select(entries, { text: "nope", topic: null, sort: "stars" })).toEqual([]);
  });

  it("leaves the entries it was given in their order", () => {
    select(entries, { text: "", topic: null, sort: "pushed" });
    expect(ids(entries)).toEqual(ids(plugins));
  });
});

describe("topTopics", () => {
  it("ranks topics by how many plugins have them, leaving out generic ones", () => {
    const withGeneric = [...plugins, plugin({ topics: ["rex", "terminal", "git"] })];
    expect(topTopics(withGeneric)).toEqual(["git", "clipboard"]);
  });

  it("stops at the limit", () => {
    expect(topTopics(plugins, 1)).toEqual(["git"]);
  });
});

describe("matchesTopic", () => {
  it("matches a pattern without * only as a whole", () => {
    expect(matchesTopic("rex", ["rex"])).toBe(true);
    expect(matchesTopic("rex-theme", ["rex"])).toBe(false);
    expect(matchesTopic("my-rex", ["rex"])).toBe(false);
  });

  it("takes * as any characters, or none", () => {
    for (const t of ["herdr", "herdr-plugin", "my-herdr"]) expect(matchesTopic(t, ["*herdr*"])).toBe(true);
    expect(matchesTopic("herdr-plugin", ["herdr-*"])).toBe(true);
    expect(matchesTopic("my-herdr-plugin", ["herdr-*"])).toBe(false);
  });
});

describe("shownTopics", () => {
  it("leaves out generic topics, lua among them", () => {
    expect(shownTopics(plugin({ topics: ["rex", "lua", "terminal-multiplexer", "fzf"] }))).toEqual(["fzf"]);
  });

  it("leaves out any topic naming superlogical", () => {
    expect(shownTopics(plugin({ topics: ["superlogical", "superlogical-rex", "git"] }))).toEqual(["git"]);
  });

  it("leaves out any topic naming herdr", () => {
    expect(shownTopics(plugin({ topics: ["herdr", "herdr-plugin", "git"] }))).toEqual(["git"]);
  });

  it("hides the label only: the plugin is still listed and found by the topic", () => {
    const listed = prepare([plugin({ id: "carol/both", topics: ["herdr-plugin"] })]);
    expect(ids(select(listed, { text: "", topic: null, sort: "stars" }))).toEqual(["carol/both"]);
    expect(ids(select(listed, { text: "herdr", topic: null, sort: "stars" }))).toEqual(["carol/both"]);
  });

  it("leaves out the plugin's own language, by name or alias", () => {
    const go = { name: "Go", color: null };
    expect(shownTopics(plugin({ language: go, topics: ["go", "golang", "tui"] }))).toEqual(["tui"]);
    const python = { name: "Python", color: null };
    expect(shownTopics(plugin({ language: python, topics: ["python", "python3", "cli"] }))).toEqual(["cli"]);
  });

  it("keeps a language topic when it is not the plugin's language", () => {
    const shell = { name: "Shell", color: null };
    expect(shownTopics(plugin({ language: shell, topics: ["python", "shell"] }))).toEqual(["python"]);
    expect(shownTopics(plugin({ language: null, topics: ["python"] }))).toEqual(["python"]);
  });
});
