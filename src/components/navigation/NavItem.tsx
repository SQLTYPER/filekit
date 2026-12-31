import type { ComponentType, SVGProps } from "react";
import { motion } from "motion/react";
import { cn } from "@/utils/cn";
import { SPRING_STANDARD } from "@/utils/motion";

export type NavIconType = ComponentType<SVGProps<SVGSVGElement> & { size?: number | string }>;

export function NavItem({
  label,
  description,
  icon: Icon,
  active,
  onClick,
  badge,
  accentVar,
  collapsed = false,
}: {
  label: string;
  description?: string;
  icon: NavIconType;
  active: boolean;
  onClick: () => void;
  badge?: string | number;
  accentVar?: string;
  collapsed?: boolean;
}) {
  const indicatorColor = accentVar ?? "var(--accent)";

  return (
    <li>
      <motion.button
        type="button"
        onClick={onClick}
        whileTap={{ scale: 0.975 }}
        transition={SPRING_STANDARD}
        aria-current={active ? "page" : undefined}
        aria-label={collapsed ? label : undefined}
        title={description ? `${label} — ${description}` : label}
        className={cn(
          "group relative flex w-full items-center rounded-xl py-2 text-left text-[13px] font-medium transition-colors duration-150",
          collapsed ? "justify-center px-2" : "gap-2.5 px-2.5",
          active
            ? "text-text-primary"
            : "text-text-secondary hover:bg-surface-hover/70 hover:text-text-primary"
        )}
      >
        {active && (
          <motion.span
            layoutId="fk-nav-active-pill"
            transition={SPRING_STANDARD}
            aria-hidden="true"
            className="absolute inset-0 rounded-xl border shadow-sm"
            style={{
              backgroundColor: accentVar
                ? `color-mix(in srgb, ${accentVar} 14%, var(--bg-surface-active))`
                : "var(--bg-surface-active)",
              borderColor: accentVar
                ? `color-mix(in srgb, ${accentVar} 34%, var(--border-default))`
                : "var(--border-default)",
              boxShadow:
                "inset 0 1px 0 var(--glass-specular), 0 4px 12px rgba(4, 9, 22, 0.24)",
            }}
          />
        )}
        {active && (
          <motion.span
            layoutId="fk-nav-active-bar"
            transition={SPRING_STANDARD}
            aria-hidden="true"
            className="absolute top-2 bottom-2 left-0 w-[3px] rounded-full"
            style={{
              backgroundColor: indicatorColor,
              boxShadow: `0 0 10px ${indicatorColor}`,
            }}
          />
        )}
        <Icon
          aria-hidden="true"
          className="relative z-[1] h-4 w-4 shrink-0 transition-colors"
          style={
            accentVar
              ? { color: active ? accentVar : undefined }
              : active
                ? { color: "var(--accent)" }
                : undefined
          }
        />
        {!collapsed && <span className="relative z-[1] min-w-0 flex-1 truncate">{label}</span>}
        {!collapsed && badge !== undefined && badge !== 0 && (
          <span className="relative z-[1] rounded-full bg-accent-soft px-1.5 py-0.5 font-mono text-[10px] font-medium text-accent">
            {badge}
          </span>
        )}
      </motion.button>
    </li>
  );
}
