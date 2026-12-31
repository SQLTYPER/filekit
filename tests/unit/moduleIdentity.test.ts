import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { TOOLKIT_IDS, getRouteMeta } from "@/app/routes";
import { MODULE_ICONS } from "@/components/common/ModuleIcon";
import {
  MODULE_IDENTITIES,
  PRIMARY_MODULES,
  UTILITY_MODULES,
  getModuleIdentity,
} from "@/data/moduleIdentity";

describe("Module Identity System", () => {
  it("defines the 7 core modules with exact approved descriptions and categories", () => {
    expect(PRIMARY_MODULES.map((m) => m.id)).toEqual([
      "pdf",
      "images",
      "archives",
      "documents",
      "developer",
      "media",
      "ocr",
    ]);

    expect(getModuleIdentity("pdf")?.category).toBe("Documents");
    expect(getModuleIdentity("images")?.category).toBe("Media");
    expect(getModuleIdentity("archives")?.category).toBe("File Management");
    expect(getModuleIdentity("documents")?.category).toBe("Documents");
    expect(getModuleIdentity("developer")?.category).toBe("Development");
    expect(getModuleIdentity("media")?.category).toBe("Media");
    expect(getModuleIdentity("ocr")?.category).toBe("Documents");
  });

  it("synchronizes every toolkit identity with routes and icons without duplicates", () => {
    const ids = new Set(MODULE_IDENTITIES.map((m) => m.id));
    expect(ids.size).toBe(MODULE_IDENTITIES.length);
    expect(PRIMARY_MODULES.length + UTILITY_MODULES.length).toBe(TOOLKIT_IDS.length);

    for (const mod of MODULE_IDENTITIES) {
      expect(TOOLKIT_IDS.includes(mod.id)).toBe(true);
      expect(MODULE_ICONS[mod.id]).toBeDefined();
      const route = getRouteMeta(mod.id);
      expect(route.label).toBe(mod.name);
      expect(route.description).toBe(mod.description);
    }
  });

  it("centralizes Graphite Midnight foundation and all 7 module hex tokens in tokens.css", () => {
    const tokens = readFileSync(resolve(process.cwd(), "src/styles/tokens.css"), "utf8").toLowerCase();
    for (const hex of [
      "#11151e",
      "#171e29",
      "#202938",
      "#548bff",
      "#a78bfa",
      "#ff777f",
      "#62a5ff",
      "#f5b94f",
      "#bb91ff",
      "#5bdba4",
      "#f18bc9",
      "#55d6dc",
    ]) {
      expect(tokens).toContain(hex);
    }
  });
});
