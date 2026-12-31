import { FolderOpen, FolderSync, Home } from "lucide-react";
import { Button } from "@/components/ui/button";
import { openOutputDirectoryPicker } from "@/services/fileService";
import { isNativeRuntime } from "@/services/native";
import { useSettings } from "@/stores/settingsStore";
import { cn } from "@/utils/cn";

export type OutputMode = "same" | "default" | "custom";

export function OutputDestinationSelector({
  mode,
  onModeChange,
  sourcePath,
  customDir,
  onCustomDirChange,
}: {
  mode: OutputMode;
  onModeChange: (mode: OutputMode) => void;
  sourcePath?: string | null;
  customDir: string;
  onCustomDirChange: (dir: string) => void;
}) {
  const { settings } = useSettings();
  const native = isNativeRuntime();

  const sourceParent = sourcePath
    ? sourcePath.slice(0, Math.max(sourcePath.lastIndexOf("\\"), sourcePath.lastIndexOf("/")))
    : "";

  const resolvedPreview =
    mode === "same"
      ? sourceParent || "Alongside each imported file"
      : mode === "default"
        ? settings.defaultOutputDirectory || "Not set yet — choose in Settings"
        : customDir || "Click Browse to pick a destination folder";

  const handleChooseFolder = async () => {
    const res = await openOutputDirectoryPicker();
    if (res.directory) {
      onCustomDirChange(res.directory);
      onModeChange("custom");
    }
  };

  return (
    <div data-walkthrough="output-destination" className="space-y-2 rounded-xl border border-border-subtle bg-inset/50 p-3 text-xs">
      <p className="font-medium text-text-primary">Where should FileKit save the result?</p>
      <div className="grid gap-1.5 sm:grid-cols-3" role="radiogroup" aria-label="Output destination">
        <button
          type="button"
          role="radio"
          aria-checked={mode === "same"}
          onClick={() => onModeChange("same")}
          className={cn(
            "flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors",
            mode === "same"
              ? "border-accent/50 bg-accent-soft text-accent"
              : "border-border-subtle bg-surface text-text-secondary hover:text-text-primary"
          )}
        >
          <FolderSync className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="font-medium">Same folder</span>
        </button>

        <button
          type="button"
          role="radio"
          aria-checked={mode === "default"}
          onClick={() => onModeChange("default")}
          className={cn(
            "flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors",
            mode === "default"
              ? "border-accent/50 bg-accent-soft text-accent"
              : "border-border-subtle bg-surface text-text-secondary hover:text-text-primary"
          )}
        >
          <Home className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="font-medium">FileKit folder</span>
        </button>

        <button
          type="button"
          role="radio"
          aria-checked={mode === "custom"}
          onClick={() => void handleChooseFolder()}
          disabled={!native}
          className={cn(
            "flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors disabled:opacity-50",
            mode === "custom"
              ? "border-accent/50 bg-accent-soft text-accent"
              : "border-border-subtle bg-surface text-text-secondary hover:text-text-primary"
          )}
        >
          <FolderOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="font-medium">Choose a folder</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px] text-text-muted">
        <span className="min-w-0 truncate font-mono" title={resolvedPreview}>
          {resolvedPreview}
        </span>
        {mode === "custom" && (
          <Button size="sm" variant="ghost" onClick={() => void handleChooseFolder()} disabled={!native}>
            Change
          </Button>
        )}
      </div>
    </div>
  );
}
