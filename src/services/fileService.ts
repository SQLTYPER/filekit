import { open } from "@tauri-apps/plugin-dialog";
import type { DetectedFileType, FileSelectionResult, SelectedFile } from "@/types/file";
import type { OverwritePolicy } from "@/types/processing";
import { extractExtension } from "@/utils/format";
import { invokeNative, isNativeRuntime } from "./native";

interface NativeFileMetadata {
  path: string;
  name: string;
  extension: string;
  sizeBytes: number;
  isFile: boolean;
  isReadOnly: boolean;
  modifiedUnixMs: number | null;
  createdUnixMs: number | null;
  detection?: DetectedFileType;
}

interface BatchInspectionResult {
  files: NativeFileMetadata[];
  errors: string[];
}

function createFileId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `file-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function toSelectedFileFromNative(
  meta: NativeFileMetadata,
  source: "native-dialog" | "native-drop"
): SelectedFile {
  return {
    id: createFileId(),
    name: meta.name,
    extension: meta.extension || extractExtension(meta.name),
    sizeBytes: meta.sizeBytes,
    path: meta.path,
    isReadOnly: meta.isReadOnly,
    modifiedUnixMs: meta.modifiedUnixMs,
    selectedAtUnixMs: Date.now(),
    source,
    detection: meta.detection,
  };
}

/**
 * Inspects a single native path via Rust (metadata + first 512 header bytes only).
 */
export async function inspectNativeFilePath(
  rawPath: string,
  source: "native-dialog" | "native-drop" = "native-dialog"
): Promise<SelectedFile> {
  const metadata = await invokeNative<NativeFileMetadata>("inspect_selected_file", {
    path: rawPath,
  });
  return toSelectedFileFromNative(metadata, source);
}

/**
 * Inspects multiple native paths via Rust with per-file error isolation.
 */
export async function inspectNativeFilePaths(
  rawPaths: string[],
  source: "native-dialog" | "native-drop" = "native-dialog"
): Promise<FileSelectionResult> {
  if (rawPaths.length === 0) {
    return { files: [], cancelled: true, errors: [] };
  }
  const result = await invokeNative<BatchInspectionResult>("inspect_selected_files", {
    paths: rawPaths,
  });
  return {
    files: result.files.map((meta) => toSelectedFileFromNative(meta, source)),
    cancelled: false,
    errors: result.errors,
  };
}

/**
 * Converts a browser File object into a SelectedFile snapshot when previewing
 * the UI outside the Tauri desktop runtime.
 */
export function inspectBrowserFile(file: File): SelectedFile {
  return {
    id: createFileId(),
    name: file.name,
    extension: extractExtension(file.name),
    sizeBytes: file.size,
    path: null,
    isReadOnly: false,
    modifiedUnixMs: Number.isFinite(file.lastModified) ? file.lastModified : null,
    selectedAtUnixMs: Date.now(),
    source: "web-preview",
  };
}

/**
 * Opens the OS native multi-file picker inside Tauri.
 * Returns `{ cancelled: true }` cleanly if dismissed.
 */
export async function openNativeFilePicker(multiple = true): Promise<FileSelectionResult> {
  if (!isNativeRuntime()) {
    return {
      files: [],
      cancelled: false,
      errors: ["Native file picker requires the FileKit desktop shell."],
    };
  }

  try {
    const selected = await open({
      multiple,
      directory: false,
      title: multiple ? "Select file(s) for FileKit" : "Select a file for FileKit",
    });

    if (!selected) {
      return { files: [], cancelled: true, errors: [] };
    }

    const paths = Array.isArray(selected) ? selected : [selected];
    const validPaths = paths.filter((item): item is string => typeof item === "string" && item.length > 0);
    if (validPaths.length === 0) {
      return { files: [], cancelled: true, errors: [] };
    }

    return await inspectNativeFilePaths(validPaths, "native-dialog");
  } catch (err) {
    return {
      files: [],
      cancelled: false,
      errors: [err instanceof Error ? err.message : "Could not open the selected file(s)."],
    };
  }
}

/**
 * Opens a native folder picker and validates the folder in Rust so protected
 * Windows system directories cannot be selected as default output paths.
 */
export async function openOutputDirectoryPicker(): Promise<{
  directory: string | null;
  cancelled: boolean;
  error: string | null;
}> {
  if (!isNativeRuntime()) {
    return {
      directory: null,
      cancelled: false,
      error: "Selecting a local output directory is only available in the desktop app.",
    };
  }

  try {
    const selected = await open({
      multiple: false,
      directory: true,
      title: "Choose default output folder",
    });

    if (!selected || typeof selected !== "string") {
      return { directory: null, cancelled: true, error: null };
    }

    const validatedPath = await invokeNative<string>("validate_output_directory", {
      path: selected,
    });
    return { directory: validatedPath, cancelled: false, error: null };
  } catch (err) {
    return {
      directory: null,
      cancelled: false,
      error:
        typeof err === "string"
          ? err
          : err instanceof Error
            ? err.message
            : "Selected directory could not be validated.",
    };
  }
}

export async function resolveOutputPath(
  outputDir: string,
  filename: string,
  policy: OverwritePolicy = "rename"
): Promise<string> {
  return invokeNative<string>("resolve_output_path", {
    outputDir,
    filename,
    policy,
  });
}

export async function revealInExplorer(path: string): Promise<void> {
  await invokeNative<void>("reveal_in_explorer", { path });
}
