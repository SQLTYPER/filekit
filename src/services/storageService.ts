import type { TempCleanupResult, TempStorageInfo } from "@/types/storage";
import { invokeNative, isNativeRuntime } from "./native";

export async function getTempStorageInfo(): Promise<TempStorageInfo> {
  if (!isNativeRuntime()) {
    return {
      directory: "AppLocalData/com.filekit.desktop/temp (available in desktop app)",
      fileCount: 0,
      totalBytes: 0,
      lastCleanedUnixMs: null,
      autoCleanOnExit: true,
    };
  }
  return invokeNative<TempStorageInfo>("get_temp_storage_info");
}

export async function cleanupTempStorage(): Promise<TempCleanupResult> {
  if (!isNativeRuntime()) {
    return {
      removedEntries: 0,
      reclaimedBytes: 0,
      remainingBytes: 0,
      cleanedAtUnixMs: Date.now(),
    };
  }
  return invokeNative<TempCleanupResult>("cleanup_temp_storage");
}

export async function setAutoCleanOnExit(enabled: boolean): Promise<boolean> {
  if (!isNativeRuntime()) return enabled;
  return invokeNative<boolean>("set_auto_clean_on_exit", { enabled });
}
