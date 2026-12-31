import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FilePlus2,
  FileText,
  Gauge,
  Image as ImageIcon,
  Layers,
  Lock,
  PenLine,
  ScanText,
  ShieldCheck,
  Star,
  Wrench,
  X,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { isNativeRuntime } from "@/services/native";
import { revealInExplorer } from "@/services/fileService";
import {
  pdfAddAnnotation,
  pdfAddHeaderFooter,
  pdfAddPageNumbers,
  pdfAddWatermark,
  pdfCompare,
  pdfCompress,
  pdfExtractText,
  pdfFromImages,
  pdfInspect,
  pdfMerge,
  pdfOcr,
  pdfProtect,
  pdfRenderPage,
  pdfRepair,
  pdfSplit,
  pdfToImages,
  pdfTransformPages,
  pdfUnlock,
  pdfUpdateMetadata,
  pickImageFiles,
  pickPdfFiles,
} from "@/services/pdfService";
import { useUndoRedo } from "@/hooks/useUndoRedo";
import { useAppState } from "@/stores/appStore";
import { useSettings } from "@/stores/settingsStore";
import type {
  PagePlanItem,
  PdfCompareResult,
  PdfInfo,
  PdfRepairReport,
  PdfSizeReport,
  PdfTextPage,
} from "@/types/pdf";
import type { OverwritePolicy } from "@/types/processing";
import { cn } from "@/utils/cn";
import { formatBytes } from "@/utils/format";
import { OutputDestinationBar } from "./components/OutputDestinationBar";
import { PageThumbnailsPanel } from "./components/PageThumbnailsPanel";

type PdfTab = "organize" | "convert" | "optimize" | "edit" | "security" | "inspect";

const TABS: readonly { id: PdfTab; label: string; icon: typeof Layers }[] = [
  { id: "organize", label: "Organize", icon: Layers },
  { id: "convert", label: "Convert", icon: ImageIcon },
  { id: "optimize", label: "Optimize", icon: Gauge },
  { id: "edit", label: "Edit", icon: PenLine },
  { id: "security", label: "Security & Repair", icon: Lock },
  { id: "inspect", label: "Inspect, Compare & OCR", icon: ScanText },
];

function parentDirOf(filePath: string): string {
  const idx = Math.max(filePath.lastIndexOf("\\"), filePath.lastIndexOf("/"));
  return idx > 0 ? filePath.slice(0, idx) : "";
}

function stemOf(fileName: string): string {
  return fileName.replace(/\.pdf$/i, "") || "output";
}

export function PdfToolkitPage() {
  const { isFavourite, toggleFavourite, recordActivity } = useAppState();
  const { settings } = useSettings();
  const native = isNativeRuntime();
  const pinned = isFavourite("pdf");

  const [tab, setTab] = useState<PdfTab>("organize");
  const [pdfInfo, setPdfInfo] = useState<PdfInfo | null>(null);
  const [passwordInput, setPasswordInput] = useState("");
  const [activePassword, setActivePassword] = useState<string | undefined>(undefined);
  const pagePlanHistory = useUndoRedo<PagePlanItem[]>([], {
    bindKeyboard: tab === "organize",
  });
  const pagePlan = pagePlanHistory.current;
  const setPagePlan = (next: PagePlanItem[], label?: string) => {
    pagePlanHistory.push(next, label ?? "Update page selection");
  };
  const [previewPage, setPreviewPage] = useState<number | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // Output destination
  const [outputDir, setOutputDir] = useState(settings.defaultOutputDirectory ?? "");
  const [outputName, setOutputName] = useState("output.pdf");
  const [overwritePolicy, setOverwritePolicy] = useState<OverwritePolicy>(
    settings.confirmBeforeOverwrite ? "rename" : "overwrite"
  );

  // Status / results
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastOutputPaths, setLastOutputPaths] = useState<string[]>([]);

  // Operation configs
  const [mergeList, setMergeList] = useState<string[]>([]);
  const [splitMode, setSplitMode] = useState<"ranges" | "every_n" | "single">("single");
  const [splitRangeSpec, setSplitRangeSpec] = useState("1-2; 3-4");
  const [splitEveryN, setSplitEveryN] = useState(1);

  const [imgFormat, setImgFormat] = useState<"png" | "jpg">("png");
  const [imgDpi, setImgDpi] = useState(150);
  const [imgQuality, setImgQuality] = useState(88);
  const [imgRangeSpec, setImgRangeSpec] = useState("");
  const [imageInputs, setImageInputs] = useState<string[]>([]);
  const [pageSizeMode, setPageSizeMode] = useState<"fit_image" | "a4" | "letter">("a4");
  const [marginPt, setMarginPt] = useState(24);
  const [extractedText, setExtractedText] = useState<PdfTextPage[]>([]);

  const [sizeReport, setSizeReport] = useState<PdfSizeReport | null>(null);
  const [repairReport, setRepairReport] = useState<PdfRepairReport | null>(null);
  const [compareResult, setCompareResult] = useState<PdfCompareResult | null>(null);
  const [compareSecondPath, setCompareSecondPath] = useState<string | null>(null);
  const [ocrLang, setOcrLang] = useState("eng");
  const [ocrPages, setOcrPages] = useState<PdfTextPage[]>([]);

  // Edit forms
  const [metaTitle, setMetaTitle] = useState("");
  const [metaAuthor, setMetaAuthor] = useState("");
  const [metaSubject, setMetaSubject] = useState("");
  const [metaKeywords, setMetaKeywords] = useState("");

  const [watermarkText, setWatermarkText] = useState("CONFIDENTIAL");
  const [watermarkSize, setWatermarkSize] = useState(44);
  const [watermarkOpacity, setWatermarkOpacity] = useState(0.22);
  const [watermarkAngle, setWatermarkAngle] = useState(45);

  const [pageNumPrefix, setPageNumPrefix] = useState("Page ");
  const [pageNumPosition, setPageNumPosition] = useState("bottom_center");
  const [pageNumStart, setPageNumStart] = useState(1);

  const [headerText, setHeaderText] = useState("");
  const [footerText, setFooterText] = useState("");
  const [hfFontSize, setHfFontSize] = useState(9);

  const [annotPage, setAnnotPage] = useState(1);
  const [annotAuthor, setAnnotAuthor] = useState("FileKit");
  const [annotText, setAnnotText] = useState("");
  const [annotX, setAnnotX] = useState(72);
  const [annotY, setAnnotY] = useState(700);

  // Security forms
  const [protectUserPwd, setProtectUserPwd] = useState("");
  const [protectOwnerPwd, setProtectOwnerPwd] = useState("");
  const [allowPrint, setAllowPrint] = useState(true);
  const [allowCopy, setAllowCopy] = useState(false);
  const [unlockPwd, setUnlockPwd] = useState("");

  useEffect(() => {
    if (previewPage === null || !pdfInfo || pdfInfo.needsPassword) {
      setPreviewUrl(null);
      return;
    }
    let active = true;
    pdfRenderPage(pdfInfo.path, previewPage, 920, activePassword)
      .then((url) => {
        if (active) setPreviewUrl(url);
      })
      .catch((err) => {
        if (active) setErrorMsg(err instanceof Error ? err.message : String(err));
      });
    return () => {
      active = false;
    };
  }, [previewPage, pdfInfo, activePassword]);

  const selectedSourcePages = useMemo(
    () => pagePlan.filter((p) => p.selected).map((p) => p.sourcePage),
    [pagePlan]
  );

  const clearMessages = () => {
    setStatusMsg(null);
    setErrorMsg(null);
    setLastOutputPaths([]);
  };

  const applyLoadedPdf = (info: PdfInfo, pwd?: string) => {
    setPdfInfo(info);
    setActivePassword(pwd);
    pagePlanHistory.reset(
      info.pages.map((p) => ({
        id: `p-${p.pageNumber}`,
        sourcePage: p.pageNumber,
        rotateDelta: 0,
        selected: false,
      }))
    );
    if (!outputDir) {
      setOutputDir(settings.defaultOutputDirectory ?? parentDirOf(info.path));
    }
    setOutputName(`${stemOf(info.fileName)}_updated.pdf`);
    setMetaTitle(info.metadata.title ?? "");
    setMetaAuthor(info.metadata.author ?? "");
    setMetaSubject(info.metadata.subject ?? "");
    setMetaKeywords(info.metadata.keywords ?? "");
    setExtractedText([]);
    setOcrPages([]);
    setSizeReport(null);
    setRepairReport(null);
  };

  const handleOpenPdf = async () => {
    clearMessages();
    const paths = await pickPdfFiles(false);
    if (!paths[0]) return;
    setBusy(true);
    try {
      const info = await pdfInspect(paths[0]);
      applyLoadedPdf(info);
      setStatusMsg(
        info.needsPassword
          ? `Opened encrypted PDF: ${info.fileName}. Enter its password to inspect pages.`
          : `Loaded ${info.fileName} (${info.pageCount} page${info.pageCount === 1 ? "" : "s"}).`
      );
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleUnlockLoaded = async () => {
    if (!pdfInfo) return;
    clearMessages();
    setBusy(true);
    try {
      const info = await pdfInspect(pdfInfo.path, passwordInput);
      applyLoadedPdf(info, passwordInput);
      setPasswordInput("");
      setStatusMsg(`Unlocked ${info.fileName} for this session (${info.pageCount} pages).`);
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setBusy(false);
    }
  };

  const runAction = async (label: string, fn: () => Promise<string | string[] | void>) => {
    clearMessages();
    setBusy(true);
    try {
      const res = await fn();
      if (typeof res === "string") {
        setLastOutputPaths([res]);
        setStatusMsg(`${label} succeeded.`);
        recordActivity({ label, detail: res, kind: "job" });
      } else if (Array.isArray(res)) {
        setLastOutputPaths(res);
        setStatusMsg(`${label} created ${res.length} file(s).`);
        recordActivity({ label, detail: `${res.length} output file(s)`, kind: "job" });
      } else {
        setStatusMsg(`${label} completed.`);
      }
    } catch (err) {
      setErrorMsg(typeof err === "string" ? err : err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const ensureOutDir = (): string => {
    if (!outputDir.trim()) {
      throw new Error("Choose an output folder first.");
    }
    return outputDir.trim();
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title="PDF Toolkit"
        description="Local PDF workstation powered by pure Rust (lopdf, hayro, and image). Originals are never overwritten silently."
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
              onClick={() => toggleFavourite("pdf")}
            >
              <Star className={cn("h-3.5 w-3.5", pinned && "fill-current")} aria-hidden="true" />
              {pinned ? "Favourited" : "Favourite"}
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={!native || busy}
              onClick={() => void handleOpenPdf()}
            >
              <FilePlus2 className="h-4 w-4" aria-hidden="true" />
              Open PDF
            </Button>
          </>
        }
      />

      {!native && (
        <div
          role="alert"
          className="rounded-xl border border-warning/30 bg-warning-soft px-4 py-3 text-xs text-warning"
        >
          PDF processing executes inside the native Tauri desktop app (`npm.cmd run tauri:dev`).
          Browser UI preview mode cannot access local PDF files.
        </div>
      )}

      {/* Document summary card */}
      {pdfInfo && (
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-accent-border bg-accent-soft text-accent">
                <FileText className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate text-sm font-semibold text-text-primary">
                    {pdfInfo.fileName}
                  </p>
                  <Badge variant="neutral" className="font-mono text-[11px]">
                    PDF {pdfInfo.pdfVersion}
                  </Badge>
                  <Badge variant="accent" className="font-mono text-[11px]">
                    {pdfInfo.pageCount} page{pdfInfo.pageCount === 1 ? "" : "s"}
                  </Badge>
                  {pdfInfo.isEncrypted && (
                    <Badge variant="warning" className="text-[11px]">
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      Encrypted
                    </Badge>
                  )}
                  {pdfInfo.signatures.length > 0 && (
                    <Badge variant="violet" className="text-[11px]">
                      {pdfInfo.signatures.length} signature field(s)
                    </Badge>
                  )}
                </div>
                <p className="mt-0.5 truncate font-mono text-xs text-text-secondary">
                  {formatBytes(pdfInfo.fileSizeBytes)} · {pdfInfo.path}
                </p>
              </div>
            </div>

            {pdfInfo.needsPassword && (
              <div className="flex items-center gap-2">
                <input
                  type="password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Enter PDF password…"
                  className="h-8 rounded-lg border border-border-default bg-inset px-2.5 text-xs text-text-primary focus:border-accent focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent"
                />
                <Button size="sm" variant="primary" onClick={() => void handleUnlockLoaded()}>
                  Unlock
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Operation feedback */}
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
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void revealInExplorer(lastOutputPaths[0])}
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              Reveal in Explorer
            </Button>
          )}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-xs text-danger"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Tab strip */}
      <div
        data-walkthrough="pdf-tabs"
        role="tablist"
        aria-label="PDF operations"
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

      {/* Shared Output Destination Bar */}
      {tab !== "inspect" && (
        <OutputDestinationBar
          outputDir={outputDir}
          outputName={outputName}
          overwritePolicy={overwritePolicy}
          nameLabel={tab === "organize" || tab === "convert" ? "Output filename / prefix" : "Output filename"}
          onOutputDirChange={setOutputDir}
          onOutputNameChange={setOutputName}
          onOverwritePolicyChange={setOverwritePolicy}
        />
      )}

      {/* Tab Panels */}
      {tab === "organize" && (
        <div className="space-y-5">
          {/* Page Thumbnail Organizer */}
          {pdfInfo && !pdfInfo.needsPassword && pagePlan.length > 0 && (
            <Card>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-text-primary">
                    Visual page organizer ({pagePlan.length} output pages)
                  </h2>
                  <p className="text-xs text-text-secondary">
                    Extract selected pages, reorder by drag-and-drop, rotate, duplicate, or delete.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busy || selectedSourcePages.length === 0}
                    onClick={() =>
                      void runAction("Extract selected pages", () =>
                        pdfTransformPages({
                          inputPath: pdfInfo.path,
                          outputDir: ensureOutDir(),
                          outputName: outputName || "extracted.pdf",
                          pagePlan: pagePlan
                            .filter((p) => p.selected)
                            .map((p) => ({
                              sourcePage: p.sourcePage,
                              rotateDelta: p.rotateDelta,
                            })),
                          overwritePolicy,
                          password: activePassword,
                        })
                      )
                    }
                  >
                    Extract selected ({selectedSourcePages.length})
                  </Button>
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={busy}
                    onClick={() =>
                      void runAction("Save organized PDF", () =>
                        pdfTransformPages({
                          inputPath: pdfInfo.path,
                          outputDir: ensureOutDir(),
                          outputName: outputName || "organized.pdf",
                          pagePlan: pagePlan.map((p) => ({
                            sourcePage: p.sourcePage,
                            rotateDelta: p.rotateDelta,
                          })),
                          overwritePolicy,
                          password: activePassword,
                        })
                      )
                    }
                  >
                    Save page plan
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <PageThumbnailsPanel
                  pdfPath={pdfInfo.path}
                  password={activePassword}
                  items={pagePlan}
                  onChange={setPagePlan}
                  onPreviewPage={setPreviewPage}
                  canUndo={pagePlanHistory.canUndo}
                  canRedo={pagePlanHistory.canRedo}
                  undoLabel={pagePlanHistory.undoLabel}
                  redoLabel={pagePlanHistory.redoLabel}
                  onUndo={pagePlanHistory.undo}
                  onRedo={pagePlanHistory.redo}
                />
              </CardContent>
            </Card>
          )}

          {/* Merge PDFs */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-text-primary">Merge PDFs</h2>
                <p className="text-xs text-text-secondary">
                  Select multiple PDFs to combine them in order with source bookmarks.
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                disabled={!native || busy}
                onClick={() =>
                  void pickPdfFiles(true).then((paths) => {
                    if (paths.length > 0) setMergeList((prev) => [...prev, ...paths]);
                  })
                }
              >
                Add PDFs
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {mergeList.length === 0 ? (
                <p className="text-xs text-text-muted">No files queued for merge yet.</p>
              ) : (
                <ul className="space-y-1.5">
                  {mergeList.map((p, idx) => (
                    <li
                      key={`${p}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border-subtle bg-inset px-3 py-2 text-xs"
                    >
                      <span className="truncate font-mono text-text-primary">
                        {idx + 1}. {p}
                      </span>
                      <button
                        type="button"
                        aria-label="Remove PDF from merge list"
                        onClick={() => setMergeList((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-text-muted hover:text-danger"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <Button
                variant="primary"
                size="sm"
                disabled={busy || mergeList.length < 2}
                onClick={() =>
                  void runAction("Merge PDFs", () =>
                    pdfMerge({
                      inputPaths: mergeList,
                      outputDir: ensureOutDir(),
                      outputName: outputName || "merged.pdf",
                      overwritePolicy,
                    })
                  )
                }
              >
                Merge {mergeList.length} PDFs
              </Button>
            </CardContent>
          </Card>

          {/* Split PDF */}
          <Card>
            <CardHeader>
              <h2 className="text-sm font-semibold text-text-primary">Split PDF</h2>
              <p className="text-xs text-text-secondary">
                Split the currently loaded PDF into multiple validated PDF files.
              </p>
            </CardHeader>
            <CardContent className="flex flex-wrap items-end gap-3">
              <div>
                <label className="mb-1 block text-xs text-text-muted">Mode</label>
                <select
                  value={splitMode}
                  onChange={(e) => setSplitMode(e.target.value as "ranges" | "every_n" | "single")}
                  className="h-9 rounded-lg border border-border-default bg-inset px-2.5 text-xs text-text-primary"
                >
                  <option value="single">One file per page</option>
                  <option value="every_n">Every N pages</option>
                  <option value="ranges">Custom ranges (e.g. 1-2; 3-5)</option>
                </select>
              </div>
              {splitMode === "every_n" && (
                <div>
                  <label className="mb-1 block text-xs text-text-muted">Pages per part</label>
                  <input
                    type="number"
                    min={1}
                    value={splitEveryN}
                    onChange={(e) => setSplitEveryN(Math.max(1, Number(e.target.value) || 1))}
                    className="h-9 w-24 rounded-lg border border-border-default bg-inset px-2.5 text-xs text-text-primary"
                  />
                </div>
              )}
              {splitMode === "ranges" && (
                <div className="min-w-[200px] flex-1">
                  <label className="mb-1 block text-xs text-text-muted">Range groups</label>
                  <input
                    type="text"
                    value={splitRangeSpec}
                    onChange={(e) => setSplitRangeSpec(e.target.value)}
                    placeholder="1-2; 3-5"
                    className="h-9 w-full rounded-lg border border-border-default bg-inset px-3 font-mono text-xs text-text-primary"
                  />
                </div>
              )}
              <Button
                variant="primary"
                size="sm"
                disabled={busy || !pdfInfo || pdfInfo.needsPassword}
                onClick={() =>
                  pdfInfo &&
                  void runAction("Split PDF", () =>
                    pdfSplit({
                      inputPath: pdfInfo.path,
                      outputDir: ensureOutDir(),
                      baseName: stemOf(outputName || pdfInfo.fileName),
                      mode: splitMode,
                      rangeSpec: splitRangeSpec,
                      everyN: splitEveryN,
                      overwritePolicy,
                      password: activePassword,
                    })
                  )
                }
              >
                Split PDF
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "convert" && (
        <div className="grid gap-5 lg:grid-cols-2">
          {/* PDF -> Images */}
          <Card>
            <CardHeader>
              <h2 className="text-sm font-semibold text-text-primary">PDF to PNG / JPG</h2>
              <p className="text-xs text-text-secondary">
                Pure-Rust rendering powered by hayro. Leave pages blank for all pages.
              </p>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-xs text-text-muted">Format</label>
                  <select
                    value={imgFormat}
                    onChange={(e) => setImgFormat(e.target.value as "png" | "jpg")}
                    className="h-9 w-full rounded-lg border border-border-default bg-inset px-2 text-xs text-text-primary"
                  >
                    <option value="png">PNG</option>
                    <option value="jpg">JPG</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-text-muted">DPI</label>
                  <input
                    type="number"
                    min={36}
                    max={400}
                    value={imgDpi}
                    onChange={(e) => setImgDpi(Number(e.target.value) || 150)}
                    className="h-9 w-full rounded-lg border border-border-default bg-inset px-2.5 text-xs text-text-primary"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-text-muted">JPG Quality</label>
                  <input
                    type="number"
                    min={10}
                    max={100}
                    value={imgQuality}
                    onChange={(e) => setImgQuality(Number(e.target.value) || 88)}
                    className="h-9 w-full rounded-lg border border-border-default bg-inset px-2.5 text-xs text-text-primary"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs text-text-muted">Pages (optional, e.g. 1-3, 5)</label>
                <input
                  type="text"
                  value={imgRangeSpec}
                  onChange={(e) => setImgRangeSpec(e.target.value)}
                  placeholder="All pages"
                  className="h-9 w-full rounded-lg border border-border-default bg-inset px-3 font-mono text-xs text-text-primary"
                />
              </div>
              <Button
                variant="primary"
                size="sm"
                disabled={busy || !pdfInfo || pdfInfo.needsPassword}
                onClick={() =>
                  pdfInfo &&
                  void runAction(`PDF to ${imgFormat.toUpperCase()}`, () =>
                    pdfToImages({
                      inputPath: pdfInfo.path,
                      outputDir: ensureOutDir(),
                      baseName: stemOf(outputName || pdfInfo.fileName),
                      format: imgFormat,
                      dpi: imgDpi,
                      jpegQuality: imgQuality,
                      rangeSpec: imgRangeSpec,
                      overwritePolicy,
                      password: activePassword,
                    })
                  )
                }
              >
                Export {imgFormat.toUpperCase()} images
              </Button>
            </CardContent>
          </Card>

          {/* Images -> PDF */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-text-primary">Images to PDF</h2>
                <p className="text-xs text-text-secondary">
                  Assemble PNG, JPG, WebP, BMP, TIFF, or GIF into one PDF.
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                disabled={!native || busy}
                onClick={() =>
                  void pickImageFiles().then((paths) => {
                    if (paths.length > 0) setImageInputs((prev) => [...prev, ...paths]);
                  })
                }
              >
                Add images
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs text-text-muted">Page size</label>
                  <select
                    value={pageSizeMode}
                    onChange={(e) => setPageSizeMode(e.target.value as "fit_image" | "a4" | "letter")}
                    className="h-9 w-full rounded-lg border border-border-default bg-inset px-2 text-xs text-text-primary"
                  >
                    <option value="a4">A4</option>
                    <option value="letter">US Letter</option>
                    <option value="fit_image">Fit to image</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-text-muted">Margin (pt)</label>
                  <input
                    type="number"
                    min={0}
                    max={144}
                    value={marginPt}
                    onChange={(e) => setMarginPt(Number(e.target.value) || 0)}
                    className="h-9 w-full rounded-lg border border-border-default bg-inset px-2.5 text-xs text-text-primary"
                  />
                </div>
              </div>
              <p className="text-xs text-text-muted">
                {imageInputs.length} image(s) queued.
              </p>
              <Button
                variant="primary"
                size="sm"
                disabled={busy || imageInputs.length === 0}
                onClick={() =>
                  void runAction("Images to PDF", () =>
                    pdfFromImages({
                      imagePaths: imageInputs,
                      outputDir: ensureOutDir(),
                      outputName: outputName || "images.pdf",
                      pageSizeMode,
                      marginPt,
                      jpegQuality: imgQuality,
                      overwritePolicy,
                    })
                  )
                }
              >
                Create PDF from {imageInputs.length} image(s)
              </Button>
            </CardContent>
          </Card>

          {/* PDF -> Text */}
          <Card className="lg:col-span-2">
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-text-primary">PDF to Text</h2>
                <p className="text-xs text-text-secondary">
                  Extract embedded text streams page-by-page locally via lopdf.
                </p>
              </div>
              <Button
                variant="primary"
                size="sm"
                disabled={busy || !pdfInfo || pdfInfo.needsPassword}
                onClick={() =>
                  pdfInfo &&
                  void runAction("Extract PDF text", async () => {
                    const pages = await pdfExtractText(pdfInfo.path, selectedSourcePages, activePassword);
                    setExtractedText(pages);
                  })
                }
              >
                Extract text
              </Button>
            </CardHeader>
            {extractedText.length > 0 && (
              <CardContent className="space-y-2">
                {extractedText.map((p) => (
                  <div
                    key={p.pageNumber}
                    className="rounded-lg border border-border-subtle bg-inset p-3"
                  >
                    <p className="mb-1 font-mono text-[11px] font-semibold text-accent">
                      Page {p.pageNumber}
                    </p>
                    <pre className="max-h-48 overflow-auto whitespace-pre-wrap font-mono text-xs text-text-primary">
                      {p.text || "(No embedded text found on this page — try OCR.)"}
                    </pre>
                  </div>
                ))}
              </CardContent>
            )}
          </Card>
        </div>
      )}

      {tab === "optimize" && (
        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold text-text-primary">Compress &amp; Optimize PDF</h2>
            <p className="text-xs text-text-secondary">
              Prunes unreferenced objects, removes zero-length streams, renumbers IDs, and compresses
              PDF content streams. Does not perform lossy image downsampling.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button
              variant="primary"
              size="sm"
              disabled={busy || !pdfInfo || pdfInfo.needsPassword}
              onClick={() =>
                pdfInfo &&
                void runAction("Optimize PDF", async () => {
                  const report = await pdfCompress({
                    inputPath: pdfInfo.path,
                    outputDir: ensureOutDir(),
                    outputName: outputName || "optimized.pdf",
                    overwritePolicy,
                    password: activePassword,
                  });
                  setSizeReport(report);
                  return report.outputPath;
                })
              }
            >
              Compress &amp; Optimize
            </Button>

            {sizeReport && (
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-border-subtle bg-inset p-3">
                  <p className="text-[11px] text-text-muted uppercase">Original</p>
                  <p className="mt-1 font-mono text-base font-semibold text-text-primary">
                    {formatBytes(sizeReport.originalBytes)}
                  </p>
                </div>
                <div className="rounded-lg border border-border-subtle bg-inset p-3">
                  <p className="text-[11px] text-text-muted uppercase">Result</p>
                  <p className="mt-1 font-mono text-base font-semibold text-text-primary">
                    {formatBytes(sizeReport.outputBytes)}
                  </p>
                </div>
                <div className="rounded-lg border border-border-subtle bg-inset p-3">
                  <p className="text-[11px] text-text-muted uppercase">Delta</p>
                  <p className="mt-1 font-mono text-base font-semibold text-success">
                    {sizeReport.savedBytes >= 0
                      ? `-${formatBytes(sizeReport.savedBytes)} (${sizeReport.savedPercent.toFixed(1)}%)`
                      : `+${formatBytes(-sizeReport.savedBytes)} (already compact)`}
                  </p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {tab === "edit" && (
        <div className="grid gap-5 lg:grid-cols-2">
          {/* Watermark */}
          <Card>
            <CardHeader>
              <h2 className="text-sm font-semibold text-text-primary">Watermark</h2>
            </CardHeader>
            <CardContent className="space-y-3">
              <input
                type="text"
                value={watermarkText}
                onChange={(e) => setWatermarkText(e.target.value)}
                placeholder="Watermark text"
                className="h-9 w-full rounded-lg border border-border-default bg-inset px-3 text-xs text-text-primary"
              />
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] text-text-muted">Size</label>
                  <input type="number" value={watermarkSize} onChange={(e) => setWatermarkSize(Number(e.target.value) || 44)} className="h-9 w-full rounded-lg border border-border-default bg-inset px-2 text-xs text-text-primary" />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-text-muted">Opacity</label>
                  <input type="number" step="0.05" min="0.05" max="1" value={watermarkOpacity} onChange={(e) => setWatermarkOpacity(Number(e.target.value) || 0.22)} className="h-9 w-full rounded-lg border border-border-default bg-inset px-2 text-xs text-text-primary" />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-text-muted">Angle°</label>
                  <input type="number" value={watermarkAngle} onChange={(e) => setWatermarkAngle(Number(e.target.value) || 0)} className="h-9 w-full rounded-lg border border-border-default bg-inset px-2 text-xs text-text-primary" />
                </div>
              </div>
              <Button
                variant="primary"
                size="sm"
                disabled={busy || !pdfInfo || pdfInfo.needsPassword}
                onClick={() =>
                  pdfInfo &&
                  void runAction("Add watermark", () =>
                    pdfAddWatermark({
                      inputPath: pdfInfo.path,
                      outputDir: ensureOutDir(),
                      outputName: outputName || "watermarked.pdf",
                      options: {
                        text: watermarkText,
                        fontSize: watermarkSize,
                        opacity: watermarkOpacity,
                        angleDeg: watermarkAngle,
                      },
                      pages: selectedSourcePages,
                      overwritePolicy,
                      password: activePassword,
                    })
                  )
                }
              >
                Apply watermark
              </Button>
            </CardContent>
          </Card>

          {/* Page numbers */}
          <Card>
            <CardHeader>
              <h2 className="text-sm font-semibold text-text-primary">Page numbers</h2>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] text-text-muted">Prefix</label>
                  <input type="text" value={pageNumPrefix} onChange={(e) => setPageNumPrefix(e.target.value)} className="h-9 w-full rounded-lg border border-border-default bg-inset px-2 text-xs text-text-primary" />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-text-muted">Start at</label>
                  <input type="number" min={1} value={pageNumStart} onChange={(e) => setPageNumStart(Math.max(1, Number(e.target.value) || 1))} className="h-9 w-full rounded-lg border border-border-default bg-inset px-2 text-xs text-text-primary" />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-text-muted">Position</label>
                  <select value={pageNumPosition} onChange={(e) => setPageNumPosition(e.target.value)} className="h-9 w-full rounded-lg border border-border-default bg-inset px-2 text-xs text-text-primary">
                    <option value="bottom_center">Bottom center</option>
                    <option value="bottom_right">Bottom right</option>
                    <option value="bottom_left">Bottom left</option>
                    <option value="top_center">Top center</option>
                    <option value="top_right">Top right</option>
                  </select>
                </div>
              </div>
              <Button
                variant="primary"
                size="sm"
                disabled={busy || !pdfInfo || pdfInfo.needsPassword}
                onClick={() =>
                  pdfInfo &&
                  void runAction("Add page numbers", () =>
                    pdfAddPageNumbers({
                      inputPath: pdfInfo.path,
                      outputDir: ensureOutDir(),
                      outputName: outputName || "numbered.pdf",
                      options: {
                        prefix: pageNumPrefix,
                        fontSize: 10,
                        position: pageNumPosition,
                        startAt: pageNumStart,
                      },
                      pages: selectedSourcePages,
                      overwritePolicy,
                      password: activePassword,
                    })
                  )
                }
              >
                Add page numbers
              </Button>
            </CardContent>
          </Card>

          {/* Header & Footer */}
          <Card>
            <CardHeader>
              <h2 className="text-sm font-semibold text-text-primary">Headers &amp; Footers</h2>
            </CardHeader>
            <CardContent className="space-y-3">
              <input type="text" value={headerText} onChange={(e) => setHeaderText(e.target.value)} placeholder="Header text (optional)" className="h-9 w-full rounded-lg border border-border-default bg-inset px-3 text-xs text-text-primary" />
              <input type="text" value={footerText} onChange={(e) => setFooterText(e.target.value)} placeholder="Footer text (optional)" className="h-9 w-full rounded-lg border border-border-default bg-inset px-3 text-xs text-text-primary" />
              <div className="flex items-center gap-3">
                <label className="text-xs text-text-muted">Font size</label>
                <input type="number" min={7} max={28} value={hfFontSize} onChange={(e) => setHfFontSize(Number(e.target.value) || 9)} className="h-8 w-20 rounded-lg border border-border-default bg-inset px-2 text-xs text-text-primary" />
                <Button
                  variant="primary"
                  size="sm"
                  disabled={busy || !pdfInfo || pdfInfo.needsPassword}
                  onClick={() =>
                    pdfInfo &&
                    void runAction("Add header/footer", () =>
                      pdfAddHeaderFooter({
                        inputPath: pdfInfo.path,
                        outputDir: ensureOutDir(),
                        outputName: outputName || "header_footer.pdf",
                        options: { headerText, footerText, fontSize: hfFontSize },
                        pages: selectedSourcePages,
                        overwritePolicy,
                        password: activePassword,
                      })
                    )
                  }
                >
                  Apply header/footer
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Text Annotation */}
          <Card>
            <CardHeader>
              <h2 className="text-sm font-semibold text-text-primary">Text Annotation (Sticky Note)</h2>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-4 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] text-text-muted">Page</label>
                  <input type="number" min={1} max={pdfInfo?.pageCount || 1} value={annotPage} onChange={(e) => setAnnotPage(Math.max(1, Number(e.target.value) || 1))} className="h-9 w-full rounded-lg border border-border-default bg-inset px-2 text-xs text-text-primary" />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-text-muted">X (pt)</label>
                  <input type="number" value={annotX} onChange={(e) => setAnnotX(Number(e.target.value) || 72)} className="h-9 w-full rounded-lg border border-border-default bg-inset px-2 text-xs text-text-primary" />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-text-muted">Y (pt)</label>
                  <input type="number" value={annotY} onChange={(e) => setAnnotY(Number(e.target.value) || 700)} className="h-9 w-full rounded-lg border border-border-default bg-inset px-2 text-xs text-text-primary" />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-text-muted">Author</label>
                  <input type="text" value={annotAuthor} onChange={(e) => setAnnotAuthor(e.target.value)} className="h-9 w-full rounded-lg border border-border-default bg-inset px-2 text-xs text-text-primary" />
                </div>
              </div>
              <input type="text" value={annotText} onChange={(e) => setAnnotText(e.target.value)} placeholder="Annotation note text…" className="h-9 w-full rounded-lg border border-border-default bg-inset px-3 text-xs text-text-primary" />
              <Button
                variant="primary"
                size="sm"
                disabled={busy || !pdfInfo || pdfInfo.needsPassword || !annotText.trim()}
                onClick={() =>
                  pdfInfo &&
                  void runAction("Add annotation", () =>
                    pdfAddAnnotation({
                      inputPath: pdfInfo.path,
                      outputDir: ensureOutDir(),
                      outputName: outputName || "annotated.pdf",
                      pageNumber: annotPage,
                      text: annotText,
                      author: annotAuthor,
                      xPt: annotX,
                      yPt: annotY,
                      overwritePolicy,
                      password: activePassword,
                    })
                  )
                }
              >
                Add sticky note
              </Button>
            </CardContent>
          </Card>

          {/* Metadata editor */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <h2 className="text-sm font-semibold text-text-primary">Edit PDF Metadata</h2>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <input type="text" value={metaTitle} onChange={(e) => setMetaTitle(e.target.value)} placeholder="Title" className="h-9 rounded-lg border border-border-default bg-inset px-3 text-xs text-text-primary" />
                <input type="text" value={metaAuthor} onChange={(e) => setMetaAuthor(e.target.value)} placeholder="Author" className="h-9 rounded-lg border border-border-default bg-inset px-3 text-xs text-text-primary" />
                <input type="text" value={metaSubject} onChange={(e) => setMetaSubject(e.target.value)} placeholder="Subject" className="h-9 rounded-lg border border-border-default bg-inset px-3 text-xs text-text-primary" />
                <input type="text" value={metaKeywords} onChange={(e) => setMetaKeywords(e.target.value)} placeholder="Keywords" className="h-9 rounded-lg border border-border-default bg-inset px-3 text-xs text-text-primary" />
              </div>
              <Button
                variant="primary"
                size="sm"
                disabled={busy || !pdfInfo || pdfInfo.needsPassword}
                onClick={() =>
                  pdfInfo &&
                  void runAction("Update PDF metadata", () =>
                    pdfUpdateMetadata({
                      inputPath: pdfInfo.path,
                      outputDir: ensureOutDir(),
                      outputName: outputName || "metadata.pdf",
                      metadata: {
                        title: metaTitle,
                        author: metaAuthor,
                        subject: metaSubject,
                        keywords: metaKeywords,
                      },
                      overwritePolicy,
                      password: activePassword,
                    })
                  )
                }
              >
                Save metadata
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "security" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <h2 className="text-sm font-semibold text-text-primary">AES-256 Password Protect</h2>
              <p className="text-xs text-text-secondary">
                Encrypts the output PDF using PDF V5 (AES-256) with a random 32-byte key.
              </p>
            </CardHeader>
            <CardContent className="space-y-3">
              <input type="password" value={protectUserPwd} onChange={(e) => setProtectUserPwd(e.target.value)} placeholder="User password (required to open)" className="h-9 w-full rounded-lg border border-border-default bg-inset px-3 text-xs text-text-primary" />
              <input type="password" value={protectOwnerPwd} onChange={(e) => setProtectOwnerPwd(e.target.value)} placeholder="Owner password (optional)" className="h-9 w-full rounded-lg border border-border-default bg-inset px-3 text-xs text-text-primary" />
              <div className="flex flex-wrap gap-4 text-xs text-text-secondary">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={allowPrint} onChange={(e) => setAllowPrint(e.target.checked)} />
                  Allow printing
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={allowCopy} onChange={(e) => setAllowCopy(e.target.checked)} />
                  Allow copying text
                </label>
              </div>
              <Button
                variant="primary"
                size="sm"
                disabled={busy || !pdfInfo || pdfInfo.needsPassword}
                onClick={() =>
                  pdfInfo &&
                  void runAction("Protect PDF", () =>
                    pdfProtect({
                      inputPath: pdfInfo.path,
                      outputDir: ensureOutDir(),
                      outputName: outputName || "protected.pdf",
                      userPassword: protectUserPwd,
                      ownerPassword: protectOwnerPwd,
                      allowPrint,
                      allowCopy,
                      overwritePolicy,
                      existingPassword: activePassword,
                    })
                  )
                }
              >
                Encrypt copy
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <h2 className="text-sm font-semibold text-text-primary">Unlock PDF</h2>
              <p className="text-xs text-text-secondary">
                Save an unlocked copy using a password you are authorized to use.
              </p>
            </CardHeader>
            <CardContent className="space-y-3">
              <input type="password" value={unlockPwd} onChange={(e) => setUnlockPwd(e.target.value)} placeholder="Current PDF password" className="h-9 w-full rounded-lg border border-border-default bg-inset px-3 text-xs text-text-primary" />
              <Button
                variant="primary"
                size="sm"
                disabled={busy || !pdfInfo || !unlockPwd}
                onClick={() =>
                  pdfInfo &&
                  void runAction("Unlock PDF", () =>
                    pdfUnlock({
                      inputPath: pdfInfo.path,
                      outputDir: ensureOutDir(),
                      outputName: outputName || "unlocked.pdf",
                      password: unlockPwd,
                      overwritePolicy,
                    })
                  )
                }
              >
                Unlock copy
              </Button>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader className="flex flex-row items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-semibold text-text-primary">
                  <Wrench className="h-4 w-4 text-accent" aria-hidden="true" />
                  Structural PDF Repair
                </h2>
                <p className="text-xs text-text-secondary">
                  Prunes orphaned objects, removes empty streams, renumbers IDs, and rebuilds the
                  cross-reference table. Severely truncated files may still fail to parse.
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                disabled={busy || !pdfInfo || pdfInfo.needsPassword}
                onClick={() =>
                  pdfInfo &&
                  void runAction("Repair PDF", async () => {
                    const rep = await pdfRepair({
                      inputPath: pdfInfo.path,
                      outputDir: ensureOutDir(),
                      outputName: outputName || "repaired.pdf",
                      overwritePolicy,
                      password: activePassword,
                    });
                    setRepairReport(rep);
                    return rep.outputPath;
                  })
                }
              >
                Run structural repair
              </Button>
            </CardHeader>
            {repairReport && (
              <CardContent className="space-y-1 text-xs text-text-secondary">
                <p className="font-mono text-text-primary">
                  Objects: {repairReport.objectsBefore} → {repairReport.objectsAfter} (pruned{" "}
                  {repairReport.prunedObjects}) · {repairReport.pageCount} pages
                </p>
                {repairReport.notes.map((n, i) => (
                  <p key={i}>• {n}</p>
                ))}
              </CardContent>
            )}
          </Card>
        </div>
      )}

      {tab === "inspect" && (
        <div className="space-y-5">
          {/* Properties & Signature Inspection */}
          <Card>
            <CardHeader>
              <h2 className="text-sm font-semibold text-text-primary">
                Document Properties &amp; Signatures
              </h2>
            </CardHeader>
            <CardContent className="space-y-4">
              {!pdfInfo ? (
                <p className="text-xs text-text-muted">Open a PDF to inspect its properties.</p>
              ) : (
                <>
                  <dl className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-lg border border-border-subtle bg-inset p-3">
                      <dt className="text-text-muted">Title</dt>
                      <dd className="mt-0.5 text-text-primary">{pdfInfo.metadata.title || "—"}</dd>
                    </div>
                    <div className="rounded-lg border border-border-subtle bg-inset p-3">
                      <dt className="text-text-muted">Author</dt>
                      <dd className="mt-0.5 text-text-primary">{pdfInfo.metadata.author || "—"}</dd>
                    </div>
                    <div className="rounded-lg border border-border-subtle bg-inset p-3">
                      <dt className="text-text-muted">Creator</dt>
                      <dd className="mt-0.5 text-text-primary">{pdfInfo.metadata.creator || "—"}</dd>
                    </div>
                    <div className="rounded-lg border border-border-subtle bg-inset p-3">
                      <dt className="text-text-muted">Producer</dt>
                      <dd className="mt-0.5 text-text-primary">{pdfInfo.metadata.producer || "—"}</dd>
                    </div>
                  </dl>

                  {pdfInfo.signatures.length === 0 ? (
                    <p className="text-xs text-text-muted">
                      No digital signature dictionaries found. (Note: Cryptographic X.509 signature
                      verification &amp; signing are not implemented in Phase 2.)
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {pdfInfo.signatures.map((sig) => (
                        <div
                          key={sig.fieldName}
                          className="rounded-lg border border-violet/30 bg-violet-soft p-3 text-xs"
                        >
                          <p className="font-semibold text-text-primary">{sig.fieldName}</p>
                          <p className="text-text-secondary">
                            Signer: {sig.signerName ?? "Unknown"} · SubFilter:{" "}
                            {sig.subFilter ?? "—"} · ByteRange:{" "}
                            {sig.hasByteRange ? "Present" : "Missing"}
                          </p>
                          <p className="mt-1 text-[11px] text-warning">
                            Field metadata only — cryptographic trust-chain verification is not
                            supported yet.
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>

          {/* Compare two PDFs */}
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-text-primary">Compare PDFs</h2>
                <p className="text-xs text-text-secondary">
                  Compares metadata fields and per-page extracted text lines.
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={!native || busy}
                  onClick={() =>
                    void pickPdfFiles(false).then((paths) => {
                      if (paths[0]) setCompareSecondPath(paths[0]);
                    })
                  }
                >
                  Choose second PDF
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={busy || !pdfInfo || !compareSecondPath}
                  onClick={() =>
                    pdfInfo &&
                    compareSecondPath &&
                    void runAction("Compare PDFs", async () => {
                      const res = await pdfCompare(
                        pdfInfo.path,
                        compareSecondPath,
                        activePassword,
                        undefined
                      );
                      setCompareResult(res);
                    })
                  }
                >
                  Compare
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              {compareSecondPath && (
                <p className="truncate font-mono text-text-muted">Against: {compareSecondPath}</p>
              )}
              {compareResult && (
                <div className="space-y-2">
                  <p className="font-medium text-text-primary">
                    Pages: {compareResult.firstPageCount} vs {compareResult.secondPageCount} ·{" "}
                    {compareResult.metadataDifferences.length} metadata difference(s)
                  </p>
                  {compareResult.metadataDifferences.map((diff, i) => (
                    <p key={i} className="font-mono text-[11px] text-warning">
                      {diff}
                    </p>
                  ))}
                  <div className="grid gap-2 sm:grid-cols-2">
                    {compareResult.pageDiffs.map((pd) => (
                      <div
                        key={pd.pageNumber}
                        className="rounded-lg border border-border-subtle bg-inset p-2.5"
                      >
                        <p className="font-mono font-semibold text-text-primary">
                          Page {pd.pageNumber}:{" "}
                          <span className={pd.identical ? "text-success" : "text-warning"}>
                            {pd.identical
                              ? "Identical text"
                              : `${pd.onlyInFirstLines} / ${pd.onlyInSecondLines} differing lines`}
                          </span>
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Optional Local OCR */}
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-text-primary">
                  OCR (Optional Local Tesseract)
                </h2>
                <p className="text-xs text-text-secondary">
                  Renders pages locally with hayro and passes temporary PNGs to your installed
                  Tesseract binary on PATH.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={ocrLang}
                  onChange={(e) => setOcrLang(e.target.value)}
                  className="h-8 w-20 rounded-lg border border-border-default bg-inset px-2 font-mono text-xs text-text-primary"
                  aria-label="OCR language code"
                />
                <Button
                  variant="primary"
                  size="sm"
                  disabled={busy || !pdfInfo || pdfInfo.needsPassword}
                  onClick={() =>
                    pdfInfo &&
                    void runAction("OCR PDF", async () => {
                      const pages = await pdfOcr({
                        inputPath: pdfInfo.path,
                        pages: selectedSourcePages,
                        language: ocrLang,
                        password: activePassword,
                      });
                      setOcrPages(pages);
                    })
                  }
                >
                  Run OCR
                </Button>
              </div>
            </CardHeader>
            {ocrPages.length > 0 && (
              <CardContent className="space-y-2">
                {ocrPages.map((p) => (
                  <div key={p.pageNumber} className="rounded-lg border border-border-subtle bg-inset p-3">
                    <p className="mb-1 font-mono text-[11px] font-semibold text-accent">
                      Page {p.pageNumber} (OCR)
                    </p>
                    <pre className="max-h-48 overflow-auto whitespace-pre-wrap font-mono text-xs text-text-primary">
                      {p.text || "(No text recognized)"}
                    </pre>
                  </div>
                ))}
              </CardContent>
            )}
          </Card>
        </div>
      )}

      {/* Full-size page preview modal */}
      {previewPage !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Page ${previewPage} preview`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-6 backdrop-blur-[2px]"
          onClick={() => setPreviewPage(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-border-default bg-surface shadow-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border-subtle px-4 py-3">
              <span className="text-sm font-semibold text-text-primary">
                Page {previewPage} preview
              </span>
              <Button variant="ghost" size="icon" aria-label="Close preview" onClick={() => setPreviewPage(null)}>
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            <div className="fk-scroll flex items-center justify-center bg-inset p-4">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt={`PDF page ${previewPage}`}
                  className="max-h-[75vh] rounded border border-border-subtle object-contain shadow-sm"
                />
              ) : (
                <p className="py-16 text-xs text-text-muted">Rendering page…</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
