import { open } from "@tauri-apps/plugin-dialog";
import { invokeNative, isNativeRuntime } from "@/services/native";
import type {
  ArchiveCreateReport,
  ArchiveFormat,
  ArchiveInfo,
  ExtractionLimits,
  ExtractionReport,
  IntegrityReport,
} from "@/types/archive";
import type { OverwritePolicy } from "@/types/processing";

export async function pickArchiveFiles(multiple = false): Promise<string[]> {
  if (!isNativeRuntime()) return [];
  const selected = await open({
    multiple,
    directory: false,
    title: multiple ? "Select archive file(s)" : "Select an archive file",
    filters: [
      {
        name: "Archives",
        extensions: ["zip", "7z", "tar", "gz", "tgz", "bz2", "tbz2", "xz", "txz"],
      },
    ],
  });
  if (!selected) return [];
  return Array.isArray(selected) ? selected : [selected];
}

export async function pickAnyFilesOrFolder(directory = false): Promise<string[]> {
  if (!isNativeRuntime()) return [];
  const selected = await open({
    multiple: !directory,
    directory,
    title: directory ? "Select folder" : "Select files",
  });
  if (!selected) return [];
  return Array.isArray(selected) ? selected : [selected];
}

export async function archiveInspect(path: string, password?: string): Promise<ArchiveInfo> {
  return invokeNative<ArchiveInfo>("archive_inspect", { path, password: password || null });
}

export async function archiveTestIntegrity(
  path: string,
  password?: string
): Promise<IntegrityReport> {
  return invokeNative<IntegrityReport>("archive_test_integrity", {
    path,
    password: password || null,
  });
}

export async function archiveExtract(params: {
  path: string;
  destDir: string;
  selectedEntries: string[];
  createSubfolder: boolean;
  password?: string;
  limits?: ExtractionLimits;
  overwritePolicy: OverwritePolicy;
}): Promise<ExtractionReport> {
  return invokeNative<ExtractionReport>("archive_extract", {
    ...params,
    password: params.password || null,
    limits: params.limits ?? null,
  });
}

export async function archiveCreate(params: {
  inputPaths: string[];
  outputDir: string;
  outputName: string;
  format: ArchiveFormat;
  compressionLevel: number;
  password?: string;
  comment?: string;
  excludeTerms: string[];
  overwritePolicy: OverwritePolicy;
}): Promise<ArchiveCreateReport> {
  return invokeNative<ArchiveCreateReport>("archive_create", {
    ...params,
    password: params.password || null,
    comment: params.comment || null,
  });
}

export async function archiveModifyZip(params: {
  sourceZip: string;
  outputDir: string;
  outputName: string;
  removeEntries: string[];
  renameMap: Record<string, string>;
  addFiles: string[];
  password?: string;
  overwritePolicy: OverwritePolicy;
}): Promise<ArchiveCreateReport> {
  return invokeNative<ArchiveCreateReport>("archive_modify_zip", {
    ...params,
    password: params.password || null,
  });
}
