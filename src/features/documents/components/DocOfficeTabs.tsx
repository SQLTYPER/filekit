import { useState } from "react";
import { FileSpreadsheet, FileText, FolderOpen, ImageDown, Presentation } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  docConvert,
  docCsvClean,
  docCsvMerge,
  docCsvPreview,
  docCsvSplit,
  docCsvToXlsx,
  docDocxExtractTablesCsv,
  docDocxExtractText,
  docDocxFindReplace,
  docDocxInspect,
  docDocxUpdateMetadata,
  docExtractOfficeMedia,
  docPptxInspect,
  docSpreadsheetInspect,
  docSpreadsheetToDelimited,
  pickDocxFiles,
  pickPptxFiles,
  pickSpreadsheets,
} from "@/services/documentService";
import type {
  CsvCleanOptions,
  CsvCleanReport,
  DocxInspection,
  PptxInspection,
  SpreadsheetInfo,
} from "@/types/document";
import type { OverwritePolicy } from "@/types/processing";
import { formatBytes } from "@/utils/format";

interface OfficeTabProps {
  native: boolean;
  outputDir: string;
  overwritePolicy: OverwritePolicy;
  onEnsureOutputDir: () => Promise<string | null>;
  onSuccess: (msg: string, revealPath?: string) => void;
  onError: (msg: string) => void;
  onRecord: (action: string, fileName: string) => void;
}

export function WordDocxTab({
  native,
  outputDir,
  overwritePolicy,
  onEnsureOutputDir,
  onSuccess,
  onError,
  onRecord,
}: OfficeTabProps) {
  const [info, setInfo] = useState<DocxInspection | null>(null);
  const [findText, setFindText] = useState("");
  const [replaceText, setReplaceText] = useState("");
  const [removeComments, setRemoveComments] = useState(false);
  const [outName, setOutName] = useState("edited.docx");
  const [metaTitle, setMetaTitle] = useState("");
  const [metaAuthor, setMetaAuthor] = useState("");
  const [metaSubject, setMetaSubject] = useState("");
  const [busy, setBusy] = useState(false);

  const handleOpen = async () => {
    const picked = await pickDocxFiles();
    if (!picked[0]) return;
    setBusy(true);
    try {
      const inspected = await docDocxInspect(picked[0]);
      setInfo(inspected);
      setMetaTitle(inspected.metadata.title ?? "");
      setMetaAuthor(inspected.metadata.author ?? "");
      setMetaSubject(inspected.metadata.subject ?? "");
      const stem = inspected.fileName.replace(/\.docx$/i, "");
      setOutName(`${stem}-edited.docx`);
      onSuccess(`Inspected ${inspected.fileName}.`);
    } catch (err) {
      onError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateMetadata = async () => {
    if (!info) return;
    const dir = outputDir || (await onEnsureOutputDir());
    if (!dir) return;
    const stem = info.fileName.replace(/\.docx$/i, "");
    setBusy(true);
    try {
      const out = await docDocxUpdateMetadata({
        path: info.path,
        outputDir: dir,
        outputName: `${stem}-metadata.docx`,
        title: metaTitle,
        author: metaAuthor,
        subject: metaSubject,
        overwritePolicy,
      });
      onSuccess("Saved DOCX copy with updated core metadata.", out);
      onRecord("DOCX Edit Metadata", `${stem}-metadata.docx`);
    } catch (err) {
      onError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleExtractTables = async () => {
    if (!info) return;
    const dir = outputDir || (await onEnsureOutputDir());
    if (!dir) return;
    setBusy(true);
    try {
      const files = await docDocxExtractTablesCsv({
        path: info.path,
        outputDir: dir,
        overwritePolicy,
      });
      if (files.length === 0) {
        onSuccess("No tables found in this DOCX document.");
      } else {
        onSuccess(`Exported ${files.length} table(s) to CSV.`, files[0]);
        onRecord("Extract DOCX Tables", info.fileName);
      }
    } catch (err) {
      onError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleExtractText = async () => {
    if (!info) return;
    const dir = outputDir || (await onEnsureOutputDir());
    if (!dir) return;
    const stem = info.fileName.replace(/\.docx$/i, "");
    setBusy(true);
    try {
      const out = await docDocxExtractText({
        path: info.path,
        outputDir: dir,
        outputName: `${stem}.txt`,
        overwritePolicy,
      });
      onSuccess("Saved extracted plain text from DOCX.", out);
      onRecord("Extract DOCX Text", `${stem}.txt`);
    } catch (err) {
      onError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleReplace = async () => {
    if (!info) return;
    const dir = outputDir || (await onEnsureOutputDir());
    if (!dir) return;
    setBusy(true);
    try {
      const rep = await docDocxFindReplace({
        path: info.path,
        outputDir: dir,
        outputName: outName || "edited.docx",
        find: findText,
        replace: replaceText,
        removeComments,
        overwritePolicy,
      });
      onSuccess(
        `Saved updated DOCX (${rep.replacements} replacement(s)${removeComments ? ", comments stripped" : ""}).`,
        rep.outputPath
      );
      onRecord("DOCX Find & Replace", outName);
    } catch (err) {
      onError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleExtractMedia = async () => {
    if (!info) return;
    const dir = outputDir || (await onEnsureOutputDir());
    if (!dir) return;
    setBusy(true);
    try {
      const files = await docExtractOfficeMedia({
        path: info.path,
        outputDir: dir,
        overwritePolicy,
      });
      if (files.length === 0) {
        onSuccess("No embedded images found inside word/media/.");
      } else {
        onSuccess(`Extracted ${files.length} embedded media file(s).`, files[0]);
        onRecord("Extract DOCX Media", info.fileName);
      }
    } catch (err) {
      onError(String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--accent-muted)] text-[var(--accent)]">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-medium text-[var(--text-primary)]">
                {info ? info.fileName : "Open a .docx Word Document"}
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                {info
                  ? `${formatBytes(info.fileSizeBytes)} · ${info.wordCount} words · ${info.paragraphCount} paragraphs · ${info.tableCount} tables`
                  : "Targeted streaming XML inspection & find/replace preserving styles and media."}
              </p>
            </div>
          </div>
          <Button onClick={handleOpen} disabled={!native || busy}>
            <FolderOpen className="h-4 w-4" />
            {info ? "Open another DOCX" : "Browse DOCX"}
          </Button>
        </CardContent>
      </Card>

      {info && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <h3 className="text-sm font-medium text-[var(--text-primary)]">Structure & Content</h3>
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="neutral">{info.headingCount} headings</Badge>
                <Badge variant="neutral">{info.embeddedImageCount} images</Badge>
                <Badge variant="neutral">{info.hyperlinkCount} links</Badge>
                <Badge variant="neutral">{info.commentCount} comments</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              {(info.metadata.title || info.metadata.author || info.metadata.created) && (
                <div className="grid gap-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--surface-sunken)] p-2.5 sm:grid-cols-3">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Title</p>
                    <p className="text-[var(--text-primary)]">{info.metadata.title ?? "—"}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Author</p>
                    <p className="text-[var(--text-primary)]">{info.metadata.author ?? "—"}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Created</p>
                    <p className="text-[var(--text-primary)]">{info.metadata.created ?? "—"}</p>
                  </div>
                </div>
              )}
              <div className="max-h-64 space-y-1.5 overflow-auto rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--surface-sunken)] p-3 text-[var(--text-secondary)]">
                {info.paragraphs.slice(0, 80).map((p, i) => (
                  <p key={i} className={info.headings.includes(p) ? "font-semibold text-[var(--text-primary)]" : ""}>
                    {p}
                  </p>
                ))}
                {info.paragraphs.length > 80 && (
                  <p className="text-[var(--text-muted)]">… {info.paragraphs.length - 80} more paragraph(s)</p>
                )}
              </div>
              {info.tables.length > 0 && (
                <div className="space-y-2">
                  <p className="font-medium text-[var(--text-primary)]">First Table Preview</p>
                  <div className="overflow-x-auto rounded border border-[var(--border-subtle)]">
                    <table className="w-full text-left text-[11px]">
                      <tbody>
                        {info.tables[0].slice(0, 12).map((row, ri) => (
                          <tr key={ri} className="border-b border-[var(--border-subtle)] last:border-b-0">
                            {row.map((cell, ci) => (
                              <td key={ci} className="px-2 py-1 text-[var(--text-secondary)]">
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
              {info.hyperlinks.length > 0 && (
                <div className="space-y-1">
                  <p className="font-medium text-[var(--text-primary)]">
                    Hyperlinks ({info.hyperlinks.length})
                  </p>
                  <ul className="max-h-24 space-y-0.5 overflow-auto rounded border border-[var(--border-subtle)] bg-[var(--surface-sunken)] p-2 font-mono text-[11px] text-[var(--text-muted)]">
                    {info.hyperlinks.map((link, i) => (
                      <li key={`${link}-${i}`} className="truncate">
                        {link}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <h3 className="text-sm font-medium text-[var(--text-primary)]">Targeted XML Edit & Export</h3>
            </CardHeader>
            <CardContent className="space-y-2.5 text-xs">
              <p className="text-[var(--text-muted)]">
                Writes a new copy while keeping untouched ZIP parts intact. Note: matches text within single XML runs (words split across formatting runs are not merged).
              </p>
              <input
                value={findText}
                onChange={(e) => setFindText(e.target.value)}
                placeholder="Find text in paragraphs..."
                className="w-full rounded border border-[var(--border-subtle)] bg-[var(--surface-sunken)] px-2.5 py-1.5"
              />
              <input
                value={replaceText}
                onChange={(e) => setReplaceText(e.target.value)}
                placeholder="Replace with..."
                className="w-full rounded border border-[var(--border-subtle)] bg-[var(--surface-sunken)] px-2.5 py-1.5"
              />
              <label className="flex items-center gap-2 text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={removeComments}
                  onChange={(e) => setRemoveComments(e.target.checked)}
                />
                Remove word/comments.xml
              </label>
              <input
                value={outName}
                onChange={(e) => setOutName(e.target.value)}
                placeholder="Output filename"
                className="w-full rounded border border-[var(--border-subtle)] bg-[var(--surface-sunken)] px-2.5 py-1.5"
              />
              <div className="flex flex-col gap-2 pt-1">
                <Button size="sm" onClick={handleReplace} disabled={busy || (!findText && !removeComments)}>
                  Save Updated Copy
                </Button>
                <Button size="sm" variant="secondary" onClick={handleExtractText} disabled={busy}>
                  Save Plain Text (.txt)
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={handleExtractTables}
                  disabled={busy || info.tableCount === 0}
                >
                  Extract Tables as CSV ({info.tableCount})
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={handleExtractMedia}
                  disabled={busy || info.embeddedImageCount === 0}
                >
                  <ImageDown className="h-3.5 w-3.5" />
                  Extract Embedded Media ({info.embeddedImageCount})
                </Button>
              </div>
              <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-3">
                <p className="font-medium text-[var(--text-primary)]">Edit Core Metadata</p>
                <input
                  value={metaTitle}
                  onChange={(e) => setMetaTitle(e.target.value)}
                  placeholder="Title"
                  className="w-full rounded border border-[var(--border-subtle)] bg-[var(--surface-sunken)] px-2.5 py-1"
                />
                <input
                  value={metaAuthor}
                  onChange={(e) => setMetaAuthor(e.target.value)}
                  placeholder="Author"
                  className="w-full rounded border border-[var(--border-subtle)] bg-[var(--surface-sunken)] px-2.5 py-1"
                />
                <input
                  value={metaSubject}
                  onChange={(e) => setMetaSubject(e.target.value)}
                  placeholder="Subject"
                  className="w-full rounded border border-[var(--border-subtle)] bg-[var(--surface-sunken)] px-2.5 py-1"
                />
                <Button size="sm" variant="secondary" onClick={handleUpdateMetadata} disabled={busy}>
                  Save Metadata Copy
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

export function SpreadsheetTab({
  native,
  outputDir,
  overwritePolicy,
  onEnsureOutputDir,
  onSuccess,
  onError,
  onRecord,
}: OfficeTabProps) {
  const [wbPath, setWbPath] = useState<string | null>(null);
  const [wbInfo, setWbInfo] = useState<SpreadsheetInfo | null>(null);
  const [activeSheet, setActiveSheet] = useState(0);
  const [delimiter, setDelimiter] = useState(",");
  const [csvPreviewRows, setCsvPreviewRows] = useState<string[][]>([]);
  const [cleanOpts, setCleanOpts] = useState<CsvCleanOptions>({
    delimiter: ",",
    outputDelimiter: ",",
    trimWhitespace: true,
    removeEmptyRows: true,
    removeEmptyColumns: false,
    removeDuplicates: true,
    normalizeHeaders: false,
    findText: "",
    replaceText: "",
    sortColumn: null,
    filterColumn: null,
    filterContains: "",
  });
  const [cleanReport, setCleanReport] = useState<CsvCleanReport | null>(null);
  const [splitRows, setSplitRows] = useState(500);
  const [busy, setBusy] = useState(false);

  const handleOpen = async () => {
    const picked = await pickSpreadsheets(false);
    if (!picked[0]) return;
    const p = picked[0];
    setWbPath(p);
    setCleanReport(null);
    if (/\.(xlsx|xls|ods)$/i.test(p)) {
      setBusy(true);
      try {
        const info = await docSpreadsheetInspect(p);
        setWbInfo(info);
        setActiveSheet(0);
        onSuccess(`Loaded workbook with ${info.sheetCount} sheet(s).`);
      } catch (err) {
        onError(String(err));
      } finally {
        setBusy(false);
      }
    } else {
      setWbInfo(null);
      const d = p.toLowerCase().endsWith(".tsv") ? "tab" : ",";
      setDelimiter(d);
      setCleanOpts((o) => ({ ...o, delimiter: d, outputDelimiter: d }));
      docCsvPreview({ path: p, delimiter: d, maxRows: 12 })
        .then(setCsvPreviewRows)
        .catch(() => setCsvPreviewRows([]));
      onSuccess("Selected delimited text file for CSV/TSV tools.");
    }
  };

  const handleExportDelimited = async (delim: "," | "tab") => {
    if (!wbPath || !wbInfo) return;
    const dir = outputDir || (await onEnsureOutputDir());
    if (!dir) return;
    const sheet = wbInfo.sheets[activeSheet];
    const ext = delim === "tab" ? "tsv" : "csv";
    const stem = wbInfo.fileName.replace(/\.[^.]+$/, "");
    setBusy(true);
    try {
      const [out, rows] = await docSpreadsheetToDelimited({
        path: wbPath,
        sheetName: sheet?.name ?? null,
        outputDir: dir,
        outputName: `${stem}.${ext}`,
        delimiter: delim,
        overwritePolicy,
      });
      onSuccess(`Exported ${rows} row(s) to ${ext.toUpperCase()}.`, out);
      onRecord(`Export Sheet → ${ext.toUpperCase()}`, wbInfo.fileName);
    } catch (err) {
      onError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCsvToXlsx = async () => {
    if (!wbPath) return;
    const dir = outputDir || (await onEnsureOutputDir());
    if (!dir) return;
    const stem = wbPath.split(/[\\/]/).pop()?.replace(/\.[^.]+$/, "") ?? "sheet";
    setBusy(true);
    try {
      const [out, rows, cols] = await docCsvToXlsx({
        path: wbPath,
        delimiter,
        outputDir: dir,
        outputName: `${stem}.xlsx`,
        overwritePolicy,
      });
      onSuccess(`Created XLSX (${rows} rows × ${cols} cols).`, out);
      onRecord("CSV → XLSX", `${stem}.xlsx`);
    } catch (err) {
      onError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCleanCsv = async () => {
    if (!wbPath) return;
    const dir = outputDir || (await onEnsureOutputDir());
    if (!dir) return;
    const stem = wbPath.split(/[\\/]/).pop()?.replace(/\.[^.]+$/, "") ?? "cleaned";
    setBusy(true);
    try {
      const rep = await docCsvClean({
        path: wbPath,
        outputDir: dir,
        outputName: `${stem}-cleaned.csv`,
        options: cleanOpts,
        overwritePolicy,
      });
      setCleanReport(rep);
      onSuccess(
        `Cleaned CSV: ${rep.rowsBefore} → ${rep.rowsAfter} rows (${rep.duplicatesRemoved} duplicates removed).`,
        rep.outputPath
      );
      onRecord("CSV Clean", `${stem}-cleaned.csv`);
    } catch (err) {
      onError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleMergeCsv = async () => {
    const picked = await pickSpreadsheets(true);
    if (picked.length < 2) return;
    const dir = outputDir || (await onEnsureOutputDir());
    if (!dir) return;
    setBusy(true);
    try {
      const [out, total] = await docCsvMerge({
        paths: picked,
        outputDir: dir,
        outputName: "merged.csv",
        delimiter,
        overwritePolicy,
      });
      onSuccess(`Merged ${picked.length} CSV files (${total} rows).`, out);
      onRecord("CSV Merge", "merged.csv");
    } catch (err) {
      onError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSplitCsv = async () => {
    if (!wbPath) return;
    const dir = outputDir || (await onEnsureOutputDir());
    if (!dir) return;
    setBusy(true);
    try {
      const parts = await docCsvSplit({
        path: wbPath,
        outputDir: dir,
        rowsPerFile: splitRows,
        delimiter,
        overwritePolicy,
      });
      onSuccess(`Split CSV into ${parts.length} part(s) preserving headers.`, parts[0]);
      onRecord("CSV Split", wbPath.split(/[\\/]/).pop() ?? "split.csv");
    } catch (err) {
      onError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const currentSheet = wbInfo?.sheets[activeSheet];

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--accent-muted)] text-[var(--accent)]">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-medium text-[var(--text-primary)]">
                {wbPath ? wbPath.split(/[\\/]/).pop() : "Open XLSX, XLS, ODS, CSV, or TSV"}
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                Inspect formulas & preview grids via calamine; convert CSV↔XLSX and clean/merge/split CSVs.
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={handleMergeCsv} disabled={!native || busy}>
              Merge Multiple CSVs
            </Button>
            <Button size="sm" onClick={handleOpen} disabled={!native || busy}>
              <FolderOpen className="h-4 w-4" />
              Browse File
            </Button>
          </div>
        </CardContent>
      </Card>

      {wbInfo && currentSheet && (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {wbInfo.sheets.map((s, i) => (
                <Button
                  key={s.name}
                  size="sm"
                  variant={i === activeSheet ? "primary" : "secondary"}
                  onClick={() => setActiveSheet(i)}
                >
                  {s.name}
                </Button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="neutral">
                {currentSheet.rows} rows × {currentSheet.cols} cols
              </Badge>
              <Badge variant="accent">{currentSheet.formulaCount} formulas</Badge>
              <Button size="sm" variant="secondary" onClick={() => handleExportDelimited(",")} disabled={busy}>
                Export CSV
              </Button>
              <Button size="sm" variant="secondary" onClick={() => handleExportDelimited("tab")} disabled={busy}>
                Export TSV
              </Button>
            </div>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left font-mono text-[11px]">
              <tbody>
                {currentSheet.previewRows.map((row, ri) => (
                  <tr
                    key={ri}
                    className={
                      ri === 0
                        ? "border-b border-[var(--border-strong)] bg-[var(--surface-sunken)] font-semibold text-[var(--text-primary)]"
                        : "border-b border-[var(--border-subtle)] text-[var(--text-secondary)]"
                    }
                  >
                    {row.map((cell, ci) => (
                      <td key={ci} className="max-w-[200px] truncate px-2 py-1">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-[11px] text-[var(--text-muted)]">
              Showing up to 50 preview rows. Note: CSV/TSV exports contain evaluated values only (formulas &amp; Excel styling are not exported to plain text).
            </p>
            {currentSheet.formulaPreview.length > 0 && (
              <div className="mt-3 rounded border border-[var(--border-subtle)] bg-[var(--surface-sunken)] p-2.5 text-[11px]">
                <p className="mb-1 font-medium text-[var(--text-primary)]">
                  Formula Cells (first {currentSheet.formulaPreview.length} of {currentSheet.formulaCount})
                </p>
                <div className="max-h-28 space-y-0.5 overflow-auto font-mono text-[var(--text-secondary)]">
                  {currentSheet.formulaPreview.map((fc, i) => (
                    <p key={i}>
                      R{fc.row}C{fc.col}: {fc.formula}
                    </p>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {wbPath && !wbInfo && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader className="pb-2">
              <h3 className="text-sm font-medium text-[var(--text-primary)]">CSV / TSV Cleaning</h3>
            </CardHeader>
            <CardContent className="space-y-2.5 text-xs">
              <div className="flex flex-wrap gap-x-4 gap-y-2 text-[var(--text-secondary)]">
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={cleanOpts.trimWhitespace}
                    onChange={(e) => setCleanOpts((o) => ({ ...o, trimWhitespace: e.target.checked }))}
                  />
                  Trim whitespace
                </label>
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={cleanOpts.removeEmptyRows}
                    onChange={(e) => setCleanOpts((o) => ({ ...o, removeEmptyRows: e.target.checked }))}
                  />
                  Remove empty rows
                </label>
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={cleanOpts.removeDuplicates}
                    onChange={(e) => setCleanOpts((o) => ({ ...o, removeDuplicates: e.target.checked }))}
                  />
                  Remove duplicates
                </label>
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={cleanOpts.removeEmptyColumns}
                    onChange={(e) => setCleanOpts((o) => ({ ...o, removeEmptyColumns: e.target.checked }))}
                  />
                  Remove empty columns
                </label>
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={cleanOpts.normalizeHeaders}
                    onChange={(e) => setCleanOpts((o) => ({ ...o, normalizeHeaders: e.target.checked }))}
                  />
                  Normalize headers
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-[var(--text-muted)]">Input delimiter</span>
                  <select
                    value={cleanOpts.delimiter}
                    onChange={(e) => setCleanOpts((o) => ({ ...o, delimiter: e.target.value }))}
                    className="w-full rounded border border-[var(--border-subtle)] bg-[var(--surface-sunken)] px-2 py-1"
                  >
                    <option value=",">Comma (,)</option>
                    <option value=";">Semicolon (;)</option>
                    <option value="tab">Tab (TSV)</option>
                    <option value="|">Pipe (|)</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[var(--text-muted)]">Output delimiter</span>
                  <select
                    value={cleanOpts.outputDelimiter}
                    onChange={(e) => setCleanOpts((o) => ({ ...o, outputDelimiter: e.target.value }))}
                    className="w-full rounded border border-[var(--border-subtle)] bg-[var(--surface-sunken)] px-2 py-1"
                  >
                    <option value=",">Comma (,)</option>
                    <option value=";">Semicolon (;)</option>
                    <option value="tab">Tab (TSV)</option>
                    <option value="|">Pipe (|)</option>
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={cleanOpts.findText}
                  onChange={(e) => setCleanOpts((o) => ({ ...o, findText: e.target.value }))}
                  placeholder="Find cell text..."
                  className="rounded border border-[var(--border-subtle)] bg-[var(--surface-sunken)] px-2.5 py-1.5"
                />
                <input
                  value={cleanOpts.replaceText}
                  onChange={(e) => setCleanOpts((o) => ({ ...o, replaceText: e.target.value }))}
                  placeholder="Replace with..."
                  className="rounded border border-[var(--border-subtle)] bg-[var(--surface-sunken)] px-2.5 py-1.5"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  min={0}
                  value={cleanOpts.sortColumn ?? ""}
                  onChange={(e) =>
                    setCleanOpts((o) => ({
                      ...o,
                      sortColumn: e.target.value === "" ? null : Math.max(0, Number(e.target.value)),
                    }))
                  }
                  placeholder="Sort col # (0+)"
                  className="rounded border border-[var(--border-subtle)] bg-[var(--surface-sunken)] px-2 py-1"
                />
                <input
                  type="number"
                  min={0}
                  value={cleanOpts.filterColumn ?? ""}
                  onChange={(e) =>
                    setCleanOpts((o) => ({
                      ...o,
                      filterColumn: e.target.value === "" ? null : Math.max(0, Number(e.target.value)),
                    }))
                  }
                  placeholder="Filter col #"
                  className="rounded border border-[var(--border-subtle)] bg-[var(--surface-sunken)] px-2 py-1"
                />
                <input
                  value={cleanOpts.filterContains}
                  onChange={(e) => setCleanOpts((o) => ({ ...o, filterContains: e.target.value }))}
                  placeholder="Filter contains..."
                  className="rounded border border-[var(--border-subtle)] bg-[var(--surface-sunken)] px-2 py-1"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={handleCleanCsv} disabled={busy}>
                  Run Cleaning
                </Button>
                <Button size="sm" variant="secondary" onClick={handleCsvToXlsx} disabled={busy}>
                  Convert to XLSX
                </Button>
              </div>
              {cleanReport && (
                <div className="rounded border border-[var(--border-subtle)] bg-[var(--surface-sunken)] p-2.5 text-[11px] text-[var(--text-secondary)]">
                  Rows: {cleanReport.rowsBefore} → {cleanReport.rowsAfter} · Duplicates removed:{" "}
                  {cleanReport.duplicatesRemoved} · Inconsistent rows: {cleanReport.inconsistentRows} ·
                  Empty columns: {cleanReport.emptyColumns.length}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <h3 className="text-sm font-medium text-[var(--text-primary)]">Split CSV by Row Count</h3>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="text-[var(--text-muted)]">Data rows per output file (header kept in each)</span>
                <input
                  type="number"
                  min={1}
                  value={splitRows}
                  onChange={(e) => setSplitRows(Math.max(1, Number(e.target.value) || 1))}
                  className="w-36 rounded border border-[var(--border-subtle)] bg-[var(--surface-sunken)] px-2.5 py-1.5"
                />
              </label>
              <Button size="sm" onClick={handleSplitCsv} disabled={busy}>
                Split CSV
              </Button>
              {csvPreviewRows.length > 0 && (
                <div className="overflow-x-auto rounded border border-[var(--border-subtle)] pt-1">
                  <p className="px-2 py-1 text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                    Input Preview (first {csvPreviewRows.length} rows)
                  </p>
                  <table className="w-full text-left font-mono text-[10px]">
                    <tbody>
                      {csvPreviewRows.map((row, ri) => (
                        <tr key={ri} className="border-t border-[var(--border-subtle)] text-[var(--text-secondary)]">
                          {row.map((cell, ci) => (
                            <td key={ci} className="max-w-[140px] truncate px-2 py-1">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

export function PresentationTab({
  native,
  outputDir,
  overwritePolicy,
  onEnsureOutputDir,
  onSuccess,
  onError,
  onRecord,
}: OfficeTabProps) {
  const [info, setInfo] = useState<PptxInspection | null>(null);
  const [busy, setBusy] = useState(false);

  const handleOpen = async () => {
    const picked = await pickPptxFiles();
    if (!picked[0]) return;
    setBusy(true);
    try {
      const inspected = await docPptxInspect(picked[0]);
      setInfo(inspected);
      onSuccess(`Inspected ${inspected.slideCount} slide(s).`);
    } catch (err) {
      onError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleExport = async (fmt: "txt" | "md" | "pdf") => {
    if (!info) return;
    const dir = outputDir || (await onEnsureOutputDir());
    if (!dir) return;
    setBusy(true);
    try {
      const items = await docConvert({
        paths: [info.path],
        targetFormat: fmt,
        outputDir: dir,
        overwritePolicy,
      });
      const first = items[0];
      if (first?.error) {
        onError(first.error);
      } else if (first?.outputPath) {
        onSuccess(`Exported PPTX to ${fmt.toUpperCase()}.${first.note ? ` ${first.note}` : ""}`, first.outputPath);
        onRecord(`PPTX → ${fmt.toUpperCase()}`, info.fileName);
      }
    } catch (err) {
      onError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleExtractMedia = async () => {
    if (!info) return;
    const dir = outputDir || (await onEnsureOutputDir());
    if (!dir) return;
    setBusy(true);
    try {
      const files = await docExtractOfficeMedia({ path: info.path, outputDir: dir, overwritePolicy });
      if (files.length === 0) {
        onSuccess("No embedded media found inside ppt/media/.");
      } else {
        onSuccess(`Extracted ${files.length} image(s).`, files[0]);
        onRecord("Extract PPTX Media", info.fileName);
      }
    } catch (err) {
      onError(String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--accent-muted)] text-[var(--accent)]">
              <Presentation className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-medium text-[var(--text-primary)]">
                {info ? info.fileName : "Open a .pptx Presentation"}
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                {info
                  ? `${info.slideCount} slides · ${info.wordCount} words · ${info.embeddedImageCount} embedded image(s)`
                  : "Extract slide text, speaker notes & media. Animations, layouts & slide editing are not modified."}
              </p>
            </div>
          </div>
          <Button onClick={handleOpen} disabled={!native || busy}>
            <FolderOpen className="h-4 w-4" />
            Browse PPTX
          </Button>
        </CardContent>
      </Card>

      {info && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => handleExport("txt")} disabled={busy}>
              Export TXT
            </Button>
            <Button size="sm" variant="secondary" onClick={() => handleExport("md")} disabled={busy}>
              Export Markdown
            </Button>
            <Button size="sm" variant="secondary" onClick={() => handleExport("pdf")} disabled={busy}>
              Export PDF
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={handleExtractMedia}
              disabled={busy || info.embeddedImageCount === 0}
            >
              <ImageDown className="h-3.5 w-3.5" />
              Extract Media ({info.embeddedImageCount})
            </Button>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {info.slides.map((slide) => (
              <Card key={slide.slideNumber}>
                <CardHeader className="pb-1.5">
                  <h4 className="text-xs font-semibold text-[var(--text-primary)]">
                    Slide {slide.slideNumber}
                  </h4>
                </CardHeader>
                <CardContent className="space-y-2 text-xs text-[var(--text-secondary)]">
                  <p className="whitespace-pre-wrap">{slide.texts.join("\n") || "(No text on slide)"}</p>
                  {slide.notes && (
                    <p className="rounded border border-[var(--border-subtle)] bg-[var(--surface-sunken)] p-2 text-[11px] text-[var(--text-muted)]">
                      <span className="font-medium text-[var(--text-secondary)]">Notes: </span>
                      {slide.notes}
                    </p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
