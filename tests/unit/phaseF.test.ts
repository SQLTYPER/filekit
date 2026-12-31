import { describe, expect, it } from "vitest";
import { computeRangeSelection } from "@/hooks/useMultiSelect";

describe("Phase F — Interactive Multi-Selection", () => {
  const ordered = ["a", "b", "c", "d", "e"];

  it("selects contiguous ranges both forward and backward", () => {
    expect(computeRangeSelection(ordered, "b", "d")).toEqual(["b", "c", "d"]);
    expect(computeRangeSelection(ordered, "e", "c")).toEqual(["c", "d", "e"]);
  });

  it("falls back to target when anchor is missing", () => {
    expect(computeRangeSelection(ordered, "missing", "c")).toEqual(["c"]);
    expect(computeRangeSelection(ordered, "b", "b")).toEqual(["b"]);
  });
});
