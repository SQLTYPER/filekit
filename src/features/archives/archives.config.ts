import type { ToolkitSpec } from "@/types/processing";

export const ARCHIVE_TOOLKIT_SPEC: ToolkitSpec = {
  id: "archives",
  title: "Archive Toolkit",
  tagline: "Safe, zip-slip-protected archive inspection, extraction, and creation.",
  overview:
    "Create ZIP (AES-256), TAR, TAR.GZ, TAR.BZ2, and TAR.XZ. Inspect, verify integrity, and extract ZIP, 7Z, TAR, GZ, BZ2, and XZ locally with strict security limits.",
  acceptedTypesLabel: ".zip, .7z, .tar, .tar.gz, .tgz, .tar.bz2, .tar.xz, .gz, .bz2, .xz",
  targetPhase: "Phase 4 · Active",
  operations: [
    {
      id: "archive-extract",
      name: "Safe Extraction & Entry Selection",
      description: "Extract all or selected entries with zip-slip, symlink, and bomb limits.",
      acceptedExtensions: ["zip", "7z", "tar", "gz", "bz2", "xz"],
      status: "planned",
    },
    {
      id: "archive-create",
      name: "Create ZIP (AES-256) & TAR*",
      description: "Bundle files/folders with compression levels, excludes, and comments.",
      acceptedExtensions: ["zip", "tar"],
      status: "planned",
    },
    {
      id: "archive-integrity",
      name: "Integrity Check & Modify ZIP",
      description: "Verify CRC/streams without writing to disk and rebuild ZIPs safely.",
      acceptedExtensions: ["zip", "7z", "tar"],
      status: "planned",
    },
  ],
};
