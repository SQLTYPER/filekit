import { useState } from "react";
import { Film, FolderOpen, Image, Scissors, Subtitles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { VisualPresetCards } from "@/components/common/VisualPresetCards";
import { MEDIA_PRESETS } from "@/data/presets";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  mediaAddOrStripSubtitles,
  mediaCreateGif,
  mediaExtractFrame,
  mediaExtractSubtitle,
  mediaProbe,
  mediaReplaceAudioTrack,
  mediaVideoCompress,
  mediaVideoConvert,
  mediaVideoEdit,
  mediaVideoMerge,
  mediaVideoSplit,
  pickAudioFiles,
  pickSubtitleFile,
  pickVideoFiles,
} from "@/services/mediaService";
import type { MediaEngineStatus, MediaOutputReport, MediaProbeInfo } from "@/types/media";
import type { OverwritePolicy } from "@/types/processing";
import { formatBytes } from "@/utils/format";

export interface MediaTabProps {
  native: boolean;
  engine: MediaEngineStatus | null;
  outputDir: string;
  overwritePolicy: OverwritePolicy;
  onEnsureOutputDir: () => Promise<string | null>;
  onSuccess: (msg: string, revealPath?: string) => void;
  onError: (msg: string) => void;
  onRecord: (label: string, detail: string) => void;
}

const VIDEO_FORMATS = ["mp4", "mkv", "mov", "avi", "webm", "gif", "mpeg", "ts", "3gp"];

export function VideoConvertCompressTab({
  native,
  engine,
  outputDir,
  overwritePolicy,
  onEnsureOutputDir,
  onSuccess,
  onError,
  onRecord,
}: MediaTabProps) {
  const [paths, setPaths] = useState<string[]>([]);
  const [format, setFormat] = useState("mp4");
  const [videoCodec, setVideoCodec] = useState("libx264");
  const [audioCodec, setAudioCodec] = useState("aac");
  const [crf, setCrf] = useState(23);
  const [maxHeight, setMaxHeight] = useState("");
  const [fps, setFps] = useState("");
  const [audioKbps, setAudioKbps] = useState(128);
  const [preserveMeta, setPreserveMeta] = useState(true);
  const [preset, setPreset] = useState<"high" | "balanced" | "small">("balanced");
  const [reports, setReports] = useState<MediaOutputReport[]>([]);
  const [busy, setBusy] = useState(false);

  const handlePick = async () => {
    const picked = await pickVideoFiles(true);
    if (picked.length > 0) {
      setPaths(picked);
      setReports([]);
    }
  };

  const handleConvert = async () => {
    if (paths.length === 0) return;
    const dir = outputDir || (await onEnsureOutputDir());
    if (!dir) return;
    setBusy(true);
    const out: MediaOutputReport[] = [];
    let firstErr: string | null = null;
    try {
      for (const p of paths) {
        const stem = p.split(/[\\/]/).pop()?.replace(/\.[^.]+$/, "") ?? "video";
        try {
          const rep = await mediaVideoConvert({
            inputPath: p,
            outputDir: dir,
            outputName: `${stem}.${format}`,
            options: {
              format,
              videoCodec: format === "gif" ? null : videoCodec,
              audioCodec: format === "gif" ? null : audioCodec,
              width: null,
              height: maxHeight ? Number(maxHeight) : null,
              fps: fps ? Number(fps) : null,
              crf,
              videoBitrateKbps: null,
              audioBitrateKbps: audioKbps,
              preserveMetadata: preserveMeta,
            },
            overwritePolicy,
          });
          out.push(rep);
        } catch (err) {
          firstErr = firstErr ?? String(err);
        }
      }
      setReports(out);
      if (out.length > 0) {
        onSuccess(`Converted ${out.length}/${paths.length} video(s) to .${format}.`, out[0].outputPath);
        onRecord("Video Convert", `${out.length} file(s) → .${format}`);
      } else if (firstErr) {
        onError(firstErr);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCompress = async () => {
    if (paths.length === 0) return;
    const dir = outputDir || (await onEnsureOutputDir());
    if (!dir) return;
    setBusy(true);
    const out: MediaOutputReport[] = [];
    let firstErr: string | null = null;
    try {
      for (const p of paths) {
        const stem = p.split(/[\\/]/).pop()?.replace(/\.[^.]+$/, "") ?? "video";
        try {
          const rep = await mediaVideoCompress({
            inputPath: p,
            outputDir: dir,
            outputName: `${stem}-${preset}.mp4`,
            preset,
            maxHeight: maxHeight ? Number(maxHeight) : null,
            overwritePolicy,
          });
          out.push(rep);
        } catch (err) {
          firstErr = firstErr ?? String(err);
        }
      }
      setReports(out);
      if (out.length > 0) {
        onSuccess(`Compressed ${out.length}/${paths.length} video(s) (${preset}).`, out[0].outputPath);
        onRecord("Video Compress", `${out.length} file(s) (${preset})`);
      } else if (firstErr) {
        onError(firstErr);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <div className="flex items-center gap-2">
            <Film className="h-4 w-4 text-accent" />
            <h3 className="text-sm font-medium text-text-primary">Video Converter</h3>
          </div>
          <Button size="sm" variant="secondary" onClick={handlePick} disabled={!native || busy}>
            <FolderOpen className="h-3.5 w-3.5" />
            Select Video(s)
          </Button>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          {paths.length > 0 && (
            <p className="text-text-secondary">
              {paths.length} file(s) queued: {paths.map((p) => p.split(/[\\/]/).pop()).join(", ")}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <label className="space-y-1">
              <span className="text-text-muted">Container</span>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value)}
                className="w-full rounded border border-border-subtle bg-inset px-2 py-1.5"
              >
                {VIDEO_FORMATS.map((f) => (
                  <option key={f} value={f}>.{f.toUpperCase()}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-text-muted">Video codec</span>
              <select
                value={videoCodec}
                onChange={(e) => setVideoCodec(e.target.value)}
                className="w-full rounded border border-border-subtle bg-inset px-2 py-1.5"
              >
                {(engine?.availableVideoEncoders.length
                  ? engine.availableVideoEncoders
                  : ["libx264", "libx265", "libvpx-vp9", "mpeg4"]
                ).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-text-muted">Audio codec</span>
              <select
                value={audioCodec}
                onChange={(e) => setAudioCodec(e.target.value)}
                className="w-full rounded border border-border-subtle bg-inset px-2 py-1.5"
              >
                {(engine?.availableAudioEncoders.length
                  ? engine.availableAudioEncoders
                  : ["aac", "libopus", "libmp3lame"]
                ).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-text-muted">CRF (lower=better)</span>
              <input
                type="number"
                min={0}
                max={51}
                value={crf}
                onChange={(e) => setCrf(Number(e.target.value))}
                className="w-full rounded border border-border-subtle bg-inset px-2 py-1.5"
              />
            </label>
            <label className="space-y-1">
              <span className="text-text-muted">Max height (px)</span>
              <input
                type="number"
                placeholder="Original"
                value={maxHeight}
                onChange={(e) => setMaxHeight(e.target.value)}
                className="w-full rounded border border-border-subtle bg-inset px-2 py-1.5"
              />
            </label>
            <label className="space-y-1">
              <span className="text-text-muted">FPS</span>
              <input
                type="number"
                placeholder="Original"
                value={fps}
                onChange={(e) => setFps(e.target.value)}
                className="w-full rounded border border-border-subtle bg-inset px-2 py-1.5"
              />
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-1.5 text-text-secondary">
              <span className="text-text-muted">Audio kbps:</span>
              <input
                type="number"
                value={audioKbps}
                onChange={(e) => setAudioKbps(Number(e.target.value) || 128)}
                className="w-20 rounded border border-border-subtle bg-inset px-2 py-1"
              />
            </label>
            <label className="flex items-center gap-1.5 text-text-secondary">
              <input
                type="checkbox"
                checked={preserveMeta}
                onChange={(e) => setPreserveMeta(e.target.checked)}
              />
              Preserve metadata
            </label>
          </div>
          <Button size="sm" onClick={handleConvert} disabled={!native || busy || paths.length === 0 || !engine?.ffmpegFound}>
            {busy ? "Processing..." : `Convert ${paths.length || ""} Video(s)`}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <h3 className="text-sm font-medium text-text-primary">Quick Compression Presets</h3>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          <p className="text-text-muted">
            Uses H.264/AAC into MP4. Compression ratio depends on source codec and motion; if an output is larger, FileKit reports it honestly.
          </p>
          <VisualPresetCards
            ariaLabel="Video compression presets"
            value={
              preset === "high" ? "best" : preset === "small" ? "smaller" : "recommended"
            }
            onSelect={(presetId) => {
              const found = MEDIA_PRESETS.find((mp) => mp.id === presetId);
              if (found) setPreset(found.params.preset);
            }}
            items={MEDIA_PRESETS.map((mp) => ({
              id: mp.id,
              label: mp.label,
              description: mp.description,
              summary: `CRF ${mp.params.crf} · ${mp.params.audioKbps} kbps AAC`,
              recommended: mp.recommended,
            }))}
          />
          <Button size="sm" onClick={handleCompress} disabled={!native || busy || paths.length === 0 || !engine?.ffmpegFound}>
            Compress Selected ({preset})
          </Button>
          {reports.length > 0 && (
            <div className="space-y-1.5 border-t border-border-subtle pt-3">
              {reports.map((r) => (
                <div key={r.outputPath} className="rounded border border-border-subtle bg-inset p-2 text-[11px]">
                  <p className="truncate font-mono text-text-primary">{r.outputPath.split(/[\\/]/).pop()}</p>
                  <p className="text-text-muted">
                    {formatBytes(r.inputBytes)} → {formatBytes(r.outputBytes)} ({r.sizeChangePercent > 0 ? "+" : ""}
                    {r.sizeChangePercent}%) {r.note ? `· ${r.note}` : ""}
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function VideoEditToolsTab({
  native,
  engine,
  outputDir,
  overwritePolicy,
  onEnsureOutputDir,
  onSuccess,
  onError,
  onRecord,
}: MediaTabProps) {
  const [videoPath, setVideoPath] = useState<string | null>(null);
  const [mergePaths, setMergePaths] = useState<string[]>([]);
  const [startSecs, setStartSecs] = useState("");
  const [endSecs, setEndSecs] = useState("");
  const [rotateDeg, setRotateDeg] = useState<string>("");
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [cropAspect, setCropAspect] = useState("");
  const [speed, setSpeed] = useState("1");
  const [removeAudio, setRemoveAudio] = useState(false);
  const [splitSecs, setSplitSecs] = useState(10);
  const [reencodeMerge, setReencodeMerge] = useState(true);
  const [frameTs, setFrameTs] = useState(1);
  const [gifDur, setGifDur] = useState(3);
  const [gifWidth, setGifWidth] = useState(480);
  const [gifFps, setGifFps] = useState(12);
  const [busy, setBusy] = useState(false);

  const pickOne = async () => {
    const p = await pickVideoFiles(false);
    if (p[0]) setVideoPath(p[0]);
  };

  const handleEdit = async () => {
    if (!videoPath) return;
    const dir = outputDir || (await onEnsureOutputDir());
    if (!dir) return;
    const stem = videoPath.split(/[\\/]/).pop()?.replace(/\.[^.]+$/, "") ?? "video";
    setBusy(true);
    try {
      const rep = await mediaVideoEdit({
        inputPath: videoPath,
        outputDir: dir,
        outputName: `${stem}-edited.mp4`,
        options: {
          startSecs: startSecs ? Number(startSecs) : null,
          endSecs: endSecs ? Number(endSecs) : null,
          rotateDegrees: rotateDeg ? Number(rotateDeg) : null,
          flipH,
          flipV,
          width: null,
          height: null,
          cropAspect: cropAspect || null,
          speed: Number(speed) || 1,
          removeAudio,
        },
        overwritePolicy,
      });
      onSuccess(`Edited video (${formatBytes(rep.outputBytes)}).`, rep.outputPath);
      onRecord("Video Edit", `${stem}-edited.mp4`);
    } catch (err) {
      onError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSplit = async () => {
    if (!videoPath) return;
    const dir = outputDir || (await onEnsureOutputDir());
    if (!dir) return;
    setBusy(true);
    try {
      const parts = await mediaVideoSplit({ inputPath: videoPath, outputDir: dir, segmentSecs: splitSecs, overwritePolicy });
      onSuccess(`Split video into ${parts.length} segment(s).`, parts[0]);
      onRecord("Video Split", `${parts.length} parts`);
    } catch (err) {
      onError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleMerge = async () => {
    const picked = await pickVideoFiles(true);
    if (picked.length < 2) return;
    setMergePaths(picked);
    const dir = outputDir || (await onEnsureOutputDir());
    if (!dir) return;
    setBusy(true);
    try {
      const rep = await mediaVideoMerge({
        inputPaths: picked,
        outputDir: dir,
        outputName: "merged.mp4",
        reencode: reencodeMerge,
        overwritePolicy,
      });
      onSuccess(`Merged ${picked.length} videos (${formatBytes(rep.outputBytes)}).`, rep.outputPath);
      onRecord("Video Merge", `${picked.length} clips`);
    } catch (err) {
      onError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleFrame = async () => {
    if (!videoPath) return;
    const dir = outputDir || (await onEnsureOutputDir());
    if (!dir) return;
    const stem = videoPath.split(/[\\/]/).pop()?.replace(/\.[^.]+$/, "") ?? "frame";
    setBusy(true);
    try {
      const out = await mediaExtractFrame({
        inputPath: videoPath,
        outputDir: dir,
        outputName: `${stem}-${frameTs}s.png`,
        timestampSecs: frameTs,
        overwritePolicy,
      });
      onSuccess("Extracted PNG frame.", out);
      onRecord("Extract Frame", `${stem}-${frameTs}s.png`);
    } catch (err) {
      onError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleGif = async () => {
    if (!videoPath) return;
    const dir = outputDir || (await onEnsureOutputDir());
    if (!dir) return;
    const stem = videoPath.split(/[\\/]/).pop()?.replace(/\.[^.]+$/, "") ?? "clip";
    setBusy(true);
    try {
      const rep = await mediaCreateGif({
        inputPath: videoPath,
        outputDir: dir,
        outputName: `${stem}.gif`,
        startSecs: Number(startSecs) || 0,
        durationSecs: gifDur,
        width: gifWidth,
        fps: gifFps,
        overwritePolicy,
      });
      onSuccess(`Created palette-optimized GIF (${formatBytes(rep.outputBytes)}).`, rep.outputPath);
      onRecord("GIF Creator", `${stem}.gif`);
    } catch (err) {
      onError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleReplaceAudio = async () => {
    if (!videoPath) return;
    const audio = await pickAudioFiles(false);
    if (!audio[0]) return;
    const dir = outputDir || (await onEnsureOutputDir());
    if (!dir) return;
    const stem = videoPath.split(/[\\/]/).pop()?.replace(/\.[^.]+$/, "") ?? "video";
    setBusy(true);
    try {
      const out = await mediaReplaceAudioTrack({
        videoPath,
        audioPath: audio[0],
        outputDir: dir,
        outputName: `${stem}-new-audio.mp4`,
        overwritePolicy,
      });
      onSuccess("Replaced audio track successfully.", out);
      onRecord("Replace Audio Track", `${stem}-new-audio.mp4`);
    } catch (err) {
      onError(String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
          <span className="truncate font-mono text-text-secondary">
            {videoPath ?? "Select a video file to edit, split, extract frames, or create GIFs."}
          </span>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={handleMerge} disabled={!native || busy || !engine?.ffmpegFound}>
              Merge Videos {mergePaths.length ? `(${mergePaths.length})` : ""}
            </Button>
            <Button size="sm" onClick={pickOne} disabled={!native || busy}>
              <FolderOpen className="h-3.5 w-3.5" />
              Browse Video
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <Scissors className="h-4 w-4 text-accent" />
              <h3 className="text-sm font-medium text-text-primary">Trim, Rotate, Crop, Speed & Audio</h3>
            </div>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <input value={startSecs} onChange={(e) => setStartSecs(e.target.value)} placeholder="Start (sec)" className="rounded border border-border-subtle bg-inset px-2 py-1.5" />
              <input value={endSecs} onChange={(e) => setEndSecs(e.target.value)} placeholder="End (sec)" className="rounded border border-border-subtle bg-inset px-2 py-1.5" />
              <input value={speed} onChange={(e) => setSpeed(e.target.value)} placeholder="Speed (0.25-4)" className="rounded border border-border-subtle bg-inset px-2 py-1.5" />
              <select value={rotateDeg} onChange={(e) => setRotateDeg(e.target.value)} className="rounded border border-border-subtle bg-inset px-2 py-1.5">
                <option value="">No rotate</option>
                <option value="90">Rotate 90°</option>
                <option value="180">Rotate 180°</option>
                <option value="270">Rotate 270°</option>
              </select>
              <select value={cropAspect} onChange={(e) => setCropAspect(e.target.value)} className="rounded border border-border-subtle bg-inset px-2 py-1.5">
                <option value="">No crop</option>
                <option value="16:9">Crop 16:9</option>
                <option value="9:16">Crop 9:16</option>
                <option value="1:1">Crop 1:1</option>
                <option value="4:3">Crop 4:3</option>
              </select>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-text-secondary">
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={flipH} onChange={(e) => setFlipH(e.target.checked)} /> Flip H</label>
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={flipV} onChange={(e) => setFlipV(e.target.checked)} /> Flip V</label>
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={removeAudio} onChange={(e) => setRemoveAudio(e.target.checked)} /> Remove audio</label>
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={reencodeMerge} onChange={(e) => setReencodeMerge(e.target.checked)} /> Re-encode merge</label>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button size="sm" onClick={handleEdit} disabled={!videoPath || busy || !engine?.ffmpegFound}>Apply Edit</Button>
              <Button size="sm" variant="secondary" onClick={handleReplaceAudio} disabled={!videoPath || busy || !engine?.ffmpegFound}>Replace Audio Track</Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <Image className="h-4 w-4 text-accent" />
              <h3 className="text-sm font-medium text-text-primary">Split, Frame Snapshot & GIF Creator</h3>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-text-muted">Split every (sec):</span>
              <input type="number" min={1} value={splitSecs} onChange={(e) => setSplitSecs(Number(e.target.value) || 10)} className="w-20 rounded border border-border-subtle bg-inset px-2 py-1" />
              <Button size="sm" variant="secondary" onClick={handleSplit} disabled={!videoPath || busy || !engine?.ffmpegFound}>Split Video</Button>
            </div>
            <div className="flex flex-wrap items-center gap-2 border-t border-border-subtle pt-2.5">
              <span className="text-text-muted">Frame at (sec):</span>
              <input type="number" min={0} step={0.5} value={frameTs} onChange={(e) => setFrameTs(Number(e.target.value) || 0)} className="w-20 rounded border border-border-subtle bg-inset px-2 py-1" />
              <Button size="sm" variant="secondary" onClick={handleFrame} disabled={!videoPath || busy || !engine?.ffmpegFound}>Extract PNG</Button>
            </div>
            <div className="flex flex-wrap items-center gap-2 border-t border-border-subtle pt-2.5">
              <input type="number" min={0.5} max={60} value={gifDur} onChange={(e) => setGifDur(Number(e.target.value) || 3)} title="GIF duration (sec)" className="w-16 rounded border border-border-subtle bg-inset px-2 py-1" />
              <span className="text-text-muted">s</span>
              <input type="number" min={120} max={1280} value={gifWidth} onChange={(e) => setGifWidth(Number(e.target.value) || 480)} title="Width (px)" className="w-20 rounded border border-border-subtle bg-inset px-2 py-1" />
              <span className="text-text-muted">px</span>
              <input type="number" min={1} max={30} value={gifFps} onChange={(e) => setGifFps(Number(e.target.value) || 12)} title="FPS" className="w-16 rounded border border-border-subtle bg-inset px-2 py-1" />
              <span className="text-text-muted">fps</span>
              <Button size="sm" onClick={handleGif} disabled={!videoPath || busy || !engine?.ffmpegFound}>Create GIF</Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function SubtitlesTab({
  native,
  engine,
  outputDir,
  overwritePolicy,
  onEnsureOutputDir,
  onSuccess,
  onError,
  onRecord,
}: MediaTabProps) {
  const [info, setInfo] = useState<MediaProbeInfo | null>(null);
  const [busy, setBusy] = useState(false);

  const handleOpen = async () => {
    const picked = await pickVideoFiles(false);
    if (!picked[0]) return;
    setBusy(true);
    try {
      const p = await mediaProbe(picked[0]);
      setInfo(p);
      onSuccess(`Found ${p.subtitleStreams.length} subtitle stream(s).`);
    } catch (err) {
      onError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleExtract = async (streamIndex: number, ext: "srt" | "ass" | "vtt") => {
    if (!info) return;
    const dir = outputDir || (await onEnsureOutputDir());
    if (!dir) return;
    const stem = info.fileName.replace(/\.[^.]+$/, "");
    setBusy(true);
    try {
      const out = await mediaExtractSubtitle({
        inputPath: info.path,
        streamIndex,
        outputDir: dir,
        outputName: `${stem}-sub${streamIndex}.${ext}`,
        overwritePolicy,
      });
      onSuccess(`Extracted subtitle stream #${streamIndex} as .${ext}.`, out);
      onRecord("Extract Subtitle", `${stem}-sub${streamIndex}.${ext}`);
    } catch (err) {
      onError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleAddSub = async () => {
    if (!info) return;
    const sub = await pickSubtitleFile();
    if (!sub) return;
    const dir = outputDir || (await onEnsureOutputDir());
    if (!dir) return;
    const stem = info.fileName.replace(/\.[^.]+$/, "");
    setBusy(true);
    try {
      const out = await mediaAddOrStripSubtitles({
        inputPath: info.path,
        subtitleFile: sub,
        outputDir: dir,
        outputName: `${stem}-subbed.mkv`,
        overwritePolicy,
      });
      onSuccess("Muxed external subtitle into MKV container.", out);
      onRecord("Add Subtitle", `${stem}-subbed.mkv`);
    } catch (err) {
      onError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleStripSubs = async () => {
    if (!info) return;
    const dir = outputDir || (await onEnsureOutputDir());
    if (!dir) return;
    const stem = info.fileName.replace(/\.[^.]+$/, "");
    setBusy(true);
    try {
      const out = await mediaAddOrStripSubtitles({
        inputPath: info.path,
        subtitleFile: null,
        outputDir: dir,
        outputName: `${stem}-nosubs.mkv`,
        overwritePolicy,
      });
      onSuccess("Stripped subtitle streams cleanly.", out);
      onRecord("Remove Subtitles", `${stem}-nosubs.mkv`);
    } catch (err) {
      onError(String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-2">
        <div className="flex items-center gap-2">
          <Subtitles className="h-4 w-4 text-accent" />
          <h3 className="text-sm font-medium text-text-primary">Subtitle Streams</h3>
        </div>
        <div className="flex flex-wrap gap-2">
          {info && (
            <>
              <Button size="sm" variant="secondary" onClick={handleAddSub} disabled={busy || !engine?.ffmpegFound}>Add Subtitle (.srt/.ass)</Button>
              <Button size="sm" variant="secondary" onClick={handleStripSubs} disabled={busy || !engine?.ffmpegFound}>Strip Subtitles</Button>
            </>
          )}
          <Button size="sm" onClick={handleOpen} disabled={!native || busy || !engine?.ffprobeFound}>
            <FolderOpen className="h-3.5 w-3.5" />
            Inspect Video
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-2 text-xs">
        {!info ? (
          <p className="text-text-muted">Inspect a video container to list embedded subtitle tracks, extract SRT/ASS/VTT, mux external subtitles, or strip streams.</p>
        ) : info.subtitleStreams.length === 0 ? (
          <p className="text-text-muted">No embedded subtitle streams in {info.fileName}.</p>
        ) : (
          info.subtitleStreams.map((s) => (
            <div key={s.index} className="flex flex-wrap items-center justify-between gap-2 rounded border border-border-subtle bg-inset px-3 py-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="accent">#{s.index}</Badge>
                <span className="font-mono">{s.codecName}</span>
                <Badge variant="neutral">{s.language ?? "und"}</Badge>
                {s.title && <span className="text-text-secondary">{s.title}</span>}
              </div>
              <div className="flex gap-1.5">
                <Button size="sm" variant="secondary" onClick={() => handleExtract(s.index, "srt")} disabled={busy}>SRT</Button>
                <Button size="sm" variant="secondary" onClick={() => handleExtract(s.index, "ass")} disabled={busy}>ASS</Button>
                <Button size="sm" variant="secondary" onClick={() => handleExtract(s.index, "vtt")} disabled={busy}>VTT</Button>
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
