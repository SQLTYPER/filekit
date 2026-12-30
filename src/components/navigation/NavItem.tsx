import type { LucideIcon } from "lucide-react";
import { cn } from "@/utils/cn";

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
      <button
        type="button"
        onClick={onClick}
        aria-current={active ? "page" : undefined}
        className={cn(
          "group relative flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium transition-colors duration-150",
          active
            ? "bg-surface-active text-text-primary shadow-sm"
            : "text-text-secondary hover:bg-surface-hover hover:text-text-primary"
        )}
      >
        {active && (
          <span
            aria-hidden="true"
            className="absolute top-1.5 bottom-1.5 left-0 w-[3px] rounded-full bg-accent"
          />
        )}
        <Icon
          aria-hidden="true"
          className={cn(
            "h-4 w-4 shrink-0 transition-colors",
            active ? "text-accent" : "text-text-muted group-hover:text-text-secondary"
          )}
        />
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {badge !== undefined && badge !== 0 && (
          <span className="rounded-full bg-accent-soft px-1.5 py-0.5 font-mono text-[10px] font-medium text-accent">
            {badge}
          </span>
        )}
      </button>
    </li>
  );
}
