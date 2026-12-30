import type { ToolkitSpec } from "@/types/processing";

export const ADVANCED_TOOLKIT_SPEC: ToolkitSpec = {
  id: "advanced",
  title: "Advanced Toolkit",
  tagline: "Low-level binary inspection, integrity verification, and chunked splitting.",
  overview:
    "Inspect raw hex bytes, compare binary files, verify cryptographic integrity, inspect supported file structures, and split or join oversized files safely.",
  acceptedTypesLabel: "Any local file",
  targetPhase: "Phase 8 · Planned",
  operations: [
    {
      id: "adv-hex",
      name: "Hex Viewer",
      description: "Stream-read large binaries as hex and ASCII without loading the whole file.",
      acceptedExtensions: [],
      status: "planned",
    },
    {
      id: "adv-binary-diff",
      name: "Binary Comparison",
      description: "Compare two binary files byte-by-byte and highlight offset differences.",
      acceptedExtensions: [],
      status: "planned",
    },
    {
      id: "adv-integrity",
      name: "Integrity Verification",
      description: "Verify SHA-256 and SHA-512 checksums against trusted manifests.",
      acceptedExtensions: [],
      status: "planned",
    },
    {
      id: "adv-split-join",
      name: "Large File Split & Join",
      description: "Chunk large files for transfer and reassemble them with hash verification.",
      acceptedExtensions: [],
      status: "planned",
    },
    {
      id: "adv-structure",
      name: "Format Structure Inspection",
      description: "Inspect container headers and internal structural sections for supported formats.",
      acceptedExtensions: [],
      status: "planned",
    },
  ],
};
