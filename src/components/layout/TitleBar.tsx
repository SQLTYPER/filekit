import { Menu, Monitor, Moon, Sun, X } from "lucide-react";
import { getRouteMeta } from "@/app/routes";
import { PrivacyBadge } from "@/components/common/PrivacyBadge";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/hooks/useTheme";
import { useAppState } from "@/stores/appStore";

export function TitleBar({
  mobileMenuOpen,
  onToggleMobileMenu,
}: {
  mobileMenuOpen: boolean;
  onToggleMobileMenu: () => void;
}) {
  const { activeRoute, selectedFiles } = useAppState();
  const { theme, resolvedTheme, setTheme } = useTheme();
  const meta = getRouteMeta(activeRoute);

  const cycleTheme = () => {
    const next = theme === "dark" ? "light" : theme === "light" ? "system" : "dark";
    setTheme(next);
  };

  return (
    <header className="flex h-[var(--topbar-height)] shrink-0 items-center justify-between gap-4 border-b border-border-subtle bg-sidebar/60 px-4 lg:px-6">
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

      <div className="flex shrink-0 items-center gap-2.5">
        {selectedFiles.length > 0 && (
          <span className="hidden rounded-full border border-accent-border bg-accent-soft px-2.5 py-0.5 text-xs font-medium text-accent sm:inline-flex">
            {selectedFiles.length} file{selectedFiles.length === 1 ? "" : "s"} selected
          </span>
        )}
        <PrivacyBadge compact className="hidden md:inline-flex" />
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
