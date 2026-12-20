import { describe, expect, it } from "vitest";
import { escapeHtml, relativeTime } from "./format.ts";

describe("escapeHtml", () => {
  it("escapes the characters that matter in elements and quoted attributes", () => {
    expect(escapeHtml(`<a href="x" title='y'>&</a>`)).toBe(
      "&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;&lt;/a&gt;",
    );
  });

  it("leaves other text alone", () => {
    expect(escapeHtml("rex-plugin › worktree 🦖")).toBe("rex-plugin › worktree 🦖");
  });
});

describe("relativeTime", () => {
  const now = Date.parse("2026-12-20T12:00:00Z");

  it.each([
    ["2026-12-20T11:59:30Z", "just now"],
    ["2026-12-20T11:59:00Z", "1 minute ago"],
    ["2026-12-20T09:00:00Z", "3 hours ago"],
    ["2026-12-19T12:00:00Z", "1 day ago"],
    ["2026-12-06T12:00:00Z", "2 weeks ago"],
    ["2026-09-01T12:00:00Z", "3 months ago"],
    ["2024-12-01T12:00:00Z", "2 years ago"],
  ])("says %s is %s", (iso, expected) => {
    expect(relativeTime(iso, now)).toBe(expected);
  });

  it("says just now for a time in the future", () => {
    expect(relativeTime("2026-12-21T00:00:00Z", now)).toBe("just now");
  });
});
