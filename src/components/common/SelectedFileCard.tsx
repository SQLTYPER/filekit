import { useState } from "react";
import { AlertTriangle, ArrowUpRight, FileText, Lock, X } from "lucide-react";
import { getRouteMeta } from "@/app/routes";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getQuickActionsForCategory } from "@/data/presets";
import type { SelectedFile } from "@/types/file";
import type { ToolkitId } from "@/types/navigation";
import {
  formatBytes,
  formatDateTime,
  formatExtensionLabel,
  shortenPath,
} from "@/utils/format";

export function SelectedFileCard({
  file,
  onRemove,
  onOpenToolkit,
}: {
  file: SelectedFile;
  onRemove?: (id: string) => void;
  onOpenToolkit?: (toolkit: ToolkitId) => void;
}) {
  const detection = file.detection;
  const [suggestionsDismissed, setSuggestionsDismissed] = useState(false);

  const whyRecommended = detection
    ? detection.extensionMismatch
      ? "Matched by real file signature bytes, which differ from the filename extension."
      : `Detected as ${detection.detectedKind} (${detection.detectedMime}) locally.`
    : null;

  return (
    <div className="rounded-xl border border-border-default bg-surface px-4 py-3 transition-colors hover:border-border-strong">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-accent-border bg-accent-soft text-accent">
            <FileText className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="truncate text-sm font-medium text-text-primary">{file.name}</p>
              <Badge variant="neutral" className="font-mono text-[11px]">
                {formatExtensionLabel(file.extension)}
              </Badge>
              {detection && (
                <Badge variant="accent" className="text-[11px]">
                  {detection.detectedKind}
                </Badge>
              )}
              {detection?.extensionMismatch && (
                <Badge variant="warning" className="text-[11px]">
                  <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                  Extension mismatch
                </Badge>
              )}
              {file.isReadOnly && (
                <Badge variant="warning" className="text-[11px]">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  Read-only
                </Badge>
              )}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-text-secondary">
              <span className="font-mono">{formatBytes(file.sizeBytes)}</span>
              {detection && (
                <span className="font-mono text-text-muted">{detection.detectedMime}</span>
              )}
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

            {detection &&
              detection.recommendedToolkits.length > 0 &&
              onOpenToolkit &&
              !suggestionsDismissed && (
                <div className="mt-2.5 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 text-[11px] text-text-muted">Recommended:</span>
                    {detection.recommendedToolkits.map((toolkitId, idx) => {
                      const meta = getRouteMeta(toolkitId);
                      const isPrimary = idx === 0;
                      return (
                        <button
                          key={toolkitId}
                          type="button"
                          onClick={() => onOpenToolkit(toolkitId)}
                          className={
                            isPrimary
                              ? "inline-flex items-center gap-1 rounded-md border border-accent/50 bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-accent transition-colors hover:bg-accent/20"
                              : "inline-flex items-center gap-1 rounded-md border border-border-default bg-inset px-2 py-0.5 text-[11px] font-medium text-text-secondary transition-colors hover:border-accent-border hover:bg-accent-soft hover:text-accent"
                          }
                        >
                          {meta.shortLabel}
                          <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => setSuggestionsDismissed(true)}
                      className="ml-1 text-[10px] text-text-muted underline-offset-2 hover:text-text-primary hover:underline"
                    >
                      Dismiss
                    </button>
                  </div>
                  <p className="text-[11px] text-text-muted">
                    {whyRecommended ? `${whyRecommended} ` : ""}
                    You can: {getQuickActionsForCategory(detection.category).join(" · ")}
                  </p>
                </div>
              )}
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
    </div>
  );
}
