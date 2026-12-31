import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/utils/cn";

/**
 * Progressive-disclosure panel used across toolkits so Beginner mode stays calm
 * while Advanced controls remain one click away (never removed).
 */
export function CollapsibleSection({
  title,
  summary,
  badge,
  defaultOpen = false,
  children,
  className,
}: {
  title: string;
  summary?: string;
  badge?: string;
  defaultOpen?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const contentId = useId();

  return (
    <section className={cn("rounded-xl border border-border-subtle bg-surface/75", className)}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={contentId}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left transition-colors hover:bg-surface-hover/60"
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-text-primary">{title}</span>
            {badge && (
              <Badge variant="neutral" className="text-[10px]">
                {badge}
              </Badge>
            )}
          </div>
          {summary && <p className="mt-0.5 truncate text-[11px] text-text-muted">{summary}</p>}
        </div>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "h-4 w-4 shrink-0 text-text-muted transition-transform duration-150",
            open && "rotate-180 text-accent"
          )}
        />
      </button>
      {open && (
        <div id={contentId} className="space-y-3 border-t border-border-subtle px-3 py-3 text-xs">
          {children}
        </div>
      )}
    </section>
  );
}
