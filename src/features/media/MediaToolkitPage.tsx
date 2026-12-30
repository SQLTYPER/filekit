import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Film,
  FolderOpen,
  Info,
  Music2,
  Scissors,
  Star,
  Subtitles,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { openOutputDirectoryPicker, revealInExplorer } from "@/services/fileService";
import {
  mediaEngineStatus,
  mediaProbe,
  pickAudioFiles,
  pickVideoFiles,
} from "@/services/mediaService";
import { isNativeRuntime } from "@/services/native";
import { useAppState } from "@/stores/appStore";
import { useSettings } from "@/stores/settingsStore";
import type { MediaEngineStatus, MediaProbeInfo } from "@/types/media";
import type { OverwritePolicy } from "@/types/processing";
import { cn } from "@/utils/cn";
import { formatBytes } from "@/utils/format";
import { AudioSuiteTab } from "./components/AudioTabs";
import {
  SubtitlesTab,
  VideoConvertCompressTab,
  VideoEditToolsTab,
} from "./components/VideoTabs";

type MediaTab = "video-convert" | "video-edit" | "subtitles" | "audio" | "inspector";

const TABS: { id: MediaTab; label: string; icon: typeof Film }[] = [
  { id: "video-convert", label: "Video Convert & Compress", icon: Film },
  { id: "video-edit", label: "Video Edit / Split / GIF", icon: Scissors },
  { id: "subtitles", label: "Subtitles", icon: Subtitles },
  { id: "audio", label: "Audio Suite", icon: Music2 },
  { id: "inspector", label: "Media Inspector", icon: Info },
];

export function MediaToolkitPage() {
  const { isFavourite, toggleFavourite, recordActivity } = useAppState();
  const { settings } = useSettings();
  const native = isNativeRuntime();
  const pinned = isFavourite("media");

  const [tab, setTab] = useState<MediaTab>("video-convert");
  const [engine, setEngine] = useState<MediaEngineStatus | null>(null);
  const [outputDir, setOutputDir] = useState(settings.defaultOutputDirectory ?? "");
  const [overwritePolicy, setOverwritePolicy] = useState<OverwritePolicy>(
    settings.confirmBeforeOverwrite ? "rename" : "overwrite"
  );
  const [inspected, setInspected] = useState<MediaProbeInfo | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastPath, setLastPath] = useState<string | null>(null);

  const refreshEngine = useCallback(() => {
    if (!native) return;
    mediaEngineStatus()
      .then(setEngine)
      .catch(() => {});
  }, [native]);

  useEffect(() => {
    refreshEngine();
  }, [refreshEngine]);

  const handleSuccess = (msg: string, reveal?: string) => {
    setErrorMsg(null);
    setStatusMsg(msg);
    setLastPath(reveal ?? null);
  };

  const handleError = (msg: string) => {
    setStatusMsg(null);
    setErrorMsg(msg);
    setLastPath(null);
  };

  const handleRecord = (label: string, detail: string) => {
    recordActivity({ label, detail, kind: "job" });
  };

  const ensureOutputDir = async (): Promise<string | null> => {
    if (outputDir) return outputDir;
    const picked = await openOutputDirectoryPicker();
    if (picked.directory) {
      setOutputDir(picked.directory);
      return picked.directory;
    }
    if (picked.error) handleError(picked.error);
    return null;
  };

  const handleInspect = async (kind: "video" | "audio") => {
    const picked = kind === "video" ? await pickVideoFiles(false) : await pickAudioFiles(false);
    if (!picked[0]) return;
    try {
      const info = await mediaProbe(picked[0]);
      setInspected(info);
      handleSuccess(`Probed ${info.fileName}.`);
    } catch (err) {
      handleError(String(err));
    }
  };

  const shared = {
    native,
    engine,
    outputDir,
    overwritePolicy,
    onEnsureOutputDir: ensureOutputDir,
    onSuccess: handleSuccess,
    onError: handleError,
    onRecord: handleRecord,
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Audio & Video Toolkit"
        description="Local media conversion, compression, trimming, merging, subtitles, and FFprobe inspection via your installed FFmpeg binaries."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {engine && (
              <Badge variant={engine.ffmpegFound && engine.ffprobeFound ? "success" : "warning"}>
                {engine.ffmpegFound && engine.ffprobeFound ? "FFmpeg + FFprobe ready" : "Engine missing"}
              </Badge>
            )}
            <Button
              variant={pinned ? "secondary" : "ghost"}
              size="sm"
              onClick={() => toggleFavourite("media")}
              aria-pressed={pinned}
            >
              <Star className={cn("h-3.5 w-3.5", pinned && "fill-accent text-accent")} />
              {pinned ? "Favourited" : "Favourite"}
            </Button>
          </div>
        }
      />

      {engine && (!engine.ffmpegFound || !engine.ffprobeFound) && (
        <div className="flex items-start gap-2.5 rounded-xl border border-warning/40 bg-warning-soft px-4 py-3 text-xs text-warning">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">FFmpeg / FFprobe not found</p>
            <p className="mt-0.5 text-text-secondary">
              Configure local executable paths in Settings → External Media Engine (FileKit never bundles or downloads GPL binaries automatically).
            </p>
          </div>
        </div>
      )}

      {/* Output destination bar */}
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <Button size="sm" variant="secondary" onClick={() => void ensureOutputDir()} disabled={!native}>
              <FolderOpen className="h-3.5 w-3.5" />
              Output folder
            </Button>
            <span className="truncate font-mono text-[11px] text-text-muted">
              {outputDir || "Choose output folder when saving"}
            </span>
          </div>
          <label className="flex items-center gap-2 text-text-secondary">
            <span>Collisions:</span>
            <select
              value={overwritePolicy}
              onChange={(e) => setOverwritePolicy(e.target.value as OverwritePolicy)}
              className="rounded border border-border-subtle bg-inset px-2 py-1 text-xs"
            >
              <option value="rename">Auto-rename (safe)</option>
              <option value="fail">Stop on conflict</option>
              <option value="overwrite">Overwrite existing</option>
            </select>
          </label>
        </CardContent>
      </Card>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Audio & Video Toolkit sections">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => {
              setTab(id);
              setStatusMsg(null);
              setErrorMsg(null);
            }}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
              tab === id
                ? "border-accent/50 bg-accent-soft text-accent"
                : "border-border-subtle bg-surface text-text-secondary hover:text-text-primary"
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {(statusMsg || errorMsg) && (
        <div
          className={
            errorMsg
              ? "flex items-center justify-between gap-3 rounded-lg border border-danger/40 bg-danger-soft px-3.5 py-2.5 text-xs text-danger"
              : "flex items-center justify-between gap-3 rounded-lg border border-success/40 bg-success-soft px-3.5 py-2.5 text-xs text-success"
          }
        >
          <span className="min-w-0 truncate">{errorMsg ?? statusMsg}</span>
          {!errorMsg && lastPath && (
            <Button size="sm" variant="secondary" onClick={() => void revealInExplorer(lastPath)}>
              Reveal
            </Button>
          )}
        </div>
      )}

      {tab === "video-convert" && <VideoConvertCompressTab {...shared} />}
      {tab === "video-edit" && <VideoEditToolsTab {...shared} />}
      {tab === "subtitles" && <SubtitlesTab {...shared} />}
      {tab === "audio" && <AudioSuiteTab {...shared} />}

      {tab === "inspector" && (
        <div className="space-y-4">
          <Card>
            <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div>
                <p className="text-sm font-medium text-text-primary">FFprobe Media Inspector</p>
                <p className="text-xs text-text-muted">
                  Displays real streams, codecs, bitrates, resolution, frame rate, sample rate, subtitles, attachments, and tags.
                </p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" onClick={() => void handleInspect("audio")} disabled={!native || !engine?.ffprobeFound}>
                  Inspect Audio
                </Button>
                <Button size="sm" onClick={() => void handleInspect("video")} disabled={!native || !engine?.ffprobeFound}>
                  Inspect Video
                </Button>
              </div>
            </CardContent>
          </Card>

          {inspected && (
            <Card>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-2">
                <div>
                  <h3 className="text-sm font-medium text-text-primary">{inspected.fileName}</h3>
                  <p className="font-mono text-[11px] text-text-muted">{inspected.containerFormat}</p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="accent">{formatBytes(inspected.fileSizeBytes)}</Badge>
                  {inspected.durationSecs !== null && (
                    <Badge variant="neutral">{inspected.durationSecs.toFixed(2)}s</Badge>
                  )}
                  <Badge variant="neutral">{inspected.streamCount} streams</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                {inspected.videoStreams.map((v) => (
                  <div key={v.index} className="rounded border border-border-subtle bg-inset p-2.5">
                    <p className="font-medium text-text-primary">
                      Video #{v.index}: {v.codecName} {v.width && v.height ? `· ${v.width}×${v.height}` : ""}{" "}
                      {v.frameRate ? `· ${v.frameRate} fps` : ""} {v.displayAspectRatio ? `· ${v.displayAspectRatio}` : ""}
                    </p>
                  </div>
                ))}
                {inspected.audioStreams.map((a) => (
                  <div key={a.index} className="rounded border border-border-subtle bg-inset p-2.5">
                    <p className="font-medium text-text-primary">
                      Audio #{a.index}: {a.codecName} {a.sampleRate ? `· ${a.sampleRate} Hz` : ""}{" "}
                      {a.channels ? `· ${a.channels} ch` : ""} {a.channelLayout ? `(${a.channelLayout})` : ""}
                    </p>
                  </div>
                ))}
                {inspected.tags.length > 0 && (
                  <div className="rounded border border-border-subtle bg-inset p-2.5">
                    <p className="mb-1 font-medium text-text-primary">Metadata Tags</p>
                    <dl className="grid gap-1 font-mono text-[11px] sm:grid-cols-2">
                      {inspected.tags.map(([k, v]) => (
                        <div key={k} className="truncate">
                          <dt className="inline text-text-muted">{k}: </dt>
                          <dd className="inline text-text-secondary">{v}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
