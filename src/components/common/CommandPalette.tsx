import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Moon, Search, Sun, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { ROUTES } from "@/app/routes";
import { useTheme } from "@/hooks/useTheme";
import { cleanupTempStorage } from "@/services/storageService";
import { useAppState } from "@/stores/appStore";
import { cn } from "@/utils/cn";

interface PaletteAction {
  id: string;
  label: string;
  description: string;
  group: string;
  keywords: string[];
  onSelect: () => void;
}

export function CommandPalette() {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    navigate,
    selectedFiles,
    clearSelectedFiles,
    recordActivity,
  } = useAppState();
  const { resolvedTheme, setTheme } = useTheme();

  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const actions = useMemo<PaletteAction[]>(() => {
    const navItems: PaletteAction[] = ROUTES.map((route) => ({
      id: `nav-${route.id}`,
      label: route.label,
      description: route.description,
      group: route.isToolkit ? "Toolkits" : "Navigation",
      keywords: route.keywords,
      onSelect: () => navigate(route.id),
    }));

    const quickItems: PaletteAction[] = [
      {
        id: "action-toggle-theme",
        label: `Switch to ${resolvedTheme === "dark" ? "Light" : "Dark"} theme`,
        description: "Toggle between Premium Graphite dark and light appearances.",
        group: "Actions",
        keywords: ["theme", "dark", "light", "appearance"],
        onSelect: () => setTheme(resolvedTheme === "dark" ? "light" : "dark"),
      },
      {
        id: "action-clean-temp",
        label: "Clean temporary workspace",
        description: "Safely delete FileKit-managed temporary files.",
        group: "Actions",
        keywords: ["clean", "temp", "storage", "cache"],
        onSelect: () => {
          void cleanupTempStorage().then((res) => {
            recordActivity({
              label: "Cleaned temporary storage",
              detail: `Removed ${res.removedEntries} item(s).`,
              kind: "storage",
            });
          });
        },
      },
    ];

    if (selectedFiles.length > 0) {
      quickItems.unshift({
        id: "action-clear-files",
        label: "Clear selected files",
        description: `Remove ${selectedFiles.length} file(s) from the current session.`,
        group: "Actions",
        keywords: ["clear", "remove", "files", "selection"],
        onSelect: () => clearSelectedFiles(),
      });
    }

    return [...navItems, ...quickItems];
  }, [clearSelectedFiles, navigate, recordActivity, resolvedTheme, selectedFiles.length, setTheme]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return actions;
    return actions.filter((action) => {
      const haystack = `${action.label} ${action.description} ${action.group} ${action.keywords.join(" ")}`.toLowerCase();
      return haystack.includes(term);
    });
  }, [actions, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, commandPaletteOpen]);

  useEffect(() => {
    if (commandPaletteOpen) {
      setQuery("");
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [commandPaletteOpen]);

  useEffect(() => {
    if (!commandPaletteOpen) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setCommandPaletteOpen(false);
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        setActiveIndex((prev) => (filtered.length === 0 ? 0 : (prev + 1) % filtered.length));
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setActiveIndex((prev) =>
          filtered.length === 0 ? 0 : (prev - 1 + filtered.length) % filtered.length
        );
      } else if (event.key === "Enter") {
        event.preventDefault();
        const item = filtered[activeIndex];
        if (item) {
          item.onSelect();
          setCommandPaletteOpen(false);
        }
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [activeIndex, commandPaletteOpen, filtered, setCommandPaletteOpen]);

  return (
    <AnimatePresence>
      {commandPaletteOpen && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 px-4 pt-[12vh] backdrop-blur-[2px]"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setCommandPaletteOpen(false);
            }
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: -6 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            style={{
              backgroundColor: "var(--glass-bg)",
              borderColor: "var(--glass-border)",
              backdropFilter: "var(--glass-blur)",
            }}
            className="w-full max-w-xl overflow-hidden rounded-2xl border shadow-md"
          >
            <div className="flex items-center gap-3 border-b border-border-subtle px-4 py-3">
              <Search className="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
              <label htmlFor="command-palette-input" className="visually-hidden">
                Search toolkits and actions
              </label>
              <input
                ref={inputRef}
                id="command-palette-input"
                type="text"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search toolkits, pages, or actions…"
                className="w-full bg-transparent text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
              />
              <kbd className="rounded border border-border-default bg-surface px-1.5 py-0.5 font-mono text-[10px] text-text-muted">
                ESC
              </kbd>
            </div>

            <div className="fk-scroll max-h-[56vh] p-2">
              {filtered.length === 0 ? (
                <p className="px-3 py-8 text-center text-xs text-text-muted">
                  No matching toolkits or actions found.
                </p>
              ) : (
                <ul role="listbox" aria-label="Matching commands" className="space-y-0.5">
                  {filtered.map((item, idx) => {
                    const selected = idx === activeIndex;
                    return (
                      <li key={item.id} role="option" aria-selected={selected}>
                        <button
                          type="button"
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => {
                            item.onSelect();
                            setCommandPaletteOpen(false);
                          }}
                          className={cn(
                            "flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition-colors",
                            selected
                              ? "bg-accent-soft text-text-primary"
                              : "text-text-secondary hover:bg-surface-hover"
                          )}
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="shrink-0 text-accent">
                              {item.id === "action-toggle-theme" ? (
                                resolvedTheme === "dark" ? (
                                  <Sun className="h-4 w-4" aria-hidden="true" />
                                ) : (
                                  <Moon className="h-4 w-4" aria-hidden="true" />
                                )
                              ) : item.id === "action-clean-temp" ||
                                item.id === "action-clear-files" ? (
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              ) : (
                                <ArrowRight className="h-4 w-4" aria-hidden="true" />
                              )}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-text-primary">
                                {item.label}
                              </p>
                              <p className="truncate text-xs text-text-muted">{item.description}</p>
                            </div>
                          </div>
                          <span className="shrink-0 rounded border border-border-subtle bg-surface px-1.5 py-0.5 text-[10px] font-medium text-text-muted">
                            {item.group}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
