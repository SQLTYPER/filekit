import { open } from "@tauri-apps/plugin-dialog";
import type { FileSelectionResult, SelectedFile } from "@/types/file";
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
  };
}

/**
 * Inspects a single native path via the Rust backend without reading file contents.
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
 * Opens the OS native file picker inside Tauri.
 * Returns `{ cancelled: true }` cleanly if the user dismisses the dialog.
 */
export async function openNativeFilePicker(): Promise<FileSelectionResult> {
  if (!isNativeRuntime()) {
    return {
      file: null,
      cancelled: false,
      error: "Native file picker requires the FileKit desktop shell.",
    };
  }

  try {
    const selected = await open({
      multiple: false,
      directory: false,
      title: "Select a file for FileKit",
    });

    if (!selected) {
      return { file: null, cancelled: true, error: null };
    }

    const path = Array.isArray(selected) ? selected[0] : selected;
    if (!path || typeof path !== "string") {
      return { file: null, cancelled: true, error: null };
    }

    const file = await inspectNativeFilePath(path, "native-dialog");
    return { file, cancelled: false, error: null };
  } catch (err) {
    return {
      file: null,
      cancelled: false,
      error: err instanceof Error ? err.message : "Could not open the selected file.",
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
