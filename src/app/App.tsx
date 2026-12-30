import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { ErrorBoundary } from "@/app/ErrorBoundary";
import { StartupReveal } from "@/components/common/StartupReveal";
import { AppShell } from "@/components/layout/AppShell";
import { SPRING_STANDARD } from "@/utils/motion";
import { AdvancedToolkitPage } from "@/features/advanced/AdvancedToolkitPage";
import { ArchiveToolkitPage } from "@/features/archives/ArchiveToolkitPage";
import { DashboardPage } from "@/features/dashboard/DashboardPage";
import { DeveloperToolkitPage } from "@/features/developer/DeveloperToolkitPage";
import { DocumentToolkitPage } from "@/features/documents/DocumentToolkitPage";
import { FavouritesPage } from "@/features/favourites/FavouritesPage";
import { FileManagementPage } from "@/features/file-management/FileManagementPage";
import { ImageToolkitPage } from "@/features/images/ImageToolkitPage";
import { InspectorPage } from "@/features/inspector/InspectorPage";
import { MediaToolkitPage } from "@/features/media/MediaToolkitPage";
import { OcrToolkitPage } from "@/features/ocr/OcrToolkitPage";
import { PdfToolkitPage } from "@/features/pdf/PdfToolkitPage";
import { RecentPage } from "@/features/recent/RecentPage";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { AppStateProvider, useAppState } from "@/stores/appStore";
import { NotificationProvider, useNotifications } from "@/stores/notificationStore";
import { SettingsProvider } from "@/stores/settingsStore";
import { useEffect, useRef } from "react";
import type { RouteId } from "@/types/navigation";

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
    case "settings":
      return <SettingsPage />;
  }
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
          {renderRoute(activeRoute)}
        </motion.div>
      </AnimatePresence>
    </AppShell>
  );
}

function JobNotificationBridge() {
  const { jobHistory } = useAppState();
  const { notify } = useNotifications();
  const seenRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    // Seed existing history on initial load so old jobs don't re-toast on startup.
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
