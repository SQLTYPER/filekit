import type { ToolkitSpec } from "@/types/processing";

export const ARCHIVE_TOOLKIT_SPEC: ToolkitSpec = {
  id: "archives",
  title: "Archive Toolkit",
  tagline: "Safe, zip-slip-protected archive management on your machine.",
  overview:
    "Create and extract ZIP archives, preview contents without unpacking, and generate password-protected archives with strict Rust path-boundary enforcement.",
  acceptedTypesLabel: ".zip, .tar, .gz",
  targetPhase: "Phase 4 · Planned",
  operations: [
    {
      id: "archive-create",
      name: "Create ZIP",
      description: "Bundle explicitly selected files into a new ZIP archive with compression presets.",
      acceptedExtensions: [],
      status: "planned",
    },
    {
      id: "archive-extract",
      name: "Extract ZIP",
      description: "Unpack ZIP archives safely with strict directory-traversal protection.",
      acceptedExtensions: ["zip"],
      status: "planned",
    },
    {
      id: "archive-browse",
      name: "Browse Contents",
      description: "Inspect archive file lists and uncompressed sizes before extracting.",
      acceptedExtensions: ["zip"],
      status: "planned",
    },
    {
      id: "archive-password",
      name: "Password-Protected ZIP",
      description: "Encrypt newly created ZIP archives locally using strong AES encryption.",
      acceptedExtensions: [],
      status: "planned",
    },
  ],
};
