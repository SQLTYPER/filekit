import { describe, expect, it } from "vitest";
import { ACTION_CATALOG, searchActions } from "@/data/actionCatalog";

describe("Universal local action search", () => {
  it("maps natural-language synonyms to real implemented toolkits", () => {
    expect(searchActions("combine pdfs").some((a) => a.toolkitId === "pdf")).toBe(true);
    expect(searchActions("convert image to webp").some((a) => a.toolkitId === "images")).toBe(true);
    expect(searchActions("unzip").some((a) => a.toolkitId === "archives")).toBe(true);
    expect(searchActions("qr code").some((a) => a.toolkitId === "developer")).toBe(true);
    expect(searchActions("strip gps").some((a) => a.toolkitId === "images")).toBe(true);
  });

  it("returns popular tasks when query is empty", () => {
    const popular = searchActions("");
    expect(popular.length).toBeGreaterThanOrEqual(4);
    expect(popular.every((a) => a.popular)).toBe(true);
  });

  it("never routes to unimplemented Advanced Toolkit", () => {
    expect(ACTION_CATALOG.every((a) => a.toolkitId !== "advanced")).toBe(true);
  });
});
