import { describe, expect, it } from "vitest";
import { DOCUMENT_TOOLKIT_SPEC } from "@/features/documents/documents.config";
import { extractExtension } from "@/utils/format";

describe("Document Toolkit configuration & helpers", () => {
  it("declares Phase 5 active status with honest accepted formats", () => {
    expect(DOCUMENT_TOOLKIT_SPEC.id).toBe("documents");
    expect(DOCUMENT_TOOLKIT_SPEC.targetPhase).toContain("Active");
    expect(DOCUMENT_TOOLKIT_SPEC.acceptedTypesLabel).toContain(".docx");
    expect(DOCUMENT_TOOLKIT_SPEC.acceptedTypesLabel).toContain(".xlsx");
    expect(DOCUMENT_TOOLKIT_SPEC.acceptedTypesLabel).toContain(".pptx");
    expect(DOCUMENT_TOOLKIT_SPEC.acceptedTypesLabel).not.toContain(".doc ");
  });

  it("extracts extensions cleanly for all supported document types", () => {
    expect(extractExtension("report.Q4.DOCX")).toBe("docx");
    expect(extractExtension("notes.md")).toBe("md");
    expect(extractExtension("sheet.xlsx")).toBe("xlsx");
    expect(extractExtension("deck.pptx")).toBe("pptx");
    expect(extractExtension("legacy.csv")).toBe("csv");
  });

  it("includes core operation groups covering Converter, DOCX, Spreadsheets, and Text/Markdown", () => {
    const ids = DOCUMENT_TOOLKIT_SPEC.operations.map((op) => op.id);
    expect(ids).toEqual(
      expect.arrayContaining(["doc-converter", "doc-docx", "doc-spreadsheets", "doc-text-md"])
    );
  });
});
