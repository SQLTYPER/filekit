import { useState } from "react";
import {
  Braces,
  CheckSquare,
  FolderOpen,
  Hash,
  KeyRound,
  Link2,
  QrCode,
  ShieldCheck,
  Star,
  Terminal,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { openOutputDirectoryPicker, revealInExplorer } from "@/services/fileService";
import { isNativeRuntime } from "@/services/native";
import { useAppState } from "@/stores/appStore";
import { useSettings } from "@/stores/settingsStore";
import type { OverwritePolicy } from "@/types/processing";
import { cn } from "@/utils/cn";
import { Base64Tab, JsonToolTab, UrlToolTab } from "./components/EncodingTools";
import { HashToolTab, QrToolTab, UuidToolTab } from "./components/SecurityAndGenerators";

type DevTab =
  | "json-format"
  | "json-validate"
  | "base64"
  | "url"
  | "hash"
  | "uuid"
  | "qr";

const TABS: { id: DevTab; label: string; icon: typeof Braces }[] = [
  { id: "json-format", label: "JSON Formatter", icon: Braces },
  { id: "json-validate", label: "JSON Validator", icon: CheckSquare },
  { id: "base64", label: "Base64", icon: Terminal },
  { id: "url", label: "URL Encode", icon: Link2 },
  { id: "hash", label: "SHA-256 / 512", icon: Hash },
  { id: "uuid", label: "UUID v4", icon: KeyRound },
  { id: "qr", label: "QR Code", icon: QrCode },
];

export function DeveloperToolkitPage() {
  const { isFavourite, toggleFavourite } = useAppState();
  const { settings } = useSettings();
  const native = isNativeRuntime();
  const pinned = isFavourite("developer");

  const [tab, setTab] = useState<DevTab>("json-format");
  const [outputDir, setOutputDir] = useState(settings.defaultOutputDirectory ?? "");
  const [overwritePolicy, setOverwritePolicy] = useState<OverwritePolicy>(
    settings.confirmBeforeOverwrite ? "rename" : "overwrite"
  );
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastPath, setLastPath] = useState<string | null>(null);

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

  const shared = {
    native,
    outputDir,
    overwritePolicy,
    onEnsureOutputDir: ensureOutputDir,
    onSuccess: handleSuccess,
    onError: handleError,
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Developer Toolkit"
        description="Format & validate JSON, encode/decode Base64 & URLs, compute SHA-256/SHA-512 checksums, generate CSPRNG UUID v4 values, and render local QR codes."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="success">
              <ShieldCheck className="h-3 w-3" />
              Local-only · No secrets logged
            </Badge>
            <Button
              variant={pinned ? "secondary" : "ghost"}
              size="sm"
              onClick={() => toggleFavourite("developer")}
              aria-pressed={pinned}
            >
              <Star className={cn("h-3.5 w-3.5", pinned && "fill-accent text-accent")} />
              {pinned ? "Favourited" : "Favourite"}
            </Button>
          </div>
        }
      />

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <Button size="sm" variant="secondary" onClick={() => void ensureOutputDir()} disabled={!native}>
              <FolderOpen className="h-3.5 w-3.5" />
              Export folder
            </Button>
            <span className="truncate font-mono text-[11px] text-text-muted">
              {outputDir || "Choose folder only when exporting files"}
            </span>
          </div>
          <label className="flex items-center gap-2 text-text-secondary">
            <span>Collisions:</span>
            <select
              value={overwritePolicy}
              onChange={(e) => setOverwritePolicy(e.target.value as OverwritePolicy)}
              className="rounded border border-border-subtle bg-inset px-2 py-1 text-xs"
            >
              <option value="rename">Auto-rename (safe)</option>
              <option value="fail">Stop on conflict</option>
              <option value="overwrite">Overwrite existing</option>
            </select>
          </label>
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Developer Toolkit tools">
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

      {tab === "json-format" && <JsonToolTab mode="format" {...shared} />}
      {tab === "json-validate" && <JsonToolTab mode="validate" {...shared} />}
      {tab === "base64" && <Base64Tab {...shared} />}
      {tab === "url" && <UrlToolTab {...shared} />}
      {tab === "hash" && <HashToolTab {...shared} />}
      {tab === "uuid" && <UuidToolTab {...shared} />}
      {tab === "qr" && <QrToolTab {...shared} />}
    </div>
  );
}
