import { describe, expect, it } from "vitest";
import { speedFrom } from "./strand.ts";

describe("speedFrom", () => {
  it("takes the speed from the query", () => {
    expect(speedFrom("?speed=0.5", 1)).toBe(0.5);
    expect(speedFrom("?strand=scroll&speed=2", 1)).toBe(2);
    expect(speedFrom("?speed=0", 1)).toBe(0);
  });

  it("falls back when there is none, or it is no speed", () => {
    for (const q of ["", "?speed=", "?speed=fast", "?speed=-1", "?speed=Infinity"]) expect(speedFrom(q, 1)).toBe(1);
  });
});
