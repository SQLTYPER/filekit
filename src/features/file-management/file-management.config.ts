import type { ToolkitSpec } from "@/types/processing";

export const FILE_MANAGEMENT_SPEC: ToolkitSpec = {
  id: "file-management",
  title: "File Management",
  tagline: "Batch rename, organize, duplicate finder, split/join, and file utilities.",
  overview:
    "Preview renames with undo, dry-run folder organization, SHA-256 duplicate scanning, manifest-verified file split/join, hashing, and safe confirmed operations.",
  acceptedTypesLabel: "Explicitly selected files or folders",
  targetPhase: "Phase 4 · Active",
  operations: [
    {
      id: "fm-rename",
      name: "Batch Rename & Undo",
      description: "Regex, prefix/suffix, numbering, case conversion, collision detection, undo.",
      acceptedExtensions: [],
      status: "planned",
    },
    {
      id: "fm-organize",
      name: "Dry-Run Organizer",
      description: "Group by extension, detected file type, or created/modified month.",
      acceptedExtensions: [],
      status: "planned",
    },
    {
      id: "fm-duplicates",
      name: "Duplicate Finder (SHA-256)",
      description: "Size-bucketed streaming hash verification with manual selection.",
      acceptedExtensions: [],
      status: "planned",
    },
  ],
};
