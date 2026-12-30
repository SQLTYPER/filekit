import type { ToolkitId } from "./navigation";

export type ProcessingStatus =
  | "queued"
  | "validating"
  | "running"
  | "completed"
  | "failed"
  | "cancelled";

export type OverwritePolicy = "fail" | "rename" | "overwrite";

export interface JobFileResult {
  inputName: string;
  outputPath: string | null;
  success: boolean;
  error: string | null;
}

export interface JobRecord {
  jobId: string;
  toolkit: ToolkitId;
  operation: string;
  status: ProcessingStatus;
  progressPercent: number | null;
  currentStage: string;
  filesProcessed: number;
  totalFiles: number;
  inputNames: string[];
  outputPaths: string[];
  fileResults: JobFileResult[];
  errorSummary: string | null;
  errorDetail: string | null;
  createdAtUnixMs: number;
  startedAtUnixMs: number | null;
  completedAtUnixMs: number | null;
  durationMs: number | null;
}

export interface ProcessingCapabilities {
  engineVersion: string;
  localOnly: boolean;
  activeJobs: number;
  historyCount: number;
  implementedToolkits: ToolkitId[];
  plannedToolkits: ToolkitId[];
}

export interface ToolkitOperationSpec {
  id: string;
  name: string;
  description: string;
  acceptedExtensions: string[];
  status: "planned" | "available";
}

export interface ToolkitSpec {
  id: ToolkitId;
  title: string;
  tagline: string;
  overview: string;
  acceptedTypesLabel: string;
  targetPhase: string;
  operations: ToolkitOperationSpec[];
}
