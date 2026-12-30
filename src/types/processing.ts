import type { ToolkitId } from "./navigation";

export type ProcessingStatus =
  | "idle"
  | "validating"
  | "ready"
  | "processing"
  | "completed"
  | "failed"
  | "cancelled";

export interface ProcessingRequest<TOptions = Record<string, unknown>> {
  jobId: string;
  toolkit: ToolkitId;
  operation: string;
  inputPaths: string[];
  outputDirectory: string | null;
  options: TOptions;
}

export interface ProcessingProgress {
  jobId: string;
  toolkit: ToolkitId;
  operation: string;
  status: ProcessingStatus;
  percent: number | null;
  message: string;
}

export interface ProcessingResult {
  jobId: string;
  status: Extract<ProcessingStatus, "completed" | "failed" | "cancelled">;
  outputPaths: string[];
  errorMessage?: string;
  durationMs: number;
}

export interface ProcessingCapabilities {
  engineVersion: string;
  localOnly: boolean;
  activeJobs: number;
  implementedToolkits: ToolkitId[];
  plannedToolkits: ToolkitId[];
}

export interface ToolkitOperationSpec {
  id: string;
  name: string;
  description: string;
  acceptedExtensions: string[];
  status: "planned";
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
