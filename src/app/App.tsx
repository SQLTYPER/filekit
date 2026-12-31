import { Suspense, lazy, useEffect, useRef } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { ErrorBoundary } from "@/app/ErrorBoundary";
import { StartupReveal } from "@/components/common/StartupReveal";
import { AppShell } from "@/components/layout/AppShell";
import { DashboardPage } from "@/features/dashboard/DashboardPage";
import { AppStateProvider, useAppState, useJobs } from "@/stores/appStore";
import { NotificationProvider, useNotifications } from "@/stores/notificationStore";
import { SettingsProvider } from "@/stores/settingsStore";
import type { RouteId } from "@/types/navigation";
import { SPRING_STANDARD } from "@/utils/motion";

// Keep Dashboard eager for fastest first paint; code-split all other toolkits on demand.
const RecentPage = lazy(() =>
  import("@/features/recent/RecentPage").then((m) => ({ default: m.RecentPage }))
);
const FavouritesPage = lazy(() =>
  import("@/features/favourites/FavouritesPage").then((m) => ({ default: m.FavouritesPage }))
);
const PdfToolkitPage = lazy(() =>
  import("@/features/pdf/PdfToolkitPage").then((m) => ({ default: m.PdfToolkitPage }))
);
const ImageToolkitPage = lazy(() =>
  import("@/features/images/ImageToolkitPage").then((m) => ({ default: m.ImageToolkitPage }))
);
const ArchiveToolkitPage = lazy(() =>
  import("@/features/archives/ArchiveToolkitPage").then((m) => ({ default: m.ArchiveToolkitPage }))
);
const DocumentToolkitPage = lazy(() =>
  import("@/features/documents/DocumentToolkitPage").then((m) => ({ default: m.DocumentToolkitPage }))
);
const DeveloperToolkitPage = lazy(() =>
  import("@/features/developer/DeveloperToolkitPage").then((m) => ({ default: m.DeveloperToolkitPage }))
);
const MediaToolkitPage = lazy(() =>
  import("@/features/media/MediaToolkitPage").then((m) => ({ default: m.MediaToolkitPage }))
);
const FileManagementPage = lazy(() =>
  import("@/features/file-management/FileManagementPage").then((m) => ({ default: m.FileManagementPage }))
);
const InspectorPage = lazy(() =>
  import("@/features/inspector/InspectorPage").then((m) => ({ default: m.InspectorPage }))
);
const OcrToolkitPage = lazy(() =>
  import("@/features/ocr/OcrToolkitPage").then((m) => ({ default: m.OcrToolkitPage }))
);
const AdvancedToolkitPage = lazy(() =>
  import("@/features/advanced/AdvancedToolkitPage").then((m) => ({ default: m.AdvancedToolkitPage }))
);
const HelpCenterPage = lazy(() =>
  import("@/features/help/HelpCenterPage").then((m) => ({ default: m.HelpCenterPage }))
);
const SettingsPage = lazy(() =>
  import("@/features/settings/SettingsPage").then((m) => ({ default: m.SettingsPage }))
);

function renderRoute(route: RouteId) {
  switch (route) {
    case "dashboard":
      return <DashboardPage />;
    case "recent":
      return <RecentPage />;
    case "favourites":
      return <FavouritesPage />;
    case "pdf":
      return <PdfToolkitPage />;
    case "images":
      return <ImageToolkitPage />;
    case "archives":
      return <ArchiveToolkitPage />;
    case "documents":
      return <DocumentToolkitPage />;
    case "developer":
      return <DeveloperToolkitPage />;
    case "media":
      return <MediaToolkitPage />;
    case "file-management":
      return <FileManagementPage />;
    case "inspector":
      return <InspectorPage />;
    case "ocr":
      return <OcrToolkitPage />;
    case "advanced":
      return <AdvancedToolkitPage />;
    case "help":
      return <HelpCenterPage />;
    case "settings":
      return <SettingsPage />;
  }
}

function RouteFallback() {
  return (
    <div
      role="status"
      aria-label="Loading module"
      className="flex min-h-[240px] items-center justify-center"
    >
      <div className="fk-shimmer h-2 w-32 rounded-full bg-surface-active" />
    </div>
  );
}

function WorkspaceRouter() {
  const { activeRoute } = useAppState();

  return (
    <AppShell>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={activeRoute}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -5 }}
          transition={SPRING_STANDARD}
        >
          <Suspense fallback={<RouteFallback />}>{renderRoute(activeRoute)}</Suspense>
        </motion.div>
      </AnimatePresence>
    </AppShell>
  );
}

function JobNotificationBridge() {
  const { jobHistory } = useJobs();
  const { notify } = useNotifications();
  const seenRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (seenRef.current === null) {
      seenRef.current = new Set(jobHistory.map((j) => j.jobId));
      return;
    }
    for (const job of jobHistory) {
      if (!seenRef.current.has(job.jobId)) {
        seenRef.current.add(job.jobId);
        notify({
          tone:
            job.status === "completed"
              ? "success"
              : job.status === "cancelled"
                ? "warning"
                : "error",
          title: `${job.operation} ${job.status}`,
          detail: job.errorSummary ?? `${job.filesProcessed}/${job.totalFiles} file(s)`,
          dedupeKey: `job-${job.jobId}`,
        });
      }
    }
  }, [jobHistory, notify]);

  return null;
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <NotificationProvider>
          <SettingsProvider>
            <AppStateProvider>
              <StartupReveal />
              <JobNotificationBridge />
              <WorkspaceRouter />
            </AppStateProvider>
          </SettingsProvider>
        </NotificationProvider>
      </ErrorBoundary>
    </MotionConfig>
  );
}

export default App;
