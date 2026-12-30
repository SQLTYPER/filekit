import { invokeNative } from "@/services/native";
import type {
  BatchFileOpReport,
  DuplicateScanReport,
  FolderStatsReport,
  HashAlgorithm,
  HashReport,
  JoinResult,
  OrganizeApplyReport,
  OrganizeMode,
  OrganizePlanItem,
  RenameApplyReport,
  RenamePreviewItem,
  RenameRules,
  RenameUndoEntry,
  SplitResult,
} from "@/types/fileMgmt";
import type { OverwritePolicy } from "@/types/processing";

export async function fmPreviewRename(
  paths: string[],
  rules: RenameRules
): Promise<RenamePreviewItem[]> {
  return invokeNative<RenamePreviewItem[]>("fm_preview_rename", { paths, rules });
}

export async function fmApplyRename(items: RenamePreviewItem[]): Promise<RenameApplyReport> {
  return invokeNative<RenameApplyReport>("fm_apply_rename", { items });
}

export async function fmUndoRename(entries: RenameUndoEntry[]): Promise<RenameApplyReport> {
  return invokeNative<RenameApplyReport>("fm_undo_rename", { entries });
}

export async function fmPreviewOrganize(
  sourcePaths: string[],
  destRoot: string,
  mode: OrganizeMode
): Promise<OrganizePlanItem[]> {
  return invokeNative<OrganizePlanItem[]>("fm_preview_organize", { sourcePaths, destRoot, mode });
}

export async function fmApplyOrganize(
  plan: OrganizePlanItem[],
  moveFiles: boolean,
  overwritePolicy: OverwritePolicy
): Promise<OrganizeApplyReport> {
  return invokeNative<OrganizeApplyReport>("fm_apply_organize", {
    plan,
    moveFiles,
    overwritePolicy,
  });
}

export async function fmFindDuplicates(
  folderPaths: string[],
  minBytes = 1
): Promise<DuplicateScanReport> {
  return invokeNative<DuplicateScanReport>("fm_find_duplicates", { folderPaths, minBytes });
}

export async function fmSplitFile(params: {
  path: string;
  outputDir: string;
  chunkBytes: number | null;
  partCount: number | null;
  overwritePolicy: OverwritePolicy;
}): Promise<SplitResult> {
  return invokeNative<SplitResult>("fm_split_file", params);
}

export async function fmJoinFiles(params: {
  manifestPath: string;
  outputDir: string;
  outputName: string | null;
  overwritePolicy: OverwritePolicy;
}): Promise<JoinResult> {
  return invokeNative<JoinResult>("fm_join_files", params);
}

export async function fmCopyOrMove(params: {
  sourcePaths: string[];
  destDir: string;
  moveFiles: boolean;
  overwritePolicy: OverwritePolicy;
}): Promise<BatchFileOpReport> {
  return invokeNative<BatchFileOpReport>("fm_copy_or_move", params);
}

export async function fmDeleteConfirmed(
  paths: string[],
  confirmed: boolean
): Promise<BatchFileOpReport> {
  return invokeNative<BatchFileOpReport>("fm_delete_confirmed", { paths, confirmed });
}

export async function fmCreateFolder(parentDir: string, folderName: string): Promise<string> {
  return invokeNative<string>("fm_create_folder", { parentDir, folderName });
}

export async function fmHashFile(
  path: string,
  algorithm: HashAlgorithm,
  expected?: string
): Promise<HashReport> {
  return invokeNative<HashReport>("fm_hash_file", {
    path,
    algorithm,
    expected: expected || null,
  });
}

export async function fmCompareHashes(first: string, second: string): Promise<boolean> {
  return invokeNative<boolean>("fm_compare_hashes", { first, second });
}

export async function fmAnalyzeFolder(directory: string): Promise<FolderStatsReport> {
  return invokeNative<FolderStatsReport>("fm_analyze_folder", { directory });
}
