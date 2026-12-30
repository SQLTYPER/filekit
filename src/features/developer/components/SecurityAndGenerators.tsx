import { useEffect, useState } from "react";
import { CheckCircle2, Copy, Download, FolderOpen, Hash, KeyRound, QrCode, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  devExportQr,
  devExportTextOutput,
  devGenerateQr,
  devGenerateUuids,
  devHashFiles,
  devHashText,
  devValidateUuid,
  pickAnyFilesForDev,
} from "@/services/developerService";
import type { FileHashItem, QrOptions, QrOutput } from "@/types/developer";
import { formatBytes } from "@/utils/format";
import type { DevTabProps } from "./EncodingTools";

async function copyText(val: string, onSuccess: (m: string) => void, onError: (m: string) => void) {
  try {
    await navigator.clipboard.writeText(val);
    onSuccess("Copied to clipboard.");
  } catch {
    onError("Could not access clipboard.");
  }
}

export function HashToolTab({
  native,
  outputDir,
  overwritePolicy,
  onEnsureOutputDir,
  onSuccess,
  onError,
}: DevTabProps) {
  const [text, setText] = useState("");
  const [sha256, setSha256] = useState("");
  const [sha512, setSha512] = useState("");
  const [expected, setExpected] = useState("");
  const [compareA, setCompareA] = useState("");
  const [compareB, setCompareB] = useState("");
  const [fileResults, setFileResults] = useState<FileHashItem[]>([]);

  const handleHashText = async () => {
    try {
      const [h256, h512] = await Promise.all([
        devHashText(text, "sha256"),
        devHashText(text, "sha512"),
      ]);
      setSha256(h256.digest);
      setSha512(h512.digest);
      onSuccess("Computed SHA-256 and SHA-512 locally.");
    } catch (err) {
      onError(String(err));
    }
  };

  const handleHashFiles = async () => {
    const picked = await pickAnyFilesForDev(true);
    if (picked.length === 0) return;
    try {
      const items = await devHashFiles(picked, expected);
      setFileResults(items);
      onSuccess(`Hashed ${items.length} file(s) via streaming I/O.`);
    } catch (err) {
      onError(String(err));
    }
  };

  const handleExport = async () => {
    const lines = [
      ...(sha256 ? [`SHA-256 (text): ${sha256}`] : []),
      ...(sha512 ? [`SHA-512 (text): ${sha512}`] : []),
      ...fileResults.map(
        (f) => `${f.fileName}\n  SHA-256: ${f.sha256 ?? "error"}\n  SHA-512: ${f.sha512 ?? "error"}`
      ),
    ];
    if (lines.length === 0) return;
    const dir = outputDir || (await onEnsureOutputDir());
    if (!dir) return;
    try {
      const out = await devExportTextOutput({
        content: lines.join("\n"),
        outputDir: dir,
        outputName: "checksums.txt",
        overwritePolicy,
      });
      onSuccess("Exported checksums.txt.", out);
    } catch (err) {
      onError(String(err));
    }
  };

  const textMatch =
    expected.trim() &&
    (sha256.toLowerCase() === expected.trim().toLowerCase() ||
      sha512.toLowerCase() === expected.trim().toLowerCase());
  const compareMatch =
    compareA.trim() && compareB.trim()
      ? compareA.trim().toLowerCase() === compareB.trim().toLowerCase()
      : null;

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-warning/30 bg-warning-soft px-3.5 py-2 text-[11px] text-warning">
        SHA-256 and SHA-512 are fast cryptographic <strong>integrity checksums</strong> — never use them to store user passwords (use Argon2id/scrypt/bcrypt for passwords).
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div className="flex items-center gap-2">
              <Hash className="h-4 w-4 text-accent" />
              <h3 className="text-sm font-medium text-text-primary">Text Checksum</h3>
            </div>
            <Button size="sm" variant="secondary" onClick={handleHashFiles} disabled={!native}>
              <FolderOpen className="h-3.5 w-3.5" />
              Hash File(s)
            </Button>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={5}
              placeholder="Enter text to hash..."
              className="w-full rounded-lg border border-border-subtle bg-inset p-2.5 font-mono text-xs"
            />
            <input
              value={expected}
              onChange={(e) => setExpected(e.target.value)}
              placeholder="Optional expected digest to verify against..."
              className="w-full rounded border border-border-subtle bg-inset px-2.5 py-1.5 font-mono text-[11px]"
            />
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={handleHashText} disabled={!native}>Compute SHA-256 &amp; SHA-512</Button>
              <Button size="sm" variant="secondary" onClick={handleExport} disabled={!sha256 && fileResults.length === 0}>
                <Download className="h-3.5 w-3.5" /> Export
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <h3 className="text-sm font-medium text-text-primary">Digests &amp; Compare</h3>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            {sha256 && (
              <div className="space-y-1 rounded border border-border-subtle bg-inset p-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-accent">SHA-256</span>
                  <Button size="sm" variant="ghost" onClick={() => void copyText(sha256, onSuccess, onError)}>
                    <Copy className="h-3 w-3" />
                  </Button>
                </div>
                <p className="break-all font-mono text-[11px]">{sha256}</p>
              </div>
            )}
            {sha512 && (
              <div className="space-y-1 rounded border border-border-subtle bg-inset p-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-accent">SHA-512</span>
                  <Button size="sm" variant="ghost" onClick={() => void copyText(sha512, onSuccess, onError)}>
                    <Copy className="h-3 w-3" />
                  </Button>
                </div>
                <p className="break-all font-mono text-[10px]">{sha512}</p>
              </div>
            )}
            {expected.trim() && sha256 && (
              <Badge variant={textMatch ? "success" : "warning"}>
                {textMatch ? <><CheckCircle2 className="h-3 w-3" /> Digest matches!</> : <><XCircle className="h-3 w-3" /> Does not match</>}
              </Badge>
            )}
            <div className="space-y-1.5 border-t border-border-subtle pt-2.5">
              <p className="font-medium text-text-secondary">Compare two digests</p>
              <input value={compareA} onChange={(e) => setCompareA(e.target.value)} placeholder="Hash A" className="w-full rounded border border-border-subtle bg-inset px-2 py-1 font-mono text-[11px]" />
              <input value={compareB} onChange={(e) => setCompareB(e.target.value)} placeholder="Hash B" className="w-full rounded border border-border-subtle bg-inset px-2 py-1 font-mono text-[11px]" />
              {compareMatch !== null && (
                <Badge variant={compareMatch ? "success" : "warning"}>
                  {compareMatch ? "Digests are identical" : "Digests differ"}
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {fileResults.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <h3 className="text-sm font-medium text-text-primary">Batch File Checksums ({fileResults.length})</h3>
          </CardHeader>
          <CardContent className="space-y-2 text-[11px]">
            {fileResults.map((f) => (
              <div key={f.path} className="space-y-1 rounded border border-border-subtle bg-inset p-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-text-primary">{f.fileName} ({formatBytes(f.fileSizeBytes)})</span>
                  {f.verified !== null && (
                    <Badge variant={f.verified ? "success" : "warning"}>
                      {f.verified ? "Verified" : "Mismatch"}
                    </Badge>
                  )}
                </div>
                {f.error ? (
                  <p className="text-danger">{f.error}</p>
                ) : (
                  <>
                    <p className="break-all font-mono text-text-secondary">SHA-256: {f.sha256}</p>
                    <p className="break-all font-mono text-text-muted">SHA-512: {f.sha512}</p>
                  </>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export function UuidToolTab({
  native,
  outputDir,
  overwritePolicy,
  onEnsureOutputDir,
  onSuccess,
  onError,
}: DevTabProps) {
  const [count, setCount] = useState(5);
  const [uuids, setUuids] = useState<string[]>([]);
  const [checkInput, setCheckInput] = useState("");
  const [checkValid, setCheckValid] = useState<boolean | null>(null);

  const handleGenerate = async (qty: number) => {
    try {
      const next = await devGenerateUuids(qty);
      setUuids(next);
      onSuccess(`Generated ${next.length} CSPRNG UUID v4 identifier(s).`);
    } catch (err) {
      onError(String(err));
    }
  };

  const handleExport = async (fmt: "txt" | "json") => {
    if (uuids.length === 0) return;
    const dir = outputDir || (await onEnsureOutputDir());
    if (!dir) return;
    const content = fmt === "json" ? JSON.stringify(uuids, null, 2) : uuids.join("\n");
    try {
      const out = await devExportTextOutput({
        content,
        outputDir: dir,
        outputName: `uuids.${fmt}`,
        overwritePolicy,
      });
      onSuccess(`Exported uuids.${fmt}.`, out);
    } catch (err) {
      onError(String(err));
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-accent" />
            <h3 className="text-sm font-medium text-text-primary">Generate UUID v4 (CSPRNG)</h3>
          </div>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="number"
              min={1}
              max={1000}
              value={count}
              onChange={(e) => setCount(Math.min(1000, Math.max(1, Number(e.target.value) || 1)))}
              className="w-24 rounded border border-border-subtle bg-inset px-2.5 py-1.5"
            />
            <Button size="sm" onClick={() => void handleGenerate(count)} disabled={!native}>Generate Bulk</Button>
            <Button size="sm" variant="secondary" onClick={() => void handleGenerate(1)} disabled={!native}>Single UUID</Button>
          </div>
          {uuids.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => void copyText(uuids.join("\n"), onSuccess, onError)}>
                <Copy className="h-3.5 w-3.5" /> Copy All
              </Button>
              <Button size="sm" variant="secondary" onClick={() => void handleExport("txt")}>Export TXT</Button>
              <Button size="sm" variant="secondary" onClick={() => void handleExport("json")}>Export JSON</Button>
            </div>
          )}
          <ul className="max-h-64 space-y-1 overflow-auto rounded-lg border border-border-subtle bg-inset p-2 font-mono text-[11px]">
            {uuids.length === 0 ? (
              <li className="text-text-muted">Click Generate to produce random RFC 4122 v4 UUIDs.</li>
            ) : (
              uuids.map((id) => (
                <li key={id} className="flex items-center justify-between gap-2 px-1 py-0.5">
                  <span>{id}</span>
                  <button
                    type="button"
                    onClick={() => void copyText(id, onSuccess, onError)}
                    className="text-text-muted hover:text-accent"
                    aria-label={`Copy ${id}`}
                  >
                    <Copy className="h-3 w-3" />
                  </button>
                </li>
              ))
            )}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <h3 className="text-sm font-medium text-text-primary">Validate UUID Format</h3>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          <input
            value={checkInput}
            onChange={(e) => {
              setCheckInput(e.target.value);
              setCheckValid(null);
            }}
            placeholder="Paste a UUID string to validate..."
            className="w-full rounded border border-border-subtle bg-inset px-3 py-2 font-mono text-xs"
          />
          <Button
            size="sm"
            variant="secondary"
            disabled={!native || !checkInput.trim()}
            onClick={() => {
              void devValidateUuid(checkInput).then(setCheckValid);
            }}
          >
            Validate
          </Button>
          {checkValid !== null && (
            <Badge variant={checkValid ? "success" : "warning"}>
              {checkValid ? "Valid UUID format" : "Invalid UUID format"}
            </Badge>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function QrToolTab({
  native,
  outputDir,
  overwritePolicy,
  onEnsureOutputDir,
  onSuccess,
  onError,
}: DevTabProps) {
  const [opts, setOpts] = useState<QrOptions>({
    content: "https://example.org",
    ecLevel: "M",
    sizePx: 320,
    fgHex: "#000000",
    bgHex: "#ffffff",
  });
  const [preview, setPreview] = useState<QrOutput | null>(null);

  useEffect(() => {
    if (!native || !opts.content.trim()) {
      setPreview(null);
      return;
    }
    const timer = window.setTimeout(() => {
      devGenerateQr(opts)
        .then(setPreview)
        .catch(() => setPreview(null));
    }, 150);
    return () => window.clearTimeout(timer);
  }, [native, opts]);

  const applyPreset = (kind: "wifi" | "vcard") => {
    if (kind === "wifi") {
      setOpts((o) => ({ ...o, content: "WIFI:T:WPA;S:MyNetwork;P:MyPassword;;" }));
    } else {
      setOpts((o) => ({
        ...o,
        content: "BEGIN:VCARD\nVERSION:3.0\nFN:Ada Lovelace\nTEL:+15551234567\nEMAIL:ada@example.org\nEND:VCARD",
      }));
    }
  };

  const handleExport = async (format: "svg" | "png") => {
    const dir = outputDir || (await onEnsureOutputDir());
    if (!dir) return;
    try {
      const out = await devExportQr({
        options: opts,
        format,
        outputDir: dir,
        outputName: `qrcode.${format}`,
        overwritePolicy,
      });
      onSuccess(`Exported local QR code as ${format.toUpperCase()}.`, out);
    } catch (err) {
      onError(String(err));
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <div className="flex items-center gap-2">
            <QrCode className="h-4 w-4 text-accent" />
            <h3 className="text-sm font-medium text-text-primary">Local QR Code Content</h3>
          </div>
          <div className="flex gap-1.5">
            <Button size="sm" variant="secondary" onClick={() => applyPreset("wifi")}>Wi-Fi</Button>
            <Button size="sm" variant="secondary" onClick={() => applyPreset("vcard")}>vCard</Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          <textarea
            value={opts.content}
            onChange={(e) => setOpts((o) => ({ ...o, content: e.target.value }))}
            rows={5}
            placeholder="Text, URL, WIFI:..., or vCard..."
            className="w-full rounded-lg border border-border-subtle bg-inset p-3 font-mono text-xs"
          />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <label className="space-y-1">
              <span className="text-text-muted">Correction</span>
              <select
                value={opts.ecLevel}
                onChange={(e) => setOpts((o) => ({ ...o, ecLevel: e.target.value as QrOptions["ecLevel"] }))}
                className="w-full rounded border border-border-subtle bg-inset px-2 py-1.5"
              >
                <option value="L">L (7%)</option>
                <option value="M">M (15%)</option>
                <option value="Q">Q (25%)</option>
                <option value="H">H (30%)</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-text-muted">Size (px)</span>
              <input
                type="number"
                min={128}
                max={1024}
                step={32}
                value={opts.sizePx}
                onChange={(e) => setOpts((o) => ({ ...o, sizePx: Number(e.target.value) || 256 }))}
                className="w-full rounded border border-border-subtle bg-inset px-2 py-1.5"
              />
            </label>
            <label className="space-y-1">
              <span className="text-text-muted">Foreground</span>
              <input
                type="color"
                value={opts.fgHex}
                onChange={(e) => setOpts((o) => ({ ...o, fgHex: e.target.value }))}
                className="h-8 w-full cursor-pointer rounded border border-border-subtle bg-inset"
              />
            </label>
            <label className="space-y-1">
              <span className="text-text-muted">Background</span>
              <input
                type="color"
                value={opts.bgHex}
                onChange={(e) => setOpts((o) => ({ ...o, bgHex: e.target.value }))}
                className="h-8 w-full cursor-pointer rounded border border-border-subtle bg-inset"
              />
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => void handleExport("png")} disabled={!preview}>Export PNG</Button>
            <Button size="sm" variant="secondary" onClick={() => void handleExport("svg")} disabled={!preview}>Export SVG</Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <h3 className="text-sm font-medium text-text-primary">Live Preview</h3>
          {preview && <Badge variant="neutral">{preview.moduleCount}×{preview.moduleCount} modules</Badge>}
        </CardHeader>
        <CardContent className="flex min-h-[260px] items-center justify-center">
          {preview ? (
            <img
              src={preview.pngDataUrl}
              alt="Generated local QR code preview"
              className="max-h-[260px] rounded-lg border border-border-subtle bg-white p-2"
            />
          ) : (
            <p className="text-xs text-text-muted">Enter content to render an offline QR code.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
