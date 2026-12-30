import type { ToolkitSpec } from "@/types/processing";

export const DOCUMENT_TOOLKIT_SPEC: ToolkitSpec = {
  id: "documents",
  title: "Document Toolkit",
  tagline: "Pure-Rust inspection, conversion, editing, and cleaning for local documents.",
  overview:
    "Convert documents, inspect & edit DOCX, clean/merge/split spreadsheets, analyze text & encodings, preview sanitized Markdown, inspect PPTX slides, and review metadata — all on-device.",
  acceptedTypesLabel: ".docx, .pptx, .odt, .epub, .rtf, .xlsx, .xls, .ods, .csv, .tsv, .txt, .md, .html",
  targetPhase: "Phase 5 · Active",
  operations: [
    {
      id: "doc-converter",
      name: "Batch Document Converter",
      description: "Convert DOCX, PPTX, ODT, EPUB, RTF, Markdown, HTML, TXT, XLSX/ODS, and CSV/TSV locally.",
      acceptedExtensions: ["docx", "pptx", "odt", "epub", "rtf", "xlsx", "xls", "ods", "csv", "tsv", "md", "html", "txt"],
      status: "planned",
    },
    {
      id: "doc-docx",
      name: "Word (DOCX) Inspector & Editor",
      description: "Inspect structure, tables, links, media, and metadata; targeted XML find & replace and comment removal.",
      acceptedExtensions: ["docx"],
      status: "planned",
    },
    {
      id: "doc-spreadsheets",
      name: "Spreadsheet & CSV Toolkit",
      description: "Inspect XLSX/XLS/ODS sheets & formulas, convert CSV↔XLSX/TSV, and clean, merge, or split CSVs.",
      acceptedExtensions: ["xlsx", "xls", "ods", "csv", "tsv"],
      status: "planned",
    },
    {
      id: "doc-text-md",
      name: "Text, Encoding & Markdown Tools",
      description: "Live stats, transforms, UTF-8/Windows-1252/UTF-16 encoding conversion, sanitized Markdown preview & TOC.",
      acceptedExtensions: ["txt", "md", "html"],
      status: "planned",
    },
  ],
};
