import { HardDrive, Lock } from "lucide-react";
import { isNativeRuntime } from "@/services/native";
import { useAppState } from "@/stores/appStore";

export function StatusBar() {
  const { selectedFiles } = useAppState();
  const native = isNativeRuntime();

  return (
    <footer className="flex h-[var(--statusbar-height)] shrink-0 items-center justify-between gap-4 border-t border-border-subtle bg-sidebar/80 px-4 text-[11px] text-text-muted lg:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <span className="inline-flex items-center gap-1.5 text-text-secondary">
          <Lock className="h-3 w-3 text-success" aria-hidden="true" />
          <span>Local-only mode</span>
        </span>
        <span className="hidden text-border-strong sm:inline" aria-hidden="true">
          ·
        </span>
        <span className="hidden truncate sm:inline">
          {native ? "Tauri desktop runtime" : "Browser UI preview"}
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-3">
        <span className="inline-flex items-center gap-1.5">
          <HardDrive className="h-3 w-3" aria-hidden="true" />
          <span>
            {selectedFiles.length === 0
              ? "No files loaded"
              : `${selectedFiles.length} file${selectedFiles.length === 1 ? "" : "s"} in session`}
          </span>
        </span>
        <span className="font-mono text-text-muted">v0.1.0</span>
      </div>
    </footer>
  );
}
