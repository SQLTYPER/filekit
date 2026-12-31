import type { LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import { cn } from "@/utils/cn";
import { SPRING_STANDARD } from "@/utils/motion";

export interface SegmentedTabItem<T extends string> {
  id: T;
  label: string;
  icon?: LucideIcon;
  badge?: string | number;
}

/**
 * Single unified segmented tab bar replacing FileKit's two conflicting tab styles.
 * Enforces an accessible ariaLabel and uses a GPU-friendly layoutId spring indicator.
 */
export function SegmentedTabs<T extends string>({
  items,
  value,
  onChange,
  ariaLabel,
  layoutId = "fk-segmented-tab",
  dataWalkthrough,
  className,
}: {
  items: readonly SegmentedTabItem<T>[];
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
  layoutId?: string;
  dataWalkthrough?: string;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      data-walkthrough={dataWalkthrough}
      className={cn(
        "flex flex-wrap gap-1 rounded-xl border border-border-subtle bg-sidebar/75 p-1",
        className
      )}
    >
      {items.map((item) => {
        const Icon = item.icon;
        const active = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={cn(
              "relative inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors",
              active ? "text-text-primary" : "text-text-secondary hover:text-text-primary"
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={SPRING_STANDARD}
                aria-hidden="true"
                className="absolute inset-0 rounded-lg border border-border-default bg-surface shadow-sm"
              />
            )}
            {Icon && (
              <Icon
                className={cn("relative z-[1] h-3.5 w-3.5 shrink-0", active && "text-accent")}
                aria-hidden="true"
              />
            )}
            <span className="relative z-[1]">{item.label}</span>
            {item.badge !== undefined && (
              <span className="relative z-[1] rounded bg-inset px-1 py-0 font-mono text-[10px] text-text-muted">
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
