import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  Eye,
  Redo2,
  RotateCw,
  Trash2,
  Undo2,
} from "lucide-react";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { ContextMenu, type ContextMenuState } from "@/components/common/ContextMenu";
import { ContextualToolbar, type ContextualAction } from "@/components/common/ContextualToolbar";
import { Button } from "@/components/ui/button";
import { pdfRenderPage } from "@/services/pdfService";
import type { PagePlanItem } from "@/types/pdf";
import { cn } from "@/utils/cn";

interface PageThumbnailsPanelProps {
  pdfPath: string;
  password?: string;
  items: PagePlanItem[];
  onChange: (next: PagePlanItem[], label?: string) => void;
  onPreviewPage: (pageNumber: number) => void;
  canUndo?: boolean;
  canRedo?: boolean;
  undoLabel?: string | null;
  redoLabel?: string | null;
  onUndo?: () => void;
  onRedo?: () => void;
}

export function PageThumbnailsPanel({
  pdfPath,
  password,
  items,
  onChange,
  onPreviewPage,
  canUndo = false,
  canRedo = false,
  undoLabel = null,
  redoLabel = null,
  onUndo,
  onRedo,
}: PageThumbnailsPanelProps) {
  const [thumbs, setThumbs] = useState<Record<number, string>>({});
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dropTargetIndex, setDropTargetIndex] = useState<number | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const uniquePagesKey = Array.from(new Set(items.map((item) => item.sourcePage)))
    .sort((a, b) => a - b)
    .slice(0, 40)
    .join(",");

  // Concurrency-limited thumbnail queue (max 3 in-flight) keyed only on the stable
  // unique source page set so reordering/deleting pages never re-renders all thumbnails.
  useEffect(() => {
    let active = true;
    const uniquePages = uniquePagesKey
      ? uniquePagesKey.split(",").map((s) => Number(s)).filter((n) => n > 0)
      : [];

    setThumbs({});
    if (uniquePages.length === 0) return;

    const MAX_CONCURRENT = 3;
    let cursor = 0;
    const pendingBatch: Record<number, string> = {};
    let flushTimer: number | null = null;

    const flush = () => {
      flushTimer = null;
      if (!active) return;
      const entries = Object.entries(pendingBatch);
      if (entries.length === 0) return;
      const snapshot: Record<number, string> = {};
      for (const [k, v] of entries) {
        snapshot[Number(k)] = v;
        delete pendingBatch[Number(k)];
      }
      setThumbs((prev) => ({ ...prev, ...snapshot }));
    };

    const scheduleFlush = () => {
      if (flushTimer === null) {
        flushTimer = window.setTimeout(flush, 60);
      }
    };

    const runWorker = async () => {
      while (active) {
        const idx = cursor++;
        if (idx >= uniquePages.length) break;
        const pageNum = uniquePages[idx];
        try {
          const url = await pdfRenderPage(pdfPath, pageNum, 180, password);
          if (!active) break;
          pendingBatch[pageNum] = url;
          scheduleFlush();
        } catch {
          // Leave clean placeholder frame if a specific page fails to rasterize.
        }
      }
    };

    void Promise.all(
      Array.from({ length: Math.min(MAX_CONCURRENT, uniquePages.length) }, () => runWorker())
    ).then(() => {
      if (flushTimer !== null) {
        window.clearTimeout(flushTimer);
        flushTimer = null;
      }
      flush();
    });

    return () => {
      active = false;
      if (flushTimer !== null) {
        window.clearTimeout(flushTimer);
      }
    };
  }, [pdfPath, password, uniquePagesKey]);

  const selectedItems = items.filter((it) => it.selected);
  const selectedIds = new Set(selectedItems.map((it) => it.id));

  const toggleSelect = (id: string) => {
    onChange(
      items.map((item) => (item.id === id ? { ...item, selected: !item.selected } : item))
    );
  };

  const rotateItem = (id: string) => {
    onChange(
      items.map((item) =>
        item.id === id ? { ...item, rotateDelta: (item.rotateDelta + 90) % 360 } : item
      ),
      "Rotate page +90°"
    );
  };

  const rotateSelected = () => {
    onChange(
      items.map((item) =>
        selectedIds.has(item.id)
          ? { ...item, rotateDelta: (item.rotateDelta + 90) % 360 }
          : item
      ),
      `Rotate ${selectedItems.length} page(s) +90°`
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
    onChange(next, `Duplicate page #${index + 1}`);
  };

  const duplicateSelected = () => {
    const next: PagePlanItem[] = [];
    for (const item of items) {
      next.push(item);
      if (selectedIds.has(item.id)) {
        next.push({
          ...item,
          id: `${item.sourcePage}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          selected: false,
        });
      }
    }
    onChange(next, `Duplicate ${selectedItems.length} page(s)`);
  };

  const deleteItem = (id: string) => {
    if (items.length <= 1) return;
    onChange(
      items.filter((item) => item.id !== id),
      "Delete page"
    );
  };

  const deleteSelected = () => {
    const remaining = items.filter((item) => !selectedIds.has(item.id));
    if (remaining.length === 0) return;
    onChange(remaining, `Delete ${selectedItems.length} page(s)`);
    setConfirmDeleteOpen(false);
  };

  const moveItem = (from: number, to: number) => {
    if (from === to || to < 0 || to >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    onChange(next, `Move page #${from + 1} to #${to + 1}`);
  };

  const canDeleteSelected = selectedItems.length > 0 && selectedItems.length < items.length;

  const contextualActions: ContextualAction[] = [
    ...(selectedItems.length === 1
      ? [
          {
            id: "preview",
            label: "Preview",
            icon: Eye,
            onClick: () => onPreviewPage(selectedItems[0].sourcePage),
          },
        ]
      : []),
    {
      id: "rotate",
      label: selectedItems.length > 1 ? "Rotate all +90°" : "Rotate +90°",
      icon: RotateCw,
      onClick: rotateSelected,
    },
    {
      id: "duplicate",
      label: selectedItems.length > 1 ? "Duplicate all" : "Duplicate",
      icon: Copy,
      onClick: duplicateSelected,
    },
    {
      id: "delete",
      label: selectedItems.length > 1 ? "Delete selected" : "Delete",
      icon: Trash2,
      variant: "danger",
      disabled: !canDeleteSelected,
      onClick: () => {
        if (selectedItems.length > 1) setConfirmDeleteOpen(true);
        else if (selectedItems.length === 1) deleteItem(selectedItems[0].id);
      },
    },
  ];

  const openContextMenu = (e: React.MouseEvent, item: PagePlanItem, idx: number) => {
    e.preventDefault();
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      items: [
        {
          id: "ctx-preview",
          label: `Preview page #${idx + 1}`,
          icon: Eye,
          onSelect: () => onPreviewPage(item.sourcePage),
        },
        {
          id: "ctx-rotate",
          label: "Rotate +90°",
          icon: RotateCw,
          onSelect: () => rotateItem(item.id),
        },
        {
          id: "ctx-dup",
          label: "Duplicate page",
          icon: Copy,
          onSelect: () => duplicateItem(idx),
        },
        {
          id: "ctx-left",
          label: "Move earlier",
          icon: ArrowLeft,
          disabled: idx === 0,
          onSelect: () => moveItem(idx, idx - 1),
        },
        {
          id: "ctx-right",
          label: "Move later",
          icon: ArrowRight,
          disabled: idx === items.length - 1,
          onSelect: () => moveItem(idx, idx + 1),
        },
        {
          id: "ctx-del",
          label: "Delete page",
          icon: Trash2,
          danger: true,
          disabled: items.length <= 1,
          onSelect: () => deleteItem(item.id),
        },
      ],
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-secondary">
        <span>
          Drag or right-click cards to reorder and edit. Select pages for contextual actions.
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {onUndo && onRedo && (
            <>
              <Button
                variant="ghost"
                size="sm"
                disabled={!canUndo}
                title={undoLabel ? `Undo: ${undoLabel} (Ctrl+Z)` : "Nothing to undo"}
                onClick={onUndo}
              >
                <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                Undo
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={!canRedo}
                title={redoLabel ? `Redo: ${redoLabel} (Ctrl+Shift+Z)` : "Nothing to redo"}
                onClick={onRedo}
              >
                <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
                Redo
              </Button>
            </>
          )}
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
            Clear
          </Button>
        </div>
      </div>

      {/* Contextual Floating Action Toolbar */}
      <ContextualToolbar
        count={selectedItems.length}
        noun="page"
        actions={contextualActions}
        ariaLabel="Selected PDF page actions"
        onClear={() => onChange(items.map((it) => ({ ...it, selected: false })))}
      />

      <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {items.map((item, idx) => {
          const thumb = thumbs[item.sourcePage];
          const isDropTarget = dropTargetIndex === idx && dragIndex !== null && dragIndex !== idx;
          return (
            <div
              key={item.id}
              draggable
              onContextMenu={(e) => openContextMenu(e, item, idx)}
              onDragStart={() => setDragIndex(idx)}
              onDragOver={(event) => {
                event.preventDefault();
                if (dropTargetIndex !== idx) setDropTargetIndex(idx);
              }}
              onDragLeave={() => {
                if (dropTargetIndex === idx) setDropTargetIndex(null);
              }}
              onDrop={() => {
                if (dragIndex !== null) {
                  moveItem(dragIndex, idx);
                }
                setDragIndex(null);
                setDropTargetIndex(null);
              }}
              onDragEnd={() => {
                setDragIndex(null);
                setDropTargetIndex(null);
              }}
              className={cn(
                "group relative flex flex-col overflow-hidden rounded-xl border bg-surface transition-all duration-150",
                item.selected
                  ? "border-accent ring-1 ring-accent/40"
                  : "border-border-default hover:border-border-strong",
                dragIndex === idx && "scale-[0.98] opacity-55",
                isDropTarget && "border-l-4 border-l-accent"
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
                    className="rounded p-1 text-text-muted hover:bg-surface-hover hover:text-text-primary"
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
                    aria-label="Delete page"
                    disabled={items.length <= 1}
                    onClick={() => deleteItem(item.id)}
                    className="rounded p-1 text-text-muted hover:bg-danger-soft hover:text-danger disabled:opacity-30"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <ContextMenu menu={contextMenu} onClose={() => setContextMenu(null)} />

      <ConfirmDialog
        open={confirmDeleteOpen}
        title={`Remove ${selectedItems.length} pages from the working plan?`}
        description="This removes the selected pages from the current export plan only."
        consequence="Your original PDF file on disk will NOT be modified. You can also press Ctrl+Z to undo."
        confirmLabel="Remove pages"
        cancelLabel="Keep pages"
        destructive
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={deleteSelected}
      />
    </div>
  );
}
