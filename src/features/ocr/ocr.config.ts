import type { ToolkitSpec } from "@/types/processing";

export const OCR_TOOLKIT_SPEC: ToolkitSpec = {
  id: "ocr",
  title: "OCR & Extraction",
  tagline: "Local extraction hub for text, scanned PDFs, structured data, archives, and metadata.",
  overview:
    "Detect scanned PDFs, run optional local Tesseract OCR with preprocessing, extract document/structured data (JSON/XML/YAML/CSV/HTML/MD), preview ZIP text entries safely, and inspect unified metadata.",
  acceptedTypesLabel: ".pdf, .png, .jpg, .tiff, .bmp, .webp, .docx, .pptx, .xlsx, .json, .xml, .yaml, .zip",
  targetPhase: "Phase 8 · Active (Tesseract optional)",
  operations: [
    {
      id: "ocr-image",
      name: "Image-to-Text OCR",
      description: "Optional local Tesseract OCR with grayscale, contrast, threshold, invert, rotate, resize, and real TSV confidence.",
      acceptedExtensions: ["png", "jpg", "jpeg", "tiff", "bmp", "webp"],
      status: "planned",
    },
    {
      id: "ocr-pdf",
      name: "PDF Text & Scanned Detection",
      description: "Extract embedded PDF text, detect scanned pages, and OCR selected pages via optional Tesseract.",
      acceptedExtensions: ["pdf"],
      status: "available",
    },
    {
      id: "ocr-structured",
      name: "Document & Structured Extraction",
      description: "Extract JSON paths, XML elements/attrs, YAML keys, CSV columns, HTML/MD links, and Office text.",
      acceptedExtensions: ["docx", "pptx", "xlsx", "json", "xml", "yaml", "csv", "html", "md"],
      status: "available",
    },
    {
      id: "ocr-archive-meta",
      name: "Archive Preview & Unified Metadata",
      description: "Preview ZIP text entries safely (256 KiB cap) and extract real SHA-256 + format metadata with JSON export.",
      acceptedExtensions: ["zip", "png", "jpg", "pdf", "mp4", "mp3"],
      status: "available",
    },
  ],
};
