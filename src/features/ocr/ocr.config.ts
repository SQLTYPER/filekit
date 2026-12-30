import type { ToolkitSpec } from "@/types/processing";

export const OCR_TOOLKIT_SPEC: ToolkitSpec = {
  id: "ocr",
  title: "OCR & Extraction",
  tagline: "Local optical character recognition and structured data extraction.",
  overview:
    "Extract text from images and scanned PDFs locally with optional Tesseract language packs, preview uncertain matches, and export cleanly to TXT or CSV.",
  acceptedTypesLabel: ".pdf, .png, .jpg, .jpeg, .tiff, .webp",
  targetPhase: "Phase 8 · Planned",
  operations: [
    {
      id: "ocr-image",
      name: "Image-to-Text OCR",
      description: "Recognize printed text in screenshots and scanned images offline.",
      acceptedExtensions: ["png", "jpg", "jpeg", "tiff", "webp"],
      status: "planned",
    },
    {
      id: "ocr-pdf",
      name: "Scanned PDF OCR",
      description: "Convert scanned PDF pages into searchable or exported plain text.",
      acceptedExtensions: ["pdf"],
      status: "planned",
    },
    {
      id: "ocr-batch",
      name: "Batch OCR & Languages",
      description: "Process multiple files using locally installed language data packs.",
      acceptedExtensions: ["pdf", "png", "jpg", "tiff"],
      status: "planned",
    },
    {
      id: "ocr-structured",
      name: "Table & Structured Export",
      description: "Extract structured tables and export validated TXT or CSV results.",
      acceptedExtensions: ["pdf", "png", "jpg"],
      status: "planned",
    },
  ],
};
