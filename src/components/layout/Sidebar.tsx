import { useState } from "react";
import {
  BookOpen,
  Clock,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldCheck,
  Star,
} from "lucide-react";
import { ROUTES } from "@/app/routes";
import { BrandLogo } from "@/components/common/BrandLogo";
import { MODULE_ICONS } from "@/components/common/ModuleIcon";
import { NavGroup } from "@/components/navigation/NavGroup";
import { NavItem, type NavIconType } from "@/components/navigation/NavItem";
import { Separator } from "@/components/ui/separator";
import { getModuleIdentity } from "@/data/moduleIdentity";
import { useAppState, useJobs } from "@/stores/appStore";
import type { RouteId, ToolkitId } from "@/types/navigation";
import { cn } from "@/utils/cn";

const COLLAPSE_KEY = "filekit.sidebar.collapsed";

function loadCollapsed(): boolean {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === "1";
  } catch {
    return false;
  }
}

export const ROUTE_ICONS: Record<RouteId, NavIconType> = {
  dashboard: LayoutDashboard as NavIconType,
  recent: Clock as NavIconType,
  favourites: Star as NavIconType,
  pdf: MODULE_ICONS.pdf,
  images: MODULE_ICONS.images,
  archives: MODULE_ICONS.archives,
  documents: MODULE_ICONS.documents,
  developer: MODULE_ICONS.developer,
  media: MODULE_ICONS.media,
  "file-management": MODULE_ICONS["file-management"],
  inspector: MODULE_ICONS.inspector,
  ocr: MODULE_ICONS.ocr,
  advanced: MODULE_ICONS.advanced,
  help: BookOpen as NavIconType,
  settings: Settings as NavIconType,
};

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { activeRoute, navigate, favourites, recentFiles } = useAppState();
  const { jobHistory } = useJobs();
  const [collapsed, setCollapsed] = useState<boolean>(loadCollapsed);

  const toggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
      } catch {
        // Ignore storage errors gracefully.
      }
      return next;
    });
  };

  const workspaceRoutes = ROUTES.filter((r) => r.section === "workspace");
  const toolkitRoutes = ROUTES.filter((r) => r.section === "toolkits");
  const utilityRoutes = ROUTES.filter((r) => r.section === "utilities");
  const systemRoutes = ROUTES.filter((r) => r.section === "system");

  const handleSelect = (id: RouteId) => {
    navigate(id);
    onNavigate?.();
  };

  const renderRouteNav = (route: (typeof ROUTES)[number]) => {
    const identity = route.isToolkit ? getModuleIdentity(route.id as ToolkitId) : undefined;
    return (
      <NavItem
        key={route.id}
        label={identity?.name ?? route.label}
        description={identity?.description ?? route.description}
        icon={ROUTE_ICONS[route.id]}
        active={activeRoute === route.id}
        accentVar={identity?.accentVar}
        collapsed={collapsed && !onNavigate}
        onClick={() => handleSelect(route.id)}
        badge={
          route.id === "recent"
            ? recentFiles.length + jobHistory.length || undefined
            : route.id === "favourites"
              ? favourites.length || undefined
              : undefined
        }
      />
    );
  };

  const isCompact = collapsed && !onNavigate;

  return (
    <aside
      aria-label="Sidebar"
      className={cn(
        "fk-glass flex h-full shrink-0 flex-col rounded-2xl border transition-[width] duration-200",
        isCompact ? "w-[68px]" : "w-[var(--sidebar-width)]"
      )}
    >
      {/* Brand header */}
      <div
        className={cn(
          "flex h-[var(--topbar-height)] shrink-0 items-center border-b border-border-subtle",
          isCompact ? "justify-center px-2" : "justify-between gap-2 px-3.5"
        )}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <BrandLogo className="h-7 w-7 shrink-0" />
          {!isCompact && (
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-sm font-semibold tracking-tight text-text-primary">
                  FileKit
                </span>
                <span className="rounded border border-border-default bg-surface/80 px-1 py-0 text-[10px] font-medium text-text-muted">
                  v1.0
                </span>
              </div>
              <p className="truncate text-[11px] text-text-muted">Local file workspace</p>
            </div>
          )}
        </div>
        {!onNavigate && (
          <button
            type="button"
            onClick={toggleCollapse}
            aria-label={isCompact ? "Expand sidebar" : "Collapse sidebar"}
            title={isCompact ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-surface-hover hover:text-text-primary lg:inline-flex"
          >
            {isCompact ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      {/* Primary navigation */}
      <nav aria-label="Primary" className={cn("fk-scroll flex-1 py-4", isCompact ? "px-2" : "px-3")}>
        <NavGroup title={isCompact ? "" : "Workspace"}>
          {workspaceRoutes.map(renderRouteNav)}
        </NavGroup>

        <NavGroup title={isCompact ? "" : "Core Toolkits"}>
          {toolkitRoutes.map(renderRouteNav)}
        </NavGroup>

        <NavGroup title={isCompact ? "" : "Utilities"}>
          {utilityRoutes.map(renderRouteNav)}
        </NavGroup>
      </nav>

      {/* System & Privacy footer */}
      <div className={cn("shrink-0 pb-3", isCompact ? "px-2" : "px-3")}>
        <Separator className="mb-3" />
        <ul className="space-y-0.5">{systemRoutes.map(renderRouteNav)}</ul>

        {!isCompact ? (
          <div className="mt-3 rounded-lg border border-success/25 bg-success-soft px-3 py-2">
            <div className="flex items-center gap-1.5 text-xs font-medium text-success">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Private by design</span>
            </div>
            <p className="mt-0.5 text-[11px] leading-snug text-text-secondary">
              Files stay on this device. No cloud or telemetry.
            </p>
          </div>
        ) : (
          <div
            title="Private by design — files stay on this device."
            className="mt-3 flex justify-center rounded-lg border border-success/25 bg-success-soft py-2 text-success"
          >
            <ShieldCheck className="h-4 w-4" aria-label="Private by design" />
          </div>
        )}
      </div>
    </aside>
  );
}
