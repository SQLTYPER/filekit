import { describe, expect, it } from "vitest";
import { translateError } from "@/utils/friendlyError";

describe("Friendly error translator", () => {
  it("classifies common OS, file, and engine errors into plain-English guidance", () => {
    expect(translateError("ENOENT: no such file or directory").category).toBe("not-found");
    expect(translateError("Permission denied (os error 5)").category).toBe("permission");
    expect(translateError("The process cannot access the file because it is being used by another process").category).toBe("locked");
    expect(translateError("Invalid file signature detected").category).toBe("corrupt-or-format");
    expect(translateError("No space left on device").category).toBe("disk-space");
    expect(translateError("File already exists at destination").category).toBe("conflict");
    expect(translateError("Operation cancelled by user").category).toBe("cancelled");
    expect(translateError("FFmpeg is not configured or detected").category).toBe("missing-engine");
    expect(translateError("Archive exceeds safe decompression limit").category).toBe("resource-limit");
    expect(translateError("Conversion from .abc to .xyz is not supported").category).toBe("unsupported");
    expect(translateError("Something totally weird happened").category).toBe("unexpected");
  });

  it("preserves raw details and always provides actionable steps", () => {
    const res = translateError("Invalid PDF header bytes");
    expect(res.rawDetail).toBe("Invalid PDF header bytes");
    expect(res.steps.length).toBeGreaterThan(0);
    expect(res.title.length).toBeGreaterThan(0);
  });
});
