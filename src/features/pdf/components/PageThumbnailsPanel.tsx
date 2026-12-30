import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  Eye,
  RotateCw,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { pdfRenderPage } from "@/services/pdfService";
import type { PagePlanItem } from "@/types/pdf";
import { cn } from "@/utils/cn";

interface PageThumbnailsPanelProps {
  pdfPath: string;
  password?: string;
  items: PagePlanItem[];
  onChange: (next: PagePlanItem[]) => void;
  onPreviewPage: (pageNumber: number) => void;
}

export function PageThumbnailsPanel({
  pdfPath,
  password,
  items,
  onChange,
  onPreviewPage,
}: PageThumbnailsPanelProps) {
  const [thumbs, setThumbs] = useState<Record<number, string>>({});
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  // Lazy-render unique source page thumbnails (up to 40 pages to keep memory lean).
  useEffect(() => {
    let active = true;
    const uniquePages = Array.from(new Set(items.map((item) => item.sourcePage))).slice(0, 40);

    setThumbs({});
    for (const pageNum of uniquePages) {
      pdfRenderPage(pdfPath, pageNum, 180, password)
        .then((url) => {
          if (active) {
            setThumbs((prev) => ({ ...prev, [pageNum]: url }));
          }
        })
        .catch(() => {
          // Leave clean placeholder frame if a specific page fails to rasterize.
        });
    }

    return () => {
      active = false;
    };
  }, [pdfPath, password, items.length > 0 ? items[0]?.sourcePage : 0]);

  const toggleSelect = (id: string) => {
    onChange(
      items.map((item) => (item.id === id ? { ...item, selected: !item.selected } : item))
    );
  };

  const rotateItem = (id: string) => {
    onChange(
      items.map((item) =>
        item.id === id ? { ...item, rotateDelta: (item.rotateDelta + 90) % 360 } : item
      )
    );
  };

  const duplicateItem = (index: number) => {
    const src = items[index];
    if (!src) return;
    const copy: PagePlanItem = {
      ...src,
      id: `${src.sourcePage}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      selected: false,
    };
    const next = [...items];
    next.splice(index + 1, 0, copy);
    onChange(next);
  };

  const deleteItem = (id: string) => {
    if (items.length <= 1) return;
    onChange(items.filter((item) => item.id !== id));
  };

  const moveItem = (from: number, to: number) => {
    if (from === to || to < 0 || to >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    onChange(next);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-secondary">
        <span>
          Drag cards or use arrow buttons to reorder pages. Click a card to select it for
          extraction or targeted edits.
        </span>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onChange(items.map((it) => ({ ...it, selected: true })))}
          >
            Select all
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onChange(items.map((it) => ({ ...it, selected: false })))}
          >
            Clear selection
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {items.map((item, idx) => {
          const thumb = thumbs[item.sourcePage];
          return (
            <div
              key={item.id}
              draggable
              onDragStart={() => setDragIndex(idx)}
              onDragOver={(event) => event.preventDefault()}
              onDrop={() => {
                if (dragIndex !== null) {
                  moveItem(dragIndex, idx);
                  setDragIndex(null);
                }
              }}
              onDragEnd={() => setDragIndex(null)}
              className={cn(
                "group flex flex-col overflow-hidden rounded-xl border bg-surface transition-all duration-150",
                item.selected
                  ? "border-accent ring-1 ring-accent/40"
                  : "border-border-default hover:border-border-strong",
                dragIndex === idx && "opacity-60"
              )}
            >
              <button
                type="button"
                onClick={() => toggleSelect(item.id)}
                aria-pressed={item.selected}
                aria-label={`Select output page ${idx + 1} (from original page ${item.sourcePage})`}
                className="relative flex aspect-[3/4] w-full items-center justify-center overflow-hidden bg-inset p-2"
              >
                {thumb ? (
                  <img
                    src={thumb}
                    alt={`Page ${item.sourcePage} preview`}
                    style={{ transform: `rotate(${item.rotateDelta}deg)` }}
                    className="max-h-full max-w-full rounded border border-border-subtle object-contain shadow-sm transition-transform duration-150"
                  />
                ) : (
                  <span className="font-mono text-xs text-text-muted">
                    Page {item.sourcePage}
                  </span>
                )}
                <span className="absolute top-2 left-2 rounded-md bg-black/70 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                  #{idx + 1}
                </span>
                {item.rotateDelta !== 0 && (
                  <span className="absolute top-2 right-2 rounded-md bg-accent px-1.5 py-0.5 font-mono text-[10px] font-semibold text-accent-contrast">
                    +{item.rotateDelta}°
                  </span>
                )}
              </button>

              <div className="flex items-center justify-between gap-1 border-t border-border-subtle px-2 py-1.5">
                <span className="truncate font-mono text-[10px] text-text-muted">
                  Src p.{item.sourcePage}
                </span>
                <div className="flex items-center">
                  <button
                    type="button"
                    aria-label="Preview page"
                    onClick={() => onPreviewPage(item.sourcePage)}
                    className="rounded p-1 text-text-muted hover:bg-surface-hover hover:text-text-primary"
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Move page earlier"
                    disabled={idx === 0}
                    onClick={() => moveItem(idx, idx - 1)}
                    className="rounded p-1 text-text-muted hover:bg-surface-hover hover:text-text-primary disabled:opacity-30"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Move page later"
                    disabled={idx === items.length - 1}
                    onClick={() => moveItem(idx, idx + 1)}
                    className="rounded p-1 text-text-muted hover:bg-surface-hover hover:text-text-primary disabled:opacity-30"
                  >
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Rotate page 90 degrees"
                    onClick={() => rotateItem(item.id)}
                    className="rounded p-1 text-text-muted hover:bg-surface-hover hover:text-accent"
                  >
                    <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Duplicate page"
                    onClick={() => duplicateItem(idx)}
                    className="rounded p-1 text-text-muted hover:bg-surface-hover hover:text-text-primary"
                  >
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Delete page from output"
                    disabled={items.length <= 1}
                    onClick={() => deleteItem(item.id)}
                    className="rounded p-1 text-text-muted hover:bg-surface-hover hover:text-danger disabled:opacity-30"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
