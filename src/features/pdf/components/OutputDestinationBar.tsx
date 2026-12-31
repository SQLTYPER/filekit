import { FolderOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { openOutputDirectoryPicker } from "@/services/fileService";
import type { OverwritePolicy } from "@/types/processing";

interface OutputDestinationBarProps {
  outputDir: string;
  outputName: string;
  overwritePolicy: OverwritePolicy;
  nameLabel?: string;
  onOutputDirChange: (dir: string) => void;
  onOutputNameChange: (name: string) => void;
  onOverwritePolicyChange: (policy: OverwritePolicy) => void;
}

export function OutputDestinationBar({
  outputDir,
  outputName,
  overwritePolicy,
  nameLabel = "Output filename",
  onOutputDirChange,
  onOutputNameChange,
  onOverwritePolicyChange,
}: OutputDestinationBarProps) {
  const handlePickDir = async () => {
    const res = await openOutputDirectoryPicker();
    if (res.directory) {
      onOutputDirChange(res.directory);
    }
  };

  return (
    <div data-walkthrough="output-destination" className="grid gap-3 rounded-xl border border-border-default bg-inset/60 p-4 md:grid-cols-12">
      <div className="md:col-span-5">
        <label className="mb-1 block text-[11px] font-medium text-text-muted uppercase">
          Output folder
        </label>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={outputDir}
            onChange={(event) => onOutputDirChange(event.target.value)}
            placeholder="Choose a destination folder…"
            className="h-9 min-w-0 flex-1 rounded-lg border border-border-default bg-surface px-3 font-mono text-xs text-text-primary placeholder:text-text-muted focus:border-accent focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent"
          />
          <Button variant="secondary" size="sm" onClick={() => void handlePickDir()}>
            <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
            Browse
          </Button>
        </div>
      </div>

      <div className="md:col-span-4">
        <label className="mb-1 block text-[11px] font-medium text-text-muted uppercase">
          {nameLabel}
        </label>
        <input
          type="text"
          value={outputName}
          onChange={(event) => onOutputNameChange(event.target.value)}
          className="h-9 w-full rounded-lg border border-border-default bg-surface px-3 font-mono text-xs text-text-primary focus:border-accent focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent"
        />
      </div>

      <div className="md:col-span-3">
        <label className="mb-1 block text-[11px] font-medium text-text-muted uppercase">
          If file exists
        </label>
        <select
          value={overwritePolicy}
          onChange={(event) => onOverwritePolicyChange(event.target.value as OverwritePolicy)}
          className="h-9 w-full rounded-lg border border-border-default bg-surface px-2.5 text-xs text-text-primary focus:border-accent focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent"
        >
          <option value="rename">Auto-rename (safe)</option>
          <option value="fail">Stop &amp; warn</option>
          <option value="overwrite">Replace existing</option>
        </select>
      </div>
    </div>
  );
}
