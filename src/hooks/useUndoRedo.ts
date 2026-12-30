import { useCallback, useEffect, useState } from "react";

export interface HistorySnapshot<T> {
  label: string;
  value: T;
}

export interface UndoRedoState<T> {
  current: T;
  canUndo: boolean;
  canRedo: boolean;
  undoLabel: string | null;
  redoLabel: string | null;
  push: (value: T, label: string) => void;
  undo: () => void;
  redo: () => void;
  reset: (value: T) => void;
}

export interface UndoStack<T> {
  past: HistorySnapshot<T>[];
  present: HistorySnapshot<T>;
  future: HistorySnapshot<T>[];
}

export function createUndoStack<T>(initial: T): UndoStack<T> {
  return {
    past: [],
    present: { label: "Initial state", value: initial },
    future: [],
  };
}

export function pushUndoState<T>(
  stack: UndoStack<T>,
  value: T,
  label: string,
  maxDepth = 30
): UndoStack<T> {
  const nextPast = [...stack.past, stack.present].slice(-maxDepth);
  return {
    past: nextPast,
    present: { label, value },
    future: [],
  };
}

export function stepUndo<T>(stack: UndoStack<T>): UndoStack<T> {
  if (stack.past.length === 0) return stack;
  const previous = stack.past[stack.past.length - 1];
  return {
    past: stack.past.slice(0, -1),
    present: previous,
    future: [stack.present, ...stack.future],
  };
}

export function stepRedo<T>(stack: UndoStack<T>): UndoStack<T> {
  if (stack.future.length === 0) return stack;
  const next = stack.future[0];
  return {
    past: [...stack.past, stack.present],
    present: next,
    future: stack.future.slice(1),
  };
}

/**
 * Reusable non-destructive Undo / Redo state hook with optional Ctrl+Z / Ctrl+Shift+Z shortcuts.
 * Keeps working edits reversible before exporting; never deletes user files.
 */
export function useUndoRedo<T>(
  initial: T,
  options?: { bindKeyboard?: boolean; maxDepth?: number }
): UndoRedoState<T> {
  const maxDepth = options?.maxDepth ?? 30;
  const bindKeyboard = options?.bindKeyboard ?? false;
  const [stack, setStack] = useState<UndoStack<T>>(() => createUndoStack(initial));

  const push = useCallback(
    (value: T, label: string) => {
      setStack((prev) => pushUndoState(prev, value, label, maxDepth));
    },
    [maxDepth]
  );

  const undo = useCallback(() => {
    setStack((prev) => stepUndo(prev));
  }, []);

  const redo = useCallback(() => {
    setStack((prev) => stepRedo(prev));
  }, []);

  const reset = useCallback((value: T) => {
    setStack(createUndoStack(value));
  }, []);

  useEffect(() => {
    if (!bindKeyboard) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [bindKeyboard, undo, redo]);

  return {
    current: stack.present.value,
    canUndo: stack.past.length > 0,
    canRedo: stack.future.length > 0,
    undoLabel: stack.past.length > 0 ? stack.present.label : null,
    redoLabel: stack.future.length > 0 ? stack.future[0].label : null,
    push,
    undo,
    redo,
    reset,
  };
}
