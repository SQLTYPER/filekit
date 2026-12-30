import { useState } from "react";
import { FolderOpen, Music2, Sliders, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  mediaAudioConvert,
  mediaAudioEdit,
  mediaAudioMerge,
  mediaAudioSplit,
  mediaAudioUpdateMetadata,
  mediaProbe,
  pickAudioFiles,
  pickVideoFiles,
} from "@/services/mediaService";
import type { MediaOutputReport } from "@/types/media";
import { formatBytes } from "@/utils/format";
import type { MediaTabProps } from "./VideoTabs";

const AUDIO_FORMATS = ["mp3", "wav", "flac", "aac", "m4a", "ogg", "opus", "wma", "aiff"];

export function AudioSuiteTab({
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
  const [format, setFormat] = useState("mp3");
  const [sampleRate, setSampleRate] = useState("44100");
  const [channels, setChannels] = useState("");
  const [bitrateKbps, setBitrateKbps] = useState(192);
  const [preserveMeta, setPreserveMeta] = useState(true);
  const [reports, setReports] = useState<MediaOutputReport[]>([]);

  // Edit controls
  const [editPath, setEditPath] = useState<string | null>(null);
  const [startSecs, setStartSecs] = useState("");
  const [endSecs, setEndSecs] = useState("");
  const [volumeDb, setVolumeDb] = useState("0");
  const [fadeIn, setFadeIn] = useState("");
  const [fadeOut, setFadeOut] = useState("");
  const [speed, setSpeed] = useState("1");
  const [normalize, setNormalize] = useState(false);
  const [reverse, setReverse] = useState(false);
  const [removeSilence, setRemoveSilence] = useState(false);
  const [splitSecs, setSplitSecs] = useState(30);

  // Tags
  const [tagTitle, setTagTitle] = useState("");
  const [tagArtist, setTagArtist] = useState("");
  const [tagAlbum, setTagAlbum] = useState("");
  const [tagYear, setTagYear] = useState("");
  const [stripTags, setStripTags] = useState(false);
  const [busy, setBusy] = useState(false);

  const handlePickAudio = async () => {
    const picked = await pickAudioFiles(true);
    if (picked.length > 0) {
      setPaths(picked);
      setEditPath(picked[0]);
      setReports([]);
      try {
        const info = await mediaProbe(picked[0]);
        const find = (k: string) => info.tags.find(([tk]) => tk.toLowerCase() === k)?.[1] ?? "";
        setTagTitle(find("title"));
        setTagArtist(find("artist"));
        setTagAlbum(find("album"));
        setTagYear(find("date") || find("year"));
      } catch {
        // Leave tags editable if probe unavailable.
      }
    }
  };

  const handleExtractFromVideo = async () => {
    const picked = await pickVideoFiles(false);
    if (!picked[0]) return;
    setPaths(picked);
    setEditPath(picked[0]);
    onSuccess("Selected video — choose format (e.g. MP3/FLAC/WAV) and click Convert to extract audio.");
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
        const stem = p.split(/[\\/]/).pop()?.replace(/\.[^.]+$/, "") ?? "audio";
        try {
          const rep = await mediaAudioConvert({
            inputPath: p,
            outputDir: dir,
            outputName: `${stem}.${format}`,
            options: {
              format,
              codec: null,
              sampleRate: sampleRate ? Number(sampleRate) : null,
              channels: channels ? Number(channels) : null,
              bitrateKbps,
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
        onSuccess(`Converted ${out.length}/${paths.length} audio file(s) to .${format}.`, out[0].outputPath);
        onRecord("Audio Convert", `${out.length} file(s) → .${format}`);
      } else if (firstErr) {
        onError(firstErr);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleEdit = async () => {
    if (!editPath) return;
    const dir = outputDir || (await onEnsureOutputDir());
    if (!dir) return;
    const stem = editPath.split(/[\\/]/).pop()?.replace(/\.[^.]+$/, "") ?? "audio";
    setBusy(true);
    try {
      const rep = await mediaAudioEdit({
        inputPath: editPath,
        outputDir: dir,
        outputName: `${stem}-edited.${format}`,
        options: {
          startSecs: startSecs ? Number(startSecs) : null,
          endSecs: endSecs ? Number(endSecs) : null,
          normalizeLoudness: normalize,
          volumeDb: Number(volumeDb) || null,
          fadeInSecs: fadeIn ? Number(fadeIn) : null,
          fadeOutSecs: fadeOut ? Number(fadeOut) : null,
          speed: Number(speed) || 1,
          reverse,
          removeSilence,
          channels: channels ? Number(channels) : null,
        },
        overwritePolicy,
      });
      onSuccess(`Edited audio (${formatBytes(rep.outputBytes)}).`, rep.outputPath);
      onRecord("Audio Edit", `${stem}-edited.${format}`);
    } catch (err) {
      onError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleMerge = async () => {
    if (paths.length < 2) {
      onError("Select at least two audio files first.");
      return;
    }
    const dir = outputDir || (await onEnsureOutputDir());
    if (!dir) return;
    setBusy(true);
    try {
      const rep = await mediaAudioMerge({
        inputPaths: paths,
        outputDir: dir,
        outputName: `merged.${format}`,
        overwritePolicy,
      });
      onSuccess(`Merged ${paths.length} tracks (${formatBytes(rep.outputBytes)}).`, rep.outputPath);
      onRecord("Audio Merge", `${paths.length} tracks`);
    } catch (err) {
      onError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSplit = async () => {
    if (!editPath) return;
    const dir = outputDir || (await onEnsureOutputDir());
    if (!dir) return;
    setBusy(true);
    try {
      const parts = await mediaAudioSplit({
        inputPath: editPath,
        outputDir: dir,
        segmentSecs: splitSecs,
        overwritePolicy,
      });
      onSuccess(`Split audio into ${parts.length} segment(s).`, parts[0]);
      onRecord("Audio Split", `${parts.length} parts`);
    } catch (err) {
      onError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateTags = async () => {
    if (!editPath) return;
    const dir = outputDir || (await onEnsureOutputDir());
    if (!dir) return;
    const stem = editPath.split(/[\\/]/).pop()?.replace(/\.[^.]+$/, "") ?? "audio";
    const ext = editPath.split(".").pop()?.toLowerCase() ?? "mp3";
    setBusy(true);
    try {
      const out = await mediaAudioUpdateMetadata({
        inputPath: editPath,
        outputDir: dir,
        outputName: `${stem}-tagged.${ext}`,
        metadata: {
          title: tagTitle || null,
          artist: tagArtist || null,
          album: tagAlbum || null,
          year: tagYear || null,
          stripAllExisting: stripTags,
        },
        overwritePolicy,
      });
      onSuccess("Saved audio copy with updated tags.", out);
      onRecord("Audio Tags", `${stem}-tagged.${ext}`);
    } catch (err) {
      onError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const isLossless = ["wav", "flac", "aiff"].includes(format);

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
          <div className="min-w-0 flex-1 truncate font-mono text-text-secondary">
            {paths.length === 0 ? "Select audio file(s) — or extract directly from a video." : `${paths.length} selected: ${paths.map((p) => p.split(/[\\/]/).pop()).join(", ")}`}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={handleExtractFromVideo} disabled={!native || busy}>
              Extract from Video
            </Button>
            <Button size="sm" onClick={handlePickAudio} disabled={!native || busy}>
              <FolderOpen className="h-3.5 w-3.5" />
              Select Audio
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <Music2 className="h-4 w-4 text-accent" />
              <h3 className="text-sm font-medium text-text-primary">Convert / Compress</h3>
            </div>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-text-muted">Format</span>
                <select value={format} onChange={(e) => setFormat(e.target.value)} className="w-full rounded border border-border-subtle bg-inset px-2 py-1.5">
                  {AUDIO_FORMATS.map((f) => <option key={f} value={f}>.{f.toUpperCase()}</option>)}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-text-muted">Sample rate</span>
                <select value={sampleRate} onChange={(e) => setSampleRate(e.target.value)} className="w-full rounded border border-border-subtle bg-inset px-2 py-1.5">
                  <option value="">Original</option>
                  <option value="44100">44.1 kHz</option>
                  <option value="48000">48 kHz</option>
                  <option value="22050">22.05 kHz</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-text-muted">Channels</span>
                <select value={channels} onChange={(e) => setChannels(e.target.value)} className="w-full rounded border border-border-subtle bg-inset px-2 py-1.5">
                  <option value="">Original</option>
                  <option value="1">Mono (1 ch)</option>
                  <option value="2">Stereo (2 ch)</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-text-muted">Bitrate (kbps)</span>
                <input type="number" disabled={isLossless} value={bitrateKbps} onChange={(e) => setBitrateKbps(Number(e.target.value) || 192)} className="w-full rounded border border-border-subtle bg-inset px-2 py-1.5 disabled:opacity-50" />
              </label>
            </div>
            <p className="text-[11px] text-text-muted">
              {isLossless ? "Lossless encoding selected (bit-exact)." : "Lossy encoding selected (smaller file size)."}
            </p>
            <label className="flex items-center gap-1.5 text-text-secondary">
              <input type="checkbox" checked={preserveMeta} onChange={(e) => setPreserveMeta(e.target.checked)} />
              Preserve metadata
            </label>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={handleConvert} disabled={!native || busy || paths.length === 0 || !engine?.ffmpegFound}>Convert</Button>
              <Button size="sm" variant="secondary" onClick={handleMerge} disabled={!native || busy || paths.length < 2 || !engine?.ffmpegFound}>Merge ({paths.length})</Button>
            </div>
            {reports.length > 0 && (
              <div className="space-y-1 border-t border-border-subtle pt-2 text-[11px] text-text-muted">
                {reports.map((r) => (
                  <p key={r.outputPath}>
                    {formatBytes(r.inputBytes)} → {formatBytes(r.outputBytes)} ({r.sizeChangePercent > 0 ? "+" : ""}{r.sizeChangePercent}%)
                  </p>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-accent" />
              <h3 className="text-sm font-medium text-text-primary">Trim, Effects & Split</h3>
            </div>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <input value={startSecs} onChange={(e) => setStartSecs(e.target.value)} placeholder="Start (sec)" className="rounded border border-border-subtle bg-inset px-2 py-1" />
              <input value={endSecs} onChange={(e) => setEndSecs(e.target.value)} placeholder="End (sec)" className="rounded border border-border-subtle bg-inset px-2 py-1" />
              <input value={volumeDb} onChange={(e) => setVolumeDb(e.target.value)} placeholder="Volume dB" className="rounded border border-border-subtle bg-inset px-2 py-1" />
              <input value={speed} onChange={(e) => setSpeed(e.target.value)} placeholder="Speed (0.25-4)" className="rounded border border-border-subtle bg-inset px-2 py-1" />
              <input value={fadeIn} onChange={(e) => setFadeIn(e.target.value)} placeholder="Fade in (s)" className="rounded border border-border-subtle bg-inset px-2 py-1" />
              <input value={fadeOut} onChange={(e) => setFadeOut(e.target.value)} placeholder="Fade out (s)" className="rounded border border-border-subtle bg-inset px-2 py-1" />
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-text-secondary">
              <label className="flex items-center gap-1"><input type="checkbox" checked={normalize} onChange={(e) => setNormalize(e.target.checked)} /> Normalize</label>
              <label className="flex items-center gap-1"><input type="checkbox" checked={removeSilence} onChange={(e) => setRemoveSilence(e.target.checked)} /> Trim silence</label>
              <label className="flex items-center gap-1"><input type="checkbox" checked={reverse} onChange={(e) => setReverse(e.target.checked)} /> Reverse</label>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button size="sm" onClick={handleEdit} disabled={!editPath || busy || !engine?.ffmpegFound}>Apply Edit</Button>
              <input type="number" min={1} value={splitSecs} onChange={(e) => setSplitSecs(Number(e.target.value) || 30)} className="w-16 rounded border border-border-subtle bg-inset px-2 py-1" title="Split segment seconds" />
              <Button size="sm" variant="secondary" onClick={handleSplit} disabled={!editPath || busy || !engine?.ffmpegFound}>Split (s)</Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <Tag className="h-4 w-4 text-accent" />
              <h3 className="text-sm font-medium text-text-primary">Audio Metadata Tags</h3>
            </div>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            <input value={tagTitle} onChange={(e) => setTagTitle(e.target.value)} placeholder="Title" className="w-full rounded border border-border-subtle bg-inset px-2 py-1.5" />
            <input value={tagArtist} onChange={(e) => setTagArtist(e.target.value)} placeholder="Artist" className="w-full rounded border border-border-subtle bg-inset px-2 py-1.5" />
            <input value={tagAlbum} onChange={(e) => setTagAlbum(e.target.value)} placeholder="Album" className="w-full rounded border border-border-subtle bg-inset px-2 py-1.5" />
            <input value={tagYear} onChange={(e) => setTagYear(e.target.value)} placeholder="Year" className="w-full rounded border border-border-subtle bg-inset px-2 py-1.5" />
            <label className="flex items-center gap-1.5 text-text-secondary">
              <input type="checkbox" checked={stripTags} onChange={(e) => setStripTags(e.target.checked)} />
              Strip existing tags first
            </label>
            <Button size="sm" onClick={handleUpdateTags} disabled={!editPath || busy || !engine?.ffmpegFound}>
              Save Tagged Copy
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
