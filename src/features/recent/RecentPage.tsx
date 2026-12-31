import { Clock, FolderOpen, Layers, Trash2 } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { PageHeader } from "@/components/common/PageHeader";
import { SelectedFileCard } from "@/components/common/SelectedFileCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAppState, useJobs } from "@/stores/appStore";
import { formatDateTime } from "@/utils/format";

export function RecentPage() {
  const { recentFiles, clearRecentFiles, navigate } = useAppState();
  const { jobHistory, clearJobHistory } = useJobs();

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <PageHeader
        title="Recent"
        description="Recently inspected files and persisted local processing history. Nothing leaves your device."
        actions={
          recentFiles.length > 0 ? (
            <Button variant="secondary" size="sm" onClick={clearRecentFiles}>
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear files
            </Button>
          ) : undefined
        }
      />

      <section aria-labelledby="recent-files-heading" className="space-y-3">
        <h2 id="recent-files-heading" className="text-sm font-semibold text-text-primary">
          Inspected files
        </h2>
        {recentFiles.length === 0 ? (
          <EmptyState
            icon={Clock}
            title="No recent files yet"
            description="When you import files from the Dashboard, their metadata and detected signatures will appear here."
            action={
              <Button variant="primary" size="sm" onClick={() => navigate("dashboard")}>
                <FolderOpen className="h-4 w-4" aria-hidden="true" />
                Go to Dashboard
              </Button>
            }
          />
        ) : (
          <ul className="space-y-2.5" aria-label="Recently selected files">
            {recentFiles.map((file) => (
              <li key={file.id}>
                <SelectedFileCard
                  file={file}
                  onOpenToolkit={(toolkitId) => navigate(toolkitId)}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="job-history-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="job-history-heading" className="text-sm font-semibold text-text-primary">
            Processing history
          </h2>
          {jobHistory.length > 0 && (
            <Button variant="ghost" size="sm" onClick={() => void clearJobHistory()}>
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear history
            </Button>
          )}
        </div>
        {jobHistory.length === 0 ? (
          <EmptyState
            compact
            icon={Layers}
            title="No processing jobs recorded"
            description="Completed, failed, and cancelled jobs from your local toolkits will appear here."
          />
        ) : (
          <Card>
            <CardContent className="divide-y divide-border-subtle p-0">
              {jobHistory.map((job) => (
                <div
                  key={job.jobId}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-medium text-text-primary">
                        {job.operation}
                      </p>
                      <Badge
                        variant={
                          job.status === "completed"
                            ? "success"
                            : job.status === "cancelled"
                              ? "warning"
                              : "neutral"
                        }
                        className="text-[10px]"
                      >
                        {job.status}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-text-secondary">
                      {job.filesProcessed}/{job.totalFiles} processed
                      {job.errorSummary ? ` · ${job.errorSummary}` : ""}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-text-muted">
                    {formatDateTime(job.completedAtUnixMs ?? job.createdAtUnixMs)}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </section>
    </div>
  );
}
