import { describe, expect, it } from "vitest";
import {
  SPRING_ELASTIC,
  SPRING_PANEL,
  SPRING_QUICK,
  SPRING_SOFT,
  SPRING_STANDARD,
} from "@/utils/motion";

describe("Unified spring motion tokens", () => {
  it("defines physics-based spring presets without robotic linear transitions", () => {
    for (const preset of [
      SPRING_QUICK,
      SPRING_STANDARD,
      SPRING_ELASTIC,
      SPRING_PANEL,
      SPRING_SOFT,
    ]) {
      expect(preset.type).toBe("spring");
      expect(Number(preset.stiffness)).toBeGreaterThan(0);
      expect(Number(preset.damping)).toBeGreaterThan(0);
      expect(Number(preset.mass)).toBeGreaterThan(0);
    }
  });
});
