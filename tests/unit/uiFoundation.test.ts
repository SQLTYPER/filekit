import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { getFileKindBadge } from "@/components/common/FileQueueItem";

function collectSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      results.push(...collectSourceFiles(full));
    } else if (/\.(ts|tsx|css)$/.test(entry)) {
      results.push(full);
    }
  }
  return results;
}

describe("Phase UI-2 — Design Token Integrity & File Queue Badges", () => {
  it("contains zero undefined CSS var(--*) references across src/", () => {
    const root = resolve(process.cwd(), "src");
    const defsText =
      readFileSync(join(root, "styles/tokens.css"), "utf8") +
      "\n" +
      readFileSync(join(root, "styles/globals.css"), "utf8");
    const defined = new Set<string>();
    for (const m of defsText.matchAll(/(--[a-z0-9-]+)\s*:/gi)) {
      defined.add(m[1]);
    }

    const missing: string[] = [];
    for (const file of collectSourceFiles(root)) {
      const content = readFileSync(file, "utf8");
      for (const m of content.matchAll(/var\((--[a-z0-9-]+)\)/gi)) {
        if (!defined.has(m[1])) {
          missing.push(`${file.replace(root, "src")}: ${m[1]}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it("removes stale v0.1.0 copy from ToolkitPlaceholder", () => {
    const text = readFileSync(
      resolve(process.cwd(), "src/components/common/ToolkitPlaceholder.tsx"),
      "utf8"
    );
    expect(text).not.toContain("v0.1.0");
  });

  it("assigns semantic format badges by file extension", () => {
    expect(getFileKindBadge("invoice.pdf").label).toBe("PDF");
    expect(getFileKindBadge("photo.webp").label).toBe("WEBP");
    expect(getFileKindBadge("backup.7z").label).toBe("7Z");
    expect(getFileKindBadge("clip.mp4").label).toBe("MP4");
    expect(getFileKindBadge("report.docx").label).toBe("DOCX");
    expect(getFileKindBadge("README").label).toBe("FILE");
  });
});
