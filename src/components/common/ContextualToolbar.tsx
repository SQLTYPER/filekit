import type { LucideIcon } from "lucide-react";
import { X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Button } from "@/components/ui/button";
import { SPRING_QUICK } from "@/utils/motion";

export interface ContextualAction {
  id: string;
  label: string;
  icon: LucideIcon;
  onClick: () => void;
  variant?: "secondary" | "primary" | "danger" | "ghost";
  disabled?: boolean;
}

/**
 * Selection-aware floating contextual toolbar inspired by Canva and Figma.
 * Animates in smoothly with spring physics when one or more items are selected.
 * Always maps directly to real implemented handlers.
 */
export function ContextualToolbar({
  count,
  noun = "item",
  actions,
  onClear,
  ariaLabel = "Contextual actions",
}: {
  count: number;
  noun?: string;
  actions: readonly ContextualAction[];
  onClear: () => void;
  ariaLabel?: string;
}) {
  return (
    <AnimatePresence>
      {count > 0 && (
        <motion.div
          role="toolbar"
          aria-label={ariaLabel}
          initial={{ opacity: 0, y: 10, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, scale: 0.97 }}
          transition={SPRING_QUICK}
          className="fk-glass-elevated flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-accent-border px-3 py-2 text-xs shadow-lg"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-accent-soft px-2.5 py-0.5 font-mono text-[11px] font-semibold text-accent">
              {count} {count === 1 ? noun : `${noun}s`} selected
            </span>
            <div className="flex flex-wrap items-center gap-1">
              {actions.map((action) => {
                const Icon = action.icon;
                return (
                  <Button
                    key={action.id}
                    size="sm"
                    variant={action.variant ?? "secondary"}
                    disabled={action.disabled}
                    onClick={action.onClick}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    {action.label}
                  </Button>
                );
              })}
            </div>
          </div>
          <Button
            size="sm"
            variant="ghost"
            onClick={onClear}
            aria-label="Clear selection"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Clear
          </Button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
