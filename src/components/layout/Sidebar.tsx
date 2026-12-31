import {
  Archive,
  Binary,
  BookOpen,
  Clock,
  Code2,
  FileText,
  Film,
  FolderKanban,
  FolderSearch,
  Image as ImageIcon,
  LayoutDashboard,
  ScanText,
  Settings,
  ShieldCheck,
  Star,
  Type,
  type LucideIcon,
} from "lucide-react";
import { ROUTES } from "@/app/routes";
import { BrandLogo } from "@/components/common/BrandLogo";
import { NavGroup } from "@/components/navigation/NavGroup";
import { NavItem } from "@/components/navigation/NavItem";
import { Separator } from "@/components/ui/separator";
import { useAppState } from "@/stores/appStore";
import type { RouteId } from "@/types/navigation";

export const ROUTE_ICONS: Record<RouteId, LucideIcon> = {
  dashboard: LayoutDashboard,
  recent: Clock,
  favourites: Star,
  pdf: FileText,
  images: ImageIcon,
  archives: Archive,
  documents: Type,
  developer: Code2,
  media: Film,
  "file-management": FolderKanban,
  inspector: FolderSearch,
  ocr: ScanText,
  advanced: Binary,
  help: BookOpen,
  settings: Settings,
};

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { activeRoute, navigate, favourites, recentFiles, jobHistory } = useAppState();

  const workspaceRoutes = ROUTES.filter((r) => r.section === "workspace");
  const toolkitRoutes = ROUTES.filter((r) => r.section === "toolkits");
  const utilityRoutes = ROUTES.filter((r) => r.section === "utilities");
  const systemRoutes = ROUTES.filter((r) => r.section === "system");

  const handleSelect = (id: RouteId) => {
    navigate(id);
    onNavigate?.();
  };

  return (
    <aside
      aria-label="Sidebar"
      className="fk-glass flex h-full w-[var(--sidebar-width)] shrink-0 flex-col rounded-2xl border"
    >
      {/* Brand header */}
      <div className="flex h-[var(--topbar-height)] shrink-0 items-center gap-2.5 border-b border-border-subtle px-4">
        <BrandLogo className="h-7 w-7" />
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-sm font-semibold tracking-tight text-text-primary">
              FileKit
            </span>
            <span className="rounded border border-border-default bg-surface/80 px-1 py-0 text-[10px] font-medium text-text-muted">
              v0.9
            </span>
          </div>
          <p className="truncate text-[11px] text-text-muted">Local file workspace</p>
        </div>
      </div>

      {/* Primary navigation */}
      <nav aria-label="Primary" className="fk-scroll flex-1 px-3 py-4">
        <NavGroup title="Workspace">
          {workspaceRoutes.map((route) => (
            <NavItem
              key={route.id}
              label={route.label}
              icon={ROUTE_ICONS[route.id]}
              active={activeRoute === route.id}
              onClick={() => handleSelect(route.id)}
              badge={
                route.id === "recent"
                  ? recentFiles.length + jobHistory.length || undefined
                  : route.id === "favourites"
                    ? favourites.length || undefined
                    : undefined
              }
            />
          ))}
        </NavGroup>

        <NavGroup title="Core Toolkits">
          {toolkitRoutes.map((route) => (
            <NavItem
              key={route.id}
              label={route.label}
              icon={ROUTE_ICONS[route.id]}
              active={activeRoute === route.id}
              onClick={() => handleSelect(route.id)}
            />
          ))}
        </NavGroup>

        <NavGroup title="Utilities">
          {utilityRoutes.map((route) => (
            <NavItem
              key={route.id}
              label={route.label}
              icon={ROUTE_ICONS[route.id]}
              active={activeRoute === route.id}
              onClick={() => handleSelect(route.id)}
            />
          ))}
        </NavGroup>
      </nav>

      {/* System & Privacy footer */}
      <div className="shrink-0 px-3 pb-3">
        <Separator className="mb-3" />
        <ul className="space-y-0.5">
          {systemRoutes.map((route) => (
            <NavItem
              key={route.id}
              label={route.label}
              icon={ROUTE_ICONS[route.id]}
              active={activeRoute === route.id}
              onClick={() => handleSelect(route.id)}
            />
          ))}
        </ul>

        <div className="mt-3 rounded-lg border border-success/25 bg-success-soft px-3 py-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-success">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Private by design</span>
          </div>
          <p className="mt-0.5 text-[11px] leading-snug text-text-secondary">
            Files stay on this device. No cloud or telemetry.
          </p>
        </div>
      </div>
    </aside>
  );
}
