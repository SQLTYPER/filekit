import { useEffect } from "react";
import { AlertTriangle } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Button } from "@/components/ui/button";
import { SPRING_PANEL } from "@/utils/motion";

export function ConfirmDialog({
  open,
  title,
  description,
  consequence,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  consequence?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onCancel]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="confirm-dialog-title"
          aria-describedby="confirm-dialog-desc"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          className="fixed inset-0 z-[95] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onCancel();
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={SPRING_PANEL}
            className="fk-glass-elevated w-full max-w-md space-y-4 rounded-2xl border p-5"
          >
            <div className="flex items-start gap-3">
              <div
                className={
                  destructive
                    ? "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-danger-soft text-danger"
                    : "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-warning-soft text-warning"
                }
              >
                <AlertTriangle className="h-4.5 w-4.5" aria-hidden="true" />
              </div>
              <div className="min-w-0 space-y-1">
                <h2 id="confirm-dialog-title" className="text-sm font-semibold text-text-primary">
                  {title}
                </h2>
                <p id="confirm-dialog-desc" className="text-xs leading-relaxed text-text-secondary">
                  {description}
                </p>
                {consequence && (
                  <p className="pt-1 text-[11px] text-text-muted">{consequence}</p>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button variant="secondary" size="sm" onClick={onCancel}>
                {cancelLabel}
              </Button>
              <Button
                variant={destructive ? "danger" : "primary"}
                size="sm"
                onClick={onConfirm}
              >
                {confirmLabel}
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
