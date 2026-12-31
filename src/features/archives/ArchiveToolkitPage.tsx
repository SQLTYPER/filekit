import { useMemo, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  CheckCircle2,
  ExternalLink,
  FilePlus2,
  FolderOpen,
  Lock,
  Search,
  ShieldCheck,
  Star,
  Wrench,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  archiveCreate,
  archiveExtract,
  archiveInspect,
  archiveModifyZip,
  archiveTestIntegrity,
  pickAnyFilesOrFolder,
  pickArchiveFiles,
} from "@/services/archiveService";
import { openOutputDirectoryPicker, revealInExplorer } from "@/services/fileService";
import { isNativeRuntime } from "@/services/native";
import { useAppState } from "@/stores/appStore";
import { useSettings } from "@/stores/settingsStore";
import type {
  ArchiveCreateReport,
  ArchiveFormat,
  ArchiveInfo,
  ExtractionReport,
  IntegrityReport,
} from "@/types/archive";
import type { OverwritePolicy } from "@/types/processing";
import { cn } from "@/utils/cn";
import { formatBytes } from "@/utils/format";

type ArchiveTab = "inspect" | "create" | "modify";

const CREATE_FORMATS: { id: ArchiveFormat; label: string; ext: string }[] = [
  { id: "zip", label: "ZIP (Deflate / AES-256)", ext: "zip" },
  { id: "tar", label: "TAR (uncompressed)", ext: "tar" },
  { id: "tar_gz", label: "TAR.GZ (GZIP)", ext: "tar.gz" },
  { id: "tar_bz2", label: "TAR.BZ2 (BZip2)", ext: "tar.bz2" },
  { id: "tar_xz", label: "TAR.XZ (LZMA2/XZ)", ext: "tar.xz" },
];

export function ArchiveToolkitPage() {
  const { isFavourite, toggleFavourite, recordActivity } = useAppState();
  const { settings } = useSettings();
  const native = isNativeRuntime();
  const pinned = isFavourite("archives");

  const [tab, setTab] = useState<ArchiveTab>("inspect");
  const [archiveInfo, setArchiveInfo] = useState<ArchiveInfo | null>(null);
  const [archivePassword, setArchivePassword] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedEntries, setSelectedEntries] = useState<string[]>([]);
  const [createSubfolder, setCreateSubfolder] = useState(true);
  const [maxTotalMb, setMaxTotalMb] = useState(2048);
  const [maxSingleMb, setMaxSingleMb] = useState(512);
  const [maxEntries, setMaxEntries] = useState(25000);
  const [maxDepth, setMaxDepth] = useState(32);

  const [createInputs, setCreateInputs] = useState<string[]>([]);
  const [createFormat, setCreateFormat] = useState<ArchiveFormat>("zip");
  const [createName, setCreateName] = useState("archive.zip");
  const [compressionLevel, setCompressionLevel] = useState(6);
  const [createPassword, setCreatePassword] = useState("");
  const [createComment, setCreateComment] = useState("");
  const [excludeText, setExcludeText] = useState("node_modules, .DS_Store, Thumbs.db");

  const [outputDir, setOutputDir] = useState(settings.defaultOutputDirectory ?? "");
  const [overwritePolicy, setOverwritePolicy] = useState<OverwritePolicy>(
    settings.confirmBeforeOverwrite ? "rename" : "overwrite"
  );

  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [integrityReport, setIntegrityReport] = useState<IntegrityReport | null>(null);
  const [extractReport, setExtractReport] = useState<ExtractionReport | null>(null);
  const [createReport, setCreateReport] = useState<ArchiveCreateReport | null>(null);
  const [lastPath, setLastPath] = useState<string | null>(null);

  const [modifyAddFiles, setModifyAddFiles] = useState<string[]>([]);
  const [modifyName, setModifyName] = useState("modified.zip");

  const filteredEntries = useMemo(() => {
    if (!archiveInfo) return [];
    const term = searchTerm.trim().toLowerCase();
    if (!term) return archiveInfo.entries;
    return archiveInfo.entries.filter((e) => e.path.toLowerCase().includes(term));
  }, [archiveInfo, searchTerm]);

  const clearFeedback = () => {
    setStatusMsg(null);
    setErrorMsg(null);
    setIntegrityReport(null);
    setExtractReport(null);
    setCreateReport(null);
    setLastPath(null);
  };

  const handleOpenArchive = async () => {
    clearFeedback();
    const picked = await pickArchiveFiles(false);
    if (!picked[0]) return;
    setBusy(true);
    try {
      const info = await archiveInspect(picked[0], archivePassword);
      setArchiveInfo(info);
      setSelectedEntries([]);
      if (!outputDir) {
        const idx = Math.max(info.path.lastIndexOf("\\"), info.path.lastIndexOf("/"));
        if (idx > 0) setOutputDir(info.path.slice(0, idx));
      }
      setStatusMsg(`Inspected ${info.fileName} (${info.entryCount} entries).`);
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setBusy(false);
    }
  };

  const toggleEntry = (path: string) => {
    setSelectedEntries((prev) =>
      prev.includes(path) ? prev.filter((p) => p !== path) : [...prev, path]
    );
  };

  const ensureOutDir = (): string => {
    if (!outputDir.trim()) throw new Error("Choose a destination folder first.");
    return outputDir.trim();
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title="Archive Toolkit"
        description="Safe pure-Rust archive workspace supporting ZIP (AES-256), 7Z, TAR, TAR.GZ, TAR.BZ2, TAR.XZ, GZ, BZ2, and XZ. RAR and ISO are unsupported."
        actions={
          <>
            <Badge variant="success">
              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
              Zip-Slip &amp; Bomb Protected
            </Badge>
            <Button
              variant={pinned ? "subtle" : "secondary"}
              size="sm"
              aria-pressed={pinned}
              onClick={() => toggleFavourite("archives")}
            >
              <Star className={cn("h-3.5 w-3.5", pinned && "fill-current")} aria-hidden="true" />
              {pinned ? "Favourited" : "Favourite"}
            </Button>
            <Button variant="primary" size="sm" disabled={!native || busy} onClick={() => void handleOpenArchive()}>
              <FilePlus2 className="h-4 w-4" aria-hidden="true" />
              Open archive
            </Button>
          </>
        }
      />

      {!native && (
        <div role="alert" className="rounded-xl border border-warning/30 bg-warning-soft px-4 py-3 text-xs text-warning">
          Archive operations execute inside the native Tauri desktop app (`npm.cmd run tauri:dev`).
        </div>
      )}

      {statusMsg && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-success/30 bg-success-soft px-4 py-3 text-xs text-success">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {statusMsg}
          </span>
          {lastPath && (
            <Button variant="secondary" size="sm" onClick={() => void revealInExplorer(lastPath)}>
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

      <div data-walkthrough="archive-tabs" role="tablist" aria-label="Archive Toolkit sections" className="flex flex-wrap gap-1.5 rounded-xl border border-border-subtle bg-sidebar/70 p-1.5">
        {[
          { id: "inspect" as const, label: "Inspect & Extract", icon: Archive },
          { id: "create" as const, label: "Create Archive", icon: FolderOpen },
          { id: "modify" as const, label: "Modify ZIP Safely", icon: Wrench },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                tab === t.id ? "bg-surface text-text-primary shadow-sm" : "text-text-secondary hover:bg-surface-hover"
              )}
            >
              <Icon className={cn("h-3.5 w-3.5", tab === t.id && "text-accent")} aria-hidden="true" />
              {t.label}
            </button>
          );
        })}
      </div>

      <div className="grid gap-3 rounded-xl border border-border-default bg-inset/60 p-4 md:grid-cols-12">
        <div className="md:col-span-6">
          <label className="mb-1 block text-[11px] font-medium text-text-muted uppercase">
            Destination folder
          </label>
          <div className="flex gap-2">
            <input type="text" value={outputDir} onChange={(e) => setOutputDir(e.target.value)} placeholder="Choose destination folder…" className="h-9 min-w-0 flex-1 rounded-lg border border-border-default bg-surface px-3 font-mono text-xs text-text-primary" />
            <Button variant="secondary" size="sm" onClick={() => void openOutputDirectoryPicker().then((r) => r.directory && setOutputDir(r.directory))}>Browse</Button>
          </div>
        </div>
        <div className="md:col-span-3">
          <label className="mb-1 block text-[11px] font-medium text-text-muted uppercase">Password (if locked)</label>
          <input type="password" value={archivePassword} onChange={(e) => setArchivePassword(e.target.value)} placeholder="Optional" className="h-9 w-full rounded-lg border border-border-default bg-surface px-3 text-xs text-text-primary" />
        </div>
        <div className="md:col-span-3">
          <label className="mb-1 block text-[11px] font-medium text-text-muted uppercase">Collision policy</label>
          <select value={overwritePolicy} onChange={(e) => setOverwritePolicy(e.target.value as OverwritePolicy)} className="h-9 w-full rounded-lg border border-border-default bg-surface px-2 text-xs text-text-primary">
            <option value="rename">Auto-rename (safe)</option>
            <option value="fail">Stop &amp; warn</option>
            <option value="overwrite">Replace existing</option>
          </select>
        </div>
      </div>

      {tab === "inspect" && archiveInfo && (
        <div className="space-y-4">
          <Card>
            <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-text-primary">{archiveInfo.fileName}</p>
                  <Badge variant="accent">{archiveInfo.formatLabel}</Badge>
                  <Badge variant="neutral">{archiveInfo.entryCount} entries</Badge>
                  <Badge variant="neutral" className="font-mono">
                    {formatBytes(archiveInfo.compressedSize)} → {formatBytes(archiveInfo.totalUncompressedSize)} ({archiveInfo.compressionRatioPercent.toFixed(1)}% saved)
                  </Badge>
                  {archiveInfo.isEncrypted && <Badge variant="warning"><Lock className="h-3 w-3" aria-hidden="true" />Encrypted</Badge>}
                </div>
                {archiveInfo.comment && <p className="mt-1 text-xs text-text-secondary">Comment: {archiveInfo.comment}</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" disabled={busy} onClick={() => {
                  clearFeedback();
                  setBusy(true);
                  void archiveTestIntegrity(archiveInfo.path, archivePassword)
                    .then((rep) => { setIntegrityReport(rep); setStatusMsg(rep.message); })
                    .catch((e) => setErrorMsg(String(e)))
                    .finally(() => setBusy(false));
                }}>Test integrity</Button>
                <Button variant="primary" size="sm" disabled={busy} onClick={() => {
                  clearFeedback();
                  setBusy(true);
                  void archiveExtract({
                    path: archiveInfo.path,
                    destDir: ensureOutDir(),
                    selectedEntries,
                    createSubfolder,
                    password: archivePassword,
                    limits: {
                      maxTotalBytes: maxTotalMb * 1024 * 1024,
                      maxSingleFileBytes: maxSingleMb * 1024 * 1024,
                      maxEntries,
                      maxDepth,
                    },
                    overwritePolicy,
                  })
                    .then((rep) => {
                      setExtractReport(rep);
                      setLastPath(rep.destination);
                      setStatusMsg(`Extracted ${rep.extractedFiles} file(s) (${formatBytes(rep.extractedBytes)}).`);
                      recordActivity({ label: `Extracted ${archiveInfo.fileName}`, detail: `${rep.extractedFiles} file(s), ${rep.skippedUnsafeEntries} blocked`, kind: "job" });
                    })
                    .catch((e) => setErrorMsg(String(e)))
                    .finally(() => setBusy(false));
                }}>
                  {selectedEntries.length > 0 ? `Extract selected (${selectedEntries.length})` : "Extract all"}
                </Button>
              </div>
            </CardContent>
          </Card>

          {archiveInfo.securityWarnings.length > 0 && (
            <div className="rounded-xl border border-warning/30 bg-warning-soft p-3 text-xs text-warning">
              <p className="mb-1 flex items-center gap-1.5 font-semibold"><AlertTriangle className="h-4 w-4" aria-hidden="true" />Security warnings ({archiveInfo.securityWarnings.length})</p>
              {archiveInfo.securityWarnings.slice(0, 6).map((w, i) => <p key={i}>• {w}</p>)}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border-subtle bg-inset/60 px-4 py-2.5 text-xs text-text-secondary">
            <label className="flex items-center gap-2"><input type="checkbox" checked={createSubfolder} onChange={(e) => setCreateSubfolder(e.target.checked)} />Extract into subfolder</label>
            <label className="flex items-center gap-1.5">Max total MB:<input type="number" min={1} value={maxTotalMb} onChange={(e) => setMaxTotalMb(Number(e.target.value) || 2048)} className="h-7 w-20 rounded border border-border-default bg-surface px-1.5 font-mono text-text-primary" /></label>
            <label className="flex items-center gap-1.5">Max file MB:<input type="number" min={1} value={maxSingleMb} onChange={(e) => setMaxSingleMb(Number(e.target.value) || 512)} className="h-7 w-20 rounded border border-border-default bg-surface px-1.5 font-mono text-text-primary" /></label>
            <label className="flex items-center gap-1.5">Max entries:<input type="number" min={1} value={maxEntries} onChange={(e) => setMaxEntries(Number(e.target.value) || 25000)} className="h-7 w-20 rounded border border-border-default bg-surface px-1.5 font-mono text-text-primary" /></label>
            <label className="flex items-center gap-1.5">Max depth:<input type="number" min={1} value={maxDepth} onChange={(e) => setMaxDepth(Number(e.target.value) || 32)} className="h-7 w-16 rounded border border-border-default bg-surface px-1.5 font-mono text-text-primary" /></label>
          </div>

          {integrityReport && (
            <div className={cn("rounded-xl border p-3 text-xs", integrityReport.valid ? "border-success/30 bg-success-soft text-success" : "border-danger/30 bg-danger-soft text-danger")}>
              {integrityReport.message}
              {integrityReport.corruptedEntries.length > 0 && <p className="mt-1 font-mono">{integrityReport.corruptedEntries.join(", ")}</p>}
            </div>
          )}

          {extractReport && extractReport.skippedUnsafeEntries > 0 && (
            <div className="rounded-xl border border-warning/30 bg-warning-soft p-3 text-xs text-warning">
              Blocked {extractReport.skippedUnsafeEntries} unsafe archive entry/entries.
            </div>
          )}

          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
              <div className="flex items-center gap-2 rounded-lg border border-border-default bg-inset px-2.5 py-1.5">
                <Search className="h-3.5 w-3.5 text-text-muted" aria-hidden="true" />
                <input type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="Filter entries…" className="w-56 bg-transparent text-xs text-text-primary focus:outline-none" />
              </div>
              <span className="text-xs text-text-muted">Showing {filteredEntries.length} of {archiveInfo.entries.length}</span>
            </CardHeader>
            <CardContent className="max-h-96 overflow-auto p-0">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-inset text-[11px] text-text-muted">
                  <tr><th className="px-3 py-2 w-8"></th><th className="px-3 py-2">Path</th><th className="px-3 py-2">Size</th><th className="px-3 py-2">Status</th></tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {filteredEntries.map((entry) => (
                    <tr key={entry.path} className="hover:bg-surface-hover">
                      <td className="px-3 py-1.5">
                        <input type="checkbox" checked={selectedEntries.includes(entry.path)} onChange={() => toggleEntry(entry.path)} aria-label={`Select ${entry.path}`} />
                      </td>
                      <td className="px-3 py-1.5 font-mono text-text-primary">{entry.path}</td>
                      <td className="px-3 py-1.5 font-mono text-text-secondary">{entry.isDir ? "Folder" : formatBytes(entry.uncompressedSize)}</td>
                      <td className="px-3 py-1.5">
                        {entry.unsafeReason ? <Badge variant="warning" className="text-[10px]">{entry.unsafeReason}</Badge> : entry.encrypted ? <Badge variant="violet" className="text-[10px]">Encrypted</Badge> : <span className="text-text-muted">Safe</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "create" && (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-text-primary">Create New Archive</h2>
              <p className="text-xs text-text-secondary">ZIP encryption uses WinZip AE-2 (AES-256). Symlinks are skipped automatically.</p>
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" onClick={() => void pickAnyFilesOrFolder(false).then((p) => p.length && setCreateInputs((prev) => Array.from(new Set([...prev, ...p]))))}>Add files</Button>
              <Button variant="secondary" size="sm" onClick={() => void pickAnyFilesOrFolder(true).then((p) => p.length && setCreateInputs((prev) => Array.from(new Set([...prev, ...p]))))}>Add folder</Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-text-muted">Format</label>
                <select value={createFormat} onChange={(e) => {
                  const fmt = e.target.value as ArchiveFormat;
                  setCreateFormat(fmt);
                  const meta = CREATE_FORMATS.find((f) => f.id === fmt);
                  if (meta) setCreateName(`archive.${meta.ext}`);
                }} className="h-9 w-full rounded-lg border border-border-default bg-inset px-2 text-text-primary">
                  {CREATE_FORMATS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-text-muted">Filename</label>
                <input type="text" value={createName} onChange={(e) => setCreateName(e.target.value)} className="h-9 w-full rounded-lg border border-border-default bg-inset px-3 font-mono text-text-primary" />
              </div>
              <div>
                <label className="mb-1 block text-text-muted">Compression ({compressionLevel})</label>
                <input type="range" min={0} max={9} value={compressionLevel} onChange={(e) => setCompressionLevel(Number(e.target.value))} className="mt-2 w-full" />
              </div>
            </div>
            {createFormat === "zip" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <input type="password" value={createPassword} onChange={(e) => setCreatePassword(e.target.value)} placeholder="Optional AES-256 ZIP password" className="h-9 rounded-lg border border-border-default bg-inset px-3 text-text-primary" />
                <input type="text" value={createComment} onChange={(e) => setCreateComment(e.target.value)} placeholder="Optional archive comment" className="h-9 rounded-lg border border-border-default bg-inset px-3 text-text-primary" />
              </div>
            )}
            <input type="text" value={excludeText} onChange={(e) => setExcludeText(e.target.value)} placeholder="Exclude patterns (comma-separated)" className="h-9 w-full rounded-lg border border-border-default bg-inset px-3 font-mono text-text-primary" />
            <p className="text-text-muted">{createInputs.length} item(s) selected for archive.</p>
            <Button variant="primary" size="sm" disabled={busy || createInputs.length === 0} onClick={() => {
              clearFeedback();
              setBusy(true);
              void archiveCreate({
                inputPaths: createInputs,
                outputDir: ensureOutDir(),
                outputName: createName,
                format: createFormat,
                compressionLevel,
                password: createFormat === "zip" ? createPassword : undefined,
                comment: createFormat === "zip" ? createComment : undefined,
                excludeTerms: excludeText.split(",").map((s) => s.trim()).filter(Boolean),
                overwritePolicy,
              })
                .then((rep) => { setCreateReport(rep); setLastPath(rep.outputPath); setStatusMsg(`Created ${rep.formatLabel} archive (${rep.filesAdded} files).`); })
                .catch((e) => setErrorMsg(String(e)))
                .finally(() => setBusy(false));
            }}>Create archive</Button>
            {createReport && (
              <div className="rounded-lg border border-success/30 bg-success-soft p-3 text-success">
                {createReport.outputPath} · {formatBytes(createReport.totalInputBytes)} → {formatBytes(createReport.archiveBytes)}
                {createReport.encryptionLabel ? ` · ${createReport.encryptionLabel}` : ""}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {tab === "modify" && (
        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold text-text-primary">Modify ZIP Safely (Copy-on-Write)</h2>
            <p className="text-xs text-text-secondary">Rebuilds the open ZIP into a new file without mutating the original. Select entries in Inspect &amp; Extract to remove them.</p>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="flex flex-wrap gap-2">
              <input type="text" value={modifyName} onChange={(e) => setModifyName(e.target.value)} className="h-9 rounded-lg border border-border-default bg-inset px-3 font-mono text-text-primary" />
              <Button variant="secondary" size="sm" onClick={() => void pickAnyFilesOrFolder(false).then((p) => p.length && setModifyAddFiles((prev) => [...prev, ...p]))}>Add files ({modifyAddFiles.length})</Button>
              <Button variant="primary" size="sm" disabled={busy || !archiveInfo || archiveInfo.format !== "zip"} onClick={() => {
                if (!archiveInfo) return;
                clearFeedback();
                setBusy(true);
                void archiveModifyZip({
                  sourceZip: archiveInfo.path,
                  outputDir: ensureOutDir(),
                  outputName: modifyName,
                  removeEntries: selectedEntries,
                  renameMap: {},
                  addFiles: modifyAddFiles,
                  password: archivePassword,
                  overwritePolicy,
                })
                  .then((rep) => { setCreateReport(rep); setLastPath(rep.outputPath); setStatusMsg(`Saved rebuilt ZIP (${rep.filesAdded} files).`); })
                  .catch((e) => setErrorMsg(String(e)))
                  .finally(() => setBusy(false));
              }}>Rebuild ZIP (remove {selectedEntries.length}, add {modifyAddFiles.length})</Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
