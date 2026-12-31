import { Suspense, lazy, useCallback, useEffect, useState } from "react";
import {
  Bookmark,
  BookOpen,
  CheckCircle2,
  Cpu,
  FolderOpen,
  HardDrive,
  Info,
  Keyboard,
  Lock,
  Monitor,
  Moon,
  RotateCcw,
  ShieldCheck,
  Sun,
  Trash2,
} from "lucide-react";
import { HelpTip } from "@/components/common/HelpTip";
import { PageHeader } from "@/components/common/PageHeader";
import { ShortcutTable } from "@/components/common/ShortcutTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { useTheme } from "@/hooks/useTheme";
import { openOutputDirectoryPicker } from "@/services/fileService";
import { mediaEngineStatus, mediaSetEnginePaths, pickExecutable } from "@/services/mediaService";
import { getAppInfo, getOptionalDependencies, isNativeRuntime } from "@/services/native";
import type { MediaEngineStatus } from "@/types/media";
import {
  cleanupTempStorage,
  getTempStorageInfo,
  setAutoCleanOnExit,
} from "@/services/storageService";
import { useAppState } from "@/stores/appStore";
import { useSettings } from "@/stores/settingsStore";
import { ACCENT_CHOICES, type ThemePreference } from "@/types/settings";

const PresetManagerModal = lazy(() =>
  import("@/components/common/PresetManagerModal").then((m) => ({ default: m.PresetManagerModal }))
);
import type { AppInfo, ExternalEngineStatus, TempStorageInfo } from "@/types/storage";
import { cn } from "@/utils/cn";
import { formatBytes, formatDateTime } from "@/utils/format";

const THEME_OPTIONS: readonly {
  id: ThemePreference;
  label: string;
  description: string;
  icon: typeof Sun;
}[] = [
  { id: "dark", label: "Dark", description: "Premium Graphite", icon: Moon },
  { id: "light", label: "Light", description: "Clean studio slate", icon: Sun },
  { id: "system", label: "System", description: "Match Windows theme", icon: Monitor },
];

export function SettingsPage() {
  const { settings, isSaving, error: settingsError, updateSettings, resetSettings } = useSettings();
  const { theme, systemScheme, setTheme } = useTheme();
  const { recordActivity, navigate, openOnboarding } = useAppState();
  const native = isNativeRuntime();

  const [appInfo, setAppInfo] = useState<AppInfo | null>(null);
  const [dependencies, setDependencies] = useState<ExternalEngineStatus[]>([]);
  const [tempInfo, setTempInfo] = useState<TempStorageInfo | null>(null);
  const [storageFeedback, setStorageFeedback] = useState<string | null>(null);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [isCleaning, setIsCleaning] = useState(false);
  const [dirFeedback, setDirFeedback] = useState<string | null>(null);
  const [mediaStatus, setMediaStatus] = useState<MediaEngineStatus | null>(null);
  const [mediaFeedback, setMediaFeedback] = useState<string | null>(null);
  const [presetsOpen, setPresetsOpen] = useState(false);

  const refreshStorage = useCallback(async () => {
    try {
      const info = await getTempStorageInfo();
      setTempInfo(info);
      setStorageError(null);
    } catch (err) {
      setStorageError(
        err instanceof Error ? err.message : "Could not inspect temporary storage."
      );
    }
  }, []);

  useEffect(() => {
    void getAppInfo().then(setAppInfo);
    void getOptionalDependencies().then(setDependencies);
    if (native) {
      void mediaEngineStatus().then(setMediaStatus).catch(() => {});
    }
    void refreshStorage();
  }, [native, refreshStorage]);

  // Keep the Rust window-exit cleanup flag synchronized with persisted user preference.
  useEffect(() => {
    void setAutoCleanOnExit(settings.autoCleanTempOnExit);
  }, [settings.autoCleanTempOnExit]);

  const handleChooseOutputDirectory = async () => {
    setDirFeedback(null);
    const result = await openOutputDirectoryPicker();
    if (result.cancelled) {
      setDirFeedback("Folder selection cancelled.");
      return;
    }
    if (result.error) {
      setDirFeedback(result.error);
      return;
    }
    if (result.directory) {
      await updateSettings({ defaultOutputDirectory: result.directory });
      setDirFeedback("Default output folder updated.");
    }
  };

  const handleCleanupTemp = async () => {
    setIsCleaning(true);
    setStorageFeedback(null);
    setStorageError(null);
    try {
      const result = await cleanupTempStorage();
      await refreshStorage();
      const message =
        result.removedEntries === 0
          ? "Temporary storage is already clean."
          : `Removed ${result.removedEntries} item${result.removedEntries === 1 ? "" : "s"} (${formatBytes(result.reclaimedBytes)} reclaimed).`;
      setStorageFeedback(message);
      recordActivity({
        label: "Cleaned temporary storage",
        detail: message,
        kind: "storage",
      });
    } catch (err) {
      setStorageError(
        err instanceof Error ? err.message : "Failed to clean temporary storage."
      );
    } finally {
      setIsCleaning(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {presetsOpen && (
        <Suspense fallback={null}>
          <PresetManagerModal open={presetsOpen} onClose={() => setPresetsOpen(false)} />
        </Suspense>
      )}
      <PageHeader
        title="Settings"
        description="Preferences are saved locally on this device and never synchronized to any cloud service."
        actions={
          <div className="flex items-center gap-2">
            {isSaving && (
              <span className="text-xs text-text-muted" role="status">
                Saving…
              </span>
            )}
            <Button variant="secondary" size="sm" onClick={() => void resetSettings()}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset defaults
            </Button>
          </div>
        }
      />

      {settingsError && (
        <p
          role="alert"
          className="rounded-lg border border-danger/30 bg-danger-soft px-4 py-2.5 text-xs text-danger"
        >
          {settingsError}
        </p>
      )}

      {/* Interface Mode & Welcome Guide */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-text-primary">Interface Mode</h2>
              <p className="text-xs text-text-secondary">
                Choose clean recommended defaults or full technical controls. Nothing is ever removed.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => navigate("help")}>
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                Help Centre
              </Button>
              <Button variant="secondary" size="sm" onClick={openOnboarding}>
                Replay welcome guide
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={settings.dismissedTips.length === 0}
                onClick={() => void updateSettings({ dismissedTips: [] })}
              >
                Reset dismissed tips ({settings.dismissedTips.length})
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "beginner" as const, label: "Beginner (guided defaults)" },
                { id: "advanced" as const, label: "Advanced (detailed controls)" },
                { id: "power" as const, label: "Power User (shortcuts & presets)" },
              ] as const
            ).map((mode) => (
              <Button
                key={mode.id}
                size="sm"
                variant={settings.uiMode === mode.id ? "primary" : "secondary"}
                onClick={() => void updateSettings({ uiMode: mode.id })}
              >
                {mode.label}
              </Button>
            ))}
          </div>

          <Separator />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1.5">
              <p className="font-medium text-text-primary">Accent colour</p>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Accent colour">
                {ACCENT_CHOICES.map((opt) => {
                  const selected = settings.accentChoice === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      aria-label={opt.label}
                      title={opt.label}
                      onClick={() => void updateSettings({ accentChoice: opt.id })}
                      className={cn(
                        "h-7 w-7 rounded-full border-2 transition-transform hover:scale-110",
                        selected ? "border-text-primary ring-2 ring-accent/40" : "border-transparent"
                      )}
                      style={{ backgroundColor: opt.swatch }}
                    />
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="font-medium text-text-primary">Workspace density</p>
              <div className="inline-flex rounded-lg border border-border-default bg-inset p-0.5">
                {(["comfortable", "compact"] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={settings.density === d}
                    onClick={() => void updateSettings({ density: d })}
                    className={cn(
                      "rounded-md px-2.5 py-1 capitalize transition-colors",
                      settings.density === d
                        ? "bg-surface font-medium text-text-primary shadow-sm"
                        : "text-text-muted hover:text-text-primary"
                    )}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => setPresetsOpen(true)}>
                <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                Manage workflow presets
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  void updateSettings({
                    dashboardHiddenSections: [],
                    dashboardModuleOrder: [],
                  })
                }
              >
                Reset dashboard layout
              </Button>
            </div>
            <span className="inline-flex items-center gap-1 text-text-muted">
              Key terms: <HelpTip term="Lossless" /> <HelpTip term="Metadata" /> <HelpTip term="DPI" /> <HelpTip term="Bitrate" />
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Appearance */}
      <Card>
        <CardHeader>
          <h2 className="text-base font-semibold text-text-primary">Appearance</h2>
          <p className="text-xs text-text-secondary">
            Choose how FileKit renders across Windows light and dark modes.
          </p>
        </CardHeader>
        <CardContent>
          <div
            role="radiogroup"
            aria-label="Theme preference"
            className="grid gap-3 sm:grid-cols-3"
          >
            {THEME_OPTIONS.map((option) => {
              const Icon = option.icon;
              const selected = theme === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setTheme(option.id)}
                  className={cn(
                    "flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition-all duration-150",
                    selected
                      ? "border-accent bg-accent-soft shadow-sm"
                      : "border-border-default bg-inset/50 hover:border-border-strong hover:bg-surface-hover"
                  )}
                >
                  <div className="flex w-full items-center justify-between">
                    <Icon
                      className={cn("h-4 w-4", selected ? "text-accent" : "text-text-muted")}
                      aria-hidden="true"
                    />
                    {selected && (
                      <CheckCircle2 className="h-4 w-4 text-accent" aria-hidden="true" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-text-primary">
                      {option.label}
                      {option.id === "system" && (
                        <span className="ml-1.5 text-xs font-normal text-text-muted">
                          ({systemScheme})
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 text-xs text-text-secondary">{option.description}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* General preferences */}
      <Card>
        <CardHeader>
          <h2 className="text-base font-semibold text-text-primary">General</h2>
          <p className="text-xs text-text-secondary">
            Safe defaults for workspace navigation and future file outputs.
          </p>
        </CardHeader>
        <CardContent className="space-y-1">
          <Switch
            id="setting-remember-route"
            label="Remember last visited section"
            description="Reopen the section you were viewing when FileKit starts."
            checked={settings.rememberLastRoute}
            onCheckedChange={(checked) => void updateSettings({ rememberLastRoute: checked })}
          />
          <Separator />
          <Switch
            id="setting-confirm-overwrite"
            label="Always confirm before overwriting files"
            description="Rust processing commands will refuse silent overwrites and use safe confirmation or renaming."
            checked={settings.confirmBeforeOverwrite}
            onCheckedChange={(checked) => void updateSettings({ confirmBeforeOverwrite: checked })}
          />
          <Separator />
          <Switch
            id="setting-auto-clean"
            label="Clean temporary workspace on exit"
            description="Controls whether the Rust backend clears FileKit-managed temporary files when the main window closes."
            checked={settings.autoCleanTempOnExit}
            onCheckedChange={(checked) => {
              void setAutoCleanOnExit(checked);
              void updateSettings({ autoCleanTempOnExit: checked });
            }}
          />
          <Separator />

          <div className="flex flex-col justify-between gap-3 pt-3 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <p className="text-sm font-medium text-text-primary">Default output folder</p>
              <p className="mt-0.5 truncate font-mono text-xs text-text-secondary">
                {settings.defaultOutputDirectory ?? "Ask every time (recommended)"}
              </p>
              {dirFeedback && (
                <p role="status" className="mt-1 text-xs text-accent">
                  {dirFeedback}
                </p>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {settings.defaultOutputDirectory && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    void updateSettings({ defaultOutputDirectory: null });
                    setDirFeedback("Reset to ask every time.");
                  }}
                >
                  Clear
                </Button>
              )}
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void handleChooseOutputDirectory()}
                disabled={!native}
              >
                <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                {native ? "Choose folder" : "Desktop only"}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Optional local engines */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-violet" aria-hidden="true" />
            <h2 className="text-base font-semibold text-text-primary">Optional local engines</h2>
          </div>
          <p className="text-xs text-text-secondary">
            Passive PATH check only. FileKit never downloads or bundles external executables without
            explicit review.
          </p>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {dependencies.map((dep) => (
            <div
              key={dep.name}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border-subtle bg-inset/60 px-3.5 py-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-text-primary">{dep.name}</p>
                <p className="text-xs text-text-secondary">{dep.purpose}</p>
              </div>
              <Badge variant={dep.detected ? "success" : "neutral"}>
                {dep.detected ? "Detected on PATH" : "Not detected (optional)"}
              </Badge>
            </div>
          ))}
          {native && (
            <div className="space-y-2 rounded-lg border border-border-subtle bg-inset/60 p-3.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-medium text-text-primary">External Media Engine (FFmpeg / FFprobe)</p>
                  <p className="text-text-secondary">
                    {mediaStatus?.ffmpegVersion ?? "Not detected — configure custom paths to local binaries."}
                  </p>
                  {mediaStatus?.ffmpegLicenseNote && (
                    <p className="mt-0.5 text-[11px] text-text-muted">{mediaStatus.ffmpegLicenseNote}</p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      void pickExecutable("Select ffmpeg.exe").then((ff) => {
                        if (!ff) return;
                        void mediaSetEnginePaths(ff, mediaStatus?.ffprobePath ?? null)
                          .then((next) => {
                            setMediaStatus(next);
                            setMediaFeedback("Validated and saved FFmpeg executable path.");
                          })
                          .catch((err) => setMediaFeedback(String(err)));
                      });
                    }}
                  >
                    Set ffmpeg.exe
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      void pickExecutable("Select ffprobe.exe").then((fp) => {
                        if (!fp) return;
                        void mediaSetEnginePaths(mediaStatus?.ffmpegPath ?? null, fp)
                          .then((next) => {
                            setMediaStatus(next);
                            setMediaFeedback("Validated and saved FFprobe executable path.");
                          })
                          .catch((err) => setMediaFeedback(String(err)));
                      });
                    }}
                  >
                    Set ffprobe.exe
                  </Button>
                </div>
              </div>
              {mediaFeedback && <p className="text-[11px] text-accent">{mediaFeedback}</p>}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Privacy model */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-text-primary">Privacy</h2>
              <p className="text-xs text-text-secondary">
                Built around least-privilege permissions and local-only execution.
              </p>
            </div>
            <Badge variant="success">
              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
              Verified local policy
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-border-subtle bg-inset/60 p-3.5">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-text-primary">
              <Lock className="h-3.5 w-3.5 text-success" aria-hidden="true" />
              Local-first processing
            </div>
            <p className="text-xs leading-relaxed text-text-secondary">
              No accounts, cloud storage, remote APIs, analytics, or telemetry. Processing executes
              directly in Rust on your machine.
            </p>
          </div>
          <div className="rounded-lg border border-border-subtle bg-inset/60 p-3.5">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-text-primary">
              <ShieldCheck className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              Explicit file access
            </div>
            <p className="text-xs leading-relaxed text-text-secondary">
              FileKit never scans folders automatically. Files are inspected only after explicit
              selection, validated strictly in Rust.
            </p>
          </div>
          <div className="rounded-lg border border-border-subtle bg-inset/60 p-3.5">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-text-primary">
              <HardDrive className="h-3.5 w-3.5 text-violet" aria-hidden="true" />
              Isolated temp files
            </div>
            <p className="text-xs leading-relaxed text-text-secondary">
              Temporary workspaces live strictly inside FileKit&apos;s app data folder with
              symlink-safe cleanup that never touches user files.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Storage */}
      <Card>
        <CardHeader>
          <h2 className="text-base font-semibold text-text-primary">Storage</h2>
          <p className="text-xs text-text-secondary">
            Application-managed temporary storage only. Cleanup never removes your personal files.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-border-subtle bg-inset/60 p-3">
              <p className="text-[11px] font-medium text-text-muted uppercase">Used space</p>
              <p className="mt-1 font-mono text-lg font-semibold text-text-primary">
                {tempInfo ? formatBytes(tempInfo.totalBytes) : "—"}
              </p>
            </div>
            <div className="rounded-lg border border-border-subtle bg-inset/60 p-3">
              <p className="text-[11px] font-medium text-text-muted uppercase">Temp files</p>
              <p className="mt-1 font-mono text-lg font-semibold text-text-primary">
                {tempInfo ? tempInfo.fileCount : "—"}
              </p>
            </div>
            <div className="rounded-lg border border-border-subtle bg-inset/60 p-3">
              <p className="text-[11px] font-medium text-text-muted uppercase">Last cleaned</p>
              <p className="mt-1 text-xs font-medium text-text-primary">
                {tempInfo?.lastCleanedUnixMs
                  ? formatDateTime(tempInfo.lastCleanedUnixMs)
                  : "Not yet"}
              </p>
            </div>
          </div>

          {tempInfo?.directory && (
            <p className="truncate rounded-lg border border-border-subtle bg-inset px-3 py-2 font-mono text-[11px] text-text-muted">
              {tempInfo.directory}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              {storageFeedback && (
                <p role="status" className="text-xs text-success">
                  {storageFeedback}
                </p>
              )}
              {storageError && (
                <p role="alert" className="text-xs text-danger">
                  {storageError}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={() => void refreshStorage()}>
                Refresh
              </Button>
              <Button
                variant="danger"
                size="sm"
                disabled={isCleaning}
                onClick={() => void handleCleanupTemp()}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                {isCleaning ? "Cleaning…" : "Clean temporary files"}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Keyboard Shortcuts */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Keyboard className="h-4 w-4 text-accent" aria-hidden="true" />
              <div>
                <h2 className="text-base font-semibold text-text-primary">Keyboard Shortcuts</h2>
                <p className="text-xs text-text-secondary">
                  Synchronized directly with FileKit&apos;s active shortcut bindings on Windows.
                </p>
              </div>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate("help")}>
              Open Help Centre
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <ShortcutTable compact />
        </CardContent>
      </Card>

      {/* About */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Info className="h-4 w-4 text-accent" aria-hidden="true" />
            <h2 className="text-base font-semibold text-text-primary">About FileKit</h2>
          </div>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-border-subtle bg-inset/60 p-3">
              <dt className="text-text-muted">Version</dt>
              <dd className="mt-1 font-mono font-medium text-text-primary">
                v{appInfo?.version ?? "1.0.0"}
              </dd>
            </div>
            <div className="rounded-lg border border-border-subtle bg-inset/60 p-3">
              <dt className="text-text-muted">Runtime</dt>
              <dd className="mt-1 font-medium text-text-primary">Tauri 2 + Rust</dd>
            </div>
            <div className="rounded-lg border border-border-subtle bg-inset/60 p-3">
              <dt className="text-text-muted">Interface</dt>
              <dd className="mt-1 font-medium text-text-primary">React 19 + TypeScript</dd>
            </div>
            <div className="rounded-lg border border-border-subtle bg-inset/60 p-3">
              <dt className="text-text-muted">Platform</dt>
              <dd className="mt-1 font-mono font-medium text-text-primary">
                {appInfo ? `${appInfo.platform} (${appInfo.arch})` : "windows"}
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}
