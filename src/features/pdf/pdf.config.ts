import type { ToolkitSpec } from "@/types/processing";

export const PDF_TOOLKIT_SPEC: ToolkitSpec = {
  id: "pdf",
  title: "PDF Toolkit",
  tagline: "Private PDF manipulation without uploading sensitive documents.",
  overview:
    "Combine, split, compress, rotate, extract pages, and convert images into PDFs — executed locally inside FileKit's isolated workspace.",
  acceptedTypesLabel: ".pdf, .png, .jpg, .jpeg, .webp",
  targetPhase: "Phase 2 · Planned",
  operations: [
    {
      id: "pdf-merge",
      name: "Merge PDFs",
      description: "Combine multiple PDF documents into a single file in your chosen order.",
      acceptedExtensions: ["pdf"],
      status: "planned",
    },
    {
      id: "pdf-split",
      name: "Split PDF",
      description: "Split a PDF by page ranges, fixed chunks, or individual pages.",
      acceptedExtensions: ["pdf"],
      status: "planned",
    },
    {
      id: "pdf-compress",
      name: "Compress PDF",
      description: "Reduce PDF file size locally with configurable quality presets.",
      acceptedExtensions: ["pdf"],
      status: "planned",
    },
    {
      id: "pdf-rotate",
      name: "Rotate Pages",
      description: "Rotate selected or all pages by 90°, 180°, or 270° cleanly.",
      acceptedExtensions: ["pdf"],
      status: "planned",
    },
    {
      id: "pdf-extract",
      name: "Extract Pages",
      description: "Export a subset of pages into a brand-new PDF without altering the source.",
      acceptedExtensions: ["pdf"],
      status: "planned",
    },
    {
      id: "pdf-from-images",
      name: "Images to PDF",
      description: "Assemble local PNG, JPG, and WebP images into a multi-page PDF document.",
      acceptedExtensions: ["png", "jpg", "jpeg", "webp"],
      status: "planned",
    },
  ],
};
