import { describe, expect, it } from "vitest";
import {
  extractExtension,
  formatBytes,
  formatExtensionLabel,
  shortenPath,
} from "@/utils/format";

describe("format utilities", () => {
  it("formats byte sizes accurately", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(1024)).toBe("1.00 KB");
    expect(formatBytes(1024 * 1024 * 12.5)).toBe("12.5 MB");
    expect(formatBytes(-10)).toBe("0 B");
  });

  it("extracts lowercase extensions safely", () => {
    expect(extractExtension("report.PDF")).toBe("pdf");
    expect(extractExtension("archive.tar.gz")).toBe("gz");
    expect(extractExtension(".gitignore")).toBe("");
    expect(extractExtension("README")).toBe("");
    expect(extractExtension("trailing.")).toBe("");
  });

  it("formats extension labels", () => {
    expect(formatExtensionLabel("pdf")).toBe(".PDF");
    expect(formatExtensionLabel("")).toBe("NO EXT");
  });

  it("shortens long Windows paths cleanly", () => {
    const longPath = "C:\\Users\\Alice\\Documents\\Projects\\2026\\Quarterly\\summary.pdf";
    expect(shortenPath(longPath, 36)).toContain("summary.pdf");
    expect(shortenPath("C:\\short.txt", 36)).toBe("C:\\short.txt");
  });
});
