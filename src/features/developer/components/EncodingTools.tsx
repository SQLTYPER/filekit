import { useState } from "react";
import { CheckCircle2, Copy, Download, FolderOpen, Trash2, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  devBase64DecodeText,
  devBase64DecodeToFile,
  devBase64EncodeFile,
  devBase64EncodeText,
  devExportTextOutput,
  devFormatJson,
  devParseUrlQuery,
  devUrlDecode,
  devUrlEncode,
  devValidateJson,
  pickAnyFilesForDev,
  pickJsonOrTextFile,
} from "@/services/developerService";
import { docReadTextFile } from "@/services/documentService";
import type { JsonResult, UrlQueryResult } from "@/types/developer";
import type { OverwritePolicy } from "@/types/processing";
import { formatBytes } from "@/utils/format";

export interface DevTabProps {
  native: boolean;
  outputDir: string;
  overwritePolicy: OverwritePolicy;
  onEnsureOutputDir: () => Promise<string | null>;
  onSuccess: (msg: string, revealPath?: string) => void;
  onError: (msg: string) => void;
}

async function copyText(val: string, onSuccess: (m: string) => void, onError: (m: string) => void) {
  try {
    await navigator.clipboard.writeText(val);
    onSuccess("Copied to clipboard.");
  } catch {
    onError("Could not access clipboard.");
  }
}

export function JsonToolTab({
  mode,
  native,
  outputDir,
  overwritePolicy,
  onEnsureOutputDir,
  onSuccess,
  onError,
}: DevTabProps & { mode: "format" | "validate" }) {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [indent, setIndent] = useState<"2" | "4" | "tab" | "minify">("2");
  const [sortKeys, setSortKeys] = useState(false);
  const [result, setResult] = useState<JsonResult | null>(null);

  const handleLoadFile = async () => {
    const p = await pickJsonOrTextFile();
    if (!p) return;
    try {
      const loaded = await docReadTextFile(p);
      setInput(loaded.content);
      setResult(null);
      onSuccess(`Loaded ${loaded.fileName} (${formatBytes(loaded.byteSize)}).`);
    } catch (err) {
      onError(String(err));
    }
  };

  const handleRun = async () => {
    if (!input.trim()) {
      onError("Enter or import JSON first.");
      return;
    }
    try {
      const res =
        mode === "format" ? await devFormatJson(input, indent, sortKeys) : await devValidateJson(input);
      setResult(res);
      if (res.valid) {
        setOutput(mode === "format" ? res.output : "Valid JSON syntax.");
        onSuccess(mode === "format" ? "JSON formatted locally." : "Valid JSON.");
      } else {
        setOutput("");
        onError(
          `Invalid JSON${res.line ? ` (line ${res.line}, col ${res.column ?? 1})` : ""}: ${res.error ?? ""}`
        );
      }
    } catch (err) {
      onError(String(err));
    }
  };

  const handleExport = async () => {
    if (!output) return;
    const dir = outputDir || (await onEnsureOutputDir());
    if (!dir) return;
    try {
      const out = await devExportTextOutput({
        content: output,
        outputDir: dir,
        outputName: "formatted.json",
        overwritePolicy,
      });
      onSuccess("Exported JSON file.", out);
    } catch (err) {
      onError(String(err));
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-2">
          <h3 className="text-sm font-medium text-text-primary">
            {mode === "format" ? "JSON Input" : "JSON to Validate"}
          </h3>
          <div className="flex gap-1.5">
            <Button size="sm" variant="secondary" onClick={handleLoadFile} disabled={!native}>
              <FolderOpen className="h-3.5 w-3.5" />
              Import
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setInput("");
                setOutput("");
                setResult(null);
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            rows={13}
            spellCheck={false}
            placeholder='{"hello": "world"}'
            className="w-full rounded-lg border border-border-subtle bg-inset p-3 font-mono text-xs text-text-primary focus:border-accent focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent"
          />
          {mode === "format" && (
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={indent}
                onChange={(e) => setIndent(e.target.value as "2" | "4" | "tab" | "minify")}
                className="rounded border border-border-subtle bg-inset px-2.5 py-1.5"
              >
                <option value="2">2 spaces</option>
                <option value="4">4 spaces</option>
                <option value="tab">Tabs</option>
                <option value="minify">Minify</option>
              </select>
              <label className="flex items-center gap-1.5 text-text-secondary">
                <input type="checkbox" checked={sortKeys} onChange={(e) => setSortKeys(e.target.checked)} />
                Sort keys
              </label>
            </div>
          )}
          <Button size="sm" onClick={handleRun} disabled={!native}>
            {mode === "format" ? "Format JSON" : "Validate JSON"}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-2">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-medium text-text-primary">Result</h3>
            {result && (
              <Badge variant={result.valid ? "success" : "warning"}>
                {result.valid ? (
                  <>
                    <CheckCircle2 className="h-3 w-3" /> Valid
                  </>
                ) : (
                  <>
                    <XCircle className="h-3 w-3" /> Invalid
                  </>
                )}
              </Badge>
            )}
          </div>
          {output && (
            <div className="flex gap-1.5">
              <Button size="sm" variant="secondary" onClick={() => void copyText(output, onSuccess, onError)}>
                <Copy className="h-3.5 w-3.5" />
                Copy
              </Button>
              {mode === "format" && (
                <Button size="sm" variant="secondary" onClick={handleExport}>
                  <Download className="h-3.5 w-3.5" />
                  Export
                </Button>
              )}
            </div>
          )}
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          {result && !result.valid && (
            <div className="rounded-lg border border-danger/40 bg-danger-soft p-3 text-danger">
              <p className="font-semibold">
                Syntax error{result.line ? ` at line ${result.line}, column ${result.column ?? 1}` : ""}
              </p>
              <p className="mt-1 font-mono text-[11px]">{result.error}</p>
            </div>
          )}
          <textarea
            readOnly
            value={output}
            rows={13}
            placeholder="Output appears here (never logged or saved automatically)."
            className="w-full rounded-lg border border-border-subtle bg-inset p-3 font-mono text-xs text-text-primary"
          />
        </CardContent>
      </Card>
    </div>
  );
}

export function Base64Tab({
  native,
  outputDir,
  overwritePolicy,
  onEnsureOutputDir,
  onSuccess,
  onError,
}: DevTabProps) {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [meta, setMeta] = useState<string | null>(null);
  const [outName, setOutName] = useState("decoded.bin");

  const handleEncodeText = async () => {
    try {
      const res = await devBase64EncodeText(input);
      setOutput(res.output);
      setMeta(`Encoded ${formatBytes(res.byteLen)} UTF-8 → ${res.output.length} chars`);
      onSuccess("Base64 encoded locally.");
    } catch (err) {
      onError(String(err));
    }
  };

  const handleDecodeText = async () => {
    try {
      const res = await devBase64DecodeText(input);
      setOutput(res.output);
      setMeta(`Decoded ${formatBytes(res.byteLen)} valid UTF-8 text`);
      onSuccess("Base64 decoded locally.");
    } catch (err) {
      setOutput("");
      onError(String(err));
    }
  };

  const handleEncodeFile = async () => {
    const picked = await pickAnyFilesForDev(false);
    if (!picked[0]) return;
    const dir = outputDir || (await onEnsureOutputDir());
    if (!dir) return;
    const stem = picked[0].split(/[\\/]/).pop() ?? "file";
    try {
      const [out, b64Len, rawLen] = await devBase64EncodeFile({
        inputPath: picked[0],
        outputDir: dir,
        outputName: `${stem}.b64.txt`,
        overwritePolicy,
      });
      setMeta(`Encoded file ${formatBytes(rawLen)} → ${formatBytes(b64Len)} Base64 text`);
      onSuccess("Encoded file to Base64 text file (max 4 MiB).", out);
    } catch (err) {
      onError(String(err));
    }
  };

  const handleDecodeToFile = async () => {
    if (!input.trim()) return;
    const dir = outputDir || (await onEnsureOutputDir());
    if (!dir) return;
    try {
      const [out, rawLen] = await devBase64DecodeToFile({
        b64Input: input,
        outputDir: dir,
        outputName: outName || "decoded.bin",
        overwritePolicy,
      });
      setMeta(`Wrote ${formatBytes(rawLen)} binary file safely.`);
      onSuccess("Decoded Base64 directly to file.", out);
    } catch (err) {
      onError(String(err));
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <h3 className="text-sm font-medium text-text-primary">Input (Text or Base64)</h3>
          <Button size="sm" variant="ghost" onClick={() => { setInput(""); setOutput(""); setMeta(null); }}>
            <Trash2 className="h-3.5 w-3.5" /> Clear
          </Button>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            rows={10}
            spellCheck={false}
            placeholder="Paste UTF-8 text or Base64 payload..."
            className="w-full rounded-lg border border-border-subtle bg-inset p-3 font-mono text-xs text-text-primary focus:border-accent focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent"
          />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={handleEncodeText} disabled={!native}>Encode Text</Button>
            <Button size="sm" variant="secondary" onClick={handleDecodeText} disabled={!native}>Decode to Text</Button>
            <Button size="sm" variant="secondary" onClick={handleEncodeFile} disabled={!native}>File → .b64.txt</Button>
          </div>
          <div className="flex flex-wrap items-center gap-2 border-t border-border-subtle pt-2">
            <input
              value={outName}
              onChange={(e) => setOutName(e.target.value)}
              placeholder="Output filename"
              className="w-40 rounded border border-border-subtle bg-inset px-2 py-1"
            />
            <Button size="sm" variant="secondary" onClick={handleDecodeToFile} disabled={!native || !input.trim()}>
              Decode Base64 → File
            </Button>
          </div>
          <p className="text-[11px] text-text-muted">
            Binary file encoding caps at 4 MiB. Non-UTF-8 payloads are rejected in text decode mode to prevent silent corruption.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <h3 className="text-sm font-medium text-text-primary">Output</h3>
          {output && (
            <Button size="sm" variant="secondary" onClick={() => void copyText(output, onSuccess, onError)}>
              <Copy className="h-3.5 w-3.5" /> Copy
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-2 text-xs">
          {meta && <Badge variant="accent">{meta}</Badge>}
          <textarea
            readOnly
            value={output}
            rows={12}
            className="w-full rounded-lg border border-border-subtle bg-inset p-3 font-mono text-xs text-text-primary"
          />
        </CardContent>
      </Card>
    </div>
  );
}

export function UrlToolTab({ native, onSuccess, onError }: DevTabProps) {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [formMode, setFormMode] = useState(false);
  const [parsed, setParsed] = useState<UrlQueryResult | null>(null);

  const runEncode = async () => {
    try {
      setOutput(await devUrlEncode(input, formMode));
      setParsed(null);
      onSuccess("URL encoded locally.");
    } catch (err) {
      onError(String(err));
    }
  };

  const runDecode = async () => {
    try {
      setOutput(await devUrlDecode(input, formMode));
      onSuccess("URL decoded locally.");
    } catch (err) {
      setOutput("");
      onError(String(err));
    }
  };

  const runInspect = async () => {
    try {
      const res = await devParseUrlQuery(input);
      setParsed(res);
      setOutput(res.decoded);
      onSuccess(`Parsed ${res.params.length} query parameter(s).`);
    } catch (err) {
      setParsed(null);
      onError(String(err));
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <h3 className="text-sm font-medium text-text-primary">URL / Query String Input</h3>
          <Button size="sm" variant="ghost" onClick={() => { setInput(""); setOutput(""); setParsed(null); }}>
            <Trash2 className="h-3.5 w-3.5" /> Clear
          </Button>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            rows={8}
            spellCheck={false}
            placeholder="https://example.org/search?q=file+kit&lang=en-US"
            className="w-full rounded-lg border border-border-subtle bg-inset p-3 font-mono text-xs text-text-primary focus:border-accent focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent"
          />
          <label className="flex items-center gap-2 text-text-secondary">
            <input type="checkbox" checked={formMode} onChange={(e) => setFormMode(e.target.checked)} />
            Form-style encoding (`application/x-www-form-urlencoded`, space ↔ `+`)
          </label>
          <p className="text-[11px] text-text-muted">
            {formMode ? "Spaces encode/decode as '+'." : "RFC-3986 URI component mode: spaces encode as %20."}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={runEncode} disabled={!native}>Encode</Button>
            <Button size="sm" variant="secondary" onClick={runDecode} disabled={!native}>Decode</Button>
            <Button size="sm" variant="secondary" onClick={runInspect} disabled={!native}>Inspect Query Params</Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <h3 className="text-sm font-medium text-text-primary">Output & Query Parameters</h3>
          {output && (
            <Button size="sm" variant="secondary" onClick={() => void copyText(output, onSuccess, onError)}>
              <Copy className="h-3.5 w-3.5" /> Copy
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          <textarea
            readOnly
            value={output}
            rows={5}
            className="w-full rounded-lg border border-border-subtle bg-inset p-3 font-mono text-xs text-text-primary"
          />
          {parsed && parsed.params.length > 0 && (
            <div className="overflow-x-auto rounded border border-border-subtle">
              <table className="w-full text-left font-mono text-[11px]">
                <thead className="border-b border-border-subtle bg-inset text-text-muted">
                  <tr>
                    <th className="px-2.5 py-1.5">Parameter</th>
                    <th className="px-2.5 py-1.5">Decoded Value</th>
                  </tr>
                </thead>
                <tbody>
                  {parsed.params.map(([k, v], i) => (
                    <tr key={`${k}-${i}`} className="border-b border-border-subtle last:border-b-0">
                      <td className="px-2.5 py-1.5 text-accent">{k}</td>
                      <td className="px-2.5 py-1.5 text-text-primary">{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
