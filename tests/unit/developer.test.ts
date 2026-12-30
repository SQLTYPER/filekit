import { describe, expect, it } from "vitest";
import { DEVELOPER_TOOLKIT_SPEC } from "@/features/developer/developer.config";

describe("Developer Toolkit configuration", () => {
  it("lists all seven developer operations", () => {
    expect(DEVELOPER_TOOLKIT_SPEC.id).toBe("developer");
    expect(DEVELOPER_TOOLKIT_SPEC.targetPhase).toContain("Available");
    expect(DEVELOPER_TOOLKIT_SPEC.operations).toHaveLength(7);
  });
});
