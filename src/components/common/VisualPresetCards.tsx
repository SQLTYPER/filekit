import { CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/utils/cn";

export interface VisualPresetCardItem<T extends string = string> {
  id: T;
  label: string;
  description: string;
  summary: string;
  recommended?: boolean;
}

/**
 * Tactile visual preset cards displaying name, plain-English description,
 * and concrete parameter summary backed by real engine options.
 */
export function VisualPresetCards<T extends string>({
  items,
  value,
  onSelect,
  ariaLabel,
  columns = 3,
}: {
  items: readonly VisualPresetCardItem<T>[];
  value: T;
  onSelect: (id: T) => void;
  ariaLabel: string;
  columns?: 2 | 3 | 4;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn(
        "grid gap-2.5",
        columns === 2
          ? "sm:grid-cols-2"
          : columns === 4
            ? "sm:grid-cols-2 lg:grid-cols-4"
            : "sm:grid-cols-3"
      )}
    >
      {items.map((item) => {
        const selected = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onSelect(item.id)}
            className={cn(
              "flex h-full flex-col justify-between rounded-xl border p-3 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
              selected
                ? "border-accent bg-accent-soft shadow-sm"
                : "border-border-default bg-inset/60 hover:border-border-strong hover:bg-surface-hover"
            )}
          >
            <div className="space-y-1">
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-semibold text-text-primary">{item.label}</span>
                {selected ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
                ) : item.recommended ? (
                  <Badge variant="accent" className="px-1.5 py-0 text-[9px]">
                    Best
                  </Badge>
                ) : null}
              </div>
              <p className="text-[11px] leading-snug text-text-secondary">{item.description}</p>
            </div>
            <p className="mt-2 font-mono text-[10px] text-text-muted">{item.summary}</p>
          </button>
        );
      })}
    </div>
  );
}
