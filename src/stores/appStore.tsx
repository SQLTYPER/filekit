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
import { load, type Store } from "@tauri-apps/plugin-store";
import { ROUTE_IDS, TOOLKIT_IDS, getRouteMeta } from "@/app/routes";
import { isNativeRuntime } from "@/services/native";
import {
  cancelProcessingJob,
  clearProcessingHistory as clearNativeHistory,
  getProcessingHistory,
  isTerminalStatus,
  listActiveJobs,
  subscribeJobProgress,
} from "@/services/processingService";
import { useSettings } from "@/stores/settingsStore";
import type { SelectedFile } from "@/types/file";
import type { RouteId, ToolkitId } from "@/types/navigation";
import type { JobRecord } from "@/types/processing";
import { isValidRouteId } from "@/utils/validation";

const STORE_FILENAME = "filekit-workspace.json";
const STORAGE_KEY_FAVOURITES = "filekit.favourites";
const STORAGE_KEY_RECENT_TOOLS = "filekit.recentTools";

interface ActivityEntry {
  id: string;
  label: string;
  detail: string;
  timestampUnixMs: number;
  kind: "file" | "job" | "storage";
}

interface AppStateContextValue {
  activeRoute: RouteId;
  navigate: (route: RouteId) => void;
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;
  onboardingOpen: boolean;
  openOnboarding: () => void;
  closeOnboarding: () => void;
  activeWalkthroughId: string | null;
  startWalkthrough: (id: string) => void;
  stopWalkthrough: () => void;
  selectedFiles: SelectedFile[];
  addSelectedFiles: (files: SelectedFile[]) => void;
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

interface JobsContextValue {
  activeJobs: JobRecord[];
  jobHistory: JobRecord[];
  cancelJob: (jobId: string) => Promise<boolean>;
  clearJobHistory: () => Promise<void>;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);
const JobsContext = createContext<JobsContextValue | null>(null);

let workspaceStorePromise: Promise<Store> | null = null;
function getWorkspaceStore(): Promise<Store> {
  if (!workspaceStorePromise) {
    workspaceStorePromise = load(STORE_FILENAME, { autoSave: true, defaults: {} });
  }
  return workspaceStorePromise;
}

function loadToolkitListLocal(key: string): ToolkitId[] {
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

async function persistToolkitList(key: string, items: ToolkitId[]): Promise<void> {
  if (isNativeRuntime()) {
    try {
      const store = await getWorkspaceStore();
      await store.set(key, items);
      await store.save();
      return;
    } catch {
      // Fall through to localStorage fallback.
    }
  }
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore storage errors gracefully.
  }
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const { settings, isLoaded, updateSettings } = useSettings();
  const [activeRoute, setActiveRoute] = useState<RouteId>("dashboard");
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [activeWalkthroughId, setActiveWalkthroughId] = useState<string | null>(null);
  const restoredRouteRef = useRef(false);

  const [selectedFiles, setSelectedFiles] = useState<SelectedFile[]>([]);
  const [recentFiles, setRecentFiles] = useState<SelectedFile[]>([]);
  const [recentTools, setRecentTools] = useState<ToolkitId[]>(() =>
    loadToolkitListLocal(STORAGE_KEY_RECENT_TOOLS)
  );
  const [favourites, setFavourites] = useState<ToolkitId[]>(() =>
    loadToolkitListLocal(STORAGE_KEY_FAVOURITES)
  );
  const [activeJobs, setActiveJobs] = useState<JobRecord[]>([]);
  const [jobHistory, setJobHistory] = useState<JobRecord[]>([]);
  const [activity, setActivity] = useState<ActivityEntry[]>([]);

  // Restore last route once settings finish loading.
  useEffect(() => {
    if (!isLoaded || restoredRouteRef.current) return;
    restoredRouteRef.current = true;
    if (settings.rememberLastRoute && isValidRouteId(settings.lastRouteId, ROUTE_IDS)) {
      setActiveRoute(settings.lastRouteId);
    }
  }, [isLoaded, settings.rememberLastRoute, settings.lastRouteId]);

  // Hydrate workspace lists from Tauri Store when in native runtime.
  useEffect(() => {
    if (!isNativeRuntime()) return;
    let active = true;
    getWorkspaceStore()
      .then(async (store) => {
        const storedFavs = await store.get<unknown>(STORAGE_KEY_FAVOURITES);
        const storedRecent = await store.get<unknown>(STORAGE_KEY_RECENT_TOOLS);
        if (!active) return;
        if (Array.isArray(storedFavs)) {
          setFavourites(storedFavs.filter((id): id is ToolkitId => isValidRouteId(id, TOOLKIT_IDS)));
        }
        if (Array.isArray(storedRecent)) {
          setRecentTools(
            storedRecent.filter((id): id is ToolkitId => isValidRouteId(id, TOOLKIT_IDS))
          );
        }
      })
      .catch(() => {
        // Keep localStorage values gracefully.
      });
    return () => {
      active = false;
    };
  }, []);

  // Load real active jobs + history and subscribe to live backend progress events.
  useEffect(() => {
    let active = true;
    let unlisten: (() => void) | undefined;

    void Promise.all([listActiveJobs(), getProcessingHistory()]).then(([jobs, history]) => {
      if (!active) return;
      setActiveJobs(jobs);
      setJobHistory(history);
    });

    void subscribeJobProgress((update) => {
      if (!active) return;
      if (isTerminalStatus(update.status)) {
        setActiveJobs((prev) => prev.filter((job) => job.jobId !== update.jobId));
        setJobHistory((prev) => [update, ...prev.filter((job) => job.jobId !== update.jobId)].slice(0, 200));
      } else {
        setActiveJobs((prev) => {
          const exists = prev.some((job) => job.jobId === update.jobId);
          return exists
            ? prev.map((job) => (job.jobId === update.jobId ? update : job))
            : [update, ...prev];
        });
      }
    }).then((fn) => {
      if (!active) fn();
      else unlisten = fn;
    });

    return () => {
      active = false;
      unlisten?.();
    };
  }, []);

  // Global Ctrl+K / Cmd+K shortcut for Command Palette.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandPaletteOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    const meta = getRouteMeta(activeRoute);
    document.title =
      activeRoute === "dashboard"
        ? "FileKit — Every file. Every tool. One place."
        : `${meta.label} | FileKit`;
  }, [activeRoute]);

  const openOnboarding = useCallback(() => setOnboardingOpen(true), []);
  const closeOnboarding = useCallback(() => setOnboardingOpen(false), []);
  const startWalkthrough = useCallback((id: string) => setActiveWalkthroughId(id), []);
  const stopWalkthrough = useCallback(() => setActiveWalkthroughId(null), []);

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
          void persistToolkitList(STORAGE_KEY_RECENT_TOOLS, next);
          return next;
        });
      }
      if (settings.rememberLastRoute) {
        void updateSettings({ lastRouteId: route });
      }
    },
    [settings.rememberLastRoute, updateSettings]
  );

  const addSelectedFiles = useCallback(
    (incoming: SelectedFile[]) => {
      if (incoming.length === 0) return;

      const mergeUnique = (prev: SelectedFile[], limit: number) => {
        const next = [...incoming, ...prev];
        const seen = new Set<string>();
        const deduped: SelectedFile[] = [];
        for (const item of next) {
          const key = item.path ?? `${item.name}::${item.sizeBytes}`;
          if (seen.has(key)) continue;
          seen.add(key);
          deduped.push(item);
          if (deduped.length >= limit) break;
        }
        return deduped;
      };

      setSelectedFiles((prev) => mergeUnique(prev, 25));
      setRecentFiles((prev) => mergeUnique(prev, 30));
      recordActivity({
        label:
          incoming.length === 1
            ? `Selected ${incoming[0].name}`
            : `Selected ${incoming.length} files`,
        detail: "Read-only metadata & signature inspection. Originals untouched.",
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
      void persistToolkitList(STORAGE_KEY_FAVOURITES, next);
      return next;
    });
  }, []);

  const isFavourite = useCallback(
    (toolkit: ToolkitId) => favourites.includes(toolkit),
    [favourites]
  );

  const cancelJob = useCallback(async (jobId: string) => {
    return cancelProcessingJob(jobId);
  }, []);

  const clearJobHistory = useCallback(async () => {
    await clearNativeHistory();
    setJobHistory([]);
    recordActivity({
      label: "Cleared processing history",
      detail: "Removed past job summaries from local storage.",
      kind: "storage",
    });
  }, [recordActivity]);

  const value = useMemo<AppStateContextValue>(
    () => ({
      activeRoute,
      navigate,
      commandPaletteOpen,
      setCommandPaletteOpen,
      onboardingOpen,
      openOnboarding,
      closeOnboarding,
      activeWalkthroughId,
      startWalkthrough,
      stopWalkthrough,
      selectedFiles,
      addSelectedFiles,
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
      commandPaletteOpen,
      onboardingOpen,
      openOnboarding,
      closeOnboarding,
      activeWalkthroughId,
      startWalkthrough,
      stopWalkthrough,
      selectedFiles,
      addSelectedFiles,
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

  const jobsValue = useMemo<JobsContextValue>(
    () => ({
      activeJobs,
      jobHistory,
      cancelJob,
      clearJobHistory,
    }),
    [activeJobs, jobHistory, cancelJob, clearJobHistory]
  );

  return (
    <AppStateContext.Provider value={value}>
      <JobsContext.Provider value={jobsValue}>{children}</JobsContext.Provider>
    </AppStateContext.Provider>
  );
}

export function useAppState(): AppStateContextValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error("useAppState must be used inside AppStateProvider.");
  }
  return ctx;
}

/**
 * Isolated subscription for live backend job progress & history.
 * Prevents high-frequency progress ticks from re-rendering unrelated views.
 */
export function useJobs(): JobsContextValue {
  const ctx = useContext(JobsContext);
  if (!ctx) {
    throw new Error("useJobs must be used inside AppStateProvider.");
  }
  return ctx;
}
