import { invoke, isTauri } from "@tauri-apps/api/core";
import type { AppInfo, ExternalEngineStatus } from "@/types/storage";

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

export async function getOptionalDependencies(): Promise<ExternalEngineStatus[]> {
  if (!isNativeRuntime()) {
    return [
      {
        name: "FFmpeg",
        purpose: "Optional local audio & video processing engine (Phase 7)",
        detected: false,
        requiredForCore: false,
      },
      {
        name: "Tesseract OCR",
        purpose: "Optional local OCR engine for scanned PDFs and images (Phase 8)",
        detected: false,
        requiredForCore: false,
      },
    ];
  }
  return invokeNative<ExternalEngineStatus[]>("get_optional_dependencies");
}
