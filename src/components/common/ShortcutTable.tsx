import { SHORTCUTS, type ShortcutScope } from "@/data/shortcuts";
import { Badge } from "@/components/ui/badge";

const SCOPE_ORDER: readonly ShortcutScope[] = [
  "Global",
  "Working Edits",
  "Command Palette",
  "Overlays",
];

/**
 * Shared keyboard shortcut reference rendered from the single SHORTCUTS registry.
 * Used in both Help Centre and Settings to guarantee zero documentation drift.
 */
export function ShortcutTable({ compact = false }: { compact?: boolean }) {
  return (
    <div className="space-y-4">
      {SCOPE_ORDER.map((scope) => {
        const items = SHORTCUTS.filter((s) => s.scope === scope);
        if (items.length === 0) return null;
        return (
          <div key={scope} className="space-y-1.5">
            <div className="flex items-center gap-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                {scope}
              </h3>
              <Badge variant="neutral" className="text-[10px]">
                {items.length}
              </Badge>
            </div>
            <div className="overflow-hidden rounded-xl border border-border-subtle bg-inset/50">
              <ul className="divide-y divide-border-subtle">
                {items.map((item) => (
                  <li
                    key={item.id}
                    className={`flex flex-wrap items-center justify-between gap-3 ${compact ? "px-3 py-2" : "px-4 py-2.5"}`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-text-primary">{item.label}</p>
                      {!compact && (
                        <p className="mt-0.5 text-[11px] text-text-secondary">
                          {item.description}
                          {item.contextNote ? ` ${item.contextNote}` : ""}
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {item.keys.map((key, idx) => (
                        <span key={key} className="inline-flex items-center gap-1">
                          {idx > 0 && <span className="text-[10px] text-text-muted">+</span>}
                          <kbd className="rounded-md border border-border-default bg-surface px-1.5 py-0.5 font-mono text-[10px] font-medium text-text-primary shadow-xs">
                            {key}
                          </kbd>
                        </span>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        );
      })}
    </div>
  );
}
