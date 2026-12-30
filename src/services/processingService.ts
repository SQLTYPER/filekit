import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type { JobRecord, ProcessingCapabilities, ProcessingStatus } from "@/types/processing";
import { invokeNative, isNativeRuntime } from "./native";

export const JOB_PROGRESS_EVENT = "filekit://job-progress";

/**
 * Canonical 7-step local processing lifecycle shared by all FileKit toolkits.
 */
export const PROCESSING_LIFECYCLE_STEPS = [
  { step: 1, title: "Select input", detail: "Explicit user file selection or drop" },
  { step: 2, title: "Validate input", detail: "Rust-side path, signature & format check" },
  { step: 3, title: "Configure operation", detail: "Local tool parameters & overwrite safety" },
  { step: 4, title: "Start processing", detail: "Non-blocking background Rust task" },
  { step: 5, title: "Report progress", detail: "Live event stream & cancel token" },
  { step: 6, title: "Complete or fail", detail: "Auto-clean isolated temp workspace" },
  { step: 7, title: "Save output", detail: "Safe destination — never silently overwrites" },
] as const;

export function isTerminalStatus(status: ProcessingStatus): boolean {
  return status === "completed" || status === "failed" || status === "cancelled";
}

export async function getProcessingCapabilities(): Promise<ProcessingCapabilities> {
  if (!isNativeRuntime()) {
    return {
      engineVersion: "0.1.0",
      localOnly: true,
      activeJobs: 0,
      historyCount: 0,
      implementedToolkits: [],
      plannedToolkits: [
        "pdf",
        "images",
        "archives",
        "documents",
        "developer",
        "media",
        "file-management",
        "inspector",
        "ocr",
        "advanced",
      ],
    };
  }
  return invokeNative<ProcessingCapabilities>("get_processing_capabilities");
}

export async function listActiveJobs(): Promise<JobRecord[]> {
  if (!isNativeRuntime()) return [];
  return invokeNative<JobRecord[]>("list_processing_jobs");
}

export async function getProcessingHistory(): Promise<JobRecord[]> {
  if (!isNativeRuntime()) return [];
  return invokeNative<JobRecord[]>("get_processing_history");
}

export async function clearProcessingHistory(): Promise<void> {
  if (!isNativeRuntime()) return;
  await invokeNative<void>("clear_processing_history");
}

export async function cancelProcessingJob(jobId: string): Promise<boolean> {
  if (!isNativeRuntime()) return false;
  return invokeNative<boolean>("cancel_processing_job", { jobId });
}

export async function subscribeJobProgress(
  handler: (job: JobRecord) => void
): Promise<UnlistenFn> {
  if (!isNativeRuntime()) {
    return () => {};
  }
  return listen<JobRecord>(JOB_PROGRESS_EVENT, (event) => {
    handler(event.payload);
  });
}
