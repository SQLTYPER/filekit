import { Activity, HelpCircle, Menu, Monitor, Moon, Search, Sun, X } from "lucide-react";
import { getRouteMeta } from "@/app/routes";
import { PrivacyBadge } from "@/components/common/PrivacyBadge";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/hooks/useTheme";
import { useAppState, useJobs } from "@/stores/appStore";

export function TitleBar({
  mobileMenuOpen,
  onToggleMobileMenu,
  onOpenQueue,
}: {
  mobileMenuOpen: boolean;
  onToggleMobileMenu: () => void;
  onOpenQueue: () => void;
}) {
  const { activeRoute, navigate, selectedFiles, setCommandPaletteOpen } = useAppState();
  const { activeJobs } = useJobs();
  const { theme, resolvedTheme, setTheme } = useTheme();
  const meta = getRouteMeta(activeRoute);

  const cycleTheme = () => {
    const next = theme === "dark" ? "light" : theme === "light" ? "system" : "dark";
    setTheme(next);
  };

  return (
    <header
      className="fk-glass mx-3 mt-2.5 flex h-[var(--topbar-height)] shrink-0 items-center justify-between gap-4 rounded-2xl border px-4 lg:mx-5 lg:px-5"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <Button
          variant="ghost"
          size="icon"
          aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileMenuOpen}
          onClick={onToggleMobileMenu}
          className="lg:hidden"
        >
          {mobileMenuOpen ? (
            <X className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Menu className="h-4 w-4" aria-hidden="true" />
          )}
        </Button>

        <div className="flex min-w-0 items-center gap-2 text-sm">
          <span className="hidden text-text-muted sm:inline">FileKit</span>
          <span aria-hidden="true" className="hidden text-text-muted sm:inline">
            /
          </span>
          <span className="truncate font-medium text-text-primary">{meta.label}</span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          aria-label="Open command palette (Ctrl+K)"
          className="hidden h-8 items-center gap-2 rounded-lg border border-border-default bg-surface/70 px-2.5 text-xs text-text-muted transition-colors hover:border-border-strong hover:text-text-primary sm:inline-flex"
        >
          <Search className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Search commands…</span>
          <kbd className="rounded border border-border-subtle bg-inset px-1.5 py-0 font-mono text-[10px] text-text-muted">
            Ctrl K
          </kbd>
        </button>

        <button
          type="button"
          data-walkthrough="queue-button"
          onClick={onOpenQueue}
          aria-label="Open processing queue"
          className={
            activeJobs.length > 0
              ? "inline-flex h-8 items-center gap-1.5 rounded-full border border-violet/40 bg-violet-soft px-2.5 text-xs font-medium text-violet transition-colors hover:border-violet/60"
              : "inline-flex h-8 items-center gap-1.5 rounded-lg border border-border-default bg-surface/70 px-2.5 text-xs text-text-muted transition-colors hover:border-border-strong hover:text-text-primary"
          }
        >
          <Activity
            className={activeJobs.length > 0 ? "h-3.5 w-3.5 animate-pulse" : "h-3.5 w-3.5"}
            aria-hidden="true"
          />
          <span className="hidden sm:inline">
            {activeJobs.length > 0 ? `${activeJobs.length} running` : "Queue"}
          </span>
        </button>
        {selectedFiles.length > 0 && (
          <span className="hidden rounded-full border border-accent-border bg-accent-soft px-2.5 py-0.5 text-xs font-medium text-accent md:inline-flex">
            {selectedFiles.length} file{selectedFiles.length === 1 ? "" : "s"}
          </span>
        )}
        <PrivacyBadge compact className="hidden xl:inline-flex" />
        <Button
          variant="ghost"
          size="icon"
          aria-label="Open Help Centre (F1)"
          title="Help Centre (F1)"
          onClick={() => navigate("help")}
        >
          <HelpCircle className="h-4 w-4" aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Theme: ${theme} (currently ${resolvedTheme}). Click to switch.`}
          onClick={cycleTheme}
        >
          {theme === "system" ? (
            <Monitor className="h-4 w-4" aria-hidden="true" />
          ) : resolvedTheme === "dark" ? (
            <Moon className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Sun className="h-4 w-4" aria-hidden="true" />
          )}
        </Button>
      </div>
    </header>
  );
}
