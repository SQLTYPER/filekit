import type { ToolkitSpec } from "@/types/processing";

export const PDF_TOOLKIT_SPEC: ToolkitSpec = {
  id: "pdf",
  title: "PDF Toolkit",
  tagline: "Private PDF workstation running locally in pure Rust.",
  overview:
    "Organize, convert, optimize, inspect, edit, protect, compare, and repair PDF documents locally using lopdf, hayro, and image — with zero cloud uploads.",
  acceptedTypesLabel: ".pdf, .png, .jpg, .jpeg, .webp, .bmp, .tif, .gif",
  targetPhase: "Phase 2 · Active",
  operations: [
    {
      id: "pdf-merge",
      name: "Merge PDFs",
      description: "Combine multiple PDF documents into a single file with bookmarks.",
      acceptedExtensions: ["pdf"],
      status: "planned",
    },
    {
      id: "pdf-split",
      name: "Split PDF",
      description: "Split by ranges, fixed page chunks, or individual pages.",
      acceptedExtensions: ["pdf"],
      status: "planned",
    },
    {
      id: "pdf-organize",
      name: "Extract / Reorder / Rotate / Delete / Duplicate",
      description: "Visual page thumbnail organizer with drag-and-drop ordering.",
      acceptedExtensions: ["pdf"],
      status: "planned",
    },
    {
      id: "pdf-convert",
      name: "PDF to PNG / JPG & Images to PDF",
      description: "Pure-Rust page rendering via hayro and image-to-PDF assembly.",
      acceptedExtensions: ["pdf", "png", "jpg", "jpeg", "webp"],
      status: "planned",
    },
    {
      id: "pdf-edit",
      name: "Watermarks, Numbers, Headers, Footers & Annotations",
      description: "Edit metadata and apply overlays or sticky-note annotations locally.",
      acceptedExtensions: ["pdf"],
      status: "planned",
    },
    {
      id: "pdf-security",
      name: "AES-256 Protect, Unlock, Compare & Repair",
      description: "Encrypt/decrypt PDFs, compare text diffs, inspect signatures, and rebuild xrefs.",
      acceptedExtensions: ["pdf"],
      status: "planned",
    },
  ],
};
