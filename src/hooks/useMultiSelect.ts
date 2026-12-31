import { useCallback, useState } from "react";

/**
 * Pure helper computing contiguous range selection between an anchor and target item.
 */
export function computeRangeSelection(
  orderedIds: readonly string[],
  anchorId: string,
  targetId: string
): string[] {
  const start = orderedIds.indexOf(anchorId);
  const end = orderedIds.indexOf(targetId);
  if (start === -1 || end === -1) return [targetId];
  const [lo, hi] = start <= end ? [start, end] : [end, start];
  return orderedIds.slice(lo, hi + 1);
}

/**
 * Reusable single / multi / Shift-range / Ctrl-toggle selection hook for queues & grids.
 */
export function useMultiSelect(orderedIds: readonly string[]) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [anchorId, setAnchorId] = useState<string | null>(null);

  const handleClick = useCallback(
    (id: string, modifiers?: { shiftKey?: boolean; ctrlKey?: boolean; metaKey?: boolean }) => {
      if (modifiers?.shiftKey && anchorId) {
        const range = computeRangeSelection(orderedIds, anchorId, id);
        setSelected(new Set(range));
        return;
      }
      if (modifiers?.ctrlKey || modifiers?.metaKey) {
        setSelected((prev) => {
          const next = new Set(prev);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          return next;
        });
        setAnchorId(id);
        return;
      }
      setSelected(new Set([id]));
      setAnchorId(id);
    },
    [anchorId, orderedIds]
  );

  const toggle = useCallback((id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    setAnchorId(id);
  }, []);

  const selectAll = useCallback(() => {
    setSelected(new Set(orderedIds));
  }, [orderedIds]);

  const clear = useCallback(() => {
    setSelected(new Set());
    setAnchorId(null);
  }, []);

  return {
    selected,
    selectedCount: selected.size,
    isSelected: (id: string) => selected.has(id),
    handleClick,
    toggle,
    selectAll,
    clear,
    setSelected,
  };
}
