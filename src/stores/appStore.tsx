import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ROUTE_IDS, TOOLKIT_IDS, getRouteMeta } from "@/app/routes";
import { useSettings } from "@/stores/settingsStore";
import type { SelectedFile } from "@/types/file";
import type { RouteId, ToolkitId } from "@/types/navigation";
import { isValidRouteId } from "@/utils/validation";

const STORAGE_KEY_FAVOURITES = "filekit.favourites";
const STORAGE_KEY_RECENT_TOOLS = "filekit.recentTools";

interface ActivityEntry {
  id: string;
  label: string;
  detail: string;
  timestampUnixMs: number;
  kind: "file" | "navigation" | "storage";
}

interface AppStateContextValue {
  activeRoute: RouteId;
  navigate: (route: RouteId) => void;
  selectedFiles: SelectedFile[];
  addSelectedFile: (file: SelectedFile) => void;
  removeSelectedFile: (fileId: string) => void;
  clearSelectedFiles: () => void;
  recentFiles: SelectedFile[];
  clearRecentFiles: () => void;
  recentTools: ToolkitId[];
  favourites: ToolkitId[];
  toggleFavourite: (toolkit: ToolkitId) => void;
  isFavourite: (toolkit: ToolkitId) => boolean;
  activity: ActivityEntry[];
  recordActivity: (entry: Omit<ActivityEntry, "id" | "timestampUnixMs">) => void;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

function loadToolkitList(key: string): ToolkitId[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is ToolkitId => isValidRouteId(item, TOOLKIT_IDS));
  } catch {
    return [];
  }
}

function saveToolkitList(key: string, items: ToolkitId[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore storage errors gracefully.
  }
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const { settings, isLoaded, updateSettings } = useSettings();
  const [activeRoute, setActiveRoute] = useState<RouteId>("dashboard");
  const restoredRouteRef = useRef(false);

  const [selectedFiles, setSelectedFiles] = useState<SelectedFile[]>([]);
  const [recentFiles, setRecentFiles] = useState<SelectedFile[]>([]);
  const [recentTools, setRecentTools] = useState<ToolkitId[]>(() =>
    loadToolkitList(STORAGE_KEY_RECENT_TOOLS)
  );
  const [favourites, setFavourites] = useState<ToolkitId[]>(() =>
    loadToolkitList(STORAGE_KEY_FAVOURITES)
  );
  const [activity, setActivity] = useState<ActivityEntry[]>([]);

  useEffect(() => {
    if (!isLoaded || restoredRouteRef.current) return;
    restoredRouteRef.current = true;
    if (settings.rememberLastRoute && isValidRouteId(settings.lastRouteId, ROUTE_IDS)) {
      setActiveRoute(settings.lastRouteId);
    }
  }, [isLoaded, settings.rememberLastRoute, settings.lastRouteId]);

  useEffect(() => {
    const meta = getRouteMeta(activeRoute);
    document.title =
      activeRoute === "dashboard"
        ? "FileKit — Every file. Every tool. One place."
        : `${meta.label} | FileKit`;
  }, [activeRoute]);

  const recordActivity = useCallback((entry: Omit<ActivityEntry, "id" | "timestampUnixMs">) => {
    const nextEntry: ActivityEntry = {
      ...entry,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestampUnixMs: Date.now(),
    };
    setActivity((prev) => [nextEntry, ...prev].slice(0, 20));
  }, []);

  const navigate = useCallback(
    (route: RouteId) => {
      setActiveRoute(route);
      if (isValidRouteId(route, TOOLKIT_IDS)) {
        setRecentTools((prev) => {
          const next = [route, ...prev.filter((item) => item !== route)].slice(0, 6);
          saveToolkitList(STORAGE_KEY_RECENT_TOOLS, next);
          return next;
        });
      }
      if (settings.rememberLastRoute) {
        void updateSettings({ lastRouteId: route });
      }
    },
    [settings.rememberLastRoute, updateSettings]
  );

  const addSelectedFile = useCallback(
    (file: SelectedFile) => {
      setSelectedFiles((prev) => {
        const deduped = prev.filter((item) =>
          file.path ? item.path !== file.path : item.name !== file.name || item.sizeBytes !== file.sizeBytes
        );
        return [file, ...deduped].slice(0, 12);
      });
      setRecentFiles((prev) => {
        const deduped = prev.filter((item) =>
          file.path ? item.path !== file.path : item.name !== file.name || item.sizeBytes !== file.sizeBytes
        );
        return [file, ...deduped].slice(0, 20);
      });
      recordActivity({
        label: `Selected ${file.name}`,
        detail: "Read-only metadata preview. Original file untouched.",
        kind: "file",
      });
    },
    [recordActivity]
  );

  const removeSelectedFile = useCallback((fileId: string) => {
    setSelectedFiles((prev) => prev.filter((item) => item.id !== fileId));
  }, []);

  const clearSelectedFiles = useCallback(() => {
    setSelectedFiles([]);
  }, []);

  const clearRecentFiles = useCallback(() => {
    setRecentFiles([]);
  }, []);

  const toggleFavourite = useCallback((toolkit: ToolkitId) => {
    setFavourites((prev) => {
      const exists = prev.includes(toolkit);
      const next = exists ? prev.filter((item) => item !== toolkit) : [...prev, toolkit];
      saveToolkitList(STORAGE_KEY_FAVOURITES, next);
      return next;
    });
  }, []);

  const isFavourite = useCallback(
    (toolkit: ToolkitId) => favourites.includes(toolkit),
    [favourites]
  );

  const value = useMemo<AppStateContextValue>(
    () => ({
      activeRoute,
      navigate,
      selectedFiles,
      addSelectedFile,
      removeSelectedFile,
      clearSelectedFiles,
      recentFiles,
      clearRecentFiles,
      recentTools,
      favourites,
      toggleFavourite,
      isFavourite,
      activity,
      recordActivity,
    }),
    [
      activeRoute,
      navigate,
      selectedFiles,
      addSelectedFile,
      removeSelectedFile,
      clearSelectedFiles,
      recentFiles,
      clearRecentFiles,
      recentTools,
      favourites,
      toggleFavourite,
      isFavourite,
      activity,
      recordActivity,
    ]
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): AppStateContextValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error("useAppState must be used inside AppStateProvider.");
  }
  return ctx;
}
