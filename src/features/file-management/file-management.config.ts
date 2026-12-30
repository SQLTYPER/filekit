import type { ToolkitSpec } from "@/types/processing";

export const FILE_MANAGEMENT_SPEC: ToolkitSpec = {
  id: "file-management",
  title: "File Management",
  tagline: "Safe bulk renaming, organization, analysis, and duplicate detection.",
  overview:
    "Batch rename, organize, analyze folder sizes, locate true hash-verified duplicates, split/join large files, and delete safely with confirmation.",
  acceptedTypesLabel: "Explicitly selected files or folders",
  targetPhase: "Phase 4 · Planned",
  operations: [
    {
      id: "fm-bulk-rename",
      name: "Bulk Rename",
      description: "Preview pattern-based renames before applying any change to disk.",
      acceptedExtensions: [],
      status: "planned",
    },
    {
      id: "fm-batch-move",
      name: "Batch Copy / Move / Organize",
      description: "Sort explicitly selected files into structured folders with overwrite guards.",
      acceptedExtensions: [],
      status: "planned",
    },
    {
      id: "fm-duplicates",
      name: "Duplicate Detection",
      description: "Filter by byte size first, then verify exact matches with cryptographic hashes.",
      acceptedExtensions: [],
      status: "planned",
    },
    {
      id: "fm-folder-analysis",
      name: "Folder & Extension Analysis",
      description: "Analyze sizes, empty files, empty folders, and extension distribution.",
      acceptedExtensions: [],
      status: "planned",
    },
    {
      id: "fm-safe-delete",
      name: "Safe Delete / Recycle Bin",
      description: "Confirm destructive actions explicitly with Recycle Bin integration.",
      acceptedExtensions: [],
      status: "planned",
    },
  ],
};
