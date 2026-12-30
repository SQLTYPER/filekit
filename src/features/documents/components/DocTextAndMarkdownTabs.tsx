import { useEffect, useState } from "react";
import { Code2, ExternalLink, FileCode2, FolderOpen } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  docAnalyzeMarkdown,
  docConvertEncoding,
  docExportMarkdown,
  docHtmlToMarkdown,
  docReadTextFile,
  docTextStats,
  docTextTransform,
  pickTextFiles,
} from "@/services/documentService";
import { revealInExplorer } from "@/services/fileService";
import type { MarkdownAnalysis, TextStats, TextTransformOptions } from "@/types/document";
import type { OverwritePolicy } from "@/types/processing";
import { formatBytes } from "@/utils/format";

interface SharedTabProps {
  native: boolean;
  outputDir: string;
  overwritePolicy: OverwritePolicy;
  onEnsureOutputDir: () => Promise<string | null>;
  onSuccess: (msg: string, revealPath?: string) => void;
  onError: (msg: string) => void;
  onRecord: (action: string, fileName: string) => void;
}

export function TextToolsTab({
  native,
  outputDir,
  overwritePolicy,
  onEnsureOutputDir,
  onSuccess,
  onError,
  onRecord,
}: SharedTabProps) {
  const [text, setText] = useState("");
  const [stats, setStats] = useState<TextStats | null>(null);
  const [showLineNumbers, setShowLineNumbers] = useState(true);
  const [utf8Status, setUtf8Status] = useState<boolean | null>(null);
  const [opts, setOpts] = useState<TextTransformOptions>({
    findText: "",
    replaceText: "",
    removeDuplicates: false,
    sortLines: false,
    trimLines: true,
    removeBlankLines: false,
    lineEnding: "lf",
    caseMode: "none",
  });
  const [codecOutput, setCodecOutput] = useState("");
  const [encPath, setEncPath] = useState<string | null>(null);
  const [fromEnc, setFromEnc] = useState("windows-1252");
  const [toEnc, setToEnc] = useState("utf-8");
  const [encOutName, setEncOutName] = useState("converted-utf8.txt");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!native) {
      const words = text.trim() ? text.trim().split(/\s+/).length : 0;
      setStats({
        words,
        characters: text.length,
        charactersNoSpaces: text.replace(/\s+/g, "").length,
        lines: text ? text.split(/\r?\n/).length : 0,
        sentences: (text.match(/[.!?]/g) ?? []).length,
        paragraphs: text.split(/\n\n/).filter((p) => p.trim()).length,
        isValidUtf8: true,
      });
      return;
    }
    const timer = window.setTimeout(() => {
      docTextStats(text)
        .then(setStats)
        .catch(() => {});
    }, 120);
    return () => window.clearTimeout(timer);
  }, [text, native]);

  const handleTransform = async () => {
    try {
      if (!native) {
        onError("Native text transforms require the desktop runtime.");
        return;
      }
      const next = await docTextTransform(text, opts);
      setText(next);
      onSuccess("Applied text transformation locally.");
    } catch (err) {
      onError(String(err));
    }
  };

  const applyCodec = (fn: (s: string) => string, label: string) => {
    try {
      setCodecOutput(fn(text));
      onSuccess(`${label} completed locally.`);
    } catch (err) {
      onError(`${label} failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleLoadTextFile = async () => {
    const picked = await pickTextFiles();
    if (!picked[0]) return;
    try {
      const loaded = await docReadTextFile(picked[0]);
      setText(loaded.content);
      setUtf8Status(loaded.isValidUtf8);
      onSuccess(
        `Loaded ${loaded.fileName} (${formatBytes(loaded.byteSize)})${loaded.truncated ? " — truncated to 512 KiB preview." : "."}`
      );
    } catch (err) {
      onError(String(err));
    }
  };

  const handlePickEncodingFile = async () => {
    const picked = await pickTextFiles();
    if (picked[0]) {
      setEncPath(picked[0]);
    }
  };

  const handleConvertEncoding = async () => {
    if (!encPath) return;
    const dir = outputDir || (await onEnsureOutputDir());
    if (!dir) return;
    setBusy(true);
    try {
      const rep = await docConvertEncoding({
        inputPath: encPath,
        outputDir: dir,
        outputName: encOutName || "converted.txt",
        fromEncoding: fromEnc,
        toEncoding: toEnc,
        overwritePolicy,
      });
      onSuccess(
        `Converted encoding (${formatBytes(rep.bytesWritten)})${rep.hadLossyChars ? " — some characters were substituted." : "."}`,
        rep.outputPath
      );
      onRecord("Encoding Conversion", encOutName);
    } catch (err) {
      onError(String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
          <div className="flex items-center gap-2">
            <Code2 className="h-4 w-4 text-[var(--accent)]" />
            <h3 className="text-sm font-medium text-[var(--text-primary)]">Local Text Editor & Transforms</h3>
          </div>
          <div className="flex items-center gap-1.5">
            <Button variant="secondary" size="sm" onClick={handleLoadTextFile} disabled={!native}>
              <FolderOpen className="h-3.5 w-3.5" />
              Load File
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowLineNumbers((v) => !v)}
            >
              {showLineNumbers ? "Hide # lines" : "Show # lines"}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setText("")}>
              Clear
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--surface-sunken)] focus-within:border-[var(--accent)]">
            {showLineNumbers && (
              <pre
                aria-hidden="true"
                className="select-none border-r border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-2.5 py-3 text-right font-mono text-xs leading-[1.5] text-[var(--text-muted)]"
              >
                {Array.from({ length: Math.max(1, text.split("\n").length) }, (_, i) => i + 1).join("\n")}
              </pre>
            )}
            <textarea
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setUtf8Status(true);
              }}
              rows={11}
              placeholder="Paste or type text here. Nothing leaves your device."
              className="w-full resize-y bg-transparent p-3 font-mono text-xs leading-[1.5] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
            />
          </div>
          {stats && (
            <div className="flex flex-wrap gap-2 text-xs">
              <Badge variant="neutral">{stats.words} words</Badge>
              <Badge variant="neutral">{stats.characters} chars</Badge>
              <Badge variant="neutral">{stats.charactersNoSpaces} no-space</Badge>
              <Badge variant="neutral">{stats.lines} lines</Badge>
              <Badge variant="neutral">{stats.sentences} sentences</Badge>
              <Badge variant="neutral">{stats.paragraphs} paragraphs</Badge>
              <Badge variant={utf8Status === false ? "warning" : "accent"}>
                {utf8Status === false ? "Invalid UTF-8 bytes replaced" : "UTF-8 valid"}
              </Badge>
            </div>
          )}

          <div className="grid gap-2 sm:grid-cols-2">
            <input
              value={opts.findText}
              onChange={(e) => setOpts((o) => ({ ...o, findText: e.target.value }))}
              placeholder="Find text..."
              className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--surface-sunken)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
            />
            <input
              value={opts.replaceText}
              onChange={(e) => setOpts((o) => ({ ...o, replaceText: e.target.value }))}
              placeholder="Replace with..."
              className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--surface-sunken)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
            />
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-[var(--text-secondary)]">
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={opts.trimLines}
                onChange={(e) => setOpts((o) => ({ ...o, trimLines: e.target.checked }))}
              />
              Trim lines
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={opts.removeBlankLines}
                onChange={(e) => setOpts((o) => ({ ...o, removeBlankLines: e.target.checked }))}
              />
              Remove blank lines
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={opts.removeDuplicates}
                onChange={(e) => setOpts((o) => ({ ...o, removeDuplicates: e.target.checked }))}
              />
              Remove duplicates
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={opts.sortLines}
                onChange={(e) => setOpts((o) => ({ ...o, sortLines: e.target.checked }))}
              />
              Sort lines
            </label>
            <select
              value={opts.caseMode}
              onChange={(e) =>
                setOpts((o) => ({
                  ...o,
                  caseMode: e.target.value as TextTransformOptions["caseMode"],
                }))
              }
              className="rounded border border-[var(--border-subtle)] bg-[var(--surface-sunken)] px-2 py-1 text-xs"
            >
              <option value="none">Keep case</option>
              <option value="lower">lowercase</option>
              <option value="upper">UPPERCASE</option>
              <option value="title">Title Case</option>
            </select>
            <select
              value={opts.lineEnding}
              onChange={(e) =>
                setOpts((o) => ({
                  ...o,
                  lineEnding: e.target.value as TextTransformOptions["lineEnding"],
                }))
              }
              className="rounded border border-[var(--border-subtle)] bg-[var(--surface-sunken)] px-2 py-1 text-xs"
            >
              <option value="lf">LF (\n)</option>
              <option value="crlf">CRLF (\r\n)</option>
            </select>
          </div>

          <Button size="sm" onClick={handleTransform} disabled={!text}>
            Apply Transform
          </Button>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <Card>
          <CardHeader className="pb-2">
            <h3 className="text-sm font-medium text-[var(--text-primary)]">Quick Encoders / Decoders</h3>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="grid grid-cols-2 gap-1.5">
              <Button size="sm" variant="secondary" onClick={() => applyCodec((s) => btoa(unescape(encodeURIComponent(s))), "Base64 encode")}>
                Base64 Enc
              </Button>
              <Button size="sm" variant="secondary" onClick={() => applyCodec((s) => decodeURIComponent(escape(atob(s.trim()))), "Base64 decode")}>
                Base64 Dec
              </Button>
              <Button size="sm" variant="secondary" onClick={() => applyCodec((s) => encodeURIComponent(s), "URL encode")}>
                URL Enc
              </Button>
              <Button size="sm" variant="secondary" onClick={() => applyCodec((s) => decodeURIComponent(s), "URL decode")}>
                URL Dec
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  applyCodec(
                    (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"),
                    "HTML escape"
                  )
                }
              >
                HTML Esc
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  applyCodec((s) => {
                    const el = document.createElement("textarea");
                    el.innerHTML = s;
                    return el.value;
                  }, "HTML unescape")
                }
              >
                HTML Unesc
              </Button>
            </div>
            {codecOutput && (
              <textarea
                readOnly
                value={codecOutput}
                rows={4}
                className="w-full rounded border border-[var(--border-subtle)] bg-[var(--surface-sunken)] p-2 font-mono text-xs text-[var(--text-primary)]"
              />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <h3 className="text-sm font-medium text-[var(--text-primary)]">File Encoding Converter</h3>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            <Button size="sm" variant="secondary" onClick={handlePickEncodingFile} disabled={!native}>
              <FolderOpen className="h-3.5 w-3.5" />
              {encPath ? "Change file" : "Select text file"}
            </Button>
            {encPath && (
              <p className="truncate font-mono text-[11px] text-[var(--text-muted)]">{encPath}</p>
            )}
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-[var(--text-muted)]">From</span>
                <select
                  value={fromEnc}
                  onChange={(e) => setFromEnc(e.target.value)}
                  className="w-full rounded border border-[var(--border-subtle)] bg-[var(--surface-sunken)] px-2 py-1"
                >
                  <option value="windows-1252">Windows-1252</option>
                  <option value="utf-8">UTF-8</option>
                  <option value="utf-16le">UTF-16LE</option>
                  <option value="utf-16be">UTF-16BE</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[var(--text-muted)]">To</span>
                <select
                  value={toEnc}
                  onChange={(e) => setToEnc(e.target.value)}
                  className="w-full rounded border border-[var(--border-subtle)] bg-[var(--surface-sunken)] px-2 py-1"
                >
                  <option value="utf-8">UTF-8</option>
                  <option value="windows-1252">Windows-1252</option>
                  <option value="utf-16le">UTF-16LE</option>
                  <option value="utf-16be">UTF-16BE</option>
                </select>
              </label>
            </div>
            <input
              value={encOutName}
              onChange={(e) => setEncOutName(e.target.value)}
              placeholder="Output filename"
              className="w-full rounded border border-[var(--border-subtle)] bg-[var(--surface-sunken)] px-2.5 py-1.5"
            />
            <Button size="sm" onClick={handleConvertEncoding} disabled={!encPath || busy || !native}>
              {busy ? "Converting..." : "Convert Encoding"}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function MarkdownToolsTab({
  native,
  outputDir,
  overwritePolicy,
  onEnsureOutputDir,
  onSuccess,
  onError,
  onRecord,
}: SharedTabProps) {
  const [markdown, setMarkdown] = useState(
    "# FileKit Notes\n\nWrite or paste **Markdown** here.\n\n## Features\n- Sanitized preview (scripts stripped & sandboxed)\n- Headings, TOC, links & image references\n- Export to HTML or PDF locally\n"
  );
  const [analysis, setAnalysis] = useState<MarkdownAnalysis | null>(null);
  const [htmlInput, setHtmlInput] = useState("");
  const [exportTitle, setExportTitle] = useState("Document");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!native) return;
    const timer = window.setTimeout(() => {
      docAnalyzeMarkdown(markdown)
        .then(setAnalysis)
        .catch(() => {});
    }, 120);
    return () => window.clearTimeout(timer);
  }, [markdown, native]);

  const handleExport = async (format: "html" | "pdf") => {
    const dir = outputDir || (await onEnsureOutputDir());
    if (!dir) return;
    setBusy(true);
    try {
      const safeSlug = (exportTitle.trim() || "document").replace(/[^a-zA-Z0-9_-]+/g, "-");
      const outPath = await docExportMarkdown({
        markdown,
        title: exportTitle.trim() || "Document",
        format,
        outputDir: dir,
        outputName: `${safeSlug}.${format}`,
        overwritePolicy,
      });
      onSuccess(`Exported Markdown to ${format.toUpperCase()}.`, outPath);
      onRecord(`Markdown → ${format.toUpperCase()}`, `${safeSlug}.${format}`);
    } catch (err) {
      onError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleHtmlToMd = async () => {
    if (!htmlInput.trim()) return;
    try {
      const md = await docHtmlToMarkdown(htmlInput);
      setMarkdown(md);
      onSuccess("Converted HTML into Markdown editor.");
    } catch (err) {
      onError(String(err));
    }
  };

  const previewDoc = analysis
    ? `<!doctype html><html><head><meta charset="utf-8"><style>
        body { font-family: system-ui, sans-serif; color: #e5e7eb; background: #16181d; margin: 16px; line-height: 1.55; font-size: 13px; }
        h1,h2,h3 { color: #f8fafc; margin: 12px 0 6px; }
        a { color: #60a5fa; }
        code { background: #0f1115; padding: 1px 5px; border-radius: 4px; }
        table { border-collapse: collapse; width: 100%; }
        th,td { border: 1px solid #2b303a; padding: 6px 8px; }
      </style></head><body>${analysis.safeHtml}</body></html>`
    : "";

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div className="flex items-center gap-2">
              <FileCode2 className="h-4 w-4 text-[var(--accent)]" />
              <h3 className="text-sm font-medium text-[var(--text-primary)]">Markdown Source</h3>
            </div>
            <div className="flex items-center gap-1.5">
              <input
                value={exportTitle}
                onChange={(e) => setExportTitle(e.target.value)}
                placeholder="Export title"
                className="w-32 rounded border border-[var(--border-subtle)] bg-[var(--surface-sunken)] px-2 py-1 text-xs"
              />
              <Button size="sm" variant="secondary" onClick={() => handleExport("html")} disabled={!native || busy}>
                HTML
              </Button>
              <Button size="sm" onClick={() => handleExport("pdf")} disabled={!native || busy}>
                PDF
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <textarea
              value={markdown}
              onChange={(e) => setMarkdown(e.target.value)}
              rows={13}
              className="w-full rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--surface-sunken)] p-3 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <h3 className="text-sm font-medium text-[var(--text-primary)]">Sanitized Preview</h3>
            <Badge variant="accent">Scripts stripped · sandboxed</Badge>
          </CardHeader>
          <CardContent>
            {native ? (
              <iframe
                title="Sanitized Markdown Preview"
                sandbox=""
                srcDoc={previewDoc}
                className="h-[296px] w-full rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[#16181d]"
              />
            ) : (
              <p className="text-xs text-[var(--text-muted)]">
                Open FileKit desktop to run the CommonMark Rust parser & sandboxed preview.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <h3 className="text-sm font-medium text-[var(--text-primary)]">Extracted Structure</h3>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            <div className="flex flex-wrap gap-2">
              <Badge variant="neutral">{analysis?.headings.length ?? 0} headings</Badge>
              <Badge variant="neutral">{analysis?.links.length ?? 0} links</Badge>
              <Badge variant="neutral">{analysis?.imageRefs.length ?? 0} images</Badge>
              {analysis && analysis.validationWarnings.length > 0 && (
                <Badge variant="warning">{analysis.validationWarnings.length} warning(s)</Badge>
              )}
            </div>
            {analysis && analysis.validationWarnings.length > 0 && (
              <ul className="space-y-1 rounded border border-[var(--warning)]/40 bg-[var(--warning-muted)] p-2 text-[11px] text-[var(--warning)]">
                {analysis.validationWarnings.map((w, i) => (
                  <li key={i}>• {w}</li>
                ))}
              </ul>
            )}
            {analysis?.tocMarkdown && (
              <pre className="max-h-28 overflow-auto rounded border border-[var(--border-subtle)] bg-[var(--surface-sunken)] p-2 font-mono text-[11px] text-[var(--text-secondary)]">
                {analysis.tocMarkdown}
              </pre>
            )}
            {analysis && analysis.links.length > 0 && (
              <div className="space-y-1">
                <p className="font-medium text-[var(--text-secondary)]">Links</p>
                <ul className="max-h-24 space-y-0.5 overflow-auto font-mono text-[11px] text-[var(--text-muted)]">
                  {analysis.links.map((l, i) => (
                    <li key={`${l}-${i}`} className="flex items-center gap-1 truncate">
                      <ExternalLink className="h-3 w-3 shrink-0" />
                      <span className="truncate">{l}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <h3 className="text-sm font-medium text-[var(--text-primary)]">HTML → Markdown</h3>
            <Button size="sm" variant="secondary" onClick={handleHtmlToMd} disabled={!native || !htmlInput.trim()}>
              Convert to Editor
            </Button>
          </CardHeader>
          <CardContent>
            <textarea
              value={htmlInput}
              onChange={(e) => setHtmlInput(e.target.value)}
              rows={5}
              placeholder="<h1>Heading</h1><p>Paste HTML snippet here...</p>"
              className="w-full rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--surface-sunken)] p-2.5 font-mono text-xs text-[var(--text-primary)]"
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function ResultBanner({
  statusMsg,
  errorMsg,
  lastPath,
}: {
  statusMsg: string | null;
  errorMsg: string | null;
  lastPath: string | null;
}) {
  if (!statusMsg && !errorMsg) return null;
  return (
    <div
      className={
        errorMsg
          ? "flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--danger)]/40 bg-[var(--danger-muted)] px-3.5 py-2.5 text-xs text-[var(--danger)]"
          : "flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--success)]/40 bg-[var(--success-muted)] px-3.5 py-2.5 text-xs text-[var(--success)]"
      }
    >
      <span className="min-w-0 truncate">{errorMsg ?? statusMsg}</span>
      {!errorMsg && lastPath && (
        <Button size="sm" variant="secondary" onClick={() => void revealInExplorer(lastPath)}>
          Reveal
        </Button>
      )}
    </div>
  );
}
