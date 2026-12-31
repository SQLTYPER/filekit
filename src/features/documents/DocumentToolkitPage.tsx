import { useEffect, useState } from "react";
import {
  ArrowRightLeft,
  Code2,
  FileCode2,
  FileSearch,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Info,
  Presentation,
  Star,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  docCheckLibreOffice,
  docConvert,
  docExportInspectionJson,
  docExtractOfficeMedia,
  docInspectAny,
  pickDocuments,
} from "@/services/documentService";
import { openOutputDirectoryPicker, revealInExplorer } from "@/services/fileService";
import { isNativeRuntime } from "@/services/native";
import { useAppState } from "@/stores/appStore";
import { useSettings } from "@/stores/settingsStore";
import type { BatchConvertItem, LibreOfficeStatus, UnifiedDocInfo } from "@/types/document";
import type { OverwritePolicy } from "@/types/processing";
import { cn } from "@/utils/cn";
import { formatBytes } from "@/utils/format";
import { PresentationTab, SpreadsheetTab, WordDocxTab } from "./components/DocOfficeTabs";
import {
  MarkdownToolsTab,
  ResultBanner,
  TextToolsTab,
} from "./components/DocTextAndMarkdownTabs";

type DocTab =
  | "converter"
  | "docx"
  | "spreadsheets"
  | "text"
  | "markdown"
  | "pptx"
  | "inspector";

const TABS: { id: DocTab; label: string; icon: typeof FileText }[] = [
  { id: "converter", label: "Converter", icon: ArrowRightLeft },
  { id: "docx", label: "Word (DOCX)", icon: FileText },
  { id: "spreadsheets", label: "Spreadsheets", icon: FileSpreadsheet },
  { id: "text", label: "Text Tools", icon: Code2 },
  { id: "markdown", label: "Markdown", icon: FileCode2 },
  { id: "pptx", label: "Presentations", icon: Presentation },
  { id: "inspector", label: "Inspector", icon: FileSearch },
];

const TARGET_FORMATS = ["pdf", "txt", "html", "md", "csv", "tsv", "xlsx"];

export function DocumentToolkitPage() {
  const { isFavourite, toggleFavourite, recordActivity } = useAppState();
  const { settings } = useSettings();
  const native = isNativeRuntime();
  const pinned = isFavourite("documents");

  const [tab, setTab] = useState<DocTab>("converter");
  const [outputDir, setOutputDir] = useState(settings.defaultOutputDirectory ?? "");
  const [overwritePolicy, setOverwritePolicy] = useState<OverwritePolicy>(
    settings.confirmBeforeOverwrite ? "rename" : "overwrite"
  );
  const [libreOffice, setLibreOffice] = useState<LibreOfficeStatus | null>(null);

  const [convertPaths, setConvertPaths] = useState<string[]>([]);
  const [targetFormat, setTargetFormat] = useState("pdf");
  const [outputSuffix, setOutputSuffix] = useState("");
  const [convertResults, setConvertResults] = useState<BatchConvertItem[]>([]);
  const [inspected, setInspected] = useState<UnifiedDocInfo | null>(null);

  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastPath, setLastPath] = useState<string | null>(null);

  useEffect(() => {
    if (!native) return;
    docCheckLibreOffice()
      .then(setLibreOffice)
      .catch(() => {});
  }, [native]);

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

  const handleRecord = (action: string, fileName: string) => {
    recordActivity({
      label: `${action}: ${fileName}`,
      detail: "Completed locally on device",
      kind: "job",
    });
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

  const handlePickConvert = async () => {
    const picked = await pickDocuments(true);
    if (picked.length > 0) {
      setConvertPaths(picked);
      setConvertResults([]);
    }
  };

  const handleBatchConvert = async () => {
    if (convertPaths.length === 0) return;
    const dir = await ensureOutputDir();
    if (!dir) return;
    setBusy(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const results = await docConvert({
        paths: convertPaths,
        targetFormat,
        outputDir: dir,
        outputSuffix: outputSuffix.trim() || undefined,
        overwritePolicy,
      });
      setConvertResults(results);
      const ok = results.filter((r) => !r.error);
      if (ok.length > 0) {
        handleSuccess(
          `Converted ${ok.length}/${results.length} document(s) to .${targetFormat}.`,
          ok[0].outputPath ?? undefined
        );
        handleRecord(`Batch → .${targetFormat}`, `${ok.length} file(s)`);
      } else {
        handleError(results[0]?.error ?? "No documents were converted.");
      }
    } catch (err) {
      handleError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleInspectAny = async () => {
    const picked = await pickDocuments(false);
    if (!picked[0]) return;
    setBusy(true);
    try {
      const info = await docInspectAny(picked[0]);
      setInspected(info);
      handleSuccess(`Inspected ${info.fileName}.`);
    } catch (err) {
      handleError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleExportReport = async () => {
    if (!inspected) return;
    const dir = await ensureOutputDir();
    if (!dir) return;
    const stem = inspected.fileName.replace(/\.[^.]+$/, "");
    try {
      const out = await docExportInspectionJson({
        info: inspected,
        outputDir: dir,
        outputName: `${stem}-inspection.json`,
        overwritePolicy,
      });
      handleSuccess("Exported document inspection report as JSON.", out);
      handleRecord("Export Inspection JSON", `${stem}-inspection.json`);
    } catch (err) {
      handleError(String(err));
    }
  };

  const handleExtractInspectorMedia = async () => {
    if (!inspected) return;
    const dir = await ensureOutputDir();
    if (!dir) return;
    try {
      const files = await docExtractOfficeMedia({
        path: inspected.path,
        outputDir: dir,
        overwritePolicy,
      });
      if (files.length === 0) {
        handleSuccess("No embedded media files found.");
      } else {
        handleSuccess(`Extracted ${files.length} embedded media file(s).`, files[0]);
      }
    } catch (err) {
      handleError(String(err));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Document Toolkit"
        description="Inspect, convert, edit, and clean Office documents, spreadsheets, CSVs, presentations, text, and Markdown on-device."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {libreOffice && (
              <Badge variant={libreOffice.installed ? "success" : "neutral"}>
                <Info className="h-3 w-3" />
                {libreOffice.installed ? "LibreOffice detected" : "Pure-Rust mode (no LibreOffice)"}
              </Badge>
            )}
            <Button
              variant={pinned ? "secondary" : "ghost"}
              size="sm"
              onClick={() => toggleFavourite("documents")}
              aria-pressed={pinned}
            >
              <Star className={cn("h-3.5 w-3.5", pinned && "fill-[var(--accent)] text-[var(--accent)]")} />
              {pinned ? "Favourited" : "Favourite"}
            </Button>
          </div>
        }
      />

      {/* Output destination bar */}
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <Button size="sm" variant="secondary" onClick={() => void ensureOutputDir()} disabled={!native}>
              <FolderOpen className="h-3.5 w-3.5" />
              Output folder
            </Button>
            <span className="truncate font-mono text-[11px] text-[var(--text-muted)]">
              {outputDir || "Choose output folder when saving"}
            </span>
          </div>
          <label className="flex items-center gap-2 text-[var(--text-secondary)]">
            <span>Collisions:</span>
            <select
              value={overwritePolicy}
              onChange={(e) => setOverwritePolicy(e.target.value as OverwritePolicy)}
              className="rounded border border-[var(--border-subtle)] bg-[var(--surface-sunken)] px-2 py-1 text-xs"
            >
              <option value="rename">Auto-rename (safe)</option>
              <option value="fail">Stop on conflict</option>
              <option value="overwrite">Overwrite existing</option>
            </select>
          </label>
        </CardContent>
      </Card>

      {/* Tabs */}
      <div data-walkthrough="document-tabs" className="flex flex-wrap gap-1.5" role="tablist" aria-label="Document Toolkit sections">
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
              "inline-flex items-center gap-1.5 rounded-[var(--radius-md)] border px-3 py-1.5 text-xs font-medium transition-colors",
              tab === id
                ? "border-[var(--accent)]/50 bg-[var(--accent-muted)] text-[var(--accent)]"
                : "border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      <ResultBanner statusMsg={statusMsg} errorMsg={errorMsg} lastPath={lastPath} />

      {tab === "converter" && (
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <h3 className="text-sm font-medium text-[var(--text-primary)]">Batch Document Converter</h3>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="secondary" onClick={handlePickConvert} disabled={!native || busy}>
                  <FolderOpen className="h-3.5 w-3.5" />
                  Select Document(s)
                </Button>
                <span className="text-[var(--text-muted)]">Target format:</span>
                <select
                  value={targetFormat}
                  onChange={(e) => setTargetFormat(e.target.value)}
                  className="rounded border border-[var(--border-subtle)] bg-[var(--surface-sunken)] px-2.5 py-1.5 text-xs"
                >
                  {TARGET_FORMATS.map((f) => (
                    <option key={f} value={f}>
                      .{f.toUpperCase()}
                    </option>
                  ))}
                </select>
                <input
                  value={outputSuffix}
                  onChange={(e) => setOutputSuffix(e.target.value)}
                  placeholder="Optional suffix (e.g. -out)"
                  className="w-40 rounded border border-[var(--border-subtle)] bg-[var(--surface-sunken)] px-2.5 py-1.5 text-xs"
                />
                <Button size="sm" onClick={handleBatchConvert} disabled={!native || busy || convertPaths.length === 0}>
                  {busy ? "Converting..." : `Convert ${convertPaths.length || ""} File(s)`}
                </Button>
              </div>
              <p className="text-[11px] text-[var(--text-muted)]">
                Supported pairs: DOCX→TXT/HTML/MD/PDF, PPTX→TXT/MD/PDF, MD→HTML/TXT/PDF, HTML→MD/TXT/PDF, TXT→PDF, ODT/RTF/EPUB→TXT, XLSX/XLS/ODS→CSV/TSV/PDF, CSV/TSV→XLSX.
                {!libreOffice?.installed &&
                  " Office→PDF exports clean text layouts via pure-Rust lopdf (install LibreOffice locally for full visual fidelity)."}
              </p>
              {convertPaths.length > 0 && (
                <ul className="max-h-36 space-y-1 overflow-auto rounded border border-[var(--border-subtle)] bg-[var(--surface-sunken)] p-2.5 font-mono text-[11px] text-[var(--text-secondary)]">
                  {convertPaths.map((p) => (
                    <li key={p} className="truncate">
                      {p}
                    </li>
                  ))}
                </ul>
              )}
              {convertResults.length > 0 && (
                <div className="space-y-1.5 pt-2">
                  {convertResults.map((r) => (
                    <div
                      key={r.inputPath}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--border-subtle)] bg-[var(--surface-sunken)] px-3 py-2"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-mono text-[11px] text-[var(--text-primary)]">
                          {r.inputPath.split(/[\\/]/).pop()}
                        </p>
                        {r.error ? (
                          <p className="text-[11px] text-[var(--danger)]">{r.error}</p>
                        ) : (
                          <p className="text-[11px] text-[var(--text-muted)]">
                            {formatBytes(r.outputBytes)} {r.note ? `· ${r.note}` : ""}
                          </p>
                        )}
                      </div>
                      {r.outputPath && (
                        <Button size="sm" variant="secondary" onClick={() => void revealInExplorer(r.outputPath!)}>
                          Reveal
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "docx" && (
        <WordDocxTab
          native={native}
          outputDir={outputDir}
          overwritePolicy={overwritePolicy}
          onEnsureOutputDir={ensureOutputDir}
          onSuccess={handleSuccess}
          onError={handleError}
          onRecord={handleRecord}
        />
      )}

      {tab === "spreadsheets" && (
        <SpreadsheetTab
          native={native}
          outputDir={outputDir}
          overwritePolicy={overwritePolicy}
          onEnsureOutputDir={ensureOutputDir}
          onSuccess={handleSuccess}
          onError={handleError}
          onRecord={handleRecord}
        />
      )}

      {tab === "text" && (
        <TextToolsTab
          native={native}
          outputDir={outputDir}
          overwritePolicy={overwritePolicy}
          onEnsureOutputDir={ensureOutputDir}
          onSuccess={handleSuccess}
          onError={handleError}
          onRecord={handleRecord}
        />
      )}

      {tab === "markdown" && (
        <MarkdownToolsTab
          native={native}
          outputDir={outputDir}
          overwritePolicy={overwritePolicy}
          onEnsureOutputDir={ensureOutputDir}
          onSuccess={handleSuccess}
          onError={handleError}
          onRecord={handleRecord}
        />
      )}

      {tab === "pptx" && (
        <PresentationTab
          native={native}
          outputDir={outputDir}
          overwritePolicy={overwritePolicy}
          onEnsureOutputDir={ensureOutputDir}
          onSuccess={handleSuccess}
          onError={handleError}
          onRecord={handleRecord}
        />
      )}

      {tab === "inspector" && (
        <div className="space-y-4">
          <Card>
            <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div>
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  Unified Read-Only Document Inspector
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Displays only reliably extracted metadata, counts, and previews across DOCX, PPTX, ODT, EPUB, RTF, XLSX/XLS/ODS, CSV, MD, HTML, and TXT.
                </p>
              </div>
              <Button size="sm" onClick={handleInspectAny} disabled={!native || busy}>
                <FolderOpen className="h-4 w-4" />
                Inspect Document
              </Button>
            </CardContent>
          </Card>

          {inspected && (
            <Card>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-2">
                <div>
                  <h3 className="text-sm font-medium text-[var(--text-primary)]">{inspected.fileName}</h3>
                  <p className="font-mono text-[11px] text-[var(--text-muted)]">{inspected.path}</p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="accent">{inspected.format}</Badge>
                  <Badge variant="neutral">{formatBytes(inspected.fileSizeBytes)}</Badge>
                  <Button size="sm" variant="secondary" onClick={handleExportReport}>
                    Export JSON
                  </Button>
                  {(inspected.embeddedImageCount ?? 0) > 0 && (
                    <Button size="sm" variant="secondary" onClick={handleExtractInspectorMedia}>
                      Extract Media
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-4">
                  {inspected.title && <MetaCell label="Title" value={inspected.title} />}
                  {inspected.author && <MetaCell label="Author" value={inspected.author} />}
                  {inspected.createdAt && <MetaCell label="Created" value={inspected.createdAt} />}
                  {inspected.modifiedAt && <MetaCell label="Modified" value={inspected.modifiedAt} />}
                  {inspected.wordCount !== null && <MetaCell label="Words" value={String(inspected.wordCount)} />}
                  {inspected.charCount !== null && <MetaCell label="Characters" value={String(inspected.charCount)} />}
                  {inspected.sheetCount !== null && <MetaCell label="Sheets" value={String(inspected.sheetCount)} />}
                  {inspected.slideCount !== null && <MetaCell label="Slides" value={String(inspected.slideCount)} />}
                  {inspected.embeddedImageCount !== null && (
                    <MetaCell label="Embedded Media" value={String(inspected.embeddedImageCount)} />
                  )}
                  {inspected.hyperlinkCount !== null && (
                    <MetaCell label="Hyperlinks" value={String(inspected.hyperlinkCount)} />
                  )}
                </div>
                {inspected.notes.length > 0 && (
                  <ul className="space-y-1 text-[11px] text-[var(--text-secondary)]">
                    {inspected.notes.map((n, i) => (
                      <li key={i}>• {n}</li>
                    ))}
                  </ul>
                )}
                {inspected.textPreview && (
                  <pre className="max-h-60 overflow-auto whitespace-pre-wrap rounded border border-[var(--border-subtle)] bg-[var(--surface-sunken)] p-3 font-mono text-[11px] text-[var(--text-secondary)]">
                    {inspected.textPreview}
                  </pre>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

function MetaCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--surface-sunken)] px-2.5 py-2">
      <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">{label}</p>
      <p className="truncate text-[var(--text-primary)]">{value}</p>
    </div>
  );
}
