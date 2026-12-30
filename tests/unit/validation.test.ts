import { describe, expect, it } from "vitest";
import { isValidRouteId, validateSelectedFile } from "@/utils/validation";

describe("validation utilities", () => {
  it("accepts valid selected file metadata", () => {
    expect(
      validateSelectedFile({ name: "notes.pdf", extension: "pdf", sizeBytes: 4096 })
    ).toEqual({ valid: true });
  });

  it("rejects empty names, null bytes, and negative sizes", () => {
    expect(
      validateSelectedFile({ name: "   ", extension: "", sizeBytes: 10 }).valid
    ).toBe(false);
    expect(
      validateSelectedFile({ name: "bad\0name.txt", extension: "txt", sizeBytes: 10 }).valid
    ).toBe(false);
    expect(
      validateSelectedFile({ name: "file.txt", extension: "txt", sizeBytes: -1 }).valid
    ).toBe(false);
  });

  it("enforces accepted extension filters when provided", () => {
    expect(
      validateSelectedFile(
        { name: "photo.png", extension: "png", sizeBytes: 2048 },
        [".png", "jpg"]
      )
    ).toEqual({ valid: true });

    expect(
      validateSelectedFile(
        { name: "script.exe", extension: "exe", sizeBytes: 2048 },
        ["png", "jpg"]
      ).valid
    ).toBe(false);
  });

  it("validates route identifiers strictly", () => {
    const allowed = ["dashboard", "settings"] as const;
    expect(isValidRouteId("dashboard", allowed)).toBe(true);
    expect(isValidRouteId("unknown", allowed)).toBe(false);
    expect(isValidRouteId(123, allowed)).toBe(false);
  });
});
