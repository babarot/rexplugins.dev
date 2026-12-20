import { describe, expect, it } from "vitest";
import {
  addTopicCommand,
  cardFromRepo,
  describeListing,
  describeLookupFailure,
  type GitHubRepo,
  parseRepo,
} from "./repo.ts";

function repo(overrides: Partial<GitHubRepo> = {}): GitHubRepo {
  return {
    full_name: "alice/rex-thing",
    name: "rex-thing",
    owner: { login: "alice", avatar_url: "https://avatars.githubusercontent.com/u/1" },
    description: "Does a thing",
    stargazers_count: 3,
    language: "Lua",
    pushed_at: "2026-01-01T00:00:00Z",
    topics: [],
    fork: false,
    archived: false,
    ...overrides,
  };
}

describe("parseRepo", () => {
  it.each([
    ["alice/rex-thing", "alice/rex-thing"],
    ["  alice/rex-thing  ", "alice/rex-thing"],
    ["https://github.com/alice/rex-thing", "alice/rex-thing"],
    ["https://github.com/alice/rex-thing/", "alice/rex-thing"],
    ["github.com/alice/rex.nvim", "alice/rex.nvim"],
    ["git@github.com:alice/rex-thing.git", "alice/rex-thing"],
  ])("reads %j as %s", (input, expected) => {
    expect(parseRepo(input)).toBe(expected);
  });

  it.each(["", "alice", "alice/", "not a repo"])("rejects %j", (input) => {
    expect(parseRepo(input)).toBeNull();
  });
});

describe("cardFromRepo", () => {
  it("builds a still card, without the rex-plugin topic", () => {
    const card = cardFromRepo(repo({ topics: ["rex-plugin", "git"] }));
    expect(card).toMatchObject({ owner: "alice", name: "rex-thing", url: null, stars: 3, topics: ["git"] });
    expect(card.language).toEqual({ name: "Lua", color: "#000080" });
  });

  it("copes with no description, language or topics", () => {
    const card = cardFromRepo(repo({ description: null, language: null, topics: undefined as never }));
    expect(card).toMatchObject({ description: "", language: null, topics: [] });
  });

  it("gives an unknown language a neutral color", () => {
    expect(cardFromRepo(repo({ language: "Elm" })).language).toEqual({ name: "Elm", color: "#888" });
  });
});

describe("describeListing", () => {
  it.each([
    ["a fork", repo({ fork: true, topics: ["rex-plugin"] }), true, "warn", "is a fork"],
    ["an archived repository", repo({ archived: true, topics: ["rex-plugin"] }), true, "warn", "is archived"],
    ["a listed repository", repo({ topics: ["rex-plugin"] }), true, "ok", "is listed"],
    ["a tagged one not yet indexed", repo({ topics: ["rex-plugin"] }), false, "ok", "next refresh"],
    ["an untagged one", repo(), false, "warn", "not tagged yet"],
  ])("describes %s", (_, r, listed, tone, phrase) => {
    const result = describeListing(r, listed);
    expect(result.tone).toBe(tone);
    expect(result.html).toContain(phrase);
  });

  it("escapes the repository name", () => {
    expect(describeListing(repo({ full_name: "a/<b>" }), false).html).toContain("<code>a/&lt;b&gt;</code>");
  });
});

describe("describeLookupFailure", () => {
  it.each([
    ["offline", "could not be reached"],
    [404, "no public repository named <code>alice/x</code>"],
    [403, "60 lookups an hour"],
    [429, "60 lookups an hour"],
    [500, "answered 500"],
  ] as const)("explains %s", (status, phrase) => {
    expect(describeLookupFailure(status, "alice/x")).toContain(phrase);
  });
});

describe("addTopicCommand", () => {
  it("names the repository so it runs from anywhere", () => {
    expect(addTopicCommand("alice/rex-thing")).toBe("gh repo edit alice/rex-thing --add-topic rex-plugin");
  });
});
