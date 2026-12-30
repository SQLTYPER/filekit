import { Clock, FolderOpen, Trash2 } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { PageHeader } from "@/components/common/PageHeader";
import { SelectedFileCard } from "@/components/common/SelectedFileCard";
import { Button } from "@/components/ui/button";
import { useAppState } from "@/stores/appStore";

export function RecentPage() {
  const { recentFiles, clearRecentFiles, navigate } = useAppState();

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Recent"
        description="Files inspected during the current local session. History is never sent off your device."
        actions={
          recentFiles.length > 0 ? (
            <Button variant="secondary" size="sm" onClick={clearRecentFiles}>
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear list
            </Button>
          ) : undefined
        }
      />

      {recentFiles.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="No recent files yet"
          description="When you select files from the Dashboard, their read-only metadata summary will appear here for the current session."
          action={
            <Button variant="primary" size="sm" onClick={() => navigate("dashboard")}>
              <FolderOpen className="h-4 w-4" aria-hidden="true" />
              Go to Dashboard
            </Button>
          }
        />
      ) : (
        <ul className="space-y-2.5" aria-label="Recently selected files">
          {recentFiles.map((file) => (
            <li key={file.id}>
              <SelectedFileCard file={file} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
