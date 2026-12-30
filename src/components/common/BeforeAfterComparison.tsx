import { useState } from "react";
import { Columns2, SlidersHorizontal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { formatBytes } from "@/utils/format";

export function calcSizeDeltaPercent(beforeBytes: number, afterBytes: number): number {
  if (beforeBytes <= 0) return 0;
  return Math.round(((afterBytes - beforeBytes) / beforeBytes) * 1000) / 10;
}

export function BeforeAfterComparison({
  title = "Before & After",
  beforeLabel = "Original",
  afterLabel = "Processed",
  beforeSrc,
  afterSrc,
  beforeBytes,
  afterBytes,
  beforeDims,
  afterDims,
}: {
  title?: string;
  beforeLabel?: string;
  afterLabel?: string;
  beforeSrc?: string | null;
  afterSrc?: string | null;
  beforeBytes: number;
  afterBytes: number;
  beforeDims?: string | null;
  afterDims?: string | null;
}) {
  const [mode, setMode] = useState<"slider" | "side-by-side">("slider");
  const [split, setSplit] = useState(50);
  const delta = calcSizeDeltaPercent(beforeBytes, afterBytes);
  const hasVisual = Boolean(beforeSrc && afterSrc);

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-semibold text-text-primary">{title}</h3>
          <Badge variant={delta <= 0 ? "success" : "warning"}>
            {delta > 0 ? `+${delta}% larger` : `${delta}% smaller`}
          </Badge>
        </div>
        {hasVisual && (
          <div className="flex gap-1">
            <Button
              size="sm"
              variant={mode === "slider" ? "primary" : "secondary"}
              onClick={() => setMode("slider")}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              Slider
            </Button>
            <Button
              size="sm"
              variant={mode === "side-by-side" ? "primary" : "secondary"}
              onClick={() => setMode("side-by-side")}
            >
              <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
              Side by side
            </Button>
          </div>
        )}
      </CardHeader>

      <CardContent className="space-y-3 text-xs">
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-lg border border-border-subtle bg-inset px-3 py-2">
            <p className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
              {beforeLabel}
            </p>
            <p className="mt-0.5 font-mono font-semibold text-text-primary">
              {formatBytes(beforeBytes)}
            </p>
            {beforeDims && <p className="text-[11px] text-text-secondary">{beforeDims}</p>}
          </div>
          <div className="rounded-lg border border-border-subtle bg-inset px-3 py-2">
            <p className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
              {afterLabel}
            </p>
            <p className="mt-0.5 font-mono font-semibold text-text-primary">
              {formatBytes(afterBytes)}
            </p>
            {afterDims && <p className="text-[11px] text-text-secondary">{afterDims}</p>}
          </div>
        </div>

        {hasVisual && beforeSrc && afterSrc && (
          mode === "side-by-side" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <figure className="space-y-1">
                <img src={beforeSrc} alt={beforeLabel} className="max-h-72 w-full rounded-xl border border-border-subtle object-contain bg-inset" />
                <figcaption className="text-center text-[11px] text-text-muted">{beforeLabel}</figcaption>
              </figure>
              <figure className="space-y-1">
                <img src={afterSrc} alt={afterLabel} className="max-h-72 w-full rounded-xl border border-border-subtle object-contain bg-inset" />
                <figcaption className="text-center text-[11px] text-text-muted">{afterLabel}</figcaption>
              </figure>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="relative overflow-hidden rounded-xl border border-border-subtle bg-inset">
                <img src={afterSrc} alt={afterLabel} className="block max-h-80 w-full object-contain" />
                <div
                  className="pointer-events-none absolute inset-0 overflow-hidden"
                  style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
                >
                  <img src={beforeSrc} alt={beforeLabel} className="block max-h-80 w-full object-contain" />
                </div>
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-accent shadow"
                  style={{ left: `${split}%` }}
                />
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={split}
                aria-label="Before and after comparison position"
                onChange={(e) => setSplit(Number(e.target.value))}
                className="w-full accent-accent"
              />
            </div>
          )
        )}
      </CardContent>
    </Card>
  );
}
