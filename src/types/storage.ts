export interface TempStorageInfo {
  directory: string;
  fileCount: number;
  totalBytes: number;
  lastCleanedUnixMs: number | null;
  autoCleanOnExit?: boolean;
}

export interface TempCleanupResult {
  removedEntries: number;
  reclaimedBytes: number;
  remainingBytes: number;
  cleanedAtUnixMs: number;
}

export interface AppInfo {
  name: string;
  version: string;
  platform: string;
  arch: string;
  localOnlyProcessing: boolean;
  telemetryEnabled: boolean;
  cloudSyncEnabled: boolean;
}

export interface ExternalEngineStatus {
  name: string;
  purpose: string;
  detected: boolean;
  requiredForCore: boolean;
}
