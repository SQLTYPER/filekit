import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Archive,
  Copy,
  FileJson,
  FileSearch,
  FileText,
  FolderOpen,
  ScanText,
  Star,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { archiveInspect } from "@/services/archiveService";
import { docInspectAny } from "@/services/documentService";
import { openOutputDirectoryPicker, revealInExplorer } from "@/services/fileService";
import { pickExecutable } from "@/services/mediaService";
import { isNativeRuntime } from "@/services/native";
import {
  extractArchiveEntryPreview,
  extractExportJson,
  extractMetadataReport,
  extractStructured,
  ocrEngineStatus,
  ocrImageToPdf,
  ocrRecognizeImage,
  ocrRecognizePdfPages,
  ocrScanPdf,
  ocrSetEngineConfig,
  pickOcrImages,
  pickSingleFile,
  pickTessdataDir,
} from "@/services/ocrService";
import { useAppState } from "@/stores/appStore";
import { useSettings } from "@/stores/settingsStore";
import type { ArchiveInfo } from "@/types/archive";
import type { UnifiedDocInfo } from "@/types/document";
import type {
  OcrEngineStatus,
  OcrPreprocessOptions,
  OcrResult,
  PdfScanReport,
  StructuredExtraction,
  UnifiedMetadataReport,
} from "@/types/ocr";
import type { OverwritePolicy } from "@/types/processing";
import { cn } from "@/utils/cn";
import { formatBytes } from "@/utils/format";

type OcrTab = "image-ocr" | "pdf-ocr" | "doc-extract" | "data-extract" | "archive-preview" | "metadata";

const TABS: { id: OcrTab; label: string; icon: typeof ScanText }[] = [
  { id: "image-ocr", label: "Image OCR", icon: ScanText },
  { id: "pdf-ocr", label: "PDF Scan & OCR", icon: FileText },
  { id: "doc-extract", label: "Document Extract", icon: FileText },
  { id: "data-extract", label: "Structured Data", icon: FileJson },
  { id: "archive-preview", label: "Archive Preview", icon: Archive },
  { id: "metadata", label: "Metadata Inspector", icon: FileSearch },
];

export function OcrToolkitPage() {
  const { isFavourite, toggleFavourite, recordActivity } = useAppState();
  const { settings } = useSettings();
  const native = isNativeRuntime();
  const pinned = isFavourite("ocr");

  const [tab, setTab] = useState<OcrTab>("pdf-ocr");
  const [engine, setEngine] = useState<OcrEngineStatus | null>(null);
  const [outputDir, setOutputDir] = useState(settings.defaultOutputDirectory ?? "");
  const [overwritePolicy] = useState<OverwritePolicy>(
    settings.confirmBeforeOverwrite ? "rename" : "overwrite"
  );
  const [language, setLanguage] = useState("eng");
  const [preprocess, setPreprocess] = useState<OcrPreprocessOptions>({
    grayscale: true,
    enhanceContrast: false,
    threshold: null,
    invert: false,
    rotateDegrees: null,
    resizeScale: null,
    blurSigma: null,
  });

  // Tab states
  const [ocrResults, setOcrResults] = useState<OcrResult[]>([]);
  const [pdfScan, setPdfScan] = useState<PdfScanReport | null>(null);
  const [pdfDpi, setPdfDpi] = useState(200);
  const [docExtract, setDocExtract] = useState<UnifiedDocInfo | null>(null);
  const [dataExtract, setDataExtract] = useState<StructuredExtraction | null>(null);
  const [archiveInfo, setArchiveInfo] = useState<ArchiveInfo | null>(null);
  const [archivePreviewText, setArchivePreviewText] = useState<string | null>(null);
  const [metaReport, setMetaReport] = useState<UnifiedMetadataReport | null>(null);

  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastPath, setLastPath] = useState<string | null>(null);

  const refreshEngine = useCallback(() => {
    if (!native) return;
    ocrEngineStatus().then(setEngine).catch(() => {});
  }, [native]);

  useEffect(() => {
    refreshEngine();
  }, [refreshEngine]);

  const ok = (msg: string, reveal?: string) => {
    setErrorMsg(null);
    setStatusMsg(msg);
    setLastPath(reveal ?? null);
  };
  const fail = (msg: string) => {
    setStatusMsg(null);
    setErrorMsg(msg);
    setLastPath(null);
  };

  const ensureDir = async (): Promise<string | null> => {
    if (outputDir) return outputDir;
    const res = await openOutputDirectoryPicker();
    if (res.directory) {
      setOutputDir(res.directory);
      return res.directory;
    }
    if (res.error) fail(res.error);
    return null;
  };

  const copyVal = async (val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      ok("Copied extracted text to clipboard.");
    } catch {
      fail("Could not access clipboard.");
    }
  };

  const handleSetTesseract = async () => {
    const exe = await pickExecutable("Select tesseract.exe");
    if (!exe) return;
    try {
      const next = await ocrSetEngineConfig({
        tesseractPath: exe,
        tessdataDir: engine?.tessdataDir ?? null,
        whisperPath: engine?.whisperPath ?? null,
      });
      setEngine(next);
      ok(`Configured Tesseract: ${next.tesseractVersion ?? "verified"}`);
    } catch (err) {
      fail(String(err));
    }
  };

  const handleSetTessdata = async () => {
    const dir = await pickTessdataDir();
    if (!dir) return;
    try {
      const next = await ocrSetEngineConfig({
        tesseractPath: engine?.tesseractPath ?? null,
        tessdataDir: dir,
        whisperPath: engine?.whisperPath ?? null,
      });
      setEngine(next);
      ok(`Updated tessdata dir (${next.installedLanguages.length} language pack(s)).`);
    } catch (err) {
      fail(String(err));
    }
  };

  const handleImageOcr = async (makePdf: boolean) => {
    const picked = await pickOcrImages();
    if (picked.length === 0) return;
    setBusy(true);
    try {
      if (makePdf) {
        const dir = await ensureDir();
        if (!dir) return;
        const stem = picked[0].split(/[\\/]/).pop()?.replace(/\.[^.]+$/, "") ?? "ocr";
        const out = await ocrImageToPdf({
          path: picked[0],
          language,
          outputDir: dir,
          outputName: `${stem}-searchable.pdf`,
          overwritePolicy,
        });
        ok("Created searchable PDF via local Tesseract.", out);
        recordActivity({ label: "Searchable PDF OCR", detail: `${stem}-searchable.pdf`, kind: "job" });
      } else {
        const list: OcrResult[] = [];
        for (const p of picked) {
          list.push(await ocrRecognizeImage({ path: p, language, preprocess }));
        }
        setOcrResults(list);
        ok(`OCR completed on ${list.length} image(s).`);
        recordActivity({ label: "Image OCR", detail: `${list.length} image(s)`, kind: "job" });
      }
    } catch (err) {
      fail(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleScanPdf = async () => {
    const p = await pickSingleFile("Select a PDF file", ["pdf"]);
    if (!p) return;
    setBusy(true);
    try {
      const rep = await ocrScanPdf(p);
      setPdfScan(rep);
      ok(`Scanned ${rep.pageCount} page(s): ${rep.pagesWithText} contain selectable text.`);
    } catch (err) {
      fail(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleOcrPdfPages = async () => {
    if (!pdfScan) return;
    setBusy(true);
    try {
      const pagesToOcr = pdfScan.pages.filter((p) => p.charCount < 25).map((p) => p.pageNumber);
      const targetPages = pagesToOcr.length > 0 ? pagesToOcr : pdfScan.pages.map((p) => p.pageNumber);
      const results = await ocrRecognizePdfPages({
        path: pdfScan.path,
        pages: targetPages,
        dpi: pdfDpi,
        language,
        preprocess,
      });
      setOcrResults(results);
      ok(`Ran local OCR on ${results.length} PDF page(s).`);
    } catch (err) {
      fail(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleDocExtract = async () => {
    const p = await pickSingleFile("Select a document", ["docx", "pptx", "odt", "epub", "rtf", "xlsx", "xls", "ods", "csv", "tsv", "txt", "md", "html"]);
    if (!p) return;
    setBusy(true);
    try {
      const info = await docInspectAny(p);
      setDocExtract(info);
      ok(`Extracted text & structure from ${info.fileName}.`);
    } catch (err) {
      fail(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleDataExtract = async () => {
    const p = await pickSingleFile("Select structured file", ["json", "xml", "yaml", "yml", "csv", "tsv", "md", "html", "htm"]);
    if (!p) return;
    setBusy(true);
    try {
      const res = await extractStructured(p);
      setDataExtract(res);
      ok(`${res.format}: ${res.summary}`);
    } catch (err) {
      fail(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleOpenArchive = async () => {
    const p = await pickSingleFile("Select a ZIP archive", ["zip"]);
    if (!p) return;
    setBusy(true);
    try {
      const info = await archiveInspect(p);
      setArchiveInfo(info);
      setArchivePreviewText(null);
      ok(`Inspected ${info.entryCount} entries in ${info.fileName}.`);
    } catch (err) {
      fail(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handlePreviewEntry = async (entryPath: string) => {
    if (!archiveInfo) return;
    try {
      const txt = await extractArchiveEntryPreview(archiveInfo.path, entryPath);
      setArchivePreviewText(txt);
      ok(`Previewing ${entryPath} (no extraction written to disk).`);
    } catch (err) {
      fail(String(err));
    }
  };

  const handleMetadata = async () => {
    const p = await pickSingleFile("Select any file to inspect");
    if (!p) return;
    setBusy(true);
    try {
      const rep = await extractMetadataReport(p);
      setMetaReport(rep);
      ok(`Extracted metadata & SHA-256 for ${rep.fileName}.`);
    } catch (err) {
      fail(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleExportJson = async (data: unknown, name: string) => {
    const dir = await ensureDir();
    if (!dir) return;
    try {
      const out = await extractExportJson({ data, outputDir: dir, outputName: name, overwritePolicy });
      ok(`Exported ${name}.`, out);
    } catch (err) {
      fail(String(err));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="OCR & Extraction Toolkit"
        description="Detect scanned PDFs, run optional local Tesseract OCR, extract document/structured data, preview ZIP entries safely, and inspect unified metadata."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {engine && (
              <Badge variant={engine.tesseractFound ? "success" : "warning"}>
                {engine.tesseractFound ? "Tesseract ready" : "Tesseract not installed (optional)"}
              </Badge>
            )}
            <Button
              variant={pinned ? "secondary" : "ghost"}
              size="sm"
              onClick={() => toggleFavourite("ocr")}
              aria-pressed={pinned}
            >
              <Star className={cn("h-3.5 w-3.5", pinned && "fill-accent text-accent")} />
              {pinned ? "Favourited" : "Favourite"}
            </Button>
          </div>
        }
      />

      {/* Engine configuration banner */}
      {engine && (
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="font-medium text-text-primary">
                {engine.tesseractFound
                  ? `${engine.tesseractVersion ?? "Tesseract"} · Languages: ${engine.installedLanguages.join(", ") || "default"}`
                  : "Tesseract OCR not detected locally — OCR tabs require a local install (Apache-2.0)."}
              </p>
              <p className="text-[11px] text-text-muted">{engine.whisperNote}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={handleSetTesseract} disabled={!native}>
                Set tesseract.exe
              </Button>
              <Button size="sm" variant="secondary" onClick={handleSetTessdata} disabled={!native}>
                Set tessdata
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="OCR & Extraction sections">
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

      {tab === "image-ocr" && (
        <Card>
          <CardHeader className="pb-2">
            <h3 className="text-sm font-medium text-text-primary">Image OCR (Optional Local Tesseract)</h3>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            {!engine?.tesseractFound && (
              <div className="flex items-start gap-2 rounded border border-warning/40 bg-warning-soft p-2.5 text-warning">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Tesseract is not installed on this system. FileKit never simulates OCR or calls cloud APIs — install Tesseract locally and point FileKit to `tesseract.exe` above.
                </span>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-1.5">
                <span className="text-text-muted">Lang:</span>
                <input value={language} onChange={(e) => setLanguage(e.target.value)} className="w-24 rounded border border-border-subtle bg-inset px-2 py-1" />
              </label>
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={preprocess.grayscale} onChange={(e) => setPreprocess((p) => ({ ...p, grayscale: e.target.checked }))} /> Grayscale</label>
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={preprocess.enhanceContrast} onChange={(e) => setPreprocess((p) => ({ ...p, enhanceContrast: e.target.checked }))} /> Contrast</label>
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={preprocess.invert} onChange={(e) => setPreprocess((p) => ({ ...p, invert: e.target.checked }))} /> Invert</label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={preprocess.threshold !== null}
                  onChange={(e) => setPreprocess((p) => ({ ...p, threshold: e.target.checked ? 140 : null }))}
                />
                Threshold
              </label>
              <select
                value={preprocess.rotateDegrees ?? ""}
                onChange={(e) => setPreprocess((p) => ({ ...p, rotateDegrees: e.target.value ? Number(e.target.value) : null }))}
                className="rounded border border-border-subtle bg-inset px-2 py-1"
              >
                <option value="">No rotate</option>
                <option value="90">Rotate 90°</option>
                <option value="180">Rotate 180°</option>
                <option value="270">Rotate 270°</option>
              </select>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => void handleImageOcr(false)} disabled={!native || busy || !engine?.tesseractFound}>
                OCR Image(s) → Text
              </Button>
              <Button size="sm" variant="secondary" onClick={() => void handleImageOcr(true)} disabled={!native || busy || !engine?.tesseractFound}>
                Image → Searchable PDF
              </Button>
            </div>
            {ocrResults.map((r, i) => (
              <div key={i} className="space-y-1.5 rounded border border-border-subtle bg-inset p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-text-primary">{r.sourcePath.split(/[\\/]/).pop()}</span>
                  <div className="flex items-center gap-1.5">
                    <Badge variant="neutral">{r.wordCount} words</Badge>
                    {r.meanConfidence !== null && <Badge variant="accent">{r.meanConfidence}% conf</Badge>}
                    <Button size="sm" variant="ghost" onClick={() => void copyVal(r.text)}>
                      <Copy className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
                <pre className="max-h-40 overflow-auto whitespace-pre-wrap font-mono text-[11px] text-text-secondary">{r.text || "(No text recognized)"}</pre>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {tab === "pdf-ocr" && (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-2">
            <h3 className="text-sm font-medium text-text-primary">PDF Text Extraction &amp; Scanned-Page Detection</h3>
            <div className="flex flex-wrap items-center gap-2">
              <input type="number" min={100} max={350} value={pdfDpi} onChange={(e) => setPdfDpi(Number(e.target.value) || 200)} className="w-20 rounded border border-border-subtle bg-inset px-2 py-1 text-xs" title="OCR DPI" />
              <Button size="sm" onClick={handleScanPdf} disabled={!native || busy}>
                <FolderOpen className="h-3.5 w-3.5" /> Scan PDF
              </Button>
              {pdfScan && (
                <Button size="sm" variant="secondary" onClick={handleOcrPdfPages} disabled={busy || !engine?.tesseractFound}>
                  OCR Scanned Pages
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            {pdfScan ? (
              <>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="neutral">{pdfScan.pageCount} pages</Badge>
                  <Badge variant="accent">{pdfScan.pagesWithText} with selectable text</Badge>
                  <Badge variant={pdfScan.likelyScanned ? "warning" : "success"}>
                    {pdfScan.likelyScanned ? "Likely scanned PDF" : "Embedded text PDF"}
                  </Badge>
                </div>
                <div className="max-h-72 space-y-2 overflow-auto">
                  {pdfScan.pages.map((p) => (
                    <div key={p.pageNumber} className="rounded border border-border-subtle bg-inset p-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-text-primary">Page {p.pageNumber}</span>
                        <Badge variant={p.charCount >= 25 ? "neutral" : "warning"}>{p.charCount} chars</Badge>
                      </div>
                      {p.text && <p className="mt-1 line-clamp-4 font-mono text-[11px] text-text-secondary">{p.text}</p>}
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-text-muted">Works immediately with pure-Rust `lopdf` — detects which pages contain selectable text versus blank/scanned image pages.</p>
            )}
          </CardContent>
        </Card>
      )}

      {tab === "doc-extract" && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <h3 className="text-sm font-medium text-text-primary">Unified Document Text Extractor</h3>
            <Button size="sm" onClick={handleDocExtract} disabled={!native || busy}>
              <FolderOpen className="h-3.5 w-3.5" /> Extract Document
            </Button>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            {docExtract ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="accent">{docExtract.format}</Badge>
                    {docExtract.wordCount !== null && <Badge variant="neutral">{docExtract.wordCount} words</Badge>}
                    {docExtract.slideCount !== null && <Badge variant="neutral">{docExtract.slideCount} slides</Badge>}
                    {docExtract.sheetCount !== null && <Badge variant="neutral">{docExtract.sheetCount} sheets</Badge>}
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => void copyVal(docExtract.textPreview)}>
                    <Copy className="h-3.5 w-3.5" /> Copy Preview
                  </Button>
                </div>
                <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded border border-border-subtle bg-inset p-3 font-mono text-[11px] text-text-secondary">
                  {docExtract.textPreview || "(No plain text extracted — use Spreadsheet/Media tabs for tabular/media content.)"}
                </pre>
              </>
            ) : (
              <p className="text-text-muted">Reuses Phase 5 engines to extract text from DOCX, PPTX, ODT, EPUB, RTF, XLSX/XLS/ODS, CSV, MD, HTML, and TXT.</p>
            )}
          </CardContent>
        </Card>
      )}

      {tab === "data-extract" && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <h3 className="text-sm font-medium text-text-primary">Structured Data Extractor (JSON / XML / YAML / CSV / HTML / MD)</h3>
            <Button size="sm" onClick={handleDataExtract} disabled={!native || busy}>
              <FolderOpen className="h-3.5 w-3.5" /> Extract Structure
            </Button>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            {dataExtract && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant="accent">{dataExtract.format}: {dataExtract.summary}</Badge>
                  <Button size="sm" variant="secondary" onClick={() => void handleExportJson(dataExtract, "structured-extract.json")}>
                    Export JSON
                  </Button>
                </div>
                {dataExtract.items.length > 0 && (
                  <div className="max-h-56 overflow-auto rounded border border-border-subtle">
                    <table className="w-full text-left font-mono text-[11px]">
                      <tbody>
                        {dataExtract.items.map(([k, v], i) => (
                          <tr key={i} className="border-b border-border-subtle last:border-b-0">
                            <td className="px-2.5 py-1 text-accent">{k}</td>
                            <td className="max-w-[320px] truncate px-2.5 py-1 text-text-secondary">{v}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {dataExtract.links.length > 0 && (
                  <div className="rounded border border-border-subtle bg-inset p-2.5 font-mono text-[11px] text-text-secondary">
                    <p className="mb-1 font-sans font-medium text-text-primary">Extracted Links ({dataExtract.links.length})</p>
                    {dataExtract.links.map((l, i) => <p key={i} className="truncate">{l}</p>)}
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      )}

      {tab === "archive-preview" && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <h3 className="text-sm font-medium text-text-primary">Safe Archive Text Preview (ZIP, 256 KiB cap)</h3>
            <Button size="sm" onClick={handleOpenArchive} disabled={!native || busy}>
              <FolderOpen className="h-3.5 w-3.5" /> Open ZIP
            </Button>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            {archiveInfo && (
              <div className="grid gap-3 lg:grid-cols-2">
                <ul className="max-h-64 space-y-1 overflow-auto rounded border border-border-subtle bg-inset p-2 font-mono text-[11px]">
                  {archiveInfo.entries.filter((e) => !e.isDir).slice(0, 100).map((e) => (
                    <li key={e.path} className="flex items-center justify-between gap-2 px-1 py-0.5">
                      <span className="truncate">{e.path}</span>
                      <Button size="sm" variant="ghost" onClick={() => void handlePreviewEntry(e.path)}>
                        Preview
                      </Button>
                    </li>
                  ))}
                </ul>
                <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded border border-border-subtle bg-inset p-3 font-mono text-[11px] text-text-secondary">
                  {archivePreviewText ?? "Click Preview on a text entry (zip-slip & size guards enforced)."}
                </pre>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {tab === "metadata" && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <h3 className="text-sm font-medium text-text-primary">Unified Metadata Inspector</h3>
            <Button size="sm" onClick={handleMetadata} disabled={!native || busy}>
              <FolderOpen className="h-3.5 w-3.5" /> Inspect File
            </Button>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            {metaReport && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="accent">{metaReport.detectedKind}</Badge>
                    <Badge variant="neutral">{formatBytes(metaReport.fileSizeBytes)}</Badge>
                    <Badge variant="neutral">{metaReport.detectedMime}</Badge>
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => void handleExportJson(metaReport, "metadata-report.json")}>
                    Export JSON
                  </Button>
                </div>
                {metaReport.privacyAlerts.length > 0 && (
                  <ul className="space-y-1 rounded border border-warning/40 bg-warning-soft p-2.5 text-[11px] text-warning">
                    {metaReport.privacyAlerts.map((a, i) => <li key={i}>• {a}</li>)}
                  </ul>
                )}
                {metaReport.sha256 && (
                  <p className="break-all rounded border border-border-subtle bg-inset px-3 py-2 font-mono text-[10px] text-text-secondary">
                    SHA-256: {metaReport.sha256}
                  </p>
                )}
                {metaReport.fields.length > 0 && (
                  <dl className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {metaReport.fields.map(([k, v]) => (
                      <div key={k} className="rounded border border-border-subtle bg-inset px-2.5 py-2">
                        <dt className="text-[10px] uppercase tracking-wider text-text-muted">{k}</dt>
                        <dd className="truncate text-text-primary">{v}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
