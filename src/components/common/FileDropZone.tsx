import { useRef, type DragEvent } from "react";
import { AlertCircle, CheckCircle2, FolderOpen, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isNativeRuntime } from "@/services/native";
import { cn } from "@/utils/cn";

interface FileDropZoneProps {
  isPicking: boolean;
  isDragOver: boolean;
  statusMessage: string | null;
  errorMessage: string | null;
  onPickNative: () => void;
  onBrowserFiles: (files: FileList | null) => void;
  onDragOverChange: (active: boolean) => void;
}

export function FileDropZone({
  isPicking,
  isDragOver,
  statusMessage,
  errorMessage,
  onPickNative,
  onBrowserFiles,
  onDragOverChange,
}: FileDropZoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const native = isNativeRuntime();

  const handleChooseClick = () => {
    if (native) {
      onPickNative();
    } else {
      inputRef.current?.click();
    }
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!native) onDragOverChange(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!native) onDragOverChange(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!native) {
      onDragOverChange(false);
      onBrowserFiles(event.dataTransfer.files);
    }
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={cn(
        "relative flex flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-8 text-center transition-all duration-200",
        isDragOver
          ? "border-accent bg-accent-soft [box-shadow:0_0_0_2px_var(--accent-soft),inset_0_1px_0_var(--glass-specular)]"
          : "border-border-strong bg-surface/55 [background-image:radial-gradient(60%_85%_at_50%_0%,var(--accent-soft),transparent_68%)] hover:border-accent/65 hover:bg-surface/80"
      )}
    >
      {!native && (
        <input
          ref={inputRef}
          type="file"
          multiple
          aria-label="Choose one or more files for read-only metadata preview"
          className="visually-hidden"
          onChange={(event) => {
            onBrowserFiles(event.target.files);
            event.target.value = "";
          }}
        />
      )}

      <div
        className={cn(
          "mb-3 flex h-11 w-11 items-center justify-center rounded-xl border transition-colors",
          isDragOver
            ? "border-accent-border bg-accent-soft text-accent"
            : "border-border-default bg-surface text-accent"
        )}
      >
        <Upload className="h-5 w-5" aria-hidden="true" />
      </div>

      <h2 className="text-base font-semibold text-text-primary">
        {isDragOver ? "Release to inspect file(s)" : "Import or drop files"}
      </h2>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-text-secondary">
        FileKit reads metadata and the first 512 signature bytes to detect real file types and
        suggest matching toolkits. No operations run automatically.
      </p>

      <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
        <Button variant="primary" size="md" onClick={handleChooseClick} disabled={isPicking}>
          <FolderOpen className="h-4 w-4" aria-hidden="true" />
          {isPicking ? "Opening dialog…" : "Choose files"}
        </Button>
      </div>

      {statusMessage && (
        <p
          role="status"
          aria-live="polite"
          className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-success/30 bg-success-soft px-3 py-1 text-xs text-success"
        >
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{statusMessage}</span>
        </p>
      )}

      {errorMessage && (
        <p
          role="alert"
          className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-danger/30 bg-danger-soft px-3 py-1 text-xs text-danger"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </p>
      )}
    </div>
  );
}
