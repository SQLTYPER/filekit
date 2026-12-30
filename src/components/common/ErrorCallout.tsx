import { useState } from "react";
import { AlertCircle, ChevronDown, ChevronUp } from "lucide-react";
import { translateError } from "@/utils/friendlyError";

export function ErrorCallout({ error }: { error: unknown }) {
  const [showTech, setShowTech] = useState(false);
  const info = translateError(error);

  return (
    <div
      role="alert"
      className="space-y-2 rounded-xl border border-danger/35 bg-danger-soft p-3.5 text-xs"
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
        <div className="min-w-0 flex-1 space-y-1">
          <p className="font-semibold text-text-primary">{info.title}</p>
          <p className="text-text-secondary">{info.explanation}</p>
          {info.steps.length > 0 && (
            <ul className="list-disc space-y-0.5 pl-4 text-[11px] text-text-secondary">
              {info.steps.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          )}
          {info.rawDetail && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowTech((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-text-muted transition-colors hover:text-text-primary"
              >
                {showTech ? (
                  <>
                    <ChevronUp className="h-3 w-3" aria-hidden="true" /> Hide technical details
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-3 w-3" aria-hidden="true" /> Technical details
                  </>
                )}
              </button>
              {showTech && (
                <pre className="mt-1.5 overflow-x-auto rounded-lg border border-border-subtle bg-inset p-2 font-mono text-[10px] whitespace-pre-wrap text-text-muted">
                  {info.rawDetail}
                </pre>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
