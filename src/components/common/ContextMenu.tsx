import { useEffect, useRef, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/utils/cn";
import { SPRING_QUICK } from "@/utils/motion";

export interface ContextMenuItem {
  id: string;
  label: string;
  icon?: LucideIcon;
  onSelect: () => void;
  danger?: boolean;
  disabled?: boolean;
}

export interface ContextMenuState {
  x: number;
  y: number;
  items: readonly ContextMenuItem[];
}

/**
 * Accessible right-click context menu with keyboard navigation (ArrowUp/ArrowDown,
 * Enter, Escape), click-outside dismissal, and viewport edge clamping.
 */
export function ContextMenu({
  menu,
  onClose,
}: {
  menu: ContextMenuState | null;
  onClose: () => void;
}) {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [focusIdx, setFocusIdx] = useState(0);

  useEffect(() => {
    setFocusIdx(0);
  }, [menu]);

  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setFocusIdx((i) => (i + 1) % menu.items.length);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setFocusIdx((i) => (i - 1 + menu.items.length) % menu.items.length);
      } else if (e.key === "Enter") {
        e.preventDefault();
        const item = menu.items[focusIdx];
        if (item && !item.disabled) {
          item.onSelect();
          onClose();
        }
      }
    };
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("mousedown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("mousedown", onPointerDown);
    };
  }, [menu, focusIdx, onClose]);

  const clampedX = menu
    ? Math.min(menu.x, typeof window !== "undefined" ? window.innerWidth - 210 : menu.x)
    : 0;
  const clampedY = menu
    ? Math.min(menu.y, typeof window !== "undefined" ? window.innerHeight - 240 : menu.y)
    : 0;

  return (
    <AnimatePresence>
      {menu && (
        <motion.div
          ref={menuRef}
          role="menu"
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.96 }}
          transition={SPRING_QUICK}
          style={{ left: Math.max(8, clampedX), top: Math.max(8, clampedY) }}
          className="fk-glass-elevated fixed z-[96] min-w-[188px] overflow-hidden rounded-xl border p-1 shadow-xl"
        >
          {menu.items.map((item, idx) => {
            const Icon = item.icon;
            const highlighted = idx === focusIdx;
            return (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onMouseEnter={() => setFocusIdx(idx)}
                onClick={() => {
                  item.onSelect();
                  onClose();
                }}
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors disabled:pointer-events-none disabled:opacity-45",
                  item.danger
                    ? highlighted
                      ? "bg-danger-soft text-danger"
                      : "text-danger"
                    : highlighted
                      ? "bg-accent-soft text-text-primary"
                      : "text-text-secondary"
                )}
              >
                {Icon && <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
