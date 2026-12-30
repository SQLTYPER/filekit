export type HashAlgorithm = "md5" | "sha1" | "sha256" | "sha512";
export type OrganizeMode = "extension" | "file_type" | "created_date" | "modified_date";

export interface RenameRules {
  prefix: string;
  suffix: string;
  findText: string;
  replaceText: string;
  useRegex: boolean;
  removeText: string;
  addNumbering: boolean;
  startNumber: number;
  padding: number;
  caseMode: "none" | "lower" | "upper" | "title";
  cleanSpaces: boolean;
  newExtension: string | null;
}

export interface RenamePreviewItem {
  originalPath: string;
  originalName: string;
  newName: string;
  newPath: string;
  changed: boolean;
  collision: boolean;
  error: string | null;
}

export interface RenameUndoEntry {
  fromPath: string;
  toPath: string;
}

export interface RenameApplyReport {
  renamedCount: number;
  skippedCount: number;
  errors: string[];
  undoEntries: RenameUndoEntry[];
}

export interface OrganizePlanItem {
  sourcePath: string;
  fileName: string;
  bucket: string;
  targetDir: string;
}

export interface OrganizeApplyReport {
  processedCount: number;
  errors: string[];
}

export interface DuplicateFileItem {
  path: string;
  fileName: string;
  sizeBytes: number;
  modifiedUnixMs: number | null;
}

export interface DuplicateGroup {
  sha256: string;
  sizeBytes: number;
  recoverableBytes: number;
  files: DuplicateFileItem[];
}

export interface DuplicateScanReport {
  scannedFiles: number;
  groupCount: number;
  duplicateFileCount: number;
  totalRecoverableBytes: number;
  groups: DuplicateGroup[];
}

export interface SplitResult {
  manifestPath: string;
  partPaths: string[];
  originalSha256: string;
  partCount: number;
}

export interface JoinResult {
  outputPath: string;
  sizeBytes: number;
  sha256: string;
  hashVerified: boolean;
}

export interface BatchFileOpReport {
  succeeded: number;
  errors: string[];
}

export interface HashReport {
  path: string;
  algorithm: string;
  digest: string;
  verified: boolean | null;
}

export interface FolderStatsReport {
  directory: string;
  totalFiles: number;
  totalFolders: number;
  totalBytes: number;
  emptyFiles: number;
  emptyFolders: number;
  byExtension: [string, number, number][];
}
