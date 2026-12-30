import { invoke, isTauri } from "@tauri-apps/api/core";
import type { AppInfo } from "@/types/storage";

/**
 * Checks whether FileKit is running inside the native Tauri desktop shell.
 * Falls back cleanly in standalone browser previews without throwing.
 */
export function isNativeRuntime(): boolean {
  try {
    return isTauri();
  } catch {
    return false;
  }
}

export async function invokeNative<T>(
  command: string,
  args?: Record<string, unknown>
): Promise<T> {
  if (!isNativeRuntime()) {
    throw new Error(`Native command "${command}" is only available in the FileKit desktop app.`);
  }
  return invoke<T>(command, args);
}

export async function getAppInfo(): Promise<AppInfo> {
  if (!isNativeRuntime()) {
    return {
      name: "FileKit",
      version: "0.1.0",
      platform: "web-preview",
      arch: "browser",
      localOnlyProcessing: true,
      telemetryEnabled: false,
      cloudSyncEnabled: false,
    };
  }
  return invokeNative<AppInfo>("get_app_info");
}
