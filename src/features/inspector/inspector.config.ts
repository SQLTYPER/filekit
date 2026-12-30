import type { ToolkitSpec } from "@/types/processing";

export const INSPECTOR_TOOLKIT_SPEC: ToolkitSpec = {
  id: "inspector",
  title: "File Inspector",
  tagline: "Deep local inspection without uploading or modifying files.",
  overview:
    "Detect true file signatures, inspect disk footprints and metadata, verify cryptographic checksums, and locate duplicate files inside folders you explicitly pick.",
  acceptedTypesLabel: "Any local file",
  targetPhase: "Phase 7 · Planned",
  operations: [
    {
      id: "inspector-type-detect",
      name: "File Type Detection",
      description: "Identify real MIME/magic-byte signatures even when extensions are misleading.",
      acceptedExtensions: [],
      status: "planned",
    },
    {
      id: "inspector-size-analysis",
      name: "File Size Analysis",
      description: "Review exact byte sizes and distribution across explicitly selected items.",
      acceptedExtensions: [],
      status: "planned",
    },
    {
      id: "inspector-metadata",
      name: "Metadata Viewer",
      description: "Read file attributes, timestamps, and embedded format headers safely.",
      acceptedExtensions: [],
      status: "planned",
    },
    {
      id: "inspector-duplicates",
      name: "Duplicate Detection",
      description: "Spot identical files via local content hashing inside user-chosen folders.",
      acceptedExtensions: [],
      status: "planned",
    },
    {
      id: "inspector-checksum",
      name: "Checksum Verification",
      description: "Compare computed SHA-256 or SHA-512 digests against expected values.",
      acceptedExtensions: [],
      status: "planned",
    },
  ],
};
