export type FileSource = "native-dialog" | "native-drop" | "web-preview";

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
}

export interface FileSelectionResult {
  file: SelectedFile | null;
  cancelled: boolean;
  error: string | null;
}

export interface FileValidationResult {
  valid: boolean;
  reason?: string;
}
