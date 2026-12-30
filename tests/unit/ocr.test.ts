import { describe, expect, it } from "vitest";
import { OCR_TOOLKIT_SPEC } from "@/features/ocr/ocr.config";

describe("OCR & Extraction Toolkit configuration", () => {
  it("reports active status with honest optional Tesseract note", () => {
    expect(OCR_TOOLKIT_SPEC.id).toBe("ocr");
    expect(OCR_TOOLKIT_SPEC.targetPhase).toContain("Active");
    expect(OCR_TOOLKIT_SPEC.targetPhase).toContain("optional");
  });

  it("distinguishes verified built-in operations from optional Tesseract image OCR", () => {
    const imgOp = OCR_TOOLKIT_SPEC.operations.find((o) => o.id === "ocr-image");
    const pdfOp = OCR_TOOLKIT_SPEC.operations.find((o) => o.id === "ocr-pdf");
    const structOp = OCR_TOOLKIT_SPEC.operations.find((o) => o.id === "ocr-structured");
    expect(imgOp?.status).toBe("planned"); // Tesseract not installed on host
    expect(pdfOp?.status).toBe("available");
    expect(structOp?.status).toBe("available");
  });
});
