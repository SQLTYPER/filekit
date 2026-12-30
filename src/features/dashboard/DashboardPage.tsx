import {
  Activity,
  Archive,
  ArrowUpRight,
  Clock,
  Code2,
  FileText,
  FolderSearch,
  Image as ImageIcon,
  ShieldCheck,
  Trash2,
  Type,
  type LucideIcon,
} from "lucide-react";
import { getRouteMeta } from "@/app/routes";
import { BrandLogo } from "@/components/common/BrandLogo";
import { EmptyState } from "@/components/common/EmptyState";
import { FileDropZone } from "@/components/common/FileDropZone";
import { PrivacyBadge } from "@/components/common/PrivacyBadge";
import { SelectedFileCard } from "@/components/common/SelectedFileCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useFileSelection } from "@/hooks/useFileSelection";
import { useAppState } from "@/stores/appStore";
import type { ToolkitId } from "@/types/navigation";
import { formatRelativeTime } from "@/utils/format";

interface QuickCategory {
  id: ToolkitId;
  title: string;
  subtitle: string;
  countLabel: string;
  icon: LucideIcon;
  accentClass: string;
}

const QUICK_CATEGORIES: readonly QuickCategory[] = [
  {
    id: "pdf",
    title: "PDF Toolkit",
    subtitle: "Merge, split, compress, rotate & extract",
    countLabel: "6 planned",
    icon: FileText,
    accentClass: "text-accent border-accent-border bg-accent-soft",
  },
  {
    id: "images",
    title: "Image Toolkit",
    subtitle: "Convert, resize, crop, compress & strip EXIF",
    countLabel: "6 planned",
    icon: ImageIcon,
    accentClass: "text-violet border-violet/30 bg-violet-soft",
  },
  {
    id: "archives",
    title: "Archive Toolkit",
    subtitle: "Create, extract, inspect & protect ZIPs",
    countLabel: "4 planned",
    icon: Archive,
    accentClass: "text-accent border-accent-border bg-accent-soft",
  },
  {
    id: "developer",
    title: "Developer Toolkit",
    subtitle: "JSON, Base64, URL, SHA hashes, UUID & QR",
    countLabel: "7 planned",
    icon: Code2,
    accentClass: "text-violet border-violet/30 bg-violet-soft",
  },
  {
    id: "documents",
    title: "Document Toolkit",
    subtitle: "Extract text, count words, diff & Markdown",
    countLabel: "5 planned",
    icon: Type,
    accentClass: "text-accent border-accent-border bg-accent-soft",
  },
  {
    id: "inspector",
    title: "File Inspector",
    subtitle: "Signatures, metadata, checksums & duplicates",
    countLabel: "5 planned",
    icon: FolderSearch,
    accentClass: "text-violet border-violet/30 bg-violet-soft",
  },
];

export function DashboardPage() {
  const {
    navigate,
    selectedFiles,
    removeSelectedFile,
    clearSelectedFiles,
    recentTools,
    activity,
  } = useAppState();

  const {
    isPicking,
    isDragOver,
    statusMessage,
    errorMessage,
    pickFile,
    handleBrowserFiles,
    setDragOver,
  } = useFileSelection();

  return (
    <div className="mx-auto max-w-6xl space-y-7">
      {/* Hero / Branding header */}
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-border-default bg-surface p-6 shadow-sm sm:flex-row sm:items-center">
        <div className="flex items-start gap-4">
          <BrandLogo className="mt-0.5 h-11 w-11" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1
                id="page-heading"
                tabIndex={-1}
                className="text-2xl font-semibold tracking-tight text-text-primary outline-none"
              >
                Welcome to FileKit
              </h1>
              <Badge variant="neutral" className="font-mono text-[11px]">
                v0.1.0 Foundation
              </Badge>
            </div>
            <p className="mt-1 max-w-2xl text-sm text-text-secondary">
              Every file. Every tool. One place. A privacy-first Windows utility workspace built
              for local file operations with zero cloud dependency.
            </p>
          </div>
        </div>
        <div className="shrink-0">
          <PrivacyBadge />
        </div>
      </section>

      {/* File intake / drag-and-drop foundation */}
      <section aria-labelledby="intake-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="intake-heading" className="text-sm font-semibold text-text-primary">
              File selection workspace
            </h2>
            <p className="text-xs text-text-secondary">
              Preview metadata safely using the native file dialog or drag-and-drop.
            </p>
          </div>
          {selectedFiles.length > 0 && (
            <Button variant="ghost" size="sm" onClick={clearSelectedFiles}>
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear selection
            </Button>
          )}
        </div>

        <FileDropZone
          isPicking={isPicking}
          isDragOver={isDragOver}
          statusMessage={statusMessage}
          errorMessage={errorMessage}
          onPickNative={() => void pickFile()}
          onBrowserFiles={handleBrowserFiles}
          onDragOverChange={setDragOver}
        />

        {selectedFiles.length > 0 && (
          <ul className="space-y-2" aria-label="Selected files">
            {selectedFiles.map((file) => (
              <li key={file.id}>
                <SelectedFileCard file={file} onRemove={removeSelectedFile} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Quick tool categories */}
      <section aria-labelledby="categories-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 id="categories-heading" className="text-sm font-semibold text-text-primary">
            Tool categories
          </h2>
          <span className="text-xs text-text-muted">6 modular toolkits</span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {QUICK_CATEGORIES.map((category) => {
            const Icon = category.icon;
            return (
              <button
                key={category.id}
                type="button"
                onClick={() => navigate(category.id)}
                className="group flex flex-col justify-between rounded-xl border border-border-default bg-surface p-4 text-left shadow-sm transition-all duration-150 hover:border-border-strong hover:bg-surface-hover"
              >
                <div className="flex w-full items-start justify-between gap-3">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${category.accentClass}`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <ArrowUpRight
                    className="h-4 w-4 text-text-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-text-primary"
                    aria-hidden="true"
                  />
                </div>
                <div className="mt-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-text-primary">{category.title}</h3>
                    <span className="font-mono text-[11px] text-text-muted">
                      {category.countLabel}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-text-secondary">{category.subtitle}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Bottom split: Recently used tools & Recent activity */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section aria-labelledby="recent-tools-heading" className="space-y-3">
          <h2 id="recent-tools-heading" className="text-sm font-semibold text-text-primary">
            Recently used tools
          </h2>
          {recentTools.length === 0 ? (
            <EmptyState
              compact
              icon={Clock}
              title="No tools opened yet"
              description="Toolkits you visit will appear here for quick access during future sessions."
            />
          ) : (
            <Card>
              <CardContent className="divide-y divide-border-subtle p-0">
                {recentTools.map((toolkitId) => {
                  const meta = getRouteMeta(toolkitId);
                  return (
                    <button
                      key={toolkitId}
                      type="button"
                      onClick={() => navigate(toolkitId)}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-hover"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-text-primary">
                          {meta.label}
                        </p>
                        <p className="truncate text-xs text-text-secondary">{meta.description}</p>
                      </div>
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
                    </button>
                  );
                })}
              </CardContent>
            </Card>
          )}
        </section>

        <section aria-labelledby="recent-activity-heading" className="space-y-3">
          <h2 id="recent-activity-heading" className="text-sm font-semibold text-text-primary">
            Recent activity
          </h2>
          {activity.length === 0 ? (
            <EmptyState
              compact
              icon={Activity}
              title="No activity recorded"
              description="Select a file or perform a workspace action to see local session history."
            />
          ) : (
            <Card>
              <CardContent className="divide-y divide-border-subtle p-0">
                {activity.slice(0, 6).map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-start justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-text-primary">
                        {entry.label}
                      </p>
                      <p className="truncate text-xs text-text-secondary">{entry.detail}</p>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-text-muted">
                      {formatRelativeTime(entry.timestampUnixMs)}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </section>
      </div>

      {/* Subtle privacy guarantee strip */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-success/25 bg-success-soft px-4 py-3">
        <div className="flex items-center gap-2.5 text-xs text-text-primary">
          <ShieldCheck className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
          <span>
            <strong>Your files stay on your device.</strong> No accounts, no analytics, no remote
            conversion APIs, and no automatic folder scanning.
          </span>
        </div>
        <Button variant="ghost" size="sm" onClick={() => navigate("settings")}>
          View privacy settings
        </Button>
      </section>
    </div>
  );
}
