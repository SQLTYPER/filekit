import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  FolderKanban,
  FolderTree,
  Hash,
  Scissors,
  ShieldCheck,
  Star,
  Trash2,
  Type,
  Undo2,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { pickAnyFilesOrFolder } from "@/services/archiveService";
import { openOutputDirectoryPicker, revealInExplorer } from "@/services/fileService";
import {
  fmAnalyzeFolder,
  fmApplyOrganize,
  fmApplyRename,
  fmCompareHashes,
  fmCopyOrMove,
  fmDeleteConfirmed,
  fmFindDuplicates,
  fmHashFile,
  fmJoinFiles,
  fmPreviewOrganize,
  fmPreviewRename,
  fmSplitFile,
  fmUndoRename,
} from "@/services/fileMgmtService";
import { isNativeRuntime } from "@/services/native";
import { useAppState } from "@/stores/appStore";
import { useSettings } from "@/stores/settingsStore";
import type {
  DuplicateScanReport,
  FolderStatsReport,
  HashAlgorithm,
  HashReport,
  JoinResult,
  OrganizeMode,
  OrganizePlanItem,
  RenamePreviewItem,
  RenameUndoEntry,
  SplitResult,
} from "@/types/fileMgmt";
import { cn } from "@/utils/cn";
import { formatBytes } from "@/utils/format";

type FmTab = "rename" | "organize" | "duplicates" | "split" | "utilities";

export function FileManagementPage() {
  const { isFavourite, toggleFavourite } = useAppState();
  const { settings } = useSettings();
  const native = isNativeRuntime();
  const pinned = isFavourite("file-management");

  const [tab, setTab] = useState<FmTab>("rename");
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [renameFiles, setRenameFiles] = useState<string[]>([]);
  const [prefix, setPrefix] = useState("");
  const [suffix, setSuffix] = useState("");
  const [findText, setFindText] = useState("");
  const [replaceText, setReplaceText] = useState("");
  const [useRegex, setUseRegex] = useState(false);
  const [removeText, setRemoveText] = useState("");
  const [addNumbering, setAddNumbering] = useState(false);
  const [startNumber, setStartNumber] = useState(1);
  const [padding, setPadding] = useState(3);
  const [caseMode, setCaseMode] = useState<"none" | "lower" | "upper" | "title">("none");
  const [cleanSpaces, setCleanSpaces] = useState(true);
  const [newExt, setNewExt] = useState("");
  const [renamePreview, setRenamePreview] = useState<RenamePreviewItem[]>([]);
  const [undoStack, setUndoStack] = useState<RenameUndoEntry[]>([]);

  const [orgSources, setOrgSources] = useState<string[]>([]);
  const [orgDest, setOrgDest] = useState(settings.defaultOutputDirectory ?? "");
  const [orgMode, setOrgMode] = useState<OrganizeMode>("extension");
  const [orgMove, setOrgMove] = useState(false);
  const [orgPlan, setOrgPlan] = useState<OrganizePlanItem[]>([]);

  const [dupFolders, setDupFolders] = useState<string[]>([]);
  const [dupReport, setDupReport] = useState<DuplicateScanReport | null>(null);
  const [dupSelected, setDupSelected] = useState<string[]>([]);

  const [splitPath, setSplitPath] = useState("");
  const [splitDir, setSplitDir] = useState(settings.defaultOutputDirectory ?? "");
  const [splitParts, setSplitParts] = useState(3);
  const [splitResult, setSplitResult] = useState<SplitResult | null>(null);
  const [joinManifest, setJoinManifest] = useState("");
  const [joinResult, setJoinResult] = useState<JoinResult | null>(null);

  const [utilFiles, setUtilFiles] = useState<string[]>([]);
  const [utilDest, setUtilDest] = useState(settings.defaultOutputDirectory ?? "");
  const [hashAlgo, setHashAlgo] = useState<HashAlgorithm>("sha256");
  const [expectedHash, setExpectedHash] = useState("");
  const [hashReport, setHashReport] = useState<HashReport | null>(null);
  const [folderStats, setFolderStats] = useState<FolderStatsReport | null>(null);

  const clearFeedback = () => {
    setStatusMsg(null);
    setErrorMsg(null);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title="File Management"
        description="Safe bulk renaming with undo, dry-run organization, SHA-256 duplicate scanning, manifest-verified split/join, and streaming file utilities."
        actions={
          <>
            <Badge variant="success"><ShieldCheck className="h-3 w-3" aria-hidden="true" />Streaming SHA-256</Badge>
            <Button variant={pinned ? "subtle" : "secondary"} size="sm" aria-pressed={pinned} onClick={() => toggleFavourite("file-management")}>
              <Star className={cn("h-3.5 w-3.5", pinned && "fill-current")} aria-hidden="true" />
              {pinned ? "Favourited" : "Favourite"}
            </Button>
          </>
        }
      />

      {!native && (
        <div role="alert" className="rounded-xl border border-warning/30 bg-warning-soft px-4 py-3 text-xs text-warning">
          File management executes inside the native Tauri desktop app (`npm.cmd run tauri:dev`).
        </div>
      )}

      {statusMsg && (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-success/30 bg-success-soft px-4 py-3 text-xs text-success">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{statusMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-xs text-danger">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div role="tablist" aria-label="File Management sections" className="flex flex-wrap gap-1.5 rounded-xl border border-border-subtle bg-sidebar/70 p-1.5">
        {[
          { id: "rename" as const, label: "Batch Rename", icon: Type },
          { id: "organize" as const, label: "Organizer", icon: FolderTree },
          { id: "duplicates" as const, label: "Duplicate Finder", icon: Copy },
          { id: "split" as const, label: "Split & Join", icon: Scissors },
          { id: "utilities" as const, label: "Utilities & Hash", icon: Hash },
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

      {tab === "rename" && (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-text-primary">Batch Rename with Live Preview &amp; Undo</h2>
              <p className="text-xs text-text-secondary">Preview detects collisions and invalid Windows filenames before touching disk.</p>
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" onClick={() => void pickAnyFilesOrFolder(false).then((p) => p.length && setRenameFiles(p))}>Select files ({renameFiles.length})</Button>
              {undoStack.length > 0 && (
                <Button variant="ghost" size="sm" onClick={() => {
                  clearFeedback();
                  void fmUndoRename(undoStack).then((r) => { setUndoStack([]); setRenamePreview([]); setStatusMsg(`Undid ${r.renamedCount} rename(s).`); });
                }}>
                  <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />Undo last batch
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="grid gap-2 sm:grid-cols-4">
              <input type="text" placeholder="Prefix" value={prefix} onChange={(e) => setPrefix(e.target.value)} className="h-9 rounded-lg border border-border-default bg-inset px-3 text-text-primary" />
              <input type="text" placeholder="Suffix" value={suffix} onChange={(e) => setSuffix(e.target.value)} className="h-9 rounded-lg border border-border-default bg-inset px-3 text-text-primary" />
              <input type="text" placeholder="Find text / regex" value={findText} onChange={(e) => setFindText(e.target.value)} className="h-9 rounded-lg border border-border-default bg-inset px-3 text-text-primary" />
              <input type="text" placeholder="Replace with" value={replaceText} onChange={(e) => setReplaceText(e.target.value)} className="h-9 rounded-lg border border-border-default bg-inset px-3 text-text-primary" />
              <input type="text" placeholder="Remove text" value={removeText} onChange={(e) => setRemoveText(e.target.value)} className="h-9 rounded-lg border border-border-default bg-inset px-3 text-text-primary" />
              <select value={caseMode} onChange={(e) => setCaseMode(e.target.value as "none" | "lower" | "upper" | "title")} className="h-9 rounded-lg border border-border-default bg-inset px-2 text-text-primary">
                <option value="none">Keep case</option>
                <option value="lower">lowercase</option>
                <option value="upper">UPPERCASE</option>
                <option value="title">Title Case</option>
              </select>
              <input type="text" placeholder="New ext (optional)" value={newExt} onChange={(e) => setNewExt(e.target.value)} className="h-9 rounded-lg border border-border-default bg-inset px-3 font-mono text-text-primary" />
              <div className="flex items-center gap-2">
                <input type="number" min={1} value={startNumber} onChange={(e) => setStartNumber(Number(e.target.value) || 1)} className="h-9 w-16 rounded-lg border border-border-default bg-inset px-2 text-text-primary" aria-label="Start number" />
                <input type="number" min={1} max={10} value={padding} onChange={(e) => setPadding(Number(e.target.value) || 3)} className="h-9 w-14 rounded-lg border border-border-default bg-inset px-2 text-text-primary" aria-label="Padding" />
              </div>
            </div>
            <div className="flex flex-wrap gap-4 text-text-secondary">
              <label className="flex items-center gap-2"><input type="checkbox" checked={useRegex} onChange={(e) => setUseRegex(e.target.checked)} />Use regex</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={addNumbering} onChange={(e) => setAddNumbering(e.target.checked)} />Sequential numbering</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={cleanSpaces} onChange={(e) => setCleanSpaces(e.target.checked)} />Clean duplicate spaces</label>
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" disabled={busy || renameFiles.length === 0} onClick={() => {
                clearFeedback();
                void fmPreviewRename(renameFiles, {
                  prefix, suffix, findText, replaceText, useRegex, removeText,
                  addNumbering, startNumber, padding, caseMode, cleanSpaces,
                  newExtension: newExt.trim() || null,
                }).then(setRenamePreview).catch((e) => setErrorMsg(String(e)));
              }}>Preview rename</Button>
              <Button variant="primary" size="sm" disabled={busy || renamePreview.length === 0} onClick={() => {
                clearFeedback();
                setBusy(true);
                void fmApplyRename(renamePreview)
                  .then((r) => { setUndoStack(r.undoEntries); setStatusMsg(`Renamed ${r.renamedCount} file(s), skipped ${r.skippedCount}.`); })
                  .catch((e) => setErrorMsg(String(e)))
                  .finally(() => setBusy(false));
              }}>Apply rename</Button>
            </div>
            {renamePreview.length > 0 && (
              <div className="max-h-72 overflow-auto rounded-lg border border-border-subtle">
                <table className="w-full text-left font-mono text-[11px]">
                  <thead className="bg-inset text-text-muted"><tr><th className="px-3 py-2">Original</th><th className="px-3 py-2">New</th><th className="px-3 py-2">Status</th></tr></thead>
                  <tbody className="divide-y divide-border-subtle">
                    {renamePreview.map((item) => (
                      <tr key={item.originalPath}>
                        <td className="px-3 py-1.5 text-text-secondary">{item.originalName}</td>
                        <td className="px-3 py-1.5 text-text-primary">{item.newName}</td>
                        <td className="px-3 py-1.5">{item.error ? <Badge variant="warning">{item.error}</Badge> : item.changed ? <Badge variant="success">Ready</Badge> : "Unchanged"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {tab === "organize" && (
        <Card>
          <CardHeader><h2 className="text-sm font-semibold text-text-primary">Dry-Run File Organizer</h2></CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => void pickAnyFilesOrFolder(true).then((p) => p.length && setOrgSources(p))}>Pick source folder ({orgSources.length})</Button>
              <Button variant="secondary" size="sm" onClick={() => void openOutputDirectoryPicker().then((r) => r.directory && setOrgDest(r.directory))}>Pick destination</Button>
              <select value={orgMode} onChange={(e) => setOrgMode(e.target.value as OrganizeMode)} className="h-8 rounded-lg border border-border-default bg-inset px-2 text-text-primary">
                <option value="extension">By extension</option>
                <option value="file_type">By detected file type</option>
                <option value="created_date">By created month</option>
                <option value="modified_date">By modified month</option>
              </select>
              <label className="flex items-center gap-1.5 text-text-secondary"><input type="checkbox" checked={orgMove} onChange={(e) => setOrgMove(e.target.checked)} />Move (unchecked = safe copy)</label>
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" disabled={orgSources.length === 0 || !orgDest} onClick={() => void fmPreviewOrganize(orgSources, orgDest, orgMode).then(setOrgPlan).catch((e) => setErrorMsg(String(e)))}>Preview plan</Button>
              <Button variant="primary" size="sm" disabled={orgPlan.length === 0} onClick={() => void fmApplyOrganize(orgPlan, orgMove, "rename").then((r) => setStatusMsg(`Organized ${r.processedCount} file(s).`))}>Execute ({orgPlan.length})</Button>
            </div>
            {orgPlan.length > 0 && (
              <div className="max-h-64 overflow-auto rounded-lg border border-border-subtle p-2 font-mono text-[11px]">
                {orgPlan.map((it) => <p key={it.sourcePath} className="truncate py-0.5 text-text-secondary">{it.fileName} → <span className="text-accent">{it.bucket}/</span></p>)}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {tab === "duplicates" && (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-text-primary">Duplicate File Finder (SHA-256 Verified)</h2>
              <p className="text-xs text-text-secondary">Uses file size as a pre-filter, then streaming SHA-256. Never deletes automatically.</p>
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" onClick={() => void pickAnyFilesOrFolder(true).then((p) => p.length && setDupFolders(p))}>Select folders ({dupFolders.length})</Button>
              <Button variant="primary" size="sm" disabled={busy || dupFolders.length === 0} onClick={() => {
                clearFeedback();
                setBusy(true);
                void fmFindDuplicates(dupFolders, 1)
                  .then((r) => { setDupReport(r); setDupSelected([]); setStatusMsg(`Scanned ${r.scannedFiles} file(s): found ${r.groupCount} duplicate group(s).`); })
                  .catch((e) => setErrorMsg(String(e)))
                  .finally(() => setBusy(false));
              }}>Scan duplicates</Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            {dupReport && (
              <>
                <p className="font-mono text-text-primary">Groups: {dupReport.groupCount} · Extra copies: {dupReport.duplicateFileCount} · Recoverable: {formatBytes(dupReport.totalRecoverableBytes)}</p>
                {dupReport.groups.map((group) => (
                  <div key={group.sha256} className="rounded-lg border border-border-subtle bg-inset p-3">
                    <p className="mb-1.5 font-mono text-[11px] text-accent">SHA-256: {group.sha256.slice(0, 20)}… · {formatBytes(group.sizeBytes)} each</p>
                    {group.files.map((f) => (
                      <label key={f.path} className="flex items-center gap-2 py-0.5 font-mono text-[11px] text-text-secondary">
                        <input type="checkbox" checked={dupSelected.includes(f.path)} onChange={() => setDupSelected((prev) => prev.includes(f.path) ? prev.filter((x) => x !== f.path) : [...prev, f.path])} />
                        <span className="truncate">{f.path}</span>
                      </label>
                    ))}
                  </div>
                ))}
                {dupSelected.length > 0 && (
                  <Button variant="danger" size="sm" onClick={() => {
                    if (!window.confirm(`Permanently delete ${dupSelected.length} selected duplicate file(s)?`)) return;
                    void fmDeleteConfirmed(dupSelected, true).then((r) => { setStatusMsg(`Deleted ${r.succeeded} duplicate file(s).`); setDupSelected([]); });
                  }}>
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />Delete selected ({dupSelected.length})
                  </Button>
                )}
              </>
            )}
          </CardContent>
        </Card>
      )}

      {tab === "split" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader><h2 className="text-sm font-semibold text-text-primary">Split File (with SHA-256 Manifest)</h2></CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" onClick={() => void pickAnyFilesOrFolder(false).then((p) => p[0] && setSplitPath(p[0]))}>Pick file</Button>
                <Button variant="secondary" size="sm" onClick={() => void openOutputDirectoryPicker().then((r) => r.directory && setSplitDir(r.directory))}>Output folder</Button>
              </div>
              <p className="truncate font-mono text-text-muted">{splitPath || "No file chosen"}</p>
              <div className="flex items-center gap-2">
                <label>Parts:</label>
                <input type="number" min={2} max={500} value={splitParts} onChange={(e) => setSplitParts(Math.max(2, Number(e.target.value) || 2))} className="h-8 w-20 rounded border border-border-default bg-inset px-2 text-text-primary" />
                <Button variant="primary" size="sm" disabled={!splitPath || !splitDir} onClick={() => void fmSplitFile({ path: splitPath, outputDir: splitDir, chunkBytes: null, partCount: splitParts, overwritePolicy: "rename" }).then((r) => { setSplitResult(r); setStatusMsg(`Created ${r.partCount} parts + manifest.`); }).catch((e) => setErrorMsg(String(e)))}>Split</Button>
              </div>
              {splitResult && <p className="truncate font-mono text-success">{splitResult.manifestPath}</p>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><h2 className="text-sm font-semibold text-text-primary">Join Split Files (Verified)</h2></CardHeader>
            <CardContent className="space-y-3 text-xs">
              <Button variant="secondary" size="sm" onClick={() => void pickAnyFilesOrFolder(false).then((p) => p[0] && setJoinManifest(p[0]))}>Pick .filekit-split.json</Button>
              <p className="truncate font-mono text-text-muted">{joinManifest || "No manifest chosen"}</p>
              <Button variant="primary" size="sm" disabled={!joinManifest || !splitDir} onClick={() => void fmJoinFiles({ manifestPath: joinManifest, outputDir: splitDir, outputName: null, overwritePolicy: "rename" }).then((r) => { setJoinResult(r); setStatusMsg("Joined & verified SHA-256."); }).catch((e) => setErrorMsg(String(e)))}>Join &amp; verify</Button>
              {joinResult && <p className="font-mono text-success">{joinResult.outputPath} (Verified: {String(joinResult.hashVerified)})</p>}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "utilities" && (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-text-primary">
              <FolderKanban className="h-4 w-4 text-accent" aria-hidden="true" />
              Hash, Verify, Copy/Move &amp; Folder Stats
            </h2>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" onClick={() => void pickAnyFilesOrFolder(false).then((p) => p.length && setUtilFiles(p))}>Pick file(s) ({utilFiles.length})</Button>
              <Button variant="secondary" size="sm" onClick={() => void openOutputDirectoryPicker().then((r) => r.directory && setUtilDest(r.directory))}>Destination</Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="flex flex-wrap gap-2">
              <select value={hashAlgo} onChange={(e) => setHashAlgo(e.target.value as HashAlgorithm)} className="h-9 rounded-lg border border-border-default bg-inset px-2 text-text-primary">
                <option value="sha256">SHA-256</option>
                <option value="sha512">SHA-512</option>
                <option value="sha1">SHA-1</option>
                <option value="md5">MD5</option>
              </select>
              <input type="text" placeholder="Expected checksum (optional)" value={expectedHash} onChange={(e) => setExpectedHash(e.target.value)} className="h-9 min-w-[220px] flex-1 rounded-lg border border-border-default bg-inset px-3 font-mono text-text-primary" />
              <Button variant="primary" size="sm" disabled={!utilFiles[0]} onClick={() => utilFiles[0] && void fmHashFile(utilFiles[0], hashAlgo, expectedHash).then(setHashReport).catch((e) => setErrorMsg(String(e)))}>Compute hash</Button>
              {utilFiles.length >= 2 && (
                <Button variant="secondary" size="sm" onClick={() => void fmCompareHashes(utilFiles[0], utilFiles[1]).then((same) => setStatusMsg(same ? "First two files are byte-identical (SHA-256 match)." : "First two files differ."))}>Compare first 2</Button>
              )}
            </div>
            {hashReport && (
              <div className="rounded-lg border border-border-subtle bg-inset p-3 font-mono text-[11px]">
                <p className="break-all text-text-primary">{hashReport.algorithm}: {hashReport.digest}</p>
                {hashReport.verified !== null && <p className={hashReport.verified ? "mt-1 text-success" : "mt-1 text-danger"}>Verification: {hashReport.verified ? "MATCH" : "MISMATCH"}</p>}
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" disabled={!utilFiles.length || !utilDest} onClick={() => void fmCopyOrMove({ sourcePaths: utilFiles, destDir: utilDest, moveFiles: false, overwritePolicy: "rename" }).then((r) => setStatusMsg(`Copied ${r.succeeded} file(s).`))}>Copy to destination</Button>
              <Button variant="secondary" size="sm" disabled={!utilFiles.length || !utilDest} onClick={() => void fmCopyOrMove({ sourcePaths: utilFiles, destDir: utilDest, moveFiles: true, overwritePolicy: "rename" }).then((r) => setStatusMsg(`Moved ${r.succeeded} file(s).`))}>Move to destination</Button>
              <Button variant="secondary" size="sm" disabled={!utilDest} onClick={() => void fmAnalyzeFolder(utilDest).then(setFolderStats).catch((e) => setErrorMsg(String(e)))}>Analyze destination folder</Button>
              {utilFiles[0] && <Button variant="ghost" size="sm" onClick={() => void revealInExplorer(utilFiles[0])}>Reveal first</Button>}
            </div>
            {folderStats && (
              <div className="rounded-lg border border-border-subtle bg-inset p-3 font-mono text-[11px] text-text-secondary">
                {folderStats.totalFiles} files · {folderStats.totalFolders} folders · {formatBytes(folderStats.totalBytes)} · {folderStats.emptyFiles} empty files · {folderStats.emptyFolders} empty folders
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
