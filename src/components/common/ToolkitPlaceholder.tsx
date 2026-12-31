import { CheckCircle2, Clock, ShieldCheck, Star, type LucideIcon } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PROCESSING_LIFECYCLE_STEPS } from "@/services/processingService";
import { useAppState } from "@/stores/appStore";
import type { ToolkitSpec } from "@/types/processing";
import { cn } from "@/utils/cn";

export function ToolkitPlaceholder({
  spec,
  icon: Icon,
}: {
  spec: ToolkitSpec;
  icon: LucideIcon;
}) {
  const { isFavourite, toggleFavourite } = useAppState();
  const pinned = isFavourite(spec.id);

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title={spec.title}
        description={spec.overview}
        actions={
          <>
            <Badge variant="violet">
              <Clock className="h-3 w-3" aria-hidden="true" />
              {spec.targetPhase}
            </Badge>
            <Button
              variant={pinned ? "subtle" : "secondary"}
              size="sm"
              aria-pressed={pinned}
              onClick={() => toggleFavourite(spec.id)}
            >
              <Star
                className={cn("h-3.5 w-3.5", pinned && "fill-current")}
                aria-hidden="true"
              />
              {pinned ? "Favourited" : "Add to favourites"}
            </Button>
          </>
        }
      />

      {/* Module banner */}
      <Card className="mb-6 overflow-hidden">
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-accent-border bg-accent-soft text-accent">
              <Icon className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-text-primary">{spec.tagline}</h2>
              <p className="mt-1 text-xs leading-relaxed text-text-secondary">
                This toolkit module is reserved in FileKit&apos;s architecture. Processing engines
                are intentionally not active in v1.0.0 so no simulated results are shown.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-start gap-1.5 sm:items-end">
            <Badge variant="success">
              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
              Local-only module
            </Badge>
            <span className="font-mono text-[11px] text-text-muted">
              Types: {spec.acceptedTypesLabel}
            </span>
          </div>
        </div>
      </Card>

      {/* Planned operations grid */}
      <section aria-labelledby="planned-ops-heading" className="mb-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="planned-ops-heading" className="text-sm font-semibold text-text-primary">
            Planned local operations
          </h2>
          <span className="text-xs text-text-muted">
            {spec.operations.length} operations scoped
          </span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {spec.operations.map((op) => (
            <Card key={op.id} className="flex flex-col justify-between">
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-medium text-text-primary">{op.name}</h3>
                  <Badge variant="neutral" className="text-[10px]">
                    Planned
                  </Badge>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-text-secondary">
                  {op.description}
                </p>
                {op.acceptedExtensions.length > 0 && (
                  <p className="mt-3 font-mono text-[11px] text-text-muted">
                    {op.acceptedExtensions.map((ext) => `.${ext}`).join("  ")}
                  </p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Shared processing lifecycle contract */}
      <section aria-labelledby="lifecycle-heading">
        <h2 id="lifecycle-heading" className="mb-3 text-sm font-semibold text-text-primary">
          Processing lifecycle contract
        </h2>
        <Card>
          <CardContent className="p-5">
            <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {PROCESSING_LIFECYCLE_STEPS.map((item) => (
                <li
                  key={item.step}
                  className="flex items-start gap-2.5 rounded-lg border border-border-subtle bg-inset/60 p-3"
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-accent-border bg-accent-soft font-mono text-[11px] font-semibold text-accent">
                    {item.step}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-text-primary">{item.title}</p>
                    <p className="mt-0.5 text-[11px] leading-snug text-text-secondary">
                      {item.detail}
                    </p>
                  </div>
                </li>
              ))}
              <li className="flex items-start gap-2.5 rounded-lg border border-success/25 bg-success-soft p-3">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-success">Zero cloud dependency</p>
                  <p className="mt-0.5 text-[11px] leading-snug text-text-secondary">
                    Non-blocking Rust execution with RAII temporary cleanup.
                  </p>
                </div>
              </li>
            </ol>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
