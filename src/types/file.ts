import type { ToolkitId } from "./navigation";

export type FileSource = "native-dialog" | "native-drop" | "web-preview";

export type FileCategory =
  | "pdf"
  | "image"
  | "archive"
  | "document"
  | "code"
  | "media"
  | "executable"
  | "binary"
  | "empty";

export interface DetectedFileType {
  category: FileCategory;
  detectedKind: string;
  detectedMime: string;
  signatureLabel: string;
  extensionMismatch: boolean;
  recommendedToolkits: ToolkitId[];
}

export interface SelectedFile {
  id: string;
  name: string;
  extension: string;
  sizeBytes: number;
  /** Absolute local path when selected inside the native Tauri desktop runtime. */
  path: string | null;
  isReadOnly: boolean;
  modifiedUnixMs: number | null;
  selectedAtUnixMs: number;
  source: FileSource;
  detection?: DetectedFileType;
}

export interface FileSelectionResult {
  files: SelectedFile[];
  cancelled: boolean;
  errors: string[];
}

export interface FileValidationResult {
  valid: boolean;
  reason?: string;
}
