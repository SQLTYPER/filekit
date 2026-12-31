import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Columns2,
  ExternalLink,
  FilePlus2,
  Gauge,
  Grid2x2,
  Image as ImageIcon,
  Maximize2,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Stamp,
  Star,
  Tag,
  X,
} from "lucide-react";
import { ContextMenu, type ContextMenuState } from "@/components/common/ContextMenu";
import { ContextualToolbar } from "@/components/common/ContextualToolbar";
import { PageHeader } from "@/components/common/PageHeader";
import { VisualPresetCards } from "@/components/common/VisualPresetCards";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { IMAGE_QUALITY_PRESETS, IMAGE_RESIZE_PRESETS } from "@/data/presets";
import { useMultiSelect } from "@/hooks/useMultiSelect";
import { openOutputDirectoryPicker, revealInExplorer } from "@/services/fileService";
import {
  imgAddBorder,
  imgCompare,
  imgCompressBatch,
  imgConvertBatch,
  imgCreateContactSheet,
  imgCreateIco,
  imgEdit,
  imgExtractGifFrames,
  imgInspect,
  imgPreview,
  imgResizeBatch,
  imgStripMetadata,
  imgWatermarkImageBatch,
  imgWatermarkTextBatch,
  pickImages,
} from "@/services/imageService";
import { isNativeRuntime } from "@/services/native";
import { useAppState } from "@/stores/appStore";
import { useSettings } from "@/stores/settingsStore";
import type {
  ImageCompareReport,
  ImageInfo,
  ImageProcessReport,
  OutputImageFormat,
  ResizeMode,
  StripMetadataReport,
} from "@/types/image";
import type { OverwritePolicy } from "@/types/processing";
import { cn } from "@/utils/cn";
import { formatBytes } from "@/utils/format";

type ImgTab =
  | "convert"
  | "compress"
  | "resize"
  | "edit"
  | "watermark"
  | "metadata"
  | "compare"
  | "advanced";

const TABS: readonly { id: ImgTab; label: string; icon: typeof RefreshCw }[] = [
  { id: "convert", label: "Convert", icon: RefreshCw },
  { id: "compress", label: "Compress", icon: Gauge },
  { id: "resize", label: "Resize", icon: Maximize2 },
  { id: "edit", label: "Edit", icon: SlidersHorizontal },
  { id: "watermark", label: "Watermark", icon: Stamp },
  { id: "metadata", label: "Metadata", icon: Tag },
  { id: "compare", label: "Compare", icon: Columns2 },
  { id: "advanced", label: "Advanced", icon: Grid2x2 },
];

const FORMATS: OutputImageFormat[] = ["png", "jpg", "webp", "bmp", "tiff", "gif", "ico"];

function parentDirOf(path: string): string {
  const idx = Math.max(path.lastIndexOf("\\"), path.lastIndexOf("/"));
  return idx > 0 ? path.slice(0, idx) : "";
}

function stemOf(name: string): string {
  const idx = name.lastIndexOf(".");
  return idx > 0 ? name.slice(0, idx) : name;
}

export function ImageToolkitPage() {
  const { isFavourite, toggleFavourite, recordActivity } = useAppState();
  const { settings } = useSettings();
  const native = isNativeRuntime();
  const pinned = isFavourite("images");

  const [tab, setTab] = useState<ImgTab>("convert");
  const [imagePaths, setImagePaths] = useState<string[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dropIdx, setDropIdx] = useState<number | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const queueSelect = useMultiSelect(imagePaths);
  const [activeInfo, setActiveInfo] = useState<ImageInfo | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // Output controls
  const [outputDir, setOutputDir] = useState(settings.defaultOutputDirectory ?? "");
  const [overwritePolicy, setOverwritePolicy] = useState<OverwritePolicy>(
    settings.confirmBeforeOverwrite ? "rename" : "overwrite"
  );
  const [format, setFormat] = useState<OutputImageFormat>("png");
  const [quality, setQuality] = useState(86);
  const [preserveAnimation, setPreserveAnimation] = useState(true);

  // Status
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reports, setReports] = useState<ImageProcessReport[]>([]);
  const [stripReport, setStripReport] = useState<StripMetadataReport | null>(null);
  const [compareReport, setCompareReport] = useState<ImageCompareReport | null>(null);
  const [compareSecondPath, setCompareSecondPath] = useState<string | null>(null);
  const [compareSecondPreview, setCompareSecondPreview] = useState<string | null>(null);
  const [lastOutputPaths, setLastOutputPaths] = useState<string[]>([]);

  // Compress controls
  const [targetKb, setTargetKb] = useState<string>("");
  const [maxWidth, setMaxWidth] = useState<string>("");
  const [maxHeight, setMaxHeight] = useState<string>("");

  // Resize controls
  const [resizeByPercent, setResizeByPercent] = useState(false);
  const [resizeW, setResizeW] = useState("1280");
  const [resizeH, setResizeH] = useState("720");
  const [resizePercent, setResizePercent] = useState("50");
  const [resizeMode, setResizeMode] = useState<ResizeMode>("fit");
  const [keepAspect, setKeepAspect] = useState(true);
  const [preventUpscale, setPreventUpscale] = useState(true);

  // Edit controls
  const [cropX, setCropX] = useState("");
  const [cropY, setCropY] = useState("");
  const [cropW, setCropW] = useState("");
  const [cropH, setCropH] = useState("");
  const [rotateDeg, setRotateDeg] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [brightness, setBrightness] = useState(0);
  const [contrast, setContrast] = useState(0);
  const [saturation, setSaturation] = useState(0);
  const [exposure, setExposure] = useState(0);
  const [grayscale, setGrayscale] = useState(false);
  const [blurSigma, setBlurSigma] = useState(0);
  const [sharpenSigma, setSharpenSigma] = useState(0);

  // Watermark controls
  const [wmType, setWmType] = useState<"text" | "image">("text");
  const [wmText, setWmText] = useState("FILEKIT");
  const [wmFontSize, setWmFontSize] = useState(36);
  const [wmColor, setWmColor] = useState("#FFFFFF");
  const [wmOpacity, setWmOpacity] = useState(0.55);
  const [wmAngle, setWmAngle] = useState(0);
  const [wmPosition, setWmPosition] = useState("bottom_right");
  const [wmMargin, setWmMargin] = useState(20);
  const [wmImagePath, setWmImagePath] = useState("");
  const [wmScale, setWmScale] = useState(20);

  // Advanced controls
  const [icoSizes, setIcoSizes] = useState<number[]>([16, 32, 48, 64, 128, 256]);
  const [sheetCols, setSheetCols] = useState(3);
  const [sheetCellW, setSheetCellW] = useState(320);
  const [sheetCellH, setSheetCellH] = useState(240);
  const [sheetGap, setSheetGap] = useState(12);
  const [borderSize, setBorderSize] = useState(24);
  const [borderColor, setBorderColor] = useState("#151820");

  const activePath = imagePaths[activeIndex] ?? null;

  useEffect(() => {
    if (!activePath || !native) {
      setActiveInfo(null);
      setPreviewUrl(null);
      return;
    }
    let mounted = true;
    void imgInspect(activePath)
      .then((info) => {
        if (!mounted) return;
        setActiveInfo(info);
        if (!outputDir) {
          setOutputDir(settings.defaultOutputDirectory ?? parentDirOf(info.path));
        }
      })
      .catch((err) => {
        if (mounted) setErrorMsg(String(err));
      });
    void imgPreview(activePath, 680)
      .then((url) => {
        if (mounted) setPreviewUrl(url);
      })
      .catch(() => {
        if (mounted) setPreviewUrl(null);
      });
    return () => {
      mounted = false;
    };
  }, [activePath, native]);

  const liveCssFilter = useMemo(() => {
    const b = 1 + brightness / 100 + exposure * 0.35;
    const c = 1 + contrast / 100;
    const s = grayscale ? 0 : 1 + saturation / 100;
    return `brightness(${Math.max(0.1, b).toFixed(2)}) contrast(${Math.max(0.1, c).toFixed(2)}) saturate(${Math.max(0, s).toFixed(2)}) blur(${(blurSigma * 0.6).toFixed(1)}px)`;
  }, [brightness, contrast, saturation, exposure, grayscale, blurSigma]);

  const liveCssTransform = useMemo(() => {
    const sx = flipH ? -1 : 1;
    const sy = flipV ? -1 : 1;
    return `rotate(${rotateDeg}deg) scale(${sx}, ${sy})`;
  }, [rotateDeg, flipH, flipV]);

  const clearFeedback = () => {
    setStatusMsg(null);
    setErrorMsg(null);
    setReports([]);
    setStripReport(null);
    setLastOutputPaths([]);
  };

  const handleAddImages = async () => {
    clearFeedback();
    const picked = await pickImages(true);
    if (picked.length > 0) {
      setImagePaths((prev) => Array.from(new Set([...prev, ...picked])));
      setStatusMsg(`Added ${picked.length} image(s) to the workspace.`);
    }
  };

  const ensureOutDir = (): string => {
    if (!outputDir.trim()) throw new Error("Choose an output folder first.");
    return outputDir.trim();
  };

  const runBatch = async (label: string, fn: () => Promise<ImageProcessReport[] | ImageProcessReport | string[] | void>) => {
    clearFeedback();
    setBusy(true);
    try {
      const res = await fn();
      if (Array.isArray(res) && res.length > 0 && typeof res[0] === "string") {
        setLastOutputPaths(res as string[]);
        setStatusMsg(`${label} exported ${res.length} file(s).`);
      } else if (Array.isArray(res)) {
        const list = res as ImageProcessReport[];
        setReports(list);
        setLastOutputPaths(list.map((r) => r.outputPath));
        setStatusMsg(`${label} processed ${list.length} image(s).`);
        recordActivity({ label, detail: `${list.length} image(s) saved`, kind: "job" });
      } else if (res && typeof res === "object" && "outputPath" in res) {
        const single = res as ImageProcessReport;
        setReports([single]);
        setLastOutputPaths([single.outputPath]);
        setStatusMsg(`${label} completed.`);
        recordActivity({ label, detail: single.outputPath, kind: "job" });
      } else {
        setStatusMsg(`${label} completed.`);
      }
    } catch (err) {
      setErrorMsg(typeof err === "string" ? err : err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const toggleIcoSize = (sz: number) => {
    setIcoSizes((prev) =>
      prev.includes(sz) ? prev.filter((item) => item !== sz) : [...prev, sz].sort((a, b) => a - b)
    );
  };

  const resetEditControls = () => {
    setCropX("");
    setCropY("");
    setCropW("");
    setCropH("");
    setRotateDeg(0);
    setFlipH(false);
    setFlipV(false);
    setBrightness(0);
    setContrast(0);
    setSaturation(0);
    setExposure(0);
    setGrayscale(false);
    setBlurSigma(0);
    setSharpenSigma(0);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title="Image Toolkit"
        description="Local image conversion, compression, resizing, editing, watermarks, EXIF inspection, and comparison powered by pure Rust."
        actions={
          <>
            <Badge variant="success">
              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
              Pure Rust · Offline
            </Badge>
            <Button
              variant={pinned ? "subtle" : "secondary"}
              size="sm"
              aria-pressed={pinned}
              onClick={() => toggleFavourite("images")}
            >
              <Star className={cn("h-3.5 w-3.5", pinned && "fill-current")} aria-hidden="true" />
              {pinned ? "Favourited" : "Favourite"}
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={!native || busy}
              onClick={() => void handleAddImages()}
            >
              <FilePlus2 className="h-4 w-4" aria-hidden="true" />
              Add images
            </Button>
          </>
        }
      />

      {!native && (
        <div role="alert" className="rounded-xl border border-warning/30 bg-warning-soft px-4 py-3 text-xs text-warning">
          Image processing executes inside the native Tauri desktop app (`npm.cmd run tauri:dev`).
        </div>
      )}

      {/* Selected image queue (multi-select, drag-to-reorder, right-click menu & contextual toolbar) */}
      {imagePaths.length > 0 && (
        <div className="space-y-2.5">
          <ContextualToolbar
            count={queueSelect.selectedCount}
            noun="image"
            ariaLabel="Selected image actions"
            onClear={queueSelect.clear}
            actions={[
              {
                id: "img-tb-convert",
                label: "Convert",
                icon: RefreshCw,
                onClick: () => setTab("convert"),
              },
              {
                id: "img-tb-compress",
                label: "Compress",
                icon: Gauge,
                onClick: () => setTab("compress"),
              },
              {
                id: "img-tb-resize",
                label: "Resize",
                icon: Maximize2,
                onClick: () => setTab("resize"),
              },
              ...(queueSelect.selectedCount === 1
                ? [
                    {
                      id: "img-tb-edit",
                      label: "Edit",
                      icon: SlidersHorizontal,
                      onClick: () => setTab("edit"),
                    },
                    {
                      id: "img-tb-meta",
                      label: "Metadata",
                      icon: Tag,
                      onClick: () => setTab("metadata"),
                    },
                  ]
                : []),
              {
                id: "img-tb-remove",
                label: "Remove",
                icon: X,
                variant: "danger",
                onClick: () => {
                  setImagePaths((prev) => prev.filter((p) => !queueSelect.selected.has(p)));
                  queueSelect.clear();
                  setActiveIndex(0);
                },
              },
            ]}
          />
          <Card>
            <CardContent className="flex flex-wrap items-center gap-2 p-3">
              {imagePaths.map((p, idx) => {
                const name = p.split(/[\\/]/).pop() ?? p;
                const isActive = idx === activeIndex;
                const isMulti = queueSelect.isSelected(p);
                const isDropTarget = dropIdx === idx && dragIdx !== null && dragIdx !== idx;
                return (
                  <div
                    key={p}
                    draggable
                    onDragStart={() => setDragIdx(idx)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (dropIdx !== idx) setDropIdx(idx);
                    }}
                    onDragLeave={() => {
                      if (dropIdx === idx) setDropIdx(null);
                    }}
                    onDrop={() => {
                      if (dragIdx !== null && dragIdx !== idx) {
                        setImagePaths((prev) => {
                          const next = [...prev];
                          const [moved] = next.splice(dragIdx, 1);
                          next.splice(idx, 0, moved);
                          return next;
                        });
                        setActiveIndex(idx);
                      }
                      setDragIdx(null);
                      setDropIdx(null);
                    }}
                    onDragEnd={() => {
                      setDragIdx(null);
                      setDropIdx(null);
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      setActiveIndex(idx);
                      setContextMenu({
                        x: e.clientX,
                        y: e.clientY,
                        items: [
                          { id: "ctx-convert", label: "Convert image", icon: RefreshCw, onSelect: () => setTab("convert") },
                          { id: "ctx-compress", label: "Compress image", icon: Gauge, onSelect: () => setTab("compress") },
                          { id: "ctx-resize", label: "Resize image", icon: Maximize2, onSelect: () => setTab("resize") },
                          { id: "ctx-edit", label: "Edit / Crop", icon: SlidersHorizontal, onSelect: () => setTab("edit") },
                          { id: "ctx-meta", label: "Inspect Metadata", icon: Tag, onSelect: () => setTab("metadata") },
                          {
                            id: "ctx-remove",
                            label: "Remove from queue",
                            icon: X,
                            danger: true,
                            onSelect: () => {
                              setImagePaths((prev) => prev.filter((_, i) => i !== idx));
                              setActiveIndex(0);
                            },
                          },
                        ],
                      });
                    }}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs transition-all",
                      isMulti || isActive
                        ? "border-accent bg-accent-soft text-text-primary"
                        : "border-border-default bg-inset text-text-secondary hover:border-border-strong",
                      dragIdx === idx && "opacity-55",
                      isDropTarget && "border-l-4 border-l-accent"
                    )}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        setActiveIndex(idx);
                        queueSelect.handleClick(p, {
                          shiftKey: e.shiftKey,
                          ctrlKey: e.ctrlKey,
                          metaKey: e.metaKey,
                        });
                      }}
                      className="max-w-[180px] truncate font-medium"
                    >
                      {name}
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${name}`}
                      onClick={() => {
                        setImagePaths((prev) => prev.filter((_, i) => i !== idx));
                        queueSelect.clear();
                        setActiveIndex(0);
                      }}
                      className="text-text-muted hover:text-danger"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
              <Button
                variant="ghost"
                size="sm"
                onClick={queueSelect.selectAll}
              >
                Select all
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setImagePaths([]);
                  queueSelect.clear();
                  setActiveIndex(0);
                }}
              >
                Clear all
              </Button>
            </CardContent>
          </Card>
          <ContextMenu menu={contextMenu} onClose={() => setContextMenu(null)} />
        </div>
      )}

      {/* Status & Error */}
      {statusMsg && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-success/30 bg-success-soft px-4 py-3 text-xs text-success"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {statusMsg}
          </span>
          {lastOutputPaths.length > 0 && (
            <Button variant="secondary" size="sm" onClick={() => void revealInExplorer(lastOutputPaths[0])}>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              Reveal in Explorer
            </Button>
          )}
        </div>
      )}
      {errorMsg && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-xs text-danger">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Tab Navigation */}
      <div
        data-walkthrough="image-tabs"
        role="tablist"
        aria-label="Image operations"
        className="flex flex-wrap gap-1.5 rounded-xl border border-border-subtle bg-sidebar/70 p-1.5"
      >
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.id)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                active
                  ? "bg-surface text-text-primary shadow-sm"
                  : "text-text-secondary hover:bg-surface-hover hover:text-text-primary"
              )}
            >
              <Icon className={cn("h-3.5 w-3.5", active && "text-accent")} aria-hidden="true" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Shared Output Controls */}
      {tab !== "compare" && (
        <div className="grid gap-3 rounded-xl border border-border-default bg-inset/60 p-4 md:grid-cols-12">
          <div className="md:col-span-5">
            <label className="mb-1 block text-[11px] font-medium text-text-muted uppercase">
              Output folder
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={outputDir}
                onChange={(e) => setOutputDir(e.target.value)}
                placeholder="Choose destination folder…"
                className="h-9 min-w-0 flex-1 rounded-lg border border-border-default bg-surface px-3 font-mono text-xs text-text-primary"
              />
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void openOutputDirectoryPicker().then((r) => r.directory && setOutputDir(r.directory))}
              >
                Browse
              </Button>
            </div>
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-[11px] font-medium text-text-muted uppercase">
              Format
            </label>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as OutputImageFormat)}
              className="h-9 w-full rounded-lg border border-border-default bg-surface px-2 text-xs text-text-primary uppercase"
            >
              {FORMATS.map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-[11px] font-medium text-text-muted uppercase">
              JPG Quality ({quality})
            </label>
            <input
              type="range"
              min={10}
              max={100}
              value={quality}
              onChange={(e) => setQuality(Number(e.target.value))}
              className="mt-2 w-full"
            />
          </div>
          <div className="md:col-span-3">
            <label className="mb-1 block text-[11px] font-medium text-text-muted uppercase">
              If file exists
            </label>
            <select
              value={overwritePolicy}
              onChange={(e) => setOverwritePolicy(e.target.value as OverwritePolicy)}
              className="h-9 w-full rounded-lg border border-border-default bg-surface px-2 text-xs text-text-primary"
            >
              <option value="rename">Auto-rename (safe)</option>
              <option value="fail">Stop &amp; warn</option>
              <option value="overwrite">Replace existing</option>
            </select>
          </div>
        </div>
      )}

      {/* Main Split Workspace: Controls + Active Preview/Inspector */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          {tab === "convert" && (
            <Card>
              <CardHeader>
                <h2 className="text-sm font-semibold text-text-primary">Batch Format Conversion</h2>
                <p className="text-xs text-text-secondary">
                  Converts {imagePaths.length} selected image(s) to {format.toUpperCase()}. Pure-Rust WebP writes lossless output; JPG/BMP flatten transparency onto white.
                </p>
              </CardHeader>
              <CardContent className="space-y-3">
                <label className="flex items-center gap-2 text-xs text-text-secondary">
                  <input
                    type="checkbox"
                    checked={preserveAnimation}
                    onChange={(e) => setPreserveAnimation(e.target.checked)}
                  />
                  Preserve animated GIF frames and timing (GIF → GIF)
                </label>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={busy || imagePaths.length === 0}
                  onClick={() =>
                    void runBatch("Convert images", () =>
                      imgConvertBatch({
                        inputPaths: imagePaths,
                        outputDir: ensureOutDir(),
                        format,
                        quality,
                        preserveAnimation,
                        overwritePolicy,
                      })
                    )
                  }
                >
                  Convert {imagePaths.length} image(s) to {format.toUpperCase()}
                </Button>
              </CardContent>
            </Card>
          )}

          {tab === "compress" && (
            <Card>
              <CardHeader>
                <h2 className="text-sm font-semibold text-text-primary">Compress Images</h2>
                <p className="text-xs text-text-secondary">
                  Optional target KB triggers binary-search quality tuning for lossy JPEG only. FileKit never reports a target as met unless actual output bytes satisfy it.
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                <VisualPresetCards
                  ariaLabel="Image quality presets"
                  value={
                    quality >= 92 ? "best" : quality <= 72 ? "smaller" : "recommended"
                  }
                  onSelect={(presetId) => {
                    const found = IMAGE_QUALITY_PRESETS.find((pr) => pr.id === presetId);
                    if (found) setQuality(found.params.quality);
                  }}
                  items={IMAGE_QUALITY_PRESETS.map((pr) => ({
                    id: pr.id,
                    label: pr.label,
                    description: pr.description,
                    summary: `Quality ${pr.params.quality}%`,
                    recommended: pr.recommended,
                  }))}
                />
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] text-text-muted">Target KB (optional)</label>
                    <input type="number" min={1} value={targetKb} onChange={(e) => setTargetKb(e.target.value)} placeholder="e.g. 200" className="h-9 w-full rounded-lg border border-border-default bg-inset px-2.5 text-xs text-text-primary" />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-text-muted">Max width</label>
                    <input type="number" min={1} value={maxWidth} onChange={(e) => setMaxWidth(e.target.value)} placeholder="Keep" className="h-9 w-full rounded-lg border border-border-default bg-inset px-2.5 text-xs text-text-primary" />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-text-muted">Max height</label>
                    <input type="number" min={1} value={maxHeight} onChange={(e) => setMaxHeight(e.target.value)} placeholder="Keep" className="h-9 w-full rounded-lg border border-border-default bg-inset px-2.5 text-xs text-text-primary" />
                  </div>
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={busy || imagePaths.length === 0}
                  onClick={() =>
                    void runBatch("Compress images", () =>
                      imgCompressBatch({
                        inputPaths: imagePaths,
                        outputDir: ensureOutDir(),
                        format,
                        quality,
                        targetBytes: targetKb ? Math.round(Number(targetKb) * 1024) : null,
                        maxWidth: maxWidth ? Number(maxWidth) : null,
                        maxHeight: maxHeight ? Number(maxHeight) : null,
                        overwritePolicy,
                      })
                    )
                  }
                >
                  Compress {imagePaths.length} image(s)
                </Button>
              </CardContent>
            </Card>
          )}

          {tab === "resize" && (
            <Card>
              <CardHeader>
                <h2 className="text-sm font-semibold text-text-primary">Batch Resize</h2>
              </CardHeader>
              <CardContent className="space-y-4">
                <VisualPresetCards
                  ariaLabel="Resize presets"
                  columns={4}
                  value={
                    resizeW === "1080" && resizeH === "1080"
                      ? "social"
                      : resizeW === "1600" && resizeH === "1200"
                        ? "web"
                        : resizeW === "1280" && resizeH === "960"
                          ? "email"
                          : "custom"
                  }
                  onSelect={(presetId) => {
                    const found = IMAGE_RESIZE_PRESETS.find((pr) => pr.id === presetId);
                    if (!found) return;
                    setResizeByPercent(false);
                    if (found.maxWidth !== null) setResizeW(String(found.maxWidth));
                    if (found.maxHeight !== null) setResizeH(String(found.maxHeight));
                  }}
                  items={IMAGE_RESIZE_PRESETS.map((pr) => ({
                    id: pr.id,
                    label: pr.label,
                    description: pr.description,
                    summary:
                      pr.maxWidth && pr.maxHeight ? `${pr.maxWidth}×${pr.maxHeight}` : "Exact px / %",
                  }))}
                />
                <div className="flex flex-wrap gap-2">
                  {[
                    ["1920×1080", "1920", "1080"],
                    ["1280×720", "1280", "720"],
                    ["1080×1080", "1080", "1080"],
                    ["512×512", "512", "512"],
                  ].map(([label, w, h]) => (
                    <Button
                      key={label}
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setResizeByPercent(false);
                        setResizeW(w);
                        setResizeH(h);
                      }}
                    >
                      {label}
                    </Button>
                  ))}
                </div>

                <label className="flex items-center gap-2 text-xs text-text-secondary">
                  <input type="checkbox" checked={resizeByPercent} onChange={(e) => setResizeByPercent(e.target.checked)} />
                  Resize by percentage
                </label>

                {resizeByPercent ? (
                  <div>
                    <label className="mb-1 block text-xs text-text-muted">Scale (%)</label>
                    <input type="number" min={1} max={1000} value={resizePercent} onChange={(e) => setResizePercent(e.target.value)} className="h-9 w-32 rounded-lg border border-border-default bg-inset px-2.5 text-xs text-text-primary" />
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="mb-1 block text-xs text-text-muted">Width (px)</label>
                      <input type="number" min={1} value={resizeW} onChange={(e) => setResizeW(e.target.value)} className="h-9 w-full rounded-lg border border-border-default bg-inset px-2.5 text-xs text-text-primary" />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-text-muted">Height (px)</label>
                      <input type="number" min={1} value={resizeH} onChange={(e) => setResizeH(e.target.value)} className="h-9 w-full rounded-lg border border-border-default bg-inset px-2.5 text-xs text-text-primary" />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-text-muted">Mode</label>
                      <select value={resizeMode} onChange={(e) => setResizeMode(e.target.value as ResizeMode)} className="h-9 w-full rounded-lg border border-border-default bg-inset px-2 text-xs text-text-primary">
                        <option value="fit">Fit</option>
                        <option value="fill">Fill (crop)</option>
                        <option value="stretch">Stretch</option>
                      </select>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-4 text-xs text-text-secondary">
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={keepAspect} onChange={(e) => setKeepAspect(e.target.checked)} />
                    Maintain aspect ratio
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={preventUpscale} onChange={(e) => setPreventUpscale(e.target.checked)} />
                    Prevent enlargement
                  </label>
                </div>

                <Button
                  variant="primary"
                  size="sm"
                  disabled={busy || imagePaths.length === 0}
                  onClick={() =>
                    void runBatch("Resize images", () =>
                      imgResizeBatch({
                        inputPaths: imagePaths,
                        outputDir: ensureOutDir(),
                        options: {
                          width: resizeByPercent ? null : Number(resizeW) || null,
                          height: resizeByPercent ? null : Number(resizeH) || null,
                          percent: resizeByPercent ? Number(resizePercent) || null : null,
                          keepAspect,
                          mode: resizeMode,
                          preventUpscale,
                          format,
                          quality,
                        },
                        overwritePolicy,
                      })
                    )
                  }
                >
                  Resize {imagePaths.length} image(s)
                </Button>
              </CardContent>
            </Card>
          )}

          {tab === "edit" && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-text-primary">Edit Active Image</h2>
                  <p className="text-xs text-text-secondary">Live preview mirrors tonal sliders &amp; orientation.</p>
                </div>
                <Button variant="ghost" size="sm" onClick={resetEditControls}>Reset</Button>
              </CardHeader>
              <CardContent className="space-y-4 text-xs">
                <div className="grid grid-cols-4 gap-2">
                  <input type="number" placeholder="Crop X" value={cropX} onChange={(e) => setCropX(e.target.value)} className="h-8 rounded-lg border border-border-default bg-inset px-2 text-text-primary" />
                  <input type="number" placeholder="Crop Y" value={cropY} onChange={(e) => setCropY(e.target.value)} className="h-8 rounded-lg border border-border-default bg-inset px-2 text-text-primary" />
                  <input type="number" placeholder="Crop W" value={cropW} onChange={(e) => setCropW(e.target.value)} className="h-8 rounded-lg border border-border-default bg-inset px-2 text-text-primary" />
                  <input type="number" placeholder="Crop H" value={cropH} onChange={(e) => setCropH(e.target.value)} className="h-8 rounded-lg border border-border-default bg-inset px-2 text-text-primary" />
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" size="sm" onClick={() => setRotateDeg((d) => (d + 90) % 360)}>Rotate 90° ({rotateDeg}°)</Button>
                  <Button variant={flipH ? "subtle" : "secondary"} size="sm" onClick={() => setFlipH((v) => !v)}>Flip H</Button>
                  <Button variant={flipV ? "subtle" : "secondary"} size="sm" onClick={() => setFlipV((v) => !v)}>Flip V</Button>
                  <Button variant={grayscale ? "subtle" : "secondary"} size="sm" onClick={() => setGrayscale((v) => !v)}>Grayscale</Button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1">
                    <span className="text-text-muted">Brightness ({brightness})</span>
                    <input type="range" min={-100} max={100} value={brightness} onChange={(e) => setBrightness(Number(e.target.value))} className="w-full" />
                  </label>
                  <label className="space-y-1">
                    <span className="text-text-muted">Contrast ({contrast})</span>
                    <input type="range" min={-100} max={100} value={contrast} onChange={(e) => setContrast(Number(e.target.value))} className="w-full" />
                  </label>
                  <label className="space-y-1">
                    <span className="text-text-muted">Saturation ({saturation})</span>
                    <input type="range" min={-100} max={100} value={saturation} onChange={(e) => setSaturation(Number(e.target.value))} className="w-full" />
                  </label>
                  <label className="space-y-1">
                    <span className="text-text-muted">Exposure ({exposure.toFixed(2)} EV)</span>
                    <input type="range" min={-2} max={2} step={0.1} value={exposure} onChange={(e) => setExposure(Number(e.target.value))} className="w-full" />
                  </label>
                  <label className="space-y-1">
                    <span className="text-text-muted">Blur ({blurSigma.toFixed(1)})</span>
                    <input type="range" min={0} max={10} step={0.2} value={blurSigma} onChange={(e) => setBlurSigma(Number(e.target.value))} className="w-full" />
                  </label>
                  <label className="space-y-1">
                    <span className="text-text-muted">Sharpen ({sharpenSigma.toFixed(1)})</span>
                    <input type="range" min={0} max={5} step={0.2} value={sharpenSigma} onChange={(e) => setSharpenSigma(Number(e.target.value))} className="w-full" />
                  </label>
                </div>

                <Button
                  variant="primary"
                  size="sm"
                  disabled={busy || !activePath || !activeInfo}
                  onClick={() =>
                    activePath && activeInfo &&
                    void runBatch("Export edited image", () =>
                      imgEdit({
                        inputPath: activePath,
                        outputDir: ensureOutDir(),
                        outputName: `${stemOf(activeInfo.fileName)}_edited.${format}`,
                        params: {
                          cropX: cropX ? Number(cropX) : null,
                          cropY: cropY ? Number(cropY) : null,
                          cropWidth: cropW ? Number(cropW) : null,
                          cropHeight: cropH ? Number(cropH) : null,
                          rotateDeg,
                          flipHorizontal: flipH,
                          flipVertical: flipV,
                          brightness,
                          contrast,
                          saturation,
                          exposure,
                          grayscale,
                          blurSigma,
                          sharpenSigma,
                          format,
                          quality,
                        },
                        overwritePolicy,
                      })
                    )
                  }
                >
                  Export edited image
                </Button>
              </CardContent>
            </Card>
          )}

          {tab === "watermark" && (
            <Card>
              <CardHeader>
                <h2 className="text-sm font-semibold text-text-primary">Batch Watermark</h2>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="flex gap-2">
                  <Button variant={wmType === "text" ? "subtle" : "secondary"} size="sm" onClick={() => setWmType("text")}>Text watermark</Button>
                  <Button variant={wmType === "image" ? "subtle" : "secondary"} size="sm" onClick={() => setWmType("image")}>Image watermark</Button>
                </div>

                {wmType === "text" ? (
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input type="text" value={wmText} onChange={(e) => setWmText(e.target.value)} placeholder="Watermark text" className="h-9 rounded-lg border border-border-default bg-inset px-3 text-text-primary sm:col-span-2" />
                    <input type="number" min={12} max={220} value={wmFontSize} onChange={(e) => setWmFontSize(Number(e.target.value) || 36)} placeholder="Font size" className="h-9 rounded-lg border border-border-default bg-inset px-2.5 text-text-primary" />
                    <input type="color" value={wmColor} onChange={(e) => setWmColor(e.target.value)} className="h-9 w-full rounded-lg border border-border-default bg-inset px-1" aria-label="Watermark color" />
                    <input type="number" step="0.05" min="0.05" max="1" value={wmOpacity} onChange={(e) => setWmOpacity(Number(e.target.value) || 0.55)} placeholder="Opacity" className="h-9 rounded-lg border border-border-default bg-inset px-2.5 text-text-primary" />
                    <input type="number" value={wmAngle} onChange={(e) => setWmAngle(Number(e.target.value) || 0)} placeholder="Angle°" className="h-9 rounded-lg border border-border-default bg-inset px-2.5 text-text-primary" />
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <input type="text" value={wmImagePath} onChange={(e) => setWmImagePath(e.target.value)} placeholder="Select watermark image…" className="h-9 flex-1 rounded-lg border border-border-default bg-inset px-3 font-mono text-text-primary" />
                      <Button variant="secondary" size="sm" onClick={() => void pickImages(false).then((p) => p[0] && setWmImagePath(p[0]))}>Browse</Button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input type="number" min={5} max={100} value={wmScale} onChange={(e) => setWmScale(Number(e.target.value) || 20)} placeholder="Scale %" className="h-9 rounded-lg border border-border-default bg-inset px-2.5 text-text-primary" />
                      <input type="number" step="0.05" min="0.05" max="1" value={wmOpacity} onChange={(e) => setWmOpacity(Number(e.target.value) || 0.55)} placeholder="Opacity" className="h-9 rounded-lg border border-border-default bg-inset px-2.5 text-text-primary" />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <select value={wmPosition} onChange={(e) => setWmPosition(e.target.value)} className="h-9 rounded-lg border border-border-default bg-inset px-2 text-text-primary">
                    <option value="bottom_right">Bottom right</option>
                    <option value="bottom_left">Bottom left</option>
                    <option value="top_right">Top right</option>
                    <option value="top_left">Top left</option>
                    <option value="center">Center</option>
                  </select>
                  <input type="number" min={0} max={200} value={wmMargin} onChange={(e) => setWmMargin(Number(e.target.value) || 20)} placeholder="Margin px" className="h-9 rounded-lg border border-border-default bg-inset px-2.5 text-text-primary" />
                </div>

                <Button
                  variant="primary"
                  size="sm"
                  disabled={busy || imagePaths.length === 0 || (wmType === "image" && !wmImagePath)}
                  onClick={() =>
                    void runBatch("Watermark images", () =>
                      wmType === "text"
                        ? imgWatermarkTextBatch({
                            inputPaths: imagePaths,
                            outputDir: ensureOutDir(),
                            options: { text: wmText, fontSize: wmFontSize, colorHex: wmColor, opacity: wmOpacity, angleDeg: wmAngle, position: wmPosition, margin: wmMargin, format, quality },
                            overwritePolicy,
                          })
                        : imgWatermarkImageBatch({
                            inputPaths: imagePaths,
                            outputDir: ensureOutDir(),
                            options: { watermarkPath: wmImagePath, scalePercent: wmScale, opacity: wmOpacity, position: wmPosition, margin: wmMargin, format, quality },
                            overwritePolicy,
                          })
                    )
                  }
                >
                  Apply to {imagePaths.length} image(s)
                </Button>
              </CardContent>
            </Card>
          )}

          {tab === "metadata" && (
            <Card>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-text-primary">Metadata &amp; EXIF Privacy</h2>
                  <p className="text-xs text-text-secondary">
                    Lossless container strip removes EXIF/XMP/ICC/GPS for JPEG, PNG, and WebP without re-encoding, then verifies 0 EXIF tags remain.
                  </p>
                </div>
                <Button
                  variant="danger"
                  size="sm"
                  disabled={busy || !activePath || !activeInfo}
                  onClick={() =>
                    activePath && activeInfo &&
                    void runBatch("Strip metadata", async () => {
                      const rep = await imgStripMetadata({
                        inputPath: activePath,
                        outputDir: ensureOutDir(),
                        outputName: `${stemOf(activeInfo.fileName)}_clean.${activeInfo.fileName.split(".").pop() || "png"}`,
                        formatOverride: null,
                        quality,
                        overwritePolicy,
                      });
                      setStripReport(rep);
                      setLastOutputPaths([rep.outputPath]);
                    })
                  }
                >
                  Strip all metadata
                </Button>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                {stripReport && (
                  <div className="rounded-lg border border-success/30 bg-success-soft p-3 text-success">
                    Verified: EXIF tags {stripReport.exifTagsBefore} → {stripReport.exifTagsAfter} · {stripReport.method}
                  </div>
                )}
                {activeInfo && activeInfo.exifEntries.length === 0 ? (
                  <p className="text-text-muted">No EXIF tags found in active image.</p>
                ) : (
                  <div className="max-h-64 overflow-auto rounded-lg border border-border-subtle">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-inset text-[11px] text-text-muted">
                        <tr>
                          <th className="px-3 py-2">Tag</th>
                          <th className="px-3 py-2">Value</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border-subtle">
                        {activeInfo?.exifEntries.map((entry, idx) => (
                          <tr key={`${entry.tag}-${idx}`}>
                            <td className="px-3 py-1.5 font-mono text-text-primary">
                              {entry.tag}
                              {entry.isGps && <Badge variant="warning" className="ml-2 text-[9px]">GPS</Badge>}
                            </td>
                            <td className="px-3 py-1.5 font-mono text-text-secondary">{entry.value}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {tab === "compare" && (
            <Card>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-text-primary">Pixel-Level Image Comparison</h2>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      void pickImages(false).then(async (p) => {
                        if (!p[0]) return;
                        setCompareSecondPath(p[0]);
                        const url = await imgPreview(p[0], 480).catch(() => null);
                        setCompareSecondPreview(url);
                      })
                    }
                  >
                    Pick second image
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={busy || !activePath || !compareSecondPath}
                    onClick={() =>
                      activePath && compareSecondPath &&
                      void runBatch("Compare images", async () => {
                        const rep = await imgCompare(activePath, compareSecondPath);
                        setCompareReport(rep);
                      })
                    }
                  >
                    Analyze diff
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4 text-xs">
                {compareReport && (
                  <>
                    <div className="grid gap-2 sm:grid-cols-4">
                      <div className="rounded-lg border border-border-subtle bg-inset p-2.5">
                        <p className="text-text-muted">Pixels differing</p>
                        <p className="font-mono font-semibold text-text-primary">{compareReport.percentPixelsDiffering.toFixed(2)}%</p>
                      </div>
                      <div className="rounded-lg border border-border-subtle bg-inset p-2.5">
                        <p className="text-text-muted">Mean Abs Diff</p>
                        <p className="font-mono font-semibold text-text-primary">{compareReport.meanAbsDiff.toFixed(2)}</p>
                      </div>
                      <div className="rounded-lg border border-border-subtle bg-inset p-2.5">
                        <p className="text-text-muted">RMSE</p>
                        <p className="font-mono font-semibold text-text-primary">{compareReport.rmse.toFixed(2)}</p>
                      </div>
                      <div className="rounded-lg border border-border-subtle bg-inset p-2.5">
                        <p className="text-text-muted">Max delta</p>
                        <p className="font-mono font-semibold text-text-primary">{compareReport.maxChannelDiff}</p>
                      </div>
                    </div>
                    {compareReport.diffPreviewDataUrl && (
                      <img src={compareReport.diffPreviewDataUrl} alt="Pixel difference heatmap" className="max-h-72 rounded-lg border border-border-default bg-inset object-contain" />
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          )}

          {tab === "advanced" && (
            <div className="space-y-4">
              <Card>
                <CardHeader>
                  <h2 className="text-sm font-semibold text-text-primary">Multi-Resolution Windows ICO</h2>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <div className="flex flex-wrap gap-2">
                    {[16, 32, 48, 64, 128, 256].map((sz) => (
                      <Button
                        key={sz}
                        size="sm"
                        variant={icoSizes.includes(sz) ? "subtle" : "secondary"}
                        onClick={() => toggleIcoSize(sz)}
                      >
                        {sz}×{sz}
                      </Button>
                    ))}
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={busy || !activePath || !activeInfo || icoSizes.length === 0}
                    onClick={() =>
                      activePath && activeInfo &&
                      void runBatch("Create ICO", () =>
                        imgCreateIco({
                          inputPath: activePath,
                          outputDir: ensureOutDir(),
                          outputName: `${stemOf(activeInfo.fileName)}.ico`,
                          sizes: icoSizes,
                          overwritePolicy,
                        })
                      )
                    }
                  >
                    Generate .ico
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <h2 className="text-sm font-semibold text-text-primary">Contact Sheet / Collage &amp; GIF Frames</h2>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <div className="grid grid-cols-4 gap-2">
                    <input type="number" min={1} max={10} value={sheetCols} onChange={(e) => setSheetCols(Number(e.target.value) || 3)} placeholder="Cols" className="h-8 rounded-lg border border-border-default bg-inset px-2 text-text-primary" />
                    <input type="number" min={64} max={1600} value={sheetCellW} onChange={(e) => setSheetCellW(Number(e.target.value) || 320)} placeholder="Cell W" className="h-8 rounded-lg border border-border-default bg-inset px-2 text-text-primary" />
                    <input type="number" min={64} max={1600} value={sheetCellH} onChange={(e) => setSheetCellH(Number(e.target.value) || 240)} placeholder="Cell H" className="h-8 rounded-lg border border-border-default bg-inset px-2 text-text-primary" />
                    <input type="number" min={0} max={100} value={sheetGap} onChange={(e) => setSheetGap(Number(e.target.value) || 12)} placeholder="Gap" className="h-8 rounded-lg border border-border-default bg-inset px-2 text-text-primary" />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={busy || imagePaths.length === 0}
                      onClick={() =>
                        void runBatch("Create contact sheet", () =>
                          imgCreateContactSheet({
                            inputPaths: imagePaths,
                            outputDir: ensureOutDir(),
                            outputName: `contact_sheet.${format}`,
                            columns: sheetCols,
                            cellWidth: sheetCellW,
                            cellHeight: sheetCellH,
                            gap: sheetGap,
                            bgHex: "#151820",
                            format,
                            quality,
                            overwritePolicy,
                          })
                        )
                      }
                    >
                      Build contact sheet ({imagePaths.length})
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busy || !activePath || !activeInfo}
                      onClick={() =>
                        activePath && activeInfo &&
                        void runBatch("Extract GIF frames", () =>
                          imgExtractGifFrames({
                            inputPath: activePath,
                            outputDir: ensureOutDir(),
                            baseName: stemOf(activeInfo.fileName),
                            overwritePolicy,
                          })
                        )
                      }
                    >
                      Extract GIF frames
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busy || !activePath || !activeInfo}
                      onClick={() =>
                        activePath && activeInfo &&
                        void runBatch("Add border", () =>
                          imgAddBorder({
                            inputPath: activePath,
                            outputDir: ensureOutDir(),
                            outputName: `${stemOf(activeInfo.fileName)}_framed.${format}`,
                            top: borderSize,
                            right: borderSize,
                            bottom: borderSize,
                            left: borderSize,
                            colorHex: borderColor,
                            format,
                            quality,
                            overwritePolicy,
                          })
                        )
                      }
                    >
                      Add {borderSize}px border
                    </Button>
                    <input type="number" min={1} max={300} value={borderSize} onChange={(e) => setBorderSize(Number(e.target.value) || 24)} className="h-8 w-16 rounded-lg border border-border-default bg-inset px-2 text-text-primary" aria-label="Border width" />
                    <input type="color" value={borderColor} onChange={(e) => setBorderColor(e.target.value)} className="h-8 w-10 rounded-lg border border-border-default bg-inset px-1" aria-label="Border color" />
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Output size reports */}
          {reports.length > 0 && (
            <Card>
              <CardHeader>
                <h3 className="text-xs font-semibold text-text-primary uppercase">Output results</h3>
              </CardHeader>
              <CardContent className="divide-y divide-border-subtle p-0 text-xs">
                {reports.map((r) => (
                  <div key={r.outputPath} className="space-y-1 px-4 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="truncate font-mono text-text-primary">{r.outputPath}</span>
                      <Badge variant={r.targetMet === false ? "warning" : "success"}>
                        {formatBytes(r.originalBytes)} → {formatBytes(r.outputBytes)} ({r.savedPercent >= 0 ? `-${r.savedPercent.toFixed(1)}%` : `+${(-r.savedPercent).toFixed(1)}%`})
                      </Badge>
                    </div>
                    {r.warning && <p className="text-[11px] text-warning">{r.warning}</p>}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right Panel: Live Preview & Image Properties */}
        <div className="space-y-4 lg:col-span-5">
          <Card>
            <CardHeader>
              <h2 className="text-sm font-semibold text-text-primary">Preview</h2>
            </CardHeader>
            <CardContent className="space-y-3">
              {previewUrl ? (
                <div className="flex min-h-[220px] items-center justify-center overflow-hidden rounded-xl border border-border-subtle bg-inset p-3">
                  <img
                    src={previewUrl}
                    alt={activeInfo?.fileName ?? "Active image preview"}
                    style={
                      tab === "edit"
                        ? { filter: liveCssFilter, transform: liveCssTransform }
                        : undefined
                    }
                    className="max-h-72 rounded object-contain transition-transform duration-150"
                  />
                </div>
              ) : (
                <div className="flex min-h-[220px] flex-col items-center justify-center rounded-xl border border-dashed border-border-default bg-inset/60 text-xs text-text-muted">
                  <ImageIcon className="mb-2 h-6 w-6" aria-hidden="true" />
                  Add an image to inspect &amp; preview
                </div>
              )}

              {tab === "compare" && compareSecondPreview && (
                <img
                  src={compareSecondPreview}
                  alt="Second image for comparison"
                  className="max-h-48 w-full rounded-lg border border-border-subtle bg-inset object-contain p-2"
                />
              )}

              {activeInfo && (
                <dl className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg border border-border-subtle bg-inset p-2.5">
                    <dt className="text-text-muted">Format</dt>
                    <dd className="font-mono font-medium text-text-primary">{activeInfo.detectedFormat}</dd>
                  </div>
                  <div className="rounded-lg border border-border-subtle bg-inset p-2.5">
                    <dt className="text-text-muted">Dimensions</dt>
                    <dd className="font-mono font-medium text-text-primary">{activeInfo.width} × {activeInfo.height}</dd>
                  </div>
                  <div className="rounded-lg border border-border-subtle bg-inset p-2.5">
                    <dt className="text-text-muted">Size</dt>
                    <dd className="font-mono font-medium text-text-primary">{formatBytes(activeInfo.fileSizeBytes)}</dd>
                  </div>
                  <div className="rounded-lg border border-border-subtle bg-inset p-2.5">
                    <dt className="text-text-muted">Color / Alpha</dt>
                    <dd className="font-mono font-medium text-text-primary">
                      {activeInfo.colorModel} {activeInfo.hasAlpha ? "(α)" : ""}
                    </dd>
                  </div>
                  {activeInfo.isAnimated && (
                    <div className="col-span-2 rounded-lg border border-violet/30 bg-violet-soft p-2 text-violet">
                      Animated GIF · {activeInfo.frameCount} frames
                    </div>
                  )}
                  {activeInfo.hasGpsMetadata && (
                    <div className="col-span-2 rounded-lg border border-warning/30 bg-warning-soft p-2 text-warning">
                      GPS location metadata detected! Use the Metadata tab to strip it.
                    </div>
                  )}
                </dl>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
