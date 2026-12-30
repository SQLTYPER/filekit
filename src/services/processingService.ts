import type { ProcessingCapabilities, ProcessingStatus } from "@/types/processing";
import { invokeNative, isNativeRuntime } from "./native";

/**
 * Canonical 7-step local processing lifecycle shared by all future FileKit toolkits.
 */
export const PROCESSING_LIFECYCLE_STEPS = [
  { step: 1, title: "Select input", detail: "Explicit user file selection or drop" },
  { step: 2, title: "Validate input", detail: "Rust-side path, boundary & format check" },
  { step: 3, title: "Configure operation", detail: "Local tool parameters & overwrite safety" },
  { step: 4, title: "Start processing", detail: "Non-blocking background Rust task" },
  { step: 5, title: "Report progress", detail: "Structured progress & cancellation channel" },
  { step: 6, title: "Complete or fail", detail: "Auto-clean isolated temp workspace" },
  { step: 7, title: "Save output", detail: "User chooses destination — never auto-overwrites" },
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
      implementedToolkits: [],
      plannedToolkits: ["pdf", "images", "archives", "developer", "documents", "inspector"],
    };
  }
  return invokeNative<ProcessingCapabilities>("get_processing_capabilities");
}

export async function cancelProcessingJob(jobId: string): Promise<boolean> {
  if (!isNativeRuntime()) {
    return false;
  }
  return invokeNative<boolean>("cancel_processing_job", { jobId });
}
