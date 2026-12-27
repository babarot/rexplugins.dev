import { describe, expect, it } from "vitest";
import { addMissing, formatRecord, isStale, parseRecord, recentStars, type StarHistory } from "./history.ts";

const day = (n: number) => `2026-12-${String(n).padStart(2, "0")}`;

/** A history with the repository's stars on each of these December days. */
function history(stars: Record<number, number>): StarHistory {
  return new Map(Object.entries(stars).map(([d, n]) => [day(Number(d)), { R_1: n }]));
}

function repo(stargazerCount: number, createdAt = "2026-01-01T00:00:00Z") {
  return { id: "R_1", stargazerCount, createdAt };
}

describe("recentStars", () => {
  // 10 stars gained during the 10th, after that day's record.
  const gained = history(Object.fromEntries(Array.from({ length: 17 }, (_, i) => [i + 1, i + 1 <= 10 ? 5 : 15])));

  it("counts a new star in full, then a seventh less each day", () => {
    const byDay = [10, 11, 12, 13, 14, 15, 16, 17].map((d) => recentStars(repo(15), gained, day(d)));
    expect(byDay).toEqual([10, 8.57, 7.14, 5.71, 4.29, 2.86, 1.43, 0]);
  });

  it("takes the next record for a day that has none", () => {
    const gap = new Map([...gained].filter(([d]) => d !== day(11) && d !== day(12)));
    expect(recentStars(repo(15), gap, day(13))).toBe(5.71);
  });

  it("counts every star of a repository younger than the window", () => {
    const fresh = history({ 10: 0, 11: 8, 12: 8 });
    expect(recentStars(repo(8, "2026-12-10T09:00:00Z"), fresh, day(10))).toBe(8);
    expect(recentStars(repo(8, "2026-12-10T09:00:00Z"), fresh, day(12))).toBe(5.71);
  });

  it("starts an older repository from the count it was first seen with", () => {
    expect(recentStars(repo(100), history({ 10: 100 }), day(10))).toBe(0);
    expect(recentStars(repo(107), history({ 10: 100 }), day(10))).toBe(7);
  });

  it("is 0 without any record, and when stars were lost", () => {
    expect(recentStars(repo(100), new Map(), day(10))).toBe(0);
    expect(recentStars(repo(3), history({ 9: 5, 10: 5 }), day(10))).toBe(0);
  });
});

describe("addMissing", () => {
  it("adds repositories the record lacks and keeps the counts it has", () => {
    const repos = [repo(9), { ...repo(2), id: "R_2" }];
    expect(addMissing({ R_1: 5, R_gone: 1 }, repos)).toEqual({ R_1: 5, R_2: 2, R_gone: 1 });
  });
});

describe("parseRecord", () => {
  it("reads back what formatRecord wrote, sorted by ID", () => {
    const text = formatRecord({ R_2: 0, R_1: 3 });
    expect(text).toBe('{\n  "R_1": 3,\n  "R_2": 0\n}\n');
    expect(parseRecord(text)).toEqual({ R_1: 3, R_2: 0 });
  });

  it("throws on anything else", () => {
    for (const text of ["", "[]", "null", '{"R_1":"3"}', '{"R_1":-1}', "<html>"]) {
      expect(() => parseRecord(text)).toThrow();
    }
  });
});

describe("isStale", () => {
  it("allows for today's record not being there yet", () => {
    expect(isStale(history({ 9: 1 }), day(10))).toBe(false);
    expect(isStale(history({ 8: 1 }), day(10))).toBe(true);
  });
});
