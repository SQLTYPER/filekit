import { describe, expect, it } from "vitest";
import {
  BUILT_IN_WORKFLOW_PRESETS,
  validateWorkflowPreset,
} from "@/services/presetService";
import { sanitizeSettings } from "@/services/settingsService";
import { DEFAULT_SETTINGS } from "@/types/settings";

describe("Phase E — Personal Workspace & Workflow Presets", () => {
  it("sanitizes experience level, accent colour, density, and dashboard layout preferences", () => {
    const clean = sanitizeSettings({
      uiMode: "power",
      accentChoice: "emerald",
      density: "compact",
      dashboardHiddenSections: ["recent-activity", "invalid-section" as never],
      dashboardModuleOrder: ["images", "pdf", "bogus" as never],
      favouriteActions: ["qa-merge-pdf", "qa-merge-pdf", ""],
    });

    expect(clean.uiMode).toBe("power");
    expect(clean.accentChoice).toBe("emerald");
    expect(clean.density).toBe("compact");
    expect(clean.dashboardHiddenSections).toEqual(["recent-activity"]);
    expect(clean.dashboardModuleOrder).toEqual(["images", "pdf"]);
    expect(clean.favouriteActions).toEqual(["qa-merge-pdf"]);

    const fallback = sanitizeSettings({
      uiMode: "unknown" as never,
      accentChoice: "neon-rainbow" as never,
      density: "huge" as never,
    });
    expect(fallback.uiMode).toBe(DEFAULT_SETTINGS.uiMode);
    expect(fallback.accentChoice).toBe(DEFAULT_SETTINGS.accentChoice);
    expect(fallback.density).toBe(DEFAULT_SETTINGS.density);
  });

  it("validates every built-in workflow preset and rejects invalid settings", () => {
    for (const preset of BUILT_IN_WORKFLOW_PRESETS) {
      const check = validateWorkflowPreset(preset);
      expect(check.valid).toBe(true);
      expect(check.warnings).toEqual([]);
    }

    expect(
      validateWorkflowPreset({
        name: "",
        toolkitId: "images",
        params: { quality: 150, format: "bmp_invalid" },
      }).valid
    ).toBe(false);

    expect(
      validateWorkflowPreset({
        name: "Bad CRF",
        toolkitId: "media",
        params: { crf: 99 },
      }).warnings.length
    ).toBeGreaterThan(0);

    expect(
      validateWorkflowPreset({
        name: "Bad PDF",
        toolkitId: "pdf",
        params: { mode: "ultra_magic" },
      }).valid
    ).toBe(false);
  });
});
