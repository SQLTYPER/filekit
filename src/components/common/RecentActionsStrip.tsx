import { useState } from "react";
import { RotateCcw, Trash2 } from "lucide-react";
import { getRouteMeta } from "@/app/routes";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAppState, useJobs } from "@/stores/appStore";
import type { ToolkitId } from "@/types/navigation";

interface RecentActionItem {
  key: string;
  toolkit: ToolkitId;
  toolkitLabel: string;
  operation: string;
  count: number;
}

/**
 * Compact Repeat Actions strip derived strictly from local processing history.
 * Stores no file contents and exposes no absolute source paths.
 */
export function RecentActionsStrip() {
  const { navigate } = useAppState();
  const { jobHistory, clearJobHistory } = useJobs();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const seen = new Map<string, RecentActionItem>();
  for (const job of jobHistory) {
    if (job.status !== "completed") continue;
    const key = `${job.toolkit}:${job.operation}`;
    const existing = seen.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      seen.set(key, {
        key,
        toolkit: job.toolkit,
        toolkitLabel: getRouteMeta(job.toolkit).shortLabel,
        operation: job.operation,
        count: 1,
      });
    }
  }
  const items = Array.from(seen.values()).slice(0, 5);
  if (items.length === 0) return null;

  return (
    <section aria-labelledby="repeat-actions-heading" className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h2 id="repeat-actions-heading" className="text-sm font-semibold text-text-primary">
          Recent actions — Repeat quickly
        </h2>
        <Button size="sm" variant="ghost" onClick={() => setConfirmOpen(true)}>
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          Clear history
        </Button>
      </div>
      <Card>
        <CardContent className="flex flex-wrap gap-2 p-3.5">
          {items.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => navigate(item.toolkit)}
              className="inline-flex items-center gap-2 rounded-xl border border-border-default bg-inset px-3 py-2 text-xs font-medium text-text-primary transition-colors hover:border-accent/50 hover:bg-accent-soft hover:text-accent"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
              <span>{item.operation}</span>
              <span className="rounded bg-surface px-1.5 py-0.5 text-[10px] text-text-muted">
                {item.toolkitLabel}
              </span>
            </button>
          ))}
        </CardContent>
      </Card>
      <ConfirmDialog
        open={confirmOpen}
        title="Clear recent actions?"
        description="This clears your local list of recent operations shown on the Dashboard."
        consequence="None of your files on disk will be affected."
        confirmLabel="Clear history"
        cancelLabel="Keep history"
        destructive
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          void clearJobHistory();
        }}
      />
    </section>
  );
}
