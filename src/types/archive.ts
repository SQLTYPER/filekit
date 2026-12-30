export type ArchiveFormat =
  | "zip"
  | "seven_z"
  | "tar"
  | "tar_gz"
  | "tar_bz2"
  | "tar_xz"
  | "gz"
  | "bz2"
  | "xz";

export interface ArchiveEntryInfo {
  path: string;
  isDir: boolean;
  isSymlink: boolean;
  uncompressedSize: number;
  compressedSize: number;
  encrypted: boolean;
  unsafeReason: string | null;
}

export interface ArchiveInfo {
  path: string;
  fileName: string;
  format: ArchiveFormat;
  formatLabel: string;
  compressedSize: number;
  totalUncompressedSize: number;
  compressionRatioPercent: number;
  entryCount: number;
  isEncrypted: boolean;
  comment: string | null;
  securityWarnings: string[];
  entries: ArchiveEntryInfo[];
}

export interface ExtractionLimits {
  maxTotalBytes: number;
  maxSingleFileBytes: number;
  maxEntries: number;
  maxDepth: number;
}

export interface ExtractionReport {
  destination: string;
  extractedFiles: number;
  extractedBytes: number;
  skippedUnsafeEntries: number;
  warnings: string[];
}

export interface ArchiveCreateReport {
  outputPath: string;
  formatLabel: string;
  filesAdded: number;
  totalInputBytes: number;
  archiveBytes: number;
  encryptionLabel: string | null;
}

export interface IntegrityReport {
  path: string;
  formatLabel: string;
  valid: boolean;
  checkedEntries: number;
  corruptedEntries: string[];
  message: string;
}
