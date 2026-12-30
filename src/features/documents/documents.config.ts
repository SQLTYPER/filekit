import type { ToolkitSpec } from "@/types/processing";

export const DOCUMENT_TOOLKIT_SPEC: ToolkitSpec = {
  id: "documents",
  title: "Document Toolkit",
  tagline: "Focused local text extraction, comparison, and Markdown utilities.",
  overview:
    "Extract clean text, analyze word counts, compare revisions side-by-side, perform safe find-and-replace, and transform Markdown on-device.",
  acceptedTypesLabel: ".txt, .md, .csv, .pdf, .docx",
  targetPhase: "Phase 6 · Planned",
  operations: [
    {
      id: "doc-extract-text",
      name: "Text Extraction",
      description: "Pull plain text out of supported documents locally for reuse or indexing.",
      acceptedExtensions: ["pdf", "docx", "txt", "md"],
      status: "planned",
    },
    {
      id: "doc-word-count",
      name: "Word Count & Metrics",
      description: "Measure word, character, sentence, line, and reading-time statistics.",
      acceptedExtensions: ["txt", "md"],
      status: "planned",
    },
    {
      id: "doc-diff",
      name: "Text Comparison",
      description: "Compare two texts or files line-by-line to inspect changes privately.",
      acceptedExtensions: ["txt", "md", "json"],
      status: "planned",
    },
    {
      id: "doc-find-replace",
      name: "Find & Replace",
      description: "Preview literal or regex replacements before writing a new copy.",
      acceptedExtensions: ["txt", "md"],
      status: "planned",
    },
    {
      id: "doc-markdown",
      name: "Markdown Utilities",
      description: "Preview, clean, format, and export Markdown documents locally.",
      acceptedExtensions: ["md", "markdown"],
      status: "planned",
    },
  ],
};
