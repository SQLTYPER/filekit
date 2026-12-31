import { Lightbulb, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useSettings } from "@/stores/settingsStore";
import { SPRING_QUICK } from "@/utils/motion";

/**
 * Compact, dismissible contextual tip persisted locally in settings.dismissedTips.
 * Users can restore all dismissed tips anytime from Settings or the Help Centre.
 */
export function SmartTip({
  id,
  title,
  children,
  action,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  const { settings, updateSettings } = useSettings();
  const dismissed = settings.dismissedTips.includes(id);

  const dismiss = () => {
    if (dismissed) return;
    void updateSettings({ dismissedTips: [...settings.dismissedTips, id] });
  };

  return (
    <AnimatePresence>
      {!dismissed && (
        <motion.aside
          aria-label={title}
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, height: 0, marginTop: 0, marginBottom: 0, overflow: "hidden" }}
          transition={SPRING_QUICK}
          className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-accent-border bg-accent-soft/60 px-3.5 py-2.5 text-xs"
        >
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            <div className="min-w-0 space-y-0.5">
              <p className="font-medium text-text-primary">{title}</p>
              <div className="leading-relaxed text-text-secondary">{children}</div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {action}
            <button
              type="button"
              onClick={dismiss}
              aria-label={`Dismiss tip: ${title}`}
              className="rounded-md p-1 text-text-muted transition-colors hover:bg-surface/70 hover:text-text-primary"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
