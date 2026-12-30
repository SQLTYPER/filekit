import { describe, expect, it } from "vitest";
import {
  IMAGE_QUALITY_PRESETS,
  IMAGE_RESIZE_PRESETS,
  MEDIA_PRESETS,
  PDF_COMPRESSION_PRESETS,
  getQuickActionsForCategory,
} from "@/data/presets";

describe("Phase A recommended presets & smart actions", () => {
  it("marks Recommended as the default option across compression, image, and media presets", () => {
    expect(PDF_COMPRESSION_PRESETS.some((p) => p.recommended)).toBe(true);
    expect(IMAGE_QUALITY_PRESETS.some((p) => p.recommended)).toBe(true);
    expect(MEDIA_PRESETS.some((p) => p.recommended)).toBe(true);
    expect(IMAGE_RESIZE_PRESETS.some((p) => p.id === "custom")).toBe(true);
  });

  it("returns plain-English contextual actions per detected magic-byte category", () => {
    expect(getQuickActionsForCategory("pdf")).toContain("Compress PDF");
    expect(getQuickActionsForCategory("image")).toContain("Remove GPS / EXIF");
    expect(getQuickActionsForCategory("archive")).toContain("Extract files");
    expect(getQuickActionsForCategory("media")).toContain("Extract audio");
    expect(getQuickActionsForCategory("unknown")).toContain("Inspect metadata");
  });
});
