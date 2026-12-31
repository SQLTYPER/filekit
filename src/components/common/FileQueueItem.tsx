import { X } from "lucide-react";
import { cn } from "@/utils/cn";
import { formatBytes } from "@/utils/format";

export interface FileKindBadge {
  label: string;
  colorClass: string;
}

export function getFileKindBadge(fileName: string): FileKindBadge {
  const lastDot = fileName.lastIndexOf(".");
  const ext = lastDot > 0 ? fileName.slice(lastDot + 1).toLowerCase() : "";
  if (ext === "pdf") {
    return { label: "PDF", colorClass: "bg-danger-soft text-danger border-danger/30" };
  }
  if (["png", "jpg", "jpeg", "webp", "bmp", "tiff", "tif", "gif", "ico"].includes(ext)) {
    return { label: ext.toUpperCase(), colorClass: "bg-violet-soft text-violet border-violet/30" };
  }
  if (["zip", "7z", "tar", "gz", "bz2", "xz", "tgz"].includes(ext)) {
    return { label: ext.toUpperCase(), colorClass: "bg-warning-soft text-warning border-warning/30" };
  }
  if (["mp4", "mkv", "mov", "avi", "webm", "mp3", "wav", "flac", "ogg", "m4a"].includes(ext)) {
    return { label: ext.toUpperCase(), colorClass: "bg-success-soft text-success border-success/30" };
  }
  if (["doc", "docx", "odt", "rtf", "ppt", "pptx", "xlsx", "xls", "ods", "csv", "tsv", "md", "txt", "html", "epub"].includes(ext)) {
    return { label: ext.toUpperCase() || "DOC", colorClass: "bg-accent-soft text-accent border-accent-border" };
  }
  return {
    label: (ext.slice(0, 4) || "FILE").toUpperCase(),
    colorClass: "bg-inset text-text-secondary border-border-default",
  };
}

/**
 * Compact workstation file queue row with semantic color-coded format badge.
 */
export function FileQueueItem({
  name,
  sizeBytes,
  subtitle,
  selected = false,
  onSelect,
  onRemove,
}: {
  name: string;
  sizeBytes?: number;
  subtitle?: string;
  selected?: boolean;
  onSelect?: () => void;
  onRemove?: () => void;
}) {
  const badge = getFileKindBadge(name);

  return (
    <div
      className={cn(
        "group flex items-center gap-2 rounded-lg border px-2 py-1.5 text-xs transition-colors",
        selected
          ? "border-accent/55 bg-accent-soft text-text-primary"
          : "border-border-subtle bg-surface/80 text-text-secondary hover:border-border-default hover:bg-surface-hover"
      )}
    >
      <button
        type="button"
        onClick={onSelect}
        className="flex min-w-0 flex-1 items-center gap-2 text-left"
      >
        <span
          className={cn(
            "inline-flex h-6 min-w-[34px] shrink-0 items-center justify-center rounded border px-1 font-mono text-[9px] font-semibold",
            badge.colorClass
          )}
        >
          {badge.label}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium text-text-primary">{name}</span>
          {(subtitle || sizeBytes !== undefined) && (
            <span className="block truncate text-[10px] text-text-muted">
              {subtitle ?? (sizeBytes !== undefined ? formatBytes(sizeBytes) : "")}
            </span>
          )}
        </span>
      </button>
      {onRemove && (
        <button
          type="button"
          aria-label={`Remove ${name}`}
          onClick={onRemove}
          className="shrink-0 rounded p-1 text-text-muted opacity-70 transition-colors hover:bg-inset hover:text-danger hover:opacity-100"
        >
          <X className="h-3 w-3" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
