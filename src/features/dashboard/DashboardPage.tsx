import { useMemo, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  Clock,
  Layers,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import { getRouteMeta } from "@/app/routes";
import { BrandLogo } from "@/components/common/BrandLogo";
import { EmptyState } from "@/components/common/EmptyState";
import { FileDropZone } from "@/components/common/FileDropZone";
import { MODULE_ICONS } from "@/components/common/ModuleIcon";
import { PrivacyBadge } from "@/components/common/PrivacyBadge";
import { RecentActionsStrip } from "@/components/common/RecentActionsStrip";
import { SelectedFileCard } from "@/components/common/SelectedFileCard";
import { SmartTip } from "@/components/common/SmartTip";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { searchActions } from "@/data/actionCatalog";
import { PRIMARY_MODULES, UTILITY_MODULES } from "@/data/moduleIdentity";
import { useFileSelection } from "@/hooks/useFileSelection";
import { useAppState, useJobs } from "@/stores/appStore";
import { useSettings } from "@/stores/settingsStore";
import { formatRelativeTime } from "@/utils/format";
import { SPRING_QUICK } from "@/utils/motion";

export function DashboardPage() {
  const {
    navigate,
    openOnboarding,
    selectedFiles,
    removeSelectedFile,
    clearSelectedFiles,
    recentTools,
    favourites,
    activity,
  } = useAppState();
  const { activeJobs, jobHistory, cancelJob } = useJobs();

  const {
    isPicking,
    isDragOver,
    statusMessage,
    errorMessage,
    pickFiles,
    handleBrowserFiles,
    setDragOver,
  } = useFileSelection();

  const { settings, updateSettings } = useSettings();
  const [taskQuery, setTaskQuery] = useState("");

  const matchingActions = useMemo(() => searchActions(taskQuery), [taskQuery]);

  return (
    <div className="mx-auto max-w-6xl space-y-7">

      {/* Hero / Branding header with restrained dual blue/violet ambient lighting */}
      <section className="fk-hero-surface flex flex-col justify-between gap-4 rounded-2xl border border-border-default p-6 sm:flex-row sm:items-center">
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
                v0.9.0 · Local Engine
              </Badge>
            </div>
            <p className="mt-1 max-w-2xl text-sm text-text-secondary">
              Simple on the surface. Powerful underneath. Drop any file or search in plain English — everything runs privately on your device.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Interface mode"
            className="inline-flex rounded-xl border border-border-default bg-inset p-0.5 text-xs"
          >
            {(["beginner", "advanced"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={settings.uiMode === mode}
                onClick={() => void updateSettings({ uiMode: mode })}
                className={
                  settings.uiMode === mode
                    ? "rounded-lg bg-surface px-2.5 py-1 font-medium text-text-primary shadow-sm"
                    : "rounded-lg px-2.5 py-1 text-text-muted transition-colors hover:text-text-primary"
                }
              >
                {mode === "beginner" ? "Beginner" : "Advanced"}
              </button>
            ))}
          </div>
          <PrivacyBadge />
        </div>
      </section>

      {/* Dismissible beginner tip */}
      <SmartTip
        id="dashboard-shortcuts-intro"
        title="Quick ways to get around"
        action={
          <Button variant="ghost" size="sm" onClick={() => navigate("help")}>
            Help Centre (F1)
          </Button>
        }
      >
        Drop any file anywhere on the window, press{" "}
        <kbd className="rounded border border-border-default bg-surface px-1 font-mono text-[10px]">Ctrl+O</kbd>{" "}
        to pick files, or{" "}
        <kbd className="rounded border border-border-default bg-surface px-1 font-mono text-[10px]">Ctrl+K</kbd>{" "}
        to jump to any tool.
      </SmartTip>

      {/* Primary 7 Module Cards (above the fold, shared with Sidebar) */}
      <section aria-labelledby="categories-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="categories-heading" className="text-sm font-semibold text-text-primary">
              Toolkits
            </h2>
            <p className="text-xs text-text-secondary">
              Choose a workspace to process files privately on your device.
            </p>
          </div>
          <span className="text-xs text-text-muted">7 core modules · 3 utilities</span>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {PRIMARY_MODULES.map((mod) => {
            const Icon = MODULE_ICONS[mod.id];
            const pinned = favourites.includes(mod.id);
            return (
              <motion.button
                key={mod.id}
                type="button"
                onClick={() => navigate(mod.id)}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.985 }}
                transition={SPRING_QUICK}
                style={
                  {
                    "--card-soft": mod.softVar,
                    "--card-border": mod.borderVar,
                  } as React.CSSProperties
                }
                className="fk-module-card group flex h-full flex-col justify-between rounded-2xl border border-border-default bg-surface/95 p-4 text-left shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <div className="relative z-[1]">
                  <div className="flex w-full items-start justify-between gap-3">
                    <div
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-transform duration-150 group-hover:scale-105"
                      style={{
                        backgroundColor: mod.softVar,
                        borderColor: mod.borderVar,
                        color: mod.accentVar,
                        boxShadow: `inset 0 1px 0 var(--glass-specular), 0 6px 18px ${mod.softVar}`,
                      }}
                    >
                      <Icon
                        className="h-5 w-5"
                        role="img"
                        aria-label={mod.iconLabel}
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      {pinned && (
                        <Star
                          className="h-3.5 w-3.5 fill-warning text-warning"
                          aria-label="Favourited"
                        />
                      )}
                      <ArrowUpRight
                        className="h-4 w-4 text-text-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-text-primary"
                        aria-hidden="true"
                      />
                    </div>
                  </div>

                  <div className="mt-3.5 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-[10px] font-semibold uppercase tracking-wider"
                        style={{ color: mod.accentVar }}
                      >
                        {mod.category}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold tracking-tight text-text-primary">
                      {mod.name}
                    </h3>
                    <p className="line-clamp-2 text-xs leading-relaxed text-text-secondary">
                      {mod.description}
                    </p>
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>

        {/* Secondary Utilities Strip */}
        <div className="grid gap-3 sm:grid-cols-3">
          {UTILITY_MODULES.map((mod) => {
            const Icon = MODULE_ICONS[mod.id];
            const pinned = favourites.includes(mod.id);
            return (
              <motion.button
                key={mod.id}
                type="button"
                onClick={() => navigate(mod.id)}
                whileTap={{ scale: 0.985 }}
                transition={SPRING_QUICK}
                className="group flex items-start gap-3 rounded-xl border border-border-subtle bg-inset/60 p-3 text-left transition-colors duration-150 hover:border-border-default hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <div
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border"
                  style={{
                    backgroundColor: mod.softVar,
                    borderColor: mod.borderVar,
                    color: mod.accentVar,
                  }}
                >
                  <Icon className="h-4 w-4" role="img" aria-label={mod.iconLabel} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <h3 className="truncate text-xs font-semibold text-text-primary">
                      {mod.name}
                    </h3>
                    {mod.planned && (
                      <Badge variant="neutral" className="text-[9px]">
                        Planned
                      </Badge>
                    )}
                    {pinned && (
                      <Star
                        className="h-3 w-3 shrink-0 fill-warning text-warning"
                        aria-label="Favourited"
                      />
                    )}
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-text-secondary">
                    {mod.description}
                  </p>
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* Task-oriented universal action search */}
      <section data-walkthrough="task-search" aria-labelledby="task-search-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="task-search-heading" className="flex items-center gap-2 text-sm font-semibold text-text-primary">
            <Sparkles className="h-4 w-4 text-accent" aria-hidden="true" />
            What would you like to do today?
          </h2>
          <div className="flex items-center gap-1.5">
            <Button variant="ghost" size="sm" onClick={() => navigate("help")}>
              Help Centre
            </Button>
            <Button variant="ghost" size="sm" onClick={openOnboarding}>
              Quick tour
            </Button>
          </div>
        </div>

        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-text-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={taskQuery}
            onChange={(e) => setTaskQuery(e.target.value)}
            placeholder='Try "compress a PDF", "convert image to WebP", "unzip", or "make a QR code"…'
            aria-label="Search tasks in plain English"
            className="h-11 w-full rounded-xl border border-border-default bg-surface/95 pr-4 pl-10 text-sm text-text-primary shadow-sm placeholder:text-text-muted focus:border-accent focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent"
          />
        </div>

        {matchingActions.length === 0 ? (
          <EmptyState
            compact
            icon={Search}
            title="No matching tools found."
            description={`Nothing matched "${taskQuery}". Try simpler words like PDF, image, ZIP, video, QR, or duplicate.`}
            action={
              <Button variant="primary" size="sm" onClick={() => setTaskQuery("")}>
                Clear search
              </Button>
            }
            secondaryAction={
              <Button variant="secondary" size="sm" onClick={() => navigate("help")}>
                Search Help Centre
              </Button>
            }
          />
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {matchingActions.slice(0, 6).map((action) => (
              <button
                key={action.id}
                type="button"
                onClick={() => navigate(action.toolkitId)}
                className="group flex flex-col justify-between rounded-xl border border-border-subtle bg-surface/90 p-3.5 text-left transition-colors hover:border-accent/40 hover:bg-surface-hover"
              >
                <div className="flex w-full items-start justify-between gap-2">
                  <span className="text-xs font-semibold text-text-primary">{action.label}</span>
                  <ArrowUpRight
                    className="h-3.5 w-3.5 shrink-0 text-text-muted transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-1 text-[11px] leading-snug text-text-secondary">
                  {action.description}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px]">
                  <Badge variant="accent">{action.toolkitLabel}</Badge>
                  <span className="text-text-muted">{action.formats}</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Unified multi-file import workspace */}
      <section data-walkthrough="file-import" aria-labelledby="intake-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="intake-heading" className="text-sm font-semibold text-text-primary">
              Unified file import
            </h2>
            <p className="text-xs text-text-secondary">
              Select or drop multiple files to inspect metadata, verify signatures, and see
              relevant toolkits. Press <kbd className="rounded border border-border-default bg-surface px-1 py-0 font-mono text-[10px]">Ctrl+K</kbd> to jump anywhere.
            </p>
          </div>
          {selectedFiles.length > 0 && (
            <Button variant="ghost" size="sm" onClick={clearSelectedFiles}>
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear selection ({selectedFiles.length})
            </Button>
          )}
        </div>

        <FileDropZone
          isPicking={isPicking}
          isDragOver={isDragOver}
          statusMessage={statusMessage}
          errorMessage={errorMessage}
          onPickNative={() => void pickFiles()}
          onBrowserFiles={handleBrowserFiles}
          onDragOverChange={setDragOver}
        />

        {selectedFiles.length > 0 && (
          <ul className="space-y-2" aria-label="Selected files">
            {selectedFiles.map((file) => (
              <li key={file.id}>
                <SelectedFileCard
                  file={file}
                  onRemove={removeSelectedFile}
                  onOpenToolkit={(toolkitId) => navigate(toolkitId)}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Compact Repeat Actions derived from local history */}
      <RecentActionsStrip />

      {/* Live Processing Queue Summary */}
      <section aria-labelledby="queue-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 id="queue-heading" className="text-sm font-semibold text-text-primary">
            Processing queue
          </h2>
          <span className="font-mono text-xs text-text-muted">
            {activeJobs.length} active · {jobHistory.length} recorded
          </span>
        </div>

        {activeJobs.length === 0 ? (
          <Card>
            <CardContent className="flex items-center justify-between gap-4 p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border-default bg-inset text-text-muted">
                  <Layers className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-medium text-text-primary">Queue is idle</p>
                  <p className="text-xs text-text-secondary">
                    9 local toolkits are ready. Active jobs keep running while you switch pages — open Queue in the top bar anytime.
                  </p>
                </div>
              </div>
              {jobHistory.length > 0 && (
                <Button variant="ghost" size="sm" onClick={() => navigate("recent")}>
                  View history
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {activeJobs.map((job) => (
              <Card key={job.jobId}>
                <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-medium text-text-primary">
                        {job.operation}
                      </p>
                      <Badge variant="violet" className="text-[10px]">
                        {job.status}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-text-secondary">
                      {job.currentStage} ({job.filesProcessed}/{job.totalFiles})
                    </p>
                    {job.progressPercent !== null && (
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-inset">
                        <div
                          className="h-full rounded-full transition-all duration-150 [background-image:var(--primary-gradient)]"
                          style={{ width: `${Math.min(100, Math.max(0, job.progressPercent))}%` }}
                        />
                      </div>
                    )}
                  </div>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => void cancelJob(job.jobId)}
                  >
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    Cancel
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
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
              description="Toolkits you visit will appear here for quick access across sessions."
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
              description="Import files or run workspace actions to see local session history."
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

      {/* Privacy guarantee strip */}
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
