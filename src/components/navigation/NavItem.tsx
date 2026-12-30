import type { LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import { cn } from "@/utils/cn";
import { SPRING_STANDARD } from "@/utils/motion";

export function NavItem({
  label,
  icon: Icon,
  active,
  onClick,
  badge,
}: {
  label: string;
  icon: LucideIcon;
  active: boolean;
  onClick: () => void;
  badge?: string | number;
}) {
  return (
    <li>
      <motion.button
        type="button"
        onClick={onClick}
        whileTap={{ scale: 0.975 }}
        transition={SPRING_STANDARD}
        aria-current={active ? "page" : undefined}
        className={cn(
          "group relative flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px] font-medium transition-colors duration-150",
          active
            ? "text-text-primary"
            : "text-text-secondary hover:bg-surface-hover/65 hover:text-text-primary"
        )}
      >
        {active && (
          <motion.span
            layoutId="fk-nav-active-pill"
            transition={SPRING_STANDARD}
            aria-hidden="true"
            className="absolute inset-0 rounded-xl border border-border-default bg-surface-active/85 shadow-sm"
            style={{
              boxShadow:
                "inset 0 1px 0 var(--glass-specular), 0 2px 10px rgba(0, 0, 0, 0.14)",
            }}
          />
        )}
        {active && (
          <motion.span
            layoutId="fk-nav-active-bar"
            transition={SPRING_STANDARD}
            aria-hidden="true"
            className="absolute top-2 bottom-2 left-0 w-[3px] rounded-full bg-accent"
          />
        )}
        <Icon
          aria-hidden="true"
          className={cn(
            "relative z-[1] h-4 w-4 shrink-0 transition-colors",
            active ? "text-accent" : "text-text-muted group-hover:text-text-secondary"
          )}
        />
        <span className="relative z-[1] min-w-0 flex-1 truncate">{label}</span>
        {badge !== undefined && badge !== 0 && (
          <span className="relative z-[1] rounded-full bg-accent-soft px-1.5 py-0.5 font-mono text-[10px] font-medium text-accent">
            {badge}
          </span>
        )}
      </motion.button>
    </li>
  );
}
