import { describe, expect, it } from "vitest";
import { renderCard } from "./card.ts";
import { plugin } from "./test-data.ts";

const now = Date.parse("2026-01-04T00:00:00Z");

function parse(html: string) {
  // Enough structure to assert on without a DOM: the text, and the tags.
  return {
    html,
    text: html
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim(),
  };
}

describe("renderCard", () => {
  it("links to the repository and opens it in a new tab", () => {
    const { html } = parse(renderCard(plugin(), 0, now));
    expect(html).toMatch(
      /^<a class="block" href="https:\/\/github\.com\/alice\/rex-thing" target="_blank" rel="noopener"/,
    );
  });

  it("is a still block when there is no url", () => {
    const { html } = parse(renderCard({ ...plugin(), url: null }, 0, now));
    expect(html.startsWith('<div class="block">')).toBe(true);
    expect(html).not.toContain("<a ");
  });

  it("shows the owner, name, stars, language and last update", () => {
    const { text } = parse(renderCard(plugin({ stars: 42 }), 0, now));
    expect(text).toContain("alice/ rex-thing");
    expect(text).toContain("42");
    expect(text).toContain("Lua");
    expect(text).toContain("Updated 3 days ago");
  });

  it("shows two specific topics at most", () => {
    const { html } = parse(renderCard(plugin({ topics: ["rex", "git", "terminal", "fzf", "tmux"] }), 0, now));
    expect(html).toContain('<span class="tags"><span>git</span><span>fzf</span></span>');
  });

  it("says so when there is no description", () => {
    expect(renderCard(plugin({ description: "" }), 0, now)).toContain('<p class="desc empty">No description</p>');
  });

  it("draws a placeholder for a missing avatar", () => {
    expect(renderCard(plugin({ avatar: null }), 0, now)).toContain('<span class="avatar placeholder"></span>');
  });

  it("escapes everything that comes from GitHub", () => {
    const html = renderCard(plugin({ description: "<img src=x onerror=alert(1)>", topics: ['"><script>'] }), 0, now);
    expect(html).not.toContain("<img src=x");
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
  });

  it("caps the stagger step", () => {
    expect(renderCard(plugin(), 3, now)).toContain("--i:3");
    expect(renderCard(plugin(), 100, now)).toContain("--i:24");
  });
});
