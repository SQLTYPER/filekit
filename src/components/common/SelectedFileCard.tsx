import { FileText, Lock, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { SelectedFile } from "@/types/file";
import {
  formatBytes,
  formatDateTime,
  formatExtensionLabel,
  shortenPath,
} from "@/utils/format";

export function SelectedFileCard({
  file,
  onRemove,
}: {
  file: SelectedFile;
  onRemove?: (id: string) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-border-default bg-surface px-4 py-3 transition-colors hover:border-border-strong">
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-accent-border bg-accent-soft text-accent">
          <FileText className="h-4 w-4" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-sm font-medium text-text-primary">{file.name}</p>
            <Badge variant="neutral" className="font-mono text-[11px]">
              {formatExtensionLabel(file.extension)}
            </Badge>
            {file.isReadOnly && (
              <Badge variant="warning" className="text-[11px]">
                <Lock className="h-3 w-3" aria-hidden="true" />
                Read-only
              </Badge>
            )}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-text-secondary">
            <span className="font-mono">{formatBytes(file.sizeBytes)}</span>
            {file.path && (
              <span className="truncate text-text-muted" title={file.path}>
                {shortenPath(file.path)}
              </span>
            )}
            {file.source === "web-preview" && (
              <span className="text-text-muted">Browser preview metadata</span>
            )}
            {file.modifiedUnixMs && (
              <span className="hidden text-text-muted xl:inline">
                Modified {formatDateTime(file.modifiedUnixMs)}
              </span>
            )}
          </div>
        </div>
      </div>

      {onRemove && (
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Remove ${file.name} from selection`}
          onClick={() => onRemove(file.id)}
          className="shrink-0 text-text-muted hover:text-danger"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </Button>
      )}
    </div>
  );
}
