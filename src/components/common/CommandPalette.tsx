import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  ArrowRight,
  BookOpen,
  FileText,
  Keyboard,
  Moon,
  Search,
  Settings,
  Sparkles,
  Star,
  Sun,
  Trash2,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { ROUTES } from "@/app/routes";
import { ACTION_CATALOG } from "@/data/actionCatalog";
import { useTheme } from "@/hooks/useTheme";
import { cleanupTempStorage } from "@/services/storageService";
import { useAppState } from "@/stores/appStore";
import { useSettings } from "@/stores/settingsStore";
import { cn } from "@/utils/cn";
import { SPRING_PANEL } from "@/utils/motion";

const RECENT_COMMANDS_KEY = "filekit.palette.recent";

interface PaletteAction {
  id: string;
  label: string;
  description: string;
  group: "Tools" | "Actions" | "Navigation" | "Settings" | "Favourite" | "Recent";
  keywords: string[];
  shortcut?: string;
  onSelect: () => void;
}

function loadRecentCommands(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_COMMANDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === "string").slice(0, 6)
      : [];
  } catch {
    return [];
  }
}

function saveRecentCommand(id: string): void {
  try {
    const next = [id, ...loadRecentCommands().filter((x) => x !== id)].slice(0, 6);
    localStorage.setItem(RECENT_COMMANDS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors gracefully.
  }
}

function HighlightMatch({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="rounded bg-accent-soft px-0.5 text-accent">
        {text.slice(idx, idx + q.length)}
      </mark>
      {text.slice(idx + q.length)}
    </>
  );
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
  const { settings, updateSettings } = useSettings();

  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [recentIds, setRecentIds] = useState<string[]>(loadRecentCommands);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const actions = useMemo<PaletteAction[]>(() => {
    const navItems: PaletteAction[] = ROUTES.map((route) => {
      const fav = route.isToolkit && favourites.includes(route.id as typeof favourites[number]);
      return {
        id: `nav-${route.id}`,
        label: route.label,
        description: route.description,
        group: fav
          ? "Favourite"
          : route.id === "settings"
            ? "Settings"
            : route.isToolkit
              ? "Tools"
              : "Navigation",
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
              group: "Actions" as const,
              keywords: ["queue", "jobs", "progress", "cancel", "history"],
              onSelect: () => onOpenQueue(),
            },
          ]
        : []),
      {
        id: "action-shortcuts",
        label: "View keyboard shortcuts",
        description: "Open the verified shortcut reference synchronized with FileKit.",
        group: "Navigation",
        keywords: ["shortcuts", "keyboard", "hotkeys", "keys", "ctrl", "f1"],
        shortcut: "F1",
        onSelect: () => navigate("help"),
      },
      {
        id: "action-welcome-tour",
        label: "Replay welcome guide",
        description: "Open the 6-step FileKit first-time onboarding tour.",
        group: "Actions",
        keywords: ["tour", "onboarding", "welcome", "intro", "guide", "beginner"],
        onSelect: () => openOnboarding(),
      },
      {
        id: "settings-toggle-theme",
        label: `Switch to ${resolvedTheme === "dark" ? "Light" : "Dark"} theme`,
        description: "Toggle between Graphite Midnight dark and crisp light themes.",
        group: "Settings",
        keywords: ["theme", "dark", "light", "appearance"],
        onSelect: () => setTheme(resolvedTheme === "dark" ? "light" : "dark"),
      },
      {
        id: "settings-density",
        label: `Switch to ${settings.density === "compact" ? "Comfortable" : "Compact"} density`,
        description: "Adjust interface spacing for touch-friendly or high-density desktop use.",
        group: "Settings",
        keywords: ["density", "compact", "comfortable", "spacing", "layout"],
        onSelect: () =>
          void updateSettings({
            density: settings.density === "compact" ? "comfortable" : "compact",
          }),
      },
      ...(
        [
          { id: "beginner", label: "Beginner mode" },
          { id: "advanced", label: "Advanced mode" },
          { id: "power", label: "Power User mode" },
        ] as const
      ).map((m) => ({
        id: `settings-mode-${m.id}`,
        label: `Switch to ${m.label}`,
        description:
          m.id === settings.uiMode ? "Currently active experience level." : "Apply immediately and save locally.",
        group: "Settings" as const,
        keywords: ["mode", "experience", "level", m.id],
        onSelect: () => void updateSettings({ uiMode: m.id }),
      })),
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

    const recentFileItems: PaletteAction[] = recentFiles.slice(0, 5).map((f) => ({
      id: `recent-file-${f.id}`,
      label: f.name,
      description: `Recent file (${f.detection?.detectedKind ?? f.extension.toUpperCase()})`,
      group: "Recent",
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
      group: "Tools",
      keywords: [...action.synonyms, action.formats, action.toolkitLabel],
      onSelect: () => navigate(action.toolkitId),
    }));

    return [...navItems, ...taskItems, ...quickItems, ...recentFileItems];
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
    settings.density,
    settings.uiMode,
    updateSettings,
  ]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) {
      const recentSet = new Set(recentIds);
      const recents = recentIds
        .map((id) => actions.find((a) => a.id === id))
        .filter((a): a is PaletteAction => Boolean(a))
        .map((a) => ({ ...a, group: "Recent" as const }));
      const rest = actions.filter((a) => !recentSet.has(a.id));
      return [...recents, ...rest];
    }
    return actions.filter((action) => {
      const haystack = `${action.label} ${action.description} ${action.group} ${action.keywords.join(" ")}`.toLowerCase();
      return haystack.includes(term);
    });
  }, [actions, query, recentIds]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, commandPaletteOpen]);

  // Save and restore focus cleanly on open / close.
  useEffect(() => {
    if (commandPaletteOpen) {
      previousFocusRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setQuery("");
      setRecentIds(loadRecentCommands());
      requestAnimationFrame(() => inputRef.current?.focus());
    } else if (previousFocusRef.current) {
      previousFocusRef.current.focus();
      previousFocusRef.current = null;
    }
  }, [commandPaletteOpen]);

  const runAction = (item: PaletteAction) => {
    saveRecentCommand(item.id);
    setRecentIds(loadRecentCommands());
    item.onSelect();
    setCommandPaletteOpen(false);
  };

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
        if (item) runAction(item);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
                placeholder="Search tools, actions, settings, or navigation…"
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
                      <li key={`${item.group}-${item.id}`} role="option" aria-selected={selected}>
                        <button
                          type="button"
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => runAction(item)}
                          className={cn(
                            "flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition-colors",
                            selected
                              ? "bg-accent-soft text-text-primary"
                              : "text-text-secondary hover:bg-surface-hover"
                          )}
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="shrink-0 text-accent">
                              {item.id === "settings-toggle-theme" ? (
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
                              ) : item.group === "Settings" ? (
                                <Settings className="h-4 w-4" aria-hidden="true" />
                              ) : item.id === "action-open-queue" ? (
                                <Activity className="h-4 w-4" aria-hidden="true" />
                              ) : item.id.startsWith("recent-file-") ? (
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
                                <HighlightMatch text={item.label} query={query} />
                              </p>
                              <p className="truncate text-xs text-text-muted">
                                <HighlightMatch text={item.description} query={query} />
                              </p>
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
