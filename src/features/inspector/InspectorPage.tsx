import { useState } from "react";
import { AlertTriangle, Copy, FolderOpen, FolderSearch, ShieldCheck, Star } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { PageHeader } from "@/components/common/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { openOutputDirectoryPicker, revealInExplorer } from "@/services/fileService";
import { isNativeRuntime } from "@/services/native";
import { extractExportJson, extractMetadataReport, pickSingleFile } from "@/services/ocrService";
import { useAppState } from "@/stores/appStore";
import { useNotifications } from "@/stores/notificationStore";
import { useSettings } from "@/stores/settingsStore";
import type { UnifiedMetadataReport } from "@/types/ocr";
import { cn } from "@/utils/cn";
import { formatBytes } from "@/utils/format";

export function InspectorPage() {
  const { isFavourite, toggleFavourite, recordActivity, navigate } = useAppState();
  const { notify } = useNotifications();
  const { settings } = useSettings();
  const native = isNativeRuntime();
  const pinned = isFavourite("inspector");

  const [report, setReport] = useState<UnifiedMetadataReport | null>(null);
  const [busy, setBusy] = useState(false);

  const handleInspect = async () => {
    const path = await pickSingleFile("Select any file to inspect");
    if (!path) return;
    setBusy(true);
    try {
      const next = await extractMetadataReport(path);
      setReport(next);
      recordActivity({
        label: `Inspected ${next.fileName}`,
        detail: `${next.detectedKind} (${formatBytes(next.fileSizeBytes)})`,
        kind: "file",
      });
      if (next.extensionMismatch || next.privacyAlerts.length > 0) {
        notify({
          tone: "warning",
          title: "Privacy / signature notice",
          detail: next.privacyAlerts[0] ?? "Review inspection warnings.",
        });
      }
    } catch (err) {
      notify({ tone: "error", title: "Inspection failed", detail: String(err) });
    } finally {
      setBusy(false);
    }
  };

  const handleExport = async () => {
    if (!report) return;
    let dir = settings.defaultOutputDirectory;
    if (!dir) {
      const picked = await openOutputDirectoryPicker();
      if (!picked.directory) return;
      dir = picked.directory;
    }
    const stem = report.fileName.replace(/\.[^.]+$/, "") || "file";
    try {
      const out = await extractExportJson({
        data: report,
        outputDir: dir,
        outputName: `${stem}-inspection.json`,
        overwritePolicy: "rename",
      });
      notify({ tone: "success", title: "Inspection report exported", detail: `${stem}-inspection.json` });
      void revealInExplorer(out);
    } catch (err) {
      notify({ tone: "error", title: "Export failed", detail: String(err) });
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="File Inspector"
        description="Inspect magic-byte signatures, MIME types, extension mismatches, SHA-256 digests, EXIF/GPS, PDF, document, and FFprobe media metadata locally."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant={pinned ? "secondary" : "ghost"}
              size="sm"
              onClick={() => toggleFavourite("inspector")}
              aria-pressed={pinned}
            >
              <Star className={cn("h-3.5 w-3.5", pinned && "fill-accent text-accent")} />
              {pinned ? "Favourited" : "Favourite"}
            </Button>
            <Button size="sm" onClick={() => void handleInspect()} disabled={!native || busy}>
              <FolderOpen className="h-4 w-4" />
              {busy ? "Inspecting…" : "Inspect File"}
            </Button>
          </div>
        }
      />

      {!report ? (
        <EmptyState
          icon={FolderSearch}
          title="Select a file to inspect"
          description="Only reliably verified metadata fields are shown. File contents never leave your device."
          action={
            <Button size="sm" onClick={() => void handleInspect()} disabled={!native || busy}>
              <FolderOpen className="h-4 w-4" aria-hidden="true" />
              {busy ? "Inspecting…" : "Inspect File"}
            </Button>
          }
          secondaryAction={
            <Button size="sm" variant="secondary" onClick={() => navigate("help")}>
              How inspection works
            </Button>
          }
        />
      ) : (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-2">
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold text-text-primary">{report.fileName}</h2>
              <p className="text-xs text-text-muted">
                {report.detectedKind} · {report.detectedMime} · {formatBytes(report.fileSizeBytes)}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Badge variant={report.extensionMismatch ? "warning" : "success"}>
                {report.extensionMismatch ? (
                  <>
                    <AlertTriangle className="h-3 w-3" /> Mismatch
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-3 w-3" /> Signature OK
                  </>
                )}
              </Badge>
              <Button size="sm" variant="secondary" onClick={() => void revealInExplorer(report.path)}>
                Reveal
              </Button>
              <Button size="sm" variant="secondary" onClick={() => void handleExport()}>
                Export JSON
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            {report.privacyAlerts.length > 0 && (
              <ul className="space-y-1 rounded-lg border border-warning/40 bg-warning-soft p-3 text-warning">
                {report.privacyAlerts.map((alert, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{alert}</span>
                  </li>
                ))}
              </ul>
            )}

            {report.sha256 && (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-border-subtle bg-inset px-3 py-2">
                <p className="min-w-0 break-all font-mono text-[11px] text-text-secondary">
                  <span className="text-text-muted">SHA-256: </span>
                  {report.sha256}
                </p>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Copy SHA-256 hash"
                  onClick={() => {
                    void navigator.clipboard.writeText(report.sha256 ?? "");
                    notify({ tone: "success", title: "SHA-256 copied" });
                  }}
                >
                  <Copy className="h-3.5 w-3.5" />
                </Button>
              </div>
            )}

            {report.fields.length > 0 ? (
              <dl className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {report.fields.map(([label, value]) => (
                  <div
                    key={label}
                    className="rounded-lg border border-border-subtle bg-inset px-3 py-2.5"
                  >
                    <dt className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                      {label}
                    </dt>
                    <dd className="mt-0.5 truncate font-medium text-text-primary">{value}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="text-text-muted">
                No format-specific embedded metadata fields found beyond file signature and SHA-256 checksum.
              </p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
