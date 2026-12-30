import { useEffect } from "react";
import {
  Activity,
  CheckCircle2,
  FolderOpen,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { revealInExplorer } from "@/services/fileService";
import { useAppState } from "@/stores/appStore";
import { useNotifications } from "@/stores/notificationStore";
import type { JobRecord } from "@/types/processing";
import { formatDateTime } from "@/utils/format";

export function ProcessingQueueDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { activeJobs, jobHistory, cancelJob, clearJobHistory } = useAppState();
  const { notify } = useNotifications();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const handleCancel = async (jobId: string, label: string) => {
    const ok = await cancelJob(jobId);
    notify({
      tone: ok ? "warning" : "info",
      title: ok ? "Cancellation requested" : "Job already finishing",
      detail: label,
      dedupeKey: `cancel-${jobId}`,
    });
  };

  const handleClear = async () => {
    await clearJobHistory();
    notify({
      tone: "info",
      title: "Cleared completed job history",
    });
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Global processing queue"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[1px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            style={{
              backgroundColor: "var(--glass-bg)",
              borderColor: "var(--glass-border)",
              backdropFilter: "var(--glass-blur)",
            }}
            className="flex h-full w-full max-w-md flex-col border-l shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-border-subtle px-4 py-3.5">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-accent" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-text-primary">Processing Queue</h2>
                {activeJobs.length > 0 && (
                  <Badge variant="violet">{activeJobs.length} active</Badge>
                )}
              </div>
              <div className="flex items-center gap-1">
                {jobHistory.length > 0 && (
                  <Button size="sm" variant="ghost" onClick={() => void handleClear()}>
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Clear
                  </Button>
                )}
                <Button size="icon" variant="ghost" aria-label="Close queue" onClick={onClose}>
                  <X className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>

            <div className="fk-scroll flex-1 space-y-5 overflow-y-auto p-4">
              {/* Active Jobs */}
              <section className="space-y-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                  Active ({activeJobs.length})
                </h3>
                {activeJobs.length === 0 ? (
                  <p className="rounded-lg border border-border-subtle bg-inset/50 px-3 py-4 text-center text-xs text-text-muted">
                    No jobs running right now. Operations continue here while you switch toolkits.
                  </p>
                ) : (
                  activeJobs.map((job) => (
                    <JobCard
                      key={job.jobId}
                      job={job}
                      active
                      onCancel={() => void handleCancel(job.jobId, job.operation)}
                    />
                  ))
                )}
              </section>

              {/* History */}
              <section className="space-y-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                  History ({jobHistory.length})
                </h3>
                {jobHistory.length === 0 ? (
                  <p className="rounded-lg border border-border-subtle bg-inset/50 px-3 py-4 text-center text-xs text-text-muted">
                    Completed, failed, and cancelled jobs will appear here.
                  </p>
                ) : (
                  jobHistory.slice(0, 40).map((job) => <JobCard key={job.jobId} job={job} />)
                )}
              </section>
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function JobCard({
  job,
  active = false,
  onCancel,
}: {
  job: JobRecord;
  active?: boolean;
  onCancel?: () => void;
}) {
  const pct = job.progressPercent !== null ? Math.round(job.progressPercent) : null;
  const firstOutput = job.outputPaths[0] ?? null;

  return (
    <div className="space-y-2 rounded-xl border border-border-subtle bg-surface/85 p-3 text-xs">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-medium text-text-primary">{job.operation}</p>
          <p className="truncate text-[11px] text-text-muted">
            {job.toolkit} · {job.currentStage}
          </p>
        </div>
        <Badge
          variant={
            job.status === "completed"
              ? "success"
              : job.status === "failed" || job.status === "cancelled"
                ? "warning"
                : "violet"
          }
        >
          {job.status === "completed" && <CheckCircle2 className="h-3 w-3" aria-hidden="true" />}
          {job.status === "failed" && <XCircle className="h-3 w-3" aria-hidden="true" />}
          {job.status}
        </Badge>
      </div>

      {active && (
        <div className="space-y-1">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-inset">
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-200"
              style={{ width: `${pct ?? 10}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[10px] text-text-muted">
            <span>
              {job.filesProcessed}/{job.totalFiles} files
            </span>
            {pct !== null && <span>{pct}%</span>}
          </div>
        </div>
      )}

      {job.errorSummary && (
        <p className="text-[11px] text-text-secondary">{job.errorSummary}</p>
      )}

      <div className="flex items-center justify-between gap-2 pt-0.5 text-[10px] text-text-muted">
        <span>{formatDateTime(job.completedAtUnixMs ?? job.createdAtUnixMs)}</span>
        <div className="flex gap-1.5">
          {active && onCancel && (
            <Button size="sm" variant="secondary" onClick={onCancel}>
              Cancel
            </Button>
          )}
          {!active && firstOutput && (
            <Button size="sm" variant="secondary" onClick={() => void revealInExplorer(firstOutput)}>
              <FolderOpen className="h-3 w-3" aria-hidden="true" />
              Reveal
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
