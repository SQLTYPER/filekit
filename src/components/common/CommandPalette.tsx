import { useEffect, useMemo, useRef, useState } from "react";
import { Activity, ArrowRight, BookOpen, FileText, Keyboard, Moon, Search, Sparkles, Star, Sun, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { ROUTES } from "@/app/routes";
import { ACTION_CATALOG } from "@/data/actionCatalog";
import { useTheme } from "@/hooks/useTheme";
import { cleanupTempStorage } from "@/services/storageService";
import { useAppState } from "@/stores/appStore";
import { cn } from "@/utils/cn";
import { SPRING_PANEL } from "@/utils/motion";

interface PaletteAction {
  id: string;
  label: string;
  description: string;
  group: string;
  keywords: string[];
  shortcut?: string;
  onSelect: () => void;
}

export function CommandPalette({ onOpenQueue }: { onOpenQueue?: () => void }) {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    openOnboarding,
    navigate,
    selectedFiles,
    recentFiles,
    favourites,
    clearSelectedFiles,
    recordActivity,
  } = useAppState();
  const { resolvedTheme, setTheme } = useTheme();

  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const actions = useMemo<PaletteAction[]>(() => {
    const navItems: PaletteAction[] = ROUTES.map((route) => {
      const fav = route.isToolkit && favourites.includes(route.id as typeof favourites[number]);
      return {
        id: `nav-${route.id}`,
        label: route.label,
        description: route.description,
        group: fav ? "Favourite" : route.isToolkit ? "Toolkits" : "Navigation",
        keywords: [...route.keywords, ...(fav ? ["favourite", "pinned", "star"] : [])],
        shortcut: route.id === "help" ? "F1" : route.id === "settings" ? "Ctrl+," : undefined,
        onSelect: () => navigate(route.id),
      };
    });

    const quickItems: PaletteAction[] = [
      ...(onOpenQueue
        ? [
            {
              id: "action-open-queue",
              label: "Open Processing Queue",
              description: "Inspect active jobs, progress, cancellations, and history.",
              group: "Actions",
              keywords: ["queue", "jobs", "progress", "cancel", "history"],
              onSelect: () => onOpenQueue(),
            },
          ]
        : []),
      {
        id: "action-shortcuts",
        label: "View keyboard shortcuts",
        description: "Open the verified shortcut reference synchronized with FileKit.",
        group: "Help",
        keywords: ["shortcuts", "keyboard", "hotkeys", "keys", "ctrl", "f1"],
        shortcut: "F1",
        onSelect: () => navigate("help"),
      },
      {
        id: "action-welcome-tour",
        label: "Replay welcome guide",
        description: "Open the 6-step FileKit first-time onboarding tour.",
        group: "Help",
        keywords: ["tour", "onboarding", "welcome", "intro", "guide", "beginner"],
        onSelect: () => openOnboarding(),
      },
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

    const recentItems: PaletteAction[] = recentFiles.slice(0, 6).map((f) => ({
      id: `recent-${f.id}`,
      label: f.name,
      description: `Recent file (${f.detection?.detectedKind ?? f.extension.toUpperCase()})`,
      group: "Recent File",
      keywords: [f.name, f.extension, "recent", "file"],
      onSelect: () => {
        const target = f.detection?.recommendedToolkits[0] ?? "inspector";
        navigate(target);
      },
    }));

    const taskItems: PaletteAction[] = ACTION_CATALOG.map((action) => ({
      id: `task-${action.id}`,
      label: action.label,
      description: `${action.description} (${action.formats})`,
      group: action.toolkitLabel,
      keywords: [...action.synonyms, action.formats, action.toolkitLabel],
      onSelect: () => navigate(action.toolkitId),
    }));

    return [...navItems, ...taskItems, ...quickItems, ...recentItems];
  }, [
    clearSelectedFiles,
    favourites,
    navigate,
    onOpenQueue,
    openOnboarding,
    recentFiles,
    recordActivity,
    resolvedTheme,
    selectedFiles.length,
    setTheme,
  ]);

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
            initial={{ opacity: 0, scale: 0.96, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -8 }}
            transition={SPRING_PANEL}
            className="fk-glass-elevated w-full max-w-xl overflow-hidden rounded-2xl border"
          >
            <div className="flex items-center gap-3 border-b border-border-subtle px-4 py-3 focus-within:border-accent/60">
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
                <div className="space-y-3 px-3 py-8 text-center">
                  <p className="text-xs font-medium text-text-primary">
                    No matching tools or actions found.
                  </p>
                  <p className="text-[11px] text-text-muted">
                    Try another search term, or browse step-by-step guides in the Help Centre.
                  </p>
                  <div className="flex justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setQuery("")}
                      className="rounded-lg border border-border-default bg-surface px-3 py-1.5 text-xs text-text-primary hover:bg-surface-hover"
                    >
                      Clear search
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigate("help");
                        setCommandPaletteOpen(false);
                      }}
                      className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-accent-contrast"
                    >
                      Open Help Centre
                    </button>
                  </div>
                </div>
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
                              ) : item.id === "action-shortcuts" ? (
                                <Keyboard className="h-4 w-4" aria-hidden="true" />
                              ) : item.id === "action-welcome-tour" ? (
                                <Sparkles className="h-4 w-4" aria-hidden="true" />
                              ) : item.id === "nav-help" ? (
                                <BookOpen className="h-4 w-4" aria-hidden="true" />
                              ) : item.id === "action-open-queue" ? (
                                <Activity className="h-4 w-4" aria-hidden="true" />
                              ) : item.id.startsWith("recent-") ? (
                                <FileText className="h-4 w-4" aria-hidden="true" />
                              ) : item.group === "Favourite" ? (
                                <Star className="h-4 w-4 fill-accent" aria-hidden="true" />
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
                          <div className="flex shrink-0 items-center gap-1.5">
                            {item.shortcut && (
                              <kbd className="rounded border border-border-default bg-inset px-1.5 py-0.5 font-mono text-[10px] text-text-muted">
                                {item.shortcut}
                              </kbd>
                            )}
                            <span className="rounded border border-border-subtle bg-surface px-1.5 py-0.5 text-[10px] font-medium text-text-muted">
                              {item.group}
                            </span>
                          </div>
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
