import { useEffect, useState, type ReactNode } from "react";
import { PanelLeft, PanelRight, X } from "lucide-react";
import { cn } from "@/utils/cn";

/**
 * Reusable responsive 3-pane desktop workstation shell inspired by Acrobat,
 * XnConvert, DevToys, and HandBrake. Uses solid high-readability graphite panes
 * (no heavy blur) so previews, editors, and dense controls stay crisp.
 */
export function WorkspaceLayout({
  toolbar,
  left,
  center,
  right,
  footer,
  leftTitle = "Files",
  rightTitle = "Properties",
  leftWidthClass = "w-[216px]",
  rightWidthClass = "w-[300px]",
  className,
}: {
  toolbar?: ReactNode;
  left?: ReactNode;
  center: ReactNode;
  right?: ReactNode;
  footer?: ReactNode;
  leftTitle?: string;
  rightTitle?: string;
  leftWidthClass?: string;
  rightWidthClass?: string;
  className?: string;
}) {
  const [leftDrawerOpen, setLeftDrawerOpen] = useState(false);
  const [rightDrawerOpen, setRightDrawerOpen] = useState(false);

  useEffect(() => {
    if (!leftDrawerOpen && !rightDrawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setLeftDrawerOpen(false);
        setRightDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [leftDrawerOpen, rightDrawerOpen]);

  return (
    <div
      className={cn(
        "flex h-full min-h-[520px] flex-col overflow-hidden rounded-2xl border border-border-default bg-surface/95 shadow-sm",
        className
      )}
    >
      {/* Contextual Top Toolbar */}
      {(toolbar || left || right) && (
        <div className="flex min-h-[46px] shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border-subtle bg-sidebar/75 px-3 py-2">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            {left && (
              <button
                type="button"
                aria-label={`Toggle ${leftTitle} panel`}
                aria-expanded={leftDrawerOpen}
                onClick={() => setLeftDrawerOpen((v) => !v)}
                className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-border-default bg-surface px-2 text-xs text-text-secondary transition-colors hover:text-text-primary lg:hidden"
              >
                <PanelLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{leftTitle}</span>
              </button>
            )}
            {toolbar}
          </div>
          {right && (
            <button
              type="button"
              aria-label={`Toggle ${rightTitle} panel`}
              aria-expanded={rightDrawerOpen}
              onClick={() => setRightDrawerOpen((v) => !v)}
              className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-border-default bg-surface px-2 text-xs text-text-secondary transition-colors hover:text-text-primary xl:hidden"
            >
              <PanelRight className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{rightTitle}</span>
            </button>
          )}
        </div>
      )}

      {/* Main 3-Pane Split Body */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {left && (
          <aside
            aria-label={leftTitle}
            className={cn(
              "fk-scroll hidden shrink-0 flex-col border-r border-border-subtle bg-sidebar/55 p-3 lg:flex",
              leftWidthClass
            )}
          >
            {left}
          </aside>
        )}

        <div className="fk-scroll min-w-0 flex-1 bg-inset/50 p-4">{center}</div>

        {right && (
          <aside
            aria-label={rightTitle}
            className={cn(
              "fk-scroll hidden shrink-0 flex-col border-l border-border-subtle bg-sidebar/45 p-3.5 xl:flex",
              rightWidthClass
            )}
          >
            {right}
          </aside>
        )}

        {/* Responsive Drawer: Left Rail (< 1024px) */}
        {left && leftDrawerOpen && (
          <div className="absolute inset-0 z-30 flex lg:hidden">
            <button
              type="button"
              aria-label={`Close ${leftTitle} panel`}
              className="flex-1 bg-black/45"
              onClick={() => setLeftDrawerOpen(false)}
            />
            <aside
              aria-label={leftTitle}
              className="fk-scroll order-first flex h-full w-64 max-w-[82vw] flex-col border-r border-border-default bg-sidebar p-3 shadow-xl"
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-text-primary">{leftTitle}</span>
                <button
                  type="button"
                  aria-label={`Close ${leftTitle}`}
                  onClick={() => setLeftDrawerOpen(false)}
                  className="rounded p-1 text-text-muted hover:bg-surface-hover hover:text-text-primary"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
              {left}
            </aside>
          </div>
        )}

        {/* Responsive Drawer: Right Inspector (< 1280px) */}
        {right && rightDrawerOpen && (
          <div className="absolute inset-0 z-30 flex justify-end xl:hidden">
            <button
              type="button"
              aria-label={`Close ${rightTitle} panel`}
              className="flex-1 bg-black/45"
              onClick={() => setRightDrawerOpen(false)}
            />
            <aside
              aria-label={rightTitle}
              className="fk-scroll flex h-full w-80 max-w-[88vw] flex-col border-l border-border-default bg-sidebar p-3.5 shadow-xl"
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-text-primary">{rightTitle}</span>
                <button
                  type="button"
                  aria-label={`Close ${rightTitle}`}
                  onClick={() => setRightDrawerOpen(false)}
                  className="rounded p-1 text-text-muted hover:bg-surface-hover hover:text-text-primary"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
              {right}
            </aside>
          </div>
        )}
      </div>

      {/* Optional Bottom Bar (zoom, filmstrip, page nav, undo/redo) */}
      {footer && (
        <div className="shrink-0 border-t border-border-subtle bg-sidebar/75 px-3 py-2">
          {footer}
        </div>
      )}
    </div>
  );
}
